# How much of the song reaches the listener?

December 16, 2026. The strongest intervention was in mastering. In take 179A the opening was 10.28 dB below the middle. After single-pass dynamic normalization the gap was 0.00 dB. The new MP3 retained 10.28 dB. The software can preserve a whisper if the recording contains one. This test cannot establish that the voice actually whispered.

## What the station controls

The gateway catalog mapped music to ace-music-v1-flash, workflow audio.generate.ace-music-v1-flash, ComfyUI manifest 0.1.0. The probe named the workflow model directly. The local workflow uses a quantized model, an internal plan and an ABC score. Its public inputs are caption (tags), lyrics, duration and seed. The workflow does not expose direct score editing, localized replacement, BPM, key or language knobs. The [Flash prompting guide](https://github.com/ACE-Music/ACE-Music-V1-Flash/blob/main/docs/PROMPTING.md) covers other configurations too. The [encoder](https://github.com/Comfy-Org/ComfyUI/blob/master/comfy/text_encoders/ace_music_flash.py) treats bracket-only text as instrumental during planning and uses duration in both the plan and the generation limit.

For a recognized Flash workflow, give the writer the actual duration, including the existing 25 seconds of room at the end. Preserve explicit density and language requests. Keep arrangement changes in chronological order. These writing choices need further listening. Keep uncertain controls available as intentions. Do not force annotations or reject a track because of a loudness curve.

The [Udio guide](https://help.udio.com/en/articles/11166249-level-up-your-creations-with-guidance-tags) and [Suno editing tools](https://help.suno.com/en/articles/3271873) suggest separate tests for steering and repair. [Suno users](https://www.reddit.com/r/SunoAI/comments/1u7asio/your_suno_song_has_a_structure_problem_heres_the/) discuss shaping the lyric itself. [Flash users](https://www.reddit.com/r/StableDiffusion/comments/1ymdhvv/ace_music_flash_really_good_music_generating_but/) report style drift. These are leads for testing. Copying another engine's syntax or assuming the availability of local repair would be premature.

## Repeat the probe on an upgrade

Use [the original input](../scripts/eval/flash-arc.json). Submit only model, tags, lyrics, duration and seed to the audio generation endpoint. Save the raw bytes before mastering. A uses the plain lyrics, B substitutes annotatedLyrics with exactly the same sung words, L uses A with longDuration. Order was 179 A, repeat A, B, then 307 B, A, then 563 A, B, then L across all seeds. The repeat matched decoded 8 kHz mono PCM SHA-256 (09d80708f431 prefix). Check this again after an upgrade. A seed does not hold melody or timing constant across different text.

Run `node scripts/eval/arc.cjs FILE...` on each source and master. Contrast in dB is the smaller of the middle's two advantages over the opening and return, using RMS in 10–25%, 40–60% and 75–90% of actual duration. Negative means at least one outside window was louder. These are time windows, not inferred musical boundaries. None needed a station fade.

| Take | Seconds | Source | Old MP3 | New MP3 |
| --- | ---: | ---: | ---: | ---: |
| 179A | 89.88 | 3.03 | 0 | 3.03 |
| 179B | 89.36 | 1.8 | 0.01 | 1.8 |
| 179L | 164.52 | 0.2 | -2.14 | 0.2 |
| 179repeat | 89.88 | 3.03 | 0 | 3.03 |
| 307A | 89.88 | 6.7 | 3.76 | 6.7 |
| 307B | 89.6 | -0.39 | -0.49 | -0.39 |
| 307L | 165 | 0.68 | 0.12 | 0.68 |
| 563A | 89.08 | -1.66 | -1.38 | -1.66 |
| 563B | 90 | 1.27 | 2.48 | 1.27 |
| 563L | 163.96 | 0.42 | -1.24 | 0.42 |

Adding notes lost twice and won once. A longer allowance did not reliably buy a soft return. This is one song and three seeds. The next useful contrast is to change the sung structure itself, for example give the return a distinct, longer stanza while keeping the opening and chorus. Test across different genres and languages before changing defaults. Check the alignment of the sung words when available. Keep quiet, sparse and deliberately flat songs in the controls.

## Production safeguards

The encoder measures integrated loudness and true peak after any planned fade. It applies one gain targeting −14 LUFS with a pre-encode peak ceiling of −1.5 dBTP. If the achievable level is below −17 LUFS, gain exceeds +12 dB or measurement fails, retain dynamic normalization. These are station policy choices. Decoded MP3s measured −16.4 to −14.0 LUFS and −1.6 to −1.4 dBTP. Lossy encoding can shift peaks. The extra pass costs CPU, with no additional music generation.

Each new private studio record stores the catalog snapshot separately from the response's reported model, seed when supplied, writer and submitted duration, source and master envelopes and mastering decision when available. Reconstruct the request with the track caption and lyrics and verify the digest. A catalog lookup can race an alias change. Neither identifier proves a weights hash. Unknown workflows receive the original unseeded request and writer timing. Check the live catalog, response and local workflow together before extending a model-specific policy.
