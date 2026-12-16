# Can a better writer earn its place on air?

**16 December 2026 · preflight passed · training scheduled · no quality verdict.** The first decision is whether one 3090 can update a private songwriting adapter, save it and leave the station healthy. The second is whether it helps a listener hear their request. Keep the two decisions separate.

## Tonight

The user timer `jam-writer-20261216.timer` starts at 23:00 Chicago time. A separate scheduled supervisor checks at 23:05. Use these from the repo root.

```sh
systemctl --user status jam-writer-20261216.service --no-pager
tail -10 runtime/writer/night.log
tail -1 runtime/writer/run-01/steps.jsonl
systemctl --user is-active comfyui.service
curl -fsS http://127.0.0.1:7890/queue | python3 -c 'import json,sys;print({k:len(v) for k,v in json.load(sys.stdin).items()})'
```

The service runs `bash scripts/writer/night.sh run`. Check the immutable input hashes, require 18 GiB free disk and wait up to about ten minutes for the render queue to empty. The queue check cannot exclude a job arriving during shutdown. Pause ComfyUI only if active. Fresh renders and artwork can stall. Leave playback, the archive and GPU 1 serving the writer. Do not evict unrelated jobs. Require 10 GiB free on GPU 0 after the pause. The trainer has 100 minutes and the service has two hours. Both shell exit and systemd ExecStopPost call the same restore path. In an outage, check for `runtime/writer/restore-comfy` and run `bash scripts/writer/night.sh restore` after training stops. Confirm the queue responds. The script refuses to overwrite run-01. Preserve failed directories before a supervised retry.

Use local NVMe for packed weights and offload. Local free space exceeded 70 GB after staging. A remote disk cannot add GPU memory. Keep the private dataset off shared storage. The Mac was unreachable and is outside the critical path.

## What is frozen

* Two [LRCLIB snapshot](https://huggingface.co/datasets/ernestchu/lrclib-20250319) shards joined to the [Persistfolio](https://www.persistfolio.com/datasets/music-research-dataset) large core. Require a unique match by trimmed case-insensitive credit, title and duration within three seconds. Exclude explicit live, cover and video records. Check timestamp order and span, contamination, English identification and text overlap. Cap each primary artist at four songs. These filters favor conventional catalog entries. An omitted cover relationship, a shared writer or a mislabelled song can survive.
* Private experiment only at the owner's direction. Underlying lyric permissions remain unresolved. Keep the lyrics, token IDs, derived briefs, samples and adapters out of Git, distribution and the live service. The separate [historical rehearsal](https://www.gutenberg.org/ebooks/1279) contributed zero rows to this batch.
* 2,330 primary artists. Training has 5,000 songs and 2,014,846 tokens including prompts. Validation and test each contain 312 songs. No shared primary artist. Only the 64-song batch has enriched assignments. Alternate high and low listener counts, one song per artist. Do not equate popularity with quality.
* Local reverse assignments are hypotheses. Exclude title, artist and verbatim four-word runs from the brief. On 60 common songs, removing example-driven phrasing reduced “shift” from 46 to 2 briefs and “recur” from 38 to 1. Check future annotations for other template effects before expanding.
* Batch SHA256 c47dc5c582b7a9fcf4394524cd44f7c9579918ecececef3dfcd4ddcb0e1859da. 32,335 tokens, 24,575 supervised. Prompt tokens are masked. Check target equality against the original training partition. One pass, one song per step, seed 3407, rank 16, attention projections only, learning rate 0.0001. Save adapters every 16 steps. Stop on nonfinite loss, nonfinite gradients or missing initial gradient.
* [Packed base](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/tree/3260a77d6f04ad2a5b227b1915b6a1d148140fad/UD-Q4_K_XL) plus [tokenizer-compat](https://huggingface.co/Qwen/Qwen4-35B-A3B/tree/c93e56b88723044caa5fb44d752795e41f7a0cc8/tokenizer-compat). Local Strata serves modified weights. Do not attach this adapter there on the strength of a matching family name.

## Verification and next decision

The private workspace is `runtime/writer`. It holds the uv environment, freeze.txt, source files, tokenizer, base, split manifest and pilot.lock.sha256. Run the following before touching services.

```sh
TMPDIR=$HOME/.tmp runtime/writer/env/bin/python -B -m unittest discover -s scripts/writer
TMPDIR=$HOME/.tmp runtime/writer/env/bin/python -B scripts/writer/smoke.py
bash scripts/writer/night.sh check
```

To reconstruct in a **separate** workspace with the same source filenames and pinned inputs, run `curate.py ROOT 2` then `annotate.py ROOT 64` with that environment. Annotation uses the local writer on port 5051. A new annotation run can differ. Preserve the cache and exact manifests for replay. Never regenerate under a scheduled run.

Record load time, first step, steady tokens per second after step 16, peak allocated GPU bytes, completion and restoration here. Estimate one epoch from measured steady throughput and the actual enriched token count. A falling training loss cannot select the winner.

Before scaling, reload and compare the same base with the adapter disabled and enabled on [matched writing jobs](../scripts/eval/README.md#isolate-a-songwriting-adapter). Keep held-out test untouched during iteration. Include an artist, explicit override, hybrid and unnamed mood. Screen literal echoes against training, track repetition, prosody and adherence, then blind the strongest paired drafts. Reject a gain that comes from copying or flattening range. Only then spend renders to see whether the difference survives the same editor and recording workflow. Compare the winning system with live Strata separately.
