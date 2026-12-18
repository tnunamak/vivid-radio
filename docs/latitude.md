# Latitude 01 · Can the same human songs teach more useful writing?

Freeze before training. Give the lyricist as much direction as the session actually has. At one extreme it must invent, at the other it may have to keep an exact opening. This is a private writing experiment, one part of the [station design](vision.md).

**Expect it to work because** training on a brief inferred from the finished song systematically hands the model clues it will rarely have. Supplying less context on some examples and a real opening on others teaches the same model to work with different degrees of freedom. The risk is that a chat model already does this better without adaptation. We test that directly.

Keep the same first 1,400 human songs, order, completion tokens, optimizer, rank and base as Breadth. The original seed 3407 control already exists. Fit its challenger and repeat both recipes from the same starting model at seed 7229. Run the proven single-card recipe sequentially on GPU 1. GPU 0 has several services and can keep making music. No distributed optimizer changes. Stop the run with time reserved to restore local writing.

The new inputs contain 323 blank requests, 159 openings alone, 431 shortened and 487 complete assignments. A total of 416 include a requested opening. Remove title, repeated-line and longer verbatim-line clues from assignments before adding the intentional opening. These descriptions can still paraphrase the target. The 465,296 target tokens are unchanged. This tests the package, not the contribution of each part.

Use the 48 frozen forward cases from the principal trial, using the unassisted request with the first decoding seed on each. Reuse base from that trial. Compare four trained checkpoints under the identical local sampler. On 36 checkable requests count valid first completions meeting the written constraint without repair. On the other 12 count incomplete or looping songs and repeated five-word openings. Flag ten-word training matches in both groups. Proceed only at +10 percentage points versus both base and matched control averaged across seeds, positive gains at both seeds, no increase in open failures, repeated openings or overlaps. Show denominators and uncertainty. These requests have already been used in development. Any positive result requires new requests. A failure ends further scaling of this recipe on this pool. Neither outcome certifies commercial quality.

The radio session and recording checks are separate. Keep every first attempt, no auto-promotion or mandatory listener ballot.

For the private listening example take forward cases 0 and 27 at the first decoding seed, base and mixed 3407, before any textual comparison of the selected cases. They represent an open feeling and a supplied opening. Use the same caption, duration, seed and automatic stanza tags within a pair. Keep exact words, first results only. Omit any pair with incomplete output or a flagged training match. This is illustration only. The mixed 3407 aggregate was already available when choosing the cases.

## December 18 · Result

**Stop this training recipe.** Keep the unmodified Qwen4 as the reference writer. It passed 29 of 36 literal checks. The prior 1,400-song recipe passed 26 with each initialization. The new one passed 25 with each. On 12 open requests the base, both priors and mixed 3407 had no technical failures. Mixed 7229 had one. No group repeated a five-word opening across those requests.

| Writer | Reference / hybrid | Story | Form | Ten-word matches across 48 |
|---|---:|---:|---:|---:|
| Base | 12 | 11 | 6 | 0 |
| Prior 3407 | 10 | 9 | 7 | 1 |
| Mixed 3407 | 9 | 10 | 6 | 0 |
| Prior 7229 | 11 | 9 | 6 | 0 |
| Mixed 7229 | 10 | 10 | 5 | 1 |

Counts per column are out of 12 except matches. The matched average difference was −2.8 percentage points against prior (stratified 95% bootstrap interval −18.1 to +12.5) and −11.1 against base (−25.0 to +1.4). Same totals across seeds need not mean the same songs passed. The two samples per case share one decoding seed. Uncertainty is across requests and does not estimate variability across all training runs. This failed the advance rule. The intervals do not prove a permanent disadvantage.

**A miss worth more than the aggregate.** For “Tender but not sad” mixed 3407 delivered 24 lines using only two distinct lines, yet the technical check accepted the draft because the same line never appeared eight consecutive times. Mixed 7229 gave 25 different lines in 32. Across all 48, counting drafts with fewer than a quarter distinct normalized lines after seeing that example found 0 base, 0 and 1 prior, 4 and 3 mixed. That is a diagnostic. Repetition can be the point. In the wedding DJ example all four adapters contracted “this next one” into “this next one's”. The exact-word rule marked each wrong. Accepting that contraction gives every trained checkpoint one more pass and leaves the decision unchanged. The prior overlap was one ten-word window with nine unique words. The mixed overlap was two windows with at most three distinct words. Both are flags, neither proves copying.

**Run integrity.** All three new trainings finished at 1,400 steps on GPU 1. Local inference and the watchdog recovered, with the online station returning to default. During offline CPU decoding the host reported an out-of-memory event and the sampler disconnected after 90 drafts. Resumed with cache disabled and a 25 GiB service limit. The first 90 were byte-identical. All 192 outputs and the base comparison were verified against frozen prompts, adapter digests and seeds. The cache change may affect numerical reproducibility. No private lyrics left the host.

The next model comparison should change the **parent model** before spending on more examples. Use the same forward controls, then listen to an actual radio set, keeping its requested alternatives, production budget and recording model constant. Do not use adherence alone to pick a winner.

## Private recordings

Open `runtime/writer/latitude-01/audition/Listen.html`. The two comparisons contain the full first takes with no editorial rewrite. Both versions of “Tender but not sad” run about 179 seconds at −16.9 LUFS. Ordered transcript coverage was 94.3% for base and 100% for mixed, including the extreme repetition. Both wedding DJ takes run about 179–180 seconds at −17.5 LUFS. Coverage was 96% and 100% respectively. This checks delivery of words. The recognizer cannot tell whether a lyric is worth singing.
