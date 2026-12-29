#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../apps/duo-worker"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export GITHUB_OUTPUT="$tmp/output" GITHUB_STEP_SUMMARY="$tmp/summary"
export CLOUDFLARE_ACCOUNT_ID=test CLOUDFLARE_API_TOKEN=test

curl() {
  if [[ "${!#}" == */deployments ]]; then
    case "$LIVE" in
      first) echo '{"success":true,"result":{"deployments":[]}}' ;;
      missing) echo '{"success":false,"errors":[{"code":10007}]}' ;;
      denied) echo '{"success":false,"errors":[{"code":10000}]}' ;;
      *) echo '{"success":true,"result":{"deployments":[{"versions":[{"version_id":"current"}]}]}}' ;;
    esac
  else
    jq -n '{success:true,result:{annotations:{"workers/message":env.LIVE}}}'
  fi
}
export -f curl

check_release() {
  : > "$GITHUB_OUTPUT"
  LIVE="$1" GITHUB_SHA="$2" bash ../../scripts/games/duo-release.sh production
  [[ $(cat "$GITHUB_OUTPUT") == "$3" ]]
}

older=$(git rev-parse HEAD^)
newer=$(git rev-parse HEAD)
check_release "$newer" "$older" skip=true
grep -q "Skipped production deployment" "$GITHUB_STEP_SUMMARY"
check_release "$older" "$newer" ""
check_release "$newer" "$newer" ""
check_release 0000000000000000000000000000000000000000 "$newer" ""
check_release untagged "$newer" ""
check_release first "$newer" ""
check_release missing "$newer" ""
if LIVE=denied GITHUB_SHA="$newer" bash ../../scripts/games/duo-release.sh production 2>"$tmp/error"; then
  exit 1
fi
grep -q "Cannot read Worker deployments" "$tmp/error"
