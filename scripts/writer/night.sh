#!/bin/bash
# Run as a systemd user service with "restore" as ExecStopPost too.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../runtime/writer"
root=$PWD
exec >>night.log 2>&1
restore() {
    if [[ -e restore-comfy ]]; then
        systemctl --user start comfyui.service && rm restore-comfy
    fi
}
if [[ ${1:-} == restore ]]; then restore; exit; fi
exec 9>pilot.lock
flock -n 9
date -Is
[[ ! -e run-01 && ! -e restore-comfy ]]
export CUDA_VISIBLE_DEVICES=0 HF_HUB_OFFLINE=1 TMPDIR="$HOME/.tmp" OMP_NUM_THREADS=4
export PATH="$root/env/bin:$PATH"
sha256sum -c pilot.lock.sha256
export WRITER_DEADLINE=${WRITER_DEADLINE:-$(( $(date +%s) + 42600 ))}
(( WRITER_DEADLINE - $(date +%s) > 900 ))
python -Bu "$here/train.py" "$root" freeze
(( $(df -B1 --output=avail . | tail -1) > 18*1024**3 ))
if [[ ${1:-} == check ]]; then exit; fi
[[ ${1:-} == run ]]
trap restore EXIT
trap 'exit 143' TERM INT
if systemctl --user is-active --quiet comfyui.service; then
    for i in {1..31}; do
        if curl --max-time 5 -fsS http://127.0.0.1:7890/queue |
            python -c 'import json,sys; q=json.load(sys.stdin); sys.exit(q["queue_running"]!=[] or q["queue_pending"]!=[])'; then
            touch restore-comfy
            systemctl --user stop comfyui.service
            break
        fi
        sleep 20
    done
    [[ -e restore-comfy ]] || { echo 'Render queue busy'; exit 1; }
fi
remaining=$((WRITER_DEADLINE - $(date +%s)))
(( remaining > 300 ))
timeout -k 90s "${remaining}s" python -Bu "$here/train.py" "$root" "$root/run-01"
date -Is
