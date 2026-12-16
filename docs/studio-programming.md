# Give the station a wider musical imagination

**The first release should sound different.** Keep the requested identity strong enough to recognize with the screen off. Within three songs, give the listener a second reason to care. By song six there should be a surprise that makes sense in hindsight. Deep focus, lullabies and other steady requests may need subtle differences rather than a dramatic turn.

The first writing changes are implemented. The remaining programming and recording work below is a plan.

## The bet

The studio changes production styles more readily than it changes the person at the microphone. We can improve that now, inside the existing writing calls. Put the first engineering effort into the music a listener gets next. Investigate the generator's limits and improve the evidence library in parallel. Block only decisions that actually depend on those answers.

### What we know

On December 16, 2026 the public library returned 150 distinct entries outside the live song and fresh queue. Of 141 with text outside bracketed labels, 105 passed a simple English screen. Across ten distinct tuning groups in that subset:

| Observation in written lyrics | Songs |
| --- | ---: |
| A standalone I, including contractions | 105 |
| Both verse and chorus labels | 96 |
| Door, room or light, including plurals | 82 |
| At least two of door, room, light and still | 62 |
| A match in a short English profanity screen | 1 |

The test used 150 distinct song IDs from three consecutive 50-item library pages. The English screen used the, a, in, at, to, is, and, for, on, of, that, was, with, it, but, from, by, when, like, don't and not. The profanity probe included common strong English expletives and milder terms such as damn, goddamn, hell and crap. It would miss euphemisms, spellings outside the list and other languages.

The one match was “goddamn” in *Nowhere Looks Good to Me*. The application has no explicit profanity filter in the writer, editor, deterministic rejection checks or audio handoff. This does not identify the behavior of the underlying models or gateway. The screen counts presence per song, strips bracketed labels, and looks for at least three occurrences of common English function words excluding I. It is a convenience sample with repeated requests. The vocabulary was selected during exploration. No estimate of how these rates compare with commercial music follows from this.

Most of the sample predates the current programmer. Only nine English vocal drafts carried the new direction field, all from one tuning. All nine used I and both verse and chorus labels. Eight used door, room or light. *Tail Light Halo* and *Tail Light Reverb* were both assigned the same instrumental direction. These are reasons to test a creative bet, not evidence that a word, form or point of view is bad.

**Check against actual audio.** I decoded all 11 recent routed masters, including the two instrumentals. Across tracks, the difference between the 90th and 10th percentile of three-second RMS levels ranged from 2.4 to 11.9 dB. Even two records assigned the same deep-house direction differed substantially. *Not Going Anywhere* measured 2.6 dB and *Let the Floor Say It* measured 10.8 dB. This includes intros and endings. It cannot establish that the singer, form or intended section change came through.

A rough pulse check found a dominant periodicity within 3% of the caption tempo in eight of eleven recordings after allowing half or double time. The other three had roughly two-thirds relationships, a warning against naive automatic rejection. Method: 8 kHz mono, 512-sample Hann windows every 5 ms, mean positive change in log spectral magnitude, strongest autocorrelation peak between 60 and 180 BPM. Four synthetic click trains at 76, 116, 124 and 138 BPM were recovered within 1 BPM. This is exploratory. No claim of beat-tracking accuracy on songs, commercial parity or subjective quality.

The previous pitch step requested three hook-led ideas. The writer favored a refrain and a conclusive last line. The editor asked whether the hook worked without the track. Routed songs had only recent tempos and genres for comparison. A long first pitch could also truncate the next two mid-JSON.

### What changed in the first pass

The studio gives each idea a separate allowance for words, voice, rhythm and arrangement. The pitch writer gets three short examples of musical decisions. The songwriter and editor can let an instrument finish a vocal thought, vary the words over a returning rhythm, or repeat a chant while the backing changes. A sparse brief should leave instrumental space in the actual lyric sheet. An instrumental skips the pitch call.

The [2025 Grammy Song of the Year field](https://www.grammy.com/awards/categories/song-of-the-year/2025/) illustrates why there is no repetition target. In one timed transcription each of [Birds of a Feather](https://lrclib.net/api/get/10393822) and [A Bar Song (Tipsy)](https://lrclib.net/api/get/8283181), the most frequent line occurs twice in 39 lines and ten times in 45 lines respectively. We stripped timestamps, lowercased, kept ASCII letters and counted nonempty lines. Transcription choices matter. Nomination tells us both approaches have succeeded. It cannot tell us why. The examples in the prompt are original and no outside lyrics travel through this path.

The studio summarizes up to 12 drafts within the current tuning. The writer gets structural counts. Only the editor gets recurring vocabulary. Repeating a chorus ten times counts once. Requested terms are excluded. The English first-person marker and production keywords describe the text only. Exact title and lyric collision checks still span the recent rotation across tunings.

### From creative decision to recording

The interpreter can assign a role to each alternative independently. For example, a song carried by fragments and a song with a continuous rap lead can share one request. Only a selected fragments role can supply the short vocal example. Legacy or unknown roles get no example. The interpreter can still misunderstand a request. The tests exercise routing once it has made the decision.

The writer can report the intended effect, the pitch it used (zero means its own idea), and what it wants to carry forward or change. The editor gets the intended effect as a goal. It checks the actual words and production description. Missing intent stays unknown. Invalid pitch numbers cannot select an idea. A rewrite replaces the old intent.

The private studio log joins brief, written draft and queued recording by attempt. A draft written ahead links to the recording it used for context even before that recording has a track ID. This is a proposed sequence. The previous recording may fail, be skipped or be displaced. The log retains 600 events, so failed drafts and the full sequence of attempts can expire. The writer's statements and the chosen arrangement stay out of the public track and recording request. The queued event adds actual duration and alignment counts. These cannot establish that a musical intention succeeded.

### Operational evidence

The December 16 outage returned HTTP 500 for both writing aliases even as the gateway health endpoint said healthy. Restoring owner traversal on the gateway data directory recovered both. Check a real authenticated operation before diagnosing a writer regression. A failed attempt and a rejected draft are separate counts. A failed service call during required lyric review blocks recording without blaming the lyric. Optional pitch failure can still fall back to the main writer. The displayed output rate includes backoff and time lost to outages, counts overlap once and resets when the process restarts.

### First writing trials

Isolated gateway drafts used a fixed 165-second target and a supplied melodic bass direction asking for sparse fragments. The old writer delivered 226 words. An early revision still sang about a room, and a more explicit instruction yielded 170 words. With a worked example and the vocabulary reserved for the editor, the draft had 103 words and two repeated, chopped drops. It still used a room, a door and two full verses. The editor requested a rewrite. The trial used the example in the shared instructions before we scoped it to sparse requests.

These were individual stochastic drafts with recent library context and a supplied reading. They do not measure artist recognition, a causal improvement, production latency or rendered audio. The comparison run for the old garage punk writer timed out. Early revised drafts used an empty venue as a performer's imaginary stadium and turned Spanish counting into a question and answer. The next question is whether the recording delivers the rests and returns. Listen for that before adding more examples or training an adapter.

## First release: change the decisions that reach the microphone

**Keep the existing production budget.** One reversible writer change, one switch back to today's writer. No additional model call, audio candidate, network dependency or mandatory retry. Keep the current station queue and generated library. The smallest useful test is a whole run of music, not an isolated ideal prompt.

1. **Give the writing room a memory.** From the last 12 aired, queued and in-progress records derive a small, deduplicated summary of repeated title stems, central images, hook shapes, section patterns, openings and vocal roles. Separate intention from actually written words. Include just the two or three most relevant collisions and what the listener explicitly wants repeated. Never paste a pile of old lyrics back into the prompt. For instrumentals compare lead, groove, entrance and arrangement. Keep similarity advisory unless a draft is an exact duplicate.
2. **Make three genuinely different bets in the existing pitch call.** Each idea must have a different reason to exist. A singer may be lying to a friend, a crowd may be completing a joke, or a single cut-up syllable may be the entire vocal. Choose the one that most clearly serves the request and has something the recent records lack. A standard chorus remains welcome. A form can also emerge from a groove, a scene, accumulated detail, an exchange or a deliberate absence. Never rotate through a fixed menu.
3. **Give the performance a job.** Decide who is speaking, if anyone, how their language fits the audience, what the music communicates that the words leave unsaid, and what changes on a return. Let the singer be funny, petty, regional, tender, angry, evasive, very plain or hard to understand when the piece calls for it. Respect requests for clean language and age-appropriate material. No profanity target, euphemism rule, invented biography or stereotype. Changing the shared station's explicit-content policy would be a separate product decision.
4. **Change the editor's job.** Pass a short statement of the intended effect alongside the draft. A chant needs rhythm. A narrative needs a convincing detail. A dance vocal can depend on the beat. A punchline can end the song abruptly. Preserve rough edges that serve the intent. Fix genuinely broken language, unrequested drift, accidental repetition, unusable lyrics and instructions leaking into vocals. Do not turn every record into a tidy explanation. Produce only ordinary lyrics and the production caption for the renderer.
5. **Carry one thing forward.** Pick one connection to the last committed song and one meaningful departure, unless the request calls for stasis. Store that choice and the actual outcome with the attempt. On a skip, fresh tune or failed render reconsider only the next uncommitted choice. No choreography that assumes everyone joined at song one.

Expect it to work because these decisions already flow through the pitch, writer and editor calls. A different speaker, repeated line or section is directly expressed in the words sent to recording. The recorded vocal may still omit or change them. That is independently checkable. Do not promise fine control over timbre or arrangement on the strength of text alone.

### An example of the target, not a playlist template

For an electronic and R&B request, open with an exposed voice and an unresolved question. The drop answers in fragments. Let the next record inherit that syncopation, now as a dry bass line under two people telling incompatible versions of a funny incident. Drop the drums out of the third chorus and let a stack of voices create the impact. Later, bring back the first pulse at half speed with no singer, if instrumentals fit. The connection should survive closing the song details. If the listener asked for a steady work session, keep the pulse and vary distance, density and texture instead.

### How we move quickly without fooling ourselves

| Decision | Evidence sufficient to act | What would change the decision |
| --- | --- | --- |
| Reversible writing changes | Compare old and new text on the same small set of named, hybrid, abstract, clean, raw, non-English and instrumental requests. Trace the selected pitch to the caption and lyric payload. | A constraint is lost, a new formula takes over or edits flatten intentional choices. Restore the previous path immediately. |
| Limited live release | Use ordinary requested renders. Inspect the first six completed songs and their neighbors as a smoke test. No parallel renders. | Repeated missed requests, worse continuity, increased repair churn or obvious novelty for its own sake. Keep one change that helped and remove the rest. |
| More research | Add one recording-level observation if it changes a specific writing decision. Try the already identified sparse versus dense eric404 examples first. | If a richer profile produces the same brief, fix the decision before collecting another thousand profiles. |
| Extra GPU work or automated rejection | Require sustained headroom or reliable independent validation, respectively. | If uncertainty is high, stay advisory. Never spend the last playable minutes on optional work. |

**Do not optimize the table of words.** A new batch of third-person songs about windows instead of doors is a failure if the same character, emotional turn and cadence are still underneath. Keep the words as diagnostic clues. Make the stretch goal the number of recognizably different, compelling ways we can satisfy the same request.

## Parallel work: find the ceiling while the station plays

The production snapshot on December 16, 2026, immediately before the seek release, reported 1,485 seconds of completed music in 1,481 active studio seconds, seven completions and five rejected drafts. That is 1.003× by the rounded seconds (the live counter reported 1.002×). One track was mastering. This is a small, unfinished window since process start. It measures wall time under demand, not GPU time. Four seconds of apparent headroom in 25 minutes is no basis for a second concurrent render. A listener skipping 60 seconds once in that window would consume more than the entire margin.

**Observability alongside release one.** Join the private journal to recording metadata and retained history by attempt, track and airing. Compute actual duplicate title concepts, hook and opening reuse, retries, stage latency, fresh playable seconds per active wall second, skip losses and archive share. Filter unplayed saves. The journal ends at queue admission today. Backfill only provable matches and mark unknowns. Add explicit on-air, skip, loop and active-interval events before claiming exact historical latency or reserve share. Count overlapping work once for wall time. Measure GPU occupancy separately. Record failures and censored requests, including retunes before first airing. Run locally and export aggregates only.

The report should answer three concrete questions. How much of a listening hour came from newly made music? Which delays came from failed writing, rendering, mastering, transcription or waiting in the queue? When a new song used a different direction, what actually changed in its words and audio? Include denominators, missing fields and sample sizes. Use the existing recording score, alignment and attempt journal before adding a new model.

**Isolate the source of blandness cheaply.** Offline, give the same fictional argument to the current writer in three registers (family audience, blunt adult vernacular, deliberately understated). Run the same pitch through both editors. Compare language, intent and emotional specificity before and after editing. If every pitch already sounds alike, intervene there. If a sharp draft gets softened only by review, fix the editor. If the words survive but disappear in the performance, compare the rendered phrase with the submitted line and inspect the recording path. Do not infer censorship from an ASR miss. Keep these probes off air.

**Only run an experiment that could change a decision.** Start with the biggest unanswered audible failure in normal output. Use one prompt, one variable, two contrasting variants and a repeat if necessary. Stop if the answer would not change what ships. Do not delay a reversible product improvement for a full matrix.

**Optional expansion for consequential decisions.** Pre-register two contrasting prompts, three fixed seeds each, a baseline and five one-variable changes (voice presence, language, tempo band, section energy contrast, hook repetition). At most 36 renders plus two repeated baselines for nondeterminism. Reuse the six baseline tracks across comparisons. At a nominal 180 seconds each and today's ratio, plan for roughly 114 minutes of studio time, never a live batch. Use an isolated, explicitly enabled idle benchmark with no publishing, queue writes or station advancement. Run only when the gateway can yield to listener demand. If prompt cancellation cannot release the GPU promptly, use existing masters or a separate offline window.

| Control | Primary test on decoded audio | Reject misleading success |
| --- | --- | --- |
| Voice | Direction of change in fraction of frames with singing | A failed transcript alone cannot establish silence |
| Language | Independent language detector on confident sung segments | Abstain on mixed or too-short clips |
| Tempo | Movement toward the target band with independent pulse confidence | Report half/double ambiguities |
| Contrast | Larger verse-to-chorus loudness difference at independently located boundaries | Gain applied to the whole song should fail |
| Repetition | More returns of the same sung phrase at separate times | Do not score the supplied lyrics as the performance |

For the expanded experiment only, freeze thresholds and detector versions before generation. On six matched pairs require five changes in the requested direction exceeding the larger of baseline repeat noise and the detector's error on known controls. Count abstentions as unproven. This tiny screen decides which controls merit replication. Before automatic use, require at least 18 of 20 unseen pairs across four prompt families and zero inversions on explicit no-vocal controls. Failures become generator experiments, not additional prompt adjectives. If seeds are unavailable, do independent randomized blocks and first estimate variation from repeats. Never claim a matched-seed comparison in that case.

**Quality without continuous listening.** Reuse cheap measurements on each master off the critical path. Calibrate detectors on known perturbations and held-out reference fixtures. Include a deliberately wrong answer with an impressive caption. A scorer must fail that control. Compare waveform-based scores, transcription, and a separately calibrated audio judge blinded to writer and source. A text-only judge cannot certify sound. Use the independent judge only for informative cases, cache by content hash and classifier version. Do not average disagreement into a pass. Escalate only consequential uncertainty, for example a proposed change to the default sound. Use existing blind ballots when available. For a rare preference decision predeclare 20 independent blind pairs, at least 15 wins for a two-sided sign test at 5% with no ties. Report ties and abstain if the sample falls short. No standing listening requirement for releases that only improve verified mechanics.

## Understanding a request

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

## Research that changes the next song

Resolve artist, release and recording IDs before inferring style. Keep editions, collaborations and dates. Cross-check title, credit, duration and stable IDs, quarantine ambiguous matches and deduplicate syndicated reviews. Store source URL, retrieval time, use permissions, confidence and extractor version per observation. Keep conflicting catalog and review claims separate. Cache by entity and edition, with negative expiry, refresh and correction. Start with all eight known eric404 titles, then representative eras for large catalogs. A second source found a recording missing from an Apple exact-name search.

Use permitted timed lyrics to compute line density, refrain returns, repeated-line share, spacing, perspective changes and vocal rests. Never put source lines into the writer or an evaluation log. A missing transcription is unknown. Cross-check musical structure against permitted audio where available. Keep measured quantities separate from reviewer language and proposed arrangements. Learn combinations from individual recordings. Never sample tempo, vocal density and instrumentation as independent averages. Store examples and sample counts before fitting any statistical model.

## Program the next few songs

At each draft, build several cheap alternatives for the next three positions. Include the current master, already committed queue and recording in progress. Distinguish heard, reserved, skipped and rejected. Keep explicit constraints hard. Score fit, continuity, meaningful contrast and underrepresented facets. At this stage compare only proposed ideas. Check actual titles and hooks after writing, and sound after rendering. Keep the component scores. Sample among strong alternatives with a logged seed. Commit only the next draft. Never cancel an accepted song because background knowledge improved.

Think in musical handoffs. Keep one thread (a vocal texture, rhythmic figure or emotional question), change another. A release can be silence. Avoid compulsory peaks, fixed A/B/C orders and constant novelty. A long study session can stay level. A party set may need a reset. Program manual skips and backups from actual available songs. Protect against repeats but relax soft spacing before silence. Do not infer dislike from a disconnect, a private seek or a single skip. Initially log feedback without changing taste globally.

### What a handoff means

A long set has four decisions on different clocks. [DJ mix measurements](https://mir-aidj.github.io/djmix-analysis/) motivate phrase-aware joins. [Spotify sequencing research](https://research.atspotify.com/publications/exploiting-sequential-music-preferences-via-optimisation-based-sequencing) separates position in a session from local neighbors. [Radio rotation practice](https://musicmaster.com/?p=2167) looks across days. [Practitioner interviews](https://blog.pioneerdj.com/djtips/how-do-you-begin-your-dj-sets/) support deliberate breaks as well as continuity.

1. Phrase. Detect a resolved ending, active vocal tail or pickup. Default to playing the full master cleanly. Only consider mixing if confidence is high, and test the same order with clean joins before adding crossfades. A 32-beat pattern in dance mixes is not a universal rule.
2. Neighbors. If a sung outro fills the space, choose a more spacious opening. If two consecutive songs use the same central question, change the narrator or subject.
3. Session. At the first new recording after a retune, make the connection unmistakable. After that, hold, contrast, reset or return depending on the request. Joining midway does not restart the set for everyone.
4. Rotation. Suppress recently aired hooks and titles even if renamed. Measure both repeated exposure and excessive novelty. Treat listener skips as context-dependent, following [discovery research](https://research.atspotify.com/2018/07/understanding-and-evaluating-user-satisfaction-with-music-discovery).

## Protect the live studio

Use the local snapshot and note immediately for private feelings, imagery and well-resolved requests. For an unknown named reference, launch identity lookup while preparing the brief. Use the existing bounded lookup before committing a guess to an expensive render. If identity remains unclear, say so, use only the reliable parts of the note and try again in the background. Never substitute a more famous artist. Let the present song and compatible reserve cover the lookup. Deep research never blocks playback. One background job per entity, coalesced across tunings, with cancellation, retry backoff, finite queues and rate limits. Persist immutable evidence revisions. Drafts pin tuning ID, evidence revision, candidate choice and attempt. Retuning cancels obsolete station work. Only validated public evidence may survive a retune. Recheck identity at publication. A slow lookup, crash or bad source cannot mutate the song in progress.

Track fresh playable seconds, reserve seconds and p95 time to a fresh master separately. Initially pause optional GPU work unless fresh runway exceeds two p95 production cycles plus a skip margin. No optional production GPU work on cold start or without an audience. Isolated, preemptible offline experiments are separate. Audio render, playback and publishing win. Use CPU measurements where possible. Benchmark actual contention before sharing the GPU. Archive fills are visible and never counted as fresh throughput. If no playable file exists, report that explicitly.

## Judge the recording

First reuse decoded audio for duration, silence, clipping, energy contour, onset and tempo candidates with half/double uncertainty. Add voice activity and lyric coverage, then section changes and audio similarity only after validation. Report uncertain or unavailable measurements. Measure the rendered audio independently of the brief. Keep analyses advisory until a held-out fixture demonstrates reliable detection. Never reject on an aesthetic score alone.

Build matched experiments with the same request, generator settings and seeds where supported. Hold out artists and prompt families. Compare against the current scheduler, a shuffled order and a deliberately homogeneous one. Controls include wrong voice, missing transition, title-only changes, broken timing, near duplicates, cross-language ASR errors and changed loudness. Measure both individual recordings and sequences. Use multiple independent signals, with abstention on disagreement. Spend scarce listening on blind calibration, close decisions and periodic drift checks. A proxy win alone cannot establish delight.

## Conditions for expensive or disruptive changes

These are proposed operating targets, not measured guarantees. Quality leads. The playback budget limits parallelism, not how deeply we can investigate a reference over time.

- Measure 30 continuous-demand completions before relying on a tail estimate. Until then use the slowest observed cycle and prohibit optional production GPU jobs. Track rolling 30-minute windows as well as cumulative output. Program the existing library immediately when fresh output is at or below consumption. A low reserve must never force a bad new draft through review.
- Initial targets under normal demand are p95 below two seconds from a retune to admitting the new brief and below 300 seconds to a playable new master. Report queue delay and first airing separately. Hold the current song to its natural end unless listeners skip. Record the fraction of requests that never reach air.
- On the same demand trace, require zero extra playback gaps with playable music available, zero obsolete publications and at least 1.15× fresh output over three hour-long sessions before enabling any optional concurrent GPU lane. Use an additional skip allowance equal to the larger of one normal song or the observed p95 lost seconds per ten minutes. If this cannot be sustained, keep enrichment on CPU, use cached results and program reserves well.
- Maintain independent switches for new evidence, programming, text repairs and optional analysis. A rollback must preserve the live track, draft identity, local library and journal. Do not rescore already accepted recordings in place.

### In order of commitment

- **Now.** Ship writing memory, contrasting pitches and intent-aware editing together behind one reversible switch. In parallel, record the missing journal events and use existing masters to find the next constraint. No new always-on service.
- **Next.** Use a small selection of real recording profiles to shape vocal density and arrangement. Apply the same programming logic to a mood and an image without a catalog. Compare six-song runs, including the first track, adjacent pairs and whether a new stereotype replaces the old one. Use a cheap alternate order of the same songs to separate programming failures from weak songs.
- **Then follow the failure.** If written choices stay narrow, change selection or audition a different writer. If text changes and performance does not, test a specific rendering control. If strong tracks feel wrong together, improve sequencing and reserve selection. If the best ideas miss airtime, remove the bottleneck before adding optional work. If the signal is ambiguous, keep the switch reversible.
- **Defer** a broad artist database, a new learned ranker, routine second renders and a permanent human review process until a concrete failure justifies them. Optional capacity tests apply to those costs, not to prompt changes.

## Review record

Fable reviewed the original plan once. Its strongest corrections were to distinguish written outputs from intended briefs, protect capacity and bound experiments. The subsequent archive analysis changed the order. Reversible creative work proceeds immediately while measurement runs alongside it. The numerical thresholds are proposals, not externally established standards. Keep future independent consultations for irreversible architecture choices, evidence that overturns the hypothesis, or an expensive default change. No recurring review job.

The separate player release supports private seeking and a visible return to live. Premiere status describes the shared broadcast. Private replays do not affect it. Unknown legacy airings are left unlabeled.

## Programming a return

The first release put each approved direction in rotation. With four
directions and a random draw of zero the old picker played 0, 1, 2, 3
then 0, 1, 2 forever. For N distinct directions the new picker takes
unused choices first, rests the last ceil(N/2) placements when N > 1,
then gives the oldest priority when it has waited 2N−2 intervening
placements. With six choices, that history fits in the station’s 16
recent tracks. This describes the input sequence to the picker.
Rejections, queue displacement and archive replays affect what airs.

The listener can request separate turns or an inseparable blend.
Only a complete match to catalog artist names can narrow the evidence
on one turn. An invalid selection leaves the full evidence available.
The selection is an interpretation. A genre tag cannot tell us how a
recording sounds. Saved tunings without credit selections still work.

For each return the writer sees the previous draft’s broad instrumentation
tags, phrasing and structure. Previous lyrics stay out of this summary.
A singer may repeat a hook on purpose. Only the editor sees which line
numbers echo recent titles and can consider the context before revising.
The writer describes changes within a song in the caption and gives them
space on the lyric sheet. The renderer receives the same two text fields
as before. No new model calls run on the normal path.

## Check the ceiling before changing the studio

For each proposed rule, name a valid musical choice it could suppress.
Show a case that should pass and a broken case it must catch. Check what
survives log rotation, what was actually observed, and what would still
work if the writer, renderer or transcriber changed. Keep subjective
measurements out of admission until they predict the outcome we want.

* In a sample of 42 timed songs, 16 included very short lines. The old
  two-word minimum could never time a one-word hook. A unique adjacent
  pair in both texts can now support a line break when the transcript
  windows touch. Repeats and gaps remain ambiguous. Times are estimates.
* A missing analysis, a failed transcription and an instrumental request
  provide no match count. Partial counts cover only successful windows.
  Older tracks can lack failure details. Matches cannot prove the listener
  saw a line or that the renderer sang the written words.
* Each new published track keeps a best-effort private record in its own
  directory through archival. The plan describes intent. Its predecessor
  is the writer’s context, which may differ from the previous broadcast.
  The request fingerprint covers the actual model, caption, lyrics and
  render duration. Separate hashes identify file bytes and decoded samples.
* The ordered three-second RMS levels preserve where a change happened.
  The offline spread compares the 90th and 10th percentiles of finite
  levels after dropping one opening window and the last three
  windows. It needs ten usable windows. A quiet song
  can have an excellent arrangement with little level change. A glitch
  can create a large one. Neither number warrants rejection.
