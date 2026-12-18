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

Resolve the head-order mismatch below before comparing parent models or spending on more examples. Use the same forward controls, then listen to an actual radio set, keeping its requested alternatives, production budget and recording model constant. Do not use adherence alone to pick a winner.

## Private recordings

Open `runtime/writer/latitude-01/audition/Listen.html`. The two comparisons contain the full first takes with no editorial rewrite. Both versions of “Tender but not sad” run about 179 seconds at −16.9 LUFS. Ordered transcript coverage was 94.3% for base and 100% for mixed, including the extreme repetition. Both wedding DJ takes run about 179–180 seconds at −17.5 LUFS. Coverage was 96% and 100% respectively. This checks delivery of words. The recognizer cannot tell whether a lyric is worth singing.

## Repetition diagnosis, December 18

An exploratory reread of the saved first draws found a useful pair of counterexamples. The request numbers below are zero-based in [the frozen set](../scripts/writer/principal_main.py). Both mixed checkpoints failed on both requests. Base and both prior checkpoints passed them. The two training seeds share one decoding seed per request.

- **16, brass band.** Base used 122 different words in 262 words. Prior used 96 in 249 and 82 in 256. Mixed 3407 repeated a single line for 32 lines, using six words in 192. It stopped normally. Mixed 7229 used seven words in 819 across 103 lines and hit the length limit. Both avoided the prohibited word. Testing the ban alone would miss the failure.
- **12, parking ticket.** Both mixed drafts missed the required word. They used 22 different words in 396 and 20 in 292. Even the passing prior 3407 draft sustained a 16-line repeating pattern. A successful word check can coexist with a loop.

The center and the extreme tell different stories. Across 48 requests per arm, median distinct-line fractions were .851 for base, .714 and .704 for prior, .704 and .675 for mixed. The 1,400 human training targets had median .667. Yet neither the targets nor the base or prior drafts contained a text of at least 150 words with seven or fewer distinct words. Both mixed runs did. Those cutoffs describe case 16 after inspection. They are unsuitable as an independent test. Human songs also included 49 examples of 12 or more consecutive lines cycling with a period of one to four. A blanket ban would penalize some human writing.

To reproduce, use the unplanned base rows from the principal run matching latitude_sample.selected(), all four saved sample files in the same prompt and seed order, and the prior.json targets decoded without special tokens. Apply lyric_evidence.tokens per line, omit empty lines and count distinct tuples divided by line count. Count the longest consecutive run matching the line one to four places back, adding the initial period. Flatten normalized words for vocabulary counts. These are text diagnostics. Display line breaks, length, and differences between prompts can affect them.

**Next discriminating check.** Replay cases 12 and 16, one successful control and one intentional chant with new decoding seeds. First verify token and adapter parity between the original runtime and the exported version. If only the export loops, investigate conversion. If both loop, compare base, prior and mixed at matched decoding settings before changing a sampler. Preserve deliberate refrains. Confirm on fresh requests before drawing a general conclusion. The original decision stands.

### Initial export check (superseded by the head-order check below)

The [Unsloth expert-layout report](https://github.com/unslothai/unsloth/issues/6930) cannot explain these four adapters. All four step-1400 safetensors contained 260 attention factors each, with zero expert tensors. The offline sampler loads a separate GGUF adapter. The published repetition symptom involved a merged Gemma checkpoint.

I checked the saved files independently of the converter. For each of 100 output projections per adapter I drew three standard normal input vectors (NumPy default_rng seed 20261218 reset per file, GGUF file order). I compared the saved GGUF update B(Ax) times alpha/rank to the source update in float64, concatenating QKV and gate results in that order for combined projections. All 400 comparisons passed at absolute and relative tolerance 1e-9. No unmatched tensors remained. This rules out a mismatch in the stored updates under that mapping. It leaves the runtime's interpretation of the combined layout, base quantization, tokenization and sampling open.

### Training instructions and evaluation, December 18

I verified both training file hashes against the saved plan. Across 2,800 rows every label sequence masked a contiguous prefix, then matched the remaining input IDs and ended with the end-of-message token and newline. Each prefix contained the training system instruction and assistant marker. Each recipe supervised the same 465,296 tokens across 1,400 songs, identical song by song. The mixed prefixes included 416 exact-opening instructions. The preparation log recorded no context-length fallback.

Both evaluation manifests specified the same system message. All 48 adapter requests matched the selected base jobs. The observed difference against base therefore stands under those instructions. Training asked only for original lyrics and one sung line per line. Evaluation added a three-minute duration, section spacing, exclusions and creative latitude. We have no result under the shorter instruction. When replaying the failure cases, cross the two system instructions with each writer at the same seeds. Compare each writer's change, since a general benefit from shorter prompts would not establish a training-specific effect. Control the token budget and record unfinished songs. This check cannot establish preference.

### Head-order check, December 18

**Reopen the adapter comparison.** The scores stand for the files heard. They cannot establish how well the learned updates transfer when correctly applied. The earlier raw factor check assumed identical feature order across runtimes. It was blind to this failure.

The installed Unsloth gguf_packed_archs._qwen4exp uses the Transformers qwen35moe mapping for linear attention. The loader splits the fused QKV and gate tensor and groups value heads by key. With 16 key heads, two value heads per key and 128 channels per value head, the file stores even-numbered model heads then odd-numbered heads. The current export concatenates projections without undoing that grouping. This issue is separate from the expert merge report.

[Reproduce the check](../scripts/writer/check_head_order.py) with the pilot Python and the saved adapter directories as arguments. The test uses the installed loader permutation and three random inputs per projection. It compares the source update in training coordinates with the effective update after translating the GGUF input or output. The five directories were breadth-01/first/step-1400, the three latitude-01 step-1400 runs and breadth-01/fresh/step-2800, the contributor pinned by the service.

Each file failed all 30 fused attention and 30 output projection checks. All 40 ordinary attention checks per file passed. In memory, reordering the value and gate rows of B and output columns of A to file order eliminated every discrepancy across the 500 projections. Q and K remained unchanged. The test covers the installed mapping and saved deltas only. It does not run llama.cpp, prove the historical runtime environment identical, or establish an effect on listening quality.

Before another training investment, write separate candidate exports, verify the actual runtime against the training implementation and repeat the failure and positive controls. Keep the original files and live station unchanged during diagnosis.

### Corrected export replay, December 18

Five new files passed the installed training loader's projection checks, including the live contributor checkpoint. Originals remain intact. The [private replay](../scripts/writer/head_trial.py) uses the same llama.cpp binary, system instruction, user prompts, sampling settings and decoding seeds as Latitude. The file check measures adapter contributions in isolation. It cannot establish whole-model parity between the trainer and the serving runtime.

Eight diagnostics per checkpoint, in frozen order 16, 12, 0, 5, 32, 33, 23, 8. Compare both mixed and prior recipes at both training seeds against their original exports and the unmodified parent. These include failures chosen from earlier results. Do not infer a population win rate. The contributor passed the file check only. It is not one of the four replay arms.

First five corrected mixed 3407 draws: 16 still loops (8 distinct words in 224). Case 12 hits the output limit (8 in 695). Case 0 stops normally but still repeats (19 in 150). Case 5 has 38 in 87. Case 32 now hits the limit (2 in 683). The conversion error was real. Repairing it alone did not rescue these examples. Keep new exports out of service and avoid more training on the strength of loss alone.

Run `runtime/writer/env/bin/python -B scripts/writer/head_report.py runtime/writer` to check completed rows and update the private comparison. The first process timed out on the second request under memory pressure. The resume retained the first row, checked the hashes and increased only the HTTP client timeout to 1,800 seconds in the private transport copy. It writes a new comparison after each arm. No changed sampling budget or reroll of completed outputs.
