# Can the studio change a weak line and keep the song?

The useful property is that a listener could keep humming the tune after the writer fixes a line. Every take below is a full rerender. The first test checked what survives, with no claim about which lyrics people prefer.

## What the engine can do now

The installed gateway exposes the musical plan and ABC notation separately. The engine can accept a lyric first, expose the melody and chords it proposes, then take revised words with that score. A score can also come from elsewhere. The studio can keep its old single request. This is an experimental option, with no change to public programming.

The first 45-second request asked for 116 BPM. The plan named 120 BPM and G major. The score said 118 and D minor. A submitted plan yielded new notation in 4.3 seconds. Replaying the first score with an edited plan and independent seeds produced a 44.32-second take. Changing one occurrence of “drummer” to “singer” yielded “singer” in the first transcribed hook. An unchanged replay had identical decoded mono samples at 16 kHz. A cache could account for that. It does not establish reproducibility after cache eviction. The three tempo values describe instructions, not measured performance.

## Six consecutive edits

**Expect it to work because** the engine conditions music tokens on notation before diffusion. Reusing that information should stabilize a rerender relative to regenerating notation from the new words. The most likely failure is that the music generator ignores the score or stretches the vocal beyond it. Keep an independently recomposed version of every revision.

- The six earlier principal-writer takes provided the first eight sung lines each. This is development material, including earlier listener requests for structures that cannot be judged from excerpts. The local IQ4_XS base writer selected and replaced one line with neighbors and recording directions in view. It had no reference lyric and received no proposed line. No selection among retries. The model saw text only. This tests a revision followed by score reuse. Actual revision informed by notes remains a separate step.
- Per excerpt, compose once, record the original, record the edited lyric under the original score and record the same edited lyric with fresh notation. Keep the plan, caption, 55-second maximum and seed fixed within the three takes. Compare the full mix in nonoverlapping 100 ms windows at the original times, mono 16 kHz, Hann window, cosine similarity of magnitude spectra from 50 through 4000 Hz over the common duration. Shift by 23 frames for a rough timing control. Use Qwen3-ASR without a supplied transcript for a second observation. Count exact normalized target-line matches anywhere in the recording.
- All six score reuses gave higher mix similarity. Mean similarity was 0.610 versus 0.458 with fresh notation. With a 2.3-second circular shift it was 0.362 versus 0.352. The smallest gain was 0.023 on summer rain. These are unitless similarities. Beat, bass, shared texture, timing and matching silence patterns can all influence them. The test cannot certify identical melody, a particular voice or preservation of samples outside an edit.
- Exact transcription found four original lines, four changed lines with reuse and three with new notation. In family chat, the reused version returned one of four distinctive new words and the recomposed version returned four. This may be a recognition error. The editor also left “a skull emoji boom” in place. Delivery and editorial judgment can fail independently.
- “I was born on this shore but I wasn't born to stay” replaces “I was born on this shore but the water pulled me wrong.” I prefer the clearer turn. The photograph line in the engagement duet shifts the premise toward an unhappy relationship. Removing an awkward rhyme can still damage the story.

## Repeat the work

Use a local gateway environment with AZIZAM_BASE_URL ending in /v1 and AZIZAM_API_KEY set. Keep working files and receipts private under runtime/writer. The composer returns both the unmodified preview and a record request. Edit the latter. Remove abc to recompose with the supplied plan. Use different output paths for each attempt.

```sh
runtime/writer/env/bin/python -B scripts/writer/score_session.py compose request.json session
runtime/writer/env/bin/python -B scripts/writer/score_session.py record session/record.json take.flac
```

The private six-song comparison uses score_rewrite.py, score_compare.py, and score_listen.cjs in order, each with runtime/writer as its argument. The first needs the local base server, gateway and saved principal-audio-01 records. The second uses local audio and transcript receipts. The last prepares matched loudness and embeds 18 private MP3s in score-rewrite-01/Listen.html. No requests go to external models. No rating is requested or stored.

Keep the best-supported capability, score reuse for an intentional revision. Before using it on air, protect explicit instructions and story facts, compare time spent per playable song and test independent requests. Never spend an additional full render per song by default. Compose before first render when the score will inform the revision.
