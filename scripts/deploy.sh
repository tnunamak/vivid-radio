#!/usr/bin/env bash
# Low-friction deploy: commit everything, push, redeploy on Coolify, print the URL.
# Usage: scripts/deploy.sh ["commit message"]
set -euo pipefail
cd "$(dirname "$0")/.."
APP=bvqm9rsba7bfgalde1ygzqe7

if [ -n "$(git status --porcelain)" ]; then
  git add -A
  git commit -q -m "${1:-deploy: $(date -u +%H:%M)}"
fi
git push -q origin main
DEPLOY=$(coolify deploy uuid "$APP" --format json 2>/dev/null | python3 -c "import json,sys; d=json.load(sys.stdin); print(d[0]['deployment_uuid'] if isinstance(d,list) and d else (d.get('deployment_uuid') or ''))" 2>/dev/null || true)
if [ -z "$DEPLOY" ]; then
  # "already queued" response has no uuid; fall back to latest
  DEPLOY=$(coolify deploy list --format json 2>/dev/null | python3 -c "import json,sys; d=json.load(sys.stdin); print(d[0]['uuid'] if isinstance(d,list) and d else '')" 2>/dev/null || true)
fi
echo "deploy: ${DEPLOY:-queued}"
echo "url: https://radio.vivid.fish  (and https://jellyfishjam.vivid.fish)"