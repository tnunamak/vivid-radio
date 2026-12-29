# Glossary

One word for one idea. Each word links to the code that defines it. When the code and this page disagree about a name, the test fails. Change one to match the other.

## On the air

| Word | Meaning | Defined in |
| --- | --- | --- |
| Station | The one public broadcast. Every listener gets the same answer from it. | [`/api/state`](../server.js) |
| Tuning | A listener's note about what a station should play. Retuning the live station changes the music for everyone tuned in. A private tuning stays in its room. | [`/api/retune`](../server.js) |
| Route | One of the sounds a tuning asks for. The station takes turns so that no requested sound is starved. | [`chooseRoute`](../rotation.js) |
| Recording | One finished song: the mastered audio and the facts of how it was made. | [`producerVersion`](../server.js) |
| Airing | One playing of a recording on the shared clock. Its start time is the same for everyone. | [`startedAt`](../server.js) |
| Queue | Recordings that are finished and waiting to air. The studio has a live refill threshold and may stock more while nobody listens; archive backups are separate. | [`queueTarget`](../server.js) |
| Encore | A recording the room liked that returns to the air. | [`encore`](../server.js) |
| Library | Where a listener searches public recordings, finds likes and plays songs again. | [`jamLibrary`](../public/library.js) |
| Playlist | An ordered selection of public recordings saved in this browser. Each song appears once. | [`openPlaylists`](../public/collection.js) |
| Reference list | A named set of song credits a listener can draw on in a shared request. | [`/api/listeners`](../server.js) |

## The room

| Word | Meaning | Defined in |
| --- | --- | --- |
| Listener | One browser. It names itself with a random identity that it keeps. | [`jamListener`](../public/index.html) |
| Room | The listeners who are present, and what they do together. | [`createRoom`](../room.js) |
| Reaction | A feeling a listener sends to the room at a moment in the song. There is a fixed, small set of kinds. | [`KINDS`](../room.js) |
| Skip vote | A listener's vote to end the airing. The votes needed grow with the room. | [`skipVotes`](../skip-votes.js) |
| Like | A listener's mark on a recording. The count is public. | [`/api/likes`](../catalog.js) |
| Moment | A second of a recording where listeners reacted. The room's moments stay with the recording. | [`momentsFor`](../room.js) |
| Share | A link to one recording that keeps working after the recording leaves rotation. | [`installMoments`](../moments.js) |
| Flag | The country a listener chose to show. Nothing shows unless they choose. | [`X-Jam-Country`](../public/index.html) |

## The studio

| Word | Meaning | Defined in |
| --- | --- | --- |
| Studio | Everything that turns a tuning into a recording. The studio map names each stage. | [`stages`](../public/studio/pipeline.mjs) |
| Director | The part that reads a tuning and decides what to make. | [`interpret`](../director.js) |
| Master | The final audio of a recording. Everything a listener hears or sees comes from it. | [`masterAudio`](../mastering.js) |
| Line | The requests that wait for a song, in turn. | [`createLine`](../line.js) |
| Break | A time when the studio starts nothing new and the station plays from what it has. | [`createMaintenance`](../maintenance.js) |
| Evidence | What the studio saves about how a recording was made, so a result can be traced to its cause. | [`saveEvidence`](../studio-evidence.js) |
| Private station | A station with its own tuning and queue, available only in its private room. | [`createStations`](../private-stations.js) |

## The music as the world reads it

| Word | Meaning | Defined in |
| --- | --- | --- |
| Score | The analysis of a master, made once before the recording airs. | [`Score`](../world/score.mts) |
| Lift | A sustained change in energy, or a sustained move out of the bass. It is not a chorus label. | [`Lift`](../world/score.mts) |
| Texture | The character of the sound at a lift: weight, brilliance, attack and contrast. | [`Texture`](../world/phrasing.mts) |
| Arc | A slow trace of the recording's level, air share, harmonic change and spark. | [`readArc`](../world/arc.mts) |
| Tone | Optional slow readings of bass share and harmonic register. Register is not the melody. | [`readTone`](../world/arc.mts) |
| Band level | The measured level of kick, low, presence or air in the same bands the page hears live. It is not the older bass or air share. | [`BandLevels`](../world/arc.mts) |
| Pulse | An outside measurement of the beats and bar starts in a master. Steadiness and audible support are separate readings, not stored labels. | [`Pulse`](../world/pulse.mts) |
| Hits | Attacks below about a hundred and fifty hertz or from about three hundred to three thousand hertz. The hit detector cannot hear above four thousand hertz; the separate level measurement includes an air band above that. Strength ranks attacks within one range of one recording, not across ranges or songs. | [`Hits`](../world/hits.mts) |
| Steps | Measured times where loudness rises or falls and holds across its neighbours. An optional part of the score. | [`Steps`](../world/steps.mts) |
| Played beat | The counted taps have enough audible attacks near them. It takes a sustained change for the reading to switch. | [`playedTaps`](../world/reading.mts) |
| Lead note | A strong attack far enough from the next to give a bell time to approach, land and settle. | [`leadNotes`](../world/reading.mts) |
| Voice | Strength of a measured lyric line as it is sung, rising and easing at its edges. Only a gap between consecutive measured lines counts as silence; elsewhere the level is unknown. A measured line entry can feed a separate event. | [`voiceReader`](../world/reading.mts) |
| Cast | The reading that chooses who leads and how strongly the whole picture answers at a moment in the song. | [`Cast`](../world/cast.mts) |
| Lead | The part the listener can follow at this moment: voice, played pulse or line. Nothing leads when there is no known part. | [`Lead`](../world/cast.mts) |
| Soloist | The body that lets the viewer hear the lead part in its movement. When the played pulse leads, it strokes on the counted beat nearest the rate a person would tap. | [`soloist.arrive`](../world/patch.mts) |
| Presence | Size of the answer, measured against this song's own loud point. Silence rests and a missing measure is unknown. It draws in before a rise, opens as the rise lands, and holds through a pause. It stays open until a measured fall and closes with it. A silence with no measured stop is eased into ahead of time. It sets the light of the frame and the light the lead throws into the water round it. A kick flares that light for a moment. The slow contour of the song only colours the frame. | [`cast`](../world/cast.mts) |
| Temper | A song's character as a whole. Drive is how hard it pushes: hits, onsets and tempo. Tone is a bright top against a heavy bass. A beat that wanders gives no tempo, and a measure the score lacks pulls toward the middle. Each sits at one half for a typical song of the library and is unknown when the score cannot say. | [`temper`](../world/temper.mts) |
| Rise | Where the picture opens: a place where the song's own level steps up and stays up, or where sound enters out of a silence. A measured climb in loudness close by sets the landing. When a pickup or a lower first stage sounds first, the landing is the climb where the song arrives at its level. Without a measured climb, a step up is set on a prepared moment or bar close to it, and an entry on its first hit. Its size is the size of the step, and an entry steps up from nothing. Steps close together count as one rise, but an entry keeps its own landing. | [`risesOf`](../world/cast.mts) |
| Fall | Where the picture closes: a place where the song's own level steps down and stays down, or where the sound stops. Only a measured drop in loudness close by makes a fall, so a slow fade has none. A stop is never set after its silence begins. Steps down close together count as one fall, but a stop keeps its own. | [`fallsOf`](../world/cast.mts) |
| Heartbeat | The low hit that lands on a tapped beat, at its strength within this song. A beat or two without one, between two that have one, is carried more softly, so a running beat does not stumble. A longer gap is a rest, and so is a beat in silence. The song's drive sets how hard it lands. | [`heartbeatOf`](../world/cast.mts) |
| Place | A section marked at its start; a section of a kind already heard is a return. | [`cast`](../world/cast.mts) |
| Reading | What the score says at a position in the recording: nearby events and levels relative to that recording. Missing levels are unknown, not silence. A sounding flat band is neutral; silence in that band is zero. A band with no sounding slices or a flat overall contour is unknown. Half-second samples join at their window centres. Register holds through silence. At the edges, a regular phase uses the nearest gap and holds at zero or one beyond it. A bar phase needs a run of regular starts. The reader leaves an already regular report alone; it fills omissions and ignores isolated starts in a noisy report, and follows a later sustained phase change. Without a trustworthy bar phase, taps still work. | [`Reading`](../world/reading.mts) |
| Direction | The step from a score and a playback position to a cue. Only audio time positions a shared event. | [`direction`](../world/direction.mts) |
| Cue | The nearby lift, its original identity, and how far playback is from its staged moment. The table gets four amounts: gather, release, hush and peak. | [`Cue`](../world/direction.mts) |
| Moment | Where the picture answers a lift. With measured steps it is the rise the company found near the lift, so the camera, the light and the open frame land together. Otherwise it is a nearby trustworthy bar start, else a nearby beat, else the lift's original time. A moment never moves into its neighbour's window. | [`momentsFor`](../world/direction.mts) |
| Crest | The strongest lift with enough force and room for the largest answer. Ties go to the earlier lift; a song can have no crest. | [`arrange`](../world/migration.mts) |
| Cue weight | How much of the picture's answer a lift gets. The crest gets the full answer; the others use a bounded share of the strongest lift's force. This is not the weight of a sound's texture. | [`arrange`](../world/migration.mts) |
| Hush | How far the quick answers step back. It grows with the approach, holds through the beginning of the release, then fades. | [`present`](../world/direction.mts) |
| Audible support | Nearby attacks agreeing with the measured taps. Weak support makes a prepared pulse weaker without removing an event. Missing support is unknown, not silence. | [\`carried\`](../world/reading.mts) |
| Duck | A patch row yielding some of its strength, level or lock to the lift's hush. The hush and gather do not duck themselves. | [\`rest.duck\`](../world/patch.mts) |
| Busy | The denser patch for comparison. It preserves the earlier answers, ducks fast accents around lifts and thins prepared pulses when nearby attacks fall away. | [\`BUSY\`](../world/patch.mts) |
| Music frame | The named drives and timing the bodies receive at each step. Raw live bands and hits stay outside this frame. | [`createMusicFrame`](../public/world-clock.js) |
| Patch | A checked table of links from named sources to the drives the bodies publish. The first available source in a row feeds that drive. | [`Patch`](../world/table.mts) |
| Drive | A named handle a body can use, with a rest value when nothing drives it. | [`Drive`](../world/table.mts) |
| Source | A named musical signal a patch can use. A source can come from the score, live sound, a cue or a game, and can be absent. | [The patch](../world/table.mts) |
| Event | A moment in the music, such as a tap, an attack or a lift. The drive carries a rising count and the age of the last one it emitted. | [The patch](../world/table.mts) |
| Level | A continuous musical value, such as bass share. A missing reading is unknown. Without an available source, a drive holds its declared rest value. | [The patch](../world/table.mts) |
| Cycle | A repeating position in the music used to aim a stroke or let the school breathe. It can span a tap or a longer pattern. | [`cycle`](../world/table.mts) |
| Weather | One treatment of the whole world for one song: mood, palette and light. It changes as a slow dissolve. | [`createWeather`](../public/weather.js) |

## The world

| Word | Meaning | Defined in |
| --- | --- | --- |
| World | The place a listener flies through. The sea is the default world. | [`createVoyage`](../public/voyage.js) |
| Orchard | The second world. It is calm and composed where the sea is wild. | [`createSunOrchard`](../public/orchard.js) |
| Seed | A number that fixes the geography of a world. It never changes what the room hears. | [`seed`](../public/orchard.js) |
| Landmark | A large fixed thing in the sea that a listener can find again. | [`landmarks`](../public/voyage.js) |
| Mount | A creature a listener can ride. | [`mounts`](../public/voyage.js) |
| Pilot | The listener's body in the world: steering, thrust, coasting and contact. | [`createPilot`](../public/pilot.js) |
| School | The jellyfish that swim with the listener. Each one stands for a past recording, or for a person whose playlist was added to the station's taste. A recording with more likes swims larger. By presence, more of it keeps the followed swimmer company as the song fills, and each song gives every swimmer a new place. | [`createSwimmers`](../public/swimmers.js) |
| Last Light | The game. A crowd of jellies, a closing dark, one left lit. | [`createLastLight`](../public/last-light/game.mjs) |
| Light | A jelly's health, weight and visibility in Last Light, all at once. | [`heft`](../public/last-light/rules.mjs) |
| Gift | A change to one moment of play in Last Light. Three grow together in a bloom, and you take one. | [`GIFTS`](../public/last-light/gifts.mjs) |
| Heat | How long something has been whirled in Last Light: cold, warm, hot, white hot. It sets speed and harm. | [`warmth`](../public/last-light/rules.mjs) |
| Pair | Two gifts that add a third effect when one jelly holds both. | [`PAIRS`](../public/last-light/gifts.mjs) |
| Cue | The word beside your jelly in Last Light that names the next move while it can be made. | [`cue`](../public/last-light/teach.mjs) |
| Swell | Five seconds in Last Light, set off by a lift in the song, when whirls heat faster. | [`createMatch`](../public/last-light/rules.mjs) |
| Rival | A jelly in Last Light played by the computer. It sees and reacts like a player and gets no extra light. | [`createRival`](../public/last-light/rivals.mjs) |
| Ingredient | A creature, growth, place, effect or skin of the new sea that is written as data and judged before anybody sees it. | [`check`](../public/sea/kit-check.js) |
| Migration | Ribbons of animals that cross the world and part around a pilot. | [`createMigration`](../public/migration.js) |
| Composition | A plan for a scene made before it is drawn: one focus, a witness of scale, light, shadow and empty space. | [`compose`](../world/composition.mts) |
| Tier | The level of detail a device draws at. A lower tier draws less and simulates the same. | [`fixedTier`](../public/world.js) |
| Lab | The offline rehearsal of the world against a real recording, on a controlled clock. | [`world:lab`](../package.json) |
