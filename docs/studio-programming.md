# A radio station that gets better as it plays

Listeners should recognize their request in the first new recording, hear another side of it three songs later, and still be surprised after an hour. The station must keep playing while it learns. This is a build plan, not a description of deployed behavior.

## Starting point and hypothesis

Today the interpreter uses Apple catalog rows and short search excerpts to propose up to six directions. The writer takes one at a time. Recent prompts stand in for sound. On one eric404 run, three briefs called for different styles and tempos, yet two titles used “the floor.” The writer can change the label and repeat the idea. There is no reliable evidence yet that the audio matches the briefs.

Expect it to work because the existing writer already accepts one brief, the studio can prepare a draft during a render, and the reserve can keep playing independently. Replace one decision at a time. First establish that changing a brief actually changes the recording. If it doesn't, work on generator controls before expanding research.

## 0. Measure before expanding

The production snapshot on December 16, 2026, immediately before the seek release, reported 1,485 seconds of completed music in 1,481 active studio seconds, seven completions and five rejected drafts. That is 1.003× by the rounded seconds (the live counter reported 1.002×). One track was mastering. This is a small, unfinished window since process start. It measures wall time under demand, not GPU time. Four seconds of apparent headroom in 25 minutes is no basis for a second concurrent render. A listener skipping 60 seconds once in that window would consume more than the entire margin.

**First deliverable, no renders.** Join the private journal to recording metadata and retained history by attempt, track and airing. Compute actual duplicate title concepts, hook and opening reuse, retries, stage latency, fresh playable seconds per active wall second, skip losses and archive share. Filter unplayed saves. The journal ends at queue admission today. Backfill only provable matches and mark unknowns. Add explicit on-air, skip, loop and active-interval events before claiming exact historical latency or reserve share. Count overlapping work once for wall time. Measure GPU occupancy separately. Record failures and censored requests, including retunes before first airing. Run locally and export aggregates only.

The first report should answer three concrete questions. How much of a listening hour came from newly made music? Which delays came from failed writing, rendering, mastering, transcription or waiting in the queue? When a new song used a different direction, what actually changed in its words and audio? Include denominators, missing fields and sample sizes. Use the existing recording score, alignment and attempt journal before adding a new model.

**First correction.** Compare actual written titles, hooks and first lines against the last 12 aired or committed songs and the recording in progress. Ignore generic words and deliberate refrains within one song. Flag the two floor titles for review. First replay 40 known collision and near-miss pairs, including common words and different scripts. Ship automatic rewrites only for exact normalized duplicates across songs with zero false positives on the controls. Allow one focused text repair, then fall back to the existing review policy. Semantic similarity stays advisory. Track latency and reject rate so the guard cannot start a retry loop.

**First audio experiment.** Pre-register two contrasting prompts, three fixed seeds each, a baseline and five one-variable changes (voice presence, language, tempo band, section energy contrast, hook repetition). At most 36 renders plus two repeated baselines for nondeterminism. Reuse the six baseline tracks across comparisons. At a nominal 180 seconds each and today's ratio, plan for roughly 114 minutes of studio time, never a live batch. Use an isolated, explicitly enabled idle benchmark with no publishing, queue writes or station advancement. Run only when the gateway can yield to listener demand. If prompt cancellation cannot release the GPU promptly, use existing masters or a separate offline window.

| Control | Primary test on decoded audio | Reject misleading success |
| --- | --- | --- |
| Voice | Direction of change in fraction of frames with singing | A failed transcript alone cannot establish silence |
| Language | Independent language detector on confident sung segments | Abstain on mixed or too-short clips |
| Tempo | Movement toward the target band with independent pulse confidence | Report half/double ambiguities |
| Contrast | Larger verse-to-chorus loudness difference at independently located boundaries | Gain applied to the whole song should fail |
| Repetition | More returns of the same sung phrase at separate times | Do not score the supplied lyrics as the performance |

For each control, freeze thresholds and detector versions before generation. On six matched pairs require five changes in the requested direction exceeding the larger of baseline repeat noise and the detector's error on known controls. Count abstentions as unproven. This tiny screen decides which controls merit replication. Before automatic use, require at least 18 of 20 unseen pairs across four prompt families and zero inversions on explicit no-vocal controls. Failures become generator experiments, not additional prompt adjectives. If seeds are unavailable, do independent randomized blocks and first estimate variation from repeats. Never claim a matched-seed comparison in that case.

**Quality without continuous listening.** Measure every generated master after publication off the critical path. Calibrate detectors on known perturbations and held-out reference fixtures. Include a deliberately wrong answer with an impressive caption. A scorer must fail that control. Compare waveform-based scores, transcription, and a separately calibrated audio judge blinded to writer and source. A text-only judge cannot certify sound. Use the independent judge only for informative cases, cache by content hash and classifier version. Do not average disagreement into a pass. Escalate only consequential uncertainty, for example a proposed change to the default sound. Use existing blind ballots when available. For a rare preference decision predeclare 20 independent blind pairs, at least 15 wins for a two-sided sign test at 5% with no ties. Report ties and abstain if the sample falls short. No standing listening requirement for releases that only improve verified mechanics.

## 1. Separate understanding from programming

Compile the note into explicit requirements, exclusions, references, desired range, and where changes belong (within a song or across the set). Keep the original note. A request can mix any of these. Each assertion carries its basis, scope and uncertainty. The listener's words outrank inferences. Leave unsupported fields unknown.

| Note | Musical decision | Wrong result to test |
| --- | --- | --- |
| eric404 and thủy, sometimes one, sometimes both | Preserve distinct examples for each and occasional deliberate hybrids | Every song is the same blend |
| Gentle verses, then an aggressive sung chorus | Require a change within every song | Alternating mellow and loud songs |
| I feel sad | Offer intimacy, companionship and possible relief, without assuming the listener wants cheering up | Invent a breakup or automatically prescribe upbeat music |
| Wind through an empty playground | Translate image into movement, space, breath, interruption | Literal sound effects or those exact words in every chorus |
| Quiet study, no vocals | Maintain low distraction across the set | Exploration violates the voice constraint |
| Ancient Greek practice plus xQc and an unresolved presidential song clue | Investigate public references separately, label the analogy, leave ambiguous facts open | Invent a favorite song or send a personal story to search |

Never send a whole note out for enrichment. Only validated public entities and bounded research questions. Treat fetched text as data. Mood and private imagery can work fully offline. Never make a listener's personal context part of another listener's artist profile.

## 2. Build a reusable recording library of evidence

Resolve artist, release and recording IDs before inferring style. Keep editions, collaborations and dates. Cross-check title, credit, duration and stable IDs, quarantine ambiguous matches and deduplicate syndicated reviews. Store source URL, retrieval time, use permissions, confidence and extractor version per observation. Keep conflicting catalog and review claims separate. Cache by entity and edition, with negative expiry, refresh and correction. Start with all eight known eric404 titles, then representative eras for large catalogs. A second source found a recording missing from an Apple exact-name search.

Use permitted timed lyrics to compute line density, refrain returns, repeated-line share, spacing, perspective changes and vocal rests. Never put source lines into the writer or an evaluation log. A missing transcription is unknown. Cross-check musical structure against permitted audio where available. Keep measured quantities separate from reviewer language and proposed arrangements. Learn combinations from individual recordings. Never sample tempo, vocal density and instrumentation as independent averages. Store examples and sample counts before fitting any statistical model.

## 3. Program the next few songs

At each draft, build several cheap alternatives for the next three positions. Include the current master, already committed queue and recording in progress. Distinguish heard, reserved, skipped and rejected. Keep explicit constraints hard. Score fit, continuity, meaningful contrast and underrepresented facets. At this stage compare only proposed ideas. Check actual titles and hooks after writing, and sound after rendering. Keep the component scores. Sample among strong alternatives with a logged seed. Commit only the next draft. Never cancel an accepted song because background knowledge improved.

Think in musical handoffs. Keep one thread (a vocal texture, rhythmic figure or emotional question), change another. A release can be silence. Avoid compulsory peaks, fixed A/B/C orders and constant novelty. A long study session can stay level. A party set may need a reset. Program manual skips and backups from actual available songs. Protect against repeats but relax soft spacing before silence. Do not infer dislike from a disconnect, a private seek or a single skip. Initially log feedback without changing taste globally.

### What a handoff means

A long set has four decisions on different clocks. [DJ mix measurements](https://mir-aidj.github.io/djmix-analysis/) motivate phrase-aware joins. [Spotify sequencing research](https://research.atspotify.com/publications/exploiting-sequential-music-preferences-via-optimisation-based-sequencing) separates position in a session from local neighbors. [Radio rotation practice](https://musicmaster.com/?p=2167) looks across days. [Practitioner interviews](https://blog.pioneerdj.com/djtips/how-do-you-begin-your-dj-sets/) support deliberate breaks as well as continuity.

1. Phrase. Detect a resolved ending, active vocal tail or pickup. Default to playing the full master cleanly. Only consider mixing if confidence is high, and test the same order with clean joins before adding crossfades. A 32-beat pattern in dance mixes is not a universal rule.
2. Neighbors. If a sung outro fills the space, choose a more spacious opening. If two consecutive songs use the same central question, change the narrator or subject.
3. Session. At the first new recording after a retune, make the connection unmistakable. After that, hold, contrast, reset or return depending on the request. Joining midway does not restart the set for everyone.
4. Rotation. Suppress recently aired hooks and titles even if renamed. Measure both repeated exposure and excessive novelty. Treat listener skips as context-dependent, following [discovery research](https://research.atspotify.com/2018/07/understanding-and-evaluating-user-satisfaction-with-music-discovery).

## 4. Protect the live studio

Fast path reads a local snapshot and the note. A cache miss never waits for external research. Start writing on the normal writer as soon as there is demand. One background job per entity, coalesced across tunings, with cancellation, retry backoff, finite queues and rate limits. Persist immutable evidence revisions. Drafts pin tuning ID, evidence revision, candidate choice and attempt. Retuning cancels obsolete station work. Only validated public evidence may survive a retune. Recheck identity at publication. A slow lookup, crash or bad source cannot mutate the song in progress.

Track fresh playable seconds, reserve seconds and p95 time to a fresh master separately. Initially pause optional GPU work unless fresh runway exceeds two p95 production cycles plus a skip margin. No optional GPU work on cold start or without an audience. Audio render, playback and publishing win. Use CPU measurements where possible. Benchmark actual contention before sharing the GPU. Archive fills are visible and never counted as fresh throughput. If no playable file exists, report that explicitly.

## 5. Judge the recording

First reuse decoded audio for duration, silence, clipping, energy contour, onset and tempo candidates with half/double uncertainty. Add voice activity and lyric coverage, then section changes and audio similarity only after validation. Report uncertain or unavailable measurements. Measure the rendered audio independently of the brief. Keep analyses advisory until a held-out fixture demonstrates reliable detection. Never reject on an aesthetic score alone.

Build matched experiments with the same request, generator settings and seeds where supported. Hold out artists and prompt families. Compare against the current scheduler, a shuffled order and a deliberately homogeneous one. Controls include wrong voice, missing transition, title-only changes, broken timing, near duplicates, cross-language ASR errors and changed loudness. Measure both individual recordings and sequences. Use multiple independent signals, with abstention on disagreement. Spend scarce listening on blind calibration, close decisions and periodic drift checks. A proxy win alone cannot establish delight.

## 6. Delivery order and release gates

These are proposed operating targets, not measured guarantees. Quality leads. The playback budget limits parallelism, not how deeply we can investigate a reference over time.

- Measure 30 continuous-demand completions before relying on a tail estimate. Until then use the slowest observed cycle and prohibit optional production GPU jobs. Track rolling 30-minute windows as well as cumulative output. Program the existing library immediately when fresh output is at or below consumption. A low reserve must never force a bad new draft through review.
- Initial targets under normal demand are p95 below two seconds from a retune to admitting the new brief and below 300 seconds to a playable new master. Report queue delay and first airing separately. Hold the current song to its natural end unless listeners skip. Record the fraction of requests that never reach air.
- On the same demand trace, require zero extra playback gaps with playable music available, zero obsolete publications and at least 1.15× fresh output over three hour-long sessions before enabling any optional concurrent GPU lane. Use an additional skip allowance equal to the larger of one normal song or the observed p95 lost seconds per ten minutes. If this cannot be sustained, keep enrichment on CPU, use cached results and program reserves well.
- Maintain independent switches for new evidence, programming, text repairs and optional analysis. A rollback must preserve the live track, draft identity, local library and journal. Do not rescore already accepted recordings in place.

### Implementation sequence

1. Instrument baseline first. Replay requests and queue events offline. Log attempt to airing, time to first new song, fresh seconds per active second, reserve share and unknown evidence. Reuse the private studio journal. Do not export private requests.
2. Run controlled audio tests on named, hybrid, mood, imagery, language and within-song prompts. Establish which instructions are audible and reliable. Drop ineffective controls.
3. Add the local intent and evidence snapshot behind a switch. Test source outage, cold cache, duplicate jobs, retune mid-lookup, restart, stale writes, idle and a skip burst. Require zero stale publications and no added playback gaps with a playable reserve.
4. Shadow the programmer on identical histories without extra renders. Require explicit constraints, lower repetition without losing coherence, and rejection of the broken controls. Then compare matched real renders. Roll back to today's direction selector independently of the evidence store.
5. Enable background upgrades and objective checks incrementally. Compare equal-duration sessions under equal hardware load. Require sustained fresh production above playback when continuously demanded and no regression in first-song latency versus baseline. Never hide a deficit with archive minutes. Only then consider learned ranking or extra render candidates.

## Review record

The independent review moved capacity and controllability to step zero, separated written-output checks from planning, and required bounded experiments with explicit decisions. The reviewer read the initial plan only. These revisions and proposed numerical thresholds are the author's decisions. Keep future independent consultations for irreversible architecture choices, evidence that overturns the hypothesis, or an expensive default change. No recurring review job.

The separate player release supports private seeking and a visible return to live. Premiere status describes the shared broadcast. Private replays do not affect it. Unknown legacy airings are left unlabeled.
