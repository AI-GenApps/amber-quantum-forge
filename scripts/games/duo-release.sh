#!/usr/bin/env bash
set -euo pipefail

worker=$(jq -er --arg target "$1" '.env[$target].name' wrangler.jsonc)
base="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/workers/scripts/$worker"
cloudflare() {
  curl -sS --retry 2 --max-time 20 -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "$base/$1"
}

version=$(cloudflare deployments | jq -er '
  if .success then .result.deployments[0].versions[0].version_id // ""
  elif any(.errors[]; .code == 10007) then ""
  else error("Cannot read Worker deployments") end')
if [[ -z "$version" ]]; then exit 0; fi

deployed=$(cloudflare "versions/$version" | jq -er '
  if .success then .result.annotations["workers/message"] // ""
  else error("Cannot read deployed Worker version") end')
if [[ ! "$deployed" =~ ^[0-9a-f]{40}$ || "$deployed" == "$GITHUB_SHA" ]]; then exit 0; fi

if ! git cat-file -e "$deployed^{commit}" 2>/dev/null; then
  echo "::notice::Unrecognized deployment commit. Continuing with release."
elif git merge-base --is-ancestor "$GITHUB_SHA" "$deployed"; then
  message="Skipped $1 deployment of $GITHUB_SHA because newer commit $deployed is already live."
  echo "::notice::$message"
  echo "$message" >> "$GITHUB_STEP_SUMMARY"
  echo "skip=true" >> "$GITHUB_OUTPUT"
elif [[ $? != 1 ]]; then
  echo "::error::Unable to compare deployment commits"
  exit 1
fi
