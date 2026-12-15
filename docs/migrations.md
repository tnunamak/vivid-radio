# Musical migrations

A recording supplies the timing. The stretch of space the listener has reached supplies the direction and scale. The player can keep flying, turn back to find the source, or ignore the event.

## Authoring a response

1. [Score](../world/score.mts) compares sustained changes on the decoded recording. It also checks for a new upper register at roughly constant volume. An isolated drum or brief fill should not start a migration. Each retained cue has an optional [texture](../world/phrasing.mts) measured on both sides of its onset. Older scores use neutral defaults.
2. [Arrangement](../world/migration.mts) runs once when a score is selected. It compares each rise with the recording's strongest rise and the following one. Adjacent rises may get only the resident response. Bass weight favours architecture. Brilliance and sharper attacks favour animals. They can overlap. The seeded variation affects the balance without determining the sound.
3. The same module evaluates anticipation, release and presence at the current audio time. The timing window is bounded by the existing score contract. No timers or queued callbacks need to catch up after a seek. The renderer samples this result at the fixed simulation tick.
4. [Crossing](../public/crossing.js) places the event once in front of the swimmer's course, with a regional offset. Never read the camera to steer it. The absolute anchor stays still as the floating origin moves. Joining late gives the current phase at a locally chosen anchor. Listeners share the music and phase, not a synchronized multiplayer position.
5. The same expanding front reaches the sky, buildings, schools, jellyfish and drifting lights. A group reaction strengthens the edge. Only unpiloted swimmers receive its impulse. The pilot, collisions and camera retain authority.

To add a new response, first decide which measured change it expresses and what should stay quiet. Give it a bounded weight in the arrangement. Use the crossing's scene-space center and axis, radius, variation, age in seconds, strength, gather, release and presence. A null event must hide the response immediately. Allocate once, vary detail through instance counts and keep the defining silhouette at tier zero. Do not add another track clock, listener service or random sequence. Keep the two-draw ceiling by sharing a batch or allocating a voice to an alternative form.

## Rehearsal

Run from the repository root with local masters. The score and flight are generated locally.

```sh
npm run world:migrations -- path/to/first.mp3 path/to/second.mp3
ENCOUNTER=migration npm run world:gestures
ENCOUNTER=migration npm run world:checkpoints
ENCOUNTER=migration npm run world:endurance
ENCOUNTER=migration FPS=30 FILM=1 npm run world:lab -- path/to/master.mp3 0 30 450x800 candidate 2
```

The collection check alternates graphics tiers and orientations, steers every third approach, and compares the real score loader with an identical flight using the previous lighting and reaction paths. It measures changed pixels and extra draws. A camera change fails the comparison. Coverage alone cannot establish musical preference. For blind comparisons use `npm run world:cuts -- FILE START 360x640 migration BASE` and the existing offline review kit.

The HTML attribute `data-encounter="migration"` selects the new score policy. Remove it to suppress migrations and retain the ordinary spectrum and score. Keep shell versions together on upgrades. Missing scores and reduced motion suppress the event. The browser never needs the original PCM to select the responses.

## First local rehearsal

The two forms in [choir.js](../public/choir.js) share a folded grid. Attacks change the delay between swimmers and the shape of the vault. At one extreme, the ribs follow a spiral. At the other, they open in opposing ranks. The region and the recording change the angle and banking. The player can fly through either translucent form. Neither is a new solid.

The collection run identified 54 rises across 17 distinct local masters. It rendered one six-second interval per recording twice, with the same input and the migration enabled or disabled. Six approaches used steering. Every pair matched on flight, camera, contact, timing and selected subject. The count of glowing neighbours can differ because the current moves them. Ordinary replay comparisons still check that count. The recording without a qualifying rise gave an identical sampled image. On the other 16 the changed area at the sampled instant ranged from 29% to 79%, including indirect lighting.

The two new batches used at most two direct draws. The peak difference for the entire scene was six draws. The one-minute tier-zero run ended at the warmed peaks of 91 geometries, four textures and 55 programs. These are desktop rehearsal results. They do not establish sustained phone performance, listener preference or how long the two forms will stay surprising. The score still uses a bounded 7.2-second window per rise, and a track without a qualifying rise retains the ordinary continuous world.

## Where the listener looks

The beat counter records every detected attack. Use it for timing. For attention, use the accent from [the music clock](../public/world-clock.js). It compares an attack with the recent attacks and the space since the last one, then decays between beats. Equally loud, closely spaced beats settle into the background. This leaves room for a stronger attack or the first note after a rest. A local accent, an approaching migration and a deliberate tap have separate sources.

The pilot expresses the accent inside its bell. An invisible wave carries that attack's original weight to the other animals and to the surfaces it reaches. The pilot ignores its own outgoing wave. A deliberate tap can still send a visible ripple. When adding a new reaction, pick a receiver and consider whether the listener already sees the cause. Avoid another overlay at the point of origin.

The ribbed passages also work on recordings without large rises. Their structure comes from their three-dimensional address. Twist, reach, orientation and spacing vary across cells. Each rib samples a different moment from the last five seconds of sound. Bass changes radius, midrange changes openness, upper frequencies rotate the sides and recent accents travel through the engraving. A change of song leaves the place intact while the stored sound changes.

## Windflower gardens

A flower is a place a swimmer can approach. [The field](../public/bloom.js) uses a tilted three-dimensional grid, independent of the tour and the camera. Each corner supplies a permanent shape, position and preference for bass or midrange. The visible shape fades to zero before its slot changes hands. Returning recreates the same plant. Nectar and visits only persist while its cell is resident.

Each simulation tick has a fixed order.

1. The flower takes energy from its preferred band and responds to nearby bodies, arriving waves and feeding during the previous tick.
2. [The school](../public/flock.js) curves toward open flowers. Visits drain nectar. A full group breaks away and carries fading gold on its wings. Crossing a recycling boundary clears that colour.
3. [The bell](../public/jellyfish.js) samples the nearby light field. A surface facing the flower picks up its colour. [The flower renderer](../public/anemone.js) draws the whole neighbourhood with one instanced mesh. It has no independent event clock.

Flowers are permeable, like the migrating sails. They never change the user's course. To add a new local response, sample this field at a receiver's position. Keep state and motion out of visibility and camera tests. Keep the light on the receiving surface.

Run `node --test scripts/world/bloom.test.mjs` for spatial stability, light direction, feeding, and reuse. The recorded dive in [windflowers.json](../scripts/world/windflowers.json) is an ordinary keyboard flight. Replay it with a local recording at least 32 seconds long.

```sh
COMMANDS=scripts/world/windflowers.json ENCOUNTER=migration FPS=30 FILM=1 npm run world:lab -- path/to/master.mp3 14 18 540x960 candidate 2
```

## A whole song

The [contour](../world/arc.mts) stores four bytes of measurements per half second before JSON encoding. The renderer uses changes in level and pitch-class balance. It compares a short local window with up to eight seconds ahead and ten seconds behind. The passage narrows before a rise, then opens and warms as the sound falls away. A measured vocal line sends colour along the school. Gaps in lyric timing stay quiet.

The arrangement can give one interior rise a whale. It ranks substantial rises by contrast, attack and low-frequency weight. It reserves room on either side and can leave a song without a visitor. The visitor uses the existing selectable whale. Taking the controls overrides its route, even after the music moves on. The choreography never steers the camera. A listener who turns away can miss it.

Two local rehearsals exercise different time scales.

- Run `npm run world:onset` to compare an isolated kick with a replay that removes only the beat and kick signals. At 60 fps, at least eight pixels must differ by 24 channel levels within 80 ms of onset. This measures rendered frames on the lab clock. Speaker and display latency require a device.
- Run `npm run world:expedition -- path/to/master.mp3` to fly for five minutes with turns on all three axes. The lab checks position continuity, travel and resource peaks during the final minute. It loops a short recording and keeps the report and sample frames in the output directory.

## Composing an unfamiliar view

The composition pass runs after the chase camera settles. Each landmark contributes according to its angular size and direction. Nearby forms that fill the same view share the light. The ridden animal keeps its own exposure. A musical build makes the surrounding layers quieter. No part of this calculation moves a creature or changes a camera pose.

Give a landmark a radius and an emission colour beside its builder in [voyage.js](../public/voyage.js). The radius also bounds its visibility. Its world position colours the haze and the bell, even when the source is just outside the frame. Keep illumination independent of frustum culling. The [dome](../public/world.js) and the [bell](../public/jellyfish.js) receive the same set of lights.

For decorative surfaces, use `atmosphere(p)` in the shared vertex shader to make layers recede around the swimmer. Keep important silhouettes and controls independent of that attenuation. Compare a guided flight, a manual turn and a quiet stretch on the same recording before changing these weights.
