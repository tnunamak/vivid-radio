# Can a better writer earn its place on air?

**16 December 2026 · training started · checkpoint 64 verified · no quality verdict.** Use one overnight window to train a private songwriting adapter on the strongest screened examples available. The first 64 updates establish technical feasibility. The second question is whether the writer helps a listener hear their request. Keep the two decisions separate.

## Tonight

Started manually at 17:06 Chicago time on December 16. Disabled the original 23:00 timer. The supervisor checks at 18:00 and recovery is checked at 05:05 on December 17. Screening stopped at freeze. Of 2,699 screened songs, 1,495 passed for this run (721,057 tokens). The selections include 79 playlist and 39 likes entries, with possible overlap. The frozen manifest records exclusions. Do not count unprocessed rows as exposure.

Load took 97.8 seconds and the first update took 152.6 seconds. The adapter passed readback at 16, 32, 64 and 256 updates. Peak tensor allocation through 256 was 22.22 GiB on GPU 1. After step 16 the run processed roughly 570 tokens per second, suggesting about 21 minutes of steady work for one pass if sustained. The overnight budget is a limit. No automatic second pass.

Use these from the repo root.

```sh
systemctl --user status jam-writer-20261216.service --no-pager
runtime/writer/env/bin/python -B scripts/writer/status.py runtime/writer
tail -10 runtime/writer/night.log
tail -1 runtime/writer/run-01/steps.jsonl
systemctl --user is-active comfyui.service
curl -fsS http://127.0.0.1:7890/queue | python3 -c 'import json,sys;print({k:len(v) for k,v in json.load(sys.stdin).items()})'
```

The service runs `bash scripts/writer/night.sh run`. Check the immutable input hashes, require 18 GiB free disk and wait up to about ten minutes for the render queue to empty. The queue check cannot exclude a job arriving during shutdown. Tonight uses WRITER_GPU=1. From about 17:06 to 05:15 Central, new drafts use hosted Qwen4 35B. The trainer checks the advertised writer and expiry against the training deadline, then pauses the local watchdog and Strata. Restoration starts Strata before the watchdog, including on failure. Local LLM clients will lose service while training. GPU 0 stays available for audio and art. Without a confirmed shift, GPU 1 training stops before touching services. The default GPU 0 path still pauses ComfyUI instead. Require 10 GiB free on the selected GPU after the pause. The service has 12 hours. Its absolute WRITER_DEADLINE is 04:58 Chicago time on December 17, including retries. Stop before the next step if fewer than 12 GiB remain or time left is at most three minutes plus twice the slowest recent step. Keep only one pass over selected songs. Both shell exit and systemd ExecStopPost call the same restore path. In an outage, check the `restore-*` markers in `runtime/writer` and run `bash scripts/writer/night.sh restore` after training stops. Confirm the queue responds. The script refuses to overwrite run-01. Preserve failed directories before a supervised retry.

Use local NVMe for packed weights and offload. The full playlist lookup uses about 17 GB of temporary source shards. Only the first two are needed to rebuild the generic candidates. A remote disk cannot add GPU memory. Keep the private dataset off shared storage. The Mac was unreachable and is outside the critical path.

## Inputs and overnight selection

* Two [LRCLIB snapshot](https://huggingface.co/datasets/ernestchu/lrclib-20250319) shards joined to the [Persistfolio](https://www.persistfolio.com/datasets/music-research-dataset) large core. Require a unique match by trimmed case-insensitive credit, title and duration within three seconds. Exclude explicit live, cover and video records. Check timestamp order and span, contamination, English identification and text overlap. Cap each primary artist at four songs. These filters favor conventional catalog entries. An omitted cover relationship, a shared writer or a mislabelled song can survive.
* Private experiment only at the owner's direction. Underlying lyric permissions remain unresolved. Keep the lyrics, token IDs, derived briefs, samples and adapters out of Git, distribution and the live service. The separate [historical rehearsal](https://www.gutenberg.org/ebooks/1279) contributed zero rows to this batch.
* The 5,000 original candidates have 2,014,846 tokens including prompts. Validation and test each contain 312 songs. No shared primary artist in those splits. The original 64 balanced examples are a reference integrity check only. Training now starts with selected songs from the quality screen.
* The private Liked Songs snapshot has 225 positions, including ten unavailable titles. The old station export stopped at 100. The separate liked-videos export has 100 positions. Across all 75 training shards, 95 playlist positions and 46 liked videos passed the initial checks, with overlap. This adds 108 distinct targets to the pool. After screening all 110 distinct matches including two already in the pool, 79 playlist positions and 39 liked-video positions passed, representing 93 unique targets. One malformed response needed JSON mode on retry. The assignments remain private. Require title and credit agreement and duration within four seconds. For multiple usable releases require at least 90% word sequence agreement with the closest. Keep unresolved positions with reasons. Check artist names against held-out catalog IDs and lyrics against seven-word overlap. Aliases and undocumented covers remain possible. Treat playlist additions as a separate experimental group when checking generalization.
* A local reader sees lyrics stripped of catalog metadata. Rate payoff, distinctive voice and musicality on the page from zero to two. The recording is never heard. Reject broken texts and any zero. Require at least five points overall, or four for a personal favorite. This one-point preference is provisional. Rank favorites first, then score, then audience reach and repeat signals, shuffle within blocks of 128 in each group. These are screening guesses. One of six shuffled-word controls scored five. Do not call this a measure of excellence. No external acclaim or editorial grades yet.
* Reverse assignments are hypotheses. Reject copied four-word spans, titles and artist names in assignments. Never put the score or popularity into the prompt. Rebuild the prompt tokens at freeze, verify the supervised tokens are unchanged, and store the selected order, exact hash and per-position outcome under frozen/. The two lists can overlap. Count actual exposure by the completed step prefix, never the planned batch.
* One song per step, seed 3407, rank 16, attention projections only, learning rate 0.0001. Save and inspect adapter weights at steps 16, 32, 64, each 256 and the last completed step. A time or disk stop can leave a valid partial result. Stop on nonfinite loss, nonfinite gradients or missing initial gradient. No automatic promotion.
* [Packed base](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/tree/3260a77d6f04ad2a5b227b1915b6a1d148140fad/UD-Q4_K_XL) plus [tokenizer-compat](https://huggingface.co/Qwen/Qwen4-35B-A3B/tree/c93e56b88723044caa5fb44d752795e41f7a0cc8/tokenizer-compat). Local Strata serves modified weights. Do not attach this adapter there on the strength of a matching family name.

## Quality before volume

On December 16 the 5,000 training candidates covered 2,078 primary artists. Known release years span 1937–2025. The 2,330 count includes both holdouts. Only 64 training candidates had locally generated writing assignments. In the original untrained 64-song reference set, 34 of 64 had just two listeners in the catalog’s October sample. That group included recordings by Eric Church and Amanda Palmer. The high-count end included MGMT and Dua Lipa. Keep this sampling design out of the actual overnight edition.

For the quality trial, select individual songs by what they can teach. Assess the words without artist names or listener counts first. Identify a concrete strength such as a hook whose meaning changes, a distinctive speaking voice, or a simple refrain that invites participation. Compare like intentions, so a nursery rhyme need not outscore a ballad on narrative complexity. Check transcript integrity separately. Record independent recognition and audience evidence with its source and time window. Missing evidence stays unknown. Inspect disagreement between craft and reach, including excellent work by less familiar writers.

Compare a craft-selected subset with a broader sample matched on token budget, musical intent and training settings, plus the unadapted base. Compare failure frequency as well as best drafts. Metadata used to sample examples cannot teach a quality control unless the model actually receives it and testing shows that it works. Start with high-quality targets throughout. Expand only after the held-out comparison below.

## Verification and next decision

The private workspace is `runtime/writer`. It holds the uv environment, freeze.txt, source files, tokenizer, base, split manifest and pilot.lock.sha256. Run the following before touching services.

```sh
TMPDIR=$HOME/.tmp runtime/writer/env/bin/python -B -m unittest discover -s scripts/writer
TMPDIR=$HOME/.tmp runtime/writer/env/bin/python -B scripts/writer/smoke.py
bash scripts/writer/night.sh check
```

Reconstruct in a **separate private workspace**. Provision the pinned base, tokenizer, uv environment and Persistfolio large core recordings.csv under source/. Keep the original playlist snapshot for an exact replay. A fresh download can differ. Use the workspace Python for all steps.

1. Run `bash scripts/writer/sources.sh ROOT YOUTUBE_EXPORT` and `curate.py ROOT 2`. The source script needs yt-dlp and curl. Use a private directory and umask 077.
2. Run `annotate.py ROOT 64` for the original data check, then `candidates.py ROOT` and `liked.py ROOT YOUTUBE_EXPORT`. Annotation uses the local writer on port 5051. Preserve the assessment cache for replay.
3. Run `select_songs.py ROOT extra.jsonl` and `select_songs.py ROOT pool.jsonl`. Each caches completed assessments atomically. Screened files can accumulate until freeze. An interrupted screen leaves other rows eligible.
4. The local service expects ROOT to be runtime/writer. Review the inputs before running `bash scripts/writer/lock.sh` and the checks above. The check command creates a preview in frozen/. The service replaces it before pausing the selected GPU’s local workload. Never regenerate in an active run. Keep all private material outside version control.
5. For a future GPU 1 run, provision a new capped writer shift before scheduling. Otherwise leave GPU 1 available for Strata. Set a new absolute deadline for each future service invocation. If a run ends early, examine the outcome before spending more compute. Adapter snapshots omit optimizer state and cannot resume an identical training trajectory.

Record load time, first step, steady tokens per second after step 16, peak allocated GPU bytes, completion and restoration here. Estimate one epoch from measured steady throughput and the actual enriched token count. A falling training loss cannot select the winner.

Before scaling, reload and compare the same base with the adapter disabled and enabled on [matched writing jobs](../scripts/eval/README.md#isolate-a-songwriting-adapter). Keep held-out test untouched during iteration. Include an artist, explicit override, hybrid and unnamed mood. Screen literal echoes against training, track repetition, prosody and adherence, then blind the strongest paired drafts. Reject a gain that comes from copying or flattening range. Only then spend renders to see whether the difference survives the same editor and recording workflow. Compare the winning system with live Strata separately.
