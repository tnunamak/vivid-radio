# Does a listener want another play?

The primary outcome is a blind choice between two complete recordings made for one request. The primary unit is the request. A song can be popular without proving that the writer generalizes. Measure generation failures, language mistakes, timing, arrangement reuse and word alignment separately. No weighted “quality” score.

## Run a study

One folder per study. Keep `plan.json`, `files.json`, `freeze.json`, recordings and `key.json` private. Only distribute `Listen.html` to authorized listeners. It contains the audio. Use recordings you have permission to include, meet attribution requirements, and keep reference comparisons separate.

1. Before writing, fix two exact recipe versions, gateway routes, budget, audience, sample size, primary test and stopping rule. Put these in the plan. Commit the plan hash somewhere independent before generating. The local freeze detects edits, it cannot prevent an operator from starting over.
2. Use previously unseen requests for a holdout. Sample across actual listener use cases. Include different languages, sparse hooks, difficult vocal directions, instrumentals and genre blends. Keep the same artist, theme, derivative prompts and reused recordings out of other splits. Retire a holdout once it informs a change. Compare an unfamiliar artist release against the station in a different `reference` study with matched genre and vocal style. Don't let a commercial song's identity leak into the brief.
3. One attempt per arm per request. Alternate generation order. Keep the same duration budget and renderer for writing tests. Record failed attempts explicitly. Never substitute the best take. For expensive runs, do small development studies first. Duplicate a subset with independent renders in a new study to check sensitivity to the renderer.
4. Recruit listeners who know the genre and language. Give each person a unique private code. Ask for the same code on reload and keep only their final complete file. Keep the key away from listeners until all results are in. Use a fresh participant panel for a new test. No remote collection or account required.

Example plan for a dry run, not a powered trial:

```json
{
  "name":"Demo", "phase":"development", "arms":["old","new"],
  "minSeconds":20, "listenerTarget":5,
  "briefs":[{"id":"a","genre":"soul","request":"Slow soul duet about two friends running a record shop."}]
}
```

```sh
node scripts/eval/run.cjs freeze runtime/study1
# Generate the recordings outside the evaluator, then supply files.json.
node scripts/eval/run.cjs build runtime/study1
node scripts/eval/run.cjs score runtime/study1 runtime/picks/*.json
```

In `files.json`, supply tracks in the plan's arm order. Each entry may include the written `lyrics`, actual audio `transcript`, `title` and writing `tokens`. An unavailable take uses `{"failure":"reason"}` in place of its file. Failed pairs remain underfilled and block inference. The key records measurements and hashes. Optional plan field `credits` is displayed after the final vote and is visible in the file source. Include a separate attribution notice with licensed media. The builder requires FFmpeg. It strips tags, uses fixed gain to protect dynamics, measures delivered MP3s and refuses pairs over 0.5 LUFS apart. Inspect the sources for spoken credits or other cues. Hash checks detect exact duplicates, not covers or all re-encodes.

```json
{"a":[{"file":"a-before.flac"},{"file":"a-after.flac"}]}
```

## Interpret the result

- Each participant hears random pair order and balanced A/B assignments within one session. Participants can skip ahead, but only unique played ranges count. Playback cannot establish attention. Record familiarity separately. Known songs and short exposures are excluded. The downloaded file contains hashed code, votes, issue tags and exposure data. It is self-reported, not tamper-proof. Missing pairs stay missing.
- Each request needs the planned number of eligible votes. An arm only wins with a strict majority of all eligible responses. “Both” and “neither” remain separate. Replay share gives both songs credit for “both” and no credit for “neither”, averaging within each request then across observed requests. Examine rejection rate, issue tags, genre splits, order bias, participation and costs alongside wins. A win among two disliked songs is weak evidence.
- Only a `holdout` at the exact planned count for every request gets a two-sided paired sign test. This is conditional on this panel, independent requests, a single prespecified comparison and no optional stopping. It excludes ties. The exact 95% interval is for the second arm’s win share among decisive requests only. One listener is not a population. Do not infer broad appeal from this test, pool overlapping sessions or use it for automatic deployment. A comparison against released songs is always descriptive. Plan sample size for meaningful effects in advance. Small runs usually cannot resolve close differences.
- To calibrate a judge, put an optional `prediction` array of two arm names or `abstain` on each brief before freezing. These must be predictions made without seeing the listener votes, decoded after reversing presentation order. For a judge that needs generated audio, use a separate calibration study on those frozen recordings before recruiting listeners. Report stability, agreement and abstentions together. Check against an always-first and always-incumbent baseline before relying on any judge. Never feed the judge's outputs into the player.

## Audit without a listening panel

```sh
node scripts/eval/audit.cjs STATE.json [FIELD-STUDY.json] [SONGWRITING-PILOT.json]
```

Use a private snapshot of the station state. This reads already collected evidence with no inference, writes a JSON report to stdout, and changes nothing on air. It identifies repeated arrangement instructions, distinctive eight-word overlaps, bad timing bounds, and sparse evidence (under 30% of eligible lines). These are inspection leads. The alignment code requires at least two words per line. The optional studies measure ordered word coverage against speech recognition and judge consistency under order reversal. Missing words can reflect either the singer or the transcriber. Neither measurement estimates human preference.

## Isolate a songwriting adapter

Use the development fixture to check plumbing. Its six public requests are ineligible for a held-out test. Replace both fixture names with immutable identifiers for the actual base including quantization and the adapter. Fix the serving build and generation settings for the whole run. Use the same strong prompt in both arms.

```sh
node scripts/eval/writer-pairs.cjs plan scripts/eval/writer-dev.json >runtime/jobs.json
# Save the digest independently before producing any response.
# Run each job in order. Save one JSON array of {jobId,title,lyrics} or {jobId,error}.
node scripts/eval/writer-pairs.cjs ballot scripts/eval/writer-dev.json "$DIGEST" runtime/results.json runtime/new-ballot
node scripts/lyric-ballot.cjs score runtime/new-ballot runtime/votes.json
```

The planner alternates order and holds request, seed, sampling and prompt fixed within pairs. The runner must record what actually served the job. A job hash detects changed inputs and cannot attest which weights were loaded. Check routing separately before interpreting results. Give a reader only blind.json. Report failed pairs from report.json beside preferences, including both-arm failures. Do not score an empty ballot. Never retry one arm in isolation. The existing blind format removes section labels. Assess structure and formatting separately from this reading.

Use a distinct, private holdout with unrelated themes, references and song families. Compare against the full studio recipe in a separate product test. The paired adapter comparison only isolates a change to one writer. Record copying checks against eligible source material separately. Keep data eligibility, adapter compatibility, inference cost and first-pass acceptance as explicit decisions.
