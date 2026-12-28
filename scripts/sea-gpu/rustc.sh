#!/bin/sh
# Stands before the compiler and takes the paths of this computer out. As flags of cargo they would change its names for things, and with them the bytes.
# The last rule that fits is the one that counts.
exec "$@" --remap-path-prefix="$HOME=home" --remap-path-prefix="$("$1" --print sysroot)=rust" --remap-path-prefix="$(cd "$(dirname "$0")" && pwd)=sea-translate" --remap-path-prefix="${CARGO_HOME:-$HOME/.cargo}/registry/src=crates"
