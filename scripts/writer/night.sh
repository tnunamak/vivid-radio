#!/bin/bash
# Run as a systemd user service with "restore" as ExecStopPost too.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../runtime/writer"
root=$PWD
exec >>night.log 2>&1
restore() {
    if [[ -e restore-writer ]]; then
        systemctl --user start local-llm.service && rm restore-writer
    fi
    if [[ -e restore-watchdog ]]; then
        systemctl --user start bee-llama-watchdog.service && rm restore-watchdog
    fi
    if [[ -e restore-comfy ]]; then
        systemctl --user start comfyui.service && rm restore-comfy
    fi
}
if [[ ${1:-} == restore ]]; then restore; exit; fi
exec 9>pilot.lock
flock -n 9
date -Is
[[ ! -e restore-comfy && ! -e restore-writer && ! -e restore-watchdog ]]
export CUDA_VISIBLE_DEVICES=${WRITER_GPU:-0} HF_HUB_OFFLINE=1 TMPDIR="$HOME/.tmp" OMP_NUM_THREADS=4
export PATH="$root/env/bin:$PATH"
if [[ ${1:-} == scale ]]; then
    [[ $CUDA_VISIBLE_DEVICES == 1 && ! -e scaling-01/3407 && ! -e scaling-01/7229 ]]
    sha256sum -c scaling-01/inputs.sha256
else
    [[ ! -e run-01 ]]
    sha256sum -c pilot.lock.sha256
fi
export WRITER_DEADLINE=${WRITER_DEADLINE:-$(( $(date +%s) + 42600 ))}
(( WRITER_DEADLINE - $(date +%s) > 900 ))
if [[ ${1:-} != scale ]]; then python -Bu "$here/train.py" "$root" freeze; fi
(( $(df -B1 --output=avail . | tail -1) > 18*1024**3 ))
if [[ ${1:-} == check ]]; then exit; fi
[[ ${1:-} == run || ${1:-} == scale ]]
trap restore EXIT
trap 'exit 143' TERM INT
if [[ $CUDA_VISIBLE_DEVICES == 1 ]]; then
    # Confirm the public station is off Strata before releasing the card.
    curl --max-time 15 -fsS 'https://radio.vivid.fish/api/state?preview=1' |
        python -c 'import json,sys; s=json.load(sys.stdin)["station"]; sys.exit(s.get("llmModel")!="qwen/qwen4-35b-a3b" or s.get("hostedUntil",0)<int(sys.argv[1])*1000)' "$WRITER_DEADLINE"
    if systemctl --user is-active --quiet bee-llama-watchdog.service; then
        touch restore-watchdog
        systemctl --user stop bee-llama-watchdog.service
    fi
    if systemctl --user is-active --quiet local-llm.service; then
        touch restore-writer
        systemctl --user stop local-llm.service
    fi
elif [[ $CUDA_VISIBLE_DEVICES != 0 ]]; then
    exit 1
elif systemctl --user is-active --quiet comfyui.service; then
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
if [[ $1 == scale ]]; then
    for seed in 3407 7229; do
        remaining=$((WRITER_DEADLINE - $(date +%s)))
        (( remaining > 300 ))
        timeout -k 90s "${remaining}s" python -Bu "$here/scaling.py" "$root" "$seed"
    done
else
    timeout -k 90s "${remaining}s" python -Bu "$here/train.py" "$root" "$root/run-01"
fi
date -Is
