# Jellyfish Jam · A station worth leaving on

**One sentence should be enough to tune in. By song three you should trust the station. It should still surprise you when a familiar sound comes back. Tomorrow you should want a song back.**

The ambition is original music that belongs in a queue of commercial releases. The first test is with the screen off. The words should sound like something a particular person would sing. The voice, phrasing and arrangement should make those words worth singing. Open the player and the scene should make the music feel bigger.

**The listener is tuning a station.** Understand the experience they want over time. Then get the strongest run of original music the available models can sustain. An exceptional single is evidence of possibility. The product is the continuing sequence, wherever a listener joins.

## What should stay the same? What should change?

“English songs for the drive home after my best friend gets engaged. I'm genuinely happy for her and a little jealous. Sometimes I want to dance, sometimes I want something really tender and quiet, sometimes I want loud angry guitars.”

- **Throughout.** English vocals. Warmth with a catch in it. Keep that thread audible across the set, including archive picks. The drive and the engagement can tell us how the listener feels. They need not supply every plot.
- **Across songs.** Give each requested sound its own space before exploring hybrids. On a return, a different voice, premise or groove can make the same feeling new. For a steady ambient station, disruptive contrast would be a failure.
- **Inside a song.** A pause before a singer finishes “congratulations” might say it all. The next record might simply let the bass carry the ache. If the listener asks for distortion and a whisper in every track, each song owes them both.

## Where the limit comes from

There are three different gaps to close. A better scheduler can only choose from music we have. Better direction can move which performances a model produces. Better models can expand what it can produce at all. Test them separately on the same station requests.

1. **Programming.** Hold the recordings fixed. Compare actual order with a different order using the same inventory available at each decision. Track missed promises, time until a requested side first appears, repeated premises and how often a backup breaks the spell. [Spotify's randomized sequencing work](https://research.atspotify.com/publications/exploiting-sequential-music-preferences-via-optimisation-based-sequencing) supports testing order and position independently of track choice.
2. **Direction.** Keep the engine and compute allowance fixed. Change one decision, such as which parts of the note reach the lyricist. Compare whole sets, including the weakest stretch. A good take produced once tells us little about how often we can get one.
3. **Capability.** Give competing engines the same strong material, letting each use its own best controls. Separate the best attainable take in a fixed number of attempts from what the station can pick without hindsight. Count the cost of discarded attempts. A miss shared by all tested settings is a limit of the tested recipes. It cannot prove an absolute model limit.

A practical bound comes from time. If one hour of active studio work yields 66 minutes of usable songs, there is capacity for six additional minutes of generated audio per hour of fresh programming, assuming equal costs. A buffer can move that effort to a better moment. It cannot make a second take on every song sustainable. Report actual speed separately from this example. Measure from arbitrary join points, through a full rotation and a return, and across retunes and fallbacks. Use actual listener session lengths when available. The hour is only a unit of throughput.

## What we can show today

[The drive home](drive-home.md) exposed two different failures in one request. Three different labels still gave us guitars three times. Giving directly requested alternatives the first turns changed the opening set to folk, rock and dance. Then we found the same occasion in all three story premises. We made a second set with the occasion kept out of the lyric brief. Both sets are playable. Neither experiment establishes listener preference.

## The design

| Decision | What the next step gets | Where we stand |
|---|---|---|
| Understand the request | Verbatim note, explicit promises, optional interpretations and their sources. Leave gaps open. | Live catalog and web research. We do not yet analyze reference recordings. |
| Program the set | One musical direction, its relationship to recent songs and room to surprise. Vary the singer, premise, rhythm and form when allowed. | Live rotation. Quoted alternatives take their first turns before optional blends. |
| Write and compose | A lyric, an arrangement, a musical plan and a score that can be revised separately. Either words or a musical phrase can come first. | The live writer takes ideas from a pitch session. A whole-song writer and editable scores work in private trials. |
| Develop the idea | An original and a proposed change. Preserve explicit promises and the parts that work. Spend another full render only when there is headroom and a reason. | One-line revisions with the original score kept the mix closer in six of six excerpts. Whole takes still change. |
| Record and schedule | Playable master with version, inputs, attempts, timing evidence and known gaps. Run art and next-song work in parallel where resources permit. | Live. Prefer fresh music, use relevant archive songs for continuity. Count retries in production speed. |
| Play and learn | A shared clock, [private stations and singles](../wiki/system.md#starting-from-a-sound), private replay, lyrics anchored to singing and a world responsive to the actual sound. Trace a failure back to its first cause. | Live with gaps in lyric coverage. Skips and replays are weak signals about the whole experience. |

The durable choice is to keep the request, creative decisions, words, score, performance and evidence separate. A recording engine may accept only words and style. A better one may accept a melody or repair a single phrase. Keep both usable. A score is valuable only where the recording follows it. The ability to keep the same singer or splice an edit seamlessly is still unproven here.

## How we test it

Start with an ordinary request and play the resulting set straight through. Trace a miss back to the interpretation, the song, or the performance. Choose the next experiment at that point.

One option is to develop words and music together on our own new material. Compare writing a lyric and setting it to music with composing a sketch while the words are still open. Can a useful musical idea survive into the master? Does it give the lyricist something worth writing that they would have missed? Reusing a score gives us a way to try. Editing a weak line tests only part of that ability. Keep a direct path for songs that arrive fully formed.

1. **Hear the difference.** Keep the first draft, the proposed revision and the performances side by side. A new technique earns its place by fixing a recurring failure on ordinary requests. Include the misses. Use unused requests before changing the live path.
2. **Pay for training where it helps.** Train on human work. Treat popularity as one sampling clue and synthetic explanations as hypotheses. Match the assistance available at serving time, from a one-word mood to detailed instructions. Test against the same capable unmodified writer. Prefer new examples over repeated passes when measuring prediction. Only invest in a bigger run when generation shows a transferable gain.
3. **Protect the station.** Resolve exact promises in code when reliable. Judge words, performance and production speed separately. Keep sustainable output above playback over a full queue cycle, including failures. Fall back to the proven path on timeout. When a trial works, expose it reversibly and compare against the previous version.

## What earns confidence

- **Direct evidence** includes the actual requested words, a verified training overlap, a playable recording or a listener returning for that song. Each answers a different question.
- **Useful diagnostics** include held-out loss, variation, mix similarity and recognized words. None can certify taste. Check a suspected lyric omission against audio before blaming the singer.
- **The hard claim** needs independent listening evidence against music people already choose. Compare comparable excerpts without branding. Record whether people can spot the source separately from whether they want another play. No recurring owner ballot. Until reliable judgments exist, report what changed and leave preference open.

An exploratory question changes the plan only when evidence or an explicit decision warrants it. Each round should end with something to hear, the strongest contrary example, and one decision about the next investment.

[Station audition](drive-home.md) · [Latest training decision](latitude.md) · [Active decisions](studio.md) · [Training evidence](songwriter.md) · [Writer comparison](principal-songwriter.md) · [Editable recording trial](score-revision.md) · [World](world.md)
