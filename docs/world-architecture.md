# Give each recording a world that can be rehearsed

A listener arrives halfway through a song. Something vast is about to wake. The listener should see the water draw inward before the sound hits, watch the nearest animals scatter first, and be free to turn away and see the same disturbance coming through the landscape. A friend on a slower phone hears the same song and encounters the same event from another direction.

**Decision** — Keep the web player, Three.js and WebGL as the working renderer. Put new shared musical decisions in strict, browser-independent TypeScript. Rehearse them offline against the actual scene. Replace one existing responsibility at a time, with an observable result and a way to turn it off. The client and lab share a fixed simulation clock and a read-only musical frame. The lab and the live player share the same prepared cues for sustained rises in energy.

## Why this is the first investment

The existing renderer has five recurring landmarks, district streaming, a floating origin, a procedural school, shader deformation, post-processing and reactive music analysis. Replacing the renderer would leave the hardest problems intact. The previous scene clock discarded time above 45 ms per frame. In a six-second turning test this left the 15 Hz endpoint about 15 world units away from the 60 Hz endpoint. The analyser only knows the past. The weather estimates section lengths from line counts. The camera, flight integration and creative direction share mutable state. The test suite can catch a broken route without detecting a boring one.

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
3. **Local simulation time** advances bodies. The browser now takes 60 simulation steps per second, with at most four updates before a draw. It discards excess time after stalls, resets the accumulator when visibility changes and skips a draw when no tick is due. High-refresh displays currently present at most 60 world frames per second. A future pilot extraction can interpolate view poses between steps. Checkpoint the selected creature, mode, position, orientation, velocities, joints, region seeds and input cursor. Rebase the origin for every body atomically. The UI can still use wall time for idle handoff.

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

The school snapshot includes a transfer in progress. Tests round-trip through JSON, compare subsequent contacts and transfer to another swimmer. The caller still owns the origin, velocity, music input and command stream. This checkpoint does not cover terrain, camera, moth, whale or the whole flight. At the current population cap of 34, all-pairs separation has at most 561 pairs. Profile a spatial index before substantially increasing that cap.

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

Arguments are file, start in seconds or auto, length in whole seconds (1–60), viewport, base/directed/live/reduced, tier (0–3) and seed. Auto starts up to 2.4 seconds before the strongest sustained rise. With no rise it starts at zero. The seed controls lab randomness, not the authored layout. The scene starts from its opening route with up to one second of preroll. The song can be sampled at any position. Reconstructing an earlier free flight requires the proposed checkpoints. The fixture supplies audio without lyrics, tags or live crowd input.

Each run writes a report with score, cue, presentation values, position, beat count, draw counts and timings. Profiles save three frames. Film mode saves every frame and an MP4 with audio. Keep capture runs out of performance comparisons. Settings identify output folders and a repeat overwrites that run. Use a fresh WORLD_OUTPUT directory to preserve a comparison. GPU queries use [disjoint timers](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) when available. A missing measurement is unknown. CPU update includes audio sampling and scene updates. Submission includes renderer calls and possible waiting. GPU commands may overlap CPU work. Do not add these percentiles or infer FPS from an offline run.

### Record an input sequence and replay it

The fixture in [turn.json](../scripts/world/turn.json) presses the same keys as a listener. Times are integer milliseconds relative to the clip, rounded forward to the next tick. The fixture sprints, turns, climbs and comes to a stop. Supply an ordered command list or a recorded report. Replay validates the recording digest, time range, seed, sample count and signal values before opening Chrome.

```sh
COMMANDS=scripts/world/turn.json FPS=15 npm run world:lab -- path/to/song.mp3 12.7 6
REPLAY=path/to/report.json FPS=60 FILM=1 npm run world:lab -- path/to/song.mp3 12.7 6
```

The lab samples the recording at 60 Hz with Web Audio. The tape stores per-tick bands, transient envelopes, pitch and recording time, including preroll. Report frames describe creative cues at 60 Hz after preroll. Samples describe displayed frames at 15, 20, 30 or 60 Hz. Match by tick. A replay reads the saved tape and commands instead of analysing the spectrum again. It deliberately recomputes the direction, so the same flight can compare two edits. The source audio remains necessary for identity, score analysis and film sound.

The normal player reads the latest available spectrum once per drawn frame. Catch-up ticks hold the same bands and consume an attack only once. A new airing, seek backwards or jump over 400 ms clears accumulated musical history. Each tick publishes a frozen snapshot shared by the environment, animals, dome and weather. Local gestures and social waves remain local inputs. Two live browsers can sample different transients. Exact cross-device locks would require prepared or transmitted signals and a common command history.

### Prepared cues on air

[Mastering](../recording-score.js) reuses the mono samples from the audio check. Each score carries the SHA-256 of the decoded recording and a format version. The station keeps up to 256 small scores in memory. It looks them up by immutable song ID, filename, size and modification time. A restart empties the cache. One older recording can be decoded at a time. Concurrent requests for that song share the work. Other misses use live sound alone for that play.

[The client](../world/live.mts) loads the score separately when playback begins and discards superseded responses. For 2.4 seconds before a rise, the flock draws together and the light recedes. The light opens first and the flock spreads over the next 4.8 seconds. Free flight retains camera control. Reduced motion skips this direction. Use the lab's `live` variant to test the client through intercepted module and score requests. The lab supplies the recording, so this check needs no station.

Docker builds the modules. For a source checkout, run `npm run world:build` before starting the station. Set `WORLD_SCORES=0` on the server to disable preparation and delivery. Audio and the real-time detector remain available.

### Evidence and limits

- The pure core rejects wrong recordings, invalid time, overlapping lifts and ambient imports. Tests exercise frame gaps, backwards seeks, manual camera priority and reduced motion. The import guard catches common mistakes, not adversarial code.
- The synthetic check renders 1,350 frames across seven runs. The live loader must reproduce the lab’s neutral frame, release frame and flight path. The turn is recorded at 15 fps and replayed at 60 fps. All 90 common samples must match on tick, mode, position, velocity, yaw, beat count and number of responding swimmers. It compares the actual route and cue schedule, verifies no translation in quiet mode, tests a neutral frame and a changed frame, and bounds submissions. It uses the same renderer via an optional host at the composition root. Live uses the browser scheduler.
- Five retained masters yielded 10, 12, 3, 8 and 0 sustained rises. The estimator compares trimmed 2.0 s and 1.4 s energy windows at 100 ms intervals. The thresholds are experimental. No claim about chorus or emotional accuracy follows.
- Before the fixed-step migration, a six-second passage of Listen to Us Now starting at 12.7 s, with a rise at 15.1 s, produced identical midpoint PNG hashes across repeat profile and film runs on Chrome 159 / RTX 3090. The two final portrait directed profiles had p95 update 0.5–0.7 ms. GPU timing varied across runs. TV viewport rendering was internally capped at 1838×1034. This establishes neither a phone budget nor a resolution bottleneck.
- Before changing backends, profile at least three matched runs per device with the same clip, route, tier and no recording. Include sustained real-time playback, dropped frames, input latency, shader hitches, draw counts, memory growth, context recovery and thermal decay. Target 60 Hz on capable devices and stable 30 Hz on the lower tier. The corresponding full frame budgets are 16.7 and 33.3 ms. An offline profile cannot certify either.

## Promotion order

1. The read-only per-tick music frame and recorded keyboard replay are in place. Measure sustained catch-up cost on target hardware and compare live transients against offline analysis. The lab excludes analysis from its scene timing.
2. The combined pilot and school rehearsal restores during jellyfish and whale transfers and compares every subsequent step, including a musical response and a solid contact. The next gap is replaying view selection and camera motion through those transfers with the browser input tape.
3. Build one authored encounter in which the same field changes animal decisions, local material response and distant motion. Verify the encounter from behind, in manual flight and with reduced motion. Compare side by side with an undirected edit and a deliberately mistimed edit on held-out songs.
4. Measure archive misses before adding a persistent score cache. Use the recording digest and analysis version for cross-restart reuse.

A technical pass permits a creative review. For promotion, an independent viewer should be able to point to what caused the event, what changed afterward and where they wanted to go next. If a shuffled soundtrack works just as well, the direction needs another pass.
