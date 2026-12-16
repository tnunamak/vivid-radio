#!/bin/bash
# Pin after reviewing inputs. Never run from the timed job.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../../runtime/writer"
exec 9>pilot.lock
flock -n 9
[[ ! -e run-01 && ! -e restore-comfy && ! -e restore-writer && ! -e restore-watchdog ]]
sha256sum ../../scripts/writer/{train,edition,budget,select_songs,annotate,prepare,curate,liked,candidates}.py \
  ../../scripts/writer/night.sh pilot-2/{conditioned-64.json,manifest.json} \
  tokenizer/* base/{*.json,*.jinja} pool.jsonl extra.jsonl favorites.jsonl liked.json freeze.txt >pilot.lock.sha256.new
mv pilot.lock.sha256.new pilot.lock.sha256
