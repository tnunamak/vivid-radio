#!/usr/bin/env bash
# Mint on the station host. Keep the one-use link out of logs and chat.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
mkdir -p runtime
file=$(mktemp runtime/pair.XXXXXXXX)
trap 'rm -f "$file"' EXIT
url=$(ssh "${JAM_HOST:-root@192.168.1.8}" 'set -eu
  set -- $(docker ps -q --filter name=bvqm9rsba7bfgalde1ygzqe7)
  test "$#" = 1
  docker exec "$1" node private-access.js')
[[ "$url" =~ ^https://radio\.vivid\.fish/studio/unlock\.html#[a-zA-Z0-9_-]{43}$ ]]
{
  printf '# [Open your stations](%s)\n\n' "$url"
  printf 'One use. Expires at %s. Only open this on your own browser. Pairing replaces the previously paired browser.\n' "$(date -d '+15 minutes' '+%H:%M %Z')"
} > "$file"
mv "$file" runtime/pair-studio.md
printf '%s\n' "$PWD/runtime/pair-studio.md"
