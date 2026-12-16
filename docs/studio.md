# What a better station sounds like

Someone doing other work should recognize their request with the screen off. By the third song they should have heard another convincing way to fulfill it. A single song can have a life of its own. The station should stay ahead of playback on the available local hardware.

## Active decisions

Read this list after a handoff. At each milestone update the evidence, decision and next check in place. Preserve listener examples under Listening notes. Move a resolved failure into a regression check where possible.

1. **Now — writing.** [Private writer pilot](writer-pilot.md). Run one time-bounded pass over screened lyrics, prioritizing verified playlist matches. The December 16 run passed checkpoint 256 on GPU 1 with a frozen batch of 1,495 songs. Compare actual exposure with the planned list, verify recording recovery and judge original songs on the same base. A successful training job earns a comparison only.
2. **Next — what reaches the ear.** Keep a strong prompt baseline. Trace the listener’s distinctive request through research, direction, writing, editing and the recording. Check voice, melody, harmony, rhythm, lyrical character and arrangement separately. Preserve alternatives across songs and contrasts within one song. Follow the return experiment below before attributing a failure to the writer.
3. **Live lyrics — recover missing lines and measure time spent waiting.** Timing starts after mastering. The transcriber processes adjacent six-second mono WAV clips, two at a time. Qwen3-ASR goes first with stt-quality as fallback. Check for words lost at cuts. Measured matches drive lyric display and replay. Missing matches cannot establish that a line was omitted. On December 16, 236 of 535 lines had timing anchors in a 12-track snapshot. The player now shows neighboring text and short gaps in subdued type. Never count these as matched. Compare recognition and alignment on the same recordings, including repeated choruses and Persian. Measure queue delay before moving timing off the production path. Prove retunes, retries and late metadata updates cannot lose or mislabel a master. Keep the studio map honest about actual concurrent work.
4. **Continuous production.** On December 16 the first two masters after restart delivered 437 seconds in 507 active seconds. Writing took 123 and 136 seconds. Both recordings started without a text draft for the next slot. Allow one draft alongside the last recording that fills the audio queue. Keep renders serial until hardware tests support a higher limit. Count speculative work even after the queue fills. Verify sustained output over completed songs, missed deadlines and discarded drafts on retune. An instantaneous ratio includes unfinished work and cannot establish peak capacity.

## Hosted writing during training

The station reads a mode 0600 writer-shift.json from the private data directory. The fields are key (dedicated inference only), start and end (Unix milliseconds), with a 24-hour maximum. Use a capped, expiring key. No management credentials belong on the station. During this window listener notes, references, drafts and editor context go to OpenRouter with data collection denied. Media, transcription and the private training corpus stay local. Remove the file to route new drafts locally. Each recording retains its own writer and fingerprint. A paid request failure can leave the queue using archive backups.

Two isolated three-call trials using the actual director cost $0.000293 and $0.000331 on December 16. They prove the handoff, not musical parity. Compare accepted songs, revisions, cost and finished performances before extending the shift.

## Choose the next change

1. Start with a listener's recording. Save its share link, studio version if known, the relevant moment and the intended effect. Read the request, selected direction, writing brief, submitted caption and lyrics. Compare source and master when possible. Name the first point where something important disappears. Keep unknowns visible.
2. Pick one musical question with a plausible audible payoff. Give priority to evidence from real records and actual failures. Ship small reversible improvements alongside the investigation. Preserve one interesting counterexample the change must leave alone. A sparse chant, flat groove or unruly performance may be exactly right.
3. Explain why it should work. Score confidence in delivery separately from the predicted listening result. Name what would change the decision. Numbers are estimates unless backed by a sample and denominator. Use a second expert sparingly when the result could redirect the work. Delegate bounded changes with a specific test and keep the final listening judgment independent of the maker.
4. Verify the cheapest decisive claim first. Inspect real writer output before spending a render. Hold one variable fixed where possible. Preserve failures and compare matched takes. A successful handoff proves only what was sent. A meter can test a level change. Neither proves artistic success. Reserve scarce listening time for a difference software cannot settle.
5. Release when the known benefit outweighs the risk. Keep research off the playback path, preserve queue and archive continuity, and check fresh production against real time. If an expensive trial fails, keep the musical ambition and change the means. Stop adding machinery when it no longer changes the next decision. Record the lesson here and encode the durable part in a test.

## Live lyric decision, December 16

Seven English masters had 130 of 315 lines marked. Replaying the same recordings with Qwen3-ASR and requiring a nearby contiguous phrase gave 238 matches at six seconds per clip and 234 at four seconds. Pick six to cut requests by about a third. Four seconds agreed more often with existing times. At six seconds, 110 of 118 common starts were within two seconds of the previous estimate. Neither clock is ground truth. Repair keeps every existing match, so it recovered 98 extra lines in the replay.

Pairing these clips with other songs' words yielded 11 matches across 6,097 unrelated lines, down from 183 before phrase confirmation. That control detects chance overlaps. It cannot detect a chorus matched to the wrong return. Three Persian songs reached 10 of 77 lines with a language hint, 2 with detection and zero originally. Never force Persian on mixed Latin and Persian lyrics.

On the deployed repairs, 42 of the remaining 86 English gaps came from Don't Text Me At Two alone. Shifting the six-second cuts by three seconds matched 30 lines instead of 27, but only one new line fit safely between existing anchors in 10.7 seconds of work. Do not double every song's transcription cost for that result. The [Echora Kara model card](https://huggingface.co/hcxlabs/echora-kara-300m) measures timing when supplied lyrics are present. In our offline test it placed all 69 lines on a different song and all four invented lines in the edited lyric sheet. Confidence scores overlapped genuine lines. Keep forced placement out of the player. Extra context helped recognize some phrases, but 18-second windows added only three safe lines across four masters with the existing matcher.

**Persian recovery.** Reuse the six-second transcripts. On Persian-tagged single-script songs with at least one existing phrase anchor, compare unique lines of nine or more letters inside individual clips. Ignore spacing, fold common spelling variants and allow up to one edit per four letters. Reject competing placements and preserve every original anchor. The thresholds are conservative pilot choices. Four masters gained seven lines (13 to 20 of 111 in fresh replay, six gains on فقط نترس). A preliminary version added a phrase to an unrelated song. Requiring independent song confirmation removed that error. The final pass added zero to 3,781 unrelated line comparisons against the other 27 songs per master. Those controls test accidental matches, not timestamp accuracy. The sample is small and uneven. Next compare a separated vocal against the same mixes, especially short repeated hooks that this pass deliberately skips.

Replay privately with `node scripts/eval/lyric-timing.cjs STATE DIRECTORY SUFFIX`. Each `ID-SUFFIX.json` holds the ordered clips with start, end and text. Keep transcripts and state out of git. Next compare first and last chorus starts against heard audio, measure time to queue under simultaneous generation and try vocal separation on Persian before widening the repair. Use the original timing stats for production cost and the latest repair stats for later work.

## Current focus — performances that fit the request

[Emotional Overtime](https://radio.vivid.fish/s/8cb7c936ccb50bb7) was a solo turn inside a request for three artists. The station reading mentioned breathiness, the selected direction kept comic timing, and the recording prompt specified placement but little tone. Giving the whole blend to each writer would mix the artists back together. Give each alternative its own casting, including texture, register or articulation and a way it changes a phrase. Separate evidence about an artist from an original performance choice. For a mood, use the same process without inventing a reference. Respect a listener who wants just the rhythm, no singing, or a different vocal character.

Next test whether a written gesture survives recording. Compare a plain brief with a specific performance over the same words, then test words shaped to support it. Include a sparse and a dense case. Keep song structure, arrangement, production space and language in view. An exact voice match is not demonstrated by a text prompt.

## Listening notes and follow-up

* [Okay Was Never Okay](https://radio.vivid.fish/s/73276ead387fd1ec) has a reported stutter. A clean decode cannot rule out an artifact embedded in the performance. Inspect repeated reports at the same second across playback devices before treating one as a generation pattern. Reports are private, approximate and never votes.
* On December 16 the five tracks sampled for the three-artist request had 83 matched lines of 143 with no failed transcription windows out of 253. Emotional Overtime had 20 of 32. Compare sung words, transcript and alignment separately before loosening confidence gates. Count what actually appears on screen separately.
* Preserve the [mastering comparison](renderer-steering.md). For more finishing work, first check clipping after encoding, abrupt endings, harshness and long silences. Compare level-matched versions. Avoid global processing that erases intentional dynamics.
* Keep room reactions expressive. Allow arbitrary emoji and reclaim vertical space for the world in a dedicated player pass.

## Compare studio revisions

Each new recording carries a studioVersion. The same identifier appears on its private evidence, attempt history and shared replay. The current producer is at /api/state?preview=1 under studio.studioVersion. Use /api/library?studioVersion=VALUE with the existing search, sort and pagination, or use legacy for unknown revisions. The default library excludes the live and queued tracks. Use node scripts/eval/recording.cjs on track directories to compare verified records.

The identifier fingerprints production source, taste inputs and configured writer and music model names. Station glue changes can split otherwise similar versions. The same alias can change behind the gateway, so also compare reported renderer, workflow version, tuning and song direction. Never infer an old version from the day a track was replayed. See [programming](studio-programming.md) for the deeper decisions and [listening studies](../scripts/eval/README.md) for expensive comparisons.

## When a musical direction comes around again

[Emotional Overtime](https://radio.vivid.fish/s/8cb7c936ccb50bb7) and Business Name (57c30d0843c88f01) were written against the same direction. Both prompts called for a walking bass under a half-spoken lead and horn stabs answering the jokes. Their endings differed. The repeated device came from the direction itself.

Keep the musical relationship that matters to the listener. Give the interpreter a separate place for one possible arrangement. Show that example only on the first visit in the available tuning history. On a return, give the pitch writer the previous recording prompt so it can solve the same problem differently. If usable pitches arrive, withhold that old prose from the songwriter. Instrumental and fallback drafts need the comparison directly. The private record distinguishes the immediately preceding attempt from the preceding attempt in this direction.

In the first private trial even the revised writer repeated the pair when given the old direction. Delaying the horns by a chorus is a small variation. A better test is whether the song can keep comic timing through a different musical relationship, perhaps an awkwardly long pause before the band resolves a chord. Keep a listener's explicit request for the original instruments binding. Compare several returns and include a quiet instrumental whose job is to stay steady. A caption describes the request sent to the renderer, not proof of what came back.

The three-artist rehearsal also exposed an evidence problem. A matching spelling let an unsupported arrangement from before catalog lookup survive a failed second reading. The catalog had 18 records while one proposed turn still said the artist was unresolved. On that failure path keep the listener's words and catalog genres. A lookup can verify an artist credit without verifying the sound. Never count a crossover alone as evidence that a requested solo turn worked.

A second writer trial offered alternatives but still selected the familiar combination. The pitch call can now restate the musical idea for a return. The songwriter keeps the literal request, selected catalog credits and vocal direction. The station retains the original direction for scheduling and saves the restatement privately as returnFocus. Missing or malformed restatements leave the existing direction intact.

In a private writing trial with the original direction, Frame It kept the walking bass but left it exposed through the singer's silence. The cue anticipated the punchline instead of answering it. This was a partial change in the prompt. It was one draft without a music render or final editorial review. The writer can still lose specificity or repeat itself. Check the resulting caption against the original direction, especially in alternating and multilingual requests.

## Follow a song

[Inside the studio](https://radio.vivid.fish/studio/) reads the public preview without joining the audience. The map describes the current architecture. A song trace shows only public fields retained for that song. Matching a version requires the entire production fingerprint. Never order fingerprints by their spelling.

When a step changes, edit its entry in [the map](../public/studio/pipeline.mjs) and add a short change note with the implementation commit. Only map live statuses reported by the server. The map contract runs in npm test.

## Decide where the song lost its idea

Start with a return. In the studio, open Time lyrics and compare the first and last matched occurrence of a line. Playback uses the private replay route. A match is approximate. Missing matches can reflect recognition or alignment failures. Treat the clip as a full mix, even when a single singer dominates it.

On Three AM Ceiling (19ff75c348ff0a57, jam-d552da9a67fe7d04), the same line matched at 69.33, 124.8 and 188 seconds. The caption asked for a final refrain with kick and no sub. A rough check on the mono mix found 25–80 Hz energy still prominent in all three eight-second windows starting two seconds before the matches. A kick can occupy this band too. A pitch-class comparison of the first and second windows was weaker than 75 of 96 off-target windows from the same song. Do not use full-mix similarity as a vocal melody score. The next test needs a vocal estimate with note boundaries, a separate check for overlapping voices and a control with unchanged backing and changed melody.

Keep these decisions separate.

* If the hook or dramatic turn fails on the page, compare the strong prompt with an optional writer adapter using [matched jobs](../scripts/eval/README.md#isolate-a-songwriting-adapter). Keep research, direction, editing and audio generation fixed. Start with a base writer versus an adapter on the same checkpoint. A successful adapter can later compete against the whole studio.
* If a known tune constrains the words, measure syllable stress against notes and rests. Use a REFFLY-style revision only where those notes exist. A symbolic co-writer such as SongComposer needs a route to convey its melody into the recording.
* If the page works and the take loses it, investigate performance and rendering. Test a ROSVOT-style transcription against isolated singing and a full mix before trusting extracted notes. Avoid training the writer to compensate for a problem downstream.

An overnight pilot is conditional. Verify eligible data, base weights, serving compatibility, station headroom and the held-out comparison first. Separate popularity from craft with matched samples. A short training throughput check answers feasibility only. Promote a writer on original songs that improve under blind comparison and survive recording. A recognizably better draft alone does not settle the product decision.
