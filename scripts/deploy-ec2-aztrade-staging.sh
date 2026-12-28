#!/usr/bin/env bash
# Deploy the AZTrade storefront branch to the staging EC2 instance.
#
# This is the box Amin named as staging: i-00290a4abaa5cded4.
# Run it on a machine that has AWS profile `tradnest` (your Mac), not the
# cloud agent VM. Do not paste access keys into chat.
#
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-aztrade-staging.sh inspect
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-aztrade-staging.sh deploy
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-aztrade-staging.sh cutover
#   AWS_PROFILE=tradnest ./scripts/deploy-ec2-aztrade-staging.sh admin
#
# `deploy` clones/updates the tree at /opt/tradnest and does not rewrite nginx.
# `cutover` builds API + storefront, reuses DATABASE_URL if one exists on the
# box, and switches nginx. First time on a fresh Amazon Linux 2023 box:
# inspect (blank is ok), open-http, deploy, then cutover. Cutover installs
# nginx, Postgres, Redis, and bun. If SSM is not Online: ensure-ssm, or
# open-ssh and rerun with TRADNEST_SSH_HOST / TRADNEST_SSH_KEY (ec2-user).
#
# Optional env:
#   AWS_REGION                 default: probe common regions for the instance
#   TRADNEST_INSTANCE_ID       default: i-00290a4abaa5cded4
#   TRADNEST_BRANCH            default: cursor/aztrade-b2b-storefront
#   TRADNEST_PUBLIC_IP         default: looked up from the instance
#   TRADNEST_DEPLOY_DIR        default: /opt/tradnest
#   TRADNEST_SSH_HOST          ec2-user@<ip> if SSM is unavailable
#   TRADNEST_SSH_KEY           path to the instance key pair .pem
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ACTION="${1:-inspect}"

export AWS_PROFILE="${AWS_PROFILE:-tradnest}"
export TRADNEST_INSTANCE_ID="${TRADNEST_INSTANCE_ID:-i-00290a4abaa5cded4}"
export TRADNEST_BRANCH="${TRADNEST_BRANCH:-cursor/aztrade-b2b-storefront}"
export TRADNEST_DEPLOY_DIR="${TRADNEST_DEPLOY_DIR:-/opt/tradnest}"
export TRADNEST_REPO_URL="${TRADNEST_REPO_URL:-https://github.com/tradnest-aws/tradnest.git}"

PROBE_REGIONS=(eu-north-1 eu-central-1 eu-west-1 us-east-1 us-east-2)

need_aws() {
  local err
  err="$(mktemp)"
  if ! aws sts get-caller-identity >/dev/null 2>"$err"; then
    echo "AWS profile '$AWS_PROFILE' is not usable from this machine." >&2
    cat "$err" >&2
    rm -f "$err"
    echo "Configure it locally (do not paste access keys into chat)." >&2
    exit 1
  fi
  rm -f "$err"
}

instance_in_region() {
  local region="$1"
  local state
  state="$(aws ec2 describe-instances \
    --region "$region" \
    --instance-ids "$TRADNEST_INSTANCE_ID" \
    --query 'Reservations[0].Instances[0].State.Name' \
    --output text 2>/dev/null || true)"
  [[ "$state" != "" && "$state" != "None" ]]
}

resolve_region() {
  if [[ -n "${AWS_REGION:-}" ]]; then
    return
  fi
  local region
  for region in "${PROBE_REGIONS[@]}"; do
    if instance_in_region "$region"; then
      export AWS_REGION="$region"
      echo "→ Found $TRADNEST_INSTANCE_ID in $AWS_REGION"
      return
    fi
  done
  echo "Could not find $TRADNEST_INSTANCE_ID in: ${PROBE_REGIONS[*]}" >&2
  echo "Set AWS_REGION to the instance region and retry." >&2
  exit 1
}

resolve_public_ip() {
  if [[ -n "${TRADNEST_PUBLIC_IP:-}" ]]; then
    return
  fi
  if [[ -n "${TRADNEST_SSH_HOST:-}" && "$TRADNEST_SSH_HOST" == *@* ]]; then
    export TRADNEST_PUBLIC_IP="${TRADNEST_SSH_HOST##*@}"
    return
  fi
  local ip
  ip="$(aws ec2 describe-instances \
    --region "$AWS_REGION" \
    --instance-ids "$TRADNEST_INSTANCE_ID" \
    --query 'Reservations[0].Instances[0].PublicIpAddress' \
    --output text)"
  if [[ -z "$ip" || "$ip" == "None" ]]; then
    ip="$(aws ec2 describe-instances \
      --region "$AWS_REGION" \
      --instance-ids "$TRADNEST_INSTANCE_ID" \
      --query 'Reservations[0].Instances[0].PrivateIpAddress' \
      --output text)"
  fi
  if [[ -z "$ip" || "$ip" == "None" ]]; then
    echo "Instance $TRADNEST_INSTANCE_ID has no IP in $AWS_REGION. Set TRADNEST_PUBLIC_IP." >&2
    exit 1
  fi
  export TRADNEST_PUBLIC_IP="$ip"
}

if [[ "$ACTION" != "inspect" && "$ACTION" != "deploy" && "$ACTION" != "cutover" \
   && "$ACTION" != "nginx" && "$ACTION" != "api" && "$ACTION" != "seed" \
   && "$ACTION" != "admin" \
   && "$ACTION" != "ensure-ssm" && "$ACTION" != "open-ssh" && "$ACTION" != "open-http" ]]; then
  echo "Usage: $0 inspect|deploy|cutover|nginx|api|seed|admin|ensure-ssm|open-ssh|open-http" >&2
  exit 1
fi

if [[ -n "${TRADNEST_SSH_HOST:-}" ]]; then
  export AWS_REGION="${AWS_REGION:-eu-north-1}"
  resolve_public_ip
else
  need_aws
  resolve_region
  resolve_public_ip
fi

echo "AZTrade staging"
echo "  instance  $TRADNEST_INSTANCE_ID"
echo "  region    $AWS_REGION"
echo "  ip        $TRADNEST_PUBLIC_IP"
echo "  branch    $TRADNEST_BRANCH"
echo "  dir       $TRADNEST_DEPLOY_DIR"
echo "  action    $ACTION"

exec "$ROOT/scripts/deploy-ec2-tradnest.sh" "$ACTION"
