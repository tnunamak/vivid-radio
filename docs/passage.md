# The crescent passage

A listener flying into the hollow city sees two schools fold toward the stone. At the musical release, the closer school breaks. A line of lit windows runs through the city and the other school banks as the light reaches it. A listener coming the other way sees the order reverse relative to their own position. Someone who turns away is free to miss it.

## Expect it to work because

The city already owns the hollow, contact surface, transform, low-detail visibility and materials. The score already places a sustained rise on the recording clock. Animating a single slice of the existing city gives the eye a fixed reference against which to read movement. A 2.4-second gap between banks should let a listener anticipate the second one. The key uncertainty is whether a listener can read that sequence in the full scene. Compare matched flights with sound before promotion.

## Contracts for the first rehearsal

- The score supplies age in seconds from the rise and strength. The front travels from local z = +18 at release to −18 at 3.6 seconds. It crosses +12 at 0.6 seconds, zero at 1.8 seconds and −12 at 3 seconds. Its half-width is 4.5 local units. Both banks sample the same band as the windows. Turning the camera, rescaling the city or boarding a whale cannot reverse it.
- The two arcs contract over the preceding 2.4 seconds. The schools fade in and out inside the cue. Their bodies leave the center clear. The front remains local to the city. Keep blue shadows. Separate the pearl and rose edges of the animals from the amber windows.
- Score time positions the front directly. A seek, pause, new airing or late join needs no queued triggers. Swimming at rest may continue during a pause. A missing score, a disabled encounter or reduced motion gives the original city. Live transients continue elsewhere. During a cue the front takes priority over the old camera-relative palace pulse. A room reaction keeps its local accent. Contacts and steering always win.
- One optional instanced draw, 48 animals on the lowest tier and 128 otherwise. No new textures, audio requests, meshes per animal or allocations per tick for individual animals. Reuse the city's transform and disposal path. The player and camera need no knowledge of the schools.

## Ownership and acceptance

One builder owns the school, one the palace materials and one the isolated rehearsal. The owner wires the score and host, checks both mouths and the interior, and integrates only tested changes. Keep the before, intended and mistimed cuts on the same recording, seed, viewport, path and tier. In the mistimed cut shift only the passage by 1.5 seconds. Blind the filenames and ask which sound initiated the first movement and what changed next. Include a quiet control. A shader compiling or a frame changing proves neither musical timing nor appeal.

Stop if the unscored scene changes, a camera or flight value drifts, the passage requires a second draw, or a missing optional asset prevents playback. If the shifted cut reads just as well, revisit timing or contrast. Defer shared encounter infrastructure until the second authored place reveals what it needs.

## Rehearsal

```sh
npm run world:passage
npm run world:verify
FPS=15 npm run world:cuts -- path/to/master.mp3 4 360x640
```

The last command starts at second 4 and renders 18 seconds. Choose a start about 11 seconds before a lift so the guided route reaches the city in time. Each run creates a new local directory with three anonymous movies and a separate answer key. The first cut supplies the exact same recorded spectrum to the other two. The comparator rejects any change to the camera, selected animal or flight. Timing samples include film capture overhead and cannot establish phone performance.

Use the three movies alone for review. Ask the reviewer to locate the musical change, describe the order and direction of movement, and identify the weakest cut before opening the key. If a reviewer uses only sound levels, record that limitation. The quiet control uses a recording with no detected rise. Every sample and saved image should agree between directed and unscored runs.

## First result

On *Listen to Us Now*, a reviewer using frame samples and a measured audio envelope ranked the synchronized version first with about 55% confidence. The reviewer described a similar sequence in the control. The city windows and small golden animals merged into one mass. This falls short of the creative goal. The next pass gives the schools a distinct outline and lets the surrounding district dim before the wave arrives. Repeat on another recording. Keep the camera and flight fixed. On *One More Song*, a 15-second stretch without a detected rise matched the unscored route at every display sample and in all three saved frames.

## Second rehearsal

The two groups now fold into arcs, with larger leaders and pearl edges. The district dims around them. On *Leave the Light Off*, the 18-second cut starts at 129.6 seconds. The measured rise is at 140.6 seconds. The three 360×640 movies at 15 fps have matching audio hashes and matching camera, flight, contact and beat samples. The three fixed viewpoints passed on both sides of the city and inside it. The whole isolated city uses 138,268 triangles on tier 0 and 143,228 on tier 2 during the cue. This is a desktop rehearsal. Phone frame pacing remains unmeasured.

**Decision.** Hold this version out of production. A second blinded reviewer using half-second frame samples and audio levels preferred the control without the new encounter, then the synchronized cut, then the delayed cut. They read the windows as the swarm and did not identify two groups. That rules out claiming a clear improvement from these tests. Neither review included listening in real time.

**Next cheapest test.** Freeze the guided view just outside the entrance. Render the existing animals against a plain dark field, then restore the static city, then restore the moving camera. Use a continuous two-second pre-roll and five seconds after the lift. Keep the same cue and animal transforms throughout. Ask a fresh viewer to point to the first and second groups in order. If the plain-field test fails, change spacing and silhouettes. If adding the city breaks the read, separate the arcs from the skyline in projection. If only movement breaks it, change where the encounter can occur along the route. Do not add another effect before identifying the failing step.

## Isolate a gesture

The guided flight through the city can hide an animation that works in a centered view. Record the real camera relative to a named object's parent, then use that pose in the rehearsal. The local lab is the only consumer of this observation. The station does not collect it.

```sh
OBSERVE=passageSchool FPS=15 npm run world:lab -- path/to/master.mp3 129.6 18 360x640 directed 2
npm run world:isolate -- path/to/report.json 140600 path/to/master.mp3
```

These times are for *Leave the Light Off*. For a different master, choose a lift in milliseconds from the report and include two seconds before it and five seconds after it. The optional audio file must match the decoded recording digest. The resulting seven-second movie shows three simultaneous views, from left to right.

1. The schools alone from the recorded entrance pose.
2. The same pose with city materials and lighting restored.
3. The city and schools from the moving guided camera.

All columns replay the production materials and the same animation times, music signals and cue. The city continues to animate in the fixed view. Other landmarks, the rider, foreground fading and the final screen effects are absent. Check the full flight separately. The measurement uses each bank's alternating instances in isolation against its own background. A changed pixel needs an RGB channel difference of at least 24 out of 255. Centers are the mean of those pixel positions, normalized from the top left. An empty contribution has no center. These measurements can locate an obstruction but cannot tell if the motion feels right.

### What the controlled flight exposed

The first reviewer read a single group even in the left column. At three seconds after the rise the moving view had lost the near school entirely. Keeping both banks together during the sweep exposed a second problem. Their visible centers were only 16 pixels apart at the handoff. The near school now dives below the answering arc as it follows the light through the bore. The two centers were 194 pixels apart in the 360×640 moving view at that instant. The groups contributed 6,514 and 10,056 pixels against the city in separate draws. This is evidence for one framing and one route. Recheck the full composition against a shifted cut before promotion.

In the full 18-second replay the low arc is visible below the rider. The bright flare behind the rider competes with the answer. The isolated result alone does not clear the release decision. Hold the route and music constant for the next comparison and vary the competing light.

### Light at the handoff

On the same 360×640 flight through *Leave the Light Off*, the surface crossed the first school and the bright sky obscured the reply. The rehearsal now projects both mouths of the city onto the surface and sky. The shade follows the score, falls away with distance and clears on a seek. It changes neither the route nor the animals. This is an art-directed mask, not a general shadow system.

To identify competing lights, set `LIGHT_FRAMES=155,174,204,222` on the 18-second, 15 fps replay starting at 129.6 seconds. Indices start at zero. The lab freezes each selected frame, hides one visible scene root at a time and counts pixels that fall below a mean RGB of 185 before post-processing. The report in `lights.json` ranks positive losses in equivalent white pixels. Sources can overlap, so their counts do not add up. Exclude these extra draws from timing comparisons.

| Frame | Omitted source | Pixels lost before | Pixels lost with shade |
| --- | --- | ---: | ---: |
| 174 | Surface | 15,297 | 522 |
| 204 | Sky | 12,290 | 72 |
| 222 | Sky | 20,059 | 1,120 |

The flight comparator matched. The median and 95th percentile draw counts remained 75 and 90. This measures competing light on one route. It cannot tell us whether a viewer sees two groups answer the music.

### Blind result after shading

One independent reviewer saw three unlabeled contact sheets at half-second intervals and knew the audio returned at 11 seconds. They identified the delayed version but chose the unscored version as timed. They saw the background ribbons arrive with the music. In the directed version they saw blue chevrons early, then a curl and white spiral. They did not identify animals answering each other. This was a still-frame judgment with supplied timing, not a listening test.

Keep this off air. The next experiment should change the action at the musical return. Let a single recognizable silhouette hold still through the approach, then turn across the current on the first attack. Let the distant group repeat that turn. Keep the background response identical in all cuts. Ask what moved first and what answered, before asking which cut felt timed. Do not add a wider lighting system on this evidence.

### Two leaders

A near ray waits through the approach, opens its wings at the attack and sweeps down the bore. A second ray starts the same turn 2.4 seconds later. Both are in the first two instances, so the low tier keeps the pair. The other animals stay dim until their leader moves.

Use the school control to ask whether the animals convey the timing on their own.

```sh
FPS=15 npm run world:cuts -- path/to/master.mp3 129.6 360x640 school 0f6f187
```

The directed take uses the real rig. The other takes give the school private copies of its cue inputs before drawing. One suppresses the school and one delays it 1.5 seconds. The city, sky and surface stay on the original clock. The comparison checks the camera and flight, the shared direction at each tick and the decoded soundtrack. Use the passage control to vary the whole encounter instead.

**Result.** A blind reviewer saw half-second contact sheets with the return time supplied. On *Leave the Light Off* they placed all three cuts correctly with low confidence. On *Nobody Told Me Morning* starting at 142.1 seconds they swapped the delayed and directed takes. They saw a glider but could not identify the answer. Both flights used the same route and deliberately placed the return 11 seconds into the clip. This tests two recordings, not two different approach angles. Keep the encounter off air. The next question is whether the moving foreground obscures the handoff even in continuous playback. Compare the existing full flight to the isolated moving view before editing.

**Change cost.** Starting at `0f6f187`, a second contributor changed only [the school](../public/passage-school.js) on the first implementation attempt. The owner changed the comparison tools. The city still takes at most five draws. Peak resources stayed at 84 geometries, four textures and 48 programs in both directed flights. Rendering the three films took about 63 and 49 seconds respectively on this machine. Input, cache and output token counts, the complete read set and hands-on time are unknown. This establishes that the edit stayed local. The creative review remains open and there is no like-for-like saving from which to estimate break-even.

**Quiet control.** On *One More Song* from 10 to 28 seconds, the directed, delayed and absent schools produced identical decoded video hashes. All three comparisons used identical audio within each set.
