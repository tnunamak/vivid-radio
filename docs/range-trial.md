# Can the same writer deliver two different songs on purpose?

## Frozen decision before training

Breadth 01 found a small benefit from adding songs, and little evidence that more originals fit a request. A short, highly repetitive hook and a long, developing story both occur in real work. Does teaching these choices directly give the listener control over how the song unfolds? The training collection contains all four combinations of length and repetition. The contrast between [Grammy nominees](https://www.grammy.com/awards/67th-annual-grammy-awards-2024) motivated the question. The specific bins and targets are engineering choices.

Keep all 4,200 Breadth fresh targets, their ordering, blank and inferred assignments, model, seed, optimizer and checkpoint boundary. Add optional plain-English instructions for total lyric length and rate of returning phrases. Measured text can support these two attributes without relying on display cues, model-invented genres or inferred vocals. Count normalized four-word sequences that previously began at least 16 words earlier, divided by all four-word positions. This includes overlapping sequences, not a count of choruses. Mark compact below 180 words, extended at 270 or above, low return below 15%, high return at 40% and above. Leave about one tenth unlabelled and many labelled on just one dimension to preserve partial requests.

Compare the old and new 4,200 writers under identical instructions and seeds. Twelve fresh subjects each get both return directions and both length directions separately. The primary outcome is the number of pairs that achieve both ends of the requested range on the same subject, out of 24. Incomplete, empty or degenerate lyrics fail. Define degenerate in advance as eight or more consecutive identical normalized lines or a single four-word sequence occupying over a fifth of all positions. Also report raw differences, completion, exact ten-word training matches, cross-axis changes, 12 ordinary instruction probes reused from Breadth and blank validation loss. Include eight additional subjects with unfamiliar paraphrases to distinguish a trained control from understanding natural language.

For a large practical win require at least 12/24 complete contrasts and at least six more than the prior writer, with improvement on both axes. Report paired uncertainty grouped by subject. Investigate any distinctive copying, over two additional failed generations or a loss of two or more ordinary instruction passes. No automatic promotion. Even a win measures control, not taste. The written drafts get no repair or second try. Record two preselected subjects in both return styles with both writers. Compare the recorded words as a separate diagnostic, since an audio model can drop a refrain. Keep raw inputs and outputs private.

## Exploratory follow-up fixed after the 48 main drafts per writer

The guided writer delivered only two complete contrasts. Compact often ran past 180 words and unfolding often included repeated stanzas. On subjects 0, 1, 3, 6, 8 and 9 (both recorded subjects, plus funk, punk, R&B and folk), keep the seeds, models and scoring. Replace only the final directions with explicit stanza instructions in range_concrete.py. Look for a gain of at least three complete pairs out of twelve on each writer, without more unusable drafts. Count length and repetition separately. This reuses development subjects. The metric cannot verify literal stanza counts, coherence or taste. Record the first subject again with the previous writer to hear the effect of instructions alone.

## Main result on December 17

Do not promote the guided writer. It cleared 2/24 complete contrasts versus 6/24 for the previous writer. It gained two pairs and lost six. The estimated change was −16.7 percentage points with a 95% subject bootstrap interval of −37.5 to +4.2 points. One training seed, one generation per direction and twelve subjects give little precision. The original twelve ordinary generations reproduced exactly on the previous adapter.

| First drafts | Previous | Guided |
|---|---:|---:|
| Return pairs clearing both thresholds | 1/12 | 0/12 |
| Return pairs moving the right way | 8/12 | 9/12 |
| Mean change in returning four-word sequences | +4.6 points | +14.3 points |
| Length pairs clearing both thresholds | 5/12 | 2/12 |
| Length pairs moving the right way | 11/12 | 12/12 |
| Mean word increase | 167 | 205 |
| Unfamiliar wording, complete contrasts | 6/8 | 4/8 |
| Ordinary instructions passed | 7/12 | 8/12 |
| Unusable including unfinished | 2/76 | 3/76 |
| Blank loss on 131 unseen artists | 2.14145 | 2.14159 |

The guided compact version often stayed near 200 words. Some unfolding drafts still returned to a whole stanza. The high-level labels changed averages but did not reliably deliver the extremes. One generated draft per writer shared ten-word sequences with training. Both matches involved repeated short phrases about getting home. These checks cannot exclude paraphrases or copying from outside the collection.

The first two subjects yielded eight distinct recordings. The new disco lyric moved from 8% to 34% returns and breakfast from 29% to 46%. Their transcriptions moved from 0% to 22% and 17% to 43%. The earlier writer moved in the opposite direction on both. Recognition recovered 71–97% of written words in order. This cannot isolate recognition errors from performance changes. Selection of subjects preceded sampling. The writer supplied every lyric, including the hook. The renderer received automatic stanza tags and fixed music direction per subject.

## Reproduction and serving

Use the private project environment and pass runtime/writer as the first argument. The saved plan pins the corpus and target order. On a fresh private run use range_trial.py prepare and fit under the same reservation as Breadth. Use range_sample.py prior guided, range_audio.py with the local gateway environment, range_report.py and node scripts/writer/range_player.cjs. range_peek.py --follow publishes optional private snapshots with adjacent MP3s. Keep the outputs local.

The isolated range_route.py probe used the same 77 MiB audition adapter and Q4_K_XL base. On llama.cpp b12973, GET /lora-adapters initially reported scale 1 even with --lora-init-without-apply. Explicitly setting the isolated default to zero and testing base, enabled, base, enabled, disabled gave reproducible distinct choices for both prompts. This is a sequential CPU smoke test. Concurrent batching, cached prompts, GPU speed and the station's IQ4_XS Strata backend remain untested. The local Azizam LiteLLM request sanitizer dropped an untrusted lora property. A separate named OpenAI-compatible worker with a pinned adapter is the simplest candidate. Verify plan access and model routing before exposing anything. Keep the ordinary writer, director and editor unchanged.

## Follow-up result

Both adapters passed the exploratory rule. The previous writer went from 4 to 9 of 12 pairs and the guided writer from 0 to 9. Each passed 6/6 length and 3/6 repetition contrasts. All 48 first attempts were usable with no exact ten-word training matches. Only 2/6 previous and 5/6 guided short drafts met the literal twelve-line count. Some long versions exceeded 500 words. A successful length contrast does not make those lyrics appropriate for three minutes.

In the additional disco takes, the previous writer supplied 406 versus 151 words. Returning four-word sequences rose from 0.7% to 20.3% on the page, and from 0.6% to 12.3% in recognition. The refrain fell short of the requested threshold. The gateway restarted during the second transcription. Both original audio receipts were verified and the missing transcript was recovered without a second render.

Use range_concrete.py runtime/writer --generate once with the sampler idle, omit --generate to score. Use range_singles.py runtime/writer for the two recordings. The comparison MP3s use prepare from scripts/eval/audio.cjs in order 0-prior.flac, 1-prior.flac. Store them under concrete/disco as Unfolding.mp3 and Refrain.mp3, then refresh range_peek.py. The single-file player retains only the eight original takes.

Keep the old checkpoint as reference. Test translating listener intent into concrete musical form on fresh subjects with a fixed recording duration. Preserve supplied words and avoid prescribing the same form for every request. Judge the length fit, the ending and whether the refrain survived. Changing the instructions increased control here. The selected subjects, reused seeds and absence of a reliable preference verdict limit what can be claimed about songwriting.

## Private dashboard

From the project root, run `runtime/writer/env/bin/python -B scripts/writer/range_dashboard.py runtime/writer` after the main and follow-up comparisons finish. Open `runtime/writer/range-01/Dashboard.html`. Keep it beside the private players. Running range_peek.py afterwards adds a return link. The dashboard uses aggregate measurements only. Training loss averages 100 consecutive per-song losses per point, restarting the step counter after the first 1,400 songs. Validation uses three measured checkpoints. Perplexity exponentiates mean validation loss. Time covers both training loops only.
