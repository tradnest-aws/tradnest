#!/usr/bin/env bash
# Runs ON the EC2 host as root. Builds /opt/tradnest API + B2B storefront,
# reuses the live Medusa DATABASE_URL when found, then switches nginx.
set -euo pipefail

DEPLOY_DIR="${TRADNEST_DEPLOY_DIR:-/opt/tradnest}"
PUBLIC_ORIGIN="${TRADNEST_PUBLIC_ORIGIN:-http://13.60.11.98}"
API_PORT="${TRADNEST_API_PORT:-9000}"
STORE_PORT="${TRADNEST_STORE_PORT:-3000}"
VENDOR_PORT="${TRADNEST_VENDOR_PORT:-7001}"
ADMIN_PORT="${TRADNEST_MARKET_ADMIN_PORT:-7002}"
export PATH="/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:${PATH}"

log() { echo "[cutover $(date +'%H:%M:%S')] $*" >&2; }

# The medusa bin has a Node shebang. Node loads medusa-config.ts as CJS and
# throws "Cannot use import statement with CommonJS-only features" because the
# file uses ESM import plus module.exports. bun --bun ignores the shebang.
medusa_cli() {
  ( cd "$DEPLOY_DIR/apps/api" && NODE_ENV=development bun --bun x medusa "$@" )
}

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run as root (sudo)" >&2
  exit 1
fi

if [[ ! -d "$DEPLOY_DIR/.git" ]]; then
  echo "Missing $DEPLOY_DIR — run deploy first" >&2
  exit 1
fi

if ! command -v bun >/dev/null; then
  echo "bun not on PATH" >&2
  exit 1
fi

find_env_file() {
  local f
  while IFS= read -r f; do
    [[ -f "$f" ]] || continue
    if grep -qE '^DATABASE_URL=.+' "$f" 2>/dev/null; then
      echo "$f"
      return 0
    fi
  done < <(find /home /opt /var/www /root /srv /etc -name '.env' -o -name '.env.production' -o -name '.env.local' 2>/dev/null | grep -v "$DEPLOY_DIR" | head -80)
  return 1
}

upsert() {
  local file="$1" key="$2" val="$3"
  mkdir -p "$(dirname "$file")"
  touch "$file"
  python3 - "$file" "$key" "$val" <<'PY'
import pathlib
import sys

path = pathlib.Path(sys.argv[1])
key = sys.argv[2]
val = sys.argv[3]
prefix = f"{key}="
lines = path.read_text().splitlines() if path.exists() else []
found = False
out = []
for line in lines:
    if line.startswith(prefix):
        out.append(f"{key}={val}")
        found = True
    else:
        out.append(line)
if not found:
    out.append(f"{key}={val}")
path.write_text("\n".join(out) + "\n")
PY
}

ensure_http_session_cookies() {
  local api_env="$DEPLOY_DIR/apps/api/.env"
  touch "$api_env"
  if [[ "$PUBLIC_ORIGIN" == https://* ]]; then
    upsert "$api_env" COOKIE_SECURE true
    log "COOKIE_SECURE=true (HTTPS origin)"
  else
    upsert "$api_env" COOKIE_SECURE false
    log "COOKIE_SECURE=false so /app session cookies work on HTTP"
  fi
  bash "$DEPLOY_DIR/scripts/patch-medusa-session-cookie.sh" "$DEPLOY_DIR" || true
  bash "$DEPLOY_DIR/scripts/patch-medusa-admin-jwt.sh" "$DEPLOY_DIR" || true
}

ensure_one_platform_admin() {
  local email="$1"
  local first="$2"
  local last="$3"
  local pass="${TRADNEST_ADMIN_PASSWORD:-supersecret}"
  log "Ensure platform superadmin $email"
  (
    cd "$DEPLOY_DIR/apps/api" && \
    TRADNEST_ADMIN_EMAIL="$email" \
    TRADNEST_ADMIN_PASSWORD="$pass" \
    TRADNEST_ADMIN_FIRST_NAME="$first" \
    TRADNEST_ADMIN_LAST_NAME="$last" \
    NODE_ENV=development bun --bun x medusa exec ./src/scripts/ensure-admin-user.ts
  )
}

ensure_platform_admin() {
  ensure_one_platform_admin superadmin@aztrade.il Super Admin
  ensure_one_platform_admin rafat@tradnest.il Rafat Tradnest
}

# Storefront catalog and offer prices need a Medusa region (country il).
# Without it, GET /store/offers?fields=+calculated_price fails and home listings stay empty.
ensure_israel_region() {
  local email="${TRADNEST_ADMIN_EMAIL:-superadmin@aztrade.il}"
  local pass="${TRADNEST_ADMIN_PASSWORD:-supersecret}"
  local token body
  log "Ensure Israel region (il / ils) for storefront pricing"
  token="$(curl -sS -X POST "http://127.0.0.1:${API_PORT}/auth/user/emailpass" \
    -H 'content-type: application/json' \
    -d "{\"email\":\"${email}\",\"password\":\"${pass}\"}" \
    | python3 -c 'import json,sys; print(json.load(sys.stdin).get("token",""))' 2>/dev/null || true)"
  if [[ -z "$token" ]]; then
    log "WARN: could not mint admin JWT — skip Israel region"
    return 0
  fi
  body="$(mktemp)"
  curl -sS -o "$body" -H "authorization: Bearer ${token}" \
    "http://127.0.0.1:${API_PORT}/admin/regions" || true
  if python3 - "$body" <<'PY'
import json, sys
try:
    data = json.loads(open(sys.argv[1]).read())
except json.JSONDecodeError:
    raise SystemExit(1)
for region in data.get("regions") or []:
    for country in region.get("countries") or []:
        if isinstance(country, dict) and str(country.get("iso_2") or "").lower() == "il":
            print(f"Israel region already present {region.get('id')}")
            raise SystemExit(0)
raise SystemExit(1)
PY
  then
    rm -f "$body"
    return 0
  fi
  curl -sS -o "$body" -X POST "http://127.0.0.1:${API_PORT}/admin/regions" \
    -H "authorization: Bearer ${token}" \
    -H 'content-type: application/json' \
    -d '{"name":"Israel","currency_code":"ils","countries":["il"],"payment_providers":["pp_system_default"]}'
  python3 - "$body" <<'PY'
import json, sys
raw = open(sys.argv[1]).read()
try:
    data = json.loads(raw)
except json.JSONDecodeError:
    print(f"POST /admin/regions failed {raw[:400]}", file=sys.stderr)
    raise SystemExit(0)
if "region" not in data:
    print(f"POST /admin/regions {data}", file=sys.stderr)
    raise SystemExit(0)
print(f"Created Israel region {data['region'].get('id')}")
PY
  rm -f "$body"
}

ensure_published_products_on_default_channel() {
  local email="${TRADNEST_ADMIN_EMAIL:-superadmin@aztrade.il}"
  local pass="${TRADNEST_ADMIN_PASSWORD:-supersecret}"
  local token body
  log "Link published products to the default sales channel"
  token="$(curl -sS -X POST "http://127.0.0.1:${API_PORT}/auth/user/emailpass" \
    -H 'content-type: application/json' \
    -d "{\"email\":\"${email}\",\"password\":\"${pass}\"}" \
    | python3 -c 'import json,sys; print(json.load(sys.stdin).get("token",""))' 2>/dev/null || true)"
  if [[ -z "$token" ]]; then
    log "WARN: could not mint admin JWT — skip sales-channel link"
    return 0
  fi
  body="$(mktemp)"
  curl -sS -o "$body" -H "authorization: Bearer ${token}" \
    "http://127.0.0.1:${API_PORT}/admin/stores?fields=*default_sales_channel"
  local sc
  sc="$(python3 - "$body" <<'PY'
import json, sys
data = json.loads(open(sys.argv[1]).read())
stores = data.get("stores") or []
if not stores:
    raise SystemExit(1)
store = stores[0]
print(store.get("default_sales_channel_id") or "")
PY
)" || sc=""
  if [[ -z "$sc" ]]; then
    log "WARN: no default sales channel — skip product link"
    rm -f "$body"
    return 0
  fi
  curl -sS -o "$body" -H "authorization: Bearer ${token}" \
    "http://127.0.0.1:${API_PORT}/admin/products?limit=200&status[]=published&fields=id"
  python3 - "$body" "$token" "$sc" "${API_PORT}" <<'PY'
import json, sys, urllib.request
products_path, token, sc, port = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
data = json.loads(open(products_path).read())
ids = [p.get("id") for p in (data.get("products") or []) if p.get("id")]
if not ids:
    print("No published products to link")
    raise SystemExit(0)
req = urllib.request.Request(
    f"http://127.0.0.1:{port}/admin/sales-channels/{sc}/products",
    data=json.dumps({"add": ids}).encode(),
    headers={
        "authorization": f"Bearer {token}",
        "content-type": "application/json",
    },
    method="POST",
)
with urllib.request.urlopen(req, timeout=60) as resp:
    resp.read()
print(f"Linked {len(ids)} published products to {sc}")
PY
  rm -f "$body"
}

bust_storefront_catalog_cache() {
  log "Drop Next.js data cache so new offers appear without a webhook"
  rm -rf "$DEPLOY_DIR/apps/storefront/.next/cache"
  systemctl restart tradnest-storefront 2>/dev/null || true
}

ensure_storefront_revalidate() {
  local api_env="$DEPLOY_DIR/apps/api/.env"
  local store_env="$DEPLOY_DIR/apps/storefront/.env"
  local secret
  touch "$api_env" "$store_env"
  secret="$(grep -E '^STOREFRONT_REVALIDATE_SECRET=' "$api_env" | cut -d= -f2- || true)"
  if [[ -z "$secret" ]]; then
    secret="$(grep -E '^REVALIDATE_SECRET=' "$store_env" | cut -d= -f2- || true)"
  fi
  if [[ -z "$secret" ]]; then
    secret="supersecret"
  fi
  log "Point offer/product events at storefront /api/revalidate"
  upsert "$api_env" STOREFRONT_REVALIDATE_URL "http://127.0.0.1:${STORE_PORT}/api/revalidate"
  upsert "$api_env" STOREFRONT_REVALIDATE_SECRET "$secret"
  upsert "$store_env" REVALIDATE_SECRET "$secret"
}

ensure_default_offer_stock() {
  log "Set offer inventory to 100 where stock was never configured"
  medusa_cli exec ./src/scripts/ensure-default-offer-stock.ts
}

ensure_default_seller_shipping() {
  log "Create a default Israel shipping option for sellers that have none"
  medusa_cli exec ./src/scripts/ensure-default-seller-shipping.ts
}

ensure_product_id_columns() {
  log "Ensure product_id columns (fixes /app product 400: product_option, product_attribute, offer)"
  chmod +x "$DEPLOY_DIR/scripts/ensure-product-id-columns.sh"
  bash "$DEPLOY_DIR/scripts/ensure-product-id-columns.sh" "$DEPLOY_DIR/apps/api/.env"
}

verify_admin_products() {
  local email="${TRADNEST_ADMIN_EMAIL:-rafat@tradnest.il}"
  local pass="${TRADNEST_ADMIN_PASSWORD:-supersecret}"
  local token body status pid
  token="$(curl -sS -X POST "http://127.0.0.1:${API_PORT}/auth/user/emailpass" \
    -H 'content-type: application/json' \
    -d "{\"email\":\"${email}\",\"password\":\"${pass}\"}" \
    | python3 -c 'import json,sys; print(json.load(sys.stdin).get("token",""))' 2>/dev/null || true)"
  if [[ -z "$token" ]]; then
    echo "ensure-product-id-columns: could not mint admin JWT for ${email}" >&2
    exit 1
  fi
  body="$(mktemp)"
  status="$(curl -sS -o "$body" -w '%{http_code}' \
    -H "authorization: Bearer ${token}" \
    "http://127.0.0.1:${API_PORT}/admin/products?limit=1")"
  python3 - "$status" "$body" <<'PY'
import json, sys
status, path = sys.argv[1], sys.argv[2]
raw = open(path).read()
try:
    data = json.loads(raw)
except json.JSONDecodeError:
    print(f"GET /admin/products -> {status} {raw[:400]}", file=sys.stderr)
    sys.exit(1)
if status != "200" or "products" not in data:
    print(f"GET /admin/products -> {status} {data}", file=sys.stderr)
    sys.exit(1)
print(f"GET /admin/products list {status} count={data.get('count')}")
PY
  pid="$(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print((d.get("products") or [{}])[0].get("id",""))' "$body")"
  rm -f "$body"
  if [[ -z "$pid" ]]; then
    log "WARN: no products to retrieve — list is empty"
    return 0
  fi
  status="$(curl -sS -o /tmp/tradnest-product.json -w '%{http_code}' \
    -H "authorization: Bearer ${token}" \
    "http://127.0.0.1:${API_PORT}/admin/products/${pid}")"
  python3 - "$status" <<'PY'
import json, sys
status = sys.argv[1]
data = json.load(open("/tmp/tradnest-product.json"))
if status != "200" or "product" not in data:
    print(f"GET /admin/products/:id -> {status} {data}", file=sys.stderr)
    sys.exit(1)
print(f"GET /admin/products/:id {status} id={data['product'].get('id')}")
PY
  status="$(curl -sS -o /tmp/tradnest-product-options.json -w '%{http_code}' \
    -H "authorization: Bearer ${token}" \
    "http://127.0.0.1:${API_PORT}/admin/products/${pid}?fields=id,title,%2Aoptions")"
  python3 - "$status" <<'PY'
import json, sys
status = sys.argv[1]
raw = open("/tmp/tradnest-product-options.json").read()
try:
    data = json.loads(raw)
except json.JSONDecodeError:
    data = {"message": raw[:400]}
msg = str(data.get("message", data))
if status == "400" and "product_id" in msg:
    print(f"GET /admin/products/:id?fields=*options still missing product_id: {data}", file=sys.stderr)
    sys.exit(1)
print(f"GET /admin/products/:id?fields=*options {status}")
PY
}

store_region_id() {
  local pk="$1"
  curl -fsS \
    -H "x-publishable-api-key: ${pk}" \
    "http://127.0.0.1:${API_PORT}/store/regions" \
    | python3 -c '
import json, sys
data = json.load(sys.stdin)
regions = data.get("regions") or []
chosen = ""
for region in regions:
    countries = region.get("countries") or []
    isos = []
    for country in countries:
        if isinstance(country, dict):
            isos.append(str(country.get("iso_2") or "").lower())
        else:
            isos.append(str(country).lower())
    if "il" in isos:
        chosen = region.get("id") or ""
        break
if not chosen and regions:
    chosen = regions[0].get("id") or ""
print(chosen)
'
}

verify_store_products() {
  local env="$DEPLOY_DIR/apps/storefront/.env"
  local pk status region_id
  pk="$(grep -E '^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_' "$env" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"' | tr -d "'")"
  if [[ "$pk" != pk_* ]]; then
    log "WARN: no publishable key in storefront .env — skip store product check"
    return 0
  fi
  region_id="$(store_region_id "$pk" || true)"
  if [[ -z "$region_id" ]]; then
    log "WARN: no store region — skip calculated-price product check"
    return 0
  fi
  log "Store product check uses region $region_id"
  # calculated_price without region_id is a 400: missing pricing context.
  local fields='*variants.calculated_price,+variants.inventory_quantity,*variants.options,*attribute_values,*attribute_values.attribute'
  status="$(curl -sS -o /tmp/tradnest-store-products.json -w '%{http_code}' \
    -H "x-publishable-api-key: ${pk}" \
    -G "http://127.0.0.1:${API_PORT}/store/products" \
    --data-urlencode "limit=2" \
    --data-urlencode "region_id=${region_id}" \
    --data-urlencode "fields=${fields}")"
  python3 - "$status" <<'PY'
import json, sys
status = sys.argv[1]
raw = open("/tmp/tradnest-store-products.json").read()
try:
    data = json.loads(raw)
except json.JSONDecodeError:
    print(f"GET /store/products -> {status} {raw[:400]}", file=sys.stderr)
    sys.exit(1)
products = data.get("products") or []
if status != "200" or not isinstance(products, list):
    print(f"GET /store/products -> {status} {data}", file=sys.stderr)
    sys.exit(1)
print(f"GET /store/products {status} count={data.get('count')} listed={len(products)}")
if data.get("count", 0) < 1:
    print("store catalog is empty", file=sys.stderr)
    sys.exit(1)
PY
}

build_mercur_core() {
  log "Build @mercurjs/core so API route changes load"
  export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=3072}"
  ( cd "$DEPLOY_DIR" && bunx turbo run build --filter=@mercurjs/core )
}

link_dashboard_react() {
  local pkg dest src
  mkdir -p "$DEPLOY_DIR/apps/api/node_modules"
  for pkg in react react-dom; do
    dest="$DEPLOY_DIR/apps/api/node_modules/$pkg"
    src=""
    for src in "$DEPLOY_DIR"/node_modules/.bun/@medusajs+dashboard@2.18.0*/node_modules/"$pkg"; do
      [[ -f "$src/package.json" ]] || continue
      break
    done
    if [[ ! -f "${src:-}/package.json" ]]; then
      log "Could not find React 18 package '$pkg' next to @medusajs/dashboard"
      exit 1
    fi
    ln -sfn "$src" "$dest"
    log "Linked apps/api/node_modules/$pkg -> $src"
  done
}

build_admin_dashboard() {
  local index bridge
  index="$DEPLOY_DIR/apps/api/.medusa/admin/index.html"
  bridge="$DEPLOY_DIR/apps/api/static/app-jwt-bridge.js"
  log "Build Medusa admin dashboard for /app (admin-only)"
  link_dashboard_react
  (
    cd "$DEPLOY_DIR/apps/api"
    NODE_OPTIONS="--max-old-space-size=2048" bunx medusa build --admin-only
  )
  if [[ ! -f "$index" ]]; then
    log "Admin build did not write $index"
    exit 1
  fi
  # The brand plugin emits this during the Vite build. Copy it again so the
  # login mark still resolves if the asset step is skipped.
  if [[ -f "$DEPLOY_DIR/apps/storefront/public/tradnest-icon.png" ]]; then
    cp -f "$DEPLOY_DIR/apps/storefront/public/tradnest-icon.png" \
      "$DEPLOY_DIR/apps/api/.medusa/admin/tradnest-icon.png"
  fi
  if [[ -f "$bridge" ]] && ! grep -q "app-jwt-bridge.js" "$index"; then
    python3 - "$index" <<'PY'
import pathlib, sys
path = pathlib.Path(sys.argv[1])
html = path.read_text()
tag = '<script src="/app-jwt-bridge.js?v=4"></script>'
needle = "<script"
if needle not in html:
    raise SystemExit("admin index.html has no script tag")
path.write_text(html.replace(needle, tag + needle, 1), encoding="utf-8")
PY
  fi
  bash "$DEPLOY_DIR/scripts/patch-medusa-admin-jwt.sh" "$DEPLOY_DIR"
  mkdir -p /var/www/tradnest
  ln -sfn "$DEPLOY_DIR/apps/api/.medusa/admin" /var/www/tradnest/app
  log "Admin dashboard ready at $index"
}

verify_admin_session_cookie() {
  local email="${TRADNEST_ADMIN_EMAIL:-rafat@tradnest.il}"
  local pass="${TRADNEST_ADMIN_PASSWORD:-supersecret}"
  local token headers
  token="$(curl -sS -X POST "http://127.0.0.1:${API_PORT}/auth/user/emailpass" \
    -H 'content-type: application/json' \
    -d "{\"email\":\"${email}\",\"password\":\"${pass}\"}" \
    | python3 -c 'import json,sys; print(json.load(sys.stdin).get("token",""))' 2>/dev/null || true)"
  if [[ -z "$token" ]]; then
    log "WARN: could not mint admin JWT for ${email} — skip session-cookie check"
    return 0
  fi
  headers="$(curl -sS -D - -o /dev/null -X POST "http://127.0.0.1:${API_PORT}/auth/session" \
    -H "authorization: Bearer ${token}" \
    -H 'content-type: application/json' || true)"
  if printf '%s\n' "$headers" | grep -qi '^set-cookie:.*connect\.sid'; then
    log "POST /auth/session sets connect.sid"
  else
    log "WARN: POST /auth/session did not Set-Cookie connect.sid"
    printf '%s\n' "$headers" | sed -n '1,20p' || true
  fi
}

copy_key() {
  local src="$1" dest="$2" key="$3"
  local line
  line="$(grep -E "^${key}=" "$src" 2>/dev/null | tail -1 || true)"
  [[ -n "$line" ]] || return 0
  grep -q "^${key}=" "$dest" 2>/dev/null && return 0
  printf '%s\n' "$line" >>"$dest"
}

find_publishable_key() {
  local key="" f line
  for f in \
    "$DEPLOY_DIR/apps/storefront/.env" \
    /opt/b2b-starter/apps/web/.env \
    /opt/b2b-starter/apps/storefront/.env \
    /opt/b2b-starter/apps/backend/.env \
    /opt/b2b-starter/.env
  do
    [[ -f "$f" ]] || continue
    line="$(grep -E '^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_' "$f" 2>/dev/null | tail -1 || true)"
    key="${line#NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=}"
    key="${key%\"}"
    key="${key#\"}"
    if [[ "$key" == pk_* ]] && publishable_key_works "$key"; then
      echo "$key"
      return 0
    fi
  done
  while IFS= read -r f; do
    [[ -f "$f" ]] || continue
    line="$(grep -E '^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_' "$f" 2>/dev/null | tail -1 || true)"
    key="${line#NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=}"
    key="${key%\"}"
    key="${key#\"}"
    if [[ "$key" == pk_* ]] && publishable_key_works "$key"; then
      echo "$key"
      return 0
    fi
  done < <(grep -rl --include='.env*' 'NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_' /opt /home /var/www 2>/dev/null | grep -v "$DEPLOY_DIR" | head -20 || true)
  return 1
}

publishable_key_works() {
  local key="$1" code
  code="$(curl -sS -o /tmp/tradnest-regions.json -w '%{http_code}' \
    -H "x-publishable-api-key: ${key}" \
    "http://127.0.0.1:${API_PORT}/store/regions" || echo 000)"
  [[ "$code" == "200" ]]
}

create_publishable_key() {
  local out key
  log "Creating a new publishable API key via Medusa (DB token is hashed; only create returns pk_)"
  out="$(cd "$DEPLOY_DIR/apps/api" && NODE_ENV=development bun --bun x medusa exec ./src/scripts/ensure-publishable-key.ts 2>&1)" || {
    echo "$out" >&2
    return 1
  }
  echo "$out" >&2
  key="$(printf '%s\n' "$out" | awk -F= '/^TRADNEST_PUBLISHABLE_KEY=/{print $2}' | tail -1 | tr -d '\r[:space:]')"
  if [[ "$key" != pk_* ]]; then
    echo "ensure-publishable-key.ts did not print a pk_ token" >&2
    return 1
  fi
  printf '%s\n' "$key"
}

ensure_storefront_publishable_key() {
  local key=""
  mkdir -p "$DEPLOY_DIR/apps/storefront"
  touch "$DEPLOY_DIR/apps/storefront/.env"
  if key="$(find_publishable_key)"; then
    log "Existing publishable key works against /store/regions (${key:0:12}…)"
  elif key="$(create_publishable_key)"; then
    log "Created publishable key (${key:0:12}…)"
  else
    echo "Could not obtain a working Medusa publishable API key." >&2
    exit 1
  fi
  upsert "$DEPLOY_DIR/apps/storefront/.env" NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY "$key"
  upsert "$DEPLOY_DIR/apps/storefront/.env" MEDUSA_BACKEND_URL "http://127.0.0.1:${API_PORT}"
  upsert "$DEPLOY_DIR/apps/storefront/.env" NEXT_PUBLIC_BASE_URL "$PUBLIC_ORIGIN"
  upsert "$DEPLOY_DIR/apps/storefront/.env" NEXT_PUBLIC_DEFAULT_REGION il
  upsert "$DEPLOY_DIR/apps/storefront/.env" NEXT_PUBLIC_SITE_NAME "טרדנסט"
  upsert "$DEPLOY_DIR/apps/storefront/.env" NEXT_PUBLIC_VENDOR_URL "${PUBLIC_ORIGIN}/seller/"
}

ensure_host_stack() {
  log "Installing git, nginx, Postgres, Redis"
  if command -v dnf >/dev/null 2>&1; then
    # AL2023 ships curl-minimal; do not install curl.
    dnf install -y git tar gzip python3 nginx
    dnf install -y postgresql15 postgresql15-server postgresql15-contrib || \
      dnf install -y postgresql15 postgresql15-server || \
      dnf install -y postgresql postgresql-server
    dnf install -y redis6 || dnf install -y redis
    if [[ "$(getenforce 2>/dev/null || echo Disabled)" == "Enforcing" ]]; then
      setsebool -P httpd_can_network_connect 1 || true
    fi
    if [[ ! -s /var/lib/pgsql/data/PG_VERSION && ! -s /var/lib/pgsql/15/data/PG_VERSION ]]; then
      postgresql-setup --initdb 2>/dev/null || \
        /usr/bin/postgresql-setup --initdb 2>/dev/null || true
    fi
    systemctl enable --now postgresql 2>/dev/null || \
      systemctl enable --now postgresql-15 2>/dev/null || true
    systemctl enable --now redis6 2>/dev/null || \
      systemctl enable --now redis 2>/dev/null || true
    systemctl enable nginx >/dev/null 2>&1 || true
    if ! command -v bun >/dev/null 2>&1; then
      log "Installing bun"
      curl -fsSL https://bun.sh/install | bash
      export PATH="/root/.bun/bin:${PATH}"
      ln -sfn /root/.bun/bin/bun /usr/local/bin/bun
    fi
  elif command -v apt-get >/dev/null 2>&1; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -y
    apt-get install -y git curl ca-certificates nginx postgresql redis-server python3
    systemctl enable --now postgresql >/dev/null 2>&1 || true
    systemctl enable --now redis-server >/dev/null 2>&1 || true
    systemctl enable nginx >/dev/null 2>&1 || true
  else
    echo "Need dnf or apt-get to bootstrap the host" >&2
    exit 1
  fi
}

ensure_postgres_password_auth() {
  local hba result
  for hba in /var/lib/pgsql/data/pg_hba.conf /var/lib/pgsql/15/data/pg_hba.conf; do
    [[ -f "$hba" ]] || continue
    result="$(python3 - "$hba" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
lines = path.read_text().splitlines()
out = []
changed = False
for line in lines:
    stripped = line.strip()
    if stripped.startswith("#") or not stripped:
        out.append(line)
        continue
    parts = stripped.split()
    if (
        len(parts) >= 5
        and parts[0] in ("host", "hostssl", "hostnossl")
        and parts[4] in ("ident", "peer", "trust")
        and ("127.0.0.1" in parts[3] or parts[3] in ("::1/128", "::1"))
    ):
        parts[4] = "scram-sha-256"
        out.append(" ".join(parts))
        changed = True
        continue
    out.append(line)
text = "\n".join(out) + "\n"
if "127.0.0.1/32" not in text:
    text += "host all all 127.0.0.1/32 scram-sha-256\n"
    changed = True
if changed:
    path.write_text(text)
    print("changed")
else:
    print("ok")
PY
)"
    if [[ "$result" == "changed" ]]; then
      log "Updated $hba to scram-sha-256 for 127.0.0.1"
      systemctl reload postgresql 2>/dev/null || systemctl reload postgresql-15 2>/dev/null || \
        systemctl restart postgresql 2>/dev/null || systemctl restart postgresql-15 2>/dev/null || true
    fi
  done
}

ensure_local_database() {
  local api_env="$DEPLOY_DIR/apps/api/.env"
  mkdir -p "$(dirname "$api_env")"
  touch "$api_env"
  if ! command -v psql >/dev/null 2>&1; then
    echo "psql is not installed; cannot bootstrap DATABASE_URL" >&2
    return 1
  fi
  log "Ensuring local Postgres role/database tradnest and password auth on 127.0.0.1"
  sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='tradnest'" | grep -q 1 || \
    sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE USER tradnest WITH PASSWORD 'tradnest' SUPERUSER CREATEDB;"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -c "ALTER USER tradnest WITH PASSWORD 'tradnest';"
  sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='tradnest'" | grep -q 1 || \
    sudo -u postgres createdb -O tradnest tradnest
  ensure_postgres_password_auth
  if ! grep -qE '^DATABASE_URL=.+' "$api_env"; then
    upsert "$api_env" DATABASE_URL "postgres://tradnest:tradnest@127.0.0.1:5432/tradnest"
  fi
  if ! PGPASSWORD=tradnest psql -h 127.0.0.1 -U tradnest -d tradnest -c 'SELECT 1' >/dev/null 2>&1; then
    echo "Postgres still rejects tradnest@127.0.0.1 after pg_hba update" >&2
    grep -nE '127\.0\.0\.1|::1' /var/lib/pgsql/data/pg_hba.conf /var/lib/pgsql/15/data/pg_hba.conf 2>/dev/null || true
    return 1
  fi
}

install_nginx_vhost() {
  log "Backing up nginx and installing Tradnest vhost (only enabled site on :80)"
  BACKUP="/etc/nginx/tradnest-backup-$(date +%Y%m%d%H%M%S)"
  mkdir -p "$BACKUP"
  cp -a /etc/nginx/sites-enabled "$BACKUP/" 2>/dev/null || true
  cp -a /etc/nginx/conf.d "$BACKUP/" 2>/dev/null || true

  local vhost
  vhost="$(mktemp)"
  cat >"$vhost" <<NGINX
# Staging is the EC2 origin. Production marketplace host must not stay in the URL bar.
server {
  listen 80;
  listen [::]:80;
  server_name aztrade.co.il www.aztrade.co.il;
  return 301 $PUBLIC_ORIGIN\$request_uri;
}

server {
  listen 80 default_server;
  listen [::]:80 default_server;
  server_name $ORIGIN_HOST _;
  client_max_body_size 32m;

  location /health {
    proxy_pass http://127.0.0.1:$API_PORT;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }

  location /cloud {
    proxy_pass http://127.0.0.1:$API_PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header Cookie \$http_cookie;
  }

  location /admin {
    proxy_pass http://127.0.0.1:$API_PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header Cookie \$http_cookie;
  }

  location /auth {
    proxy_pass http://127.0.0.1:$API_PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header Cookie \$http_cookie;
  }

  location /store {
    proxy_pass http://127.0.0.1:$API_PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }

  location /hooks {
    proxy_pass http://127.0.0.1:$API_PORT;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }

  location /static {
    proxy_pass http://127.0.0.1:$API_PORT;
    proxy_set_header Host \$host;
  }

  location /vendor {
    proxy_pass http://127.0.0.1:$API_PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header Cookie \$http_cookie;
  }

  location /seller/ {
    proxy_pass http://127.0.0.1:$VENDOR_PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection "upgrade";
  }

  location = /seller {
    return 301 /seller/;
  }

  location /dashboard/ {
    proxy_pass http://127.0.0.1:$ADMIN_PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection "upgrade";
  }

  location = /dashboard {
    return 301 /dashboard/;
  }

  location = /app {
    return 301 /app/;
  }

  location /app/assets/ {
    root /var/www/tradnest;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  location /app/ {
    root /var/www/tradnest;
    try_files \$uri \$uri/ /app/index.html;
    add_header Cache-Control "no-cache";
  }

  location = /app-jwt-bridge.js {
    default_type application/javascript;
    add_header Cache-Control "no-store";
    alias $DEPLOY_DIR/apps/api/static/app-jwt-bridge.js;
  }

  location / {
    proxy_pass http://127.0.0.1:$STORE_PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-Host \$host;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }
}
NGINX

  if [[ -d /etc/nginx/sites-available ]]; then
    mkdir -p /etc/nginx/sites-available /etc/nginx/sites-enabled
    cp "$vhost" /etc/nginx/sites-available/tradnest
    find /etc/nginx/sites-enabled -mindepth 1 -delete
    ln -sfn /etc/nginx/sites-available/tradnest /etc/nginx/sites-enabled/tradnest
  else
    mkdir -p /etc/nginx/conf.d
    cp "$vhost" /etc/nginx/conf.d/tradnest.conf
  fi
  rm -f "$vhost"

  shopt -s nullglob
  for f in /etc/nginx/conf.d/*.conf; do
    [[ "$(basename "$f")" == "tradnest.conf" ]] && continue
    if grep -Eq 'listen[[:space:]]+\[?::\]?:?80.*default_server|listen[[:space:]]+80.*default_server' "$f"; then
      log "Disabling $f (also default_server on :80)"
      mv "$f" "${f}.tradnest-disabled"
    fi
  done
  shopt -u nullglob

  if nginx -t; then
    if systemctl is-active --quiet nginx; then
      systemctl reload nginx
    else
      systemctl start nginx
    fi
    log "nginx reloaded"
  else
    log "nginx -t failed — restoring $BACKUP"
    if [[ -d /etc/nginx/sites-enabled ]]; then
      find /etc/nginx/sites-enabled -mindepth 1 -delete
      cp -a "$BACKUP/sites-enabled/." /etc/nginx/sites-enabled/ 2>/dev/null || true
    fi
    for f in /etc/nginx/conf.d/*.tradnest-disabled; do
      [[ -f "$f" ]] || continue
      mv "$f" "${f%.tradnest-disabled}"
    done
    nginx -t && systemctl reload nginx
    exit 1
  fi
}

resolve_bun_bin() {
  local cand
  for cand in /root/.bun/bin/bun /home/ubuntu/.bun/bin/bun /home/ec2-user/.bun/bin/bun /usr/local/bin/bun "$(command -v bun 2>/dev/null || true)"; do
    [[ -n "$cand" ]] || continue
    [[ -x "$cand" && ! -d "$cand" ]] || continue
    if [[ -L "$cand" && ! -e "$cand" ]]; then
      continue
    fi
    printf '%s\n' "$cand"
    return 0
  done
  echo "Could not find an executable bun binary" >&2
  return 1
}

write_api_unit() {
  local bun_bin api_env start_sh
  bun_bin="$(resolve_bun_bin)"
  api_env="$DEPLOY_DIR/apps/api/.env"
  start_sh="$DEPLOY_DIR/scripts/tradnest-api-start.sh"
  chmod +x "$start_sh" "$DEPLOY_DIR/scripts/patch-medusa-session-cookie.sh" \
    "$DEPLOY_DIR/scripts/patch-medusa-admin-jwt.sh"
  mkdir -p /usr/local/bin
  ln -sfn "$bun_bin" /usr/local/bin/bun
  log "Writing tradnest-api.service (bun=$bun_bin start=$start_sh)"
  cat >/etc/systemd/system/tradnest-api.service <<EOF
[Unit]
Description=Tradnest Medusa API
After=network.target postgresql.service postgresql-15.service redis-server.service redis.service redis6.service
Wants=postgresql.service postgresql-15.service
StartLimitIntervalSec=0

[Service]
Type=simple
WorkingDirectory=$DEPLOY_DIR/apps/api
EnvironmentFile=$api_env
Environment=PATH=/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:/usr/bin:/bin
Environment=TRADNEST_DEPLOY_DIR=$DEPLOY_DIR
ExecStartPre=/bin/bash $DEPLOY_DIR/scripts/patch-medusa-session-cookie.sh $DEPLOY_DIR
ExecStartPre=/bin/bash $DEPLOY_DIR/scripts/patch-medusa-admin-jwt.sh $DEPLOY_DIR
ExecStart=/bin/bash $start_sh
Restart=on-failure
RestartSec=8
StandardOutput=append:/var/log/tradnest-api.log
StandardError=append:/var/log/tradnest-api.err.log

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable tradnest-api >/dev/null
}

start_tradnest_api() {
  systemctl reset-failed tradnest-api 2>/dev/null || true
  systemctl restart tradnest-api
}

wait_for_api_health() {
  local ok=0 i
  log "Waiting for API /health on :$API_PORT"
  for i in $(seq 1 90); do
    if curl -fsS "http://127.0.0.1:${API_PORT}/health" >/dev/null 2>&1; then
      ok=1
      break
    fi
    sleep 2
  done
  if [[ "$ok" -ne 1 ]]; then
    log "API not healthy — systemctl/journal + app logs"
    systemctl status tradnest-api --no-pager || true
    journalctl -u tradnest-api -n 80 --no-pager || true
    log "--- /var/log/tradnest-api.log ---"
    tail -n 120 /var/log/tradnest-api.log || true
    log "--- /var/log/tradnest-api.err.log ---"
    tail -n 80 /var/log/tradnest-api.err.log || true
    ls -l "$DEPLOY_DIR/apps/api/.medusa/server/public/admin/index.html" 2>/dev/null || \
      log "no production admin index.html (medusa start needs medusa build)"
    exit 1
  fi
  curl -fsS "http://127.0.0.1:${API_PORT}/health"
  echo
}

verify_vendor_sellers_route() {
  local code body
  body="$(mktemp)"
  code="$(curl -sS -o "$body" -w '%{http_code}' \
    -X POST "http://127.0.0.1:${API_PORT}/vendor/sellers" \
    -H 'content-type: application/json' \
    -d '{}' || echo 000)"
  if [[ "$code" == "000" || "$code" == "404" ]] || grep -qiE 'Cannot POST|Cannot GET|<html' "$body"; then
    log "POST /vendor/sellers is not served by Medusa (HTTP $code)"
    head -c 400 "$body" >&2 || true
    echo >&2
    rm -f "$body"
    exit 1
  fi
  log "POST /vendor/sellers reached Mercur (HTTP $code, not Express HTML 404)"
  rm -f "$body"
}

write_storefront_unit() {
  local bun_bin
  bun_bin="$(resolve_bun_bin)"
  log "Writing tradnest-storefront.service (bun=$bun_bin)"
  cat >/etc/systemd/system/tradnest-storefront.service <<EOF
[Unit]
Description=Tradnest B2B storefront
After=network.target tradnest-api.service

[Service]
Type=simple
WorkingDirectory=$DEPLOY_DIR/apps/storefront
EnvironmentFile=-$DEPLOY_DIR/apps/storefront/.env
Environment=NODE_ENV=production
Environment=PORT=$STORE_PORT
Environment=PATH=/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:/usr/bin:/bin
ExecStart=$bun_bin x next start -H 127.0.0.1 -p $STORE_PORT
Restart=on-failure
RestartSec=5
StandardOutput=append:/var/log/tradnest-storefront.log
StandardError=append:/var/log/tradnest-storefront.err.log

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable tradnest-storefront >/dev/null
  rm -rf "$DEPLOY_DIR/apps/storefront/.next/cache"
  systemctl restart tradnest-storefront
}

build_vendor_spa() {
  # tsup DTS workers OOM on the 2–4GB EC2 box after ESM succeeds.
  # The SPA only needs JS + CSS; skip declaration emit on deploy.
  export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=2048}"
  export TSUP_DTS=0
  log "Build vendor package JS only (skip DTS; HEAD=$(git -C "$DEPLOY_DIR" rev-parse --short HEAD))"
  ( cd "$DEPLOY_DIR" && bunx turbo run build --filter=@mercurjs/dashboard-sdk --filter=@mercurjs/vendor^... )
  ( cd "$DEPLOY_DIR/packages/vendor" && TSUP_DTS=0 bunx tsup && bun run generate:targets )
  log "Build vendor SPA at /seller/"
  ( cd "$DEPLOY_DIR/apps/vendor" && \
    VITE_MERCUR_BACKEND_URL="$PUBLIC_ORIGIN" VITE_VENDOR_BASE=/seller/ bun run build )
}

build_marketplace_admin() {
  export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=2048}"
  export TSUP_DTS=0
  log "Install workspace so the marketplace admin app is linked"
  ( cd "$DEPLOY_DIR" && bun install )
  log "Build admin package JS only (skip DTS)"
  ( cd "$DEPLOY_DIR" && bunx turbo run build --filter=@mercurjs/dashboard-sdk --filter=@mercurjs/admin^... )
  ( cd "$DEPLOY_DIR/packages/admin" && TSUP_DTS=0 bunx tsup && bun run generate:targets )
  if [[ -f "$DEPLOY_DIR/apps/storefront/public/tradnest-icon.png" ]]; then
    mkdir -p "$DEPLOY_DIR/apps/admin/public"
    cp -f "$DEPLOY_DIR/apps/storefront/public/tradnest-icon.png" \
      "$DEPLOY_DIR/apps/admin/public/tradnest-icon.png"
  fi
  log "Build marketplace admin at /dashboard/"
  ( cd "$DEPLOY_DIR/apps/admin" && \
    VITE_MERCUR_BACKEND_URL="$PUBLIC_ORIGIN" \
    VITE_MERCUR_VENDOR_URL="${PUBLIC_ORIGIN}/seller/" \
    VITE_ADMIN_BASE=/dashboard/ \
    bun run build )
}

write_marketplace_admin_unit() {
  local bun_bin
  bun_bin="$(resolve_bun_bin)"
  log "Writing tradnest-admin.service (bun=$bun_bin port=$ADMIN_PORT)"
  cat >/etc/systemd/system/tradnest-admin.service <<EOF
[Unit]
Description=Tradnest marketplace admin
After=network.target tradnest-api.service

[Service]
Type=simple
WorkingDirectory=$DEPLOY_DIR/apps/admin
Environment=NODE_ENV=production
Environment=PATH=/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:/usr/bin:/bin
ExecStart=$bun_bin x vite preview --host 127.0.0.1 --port $ADMIN_PORT --strictPort
Restart=on-failure
RestartSec=5
StandardOutput=append:/var/log/tradnest-admin.log
StandardError=append:/var/log/tradnest-admin.err.log

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable tradnest-admin >/dev/null
  systemctl restart tradnest-admin
}

verify_marketplace_admin() {
  local code
  code="$(curl -sS -o /dev/null -w '%{http_code}' "http://127.0.0.1:${ADMIN_PORT}/dashboard/" || echo 000)"
  if [[ "$code" != "200" ]]; then
    log "GET /dashboard/ did not serve the marketplace admin (HTTP $code)"
    exit 1
  fi
  log "GET /dashboard/ serves stores and products management"
}

write_vendor_unit() {
  local bun_bin
  bun_bin="$(resolve_bun_bin)"
  log "Writing tradnest-vendor.service (bun=$bun_bin port=$VENDOR_PORT)"
  cat >/etc/systemd/system/tradnest-vendor.service <<EOF
[Unit]
Description=Tradnest vendor panel
After=network.target tradnest-api.service

[Service]
Type=simple
WorkingDirectory=$DEPLOY_DIR/apps/vendor
Environment=NODE_ENV=production
Environment=PATH=/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:/usr/bin:/bin
ExecStart=$bun_bin x vite preview --host 127.0.0.1 --port $VENDOR_PORT --strictPort
Restart=on-failure
RestartSec=5
StandardOutput=append:/var/log/tradnest-vendor.log
StandardError=append:/var/log/tradnest-vendor.err.log

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable tradnest-vendor >/dev/null
  systemctl restart tradnest-vendor
}

verify_admin_app() {
  local body
  body="$(mktemp)"
  local code
  code="$(curl -sS -o "$body" -w '%{http_code}' -H "Host: ${ORIGIN_HOST}" "http://127.0.0.1/app/" || echo 000)"
  if [[ "$code" != "200" ]] || grep -q '@vite/client' "$body" || ! grep -q 'id="medusa"' "$body"; then
    log "GET /app did not serve the built admin dashboard (HTTP $code)"
    head -c 400 "$body" >&2 || true
    echo >&2
    rm -f "$body"
    exit 1
  fi
  log "GET /app serves the built admin dashboard"
  rm -f "$body"
}

health_check() {
  log "Health checks"
  local ok=0 i
  wait_for_api_health
  verify_vendor_sellers_route
  ok=0
  for i in $(seq 1 20); do
    if curl -fsS -o /dev/null "http://127.0.0.1:${STORE_PORT}/" 2>/dev/null; then
      ok=1
      break
    fi
    sleep 2
  done
  if [[ "$ok" -ne 1 ]]; then
    log "Storefront not listening on :$STORE_PORT"
    systemctl status tradnest-storefront --no-pager || true
    journalctl -u tradnest-storefront -n 80 --no-pager || true
    tail -n 80 /var/log/tradnest-storefront.err.log || true
    ls -la "$DEPLOY_DIR/apps/storefront/.next" 2>/dev/null | head || log "missing $DEPLOY_DIR/apps/storefront/.next"
    exit 1
  fi
  ok=0
  for i in $(seq 1 20); do
    if curl -fsS -o /dev/null "http://127.0.0.1:${VENDOR_PORT}/seller/" 2>/dev/null; then
      ok=1
      break
    fi
    sleep 2
  done
  if [[ "$ok" -ne 1 ]]; then
    log "Vendor panel not listening on :$VENDOR_PORT/seller/"
    systemctl status tradnest-vendor --no-pager || true
    journalctl -u tradnest-vendor -n 80 --no-pager || true
    tail -n 80 /var/log/tradnest-vendor.err.log || true
    exit 1
  fi
  curl -fsS "http://127.0.0.1:${API_PORT}/health"
  echo
  verify_admin_app
  verify_admin_products
  log "Cutover complete"
  echo "API:            $PUBLIC_ORIGIN/health"
  echo "Storefront:     $PUBLIC_ORIGIN/"
  echo "Admin:          $PUBLIC_ORIGIN/app"
  echo "Stores:         $PUBLIC_ORIGIN/dashboard/"
  echo "Vendor:         $PUBLIC_ORIGIN/seller/"
  echo "Superadmin:     superadmin@aztrade.il"
  echo "Password:       ${TRADNEST_ADMIN_PASSWORD:-supersecret}"
  echo "Also:           rafat@tradnest.il / ${TRADNEST_ADMIN_PASSWORD:-supersecret}"
  echo "HEAD: $(git -C "$DEPLOY_DIR" rev-parse --short HEAD)"
}

ORIGIN_HOST="${PUBLIC_ORIGIN#http://}"
ORIGIN_HOST="${ORIGIN_HOST#https://}"
ORIGIN_HOST="${ORIGIN_HOST%/}"

ensure_host_stack

if [[ "${TRADNEST_STEP:-}" == "api" ]]; then
  log "API+nginx only (no storefront rebuild)"
  ensure_product_id_columns
  build_mercur_core
  build_admin_dashboard
  ensure_http_session_cookies
  write_api_unit
  start_tradnest_api
  wait_for_api_health
  verify_vendor_sellers_route
  install_nginx_vhost
  verify_admin_app
  verify_admin_session_cookie
  verify_admin_products
  verify_store_products
  log "HEAD: $(git -C "$DEPLOY_DIR" rev-parse --short HEAD)"
  exit 0
fi

if [[ "${TRADNEST_STEP:-}" == "nginx" ]]; then
  log "nginx-only switch (no full monorepo rebuild)"
  ensure_product_id_columns
  build_mercur_core
  build_admin_dashboard
  ensure_http_session_cookies
  ensure_storefront_revalidate
  write_api_unit
  start_tradnest_api
  wait_for_api_health
  ensure_platform_admin
  ensure_israel_region
  ensure_published_products_on_default_channel
  ensure_default_offer_stock
  ensure_default_seller_shipping
  ensure_storefront_publishable_key
  build_vendor_spa
  write_vendor_unit
  build_marketplace_admin
  write_marketplace_admin_unit
  log "Rebuild storefront so catalog fields and publishable key are inlined"
  ( cd "$DEPLOY_DIR/apps/storefront" && bun run build )
  write_storefront_unit
  sleep 6
  install_nginx_vhost
  verify_admin_session_cookie
  verify_marketplace_admin
  verify_store_products
  health_check
  exit 0
fi

if [[ "${TRADNEST_STEP:-}" == "admin" ]]; then
  log "Create/reset platform superadmin users (no rebuild)"
  wait_for_api_health
  ensure_platform_admin
  ensure_israel_region
  ensure_published_products_on_default_channel
  ensure_storefront_revalidate
  start_tradnest_api
  wait_for_api_health
  ensure_default_offer_stock
  ensure_default_seller_shipping
  bust_storefront_catalog_cache
  echo "API:            $PUBLIC_ORIGIN/health"
  echo "Storefront:     $PUBLIC_ORIGIN/"
  echo "Admin:          $PUBLIC_ORIGIN/app"
  echo "Stores:         $PUBLIC_ORIGIN/dashboard/"
  echo "Vendor:         $PUBLIC_ORIGIN/seller/"
  echo "Superadmin:     superadmin@aztrade.il"
  echo "Password:       ${TRADNEST_ADMIN_PASSWORD:-supersecret}"
  echo "Also:           rafat@tradnest.il / ${TRADNEST_ADMIN_PASSWORD:-supersecret}"
  echo "HEAD: $(git -C "$DEPLOY_DIR" rev-parse --short HEAD)"
  exit 0
fi

if [[ "${TRADNEST_STEP:-}" == "seed" ]]; then
  ensure_platform_admin
  ensure_israel_region
  ensure_product_id_columns
  ensure_http_session_cookies
  build_mercur_core
  write_api_unit
  start_tradnest_api
  wait_for_api_health
  verify_admin_session_cookie
  verify_admin_products
  log "Seeding Israel / Hebrew demo catalog"
  medusa_cli exec ./src/scripts/seed-israel-he.ts
  ensure_published_products_on_default_channel
  bust_storefront_catalog_cache
  exit 0
fi

log "Discovering existing DATABASE_URL"
OLD_ENV=""
if OLD_ENV="$(find_env_file)"; then
  log "Using credentials from $OLD_ENV"
else
  log "No existing .env with DATABASE_URL found"
fi

API_ENV="$DEPLOY_DIR/apps/api/.env"
STORE_ENV="$DEPLOY_DIR/apps/storefront/.env"

if [[ -n "$OLD_ENV" ]]; then
  cp "$OLD_ENV" "$API_ENV"
else
  touch "$API_ENV"
fi
ensure_local_database

upsert "$API_ENV" PORT "$API_PORT"
upsert "$API_ENV" NODE_ENV development
upsert "$API_ENV" STORE_CORS "$PUBLIC_ORIGIN,http://127.0.0.1:$STORE_PORT"
upsert "$API_ENV" ADMIN_CORS "$PUBLIC_ORIGIN,http://127.0.0.1:9000"
upsert "$API_ENV" VENDOR_CORS "$PUBLIC_ORIGIN"
upsert "$API_ENV" AUTH_CORS "$PUBLIC_ORIGIN,http://127.0.0.1:9000,http://127.0.0.1:7001,http://127.0.0.1:7002"
upsert "$API_ENV" FILE_BACKEND_URL "${PUBLIC_ORIGIN}/static"
upsert "$API_ENV" MERCUR_VENDOR_URL "${PUBLIC_ORIGIN}/seller/"
grep -q '^JWT_SECRET=' "$API_ENV" || upsert "$API_ENV" JWT_SECRET supersecret
grep -q '^COOKIE_SECRET=' "$API_ENV" || upsert "$API_ENV" COOKIE_SECRET supersecret
grep -q '^REDIS_URL=' "$API_ENV" || upsert "$API_ENV" REDIS_URL redis://127.0.0.1:6379
ensure_http_session_cookies

if ! grep -qE '^DATABASE_URL=.+' "$API_ENV"; then
  echo "DATABASE_URL is missing in $API_ENV. Refusing to cut over an empty database." >&2
  echo "Put the live Medusa DATABASE_URL into $API_ENV and rerun cutover." >&2
  exit 1
fi

: >"$STORE_ENV"
if [[ -n "$OLD_ENV" ]]; then
  copy_key "$OLD_ENV" "$STORE_ENV" NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  copy_key "$OLD_ENV" "$STORE_ENV" NEXT_PUBLIC_STRIPE_KEY
  copy_key "$OLD_ENV" "$STORE_ENV" REVALIDATE_SECRET
fi
upsert "$STORE_ENV" MEDUSA_BACKEND_URL "http://127.0.0.1:${API_PORT}"
upsert "$STORE_ENV" NEXT_PUBLIC_BASE_URL "$PUBLIC_ORIGIN"
upsert "$STORE_ENV" NEXT_PUBLIC_DEFAULT_REGION il
upsert "$STORE_ENV" NEXT_PUBLIC_SITE_NAME Tradnest
upsert "$STORE_ENV" NEXT_PUBLIC_SITE_DESCRIPTION "Tradnest B2B wholesale marketplace"
upsert "$STORE_ENV" NEXT_PUBLIC_VENDOR_URL "${PUBLIC_ORIGIN}/seller/"
upsert "$STORE_ENV" REVALIDATE_SECRET "$(grep -E '^STOREFRONT_REVALIDATE_SECRET=' "$API_ENV" | cut -d= -f2- || echo supersecret)"
ensure_storefront_revalidate

export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=3072}"
export BUN_INSTALL_CACHE_DIR="${BUN_INSTALL_CACHE_DIR:-/root/.bun/install/cache}"
mkdir -p "$BUN_INSTALL_CACHE_DIR"

log "bun install (monorepo)"
cd "$DEPLOY_DIR"
bun install

log "Build workspace packages (cli before core)"
cd "$DEPLOY_DIR"
bunx turbo run build --filter=@mercurjs/core... --filter=@mercurjs/client...
build_vendor_spa
build_marketplace_admin

log "Medusa migrate (skip interactive link prompts; do not drop b2b-starter link tables)"
cd "$DEPLOY_DIR/apps/api"
# The live DB is b2b-starter (company/approval/cart links). Mercur does not
# define those links; an unattended "select all" would DELETE them.
# --skip-links runs module migrations only (including quote_request).
# --execute-safe then creates Mercur's new link tables and ignores deletes.
medusa_cli db:migrate --skip-links
medusa_cli db:sync-links --execute-safe
ensure_product_id_columns

build_admin_dashboard
write_api_unit

log "Stopping processes on :$API_PORT and :$STORE_PORT (old Medusa/Next)"
for port in "$API_PORT" "$STORE_PORT"; do
  if command -v fuser >/dev/null; then
    fuser -k "${port}/tcp" 2>/dev/null || true
  fi
  pids="$(ss -lptn "sport = :$port" 2>/dev/null | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | sort -u || true)"
  if [[ -n "${pids:-}" ]]; then
    # shellcheck disable=SC2086
    kill $pids 2>/dev/null || true
    sleep 2
    # shellcheck disable=SC2086
    kill -9 $pids 2>/dev/null || true
  fi
done

# Stop common unit names without failing if absent
for unit in medusa medusa-server nextjs storefront; do
  systemctl stop "$unit" 2>/dev/null || true
done
if command -v pm2 >/dev/null; then
  pm2 stop all 2>/dev/null || true
fi

start_tradnest_api
wait_for_api_health
ensure_platform_admin
ensure_israel_region
ensure_published_products_on_default_channel
ensure_storefront_revalidate
ensure_default_offer_stock
ensure_default_seller_shipping
ensure_storefront_publishable_key
log "Build storefront after publishable key is in .env"
( cd "$DEPLOY_DIR/apps/storefront" && bun run build )
write_storefront_unit
write_vendor_unit
write_marketplace_admin_unit

install_nginx_vhost
verify_admin_session_cookie
health_check
