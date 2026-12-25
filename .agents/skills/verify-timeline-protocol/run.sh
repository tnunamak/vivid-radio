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
# The switch for a break has its own model and its own broken variants.
cp -- "$here/Break.tla" "$scratch/Break.tla"
for bug in none norecord onelook forget steal; do
  sed "s/\"none\"/\"$bug\"/" "$here/Break.cfg" > "$scratch/Break.cfg"
  code=0; ( cd "$scratch"; status npx -y everystate@0.4.2 Break.tla ) || code=$?
  want=12; [[ "$bug" = none ]] && want=0
  if [[ "$code" != "$want" ]]; then echo "unexpected result: Break/$bug (wanted $want, got $code)" >&2; exit 1; fi
done
# Requests that wait, some that always fail, and a studio that comes and goes.
cp -- "$here/Line.tla" "$scratch/Line.tla"
for bug in none stays countall; do
  sed "s/\"none\"/\"$bug\"/" "$here/Line.cfg" > "$scratch/Line.cfg"
  code=0; ( cd "$scratch"; status npx -y everystate@0.4.2 Line.tla ) || code=$?
  want=13; [[ "$bug" = none ]] && want=0; [[ "$bug" = countall ]] && want=12
  if [[ "$code" != "$want" ]]; then echo "unexpected result: Line/$bug (wanted $want, got $code)" >&2; exit 1; fi
done
# A bad request alone ends too, and only because the station's own song takes a turn.
for bug in none nofree; do
  sed "s/\"none\"/\"$bug\"/; s/{\"g1\".*}/{\"b1\"}/" "$here/Line.cfg" > "$scratch/Line.cfg"
  code=0; ( cd "$scratch"; status npx -y everystate@0.4.2 Line.tla ) || code=$?
  want=0; [[ "$bug" = nofree ]] && want=13
  if [[ "$code" != "$want" ]]; then echo "unexpected result: Line/alone/$bug (wanted $want, got $code)" >&2; exit 1; fi
done
source_check "$repo/server.js" 0
if grep -q SOURCE_NEWEST_METADATA_BLOCKS_PLAYABLE_FALLBACK "$scratch/source-none.log"; then exit 1; fi
if grep -q SOURCE_TRIM_REMOVES_REFERENCED_MEDIA "$scratch/source-none.log"; then exit 1; fi
scratch_copy() { # exact text, replacement, output file
  node -e '
    const fs=require("node:fs"), [src,out,line,rep]=process.argv.slice(1);
    const old=fs.readFileSync(src,"utf8");
    if (old.split(line).length!==2) throw Error("expected guard no longer maps to source; review the model before updating");
    fs.writeFileSync(out,old.replace(line,()=>rep));
  ' "$repo/server.js" "$3" "$1" "$2"
}
scratch_copy "        if (keep.has(old) || kept.includes(old)) continue;
" "" "$scratch/server.trim-scratch.js"
source_check "$scratch/server.trim-scratch.js" 1 trim-scratch
grep -q SOURCE_TRIM_REMOVES_REFERENCED_MEDIA "$scratch/source-trim-scratch.log"
if grep -q SOURCE_NEWEST_METADATA_BLOCKS_PLAYABLE_FALLBACK "$scratch/source-trim-scratch.log"; then exit 1; fi
if grep -q SOURCE_IDLE_TIME_EATS_SONG "$scratch/source-trim-scratch.log"; then exit 1; fi
rm -- "$scratch/server.trim-scratch.js"
scratch_copy "  holdIdleClock(now);
  lastSeen = now;
" "  lastSeen = now;
" "$scratch/server.hold-scratch.js"
source_check "$scratch/server.hold-scratch.js" 1 hold-scratch
grep -q SOURCE_IDLE_TIME_EATS_SONG "$scratch/source-hold-scratch.log"
if grep -q SOURCE_TRIM_REMOVES_REFERENCED_MEDIA "$scratch/source-hold-scratch.log"; then exit 1; fi
rm -- "$scratch/server.hold-scratch.js"
# The retry handler must report the original missing counter, even when it catches the failure.
scratch_copy "const completed = production.completed;" "const completed = missingProduction.completed;" "$scratch/server.counter-scratch.js"
source_check "$scratch/server.counter-scratch.js" 2 counter-scratch
grep -Fxq "Error: missingProduction is not defined" "$scratch/source-counter-scratch.log"
rm -- "$scratch/server.counter-scratch.js"
source_check "$repo/server.js" 0
if grep -q SOURCE_NEWEST_METADATA_BLOCKS_PLAYABLE_FALLBACK "$scratch/source-none.log"; then exit 1; fi
if grep -q SOURCE_TRIM_REMOVES_REFERENCED_MEDIA "$scratch/source-none.log"; then exit 1; fi
if grep -q SOURCE_IDLE_TIME_EATS_SONG "$scratch/source-none.log"; then exit 1; fi
echo "Source scratch cleared. The trim, idle-hold and counter checks caught their intended failures."
