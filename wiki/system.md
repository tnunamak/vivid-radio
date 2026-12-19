# System

The shape that holds while the code beneath it changes. For the words, see [the glossary](glossary.md).

## Four parts

- **The station** holds the shared clock, the queue and the tuning. One server process runs it.
- **The studio** turns a tuning into recordings and keeps ahead of playback.
- **The room** holds who is present and what they do together.
- **The world** is drawn in each listener's own browser, from the music and a seed.

## Who owns what

Each owner decides one kind of thing. The last column is the mistake that owner must not make.

| Owner | Decides | Must not |
| --- | --- | --- |
| Station | Which recording airs and when. Shared events and votes. | Hold one frame of the scene or one listener's camera |
| Analysis | The score of a master, made from the final audio | Call a rise in energy a chorus |
| Direction | From a score and a playback position, a few events with a start and an end | Read the clock on the wall, touch the pilot or draw |
| Cast | The lead part, its gesture, the scale of the answer and each section arrival | Read the wall clock or choose how a body renders the lead |
| Patch | Which named source feeds each drive, in order of fallback | Invent an event or reach into a body |

A world supplies its drive list and arrangement. A game can supply named sources that read the player's actions alongside the song. Neither changes the [table engine](../world/table.mts).
| Simulation | Positions, velocities and contact, from seeded places and the listener's commands | Use the camera as a force, or let what is drawn decide what exists |
| View | Framing, animation, detail and how much to draw | Change which event is happening, or decide a song change |
| Lab | Comparable observations from saved inputs on a controlled clock | Reach the network or keep its own copy of the scene's shaders |

The station asks the gateway for a master’s beat after the recording is ready, and fills in older public recordings in the background. It stores beat times and bar indexes in `pulse.json` beside the master. If a file cannot yield a pulse, `pulse-skip.json` records that decision for those master bytes; a new master can be checked again. Both files bind to the master digest. The score command can also turn a tracker’s times into a pulse. The score builder reads it when analysing or loading a master, and attaches it only if the digest matches. Analysis runs off the station's main loop. The reader measures steadiness from nearby beats and audible support from nearby hits. It also prepares where the counted taps are played and picks widely spaced lead notes from the attacks. The default bell follows its counted cycle when the taps are played or their support is unknown. Otherwise it approaches each lead note, lands and settles. At a handover it leaves room between a counted stroke and a lead note. The sea and score inspector keep valid lifts and arc when optional tone, pulse, hits, or steps fail validation. The inspector names what it dropped. The score command rejects a malformed pulse that a maker supplies explicitly. Bodies, sky, weather and camera receive named drives, never raw bands or hits. The patch binds the music to those drives. Until it loads or when it is unavailable, the clock supplies the familiar live responses and leaves the Orchard release stripe at rest. The `default` table prefers prepared attacks and the score’s bass, air and energy, then falls back where a row has another source. Mid and slow atmosphere still lead with live sound. The `legacy` table uses live sound and leaves the bells free. With no steady pulse and no measured attacks, the bells swim freely on the default table. Without a steady pulse the school does not breathe with the bars. Audible support eases prepared taps, bars and strokes toward rest as their nearby attacks fall away. Without hit evidence, they ease back to full strength. A mark that already started keeps its strength. The school’s smaller music relay is different: hush can withhold a new call or ease an ongoing call’s glow and push toward rest; a visitor’s call still answers the visitor. The default puts the travelling wave and landmarks on the bar while it is played. When the counted beat is not played they can follow a lead note. Landmarks otherwise rest without a trusted bar; the travelling wave can also fall back to an actual attack. A lift's cue lets the table duck smaller answers, while the stroke and slow fields keep their own course. In the default and calm tables the Orchard's light stripe follows release rather than each kick. The default lets the school breathe across a bar, shifts the near dust with the song's bustle and lets the guide rise and sink with the register. These links follow only a prepared song, ease with its availability, hold on pause and rest under reduced motion. The table also supplies the migration spacing drive. The `calm` table leaves out breath, dust and guide height but keeps the default’s bar and release answers. The `busy` table restores the denser answers and lets a lift duck its fast accents. The `unison` table keeps the earlier denser, counted answers for comparison and shares a stroke without ducking. Both thin prepared events when nearby attacks fall away; `legacy` reads no prepared pulses.

The default and calm tables let three bodies follow the measured singer before using the live mid band. They know a gap is quiet only between consecutive measured lyric lines; unmeasured lines and the time around them are unknown. A line entry is also available to an authored patch. The voyage keeps its existing separate lyric-shaped highlight.

A table can leave a drive unlisted. It then rests at its declared value. A level row may take both steady levels and prepared events; a row's decay applies only when an event feeds it, and it uses recording time. Colour drives cannot use an event or accent, except for the named migration glow in the older looks; a motion pulse needs an actual timing source. An event drive keeps the age and rising count of the last event it emitted, even when it changes source. A landmark coming into view can show the remaining pulse without replaying it. The lift’s gathering gesture has priority over the school's breath, and taking the helm has priority over the music’s effect on height.

Direction lands on the rise the company found near the lift when the score has measured steps. Without one it uses the nearest trustworthy bar start within reach, then a nearby beat, then the lift's original time. It keeps the lift's identity when the moment moves. The approach keeps growing until that moment and hands off to the release without dropping the picture. The song can have just one crest, or none if no lift is strong enough with room on both sides. Lesser lifts get smaller answers. Both the live picture and the lab use the same gather, release, hush and crest-only peak. Hush lets the quick answers return after the big one, not with it.

The score can carry measured steps up and down in loudness. Cast uses the strongest nearby up step to place a rise; an entry cannot land before its sound begins. When no measured step is in reach, the previous placement applies. The strongest nearby down step places a fall, and a level that drops with no measured step has no fall. The inspector shows both directions. Cast finds the heartbeat from the pulse and the low hits of the score, and a score without either has none.

The score can also carry absolute levels for the same kick, low, presence and air bands the page hears live. They are different from the older bass and air shares. The band readings use the recording’s own sounding range, ignore very low hiss and keep nearly flat bands nearly still. A sounding flat band is neutral; a quiet slice in a sounding band is zero, and a band with no sounding slices is unknown. A flat overall contour is also unknown. Half-second readings join the centres of the measured intervals without stopping at each one. The separate band measurement cannot change the original score lanes. The original score is available first; the sea asks again briefly for the extra measurement while the song plays. If it is missing or invalid, the other readings still work. The default patch takes the mood's bass, air and loudness from the score first, so each follows the song's own range. It places them in the range the live signal covers, because the bodies were tuned there, and falls back to the live sound when the score lacks them. The mid band and the slow level still come from the live sound. The busy patch keeps the live sound first throughout.

The hand announces an act with one event. A [single table](../public/answer.js) chooses its sound and touch. The touch sound goes to the speakers without passing through the music analyser.

## Three kinds of time

1. **Recording time** is the position in the audio. It places a cue. The live score and lyric links read behind the media clock by the local audio context’s estimated output delay, when available. A cast receiver, missing delay information and a recorded lab tape use no estimated correction. A pause freezes the position. A seek evaluates the destination directly and never replays what was skipped.
2. **Airing time** names a shared occasion: this recording, started at this instant by the station. Events between listeners are keyed to it. A replay is private.
3. **Local time** advances the bodies in one browser in fixed steps. It drops time lost to a stall.

A thing that every listener should meet together must be placed by recording time or airing time. Local time is for what belongs to one listener.

## What listeners share

| Shared by everyone | Each listener's own |
| --- | --- |
| The recording on the air and the instant it started | Where they are in the world and what they ride |
| The queue and the tuning | The camera |
| The score, and so every cue | The living state around them: wakes, signals passing through the school |
| Who is present, and their reactions, votes and likes | The tier their device draws at |
| The geography that a seed grows | |

Two listeners hear the same lift at the same instant. They may meet it from different places, and the animals around each of them may answer differently.

The station does not know where any listener is in the world. A listener's browser asks for [`/api/state`](../server.js) on a timer and hears the room on a one-way stream at [`/api/room`](../room.js). It sends tunings, votes, reactions, likes and its presence. It sends nothing about the world. To change that is [a decision](decisions.md#10-build-no-machinery-before-something-needs-it), not a patch.

## Personal playback

A request on the live station steers the broadcast. Playing a [Library](../public/library.js) recording changes only what that listener hears. **Go live** rejoins the song at the shared position. A [playlist](../public/collection.js) plays once in the order chosen at Play, skips unavailable songs with a count, then returns to live. Likes, playlist membership and downloads are independent.

Where Downloads is available, the listener chooses which public recordings to keep in this browser or installed app. Clearing storage or eviction can remove them. Private recordings stay out. Offline playback never joins the station. A saved link opens just that recording. An offline playlist plays its downloaded songs in order.

Installing the app changes where it opens and can change which storage it sees. It cannot guarantee background playback. **Cast** sends live sound to a speaker. Direct audio casting needs the sender to hand off the next song. **Cast live TV** sends the live scene with music to a screen.

## Starting from a sound

The [private room](../private-access.js) that opens a draft must still be present at confirmation. Only recordings on the public shelf or in that same room can supply a sound. If one is missing, the whole request waits for a new selection. A playlist cannot grant access to a recording.

The [private station](../private-stations.js) keeps a [small set of musical cues](../sound-seed.js) for this tuning. These come from the recording notes. They describe what the producer asked for. The listener can hear whether the recording delivered it. The new tuning takes no source titles, lyrics, prompts, links or recording IDs. Its note, queue and songs stay out of the shared broadcast.

## What must hold

- Everyone tuned in live hears the same recording at the same position. The station sets one [`startedAt`](../server.js) for an airing.
- A hidden page stops drawing. The world checks [`document.hidden`](../public/world.js).
- A late arrival, a seek or a missed frame needs no catching up. [`direction`](../world/direction.mts) is a function of the score and the audio time alone.
- Shared musical decisions run without a browser. They live in [the world modules](../world/score.mts) and [`world:test`](../package.json) runs them.
- A slow device draws less and simulates the same. Lowering a tier removes no neighbour from the school.
- The seed never changes what the room hears.
- A listener who leaves can lower the votes a skip needs. Only a vote can cause a skip. See [`skipVotes`](../skip-votes.js).
- The studio rests when nobody is tuned in. See [`idleGraceMs`](../server.js).
- The station image starts with the regular writer. The optional lyric sketch is off by default. Its setting contributes to the [recording’s producer version](../studio-evidence.js).
- A recording carries the facts of how it was made through every replay. See [`producerVersion`](../server.js).
- Each status the server reports has exactly one home on the studio map. [The map's test](../studio-map.test.mjs) holds this.
- A changed script reaches a returning listener on their next load. The page's worker asks the network first and serves its stored copy only without a network or from a failing server. See [`respondWith`](../public/sw.js); [its test](../voyage.test.js) holds this.

## Where to find what this page leaves out

- The stages of the studio, in order: [the studio map](../public/studio/pipeline.mjs).
- Every number, limit and timeout: the code. This page names the symbol and never the value.
- How flight, schools and contact work: [the world architecture](../docs/world-architecture.md).
