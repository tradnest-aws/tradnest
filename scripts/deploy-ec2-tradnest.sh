#!/usr/bin/env bash
# Inspect or deploy Tradnest on the eu-north-1 EC2 box.
#
# AZTrade staging (i-00290a4abaa5cded4, branch cursor/aztrade-b2b-storefront):
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-aztrade-staging.sh inspect
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-aztrade-staging.sh deploy
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-aztrade-staging.sh cutover
#
# Run on a machine that has AWS profile `tradnest` (your Mac, not the cloud VM):
#
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-tradnest.sh ensure-ssm
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-tradnest.sh inspect
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-tradnest.sh deploy
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-tradnest.sh open-ssh
#
# Prefers SSM Run Command. `ensure-ssm` attaches AmazonSSMManagedInstanceCore
# (creates profile TradnestEC2SSM if the instance has none). If SSM still
# never comes Online, open SSH from your IP and set TRADNEST_SSH_HOST.
set -euo pipefail

PROFILE="${AWS_PROFILE:-tradnest}"
REGION="${AWS_REGION:-eu-north-1}"
DEFAULT_INSTANCE_ID="i-001784445ba93c534"
DEFAULT_PUBLIC_IP="13.60.11.98"
INSTANCE_ID="${TRADNEST_INSTANCE_ID:-$DEFAULT_INSTANCE_ID}"
REPO_URL="${TRADNEST_REPO_URL:-https://github.com/tradnest-aws/tradnest.git}"
BRANCH="${TRADNEST_BRANCH:-cursor/b2b-multi-vendor-storefront-81d5}"
DEPLOY_DIR="${TRADNEST_DEPLOY_DIR:-/opt/tradnest}"
SSM_PROFILE_NAME="${TRADNEST_SSM_PROFILE:-TradnestEC2SSM}"
ACTION="${1:-inspect}"

export AWS_PROFILE="$PROFILE"
# `aws login` refreshes with CreateOAuth2Token in the session region. Forcing
# eu-north-1 makes that call ValidationException INVALID_REQUEST. Leave the
# profile's login region in place; EC2 and SSM calls pass --region themselves.
unset AWS_REGION AWS_DEFAULT_REGION

log() { echo "→ $*"; }

need_aws() {
  local err
  err="$(mktemp)"
  if ! aws sts get-caller-identity >/dev/null 2>"$err"; then
    echo "AWS profile '$PROFILE' is not usable from this machine." >&2
    cat "$err" >&2
    rm -f "$err"
    echo "Configure it locally (do not paste access keys into chat)." >&2
    exit 1
  fi
  rm -f "$err"
}

# Refresh the login token in the profile region, then call EC2 or SSM in $REGION.
# A --region on the service call would otherwise send CreateOAuth2Token to eu-north-1.
aws_regional() {
  local service="$1"
  shift
  aws sts get-caller-identity >/dev/null
  aws "$service" --region "$REGION" "$@"
}

# Cutover writes TRADNEST_PUBLIC_ORIGIN from this IP. Do not keep the default
# production address when targeting another instance.
resolve_public_ip() {
  if [[ -n "${TRADNEST_PUBLIC_IP:-}" ]]; then
    PUBLIC_IP="$TRADNEST_PUBLIC_IP"
    return
  fi
  if [[ -n "${TRADNEST_SSH_HOST:-}" && "$TRADNEST_SSH_HOST" == *@* ]]; then
    PUBLIC_IP="${TRADNEST_SSH_HOST##*@}"
    return
  fi
  if [[ "$INSTANCE_ID" == "$DEFAULT_INSTANCE_ID" ]]; then
    PUBLIC_IP="$DEFAULT_PUBLIC_IP"
    return
  fi
  need_aws
  local ip
  ip="$(aws_regional ec2 describe-instances \
    --instance-ids "$INSTANCE_ID" \
    --query 'Reservations[0].Instances[0].PublicIpAddress' \
    --output text 2>/dev/null || true)"
  if [[ -z "$ip" || "$ip" == "None" ]]; then
    ip="$(aws_regional ec2 describe-instances \
      --instance-ids "$INSTANCE_ID" \
      --query 'Reservations[0].Instances[0].PrivateIpAddress' \
      --output text 2>/dev/null || true)"
  fi
  if [[ -z "$ip" || "$ip" == "None" ]]; then
    echo "Could not resolve an IP for $INSTANCE_ID in $REGION. Set TRADNEST_PUBLIC_IP or AWS_REGION." >&2
    exit 1
  fi
  PUBLIC_IP="$ip"
  log "Resolved $INSTANCE_ID → $PUBLIC_IP"
}

ssm_online() {
  aws_regional ssm describe-instance-information \
    --filters "Key=InstanceIds,Values=$INSTANCE_ID" \
    --query 'InstanceInformationList[0].PingStatus' \
    --output text 2>/dev/null || echo "None"
}

instance_profile_arn() {
  aws_regional ec2 describe-instances \
    --instance-ids "$INSTANCE_ID" \
    --query 'Reservations[0].Instances[0].IamInstanceProfile.Arn' \
    --output text
}

ensure_ssm_role() {
  need_aws
  local existing
  existing="$(instance_profile_arn)"
  if [[ -n "$existing" && "$existing" != "None" ]]; then
    local pname
    pname="${existing##*/}"
    log "Instance already has profile $pname — attaching AmazonSSMManagedInstanceCore to its role(s)"
    local roles
    roles="$(aws iam get-instance-profile \
      --instance-profile-name "$pname" \
      --query 'InstanceProfile.Roles[].RoleName' \
      --output text)"
    local role
    for role in $roles; do
      aws iam attach-role-policy \
        --role-name "$role" \
        --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore \
        2>/dev/null || true
      log "Ensured SSM policy on role $role"
    done
    return
  fi

  log "No instance profile — creating $SSM_PROFILE_NAME"
  local trust
  trust="$(mktemp)"
  cat >"$trust" <<'JSON'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "ec2.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}
JSON
  aws iam get-role --role-name "$SSM_PROFILE_NAME" >/dev/null 2>&1 || \
    aws iam create-role \
      --role-name "$SSM_PROFILE_NAME" \
      --assume-role-policy-document "file://$trust" >/dev/null
  rm -f "$trust"

  aws iam attach-role-policy \
    --role-name "$SSM_PROFILE_NAME" \
    --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore \
    2>/dev/null || true

  aws iam get-instance-profile --instance-profile-name "$SSM_PROFILE_NAME" >/dev/null 2>&1 || \
    aws iam create-instance-profile --instance-profile-name "$SSM_PROFILE_NAME" >/dev/null

  aws iam add-role-to-instance-profile \
    --instance-profile-name "$SSM_PROFILE_NAME" \
    --role-name "$SSM_PROFILE_NAME" \
    2>/dev/null || true

  log "Waiting 12s for IAM to propagate"
  sleep 12

  aws_regional ec2 associate-iam-instance-profile \
    --instance-id "$INSTANCE_ID" \
    --iam-instance-profile "Name=$SSM_PROFILE_NAME" >/dev/null
  log "Associated instance profile $SSM_PROFILE_NAME with $INSTANCE_ID"
}

wait_for_ssm() {
  local ping tries="${1:-36}"
  log "Waiting for SSM Online (up to $((tries * 10))s)"
  for _ in $(seq 1 "$tries"); do
    ping="$(ssm_online)"
    if [[ "$ping" == "Online" ]]; then
      log "SSM is Online"
      return 0
    fi
    printf '.'
    sleep 10
  done
  echo
  return 1
}

open_ssh() {
  need_aws
  local my_ip sg
  my_ip="$(curl -fsS --max-time 10 https://checkip.amazonaws.com | tr -d '[:space:]')"
  if [[ ! "$my_ip" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "Could not determine your public IP ($my_ip)" >&2
    exit 1
  fi
  sg="$(aws_regional ec2 describe-instances \
    --instance-ids "$INSTANCE_ID" \
    --query 'Reservations[0].Instances[0].SecurityGroups[0].GroupId' \
    --output text)"
  log "Authorizing tcp/22 from ${my_ip}/32 on $sg"
  aws_regional ec2 authorize-security-group-ingress \
    --group-id "$sg" \
    --protocol tcp \
    --port 22 \
    --cidr "${my_ip}/32" \
    >/dev/null 2>&1 || log "Rule may already exist (ok)"
  local key
  key="$(aws_regional ec2 describe-instances \
    --instance-ids "$INSTANCE_ID" \
    --query 'Reservations[0].Instances[0].KeyName' \
    --output text)"
  echo
  echo "SSH from this Mac (use the .pem that matches key pair: $key):"
  echo "  Amazon Linux: TRADNEST_SSH_HOST=ec2-user@$PUBLIC_IP AWS_PROFILE=$PROFILE $0 inspect"
  echo "  Ubuntu:       TRADNEST_SSH_HOST=ubuntu@$PUBLIC_IP AWS_PROFILE=$PROFILE $0 inspect"
  echo "  ssh -i ~/.ssh/${key}.pem ec2-user@$PUBLIC_IP"
}

open_http() {
  need_aws
  local sg
  sg="$(aws_regional ec2 describe-instances \
    --instance-ids "$INSTANCE_ID" \
    --query 'Reservations[0].Instances[0].SecurityGroups[0].GroupId' \
    --output text)"
  log "Authorizing tcp/80 from 0.0.0.0/0 on $sg"
  aws_regional ec2 authorize-security-group-ingress \
    --group-id "$sg" \
    --protocol tcp \
    --port 80 \
    --cidr "0.0.0.0/0" \
    >/dev/null 2>&1 || log "Rule may already exist (ok)"
  echo "HTTP: http://$PUBLIC_IP/"
}

run_remote() {
  local script="$1"
  if [[ -n "${TRADNEST_SSH_HOST:-}" ]]; then
    log "SSH ${TRADNEST_SSH_HOST}"
    local ssh_opts=(
      -o ConnectTimeout=10
      -o StrictHostKeyChecking=accept-new
      -o ServerAliveInterval=15
      -o ServerAliveCountMax=240
    )
    if [[ -n "${TRADNEST_SSH_KEY:-}" ]]; then
      ssh_opts+=(-i "$TRADNEST_SSH_KEY")
    fi
    ssh "${ssh_opts[@]}" "$TRADNEST_SSH_HOST" "sudo bash -s" <<<"$script"
    return
  fi

  need_aws
  local ping
  ping="$(ssm_online)"
  if [[ "$ping" != "Online" ]]; then
    log "SSM not Online ($ping) — attaching IAM and waiting"
    ensure_ssm_role
    if ! wait_for_ssm 36; then
      echo "SSM still not Online. The agent may be missing on the AMI." >&2
      echo "Open SSH from this Mac, then rerun:" >&2
      echo "  AWS_PROFILE=$PROFILE $0 open-ssh" >&2
      echo "  TRADNEST_SSH_HOST=ec2-user@$PUBLIC_IP TRADNEST_SSH_KEY=~/.ssh/<keypair>.pem AWS_PROFILE=$PROFILE $0 $ACTION" >&2
      exit 1
    fi
  fi

  log "SSM SendCommand on $INSTANCE_ID"
  local payload
  payload="$(mktemp)"
  python3 - "$INSTANCE_ID" "$ACTION" "$script" "$payload" <<'PY'
import json, sys
instance_id, action, script, out = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
with open(out, "w") as f:
    json.dump({
        "InstanceIds": [instance_id],
        "DocumentName": "AWS-RunShellScript",
        "Comment": f"tradnest {action}",
        "TimeoutSeconds": 7200,
        "Parameters": {
            "commands": [script],
            "executionTimeout": ["7200"],
        },
    }, f)
PY
  local cmd_id
  cmd_id="$(aws_regional ssm send-command \
    --cli-input-json "file://$payload" \
    --query 'Command.CommandId' \
    --output text)"
  rm -f "$payload"

  log "Waiting for command $cmd_id (nginx/api builds can take 20–40 min; this line stays quiet until status changes)"
  local status="Pending"
  local n=0
  for _ in $(seq 1 720); do
    n=$((n + 1))
    status="$(aws_regional ssm get-command-invocation \
      --command-id "$cmd_id" \
      --instance-id "$INSTANCE_ID" \
      --query 'Status' \
      --output text 2>/dev/null || echo Pending)"
    case "$status" in
      Success|Failed|Cancelled|TimedOut) break ;;
    esac
    if (( n % 6 == 0 )); then
      log "still $status after $((n * 5))s — remote log: /var/log/tradnest-cutover.log"
    fi
    sleep 5
  done

  aws_regional ssm get-command-invocation \
    --command-id "$cmd_id" \
    --instance-id "$INSTANCE_ID" \
    --query '{Status:Status,Stdout:StandardOutputContent,Stderr:StandardErrorContent}' \
    --output json
}

resolve_public_ip

INSPECT_REMOTE=$(cat <<'REMOTE'
set -eu
echo "=== identity ==="
id; hostname; date -Is; uname -a
echo
echo "=== os ==="
cat /etc/os-release 2>/dev/null || true
echo
echo "=== listeners ==="
(ss -tlnp || netstat -tlnp) 2>/dev/null | head -80
echo
echo "=== nginx sites ==="
ls -la /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null || true
for f in /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf; do
  [ -f "$f" ] || continue
  echo "----- $f -----"
  cat "$f"
done
echo
echo "=== systemd (medusa/mercur/tradnest/nginx) ==="
systemctl list-units --type=service --all --no-pager 2>/dev/null | grep -iE 'medusa|mercur|tradnest|nextjs|nginx|pm2|docker|postgres|redis' || true
echo
echo "=== docker ==="
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Ports}}\t{{.Status}}' 2>/dev/null || echo 'docker not available'
echo
echo "=== git checkouts ==="
find /home /opt /var/www /root /srv /ubuntu -name .git -type d 2>/dev/null | head -40
echo
echo "=== remotes ==="
while IFS= read -r g; do
  [ -n "$g" ] || continue
  root="$(dirname "$g")"
  echo "-- $root"
  git -C "$root" remote -v 2>/dev/null | head -4
  git -C "$root" rev-parse --abbrev-ref HEAD 2>/dev/null || true
  git -C "$root" log -1 --oneline 2>/dev/null || true
done < <(find /home /opt /var/www /root /srv -name .git -type d 2>/dev/null | head -20)
echo
echo "=== .env candidates ==="
find /home /opt /var/www /root /srv -name '.env' -o -name '.env.production' 2>/dev/null | head -40
echo
echo "=== bun/node/yarn ==="
command -v bun || true
command -v node || true
command -v yarn || true
command -v npm || true
command -v git || true
command -v psql || true
command -v nginx || true
command -v dnf || true
command -v apt-get || true
node -v 2>/dev/null || true
bun -v 2>/dev/null || true
echo
echo "=== inspect ok ==="
REMOTE
)

DEPLOY_REMOTE=$(cat <<REMOTE
set -eu
# SSM Run Command leaves HOME unset; set -u then aborts on \$HOME.
export HOME="\${HOME:-/root}"
REPO_URL='$REPO_URL'
BRANCH='$BRANCH'
DEPLOY_DIR='$DEPLOY_DIR'
log() { echo "[deploy] \$*"; }

if ! command -v git >/dev/null; then
  if command -v dnf >/dev/null; then
    # AL2023 ships curl-minimal; installing curl conflicts with it.
    dnf install -y git
  else
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -y
    apt-get install -y git curl ca-certificates
  fi
fi

if ! command -v bun >/dev/null; then
  log "Installing bun"
  curl -fsSL https://bun.sh/install | bash
  export PATH="\$HOME/.bun/bin:/root/.bun/bin:\$PATH"
fi
export PATH="\$HOME/.bun/bin:/root/.bun/bin:/usr/local/bin:\$PATH"
# systemd ExecStart often points at /usr/local/bin/bun (203/EXEC if missing/dangling)
mkdir -p /usr/local/bin
if [ -x /root/.bun/bin/bun ]; then
  ln -sfn /root/.bun/bin/bun /usr/local/bin/bun
elif [ -x "\$HOME/.bun/bin/bun" ]; then
  ln -sfn "\$HOME/.bun/bin/bun" /usr/local/bin/bun
fi

mkdir -p "\$DEPLOY_DIR"
if [ -d "\$DEPLOY_DIR/.git" ]; then
  log "Fetching \$BRANCH in \$DEPLOY_DIR"
  cd "\$DEPLOY_DIR"
  git remote set-url origin "\$REPO_URL" || git remote add origin "\$REPO_URL"
  git fetch --prune origin "+refs/heads/\$BRANCH:refs/remotes/origin/\$BRANCH"
  git checkout -B "\$BRANCH" "origin/\$BRANCH"
  git reset --hard "origin/\$BRANCH"
else
  log "Cloning \$REPO_URL (\$BRANCH) → \$DEPLOY_DIR"
  rm -rf "\$DEPLOY_DIR"
  git clone --branch "\$BRANCH" --single-branch "\$REPO_URL" "\$DEPLOY_DIR"
  cd "\$DEPLOY_DIR"
fi

log "Now at \$(git rev-parse --short HEAD) — \$(git log -1 --pretty=%s)"
log "Staged at \$DEPLOY_DIR. Existing nginx Medusa/Next app was NOT replaced."
log "Cut over only after confirming DB/.env and writing systemd + nginx for API + storefront."
echo "HEAD=\$(git rev-parse HEAD)"
REMOTE
)

CUTOVER_REMOTE=$(cat <<REMOTE
set -eu
REPO_URL='$REPO_URL'
BRANCH='$BRANCH'
DEPLOY_DIR='$DEPLOY_DIR'
PUBLIC_IP='$PUBLIC_IP'
log() { echo "[cutover] \$*"; }

export PATH="/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:\$PATH"
cd "\$DEPLOY_DIR"
git remote set-url origin "\$REPO_URL" || true
git fetch --prune origin "+refs/heads/\$BRANCH:refs/remotes/origin/\$BRANCH"
git checkout -B "\$BRANCH" "origin/\$BRANCH"
git reset --hard "origin/\$BRANCH"
log "Now at \$(git rev-parse --short HEAD)"
chmod +x scripts/ec2-cutover-remote.sh scripts/patch-medusa-session-cookie.sh scripts/patch-medusa-admin-jwt.sh scripts/ensure-product-id-columns.sh
export TRADNEST_DEPLOY_DIR="\$DEPLOY_DIR"
export TRADNEST_PUBLIC_ORIGIN="http://\$PUBLIC_IP"
# SSM keeps only the first 24KB. Full log stays on the box; print the tail.
set +e
bash scripts/ec2-cutover-remote.sh > /var/log/tradnest-cutover.log 2>&1
code=\$?
set -e
echo "EXIT=\$code"
echo "----- tail /var/log/tradnest-cutover.log -----"
tail -n 120 /var/log/tradnest-cutover.log
if [ "\$code" -ne 0 ]; then
  echo "----- dmesg -----"
  dmesg -T 2>/dev/null | tail -n 15 || true
fi
exit \$code
REMOTE
)

NGINX_REMOTE=$(cat <<REMOTE
set -eu
REPO_URL='$REPO_URL'
BRANCH='$BRANCH'
DEPLOY_DIR='$DEPLOY_DIR'
PUBLIC_IP='$PUBLIC_IP'
log() { echo "[nginx] \$*"; }

export PATH="/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:\$PATH"
cd "\$DEPLOY_DIR"
git remote set-url origin "\$REPO_URL" || true
git fetch --prune origin "+refs/heads/\$BRANCH:refs/remotes/origin/\$BRANCH"
git checkout -B "\$BRANCH" "origin/\$BRANCH"
git reset --hard "origin/\$BRANCH"
log "Now at \$(git rev-parse --short HEAD)"
chmod +x scripts/ec2-cutover-remote.sh scripts/patch-medusa-session-cookie.sh scripts/patch-medusa-admin-jwt.sh scripts/ensure-product-id-columns.sh
export TRADNEST_DEPLOY_DIR="\$DEPLOY_DIR"
export TRADNEST_PUBLIC_ORIGIN="http://\$PUBLIC_IP"
export TRADNEST_STEP=nginx
# SSM keeps only the first 24KB. Full log stays on the box; print the tail.
set +e
bash scripts/ec2-cutover-remote.sh > /var/log/tradnest-cutover.log 2>&1
code=\$?
set -e
echo "EXIT=\$code"
echo "----- tail /var/log/tradnest-cutover.log -----"
tail -n 120 /var/log/tradnest-cutover.log
if [ "\$code" -ne 0 ]; then
  echo "----- dmesg -----"
  dmesg -T 2>/dev/null | tail -n 15 || true
fi
exit \$code
REMOTE
)

SEED_REMOTE=$(cat <<REMOTE
set -eu
REPO_URL='$REPO_URL'
BRANCH='$BRANCH'
DEPLOY_DIR='$DEPLOY_DIR'
PUBLIC_IP='$PUBLIC_IP'
log() { echo "[seed] \$*"; }

export PATH="/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:\$PATH"
cd "\$DEPLOY_DIR"
git remote set-url origin "\$REPO_URL" || true
git fetch --prune origin "+refs/heads/\$BRANCH:refs/remotes/origin/\$BRANCH"
git checkout -B "\$BRANCH" "origin/\$BRANCH"
git reset --hard "origin/\$BRANCH"
log "Now at \$(git rev-parse --short HEAD)"
chmod +x scripts/ec2-cutover-remote.sh scripts/patch-medusa-session-cookie.sh scripts/patch-medusa-admin-jwt.sh scripts/ensure-product-id-columns.sh
export TRADNEST_DEPLOY_DIR="\$DEPLOY_DIR"
export TRADNEST_PUBLIC_ORIGIN="http://\$PUBLIC_IP"
export TRADNEST_STEP=seed
# SSM keeps only the first 24KB. Full log stays on the box; print the tail.
set +e
bash scripts/ec2-cutover-remote.sh > /var/log/tradnest-cutover.log 2>&1
code=\$?
set -e
echo "EXIT=\$code"
echo "----- tail /var/log/tradnest-cutover.log -----"
tail -n 120 /var/log/tradnest-cutover.log
if [ "\$code" -ne 0 ]; then
  echo "----- dmesg -----"
  dmesg -T 2>/dev/null | tail -n 15 || true
fi
exit \$code
REMOTE
)

API_REMOTE=$(cat <<REMOTE
set -eu
REPO_URL='$REPO_URL'
BRANCH='$BRANCH'
DEPLOY_DIR='$DEPLOY_DIR'
PUBLIC_IP='$PUBLIC_IP'
log() { echo "[api] \$*"; }

export PATH="/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:\$PATH"
cd "\$DEPLOY_DIR"
git remote set-url origin "\$REPO_URL" || true
git fetch --prune origin "+refs/heads/\$BRANCH:refs/remotes/origin/\$BRANCH"
git checkout -B "\$BRANCH" "origin/\$BRANCH"
git reset --hard "origin/\$BRANCH"
log "Now at \$(git rev-parse --short HEAD)"
chmod +x scripts/ec2-cutover-remote.sh scripts/patch-medusa-session-cookie.sh scripts/patch-medusa-admin-jwt.sh scripts/ensure-product-id-columns.sh
export TRADNEST_DEPLOY_DIR="\$DEPLOY_DIR"
export TRADNEST_PUBLIC_ORIGIN="http://\$PUBLIC_IP"
export TRADNEST_STEP=api
# SSM keeps only the first 24KB. Full log stays on the box; print the tail.
set +e
bash scripts/ec2-cutover-remote.sh > /var/log/tradnest-cutover.log 2>&1
code=\$?
set -e
echo "EXIT=\$code"
echo "----- tail /var/log/tradnest-cutover.log -----"
tail -n 120 /var/log/tradnest-cutover.log
if [ "\$code" -ne 0 ]; then
  echo "----- dmesg -----"
  dmesg -T 2>/dev/null | tail -n 15 || true
fi
exit \$code
REMOTE
)

ADMIN_REMOTE=$(cat <<REMOTE
set -eu
REPO_URL='$REPO_URL'
BRANCH='$BRANCH'
DEPLOY_DIR='$DEPLOY_DIR'
PUBLIC_IP='$PUBLIC_IP'
log() { echo "[admin] \$*"; }

export PATH="/usr/local/bin:/root/.bun/bin:/home/ubuntu/.bun/bin:/home/ec2-user/.bun/bin:\$PATH"
cd "\$DEPLOY_DIR"
git remote set-url origin "\$REPO_URL" || true
git fetch --prune origin "+refs/heads/\$BRANCH:refs/remotes/origin/\$BRANCH"
git checkout -B "\$BRANCH" "origin/\$BRANCH"
git reset --hard "origin/\$BRANCH"
log "Now at \$(git rev-parse --short HEAD)"
chmod +x scripts/ec2-cutover-remote.sh scripts/patch-medusa-session-cookie.sh scripts/patch-medusa-admin-jwt.sh scripts/ensure-product-id-columns.sh
export TRADNEST_DEPLOY_DIR="\$DEPLOY_DIR"
export TRADNEST_PUBLIC_ORIGIN="http://\$PUBLIC_IP"
export TRADNEST_STEP=admin
set +e
bash scripts/ec2-cutover-remote.sh > /var/log/tradnest-cutover.log 2>&1
code=\$?
set -e
echo "EXIT=\$code"
echo "----- tail /var/log/tradnest-cutover.log -----"
tail -n 80 /var/log/tradnest-cutover.log
if [ "\$code" -ne 0 ]; then
  echo "----- dmesg -----"
  dmesg -T 2>/dev/null | tail -n 15 || true
fi
exit \$code
REMOTE
)

case "$ACTION" in
  ensure-ssm)
    echo "Instance $INSTANCE_ID ($PUBLIC_IP) region $REGION profile $PROFILE"
    ensure_ssm_role
    if wait_for_ssm 36; then
      echo "SSM ready. Next: AWS_PROFILE=$PROFILE $0 deploy"
    else
      echo "SSM still not Online after attaching IAM. Run: AWS_PROFILE=$PROFILE $0 open-ssh" >&2
      exit 1
    fi
    ;;
  open-ssh)
    open_ssh
    ;;
  open-http)
    echo "Instance $INSTANCE_ID ($PUBLIC_IP) region $REGION profile $PROFILE"
    open_http
    ;;
  inspect)
    echo "Instance $INSTANCE_ID ($PUBLIC_IP) region $REGION profile $PROFILE"
    run_remote "$INSPECT_REMOTE"
    ;;
  deploy)
    echo "Instance $INSTANCE_ID ($PUBLIC_IP) clone $REPO_URL#$BRANCH → $DEPLOY_DIR"
    echo "This stages the Mercur/Tradnest tree; it does not rewrite live nginx."
    run_remote "$DEPLOY_REMOTE"
    ;;
  cutover)
    echo "Instance $INSTANCE_ID ($PUBLIC_IP) CUTOVER $REPO_URL#$BRANCH"
    echo "This builds API + storefront, reuses DATABASE_URL if found, and rewrites nginx."
    run_remote "$CUTOVER_REMOTE"
    ;;
  nginx)
    echo "Instance $INSTANCE_ID ($PUBLIC_IP) nginx-only switch"
    echo "Rebuilds storefront + vendor + nginx. Does not rebuild the Medusa API."
    echo "Seller onboarding POST /vendor/sellers needs the API target if that route 404s."
    run_remote "$NGINX_REMOTE"
    ;;
  api)
    echo "Instance $INSTANCE_ID ($PUBLIC_IP) API restart + nginx (no storefront rebuild)"
    echo "Rebuilds @mercurjs/core and restarts Medusa so /vendor/* routes are loaded."
    run_remote "$API_REMOTE"
    ;;
  seed)
    echo "Instance $INSTANCE_ID ($PUBLIC_IP) seed Israel/Hebrew demo catalog"
    run_remote "$SEED_REMOTE"
    ;;
  admin)
    echo "Instance $INSTANCE_ID ($PUBLIC_IP) ensure platform superadmin (no rebuild)"
    run_remote "$ADMIN_REMOTE"
    ;;
  *)
    echo "Usage: $0 inspect|deploy|cutover|nginx|api|seed|admin|ensure-ssm|open-ssh|open-http" >&2
    exit 1
    ;;
esac
