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
| [Last Light](product.md#last-light) | A match, from [a seed and what each jelly does](../public/last-light/rules.mjs), and this browser's record | Touch the song, the broadcast, the room or the world behind it |
| View | Framing, animation, detail and how much to draw | Change which event is happening, or decide a song change |
| Lab | Comparable observations from saved inputs on a controlled clock | Reach the network or keep its own copy of the scene's shaders |

The station asks the gateway for a master’s beat after the recording is ready, and fills in older public recordings in the background. It stores beat times and bar indexes in `pulse.json` beside the master. If a file cannot yield a pulse, `pulse-skip.json` records that decision for those master bytes; a new master can be checked again. Both files bind to the master digest. The score command can also turn a tracker’s times into a pulse. The score builder reads it when analysing or loading a master, and attaches it only if the digest matches. Analysis runs off the station's main loop. The reader measures steadiness from nearby beats and audible support from nearby hits. It also prepares where the counted taps are played and picks widely spaced lead notes from the attacks. The default bell follows its counted cycle when the taps are played or their support is unknown. Otherwise it approaches each lead note, lands and settles. At a handover it leaves room between a counted stroke and a lead note. The sea and score inspector keep valid lifts and arc when optional tone, pulse, hits, or steps fail validation. The inspector names what it dropped. The score command rejects a malformed pulse that a maker supplies explicitly. Bodies, sky, weather and camera receive named drives, never raw bands or hits. The patch binds the music to those drives. Until it loads or when it is unavailable, the clock supplies the familiar live responses and leaves the Orchard release stripe at rest. The `default` table prefers prepared attacks and the score’s bass, air and energy, then falls back where a row has another source. Mid and slow atmosphere still lead with live sound. The `legacy` table uses live sound and leaves the bells free. With no steady pulse and no measured attacks, the bells swim freely on the default table. Without a steady pulse the school does not breathe with the bars. Audible support eases prepared taps, bars and strokes toward rest as their nearby attacks fall away. Without hit evidence, they ease back to full strength. A mark that already started keeps its strength. The school’s smaller music relay is different: hush can withhold a new call or ease an ongoing call’s glow and push toward rest; a visitor’s call still answers the visitor. The default puts the travelling wave and landmarks on the bar while it is played. When the counted beat is not played they can follow a lead note. Landmarks otherwise rest without a trusted bar; the travelling wave can also fall back to an actual attack. A lift's cue lets the table duck smaller answers, while the stroke and slow fields keep their own course. In the default and calm tables the Orchard's light stripe follows release rather than each kick. The default lets the school breathe across a bar, shifts the near dust with the song's bustle and lets the guide rise and sink with the register. These links follow only a prepared song, ease with its availability, hold on pause and rest under reduced motion. The table also supplies the migration spacing drive. The `calm` table leaves out breath, dust and guide height but keeps the default’s bar and release answers. The `busy` table restores the denser answers and lets a lift duck its fast accents. The `unison` table keeps the earlier denser, counted answers for comparison and shares a stroke without ducking. Both thin prepared events when nearby attacks fall away; `legacy` reads no prepared pulses.

The default and calm tables let three bodies follow the measured singer before using the live mid band. They know a gap is quiet only between consecutive measured lyric lines; unmeasured lines and the time around them are unknown. A line entry is also available to an authored patch. The voyage keeps its existing separate lyric-shaped highlight.

A table can leave a drive unlisted. It then rests at its declared value. A level row may take both steady levels and prepared events; a row's decay applies only when an event feeds it, and it uses recording time. Colour drives cannot use an event or accent, except for the named migration glow in the older looks; a motion pulse needs an actual timing source. An event drive keeps the age and rising count of the last event it emitted, even when it changes source. A landmark coming into view can show the remaining pulse without replaying it. The lift’s gathering gesture has priority over the school's breath, and taking the helm has priority over the music’s effect on height.

Direction lands on the rise the company found near the lift when the score has measured steps. Without one it uses the nearest trustworthy bar start within reach, then a nearby beat, then the lift's original time. It keeps the lift's identity when the moment moves. The approach keeps growing until that moment and hands off to the release without dropping the picture. The song can have just one crest, or none if no lift is strong enough with room on both sides. Lesser lifts get smaller answers. Both the live picture and the lab use the same gather, release, hush and crest-only peak. Hush lets the quick answers return after the big one, not with it.

The score can carry measured steps up and down in loudness. Cast uses the strongest nearby up step to place a rise; an entry cannot land before its sound begins. When no measured step is in reach, the previous placement applies. The strongest nearby down step places a fall, and a level that drops with no measured step has no fall. The inspector shows both directions. Cast finds the heartbeat from the pulse and the low hits of the score, and a score without either has none.

The score can also carry absolute levels for the same kick, low, presence and air bands the page hears live. They are different from the older bass and air shares. The band readings use the recording’s own sounding range, ignore very low hiss and keep nearly flat bands nearly still. A sounding flat band is neutral; a quiet slice in a sounding band is zero, and a band with no sounding slices is unknown. A flat overall contour is also unknown. Half-second readings join the centres of the measured intervals without stopping at each one. The separate band measurement cannot change the original score lanes. The original score is available first; the sea asks again briefly for the extra measurement while the song plays. If it is missing or invalid, the other readings still work. The default patch takes the mood's bass, air and loudness from the score first, so each follows the song's own range. It places them in the range the live signal covers, because the bodies were tuned there, and falls back to the live sound when the score lacks them. The mid band and the slow level still come from the live sound. The busy patch keeps the live sound first throughout.

The hand announces an act with one event. A [single table](../public/answer.js) chooses its sound and touch. The touch sound goes to the speakers without passing through the music analyser.

## One player

The page plays every song through one long-lived audio element. Listening builds no audio graph; only filming a moment does, because a graph cannot be taken back for the page. Without a graph, what a patch calls the live sound is read from the score's band levels at the element's position, so the world and the game keep their timing. With no score the world rests and the music plays on.

The [playback core](../public/playback.js) keeps what the listener wants apart from what the element does. Each load has its own generation, so a late event from an earlier song cannot end or start the next. A pause the listener did not ask for shows as interrupted. The page resumes it only when the system also reported an audio interruption at that moment, as a call does, and that interruption ends within two minutes. A lost headset reports none, so the song never comes back on the speaker by itself. Pause or Stop cancels a pending resume. A stall gets a bounded series of retries, then asks the listener. In a private queue, a song that cannot play, such as a removed or missing recording or one still stalled after those retries, gives way to the next one while the listener wants sound. A short run of such songs is tried, once each, and the run never falls back to the live station. The lock screen mirrors what the element does, never what is wanted. One tab sounds at a time, the offline player included.

A failure keeps the place. The first song to fail is remembered with its offset, and a lost connection in the middle of that song gets one more try there. Only that occurrence returns to that offset; a later song that fails is never retried at it. The place is the song's last real position, also while a stalled song reloads and the element reads zero until the recording loads again. If no later song plays, the page returns to that song and offset, paused, says so, and stores that place for a reopened page. Play then asks for the song again and returns to the offset, because a failed element does not fetch again on its own. That request is the one try: if it fails, the page asks again, with no retry and no second walk through the queue. A place the listener picks on that screen, with the seek bar, the lock screen or Back, is the place: the screen, the lock screen and the stored place show it, and Play goes there. A place picked after a successful retry also holds through the next drop. Pause while a later song is still loading shows the interrupted song and its place again, and a Play that the system starts on the element goes back there too. Pause, Next or a new queue cancels a pending fallback. A later song that does play, such as a saved copy, becomes the place. The run of later songs stays short, and the player does not look up which songs are saved, so a saved song further down the queue is reached only by Next. Another tab that starts sound pauses this one even while its song is loading, stalled or failed, so a pending retry or fallback cannot take the sound back, and that tab keeps the resume offer. The browser's report of being online decides none of this: a dead zone often reports online.

When a live song ends, the page starts the station's next recording at once from the last state it read, and the next read confirms it. A stale read waits for the station instead. A private queue plays, repeats and shuffles in the browser; its next song waits on nothing but its audio. A row plays that exact entry. On the live station, adding a song only builds a waiting queue: the station keeps playing until the listener starts the queue. A single replay, such as Back or a song from history, plays beside a waiting queue and never starts, reorders or empties it. A reopened page offers to resume a public queue where it stopped and plays nothing until asked. Only a tab where the listener acted on the queue updates that offer, and it stores only each song’s ID, title, length, a few tags and whether it has a cover. A resumed song asks the public catalog for its words and notes after it starts; until they arrive it is not called instrumental. Going live from the listener’s own queue clears the offer. Only audible seconds count as heard.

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

A heart is enough to put a recording in **Liked music**, newest first. The station owns the likes; the browser keeps a copy so a cold offline start shows the same list. The list of heard songs holds only recordings the player reports as audibly heard, never browsing or a preview, and it stays in this browser. Each collection can be played, shuffled, searched, saved as a playlist where it is not one, and used to start a station.

Where Downloads is available, the listener chooses which public recordings to keep in this browser or installed app, one at a time or by keeping a collection offline. One copy serves every reason, and the song says why it is here. A song the listener downloaded or kept is never released automatically. Only the shelf of heard songs rolls. Stopping a collection asks whether to keep or free the copies that only it was keeping, after checking every other reason. Automatic copies stay within the listener's limit, run one tab at a time and only while the app is open. When the browser names a metered connection or asks to save data, they wait for a better one or for a one-off consent that covers only the songs waiting then. When the browser can't say what the connection is, keeping a collection offline is consent enough. A collection's page says why a song is still missing. See [`createKeeper`](../public/downloads.js). Clearing storage or eviction can remove them. A song the listener removes while a rule wants it stays off this device until they choose Download for it. Only the two Remove confirmations record that choice; shelf rotation and clearing unfinished copies never do. Private recordings stay out. Offline playback never joins the station. A saved link opens just that recording. An offline playlist plays its downloaded songs in order.

Installing the app changes where it opens and can change which storage it sees. It cannot guarantee background playback. **Cast** sends live sound to a speaker. Direct audio casting needs the sender to hand off the next song. **Cast live TV** sends the live scene with music to a screen.

## Starting from a sound

**Start a station** is offered on any public recording, playlist and collection, and on a song made for one of the listener's own stations. One tap starts it, with **Undo**. A personal station is [the player's own queue](../public/stations.js), kept topped up by [the studio](../private-stations.js). Playing anything else ends it. A new station that has no song yet leaves the current music alone and takes over when a song ends.

The first station gives the browser a [private room](../private-access.js), held by a cookie. Only that room can list its stations, play their songs or start another station from one. A deleted station takes its songs with it, except those the listener liked. A recording that is neither public nor in that room is refused, and a playlist cannot grant access to one. The operator can link one browser to the original collection with [a one-use link](../scripts/pair-studio.sh).

The station keeps a [small set of musical cues](../sound-seed.js). These come from the recording notes. They describe what the producer asked for. The listener can hear whether the recording delivered it. The new station takes no source titles, lyrics, prompts, links or recording IDs. Its words, queue and songs stay out of the shared broadcast.

The live station and personal stations share [one recorder](../render-lane.js) and take turns. Only a listener who is hearing their station holds a turn, so a paused or closed tab costs nothing. [Library songs that suit the words, or sound like the songs it started from](../library-match.js), fill the time between new ones.

## When the studio takes a break

The graphics cards and the writer are sometimes needed for other work. [One switch](../maintenance.js) then lets the station play from what it has. It has an owner, a reason and an end, and it is a file on the station's disk that every copy of the station reads each time. So a restart changes nothing, and a forgotten break ends by itself, whatever the holder is doing then. The holder moves the end by turning it on again. Anyone else is refused and told who has it. [A model](../.agents/skills/verify-timeline-protocol/Break.tla) checks that "clear" stays true with two copies during a deploy, a crash or a lost request.

| State | What it means | What leads out of it |
| --- | --- | --- |
| Off | The studio works for whoever is listening. | Someone turns the switch. |
| Draining | Nothing new starts. A song under way finishes, with its cover and lyric timing. | The last answer arrives, or the time a lost request may still take runs out. |
| Clear | Nothing of the station's is open at the gateway or the hosted writer, and nothing can start. It says nothing about other users of the cards, a model that stays loaded, or the [TV picture](../scripts/tv.cjs), which is drawn elsewhere. | The holder ends the break, or its end comes. |

- Fresh songs air first. After them [`breakPicks`](../server.js) draws on every public recording: what suits the tuning, then what the room liked, and never one that aired a short while ago while another is left. Personal stations follow the same rule and turn to the nearest songs when the ones that suit are used up.
- A request is saved and says so in one line. Requests that replaced each other get one song each afterwards, in order. A writer or recorder that keeps failing has the same effect without the switch, and the studio tries again after longer and longer pauses.

## The game lab

The [game lab](../play/index.html) is a page of small phone games made to find out which ones feel good. It lives on the station's site at `/play/`. No page links to it and it asks search engines to stay away. It shares no code with the station's player. [The image](../scripts/radio/image.mjs) copies only the [files a phone may ask for](../play/files.mjs).

- There is one lab and three thin ways into it. [The desk](../play/kit/desk.mjs) holds every command: the [phone page](../play/app.mjs), the [command line and an agent](../play/agent.mjs) only pass commands on. Anything only the page could do would be a bug, and [the test](../play/play.test.mjs) looks for it.
- A game is rules, a picture, answers to events and a list of gestures worth trying, in one file. [`advance`](../play/kit/run.mjs) runs the rules at one fixed step, so the same seed and the same finger give the same match. [A browser with real touches](../play/page.test.mjs) and the bare rules must end on the same [`mark`](../play/kit/session.mjs). Browsers and phones round sines and powers differently, so the rules use [their own](../play/kit/maths.mjs). [Every stored demo](../play/tape.test.mjs) must still end on the mark stored with it, so a change of rules needs a new demo. The lab's own server plays each match from a phone again and notes whether it came out the same, beside how many frames a second the phone drew.
- One [simulated player](../play/kit/mind.mjs) plays every game. It copies the match, tries gestures in the copy and picks the best, so it needs no strategy written for it. Making it look less far or shake more tells which skill a game rewards; [`screen.mjs`](../play/screen.mjs) prints that.
- A long game is [a journey](../play/kit/journey.mjs): stages with a goal, a question between them that changes how the next is played, and a ladder of harder journeys. The match holds the question and a finger answers it, so a recording and an agent answer it too. A run put down half way is kept as its seed and finger, and is played back to carry on. It is also reported, as put down, so a run nobody picked up again is known. A game whose scoring changed takes the next [`edition`](../play/kit/desk.mjs). Its best, level and saved run then start again, and each report of a score says which edition it was. The old ones stay stored and are not shown. [The test](../play/journey.test.mjs) uses the smallest game that can have one.
- A game names the [numbers that shape it](../play/kit/run.mjs) with their limits, and nothing else can be changed from outside.
- An original stays only if playing well pays, playing badly ends, and [no mindless habit](../play/kit/tricks.mjs) such as fast tapping comes near good play. [A slow test](../play/fair.test.mjs) checks all three. It cannot say whether a game is fun; only a person can.
- Skill is not depth. [`depth.mjs`](../play/depth.mjs) plays one hand with different wishes: one weighs each choice, one takes whatever comes, one rushes, one hoards, and some love a single thing. A deep game pays the one that weighs, and [no fixed wish may match it](../play/depth.test.mjs). A game with no `players` has not been held to this. Swallow Me and Rubber or Lead have.
- One [fixed test](../play/bench.mjs) marks every long game against the same promises: planning pays, no piece is compulsory, winners differ, a run lasts, a careless player gets somewhere, and no blind habit does. Tune a game on its practice matches. Its held matches only accept or refuse a change. The test can show that a game is shallow. It cannot show that one is fun.
- [A second test](../play/battery.mjs) covers more of the same ground: whether hands and choices both count, whether practice pays, how much was luck, and whether any piece could be thrown away. A well-loved classic fails some of it and a weak game passes, so its marks may turn a game away and never crown one.
- [What people did](../play/fun.mjs) crowns one. It reads the kept matches for who started again at once, who came back, who walked away, what they said, and which of two games they chose when the page asked. A change made for fun is kept when this improves.
- The truest answer is a blind one. At `/play/#choose` a person plays two versions of one game as First and Second, then says which they would play again. [One list](../play/versions/pairs.mjs) holds the pairs, and the versions are ordinary rules files beside it. The desk settles by chance which is First and never says which is which. It keeps these runs apart from the real game's best, level and saved run. The records name the version of every run and choice. [The test](../play/choose.test.mjs) refuses a version that cannot run with the present kit.
- The site keeps each match as a seed and a finger, and each visit as short events in order, in [small, capped records](../play-records.js) under the data folder. It never plays one back itself, because the same process runs the radio. Reading the records back takes a key whose hash is in [the recorder of plays](../play-records.js). Anybody may ask how many people have played lately, and learns only that count, so a release can wait for them. [The lab's own server](../play/serve.mjs), for work on this computer, plays matches back and shows them.
- [The recorder](../play/kit/recorder.mjs) on the page only watches. It holds a random number for the phone and one for the visit, and nothing that names a person: no address, no typed text, no place. The first page says so in one line, and turning it off sends nothing more and forgets the phone's number. Events wait on the phone until the site has taken them, and go out behind a closing page. Whatever goes wrong in it, the game goes on without it. [A real browser](../play/closing.test.mjs) is closed, cut off and crashed to prove this.
- A recording names the exact rules it was played by. [`rulesFor`](../play/rules.mjs) finds them again in git, plays the match and compares the mark. A match that does not end on its mark is never shown as what happened.
- [The theatre](../play/theatre.mjs) tells a visit to somebody who was not there, shows any moment of it and gathers everybody who played one game. What happened and what it may have felt like stay apart, and [each guess gives its reason](../play/story.mjs). A visit can be sent by anybody, so a tool trusts nothing in one. At `/play/#watch` the holder of the key [watches a match](../play/kit/viewer.mjs) with the finger on it.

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
- A published asset key names one set of bytes, and a cache name holds one release. [The key record](../asset-keys.json) lists them and [its test](../assets.test.mjs) holds this.
- The page carries the styles of its first screen, so a stale or missing stylesheet still shows a working player. [The same test](../assets.test.mjs) holds this.
- Each status the server reports has exactly one home on the studio map. [The map's test](../studio-map.test.mjs) holds this.
- A changed script reaches a returning listener on their next load. The page's worker asks the network first and serves its stored copy only without a network or from a failing server. See [`respondWith`](../public/sw.js); [its test](../voyage.test.js) holds this.

## Where to find what this page leaves out

- The stages of the studio, in order: [the studio map](../public/studio/pipeline.mjs).
- Every number, limit and timeout: the code. This page names the symbol and never the value.
- How flight, schools and contact work: [the world architecture](../docs/world-architecture.md).
