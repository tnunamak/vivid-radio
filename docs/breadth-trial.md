# Does a songwriter learn more from different songs or repeated practice?

## Decision before training, 17 December

Keep the Reach selection result closed. This comparison tests a different bet on the broad pool. Scaling 01 found lower validation loss with 700 extra songs than with a repeat. Test whether the effect persists over two more passes and whether it survives in original songs.

Draw 4,200 distinct targets at random from the 4,988 eligible Reach inputs. Match triples approximately on length and audience, randomly assign one member of each to the first 1,400 steps. One third of triples have an empty prompt, the rest have an inferred assignment with no structural counts. This mixture is a design choice held constant, not a test of the ideal mixture. Fork both adapter and optimizer. Compare replaying the first set twice against adding both untouched sets in matched order. Use one training seed, one GPU, and never route an experimental writer into the public app.

Primary learning check is average blank-prompt loss on one song from each of 131 validation artists excluded from training. Compare fresh against repeat and first separately by paired artist bootstrap (10,000 resamples, 95% intervals). Require both upper limits below zero to conclude breadth helped prediction in this run. Report metadata-conditioned losses separately. The historical comparator's swap fields here refer to the song's own metadata, never a wrong prompt. This is development data, previously used in part. Do not open the final test set.

For actual writing, freeze 36 new requests before sampling, 12 each of sparse, situational and literal constraints. Use a strong common instruction with one first draft per request for each of base, first, repeat, fresh. Include every failure. Report exact instruction passes, ten-word overlaps with the full training union, unfinished output, and repeating phrases and vocabulary against human references. No classifier or model votes. Investigate any increase in copying or failures, or a loss of two or more literal passes versus first. No automatic expansion or promotion regardless of loss. Record predetermined requests with identical direction, duration and seed across methods. Keep all words intact apart from section markup. Listen privately without a homework assignment for the owner. A playback example cannot establish a population preference.

## Private reproduction

Use the pilot interpreter with `-B` and `runtime/writer` as the first argument. Start `breadth.py` with the additional argument `prepare` only once on a fresh study folder. After verifying the hosted writing handoff, the training service runs `breadth.py` with `fit` on reserved GPU 1 and a Unix-seconds WRITER_DEADLINE. It has an independent restoration action. The stored first optimizer state and tensor checkpoint define the fork. Retain original records on any failure.

Run `breadth_sample.py` with each of `base first repeat fresh` in order, after its receipt exists. The disabled base adapter is available from Reach. CPU sampling may run alongside training when memory allows. The 36 prompts and three music directions are frozen in that script. The three recordings per writer take indices 0, 12 and 24, one from each group. No replacement for an incomplete lyric. `breadth_audio.py` sends only those original generations to the local gateway for recording and transcription. Its optional `--watch` waits for complete rows. Wrap the service with a deadline. `breadth_report.py` checks the training order, validation and draft evidence. The listening page is built locally with `node scripts/writer/breadth_player.cjs runtime/writer` after all recording receipts exist. The labels are concealed on first play but the page contains the key. No votes are collected.

## Learning result

The prediction check passed both comparisons. One training run used 1,951 distinct artist keys across 4,200 recordings. The first set had 1,052 artist keys. The two branches each received 4,200 total updates. Their supervised token budgets were 1,395,888 (repeat) and 1,395,451 (fresh). The prediction change is small beyond the first pass.

| Writer | Blank loss | exp(mean loss) | Metadata loss |
|---|---:|---:|---:|
| Original | 2.41910 | 11.236 | 2.46942 |
| 1,400 once | 2.14772 | 8.565 | 2.14794 |
| 1,400 three times | 2.16950 | 8.754 | 2.17198 |
| 4,200 once | 2.14145 | 8.512 | 2.14222 |

The mean blank loss difference for fresh minus repeat was −0.02805 (95% paired interval −0.03274 to −0.02317, lower on 114/131 artists). Fresh minus first was −0.00627 (−0.00878 to −0.00361, lower on 84/131). Fresh beat base on 131/131. Perplexity here exponentiates the mean of per-song token losses, giving each artist equal weight. Different validation inputs make the absolute numbers incomparable to Context 01. The intervals describe uncertainty over these artists, excluding training seed, data selection, pretrained exposure and deployment quantization. The trained adapter was converted to llama.cpp for writing.

Average training loss on the repeated material fell from 1.943 to 1.895 to 1.826 while validation loss rose after the first pass. The fresh branch's later passes on different songs had training losses of 1.914 and 1.884. Selecting on training loss alone would have favored the wrong branch for generalization. The tested expansion cut perplexity only about 0.63% relative to the first pass. An automatic jump to 25,000 songs would be premature.

## Recording checks

All 12 first takes rendered and decoded, 174.79 to 179.90 seconds. Within each request, the maximum spread in integrated loudness was 0.1 LU. Transcription recovered 67.1% to 97.9% of written words in order. The lowest was the fresh synth-pop draft. This measurement combines vocal delivery and recognizer errors. It cannot establish intelligibility. The takes vary in melody and performance despite using the same seed per request. The private player lives at `runtime/writer/breadth-01/Listen.html`. All four writers received the same strong system instruction, unlike live production where a director and editor also contribute.

Two extra, deliberately selected examples outside the comparison use the fresh apartment lyric (index 18) and the first-pass bedtime lyric (index 14). These have individual arrangement directions. Neither supplied finished hooks nor edits from a second writer. They test whether a promising idea can make it through the singer. Keep them out of any matched tally.

## Original drafts and decision

| Writer | Finished | All literal requirements | Median words among finishes | Vocabulary gap | Phrase return gap |
|---|---:|---:|---:|---:|---:|
| Original | 36/36 | 7/12 | 239.5 | 3.02 | 2.40 |
| 1,400 once | 36/36 | 8/12 | 239 | 4.52 | 3.74 |
| 1,400 three times | 35/36 | 8/12 | 245 | 3.12 | 0.95 |
| 4,200 once | 36/36 | 7/12 | 247 | 2.27 | 1.10 |

At 80 words, 35 complete matched sets and 128 human references entered the same distribution comparison as Reach. The 4,200 writer came closer to the human distributions than the original and first-pass writers on both measures, including at 64 and 100 words. Exploratory 95% bootstrap intervals at 80 words included zero for every difference. Fresh minus first was −5.82 to +1.28 on vocabulary and −6.35 to +1.30 on returns. These diagnostics cannot tell whether a repeated line deserves to come back.

The only ten-token training match was the crowd chant. The matching sequences were ten repetitions of “oh” or nine followed by “we”, with matches across 15 training songs. No distinctive phrase emerged. This checks exact word runs inside the pool only. After seeing a loop, we counted consecutive identical normalized lines (five or more) including truncated drafts. Counts were 0, 1, 2 and 1 respectively. The repeat writer spent 170 consecutive lines on one phrase in the airplane request and reached the token limit. In contrast, the first writer repeated a crowd chant eight times. The count alone would miss the intent.

The fresh writer's synth-pop draft actually used the forbidden word in the refrain, also present in the transcript. The bedtime single from the first checkpoint remembered a specific detail at the end but treated the child as pretending to read. The apartment single from the larger checkpoint turned the final question back on the room. The recognizer recovered parts of both endings. Playback and subjective preference remain separate from word matching.

**Decision.** Keep first and fresh for private work. Drop extra passes on this pool as a default. No public switch. The one missed word ban is a real product defect, but these results do not establish that fixing bans is the highest-value songwriting investment. Keep it in the regression set. Before another order of magnitude of training, test whether the two finalists can repeatedly produce an original refrain that fits the request and pays off at the end. Use the same sparse and detailed requests across writers, a second draw per request, and a representative selection of complete recordings. Preserve failures. Only claim preference with independent evidence. The reason to test consistency is the contrast between a handful of selected successes and uncertain average effects.
