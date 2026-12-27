#!/bin/sh
# Builds public/sea/gpu/translate.wasm from src/lib.rs. Needs cargo and the target wasm32-unknown-unknown.
set -e; cd "$(dirname "$0")"; out="${CARGO_TARGET_DIR:-$HOME/.tmp/sea-gpu/target}"
CARGO_TARGET_DIR="$out" cargo build --locked --release --target wasm32-unknown-unknown
cp "$out/wasm32-unknown-unknown/release/sea_translate.wasm" ../../public/sea/gpu/translate.wasm
