# Does choosing the more heard song change what a songwriter writes?

## Decision before generating drafts

A small training pilot can tell us whether this particular selection signal is worth scaling. It cannot certify that popular lyrics are better or that an adapter is ready for listeners.

* Draw 512 artists with unequal observed October listener counts in the matched training pool. Use one randomly chosen eligible recording per artist for the baseline adapter. Use one with the most listeners in that same pool for the reach adapter. Keep ties random and allow both choices to coincide. Use empty user prompts for both. The context adapter gets those exact higher-reach targets with short, locally inferred creative assignments, without structural counts or tempo. No artificial weight on personal likes. All arms use the same base, initial adapters, optimizer settings, artist order and one pass. A five percent target-token tolerance allows different song lengths.
* Use the same 24 fresh forward requests on each adapter and the base. Eight are sparse, eight give situations, eight add countable instructions. Keep the first draft and all failures. Use the same system and decoding seed for each quartet. No lyric, title or artist supplied by the training pool. Keep the held-out test set closed.
* Compare the distribution of distinct word counts and returning three-word phrases in the first 80 words against one validation song from each of 48 other artists. Count each occurrence at least 16 positions after its first occurrence. This permits more than one return and overlapping phrases. Use the average absolute gap between corresponding quantiles (Wasserstein distance). Smaller means closer. Include only complete quartets long enough, show exclusions, repeat at 64 and 100 words. Resample requests and artists independently 2,000 times, keeping the four drafts together. The validation sample already informed metric choice. Human subjects and genres are unmatched.
* Main comparison is reach versus random. Advance reach to replication only if it closes both gaps at 80 words, at least one paired 95% interval excludes zero in the favorable direction, and signs agree at 64 and 100 words. Require at least 16 usable quartets at 80 words. Apply the same rule separately to context versus reach. Count exact instructions and report all incomplete drafts, same-phrase reuse across requests and ten-word training matches. Do not advance an arm with worse instruction adherence, more failures or confirmed copying. This is a development screen with one training seed. It does not grade musicality, meaning or taste.
* If evidence is weak, withhold the 5,000-song expansion. A classifier could separate formatting or topics without detecting anything interesting about writing. Defer it, a second seed and any production change. The existing blind preference study remains a separate question.

## Reproduction

Use the private pilot interpreter with -B from the project root. Run scripts/writer/reach_trial.py runtime/writer prepare first. The train mode requires the reserved GPU and deadline in the existing pilot handoff procedure. It creates new directories and refuses to replace old runs. After restoring the serving writer, run scripts/writer/reach_sample.py runtime/writer on CPU, then scripts/writer/reach_report.py runtime/writer. Keep the private outputs out of git.

## December 17 results

**Hold expansion.** The higher-reach selection was promising on returns but missed the rule. Neither comparison passed. For the next development check, draw new requests using the saved adapters before retraining. Keep random selection as a reference. Do not equate more repetition with better choruses.

From 5,000 candidates, 4,988 had an available, intact, length-compatible brief and passed the common eligibility checks. The model's broken-text flag is a shared filter. October listener medians were 10 and 24.5. Of 512 selections, 171 coincided. Among 341 changes, week 47 listeners were higher for 208, tied for 21, lower for 31 and unavailable for 81. A single extra week cannot establish enduring popularity. The pool is capped at four recordings per artist. The most heard item here may be obscure in the wider catalog.

Each adapter trained for 512 steps. Random had 173,290 supervised tokens and the two reach versions each had 181,686. Wall time for GPU handoff, training and restoration was about 28 minutes. CPU sampling finished at 12:30 local. All 96 drafts were retained. The higher-reach draft on the gospel request hit the output limit. All distribution comparisons exclude that quartet. Each set therefore has 23 openings, versus 48 human references at 80 words. None of the 96 contained ten consecutive normalized words from the union of the training targets.

| First 80 words | Mean distinct words | Mean returns | Vocabulary gap | Return gap | Literal passes out of 8 |
|---|---:|---:|---:|---:|---:|
| Human | 54.02 | 4.35 | — | — | — |
| Base | 58.00 | 1.65 | 4.51 | 2.71 | 3 |
| Random | 54.74 | 0.91 | 2.61 | 3.44 | 5 |
| Reach | 54.30 | 2.70 | 1.84 | 1.83 | 5 |
| Context | 50.57 | 5.65 | 3.62 | 1.51 | 4 |

Reach minus random gap changes had 95% bootstrap intervals of −2.12 to +1.80 and −2.69 to +0.52. Return gap improved at 64 and 100 words too, while vocabulary narrowly reversed at 64. Context minus reach intervals were −1.86 to +5.82 and −2.84 to +4.86. Context had a wider vocabulary gap and its apparent return gain reversed at both other lengths. Among 253 pairs of openings in each group, shared four-word strings containing at least three distinct words appeared in 2, 0, 2 and 1 pairs for base, random, reach and context.

These sparse metrics can miss subject, cliché, misplaced repetition and emotional effect. The same brief can leave room for multiple good songs. The private disco example was selected after reading for illustration. It carries no vote. No deployment or promotion.

Prior art included the [French lyric discussion](https://www.reddit.com/r/LocalLLaMA/comments/1g0n7kg/), [fantasy training report](https://www.reddit.com/r/LocalLLaMA/comments/1afi8nf/) and [copywriting comparison](https://www.reddit.com/r/LocalLLaMA/comments/1ulqg4i/). The specific popularity intervention is our hypothesis.
