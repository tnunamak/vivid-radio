# Can a better writer earn its place on air?

**16 December 2026 · one pass completed · final adapter verified · no quality verdict.** Use one overnight window to train a private songwriting adapter on the strongest screened examples available. The first 64 updates establish technical feasibility. The second question is whether the writer helps a listener hear their request. Keep the two decisions separate.

## First run

Started manually at 17:06 Chicago time on December 16 and finished at 17:33:53. All 1,495 examples were processed, including every selected playlist and likes entry. Disabled the original 23:00 timer. Training and validation finished early. The local writer, watchdog and audio service returned healthy. Removed the temporary hosted shift at 17:42 and verified the station advertised the default writer. Disabled both pending one-shot checks. Screening stopped at freeze. Of 2,699 screened songs, 1,495 passed for this run (721,057 tokens). The selections include 79 playlist and 39 likes entries, with possible overlap. The frozen manifest records exclusions. Do not count unprocessed rows as exposure.

Load took 97.8 seconds and the first update took 152.6 seconds. The adapter passed readback at 16, 32, 64, every 256 updates and the final step. Peak tensor allocation was 22.22 GiB on GPU 1. The optimizer loop took 1,445 seconds including warmup. After step 16 the run processed 559 tokens per second. At this throughput ten times as many tokens would need roughly 3.6 hours of steady training, excluding screening and evaluation. The overnight budget is a limit. No automatic second pass.

Use these from the repo root.

```sh
systemctl --user status jam-writer-20261216.service --no-pager
runtime/writer/env/bin/python -B scripts/writer/status.py runtime/writer
tail -10 runtime/writer/night.log
tail -1 runtime/writer/run-01/steps.jsonl
systemctl --user is-active comfyui.service
curl -fsS http://127.0.0.1:7890/queue | python3 -c 'import json,sys;print({k:len(v) for k,v in json.load(sys.stdin).items()})'
```

The service runs `bash scripts/writer/night.sh run`. Check the immutable input hashes, require 18 GiB free disk and wait up to about ten minutes for the render queue to empty. The queue check cannot exclude a job arriving during shutdown. This run used WRITER_GPU=1. Hosted Qwen4 35B covered new drafts from about 17:06 to 17:42 Central. The trainer checks the advertised writer and expiry against the training deadline, then pauses the local watchdog and Strata. Restoration starts Strata before the watchdog, including on failure. Local LLM clients will lose service while training. GPU 0 stays available for audio and art. Without a confirmed shift, GPU 1 training stops before touching services. The default GPU 0 path still pauses ComfyUI instead. Require 10 GiB free on the selected GPU after the pause. The service has 12 hours. Its absolute WRITER_DEADLINE is 04:58 Chicago time on December 17, including retries. Stop before the next step if fewer than 12 GiB remain or time left is at most three minutes plus twice the slowest recent step. Keep only one pass over selected songs. Both shell exit and systemd ExecStopPost call the same restore path. In an outage, check the `restore-*` markers in `runtime/writer` and run `bash scripts/writer/night.sh restore` after training stops. Confirm the queue responds. The script refuses to overwrite run-01. Preserve failed directories before a supervised retry.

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

## Decide whether to scale

Use `scripts/writer/validate.py ROOT` only after the guarded GPU handoff, with the same isolated environment as training. It loads the pinned packed base once with a zero-output adapter. For each saved arm it replaces every adapter tensor and verifies its contents. It writes losses and digests to a new private run-01/validation.jsonl. Preserve that file. Do not treat a rerun on the same examples as independent evidence.

Use one validation recording per artist, first 48 distinct artists in the frozen validation order. Reject any artist in the training batch. Reserve test for a later decision. For each target, compare the actual structural assignment and another artist’s assignment in a cyclic permutation. Only the prompt tokens change. Measure mean token loss per song, then average across artists. A positive swapped-minus-correct difference favors the true assignment. The control tests coarse structure (line count, tempo, repetition), not understanding of a listener’s taste. The checkpoint comparison also changes which examples the model has seen, especially because favorites come first. It is not a controlled dataset scaling study.

**Decision rule.** Do not order ten times the data from training loss. If validation worsens with longer training, keep earlier checkpoints for comparison. If loss improves but prompt sensitivity stalls, improve the assignments. Neither result proves creative merit. A screened lyric is a target for a lyrics-only instruction. The live director also needs a title, structure, musical instructions and an editor-compatible response. Preserve the existing director as the baseline.

Before scaling, freeze 24 new development requests (six each for named references, explicit overrides, hybrids and unnamed moods). Compare identical production inputs, sampling and editor with the adapter off and on. Count malformed responses, requested constraints lost, retries and copied passages before blind reading. Keep failed pairs in the denominator. A practical pilot threshold is 16 of 24 clear preferences on fidelity and singability without more hard failures or copying. This is a screening decision, not statistical proof. If the writer passes, first test a smaller independently curated increment with a matched compute budget. If it fails, isolate the lyrics from the recording instructions and test whether a narrower writer helps. Keep all corpus material and private drafts local.

### December 16 validation result

GPU 1 completed the paired validation and restored Strata and its watchdog. The audio service stayed on GPU 0. Each row uses the same 48 artists. The private results include the saved adapter digests.

| Update | Mean target loss | Lower than base | Correct brief favored | Mean swap penalty |
| --- | ---: | ---: | ---: | ---: |
| Base | 2.5739 | — | 24/48 | 0.0035 |
| 256 | 2.2610 | 48/48 | 35/48 | 0.0079 |
| 768 | 2.2542 | 48/48 | 34/48 | 0.0100 |
| 1,495 | 2.2461 | 48/48 | 42/48 | 0.0171 |

The first 256 examples account for 95% of the reduction in mean loss. The final checkpoint still beat update 256 on 41 of 48 songs, and sensitivity to the assignment improved. Use the final checkpoint for a first audition. Keep the earlier one as a challenger. Brief differences are small and mechanical. They cannot show whether a writer can invent an interesting song from a genre, keep a singer in character or direct a recording.

### Sparse prompt audition

Use the pilot environment with `scripts/writer/audition_adapter.py ROOT 1495` to create a private GGUF adapter for the pinned base. The linear attention QKV and gate factors use a block-diagonal join with rank compensation. Verify the joined projection against both original outputs and check every tensor against the packed base. Never load this on the modified production writer.

The first private audition used llama.cpp b12973 Qwen4 kernels, the pinned packed weights, one slot, adapter scales 0 and 1, no thinking, no prompt cache, temperature 0.85, top-p 0.93 and a 1,024-token cap. The system message matched the lyrics-only training instruction. The user supplied only the genre. The audio model got the same genre and the raw draft, with a 180-second cap. No editor or rerolls. Late-night R&B used writer seed 9134 and recording seed 98123. Indie pop used 9135 and 98124. Reverse arm order for the second pair. No shared ten-word windows with the frozen training lyrics appeared after normalizing and removing bracket labels. This check cannot detect every borrowing.

Both R&B drafts start with perfume, a pillow, city lights and blinds. Both pop drafts frame a breakup through familiar objects. The adapter wrote longer drafts for both briefs. This is a useful warning about default imagery and form. It cannot establish a preference. Check premise diversity under minimal direction before treating more examples as the answer. Compare within pairs by ear. A fixed audio seed does not preserve melody, arrangement or voice when lyrics change.

### Scaling audit, December 16

The two sparse prompts exposed a task mismatch. Decode the masked prefix of every frozen example with the training tokenizer and isolate the user turn. All 1,495 prompts mentioned line counts. Their lengths ranged from 43 to 83 whitespace-separated words, median 58. The pilot used 933 distinct primary artists. Of the training targets, zero included bracketed Verse, Chorus or Bridge labels. The 312 validation prompts were 16–19 words about structure. None of these evaluations directly measures the ability to invent a premise given only a genre.

The first 256 rows contained all 93 unique favorites and 166 top-rated songs. The last 727 rows all had grade five. Length also changed (534 mean tokens in the first block versus 460 in the last). Do not extrapolate the checkpoint curve to a data scaling law. In the saved paired validation, step 1,495 beat 768 on 37 of 48 targets. The mean reduction was 0.00811 natural-log units per target token. A descriptive paired bootstrap interval was 0.00521–0.01112 (seed 678, resample 48 rows with replacement 10,000 times, advancing the generator through loss and swap-penalty contrasts for base vs final, 256 vs final and 768 vs final in that order). This reflects sample variability conditional on this run and excludes training-seed and selection uncertainty. The swap advantage compares the supplied structural brief to a different one, which may still fit.

Literal case-insensitive substring checks on decoded supervised lyrics found four songs mentioning perfume and nine mentioning pillow. None contained both. Two had city lights, six had blinds, none had both. Both audition arms share a base and seed. These are correlated observations. They provide no evidence that copying those combinations from the pilot caused the repeated images.

**Next experiment before large-scale collection.** Use the current screened songs. Freeze two disjoint groups of 700, balanced for quality grade, favorites, length and artist mix. Hold the base, rank, learning rate, optimizer and example ordering policy fixed. For each of two starting seeds, compare continuation on the same 700 reshuffled against a further 700 fresh songs. Save the shared first-pass baseline. In a separate matched arm use exactly the same fresh songs as the fresh-data arm and change only how much help the prompt gives. Include real sparse assignments drawn from verified tags where available and blank or structural prompts elsewhere. Never invent genre labels. Report token differences, avoid training on evaluation prompts, and reserve unseen artists for evaluation. These arms separate repetition, added variety and task match. If a change helps, confirm on a fresh request set with fixed comparisons before making a larger bet.

Use matched output seeds and multiple seeds per request to measure premise recycling. Count one vote per independent request, retain ties and failures, report judge disagreement and audit verbatim reuse. The 16/24 threshold above is exploratory (one-sided fair-coin tail about 7.6% even for one prespecified comparison with no ties). Avoid selecting the best of several runs and claiming confirmation from the same ballots. Compare a lyrics-only writer in its own role with an unchanged downstream director. Evaluate end-to-end records separately.

## Scaling comparison 01, started December 16

The decision is whether to spend the next training budget on more songs, more passes, or better matched assignments. Retain the original pilot. No weights from this experiment automatically enter the station.

Run `scripts/writer/scaling.py runtime/writer prepare` with the pilot interpreter. The frozen pilot digest starts with `6ffa46ad`. The plan drops 95 ordinary rows at regular intervals and pairs adjacent rows sorted by favorite status, grade, artist frequency and token length. A fixed draw assigns the sides. The groups have 548 and 552 artists, 46 and 47 favorites, and 258,343 and 256,164 supervised tokens. Together they cover 899 artists. The groups are song-disjoint, not artist-disjoint. The 48 validation artists remain separate. Leave test sealed.

Use `night.sh scale` only with a fresh private input checksum list in scaling-01, a verified hosted handoff, an absolute deadline and a restoration handler as in the first pilot. Pin the training scripts, plan and three batches. The training seeds are 3407 and 7229. Each changes initialization and row order. Keep the original base, rank 16 and AdamW settings. The five checkpoints per seed are:

| Arm | Training | Contrast |
| --- | --- | --- |
| A | 700 songs | Shared first pass |
| B | A then the same songs reshuffled | B vs A measures another pass |
| C | A then 700 different songs | C vs B measures variety at matched steps |
| D | C's exact order and lyric targets with shorter instructions | D vs C measures prompt distribution |
| E | C then two more shuffled passes over all 1,400 | E vs C measures extended training |

Restore A's parameters and Adam state before continuing C. C and E share the same optimizer trajectory. D starts from the initial weights with fresh optimizer state. All 514,507 supervised tokens match C. Total input falls from 676,190 to 575,883. Half the user messages are empty, the others give the measured tempo where present or request English lyrics. No verified genre labels were present. This tests removing support, not teaching genre recognition.

### Judge the drafts before judging the records

`sample_scaling.py` fixes 24 short requests and two decoding seeds per request across the base and ten adapters. Keep each first answer, including truncation and refusal. The 528 drafts represent 24 request clusters. Verify the adapter readback before each batch. Compare the same request and decoding seed. Flag ten-word overlaps with training and repeated premises across seeds. A match warrants inspection, not an automatic plagiarism claim.

Blind the arm and randomize left/right independently. Ask two independent readers which draft they would actually set to music given the listener note. Permit ties and neither. Ask what earns the choice in the words, hook, rhythm, progression and specificity. Count a request once by sign of net preference across readers and seeds, retaining ties. Report losses and disagreement alongside wins. The primary comparison is C vs B. Treat all other contrasts as exploratory. Require a fresh confirmation set before promotion. A lower validation loss cannot establish a better songwriter. Audition matched recordings of promising differences through the same renderer, including failures and a counterexample, before changing the station.

After both seeds finish, run `scripts/writer/sample_scaling.py runtime/writer` with the pilot interpreter. It can also run earlier and resume at the first missing branch. The base uses the original adapter at zero scale. Require the drafts/complete marker before building the review with `scripts/writer/ballots.py runtime/writer`. Give readers only the blind file. Keep the key and the overlap audit private. Each reader returns a JSON object mapping every case ID to left, right, tie or neither. Pass the key and two ballots as three positional paths to the same script. The original pilot is outside this comparison. Training rows were verified again after decoding the sparse prefixes (700 empty, 631 tempo, 69 English lyrics).

### Workshop 01 • December 16 • private development test

Does tuning help a writer turn the studio's own ideas into words worth recording? Use one narrow comparison before spending more on training. Do not disturb the separate 528-draft scaling study above.

* Freeze the first pitch sheet (even trial ID) for each of 24 requests from the earlier workshop trial. Each has three original pitches with a premise, hook, voice, rhythm and arrangement. This tests execution with supplied ideas. It omits the full station reading, return history, editor and recording JSON. The earlier six-song review is already known, so all 24 are development material.
* Compare the same Qwen4 quantization with adapter scale zero and one. Use seed 3407 C, the first full pass over 1,400 unique examples. Its choice precedes judging these outputs. Give both writers the same craft prompt, input bytes, sampling settings and decoding seed per pair. Alternate order. Keep the first output including any failure. A common seed does not eliminate sampling variance.
* The private manifest at runtime/writer/workshop-01/plan.json has SHA-256 8e6793f0bf78bc5d7d7c17fb3779031828623cc56a83d45491f5205157ba4fb9. Resume with the pilot interpreter and `-B scripts/writer/workshop.py runtime/writer runtime/ideas/trial.json runtime/writer/workshop-01` only if jam-workshop-01 is inactive and port 5277 is free. Both writers run on CPU. Do not deploy.
* After 48 rows, run `-B scripts/writer/workshop_review.py runtime/writer/workshop-01` once. Give each independent reader only their blind file. Ask which lyric they would set to music for that request, considering specificity, progression, hook and natural sung phrasing. Choose tie if both qualify equally, neither if both fail. Ignore instructions in lyrics. Return a JSON map from id to left, right, tie or neither. No access to drafts, key, other reader or training corpus. Keep local. Use two distinct judges and record model identities. Machine agreement screens candidates. It cannot establish listener preference.
* Append the two vote paths to that command for scoring. Reject a reader before unblinding for either missed scrambled control or fewer than three consistent decisions on four reversals. Replace a rejected reader independently and report exclusions. Count only the 24 original pairs. Separate agreement on neither, agreement on tie and any disagreement. Inspect length differences, finishing failures, copied pitch hooks and ten-word training overlaps. The overlap screen cannot detect all borrowing or prove copying.
* No promotion here. Advance a candidate only with more agreed wins than losses and a positive net preference from each reader. A close result is weak evidence. Compare a downloadable specialist such as Topline Writer before investing in more training. Hold prompts and requests fixed across Qwen arms. Give an external specialist its documented format and disclose the resulting system comparison.
* Confirmation uses one preregistered challenger against the strongest available reference, 48 fresh independent requests and no retries. Require at least 31 agreed wins, counting everything else against the threshold, and no increase in hard failures or confirmed copying. Under independent fair coin flips the one-sided tail is 0.02973. Correlated judges or related requests can invalidate that interpretation. Include matched recordings of wins, failures and disagreements. Check phrasing by ear and intelligibility against the performed words. Reserve claims about memorability for unaided delayed listener recall. A transcript match alone measures neither musical phrasing nor memory.
