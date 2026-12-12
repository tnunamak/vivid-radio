#!/usr/bin/env bash
# Use from any directory inside a git checkout, or set REPO_ROOT to a granted checkout.
set -euo pipefail
here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
repo=${REPO_ROOT:-$(git rev-parse --show-toplevel)}
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
export npm_config_cache=${npm_config_cache:-"$scratch/npm-cache"}
cp -- "$here/Spec.tla" "$scratch/Spec.tla"
status() { local n=0; "$@" || n=$?; printf 'exit=%s\n' "$n" >&2; return "$n"; }
tlc() {
  local config=$1 code=$2 substitute=${3:-}
  cp -- "$here/$config" "$scratch/Spec.cfg"
  if [[ -n "$substitute" ]]; then
    sed -i "s/Bug = \"none\"/Bug = \"$substitute\"/" "$scratch/Spec.cfg"
  fi
  local exit_code=0
  ( cd "$scratch"; status npx -y everystate@0.4.2 Spec.tla ) || exit_code=$?
  if [[ "$exit_code" != "$code" ]]; then
    echo "unexpected TLC result: $config/$substitute (wanted $code, got $exit_code)" >&2; return 1
  fi
}
source_check() {
  local name=$1 code=$2 mode=${3:-none} actual=0
  local log="$scratch/source-$mode.log"
  node "$here/verify-source.cjs" "$name" "$mode" >"$log" 2>&1 || actual=$?
  cat -- "$log"
  [[ "$actual" = "$code" ]]
}
tlc Spec.cfg 0
tlc Spec-refill.cfg 0
tlc Spec-refill.cfg 12 refill-rank
tlc Spec.cfg 12 trim
tlc Spec.cfg 12 reservation
tlc Spec.cfg 12 idle
source_check "$repo/server.js" 0
if grep -q SOURCE_NEWEST_METADATA_BLOCKS_PLAYABLE_FALLBACK "$scratch/source-none.log"; then exit 1; fi
if grep -q SOURCE_TRIM_REMOVES_REFERENCED_MEDIA "$scratch/source-none.log"; then exit 1; fi
node -e '
  const fs=require("node:fs"), [src,out]=process.argv.slice(1);
  const old=fs.readFileSync(src,"utf8"), line="        if (keep.has(old) || kept.includes(old)) continue;\n";
  if (old.split(line).length!==2) throw Error("expected trim guard no longer maps to source; review the model before updating");
  fs.writeFileSync(out,old.replace(line,""));
' "$repo/server.js" "$scratch/server.trim-scratch.js"
source_check "$scratch/server.trim-scratch.js" 1 trim-scratch
grep -q SOURCE_TRIM_REMOVES_REFERENCED_MEDIA "$scratch/source-trim-scratch.log"
if grep -q SOURCE_NEWEST_METADATA_BLOCKS_PLAYABLE_FALLBACK "$scratch/source-trim-scratch.log"; then exit 1; fi
rm -- "$scratch/server.trim-scratch.js"
source_check "$repo/server.js" 0
if grep -q SOURCE_NEWEST_METADATA_BLOCKS_PLAYABLE_FALLBACK "$scratch/source-none.log"; then exit 1; fi
if grep -q SOURCE_TRIM_REMOVES_REFERENCED_MEDIA "$scratch/source-none.log"; then exit 1; fi
echo "Source scratch cleared. Refill finding fixed; the trim scratch proved the retention guard still bites."