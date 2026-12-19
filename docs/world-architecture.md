# Give each recording a world that can be rehearsed

A listener arrives halfway through a song. Something vast is about to wake. The listener should see the water draw inward before the sound hits, watch the nearest animals scatter first, and be free to turn away and see the same disturbance coming through the landscape. A friend on a slower phone hears the same song and encounters the same event from another direction.

**Decision** — Keep the web player, Three.js and WebGL as the working renderer. Put new shared musical decisions in strict, browser-independent TypeScript. Rehearse them offline against the actual scene. Replace one existing responsibility at a time, with an observable result and a way to turn it off. The client and lab share a fixed simulation clock and a read-only musical frame. The lab and the live player share the same prepared cues for sustained rises in energy.

## Why this is the first investment

The existing renderer has five recurring landmarks, district streaming, a floating origin, a procedural school, shader deformation, post-processing and reactive music analysis. Replacing the renderer would leave the hardest problems intact. The previous scene clock discarded time above 45 ms per frame. In a six-second turning test this left the 15 Hz endpoint about 15 world units away from the 60 Hz endpoint. The analyser only knows the past. The weather estimates section lengths from line counts. Flight now runs independently. The frame loop passes a completed flight pose and view intent to the chase camera. Picking and creative direction still rely on the rendered scene. The test suite can catch a broken route without detecting a boring one.

We can exploit an unusual advantage. The station already masters a complete recording before playing it. Score the master once. Rehearse a passage repeatedly at fixed audio positions, varying one decision. Carry those decisions into the listener only after both behavioral and creative review. A prepared score can anticipate a change even when the frame that would have triggered it was missed.

## What owns what

| Owner | Authoritative inputs and outputs | Forbidden coupling |
|---|---|---|
| Station | Recording identity, airing start, shared events and votes | Per-frame scene data or an individual camera |
| Analysis | Final audio bytes → versioned score in integer milliseconds, provenance and confidence by feature | Inventing a chorus from an energy change or relying on today's gateway |
| Direction | Score, playback position, eventually a sparse shared event log → a few time-bounded phenomena | GPU, wall time, pilot mutation, drawing individual particles |
| Simulation | Seeded places, player commands, interactions and physical state → positions, velocities and contact events | Camera pose as a force, renderer culling as a gameplay rule |
| View | Local selection, intent, accessibility, visibility and budget → framing, animation, sound-reactive detail and rendering | Changing an event's identity or deciding a song transition |
| Lab | Saved inputs, controlled clock, camera path and capture → comparable observations | Network side effects, separate copies of production shaders |

The implemented path is **PCM → score → direction → presentation policy → existing renderer**. Only the new modules have the strict isolation rules. The frame loop still owns input mapping, pitch sampling, camera smoothing and presentation. A fixed playback sample does not reconstruct a particular history of swimming.

### Three kinds of time

1. **Recording time** locates a cue. Use decoded audio position. A pause freezes it. A seek evaluates the destination directly. Crossing a long gap must never replay every missed effect. At a recording change, reject an old score. Repeating the same master can reuse the score.
2. **Airing time** identifies a shared occasion. Key social events by recording and server start, ordered by sequence. A replay stays private. Rejoining a live airing should reconstruct active events by age. Do not broadcast a seek as a new reaction.
3. **Local simulation time** advances bodies. The browser now takes 60 simulation steps per second, with at most four updates before a draw. It discards excess time after stalls, resets the accumulator when visibility changes and skips a draw when no tick is due. High-refresh displays currently present at most 60 world frames per second. Consider interpolating view poses only if measured judder warrants it. Checkpoint the selected creature, mode, position, orientation, velocities, joints, region seeds and input cursor. Rebase the origin for every body atomically. The UI can still use wall time for idle handoff.

For each migrated subsystem, make its inputs immutable at the boundary. Inside a hot loop, use owned typed arrays or double buffers and stable indices. Avoid allocating a frozen object per agent. Keep the current streaming and instancing until a representative workload shows where they break.

### Flight and contact

[The pilot](../public/pilot.js) owns steering, coasting, hover, thrust, the offset during a change of rider, landmark placement and solid contacts. It uses the [vector and rotation operations](../world/pilot-math.d.ts) from Three without a scene or camera. [The view](../public/voyage.js) consumes the computed positions. It can hide a landmark, animate its surface or move the eye without changing a collision. Aim comes from the input command.

Each tick first steers toward the last known city opening, then advances the swimmer, places landmarks and resolves contact. Keep the placement origin separate from the corrected position. A snapshot during a collision must reproduce the city target on the very next tick.

Run `node --test scripts/world/pilot.test.mjs` without a browser. [The crossing tape](../scripts/world/crossing.json) starts just before the sun, changes course, rides the moth and whale and releases the rider. The test restores fresh pilots before and after impacts and during both transfers. It compares the next state at every step. The caller provides time, commands, stroke and bass. Pilot checkpoints do not capture the camera, departure animations, social activity or the separate swimmer and flock states.

### Migrating schools

[The migration simulation](../public/flock.js) advances three ribbons of 60 groups. Each group stores displacement and velocity relative to its moving path. A passing pilot or visitor pushes groups apart. Adjacent groups transmit the disturbance through damped springs. A change of periodic cell clears that local wake. Reduced motion clears it too.

[The renderer](../public/migration.js) uses each pose for twelve small animals. Six rays read the same poses at selected points along the ribbons. The low tier draws fewer animals while keeping the same simulation. This is steering with soft separation. Individual fins can overlap.

### Physical school and visual rigs

The [school simulation](../public/swimmers.js) owns relative position, velocity, stroke phase, size, contact response, transfer offset and the state of a neighbour-to-neighbour signal. It has no DOM or Three dependency. [The adapter](../public/shoal.js) instantiates logical swimmers, applies poses and eases visual orientations. An archive entry or listener arriving or leaving explicitly spawns or retires a slot. Drawing fewer rigs on a slow device does not remove neighbours. Recycled slots start with fresh motion.

Change anatomy, shading, trail deformation and local light in [the jellyfish rig](../public/jellyfish.js). It reads a pose and owns the materials for the entire animal. Change the camera, input, framing and composition in [the world](../public/world.js). The player passes live playback values through getters at mount time. The lab supplies a separate clock and input stream through the same entry point. The isolation tests check for accidental reads of undeclared player variables in either script.

A strong onset after a quiet interval or a group reaction can start a local call. A swimmer that receives it lights up, kicks away and passes it to close neighbours. Recovery stops loops. A wide gap stops propagation. The pilot has right of way and reduced motion clears the response. This is a local effect of the shared signal. People who have flown to different positions need not see identical chains.

The school snapshot includes a transfer in progress and the way the followed swimmer was last going. It leaves out a neighbour signal in flight and the timing of the lead's solo stroke, so a restore in the middle of either does not replay it. Tests round-trip through JSON, compare subsequent contacts and transfer to another swimmer. The caller still owns the origin, velocity, music input and command stream. This checkpoint does not cover terrain, camera, moth, whale or the whole flight. At the current population cap of 34, all-pairs separation has at most 561 pairs. Profile a spatial index before substantially increasing that cap.

## The dimensions to scale

Each row states a concrete failure case to add when taking on that work. These are design constraints and proposed checks, not a claim that every system exists.

| Dimension | Mechanism | Proof before expanding |
|---|---|---|
| Musical range | Separate measured transients, phrase candidates, silence, vocals and learned annotations. Record method and confidence. | Percussion-free, heavily compressed, sparse, live-tempo and instrumental songs. Abstain when uncertain. |
| Emotional range | Author a small number of distinct dramatic arcs. Give each event preparation, change, aftermath and recovery. | Blindly match music to two plausible edits. Try the wrong song and a time shift. |
| Simultaneous effects | One dominant event per region, capped secondary activity, channel priorities, energy and exposure limits. | Overlap a chorus, crowd wave, collision and transition. Preserve silhouette and readable lyrics. |
| Environments and scale | Stable region IDs, local physical rules, distinct silhouettes and transition zones. Derive independent seeds per feature. | Return from all six directions and cross corners. Adding one species must not move a city. |
| Traversal and memory | Bounded nearby cells, coarse distant silhouettes, hysteresis, sparse changes separate from generated terrain. | Long travel, reverse and revisit. Track resident buffers, pop-in and memory slope. |
| Species and population | Separate species behavior, body mechanics and skin. Spatial neighborhoods for interactive actors, instanced distant crowds. | Grow population 10×. Count neighbors and active actors. A creature behind the camera can still affect a nearby swimmer. |
| Animation | Body-space propulsion, turn limits, articulated delay, shared deformation and cheaper distant poses. | Film reversal, rest, mounting and release at multiple frame rates. Match travel to heading and stroke. |
| Ecology | Intent, perception and consequences persist across individual animations. Model one feeding or sheltering loop first. | Follow one actor and explain what it seeks, avoids and changes after contact. |
| Forces and collisions | Explicit solid, permeable, hazard and purely decorative volumes. Use fields for currents and swept tests for fast motion. | High speed at a thin wall, glancing contact, crossing a portal, approach from behind. |
| Lighting and materials | Shared key light, local emission, compositing convention and bounded occlusion. | Same subject in dark and bright regions, close and far, bloom off and on. |
| Cinematography | Director suggests framing. Manual input wins. Autopilot resumes from the current position. | Turn away during a reveal. No teleport, stolen controls, forced roll or lost subject. |
| Social scale | Shared event IDs and timestamps. Optional sparse pose snapshots for nearby active visitors only. | Late join, reconnect, duplicate, missing packet, replay and no opt-in. A crowded room cannot allocate unbounded effects. |
| Input and accessibility | Keyboard, pointer, touch and remote map to semantic commands. Reduced motion has a quiet alternative. | Same action across inputs. No camera kick, flashes or motion-dependent navigation in quiet mode. |
| Device range and TV | Separate resolution, geometry, overdraw, shadow and post budgets. Degrade decorations first. | Sustained phone thermals, desktop, integrated GPU and TV encoder. Preserve event identity at every tier. |
| Reliability and cost | Prepare once per master with bounded work and versioned caches. Keep sound independent of rendering. | No score, corrupt score, context loss, offline cache, no audience and unavailable GPU. Playback must survive. |
| Authoring and teams | Small contracts, fixed fixtures, explicit seeds and comparable captures. | A worker can add a controlled variation without editing the transport, changing other seeds or forking the scene. |

## Stack choices and reversal criteria

- **Three.js WebGL today.** Keep r160 pinned for the comparison baseline. Upgrade WebGLRenderer independently with matched angles, shader warnings treated as failures, material and color checks, context loss, offline caching and TV capture. A dependency upgrade and a backend migration need separate evidence.
- **Three WebGPU and TSL as the first competing renderer.** [Three's guide](https://threejs.org/manual/pages/webgpurenderer) documents a WebGL 2 fallback, but the current custom ShaderMaterial code needs a port. Benchmark a difficult transparent animal, the instanced flock and the bloom composite together. Require visual parity and either a material sustained improvement on constrained devices or an otherwise infeasible effect. Include fallback and shader compilation.
- **PlayCanvas as the challenger.** Its [shader interface](https://api.playcanvas.com/engine/interfaces/ShaderDesc.html) can translate GLSL on WebGPU. Test it if material conversion dominates. It does not carry over Three's scene graph, uniforms or pass setup. Switching to another full engine, including Babylon.js, needs an identified capability that pays for migration and ongoing maintenance.
- **Rust/Wasm for a measured kernel.** A language change cannot remove fragment overdraw. If a CPU stage repeatedly exceeds budget, first check algorithmic cost, allocations and locality. Compare a typed-array JavaScript version, a worker with batched transfers and then a Wasm implementation with the same inputs. Measure total latency, startup and memory. [Rapier](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) is a candidate for demanding rigid contacts. [Worker patterns](https://web.dev/articles/webassembly-performance-patterns-for-web-apps) separate scheduling from language choice.
- **Native or streamed worlds** would need a separate product decision. A link anyone can open, a single shared audio stream and cheap local rendering are part of the experience. No per-listener video rendering service is assumed.

Examples worth borrowing include [Bruno Simon's ordered physics, view, instancing and render phases](https://github.com/brunosimon/folio-2025), [Run Rob Run's shared deformation and selective response](https://tympanus.net/codrops/2026/08/20/run-rob-run-building-a-music-reactive-goo-with-three-js-and-webgpu/) and [an audio visualizer's separate live and export paths](https://discourse.threejs.org/t/audio-reactive-3d-visualizer-three-js-web-audio-api-with-in-browser-mp4-export/92234). These document feasible techniques. None establishes performance on our devices.

## Working lab

Run from the repository root after `npm ci` with FFmpeg and Chrome. Set `CHROME_PATH` if needed. The build emits under ignored `runtime/world/core`. The station container needs no TypeScript runtime.

```sh
npm test
npm run world:verify
npm run world:lab -- path/to/song.mp3 auto 6 390x844 base 2 17
npm run world:lab -- path/to/song.mp3 auto 6 390x844 directed 2 17
FILM=1 npm run world:lab -- path/to/song.mp3 12.7 6 1920x1080 directed 2 17
```

Arguments are file, start in seconds or auto, length in whole seconds (1–60), viewport, base/directed/live/reduced or the [passage comparison modes](passage.md), tier (0–3) and seed. Auto starts up to 2.4 seconds before the strongest sustained rise. With no rise it starts at zero. The seed controls lab randomness, not the authored layout. The scene starts from its opening route with up to one second of preroll. The song can be sampled at any position. Reconstructing an earlier free flight requires the proposed checkpoints. The fixture supplies audio without lyrics, tags or live crowd input.

Each run writes a report with score, cue, presentation values, position, beat count, draw counts and timings. Profiles save three frames. Film mode saves every frame and an MP4 with audio. Keep capture runs out of performance comparisons. Settings identify output folders and a repeat overwrites that run. Use a fresh WORLD_OUTPUT directory to preserve a comparison. GPU queries use [disjoint timers](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) when available. A missing measurement is unknown. CPU update includes audio sampling and scene updates. Submission includes renderer calls and possible waiting. GPU commands may overlap CPU work. Do not add these percentiles or infer FPS from an offline run.

### Record an input sequence and replay it

The fixture in [turn.json](../scripts/world/turn.json) presses the same keys as a listener. Times are integer milliseconds relative to the clip, rounded forward to the next tick. The fixture sprints, turns, climbs and comes to a stop. Supply an ordered command list or a recorded report. Replay validates the recording digest, time range, seed, sample count and signal values before opening Chrome.

```sh
COMMANDS=scripts/world/turn.json FPS=15 npm run world:lab -- path/to/song.mp3 12.7 6
REPLAY=path/to/report.json FPS=60 FILM=1 npm run world:lab -- path/to/song.mp3 12.7 6
```

For a local mouse or touch recording, run the first command and interact with the canvas when it starts moving. The window runs the isolated scene with recorded signals and no audible playback. It closes at the end of the clip. The destination must be new. Use the same start, duration, viewport, recording and seed for the next command. Substitute the report paths printed by each run.

```sh
CAPTURE=runtime/ride.json npm run world:lab -- path/to/song.mp3 1 40 640x360 directed 0
COMMANDS=runtime/ride.json FPS=15 npm run world:lab -- path/to/song.mp3 1 40 640x360 directed 0
REPLAY=path/to/first/report.json FPS=60 npm run world:lab -- path/to/song.mp3 1 40 640x360 directed 0
node scripts/world/compare.mjs path/to/first/report.json path/to/second/report.json
npm run world:gestures
```

The recorder keeps canvas pointer gestures, wheel, flight keys, release and blur. It excludes text, listener identity and location. The lab can also schedule a synthetic station update with an airing number and an anonymous archive number. Zero removes the archive entry. Replaying a tap runs the normal raycast. The selected subject and its projected position are observations. A reused archive or listener slot gets a new local identity.

The gesture check builds its own audio. A 40-second portrait flight and a six-second landscape flight each run at 15, 30 and 60 fps. The comparator checks shared ticks, uses a component tolerance of 0.00001 for camera and flight values, and reports the five preceding inputs on a mismatch. A deliberately displaced tap must fail at tick 73. This checks the controlled scene. A real phone may render a different pose just before a finger lands.

The lab samples the recording at 60 Hz with Web Audio. The tape stores per-tick bands, transient envelopes, pitch and recording time, including preroll. Report frames describe creative cues at 60 Hz after preroll. Samples describe displayed frames at 15, 20, 30 or 60 Hz. Match by tick. A replay reads the saved tape and commands instead of analysing the spectrum again. It deliberately recomputes the direction, so the same flight can compare two edits. The source audio remains necessary for identity, score analysis and film sound.

The normal player reads the latest available spectrum once per drawn frame. Catch-up ticks hold the same bands and consume an attack only once. A new airing, seek backwards or jump over 400 ms clears accumulated musical history. Each tick publishes a frozen snapshot shared by the environment, animals, dome and weather. Local gestures and social waves remain local inputs. Two live browsers can sample different transients. Exact cross-device locks would require prepared or transmitted signals and a common command history.

### Resume or branch a flight

Use a checkpoint when you need to keep the exact approach, change a decision and see the first consequence. Use ordinary replay to compare different renderers, frame rates or edits that change the approach.

```sh
COMMANDS=scripts/world/turn.json FPS=15 CHECKPOINT_MS=2400 npm run world:lab -- path/to/song.mp3 1 6 320x512 directed 0
npm run world:resume -- path/to/report.json
npm run world:resume -- path/to/report.json path/to/tail.json
npm run world:checkpoints
```

The first command saves a turn in progress. The checkpoint time must land on a displayed frame and leave at least one more frame. The second uses only the saved report and local renderer. It rebuilds the scene from tick zero, then checks every displayed sample from the checkpoint through the end. It compares the input cursor, selected creature, projected pick targets, camera, contacts, musical signals and a SHA-256 digest of the actual framebuffer. The report also binds the original inputs and expected continuation to a digest to catch accidental edits.

The third command replaces all later commands. A tail is a JSON array of events with absolute clip times strictly after the checkpoint. For example, to stop turning while continuing forward, supply `[{"atMs":2450,"code":"ArrowLeft","down":false}]`. Already held inputs remain held until released. The new report records the source digest and the first differing tick, time and fields under `summary.continuation`. The original report stays intact.

The last command creates a synthetic master, saves a two-finger pinch, removes the master and opens two fresh browsers. One continues unchanged. The other changes the movement of a held finger and cancels the gesture. Both must reproduce the checkpoint. A damaged digest must fail before rendering.

The lab records `summary.continuation.reconstructionMs` from the first displayed sample through the verified boundary. This excludes browser startup, preroll and the remaining continuation. On a desktop RTX 3090, a 60-second 320×512 live-direction replay at tier 0 and 15 fps reached 54 seconds in 2,691 ms. All 90 samples from that boundary through the end matched, including the pixels. This is fast enough for offline rehearsal on this host. Keep reconstruction until a real editing task needs faster access.

This is a local reconstruction of a recorded flight with up to 60 seconds of inputs plus preroll. Cost increases with the amount of history. It does not serialize a browser heap, copy GPU resources or resume a live listener session. Exact pixel checks assume the same renderer and driver. Framebuffer reads add overhead, so keep them out of performance measurements. Use the master with ordinary replay for sound in an exported film.

### Prepared cues on air

[Mastering](../recording-score.js) reuses the mono samples from the audio check. Each score carries the SHA-256 of the decoded recording and a format version. The station keeps up to 256 small scores in memory. It looks them up by immutable song ID, filename, size and modification time. A restart empties the cache. One older recording can be decoded at a time. Concurrent requests for that song share the work. Other misses use live sound alone for that play.

[The client](../world/live.mts) loads the score separately when playback begins and discards superseded responses. For 2.4 seconds before a rise, the flock draws together and the light recedes. The light opens first and the flock spreads over the next 4.8 seconds. Free flight retains camera control. Reduced motion skips this direction. Use the lab's `live` variant to test the client through intercepted module and score requests. The lab supplies the recording, so this check needs no station.

Docker builds the modules. For a source checkout, run `npm run world:build` before starting the station. Set `WORLD_SCORES=0` on the server to disable preparation and delivery. Audio and the real-time detector remain available.

### Evidence and limits

- The pure core rejects wrong recordings, invalid time, overlapping lifts and ambient imports. Tests exercise frame gaps, backwards seeks, manual camera priority and reduced motion. The import guard catches common mistakes, not adversarial code.
- The synthetic check renders 1,710 frames across nine runs. The live loader must reproduce the lab’s neutral frame, release frame and flight path with experimental landmarks disabled. The eclipse and passage must each change the image at the rise without changing the flight. The turn is recorded at 15 fps and replayed at 60 fps. All 90 common samples must match on tick, mode, position, velocity, yaw, beat count and number of responding swimmers. It compares the actual route and cue schedule, verifies no translation in quiet mode, tests a neutral frame and a changed frame, and bounds submissions. It uses the same renderer via an optional host at the composition root. Live uses the browser scheduler.
- Five retained masters yielded 10, 12, 3, 8 and 0 sustained rises. The estimator compares trimmed 2.0 s and 1.4 s energy windows at 100 ms intervals. The thresholds are experimental. No claim about chorus or emotional accuracy follows.
- Before the fixed-step migration, a six-second passage of Listen to Us Now starting at 12.7 s, with a rise at 15.1 s, produced identical midpoint PNG hashes across repeat profile and film runs on Chrome 159 / RTX 3090. The two final portrait directed profiles had p95 update 0.5–0.7 ms. GPU timing varied across runs. TV viewport rendering was internally capped at 1838×1034. This establishes neither a phone budget nor a resolution bottleneck.
- Before changing backends, profile at least three matched runs per device with the same clip, route, tier and no recording. Include sustained real-time playback, dropped frames, input latency, shader hitches, draw counts, memory growth, context recovery and thermal decay. Target 60 Hz on capable devices and stable 30 Hz on the lower tier. The corresponding full frame budgets are 16.7 and 33.3 ms. An offline profile cannot certify either.

## Foundation delivery plan

### Where to resume after a context reset

As of 14 December 2026, the priority is to make ambitious work repeatable by a small team. Preserve the feeling of independently swimming through an endless, living world where you can see what the music causes. Keep the shared station playing while the visuals change. Use the numbered acceptance checks below to decide what is finished.

- **Shipped through `9f0313b`.** Recorded gestures and camera isolation have matched-flight evidence. The [gesture check](../scripts/world/gesture-check.mjs) covers a cancelled gesture, a disappearing target, idle handback and a deliberately misplaced tap. Wheel zoom and idle handback are already wired into the player. Check for a regression before rebuilding them. The local checkpoint test below covers reconstruction across held gestures. The whale trial did not establish a cost saving.
- **Local experiments.** The [crescent rehearsal](passage.md) separates animals, scenery and camera motion. The [eclipse](#the-second-encounter) tests the same musical signal with a different silhouette and lighting. Neither is enabled on air.
- **Next decision.** The [two-leader trial](passage.md#two-leaders) isolated the animals from the lighting. One reviewer picked the timing on one of two songs. Test whether the gesture survives the moving foreground in continuous playback before changing more shaders. Keep the camera free. Keep architectural decisions and integration with the owner.

### Capability checkpoints

| Capability | Evidence so far | What would change the assessment |
| --- | --- | --- |
| Deterministic simulation and flight | Shipped. Controlled routes match across display rates. | Keep the common-tick checks on each change. |
| Independent camera and controls | Shipped. Gesture and framing checks cover handoffs and cancellation. | Keep the camera out of contact and region decisions. |
| Creature animation and physical interactions | The [reuse check](../scripts/world/rig-reuse.test.mjs) covers turns, a live answer and three handoffs. Removing the reset leaks drag or trail on frame one. Solid deflection has separate tests. | Check interaction readability during an actual encounter. |
| Musical analysis and anticipation | Shipped. Recording time drives a prepared score with a live fallback. | Keep timing tests for seeks, repeated airings and missing scores. |
| Reproducible audiovisual experiments | Working locally. Matched inputs, three blind cuts and resource reports. | Require matched controls for new creative claims. |
| Music-directed encounters | Two prototypes. Their images change on cue. | Independent viewers can identify the intended musical cause across unfamiliar recordings. |
| Procedural world authoring | Stable cell coordinates and independent visual variation. | A second contributor changed the school in one file. Generality across other changes and cost through creative acceptance remain open. |
| Scalable lighting and rendering | Local occlusion and a reused lighting pass. | Show two competing events can yield to one another within a measured frame budget. |
| Complete simulation checkpoints | A bounded lab flight can resume or branch mid-gesture. The original continuation must match frame by frame on the same renderer. | A 54-second prefix took 2.69 seconds in the lab. Live tab recovery remains separate. |
| Device performance and resource budgets | A 60-second desktop flight held resource counts steady over five sector widths. | Sustain the target on representative devices while checking audio, heat, lifecycle changes and input response. |

**Finish line.** An artist can make a new musical encounter, fly through it from either side, replay a problematic moment and tell whether it improved the experience. A second contributor can vary the encounter without touching playback, flight, the renderer loop or unrelated scenery. Stop general infrastructure work when those two changes are routine.

Keep the current Three.js renderer, strict simulation checks, 60 Hz clock, audio analysis and flight lab. The pilot and school already resume together during creature transfers. Use the existing station and recordings for the work below. Each numbered section is a separately reviewable change. Start measuring device cost and the cost of making changes before the first one.

### Throughout — measure the cost of a change

Treat the effort to make a correct, reviewed change as an architectural outcome. Start with the next real edit. Follow [Giles Edwards-Alexander’s experiment](https://martinfowler.com/articles/exploring-gen-ai/refactoring-economic-benefit.html) by holding the requested change constant across revisions. His reported 83% reduction in input tokens came from one task. It is not a savings target for this project.

**Default practice.** Before a substantial extraction, write down one likely follow-up edit, its acceptance check and the behaviors that must stay fixed. Save the baseline revision. When implementing real work, record which files the worker actually needed to read, which production files changed, and what took retries or owner intervention. Reuse existing task and test records. No extra model run on routine changes.

**First comparison.** Before moving camera logic, try “Give a followed whale more room ahead while it turns.” Hold the recording, input tape, viewport and scoring rule fixed. Check projected space in front of the whale, preserve the jellyfish framing and match flight and contacts. Repeat the same brief on the extracted camera with a fresh worker. Use the same model, effort, tools, starting context and cache conditions where possible. Keep trial patches out of the baseline. Use a second, unseen edit such as adjusting pinch response to check whether the design generalizes.

**Decide on the evidence.** Both attempts must pass the same correctness and visual checks. Include discovery, implementation, review, failed attempts, repairs and verification. Record metered input, cached input and output separately, elapsed time and hands-on time. Mark missing counters unknown. A smaller file, a smaller diff or a faster failed attempt cannot establish savings. Compare like units and keep free-worker time distinct from paid quota. For noisy or mismatched runs, report the uncertainty. Repeat only when it could change a costly decision.

**Investment rule.** If a refactor is justified by savings, estimate break-even as one-time cost divided by measured savings per comparable change. Compare that count with the number of such edits we actually expect. If there is no demonstrated saving, justify the work separately by a concrete correctness risk or a blocked capability, or defer it. Turn a confirmed recurring mistake into a cheap automated check. Avoid making token counts or file lengths a CI gate.

**First record.** At `15ff4d4`, the answering wave crossed several sections of the 3,523-line player page. At `220e0c0`, the rig occupied 298 lines in its own module. The wave shipped in `8460e75` with one production file and two verification files changed. Six images and 270 flight samples matched across the extraction. Only the later revision received the implemented wave. The independent follow-up trace was unavailable. This establishes isolation and behavior preservation. The economic result is unknown.

**Whale trial.** A 40-second landscape ride at 640×360, tier 0 and 15 fps starts at second 1 of *Listen to Us Now*. Tap (443, 89) at 27 seconds into the clip, then swim forward and turn in opposite directions. The goal was 8–12% extra space on the right while turning and recentering within a second. On the recording clock, sample 32.7–33.1 and 36.1–36.5 seconds. Measure horizontal displacement as −50 times the projected center's normalized x coordinate. The original trial reached 0.82–3.69% and 0.38–3.28%. After isolation the second trial reached 10.63% and 10.18% and recentered at both checks. Flight and contacts matched, as did the guided school camera. Neither change shipped. In the second trial the offset could linger during a rider switch. It needed edits in two files and a retry during concurrent edits. The worker account changed and comparable metering was unavailable. This supports the framing approach on this route. It does not show lower cost or general visual quality.

### 1. Reproduce what the listener did

**Implemented in [the lab](../scripts/world/lab.mjs).** Version 2 records a local touch or mouse session. Retain the existing keyboard tapes. Include input time and order, viewport, pointer identity and cancellation, wheel deltas, seed, recording digest and airing changes. Record the selected animal and resulting actions as observations. Replaying a tap must exercise picking, so an incorrect hit cannot pass by replaying the expected animal ID.

[Gesture handling](../public/world.js) takes input time from the live browser or replay. Preserve the differences between elapsed idle time, simulation ticks and song position. Use stable creature identities across pooled slot reuse. Keep captures local and omit listener identifiers, location and request text.

**Pass when** one command can replay tap to follow, turn, pinch, switch rider, release and idle handback. Include a cancelled gesture and a target that disappears. At 15, 30 and 60 fps with identical recorded inputs, compare selected identity, control mode, flight pose, contacts and music events at common ticks. Report the first differing tick and the preceding inputs. Run separate portrait and landscape fixtures. Deliberately change a tap or threshold and show that the test catches it.

### 2. Make the camera a consumer of the flight

[View intent](../public/look.js) owns orbit, zoom, inertia and guided return. The flight reads aim before the camera follows. [Chase framing](../public/chase.js) reads the completed pose, subject identity, encounter, motion preferences and view intent. It returns the attention weight for foreground fading. The scene owns the subject's materials and visibility. The browser still picks against the displayed scene. The existing stream updates the camera matrix each simulation step. The recorded turn agreed across draw rates, so keep that path until a failing example warrants a change.

**Evidence.** Four routes from the replay work covered a two-turn whale ride, a guided school and two touch flights. After isolation, 960 display samples agreed on common fields and 12 saved frames matched byte for byte. The older school sample lacked the airing field, so the comparison supplied its known initial airing of 1. A separate test serializes the two camera modules mid-turn and checks each subsequent pose through a subject switch. The [checkpoint check](#resume-or-branch-a-flight) also reconstructs the input cursor, simulation clock and picking state in a fresh browser.

**Pass when** the same controlled flight produces equivalent framing at common ticks within a documented screen-space tolerance. Verify the animal stays visible, the heading leaves space ahead, a handoff has no one-frame jump, and manual control wins immediately. Save and restore during a turn with the input cursor, clock state and target identity. For effects with long histories, allow a bounded warm-up from the tape. Avoid serializing GPU objects.

### 3. Make the music legible in one place

**[First rehearsal](passage.md).** As a phrase builds, a school tightens around a dark arch. On the release, the nearest animals bank away. Light follows their path along the arch, then reaches a distant school. Approaching from behind reveals the same moving front. The player can swim through it or leave. The arch is an art hypothesis and can use an existing landmark.

Use the existing score for anticipation and the live detector for small accents. Give this encounter one world-space origin, a start on the recording clock, a bounded lifetime and a deterministic seed. Share the same position and phase across movement and shading. Give social reactions a local secondary accent. Define what yields if a collision, reaction and song transition overlap. Keep camera changes optional. Delay a general event framework until a second encounter exposes what is common.

**Pass when** a late join, seek, repeated airing, paused replay, missing score and reduced motion all have explicit outcomes. Compare the intended cut with an unscored cut and a time-shifted cut on unfamiliar recordings, including a quiet passage. Randomize labels for independent review. Ask what triggered the movement and what it changed. If the shifted version works equally well, revise the direction before adding effects.

### 4. Prove that adding content stays cheap

Use a second, contrasting encounter to expose coupling. Give it an independent feature seed, stable region identity, declared contact surfaces, a low-detail form and an explicit retirement path. Keep region generation independent of visit order. Make the authoring loop produce matched clips, timing summaries and a list of changed production files from one command.

**Pass when** the second encounter can be changed locally. Revisit from all six directions and across a corner. Verify that unrelated landmarks keep their positions, hidden actors retain their physical effects, recycled slots inherit no wake and resident buffers plateau. Use the change-cost procedure above to compare the same variation on both revisions. Treat the second encounter as a separate test of generality.

#### The second encounter

The orrery moves a moon across a fixed approach axis, dims the corona and sends a wave through the brass rings. Side views reveal the orbit. The lowest tier keeps the eclipse and skips the long ring wave. The solid is still the four-unit star. The moon, rings and light are decorative. A single resident rig follows the nearest cell. The next update replaces all cue values, including on a null cue. It creates no per-visit objects.

The cell coordinates identify the region. Keep the old linear seed only for legacy placement. Two different cells can share it. A separate mix of the three coordinates and the site index chooses the direction of the reveal. Changing this parameter belongs in [the orrery](../public/orrery.js). The [region tests](../scripts/world/regions.test.mjs) include a pair with identical legacy placement seeds and check the flight without any renderer.

```sh
npm run world:eclipse -- 0e9a4de
FPS=15 npm run world:cuts -- path/to/master.mp3 137.6 320x512 eclipse 0e9a4de
```

The optional revision on the first command compares quiet frames against the original shader. Seven viewpoints cover the approach, opposite side, lateral views, poles and a diagonal. The second command uses the timing of *Leave the Light Off*. For another recording, start about three seconds before a rise. Use the three films alone for review. The private key records the comparison revision, changed production paths, elapsed render time and first, peak and final resource counts. Render time excludes the contributor's effort. The initial integration changed four production files. A subsequent change to the orbit and the ring wave stayed in the orrery file. This establishes locality on this example. A controlled cost comparison remains open.

### In parallel — protect playback and device headroom

Run `npm run world:endurance` for a repeatable residency check. It drives a 60-second tier-zero flight at 15 sampled frames per second. It requires at least two sector widths of travel, a scored cue and a draw on every sample. The last ten seconds must stay within the peak counts from seconds 30–50. On an RTX 3090 the first run travelled 1,129 units and both intervals peaked at 90 geometries, four textures and 54 programs. Those are object counts, not bytes or a phone frame-rate guarantee.

Use the same short route for fast comparisons. Also run a sustained tour on representative hardware before raising the default cost. Separate simulation, analyser, GPU and capture timing. Track slow frames, dropped ticks, input delay, resource growth and audio continuity through resizing, backgrounding, context loss and track changes. Compare live onsets with the offline recording. Test private replay, muted playback, TV capture and return to live. A missing visual module or score must leave audio usable.

Aim for 60 fps on capable hardware and stable 30 fps on the constrained tier. Establish real baselines before setting regression thresholds. Lower optional drawing cost first. Never remove a solid or change a creature's identity to meet a frame budget. Keep a rollback switch for new direction and a known-good fallback for failed rendering.

### Decisions that need evidence

- Try a worker or WASM only after profiling identifies CPU work whose savings survive transfer and synchronization costs.
- Compare WebGPU or another engine only against a specific blocked effect or measured GPU bottleneck. Include fallback cost and image quality.
- Add a spatial index when measured neighbour cost warrants it. Add persistent score storage when archive misses warrant it.
- Defer general physics, a full entity framework, a visual editor, synchronized multiplayer and a model-training project. None is required to prove the first two encounters.
