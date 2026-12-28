#!/bin/sh
# Builds public/sea/gpu/translate.wasm from src/lib.rs, the licences of what is inside, and version.js with the sum of it all.
# The same compiler gives the same bytes in any folder: no path of this computer goes in (rustc.sh). `build.sh check` builds and only compares.
# Needs Rust $want with the target wasm32-unknown-unknown (rustup toolchain install 1.94.0 -t wasm32-unknown-unknown, then RUSTUP_TOOLCHAIN=1.94.0).
set -e; cd "$(dirname "$0")"; want=1.94.0; to=../../public/sea/gpu
out="$(mktemp -d)"; trap 'rm -rf "$out"' EXIT # afresh each time, 100 MB for half a minute: cargo does not see when rustc.sh has changed
have="$(rustc --version | cut -d' ' -f2)"; [ "$have" = "$want" ] || { echo "Rust $want is wanted, this is $have"; exit 1; }
RUSTC_WRAPPER="$(pwd)/rustc.sh" CARGO_TARGET_DIR="$out" cargo build --locked --release --target wasm32-unknown-unknown
new="$out/wasm32-unknown-unknown/release/sea_translate.wasm"
if grep -aq "$HOME" "$new"; then echo "a path of this computer is in it"; exit 1; fi
if [ "$1" = check ]; then cmp "$new" $to/translate.wasm && echo "the same bytes"; exit; fi
cp "$new" $to/translate.wasm; node licences.mjs; node version.mjs
