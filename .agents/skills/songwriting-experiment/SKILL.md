---
name: songwriting-experiment
description: Design or assess a private Jellyfish Jam lyric-writing experiment, including training sets, adapter comparisons, prompt changes and blind readings.
---

Start with docs/studio.md and the latest decision in docs/writer-pilot.md. Keep the song, its request and the people listening to this station in view. Decide which part the writer must supply.

1. **Name the skill and the comparison.** A genre alone asks for a premise. A premise without lyrics asks for a refrain. A supplied refrain asks for verses and a payoff. Freeze what each side sees. Check the actual deployed writer input before drawing a product conclusion. Trace a lost idea through the editor and recording separately.
2. **Inspect the examples before choosing training settings.** Use the pilot Python with -B. Run scripts/writer/coverage.py runtime/writer for missing grades, repeat decisions and length by reach. Run scripts/writer/brief_audit.py runtime/writer for literal help from reverse briefs. Check paraphrase manually. Inspect short, highly repetitive, sparse, narrative and unfamiliar writing including rejected examples. Preserve playlist, artist split, source hashes and original scores. Keep corpus and drafts local. Unrated is unknown.
3. **Change one thing.** Match on artist separation, craft, favorites, length and target budget. Randomize within pairs. Record prompt, tokenization, mask, base, adapter, seed, decoding and finish reason. Check a decoded example and verify labels before training. Follow the upstream Hugging Face trl-training skill for mechanics only when using TRL. This pilot uses its own trainer.
4. **Test the diagnosis cheaply.** Use the strong prompted base and same tasks. Check order, supplied-line reuse, prompt echo and exact training overlap. Count missing, invalid and unfinished outputs. Group repeated decodes by request. Keep development separate from fresh confirmation.
5. **Judge independently.** Preserve first drafts. Check blind readers on scrambled and reversed controls before opening the key. Report neither, disagreement, length and position effects. Never redraw a failed control. Keep page preference, recall and audible performance separate.
6. **Decide.** Write the result that would change the plan before spending more GPU time. Compare the effect to seed differences. Confirm one intervention on unused requests and matched recordings before promotion. Record contrary evidence, next check and cost in docs/studio.md. Keep serving and training separate. Inspect active units before starting work and avoid overlapping large CPU models.

Before spending on a new adapter, answer these questions from the actual path.

* Who supplied the hook, and what survives editing? Use scripts/writer/air-audit.cjs on the station for aggregate evidence. Keep missing records, unchosen pitches, paraphrases and measured timing distinct.
* Would changing only the sampling seed cause the same effect? Include a same-writer comparison. A preference between genuinely different drafts is legitimate. Identical text tests spurious preferences.
* Would moving a draft to the other side change the verdict? For new comparisons present every pair both ways. Count unstable decisions as abstentions. No replacement shopping or preference training from failed controls.
* Can the winner actually serve its role? Verify real inputs, output labels and format, serving precision, isolation from other calls and end-to-end time. Test for improvements that remain audible after editing and rendering.
