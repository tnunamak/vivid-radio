# The drive home · A request for a station

**Expect it to work because** the director already names alternatives. The scheduler used to give an extra blend the same chance of an early turn as a sound the listener specifically asked for. We can fix that without extra calls. The remaining risk is that the director attaches the wrong words to a turn.

## What happened

One private request asked for English songs on the drive home after a best friend's engagement, with genuine happiness and some jealousy. It explicitly asked for dancing, tenderness and loud angry guitars at different times.

1. The original interpretation offered all three plus two blends. Rotation picked guitars, a quiet-to-distorted guitar track, then a dance and guitar hybrid. Given three direct choices out of five, random sampling without replacement has only a **1 in 10** chance of covering all three direct choices in three plays. That calculation assumes this exact pool and ignores rejections.
2. A proposed yes/no label put the explicit dance track behind a variation. We dropped that version. The revised director quotes the particular listener words that justify each alternative. Only real substrings count and a repeated quote gets priority once. Within the unused options, quoted choices go first. Once all sounds have appeared, the old cooldown and starvation limits apply. If all songs should blend influences or change within the recording, no quote is needed. The quote is evidence of what was requested. Its attachment to a musical interpretation remains fallible.
3. The next reading quoted all three alternatives and left one blend open. The opening run was quiet folk, distorted rock and dance pop. All three written premises centered on the celebration. Two lyric sheets literally mention a ring and a toast. This is the difference between understanding the occasion and deciding what to sing about.

## Two sets to play

The offline player at `runtime/writer/drive-home-04/Listen.html` contains six first recordings. Each station plays through its three tracks. Choose the other station to switch to the same position in its set.

- **Closer to the story** gives the writer the whole note. **Follow the feeling** keeps the same three musical directions and generalizes the writer's input to happiness for someone tinged with jealousy. I made this one distinction by hand, before writing the second set. The latter set contains no explicit ring or toast. It still dwells on comparisons with other people. The loud song in particular reaches for strained imagery. Withholding a plot does not teach a writer to invent well.
- Both runs use the same local Qwen4 base for pitches, writing and editing, without the optional trained stanza or library influence. The second rock song in the first set used the writer's own idea. The other five credited a pitch. These are declarations, not proof of line authorship. The first versions of the rotation test also omitted the directive in prior song history. Only sets 03 and 04 used that history correctly.
- The sets hold the starting pitch seeds, route sequence, target time and recording seeds fixed. Captions, lyrics, retries and later history can diverge. The first two sets tested programming on paper. We recorded only 03 and 04. No preference verdict.
- Six distinct recordings, 159–165 seconds each, delivered between −18.1 and −18.0 LUFS. The local recognizer matched 90.6–98.4% of the written words in order. This can miss expressive changes or reward common words. It says nothing about whether you want the next track.

## Decision

Keep the narrow rotation change for further use. Do not remove listener context automatically. A request *about* an engagement must retain that subject. The next test pairs *for an occasion* with *about an occasion*, a single steady sound with alternation, and a required fusion with a rotation. Track results over the first cycle and on later returns. Count failures where a newly arrived listener misses a side, too. A new tuning and an individual listener joining are different events.

To repeat privately, run drive-home.cjs with runtime/writer, then again with --context after reviewing the recorded call boundaries. Use drive_home_audio.py on both, then drive-listen.cjs. Existing files preserve the original experiment. Use fresh folders for new work. The station stays independent of these local trials.
