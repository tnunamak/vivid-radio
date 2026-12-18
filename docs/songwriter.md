# Songwriter working record

[Start with the listener goal and architecture](vision.md).

**18 December 2026.** Start here for decisions. [Studio](studio.md) owns the listener experience. [Writer pilot](writer-pilot.md) holds experiment details, including historical plans that later evidence superseded. [Experiment procedure](../.agents/skills/songwriting-experiment/SKILL.md) covers how to run a comparison safely.

[Principal songwriter architecture and next comparison](principal-songwriter.md) records the December 17 independent review and literal form audit.

## The goal

Write original lyrics people want to hear again. Handle a one-word feeling, a reference, playful nonsense, an exact instruction and a detailed story. Honor what the listener supplies and invent the rest. Preserve the range of human approaches, including direct language, deliberate repetition and silence. Personal likes are examples of taste. They have no special authority over a general songwriter.

The near-term question concerns words. Keep the recording model fixed. A better page still has to survive the editor and the sung performance before the station changes. Keep evaluation affordable without routine owner grading.

## What ends a round of work

Tim sets the experience and can listen whenever he likes. The driver owns method, cost, sequencing and follow-through. A question about loss, a classifier or another model is a question. Change the active goal only when Tim changes it or evidence invalidates the approach. Answer briefly and continue. Ask only for a real decision that cannot be made within the existing authority.

For a creative change, deliver a private browser-playable song, identify who contributed the hook and the rest of the words, and check what survived the recording. Keep an unedited reference when an editor makes a substantial change. An audition can be handpicked if labeled. A claim about the engine needs repeatable results on fresh requests. Do not turn a personal edit into credit for an adapter. No mandatory ballots or automatic station changes.

After listening evidence, choose the earliest failure that mattered to the song. Repair it and play the result. When a run outlasts a turn, leave an actual continuation with a specific decision. A plan alone is not running work.

## Where to invest

[Latitude 01](latitude.md) did not improve instruction following. Keep the general writer as the reference. Before any further training on this corpus, compare another already capable parent on forward requests. For now, prioritize [station-level interpretation](drive-home.md). An excellent answer to the wrong song brief still gives the wrong station.

[Principal](principal-songwriter.md) isolated a form gain. Studio assembly met all 24 explicit returns, up from seven. The plan alone yielded no aggregate gain before assembly. Keep literal promises separately from optional advice, which can derail both writers.

[Breadth 01](breadth-trial.md) settled the next training choice for this pool. Use new examples before repeating old ones. Most predictive gain came from the first 1,400 songs. Scaling to 4,200 helped a little, with no reliable improvement yet demonstrated on new writing. Preserve both checkpoints. The larger writer still ignored a direct prohibition in the sung hook. Check whether memorable returns survive a second draw and keep explicit requirements in the regression set. Keep real first drafts and don't let a manual rewrite stand in for engine progress.

Keep two questions separate. Can the writer learn a particular human behavior? Do people prefer the result? The first can be tested without a taste judge. The second needs credible independent preference evidence. [Original songs 01](writer-pilot.md#original-songs-01) is a reserved preference study. Reader qualification is a prerequisite for a preference verdict only.

## What the numbers count

| Layer | Evidence | Implication |
|---|---|---|
| Source | [March LRCLIB snapshot](https://huggingface.co/datasets/ernestchu/lrclib-20250319) lists 12.8 million rows. Two pinned parts of 75 contain 340,030 rows locally, 206,432 with synchronized lyrics. | Rows can include editions, duplicates, instrumentals and many languages. Larger downloads are possible. |
| Catalog | [Persistfolio](https://www.persistfolio.com/datasets/music-research-dataset) large core has 1,000,000 local recording rows. | A title, artist and duration match with exclusions narrows the pool. It cannot prove the words or the take are correct. |
| Prepared | 5,000 training candidates and 312 each in validation and test. 2,330 artists across these partitions. The training pool has 2.01 million total tokens. | Deliberate quotas stopped collection. Keep artist splits, the test set and frozen records intact. |
| Initial pilot | 1,495 screened songs, including 93 distinct favorites, one pass. | Proof that local adaptation works. Screening order, length and personal selection affected the sample. |
| Scaling 01 | Two training seeds. 700 songs, another pass or another 700 songs, sparse prompts and extra passes. 528 generated drafts including base. | Distinct examples helped predict held-out lyrics. No verdict on better originals. |
| Latitude 01 | Mixed assistance on 1,400 songs, two paired initializations, 192 new drafts. | No advance. |
| Principal | 384 fresh drafts plus 24 conflicting-hint probes. | Keep exact assembly. No preference verdict. |
| Range 01 | Same 4,200 targets with and without form labels. 152 drafts plus 48 exploratory drafts and ten recordings. | Labels missed the goal. Explicit directions gave 9/12 contrasts with either writer. No preference result. |
| Breadth 01 | Forked after 1,400. Two more passes versus 2,800 new examples. 144 drafts, 12 matched recordings, two selected singles. | Fresh beat repeat and first in validation. No consistent preference verdict. |
| Reach 01 | 512 artists sampled from the existing pool. Three fresh adapters with one song per artist and identical order. | A limited comparison of one audience signal, not an attempt to learn all dimensions of excellence. |

## Decisions we should not keep rediscovering

| Question | What happened | What would change the decision |
|---|---|---|
| Did we use human preference? | Listens prioritized screening. Favorites affected inclusion. We trained on human lyric demonstrations. No direct preferences between alternative lyrics were trained. | Use direct preference training only with comparable, credible preferences and a demonstrable shortcoming of supervised training. |
| Does popularity mean craft? | Among 1,235 comparable artists the more-heard recording scored higher on our model rubric 450 times, tied 488 and lost 297. The rubric changed its decision on 21 of 120 repeated cases. More-heard songs also tended to have more listeners in another week. | Examine generation under controlled selection. Week 47 is a short cross-check. Multi-year longevity, awards and independent songwriting credits remain open. |
| Can we trust the lyric source? | In [the source audit](writer-pilot.md#december-17--artist-text-and-controlled-refrain-study) only 16 of 123 tracks had comparable published text. Nine had missing breaks. The opening of fairy godmother had 14 published lines against six cues and wording differences. Public Jam-ALT and JamendoLyrics also diverge. | Keep words, editorial breaks and performance timing separate. Validate any replacement on matched versions. Preserve raw text. Never infer a writing prescription from cue width. |
| Should prompts contain more metadata? | Repeating verbatim fields helped 2 precise requests and hurt 4. [Context 01](writer-pilot.md#context-01--december-17-decision-before-scoring) isolated actual training. Rich briefs improved matching loss on 36/48 songs, but wrong context hurt more. Blank or short inputs slightly favored sparse training. | Preserve listener words. Compare partial assistance, omitted optional fields and specialist routing if performance divides by specificity. No evidence for mandatory JSON, XML or invented tempo. |
| Who should invent the hook? | In isolation 48/48 drafts repeated supplied words versus 0/48 without. In a three-pitch studio study 29/70 usable attempts kept an offered line. Only three complete request triples allowed unambiguous attribution. | Supply a requested line faithfully. Test premise-only versus finished hooks before making automatic suggestions binding. Measure paraphrases separately. |
| Should we train longer? | On two seeds new songs beat another pass on held-out prediction. In an exploratory 80-word comparison, the repeated arm better matched mean recurrence. Distribution differences were uncertain. | Use fresh original requests and multiple training seeds before increasing passes. Preserve both endpoints as controls. |
| Can a machine choose our best lyrics? | Workshop comparisons and calibration failed joint reader checks. The length screen favored longer writing. Repeating text did not reliably explain the effect. | Retain all votes. Require reversal, damage and independent human agreement checks before claiming taste. Neither a detector nor an average style score can certify greatness. |
| Can we use a different model? | Qwen4 35B A3B was feasible locally. A private Topline Writer comparison completed but failed joint reader controls. A different pretrained base before chat tuning, a smaller model, another instruction model and a model trained from scratch are distinct choices. | If the same weaknesses persist under matched prompting and adaptation, compare another pretrained base with the same data and original requests. Record tokenizer, target budget, serving speed and adherence. Scratch training has no demonstrated advantage here. |
| What about other methods? | [Semsong](https://github.com/junovhs/semsong) prompted investigation of form. ReMi is a specialist reference. [SongSage](https://arxiv.org/abs/2601.01153) studied lyric tasks at a different scale. No direct local win follows. | Test simple few-shot prompting, decoding settings or draft selection against the same baseline when the observed defect warrants it. Require a trustworthy selector before generating extra candidates. |

## Next-run checklist

1. Name the observable failure, the cheapest comparison and an outcome that would reverse the investment. Reuse previous receipts when possible. Keep research on external methods in Divan under audio-generation.
2. Before downloading material, count eligible recordings after matching, filtering and artist separation. For a new edition, use the pinned inputs in [sources.sh](../scripts/writer/sources.sh), [curate.py](../scripts/writer/curate.py) and [candidates.py](../scripts/writer/candidates.py) in a fresh private directory. The source script fetches all parts and requires a playlist export. Reuse the two existing parts for a small general pilot. Keep original hashes and target masks. Do not assume private pilot material is cleared for distribution.
3. Use the [Reach 01 reproduction instructions](reach-trial.md#reproduction). Change one factor, start from identical weights, retain outputs and count exclusions. Record failures, copying flags, variation, time and seed sensitivity. Use private data locally only.
4. Advance only the specific result that survived its checks. Replicate with unused requests. A shift toward a human distribution warrants investigation. Promotion needs actual preference and recording evidence. No compulsory personal ballot.
5. Update this page's current decision and the studio entry at each milestone. Append the exact evidence to the experiment record. Distinguish completed, rejected, unresolved and proposed work. Do not let a superseded plan become a fresh requirement.
