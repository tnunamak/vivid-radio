#!/bin/bash
# Refresh only in a new workspace. Preserve the exact playlist and pinned shards.
set -euo pipefail
umask 077
root=${1:?workspace}
archive=${2:?YouTube export}
mkdir -p "$root/source"
if [[ ! -e $root/liked.json ]]; then
    url=$(python3 - "$archive" <<'PY'
import json,sys
with open(sys.argv[1]) as f:
    playlist,=[p for p in json.load(f)['youtube.playlists']['playlists'] if p['title']=='Liked Songs']
print(playlist['url'])
PY
)
    yt-dlp --ignore-config --flat-playlist --dump-single-json -- "$url" >"$root/liked.json.part"
    mv "$root/liked.json.part" "$root/liked.json"
fi
cd "$root/source"
seq 0 74 | xargs -P 4 -n1 bash -c '
    f=$(printf "%02d.parquet" "$1")
    [[ -s "$f" ]] && exit 0
    name=$(printf "train-%05d-of-00075.parquet" "$1")
    curl -fsSL --retry 3 --max-time 240 -o "$f.part" \
      "https://huggingface.co/datasets/ernestchu/lrclib-20250319/resolve/5cf7586cdeafabf22d6f5af0291dcc9da3751112/data/$name" &&
      mv "$f.part" "$f"
' _
