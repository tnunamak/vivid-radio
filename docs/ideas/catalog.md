# Jellyfish Jam idea catalog

Every idea, request, suggestion and complaint found in the project's history that could
become a change to radio.vivid.fish. 1282 rows after merging duplicates.
Compiled 2026-12-18.

**Sources.** The two founding threads (Dec 12), all 363 of Tim's messages in the main
Jellyfish Jam thread with the agent's final reply to each (Dec 12 to Dec 18), and the
repo's docs as they stood on Dec 18.

**How far to trust it.** Small models read the history and wrote the rows. A second pass
merged duplicates within each area. Nobody checked the rows against the code.
"Shipped" means the record says it shipped. Treat a row as a pointer to its reference,
then read the reference. The same idea can still appear in two areas.

**Reading a row.** `**Name** — what it is. _status · who raised it · where_`.
`ex48` is exchange 48 of the main thread; `thread 1` and `thread 2` are the founding
threads; a file name is a repo doc. Inside each sub-theme, unfinished ideas come first
and shipped ones last.

Companion file: [Tim in his own words](tim-in-his-own-words.md), his verbatim statements
on play, other listeners, fun, visuals and simplicity.

| Area | Rows | Not done | Rejected | Shipped |
|---|---|---|---|---|
| Visuals and the world | 227 | 167 | 3 | 57 |
| Game, play and creatures | 73 | 49 | 0 | 24 |
| Listeners together (social) | 59 | 26 | 2 | 31 |
| Station tuning and listener requests | 102 | 58 | 5 | 39 |
| Player and listening experience | 94 | 48 | 1 | 45 |
| Music generation and sound | 171 | 128 | 9 | 34 |
| Lyrics and songwriting | 188 | 122 | 27 | 39 |
| Performance and device load | 40 | 31 | 1 | 8 |
| Studio tools and evaluation | 188 | 127 | 18 | 43 |
| TV and casting | 28 | 10 | 3 | 15 |
| Infrastructure and operations | 78 | 46 | 4 | 28 |
| Other | 34 | 29 | 2 | 3 |

## What a game could stand on today

From a read of the code on 2026-12-18 (HEAD `a44ac90`). File and line references are in
the session notes, not here; check before relying on a detail.

**Listeners together**
- No accounts. Each browser has a random id; a typed display name is optional.
- The server knows a listener count, optional country, four reaction kinds stamped to
  the song second, likes, and skip votes. A burst of reactions from two or more people
  within 5 seconds is flagged as a group wave.
- One-way push from server to browser (reactions only). Everything else is a 4-second
  poll. No chat. No positions. Nobody can see where anyone else is in the world.

**What a listener can do**
- Fly freely (keyboard, mouse, touch stick), hover, coast, return to the guided ride.
- Tap a jellyfish, the moth or the whale to follow or ride it.
- Tap to send a ripple. Schools part around the pilot. Solid things deflect the pilot.
- Nothing can be won, caught, collected, missed or counted. No gamepad, no tilt.

**What the browser knows about the music**
- Live, at the playhead only: beat, kick, snare, energy in four bands, a "drop" signal.
- Known for the whole song once it starts: the big rises ("lifts") with their strength
  and character, and a half-second contour of loudness, brightness and harmonic change.
- Known for this song and the queued songs: the time of every lyric line.
- Not measured: tempo, key, bars, sections. Tempo is read from the caption text.

**The world**
- Terrain, landmarks and each song's mood come from seeds, so they match across
  browsers. Everything alive does not: flowers, nectar, pollen, flocks and the world's
  own clock run separately in each browser and drift with frame rate.
- The only things that persist across listeners are likes and per-song reaction history.

**Background cost**
- Hidden tab: drawing stops, audio continues, polling slows. No wake lock.
- Quality steps down automatically on slow frames. Reduced-motion is honoured.
- TV: either a cast page that draws its own simpler scene, or a server-rendered video
  channel.

**Changing the music**
- Anyone can retune the station with a typed note; the last person to speak sets the
  course for everyone. The effect is heard after the current song and the one already
  queued, so several minutes later.
- Skip is a vote and takes effect at once. Likes bring songs back as encores.


## Visuals and the world

_279 input rows → 227 rows. open 89 · partial 58 · deferred 8 · unknown 12 · superseded 3 · shipped 57._

### Creatures and flocks

- **Individual animals stop overlapping** — After the migration change, animals can still overlap one another. _open · agent · ex79_
- **Jellyfish motion comes from their own animation** — Tim said the jellyfish animation was not convincing and that motion should come from the animation itself. A stroke cycle, companion clocks, trailing arms and a tail chain shipped; a recalled report says Tim asked for the same thing again. _open · Tim · ex59, ex61, ex70, ex104_
- **Creature groups look and behave identically** — Tim said the flying creature groups always look, act and number the same. _open · Tim · ex159_
- **Purposeful creature behaviour instead of decorative populations** — Decorative creature movement should give way to purposeful behaviour where practical. Proposal only. _open · agent · ex147_
- **Sixteen jellyfish that form one changing formation** — The school starts as one formation of 16 jellyfish; each song brings out its own formation, with a near-field lead and faint backing companions. _open · doc · design-dot.md, The place_
- **Stitch at each song boundary** — At a song boundary the school pauses for a breath while one cream stitch draws along a crease and becomes a new archive star; the next formation then opens. _open · doc · design-dot.md, Visual rules_
- **Three-animal, two-route experiment** — Three animals, two routes round an obstacle and one changing current test whether a viewer can predict which animal takes shelter and feel the music change its choice. Written up in docs/return.md; not built. _open · agent · ex146_
- **Afterglow exchange with a creature that stayed behind** — The jellyfish trades light sequences with a creature that stayed behind, in reply to the final vocal phrases. _open · agent · ex135_
- **Migration river: rivers made by their inhabitants** — Two luminous ribbons: one of migrating animals, and one empty and lined with fossils of past migrations. Laden animals need shelter and empty ones fight a current for food, so the route makes a hairpin around something barely visible, caused by traffic leaving the channel. _open · doc · ex146; docs/return.md §1_
- **Attention: one sharply timed reversal in slow motion** — Try one sharply timed reversal surrounded by slow motion, then judge what viewers understand. _open · doc · docs/return.md_
- **One silhouette holds still, then turns across the current on the first attack** — Keep the background response identical across cuts and ask what moved first and what answered. _open · doc · docs/passage.md, Blind result_
- **Plain-field readability test for the first animal group** — Freeze the guided view, render the animals on a plain dark field, add the static city and moving camera, then ask a viewer to point to the groups in order. _open · doc · docs/passage.md, Second rehearsal_
- **Flocking and particle behaviour with many interacting things** — Tim asked for more visual interest, possibly boids-style flocking, and for particle effects with colour and lighting changes. The school has individual paths with gentle group steering and parts around approaching creatures; full boids-style interaction is not recorded. _partial · Tim · ex12, ex37, ex51_
- **Coloured relay trail along the school** — A pulse runs from the near leader to the near followers to the far followers to the far leader, shifting from rose to gold to cyan. Not rendered. _partial · agent · ex130_
- **Choir ribs: a local rehearsal of a folded vault** — Two forms share a folded grid; attacks change the delay between swimmers, and the player can fly through either form. The forms are local, not new solids. _partial · doc · docs/migrations.md, First local rehearsal_
- **Lead jelly carries the song** — The lead bell pulses on the beat and its oral arms trail the lyric line. The beat pulse and tag-tinted bell shipped; the trailing arms are not confirmed. _partial · doc · design-muse.md, 2. The world_
- **Up-next juvenile grows as generation completes** — A bright juvenile sits ahead of the lead and grows as generation finishes. A warm juvenile for a ready entry shipped in Round 20; growth is not confirmed. _partial · doc · design-muse.md, 2. The world; PRD Round 20_
- **Translucent jellyfish with visible anatomy at the opening** — The first 25 seconds show a near-dark sea, a jellyfish with internal anatomy, light moving along its nerves, and particles that scatter when it contracts. The live version was not confirmed for this part. _unknown · agent · ex135_
- **A school of jellyfish, not one** — Tim asked for a whole school; shipped in the Abyss scene. _shipped · Tim · thread 1 pos 1107_
- **Jellyfish school moves more** — Smoother jellyfish movement, creature following and colourful track transitions were reported. _shipped · Tim · ex20_
- **Creatures that block the view dissolve** — Creatures that obstruct the view dissolve gently. _shipped · agent · ex36_
- **Lunar silk moth flock** — A procedural moth with flapping wings and music-driven light, shipped as a colossal stained-glass moth. _shipped · agent · ex41, ex47_
- **Constellation whale with articulated fins** — A whale with stars inside its body and a glowing skeleton. _shipped · agent · ex46, ex47_
- **Silk-winged pollinators with visible cargo** — Pollinators carry luminous cargo between branches. The first delegated build failed; the ex158 reply reports them live. _shipped · agent · ex152, ex158_
- **Ray families migrate** — Ray families migrate and six larger rays share school movement; collision responses around the sun and landmarks also shipped. _shipped · agent · ex66, ex79_
- **Followed creature's light pulses are quieter** — Tim said the pulses were noisy, did not always feel tied to the music, and drew too much attention. The expanding ribbons and orbiting rings were removed, and beats were kept in the background. _shipped · Tim · ex137, ex139_
- **Soft round tentacle sprites** — Square sprites looked like glitch slabs, so a shared soft dot replaced them. _shipped · doc · PRD Round 8_
- **Local school behaviour from separation, alignment and cohesion** — An impulse changes where the school goes, then dissipates; this is the shipped flocking school. _shipped · doc · docs/world.md, Production direction_

### Music, beat and song changes

- **Real-time sync of lyrics and visuals** — The agent proposed a passage that returns in sync with playback time, so late listeners see the same scene. Not recorded as built. _open · agent · ex48_
- **Growth memory persists across sessions** — The agent said growth lasts only for the session; no cross-session persistence is recorded. _open · agent · ex51_
- **Instrument played by absence** — A dark mass moves through a dense district as a warning passes from animal to animal; a break in the music lets a quiet front travel further. _open · doc · docs/return.md §3_
- **Music structure drives visual sections** — The agent proposed mapping each musical section (sparse opening, verse, rise, pre-chorus, chorus, breakdown, return, ending) to a distinct visual event; mood and anticipation cover part of this. _partial · agent · ex57, ex78_
- **Music as the governing force of the world** — Tim said music should be the lifeblood of the world. Many scenes respond to music, but the record does not show that music drives the structure of the world. _partial · Tim · ex37, ex47_
- **Music-driven choreography: lead surges on the kick** — The delegated patch proposed the lead surging on the kick and rippling through the school. Beat-softening reduced it, and it is not recorded as shipped in full. _partial · agent · ex7, ex12_
- **Frequency bands and patterns as animation inputs** — Tim said frequencies and patterns should feed the animation. Bass, percussion, high-frequency fringes and sustained-sound mappings were added; Tim's reaction is not recorded. _partial · Tim · ex66_
- **World anticipates musical changes** — The full recording is known before playback, so the live player gathers the flock before a sustained rise, opens light before a chorus and closes it for the outro. Tests use synthetic values, not live playback. _partial · agent · ex65, ex71, ex77, ex78_
- **Build: a structure unfolds and light runs inward** — Small creatures retreat into shelter, currents change, and a distant flower-like structure unfolds as light travels inward along it. The music now decides when luminous architecture unfolds. _partial · agent · ex135, ex136_
- **Release: an internal sun and a wave of colour** — A three-dimensional wave passes outward, igniting creature clouds in sequence and shifting the sky to turquoise, coral, pearl and gold. The live version opens on release. _partial · agent · ex135, ex140_
- **Scene changes with the song** — Tim said the music should drive everything, so bright songs look bright and sombre songs look sombre. Song-dependent mood, sky, grade and fog shipped; live audio paths were tested only with synthetic values. _partial · Tim · ex59, ex65_
- **Beat-synced visuals** — Tim asked for the beat to show as the scene's heartbeat. The Round 12 kick detector now makes the whole school contract on the beat, with rings from the lead, which Tim called "a HUGE thing". Later reports say Tim could not feel or see the beat (ex78; a recalled report of ex104), so the beat is not confirmed live. _shipped · doc · thread 1 pos 1683; ex66, ex78, ex104; PRD Round 12; ROADMAP §1 row 1_
- **Softer beat-driven motion** — A test user found the beat-synced pulses jarring; the agent reported the movement was softened. Not recorded whether it was checked on a phone. _shipped · Tim · ex12_
- **Sustained rise triggers a migration, not a drum fill** — The score compares sustained changes and new upper-register content at constant volume; an isolated drum or brief fill does not start a migration. _shipped · doc · docs/migrations.md, Authoring a response_
- **Music-reactive visuals from analyser bands** — Bass, mid and treble bands drive the bell glow and ring flashes; a beat detector pulses the rate from the track's tempo tag. _shipped · doc · PRD Round 4_
- **Energy memory drives the aurora and snow** — A slow integrator lets the world remember how the music has moved, and drives aurora intensity and snow drift. _shipped · doc · PRD Round 4_
- **Smooth mood change between songs** — A track change dissolves over about 2.6 seconds; reduced motion removes the breath and the change bump. _shipped · agent · ex65_
- **Transition that dissolves a jellyfish into 4,200 particles** — A new transition between songs breaks a jellyfish into particles. _shipped · agent · ex47_
- **Draw currents from a few seconds of audio history** — Trails remember the last five seconds of music, so a phrase leaves a visible trace. _shipped · agent · ex43, ex47_
- **Settlements grow with musical energy, kept for the session** — Nearby settlements grow as they absorb music. The last 128 places that grew are kept for the session; a reload clears them. _shipped · doc · ex51; docs/world.md, Beyond the route_
- **Voyage sites remember music nearby** — Voyage sites remember exposure to music nearby. _shipped · doc · docs/return.md, What I want a listener to notice_

### Light, shadow and materials

- **Shared lighting system instead of per-object custom shaders** — Foundation priority: one coherent system for illumination, shadow, emissive materials and atmosphere. The agent said per-object custom shaders make shared lighting hard and proposed investigating the rendering architecture; ex161 repeats it as the next investment. _open · agent · ex99, ex159, ex161_
- **Lighting as a major part of the world** — Tim wanted much more lighting to reward the brain, and later more lighting and special effects for interest. He wants more across the world; the Orchard has some, but this is not reported as done. _open · Tim · ex36, ex47, ex51, ex159_
- **Materials, translucency and reflection** — The agent asked for porcelain, mercury, stained glass, velvet and similar surfaces, with light scattering through them and reflecting between neighbours. Also: material-specific reflection and iridescence, subsurface scattering so internal anatomy shows, and distinct responses for glass, silk, porcelain, stone and living tissue. _open · agent · ex57, ex134, ex159_
- **Unfamiliar luminous materials where literal detail would look crude** — The agent proposed close passes as a quality check and avoiding literal detail where it would look crude. Proposal only. _open · agent · ex153_
- **Replace the default glow with silhouette, occlusion and material contrast** — Darkness, silhouette, occlusion, reflection and material contrast should carry more of the image than glow. Proposal only. _open · agent · ex147_
- **Light that comes from somewhere and reveals something** — Light sources should have a physical origin and show something, not just be independently luminous. Proposal only. _open · agent · ex147_
- **Atmospheric depth and convincing scale** — Asks for depth in the atmosphere and a stronger sense of size. _open · agent · ex134_
- **Physical forces shape the dynamics: currents, discharges and wavefronts** — Tim asked for magnetism, electricity, radiation and gravity to shape the universe; gravitational lensing and waves are reported. The agent asked that currents, discharges and wavefronts follow physical logic; the rest is not recorded. _open · agent · ex37, ex47, ex134_
- **Colours and lighting feel flat in the Orchard** — Tim said colours and lighting feel flatter in places than they should. Not reported as fixed. _open · Tim · ex159_
- **Shadows that stop the world looking flat** — Tim said there was a massive lack of shadow and the world looked flat; soft cast shadows and light shafts shipped with the weather work. Tim later said weak shadows make everything hard to judge. The agent proposed moving cast shadows, contact shadows, volumetric light broken by passing creatures, reflections, and directional light with convincing occlusion; canopy shadows went to Orchard trees only. _partial · Tim · ex59, ex65, ex104, ex134, ex159, ex163_
- **Bioluminescence and light from inside** — Tim asked for jellyfish-style light and for things to change colour and reflect light. Rim and organ glow flares during strokes, and a thin-film term and light-based shading shipped; reflection onto neighbouring objects is not stated. _partial · Tim · ex37, ex42, ex47, ex59, ex61, ex75_
- **Solar flares and shock waves** — The eclipse has solar prominences, and the orrery pulse emits a ring wavefront. _partial · Tim · ex37, ex42, ex47_
- **Stars shimmer on phone-density screens** — A review suspected aliasing in the star layers; it was not tested in motion. _unknown · agent · ex47_
- **History adds star sparkle** — The number of aired songs adds sparkle to the sky; Round 12 retired the constellation, and the documents do not say whether the sparkle still exists. _unknown · doc · PRD Round 4_
- **Aurora atmosphere** — Tim said he liked the aurora and called it a great call; aurora curtains were in the earlier visual patch. _shipped · Tim · ex36, ex7_
- **Sun or moon, light shafts and mood-based fog** — The sky takes the song's palette and gets a sun or moon with corona and rays; fog colour and density follow the mood. _shipped · agent · ex65_
- **Light travels through creatures and architecture** — Light runs through surrounding creatures and architecture, not only the followed one. _shipped · agent · ex137, ex139_
- **Light leaves deliberate darkness in architecture** — Light travels through structures and leaves stretches of darkness on purpose. _shipped · agent · ex142_
- **Landmarks cast their colour onto nearby jellyfish** — Nearby landmarks colour the atmosphere and the jellyfish. _shipped · agent · ex142_

### Worlds and places

- **Named places with their own history** — The agent's critique said the world has objects but few places, and asked for places like a civilisation in a collapsing star or a nervous-system forest. Regional identities for ecosystems were named as the next major opportunity; no later exchange builds them. _open · agent · ex57, ex139_
- **Infinite 3D space with floating structures** — Tim wanted an infinite space in every direction; the agent reported an indefinitely extending universe (ex47) and spatial exploration (ex51). Tim later asked whether structures should float; the agent's answer is a world with no ground, surface, orientation or edge, which is not built. _open · Tim · ex37, ex47, ex149_
- **Horizon too short** — Tim asked whether the horizon is too short and said beauty should come before horizon. _open · Tim · ex66_
- **Infinite horizontal plane you can cross** — Tim asked for a horizontal plane you can cross, with water that feels ambiguous. _open · Tim · ex37_
- **Mixed fresh and salt water zone** — Tim referred to places where fresh and salt water mix. _open · Tim · ex37_
- **Broken ringworld civilisation** — The opening scene is a fractured ringworld: rivers pour off broken edges into floating water spheres, with forests below and translucent creatures feeding on the falls. Proposal only. _open · agent · ex149_
- **Islands of gravity** — Dense matter would create local gravity, so floating bodies orbit it; a player can approach a floating landmass from below and find another landscape on its far side. Proposal only. _open · agent · ex149_
- **Structures nested in other structures** — A creature can carry a forest, a forest can grow inside a machine, and the machine can orbit a star. Proposal only. _open · agent · ex149_
- **Architectural vocabulary beyond the finite set of forms** — The agent said the world's architectural vocabulary is still finite. _open · agent · ex51_
- **Forest of crystalline instruments that resonate** — An endless forest of crystal that resonates at different frequencies. _open · agent · ex134_
- **Orchard feels less eye-catching than the sea** — Tim said the Orchard has stepped back in visual interest, even though its structure is a step forward. Not reported as fixed. _open · Tim · ex159_
- **Glider orbit cage around the fruit** — The clips show a cage-like orbit around the fruit, caused by orbit motion already in the tree. Not addressed. _open · agent · ex163_
- **Leaves too warm and yellow** — Leaves came out warmer and yellower than the baseline. Not addressed. _open · agent · ex163_
- **Bark is too dark to judge** — Bark in the clips is mostly in shadow and needs an arm's-length check. Not addressed. _open · agent · ex163_
- **More sophisticated foliage and ecology** — The agent's own assessment is that foliage and ecological behaviour need more sophistication; not addressed in a later report. _open · agent · ex158_
- **UFO easter eggs in the sky** — Tim relayed his brother's suggestion of small UFOs flying around as easter eggs. No later exchange builds it. _open · Tim · ex67_
- **Keep the sea as the default until the composed scene passes** — The sea stays the default until the wider Orchard experiment passes its comparisons. _deferred · doc · docs/composition.md, What the Orchard uses_
- **Physical structures you can fly through or see from inside** — Tim asked about floating structures with creatures moving through them; floating formations and structures shipped. _partial · Tim · ex36, ex51_
- **Walking through the world: a new scene per route** — The agent proposed five landmark types on a regular lattice with seeded variation and a memorable impossible structure. The five families shipped; the impossible arch did not. _partial · agent · ex48_
- **Fantastical cinematic worlds in the style of Avatar** — Tim named Avatar as the target. Amber vaults, jade landscapes and luminous orchards were reported. _partial · Tim · ex37, ex51_
- **Radically different visual worlds with contrast between them** — The agent said all environments share one dark-blue, particle-and-glow signature, and proposed daylight, white emptiness, opaque silhouettes, monochrome and negative space. Song-based palettes shipped; the contrast range is not confirmed. _partial · agent · ex57, ex71_
- **World that is amazing in every direction** — Tim wanted the whole world amazing in every direction; procedural placement across 3D space was reported. _partial · Tim · ex50, ex51_
- **Visually stunning ocean jukebox theme** — Tim said the style must be vivid: a visually stunning, beautiful ocean jukebox. The 3D ocean exists; the full look is still being tuned. _partial · Tim · thread 1 pos 294_
- **Shimmering boundary that refracts into an impossible landscape** — The jellyfish crosses a boundary where colour separates, and a fractured celestial body with floating islands fills the sky. Not confirmed as live. _unknown · agent · ex135_
- **Lens-based design of the Fold: one place, one station** — The Fold is a horizon of fabric folded into three terraces, with no water, dome or space backdrop; the school swims through the folds, and at the right angle they form a ribbon that is the station's live signal. Whether this place is live is not stated. _unknown · doc · design-dot.md, The place_
- **Muse's ocean-space dome with light shafts, ringed moon, caustic floor and bell shader** — The delegated visual patch was replaced after Tim said the shots were not world class. _superseded · agent · ex7, ex8_
- **Full-screen 3D scene that follows a jellyfish (the Abyss)** — Tim asked for a 3D ocean scene where you follow a jellyfish; the Three.js Abyss shipped as the centrepiece, with marine snow, light shafts, post-pass looks, and a bell that pulses with the audio. Verified on mobile. _shipped · doc · thread 1 pos 941; PRD Round 4_
- **Flooded cathedral world** — A vertical volume bounded by slow translucent weather walls, with a dark glass floor, drifting particulate ceiling, fogged volumes, pooled history jellies, a warm juvenile for the next track and a drop pulse wave. It replaces the amber horizon. _shipped · doc · PRD Round 20; design-muse.md, 2. The world_
- **Orchard of Suns at its own address** — The Orchard shipped with twisted obsidian trunks, folded opalescent foliage, miniature suns, floating roots, drifting spores and traversable groves. It runs at /?world=orchard and the original sea stays the default; Tim asked whether it could hold one strong complete turn. _shipped · doc · ex150, ex158; docs/world.md, Orchard of Suns_
- **Another Orchard seed** — Seed 28 gives another grove; the seed controls geography and never changes the audio. _shipped · doc · ex158; docs/world.md_
- **Forest you can enter from any direction** — Crowns read as islands from far away; up close the branches form passages wide enough to swim through. _shipped · agent · ex151, ex158_
- **Fruit cradles as destination and light source** — The tree generator builds fruit cradles that give gliders a destination and lighting a source; suns read as fruit in the Orchard. _shipped · agent · ex152, ex158_
- **Close-pass Orchard light, shadow and depth** — Orchard trees gained baked branch and canopy shadow, a cool key light, backlit leaves and bark relief. The agent checked this on two clips only, not at close range. _shipped · Tim · ex163_
- **Five landmark families that recur with procedural variation** — Reported as the scene vocabulary. _shipped · agent · ex47_
- **Migrating particles, gravitational lensing and refractive boundaries** — Reported as part of the new universe. _shipped · agent · ex47_
- **Floating world tree with lightning roots and lantern fruit** — The arbor was built and shipped as a lightning-rooted tree. _shipped · agent · ex45, ex47_
- **Windflowers: procedural glass flowers that feed and bloom** — Glass flowers grow through the 3D space. A flower is a place a swimmer can approach; nectar and visits persist only while the cell is resident, and hungry flocks curl around flowers and gather pollen, with each visit costing nectar. _shipped · doc · ex139; docs/migrations.md, Windflower gardens; docs/return.md_
- **Returning to a place reveals the same place** — Returning to a location restores its architecture. _shipped · agent · ex48, ex51_
- **Keep the Orchard's calm and intentional feel** — Tim liked that the Orchard feels intentional and allows calm where needed; this is praise to keep. _shipped · Tim · ex159_

### Surreal forms and scale

- **Impossible arch with a larger inside than outside** — Proposed as a memorable structure; not recorded as built. _open · agent · ex48_
- **Scale play: falling into a small world** — Tim wanted the feel of shrinking into a world, as in Ant-Man, and seeing things differently up close. _open · Tim · ex37_
- **Empty room where anything can exist (Matrix-like)** — Tim described an infinite, empty room in which anything can exist. No build recorded. _open · Tim · ex37_
- **Six scales present at once** — The world should hold microscopic, personal, environmental, architectural, planetary and cosmic scales together, so the player keeps finding something much bigger than expected. Proposal only. _open · agent · ex149_
- **Sense of scale through a huge figure** — Tim pointed to Subnautica, Destiny and VR experiences that use an impossibly large figure towering over the player. Not reported as built. _open · Tim · ex159_
- **Architecture across astronomical distances** — Structures that unfold across astronomical scale. _open · agent · ex134_
- **Seamless white identity and gravity-directed scenes** — A seamless white world, arbitrary gravity fields and reserved screen space for a subject all remain open. _open · doc · docs/composition.md, What the Orchard uses_
- **Dali-style surreal objects as references** — Tim cited Salvador Dali's clocks and similar surreal objects. Not reported as built. _open · Tim · ex159_
- **Surreal combinations that do not belong together** — Tim described ocean and space with architecture, gigantic flowers, a whale with stars inside, and planets not much bigger than the jellyfish. Not reported as built. _open · Tim · ex159_
- **Ride the line between concrete and abstract** — Tim does not want anything fully concrete or fully abstract. Not reported as built. _open · Tim · ex159_
- **Impossible geometry: hypercubes, impossible stairs and projected 4D objects** — Tim asked for shapes that exist only as projections, such as a hypercube or stairs that connect back to themselves. The agent proposed rotating a tesseract in four dimensions and projecting it into 3D, with portals for impossible geometry. Not built. _open · agent · ex159_
- **Grammar of surrealism as named operations** — The agent proposed procedural operations for surreal relationships: containment, scale inversion, material substitution, anatomical fusion, recursion, negative space and metamorphosis, among others. ex161 implements containment and scale inversion in plans only. _open · agent · ex159, ex161_
- **Creature made of darkness** — A large silhouette formed by bioluminescent creatures that switch off their lights as it approaches, so the player sees fear spread rather than a creature. Proposal only. _open · agent · ex146_
- **Forest growing on the back of a god** — Trees lean together, small animals shelter, the ground contracts, and an eye opens beneath the player. Proposal only. _open · agent · ex146_
- **Moving forest and negative-space giant as alternative directions** — Saved as alternatives until the fork experiment earns the extra complexity. _deferred · doc · docs/return.md, The first bet_
- **Infinite white room with a nursery mood** — Tim described an impossible endless white room with an upbeat nursery-rhyme feel, with butterflies, blocks, stars and unicorns. The composition study has a bright-play identity as plans only, not rendered. _partial · Tim · ex159, ex161_
- **Impossible painting environment: space-sea (Lark Ascending)** — Tim described an impossible painting of ocean and space, a sea inside the Sun, "Subnautica in space", reduced to one immersive, simple design. _partial · Tim · thread 1 pos 1064_
- **World of colliding and impossible things** — Tim asked for worlds colliding, the ocean in space, and anything pushing wonder to the limit. Five landmark families shipped; mashups beyond them are not recorded. _partial · Tim · ex36, ex47_

### Procedural generation and variety

- **Make everything procedural with meaningful variation** — Tim asked for everything that can change to vary, with interesting rather than homogeneous variation. The composition study tests variety in plans only, not in the live world. _open · Tim · ex159, ex161_
- **Trees look the same across the forest** — Tim said the trees are similar to each other and read as copy-and-paste. Not reported as fixed. _open · Tim · ex159_
- **Interesting things throughout the world, not only the main elements** — Tim said the value of interesting things spread through the world should not be underestimated. Not reported as done. _open · Tim · ex159_
- **Local order and relationships between objects** — Tim said looking around shows little order, and things claim space without clear relationships. No later exchange addresses this. _open · Tim · ex66_
- **Too much of the world is static** — Tim said too much of the world is still static. No later exchange addresses this. _open · Tim · ex66_
- **Organise the visual engine around four systems** — The agent proposed procedural geography, an energy ecology driven by music, autonomous creatures with needs, and procedural cinematography that frames encounters. Offered as a replacement direction; not built. _open · agent · ex145_
- **Stop adding landmarks, shader effects and frequency mappings** — The agent proposed stopping individual landmarks, independent shader spectacle, more frequency-band mappings, camera-dependent encounters, and treating density as richness. No decision recorded. _open · agent · ex145_
- **Give structures a reason to exist where they are** — Landmarks should be placed by a reason, not independently for variety. Proposal only. _open · agent · ex147_
- **Emptiness alongside dense pockets of life** — Uniform density should give way to large empty expanses next to dense areas. Proposal only. _open · agent · ex147_
- **Procedural variation across many dimensions** — The agent proposed varying anatomy, proportions, materials, locomotion, social behaviour, population, geography, physical laws and temporal behaviour, with these influencing each other. Proposal only. _open · agent · ex159_
- **Procedural regions built from constrained rules** — Each region would combine a dominant force, geometry, ecology, material, an ongoing event and a rare possibility, with each constraining the others. No rules-based generator is built. _open · agent · ex57, ex71_
- **Runtime or pre-generated LLM visual identities** — Tim suggested an LLM could create visual identities at runtime, or dozens to thousands could be generated in advance. The agent proposed offline generation first and runtime later. Not built. _open · Tim · ex160_
- **Declarative file of artistic inputs for the engine** — Tim proposed moving non-procedural artistic choices into a declarative file. A table of ranges and weights for four identities exists, but it is not wired to the live path. _partial · Tim · ex160, ex161_
- **Composition plan engine with four emotional identities** — A pure composition module plans abstract kinds, a focus, a scale witness, containment, gravity, key light, a shadow receiver, negative space and swarms for four identities: hush, bright-play, grand-night and strange-dusk. Each identity stores ranges and weights that a seed picks within. The Orchard uses part of the plan and the sea is unchanged; identities are tested in code, not on air. Rendering behind a lab flag next to ORCHARD=1 was proposed; no record says it was built. _partial · doc · ex159, ex161; docs/composition.md, Partial integration; Emotional identities_
- **Identity chosen from local climate** — design() picks a nocturnal, quiet or dusk identity from the site's climate. _partial · doc · docs/composition.md, What the Orchard uses_
- **Three dials: strangeness, grandeur and energy** — Three 0-to-1 dials move composition choices, each with its own seeded stream. No score-to-dial mapping exists yet. _partial · agent · ex161_
- **Stable region IDs and independent seeds** — Stable region IDs with independent seeds per feature, so adding one species does not move a city. Cell coordinates shipped; the broader test is open. _partial · doc · docs/world-architecture.md, The dimensions to scale_
- **More variety, transitions, animation, life and feeling** — Tim asked for more variety, transitions, animation, life, structures, colour and, above all, evoked feeling. Amber vaults, jade skies and spiral cities were added; feeling is not measured. _partial · Tim · ex49, ex51_
- **Procedural world, procedural art, no bundled assets** — Tim did not want a million bulky 3D models, and asked for procedural, code-encoded visuals with no art assets. The public image PNGs were deleted and all controls are painted on canvas at boot; the world uses no downloaded 3D models. _shipped · Tim · thread 1 pos 1905; ex36_

### Camera and framing

- **Camera angles with confusing stacking and sense of space** — Tim said some angles stacked things oddly and the sense of space was confused. Movement was rebuilt in ex64; Tim said in ex66 the team was still far off. _open · Tim · ex59, ex66_
- **Keep the whale and guide inside a phone's narrow view** — The whale can pass entirely outside a phone's narrow view, and the guide drifts toward the edge. The agent was adjusting camera and animal paths together; no result recorded. _open · agent · ex49_
- **Keep the first school in view during a moving camera** — In the moving view the first school is lost before the second responds; in the fixed view the far school covers about 0.35% of the frame. _open · agent · ex101_
- **Scale ambiguity owned by the production designer** — Hold the jellyfish at a readable size and let parallax overturn the first reading of the background. _open · doc · docs/world.md, Production direction_
- **Blocking, reveals and negative space** — Leave air above the bell and stage at least three depth planes; the viewer can orbit, take the lead or ride along without finding a back wall. _open · doc · docs/world.md, Production direction_
- **Whale-lead camera offset during sustained turns** — The agent proposed shifting the view so the whale sits left of centre in a sustained turn. The result reached 10.6% of the view width, but the change was withheld because of an unresolved rider-switch issue. _deferred · agent · ex89, ex91_
- **Cinematic camera that suggests framing, with manual input winning** — The agent asked the camera to know when to get very close, pull back to a speck, let something enter the frame, hold still, or pass through a narrow passage. The camera rig was extracted into chase, orbit, zoom and handback modules. The product spec says the director suggests framing, manual input wins, and turning away during a reveal must not lose the subject or steal controls. _partial · doc · ex57, ex81, ex88, ex89, ex90, ex91; docs/world-architecture.md, The dimensions to scale_
- **Free camera without hitting illusion boundaries** — The agent's summary listed camera limits as a complaint. Free drag and flight shipped later. _partial · agent · ex2, ex47, ex51_
- **Mobile-width framing of the moth** — The moth crops at a 35-degree field of view but was rendered at 58 degrees; the parent scene would need the same. _unknown · agent · ex41_
- **Camera pulls back to frame the school** — The companion camera sits further back so the school reads as a school. _shipped · doc · PRD Round 7_

### Musical choreography, eclipse and attention

- **Two schools answer each other** — The agent planned two schools that read as animals answering: each gathers into a folded pennant, about 8% of animals become leads at about 2.1 times size, and a wave runs along the arc; instances 0 and 1 lead and turn to answer the rider. The bright background still competes with the far school. Lead rays that answer each other across the city were kept off air. The docs require the initiating move and its answer to show in the moving shot, from either mouth and on both tiers. _open · agent · ex97, ex119, ex120; docs/foundation-release.md, Dispatch order (wave 3)_
- **Recompose the crescent attack** — The agent recommended one recomposition of the attack as the next decision, instead of more encounters or lighting effects. From a recall report. _open · agent · ex118_
- **Musical events take attention from competing light** — A musical event should control competing light and motion so the world directs attention. A helper that yields scenery during a passage or eclipse cue was written and unit-tested, but not wired in. The docs ask to specify which light yields, for how long, and how it recovers; contact and camera authority stay unchanged. _open · doc · ex102, ex127; docs/foundation-release.md, Dispatch order (wave 1)_
- **Replace constant visual stimulation with effects that communicate** — Remove effects that compete for attention without saying anything. Proposal only. _open · agent · ex147_
- **Simultaneous effects: one dominant event per region** — One dominant event per region, with capped secondary activity and channel priorities. Overlapping a chorus, crowd wave, collision and transition must preserve silhouette and readable lyrics. _open · doc · docs/world-architecture.md, The dimensions to scale_
- **Locate where a gesture disappears** — Compare the same moment with and without the intervening foreground. If it reads only in isolation, fix staging; if neither reads, change the action. _open · doc · docs/foundation-release.md, item 2_
- **Vary the approach time relative to the lift** — Earlier tests placed both lifts exactly 11 seconds into the same flight; the timing needs to vary. _open · doc · docs/foundation-release.md, item 3_
- **Two orrery sites look identical except for variation** — Sites (0,0,0) and (0,59,-677) share an id and identical transforms and differ only in variation. The agent asked Tim whether they should look different; a separate change is needed. _open · agent · ex109_
- **Crescent framing leaves little sky; waterfall strands look like barcode stripes** — The agent flagged framing (a radius-14 crescent fills about 85% of frame height) and strand frequency as decisions to make. _open · agent · ex44_
- **Remove competing sky highlights at the handoff** — The lighting revision removed 94% of competing sky highlights. A blind reviewer still preferred the unscored version for musical timing, so the effect is kept off air. _deferred · agent · ex116_
- **Crescent passage: two schools fold into a city at the release** — Two schools fold toward a city, the closer one breaks at the musical release, and a line of lit windows runs through the city. The choreography stays disabled until its creative results are stronger, and the rehearsal is held out of production. _deferred · doc · ex121; docs/passage.md, The crescent passage_
- **Second rehearsal with two grouped arcs** — The arcs fold into two groups with the district dimmed around them. Reviewers did not identify two groups, so the version is held out. _deferred · doc · docs/passage.md, Second rehearsal_
- **Second landmark: a musical eclipse of the sun** — The agent added a second response in the orrery: a disc slides over the sun during the build, the corona dims by up to 70%, and the release lets light out through the rings. Tim called it "subtle". The docs call the orrery a local second encounter, not on air. _partial · doc · ex105, ex108; docs/world-architecture.md, Foundation delivery plan_
- **Eclipse pre-strike lock and release sequence** — Before the strike, the hoops align into one plane and six moons line up on one ray. Each body releases on a delay tied to its orbit radius, and all releases finish by 4.7 s. Not rendered or checked in a browser. _partial · agent · ex132_
- **Glint lobe that crosses the brass rings** — A gold lobe moves outward from radius 5 to 11 along the engraved hoops and fades; a trailing echo lobe is dropped at tier 0. _partial · agent · ex108_
- **Eclipse moon fixed in world space** — The eclipse had followed the viewer's camera, so the moon moved when the viewer looked around. It was corrected so physical positions stay put and the music changes what happens there. _partial · agent · ex108_
- **Encounters for the passage school and the eclipse** — Both rendered. A far animal can get lost against the city; two eclipse cuts contain another lift about eight seconds later. Blind decisions are missing. _partial · doc · docs/foundation-evidence.md, Results (gate 6)_
- **Audience petals lose light during the eclipse** — The petals' light contribution fell to about 41% during the eclipse and returned to 100% on the next reaction. Viewer attention and sustained frame cost are unverified. _partial · doc · docs/foundation-evidence.md, Results (gate 8)_
- **Crowd burst keeps a musical release legible** — A group reaction lights a 24-petal flower batch and the dome glow as the passage band peaks, which competes with the release. Same helper as the attention row; not wired. _partial · agent · ex127_
- **Amber passage light on the crescent city** — A band of light crosses the palace with cool shadow on the shell, gold seams, and windows that wake in the band. Built and syntax-checked only; the shader was never compiled or viewed in a browser. _partial · agent · ex94_
- **Rose and pearl rim replace amber** — The rim moves from cyan at rest to rose to pearl in the wake. The agent flagged these colour choices as estimates to check in a render. _partial · agent · ex97_
- **Separate the two responding schools in the rehearsal** — A three-view rehearsal showed the swimmers respond first and the city second. The gap between the schools was widened from 16 to 194 pixels; committed locally. _partial · agent · ex102_
- **Light handoff mask on the surface and sky** — An art-directed shade follows the score and clears on a seek. A rehearsal feature, not on air. _partial · doc · docs/passage.md, Light at the handoff_
- **Star should not eclipse the followed creature** — The agent found the star could eclipse the followed creature and said it would change the approach; no later confirmation. _unknown · agent · ex42_
- **Animated swimmer schools inside the crescent** — About 128 small animals in two schools circled the rim at rest, gathered into two arcs and swept outward when the band was strong, in one draw call. Replaced by the gathered-pennant rewrite. _superseded · agent · ex95_
- **Inverted city on a crescent with waterfalls flowing inward** — The crescent city shipped; the agent had to restore its sky after a shared-checkout edit. _shipped · agent · ex44, ex47_
- **Mechanical eclipse around a turbulent sun with orbiting moons** — The orrery was built and later shipped as a mechanical eclipse with orbiting moons. _shipped · agent · ex42, ex47_
- **Less busy scene: visual hierarchy** — Tim said the experience sometimes feels too busy to be fully appreciated; a visual hierarchy went live. _shipped · Tim · ex142_
- **Surrounding structures recede for attention** — Scenery steps back when it competes with the foreground. _shipped · agent · ex142_

### Looks, colour, interface and cover art

- **Tag-based colour gradient across transitions** — Track tags bias colour with a gradient across transitions and do not pick a new palette every beat. _open · doc · design-dot.md, The place_
- **Quiet and reduced-motion controls stay quiet** — Gate 6 of the release list requires the quiet and reduced-motion controls to stay quiet. _open · doc · docs/foundation-release.md, Ten release gates_
- **No-3D mode with a still illustration** — The no-3D mode keeps every table action and a still illustration. Round 20 added a reduced-motion school, but this mode is not confirmed. _open · doc · design-dot.md, Where everything lives_
- **Scale cover art concurrently and asynchronously** — Tim believes image generation can produce cover art in parallel; covers can be made asynchronously as long as they keep pace on average. _open · Tim · ex363_
- **Afterimage lens** — A screen-space hatch with beat-phase displacement; the Round 20 build deferred it. _deferred · doc · design-dot.md, Four lenses; PRD Round 20_
- **Switchable render styles over one scene** — Tim asked for many stylisations (watercolour, voxel, pixel, shader, particle) switchable instantly over one 3D scene. The Round 4 chip offered Watercolor, Pixel, Ink and Bloom; Round 20 replaced it with Silk, Watercolor, Ink and Prism, shipped as post-passes on one scene. Glass, Bloom or Noir, and Print were proposed; Afterimage is deferred. _partial · Tim · thread 1 pos 941; PRD Round 4 and 20; design-muse.md, 2. The world; design-dot.md, Four lenses_
- **Seam in the sky background** — The atan wrap seam was fixed, but Tim reported the seam still present in later checks. _partial · Tim · thread 1 pos 1355, 1433, 1488_
- **Tilt parallax capped at four degrees** — Tilt shifts parallax by at most 4 degrees once opted in. Round 4 shipped tilt; the cap is not confirmed. _partial · doc · design-dot.md, The place_
- **Watercolour look got worse** — Tim said the watercolour look had got worse. No recorded fix. _unknown · Tim · thread 1 pos 1433_
- **Track tints from a curated hue wheel** — Tags map onto a limited wheel so no track breaks the palette. Not confirmed. _unknown · doc · design-muse.md, 4. Visual system_
- **Constellation of one star per track** — Each track added a star, capped at 2,000 with older stars merged into a nebula. Round 12 retired the constellation. _superseded · doc · design-muse.md, 4. Visual system; PRD Round 12_
- **Per-track cover art** — Cover art is specific to each track and in many styles, not generic AI. Each track has its own cover, shown on its archive jelly, in now-playing and as lock-screen art. _shipped · doc · thread 1 pos 819, 841; ex2, ex3; design-muse.md, 3. Interface_
- **Painted transport buttons and custom controls** — Tim asked for custom art for every control. A painted PNG kit shipped and was later replaced by procedural painting; nine, then thirteen generated button assets replaced flat controls. _shipped · doc · PRD Round 12; ROADMAP §1 row 2; thread 1 pos 1683; thread 1 pos 1905_
- **Track tags tint the sky** — Nostalgic tints violet, tropical teal, heavy coral and acoustic warm. _shipped · doc · PRD Round 4_
- **Tilt and ambient light sensors** — Device tilt moves the camera (iOS asks permission on first tap); an ambient light sensor dims or brightens the water where it exists. _shipped · doc · PRD Round 4; thread 1 pos 1107_
- **Bell glows from inside under every look** — The bell no longer goes black under the watercolour palette. _shipped · doc · PRD Round 8_
- **Watercolour seam removed** — Horizontal bands from quantising the sky were removed with ordered dither and a rebuilt pass. _shipped · doc · PRD Round 8 and 9_
- **Clutter audit: strip chrome without value** — Corners, VU meter, status dots, heading dots and ghost boxes were removed at Tim's request. _shipped · doc · ROADMAP §1 row 3_
- **Radial shadow pool instead of a hard plate** — A radial shadow keeps text legible without a box edge; made denser in Round 17. _shipped · doc · PRD Round 15_
- **Lens chip hides while the console is open** — The chip no longer sits on drawer text. _shipped · doc · PRD Round 16_
- **Reduced-motion near-still school** — Reduced motion gives a nearly still school. _shipped · doc · PRD Round 20_

### Quality bar, review and process

- **Cinematic art direction** — The agent listed strong compositions, extraordinary lighting, dramatic scale and clearly distinct environments, and rated the visual beauty 6 out of 10. The picture should be composed and exposed like a film. _open · agent · ex134, ex141_
- **Close-up quality and the close-pass gate** — A spectacular distant silhouette must survive a slow pass at arm's length from the side and behind; a low-poly seam or flat card is a reason to revise. A shadow that pops, swims or vanishes at a close pass fails, and the pass must be checked in portrait and landscape, muted and with a real song. _open · doc · docs/world.md, Close-up quality is a release criterion; docs/composition.md, Mandatory paired visual judgment_
- **Review in motion** — Watch the opening untouched, follow a smaller creature, turn, cross a boundary and come back. The test is what the listener discovers on the second look. _open · doc · docs/world.md, Review in motion_
- **Milestone: a world that works muted, with a free camera and with music** — The bar: fascinating with music muted, fascinating with a free camera, and transcendent with music on. Not yet built. _open · agent · ex145_
- **Make it 10x more captivating** — Tim said the experience had plateaued and wanted it much more captivating. Recalled, not quoted from the session. _open · Tim · ex104_
- **Keep the visual experience and defer visual work** — Tim likes the current visual experience and will focus on audio for now, returning to visuals later. _deferred · Tim · ex174_
- **Impeccable detect pass for house style** — Round 3 cut 29 findings to 5. Round 19 found 23, of which 19 were logged false positives. The re-run after the chrome pass is still open. _partial · doc · PRD Impeccable detect pass (round 3); ROADMAP §3 round 19_
- **Two contributors each changed one art file** — Region and contact tests passed. There is no matched cost record, so payback is unknown. _partial · doc · docs/foundation-evidence.md, Results (gate 7)_
- **Five things to build first in a new world** — Lead, archive and listener jellies, beat, tag and star behaviours, and a mobile gesture scheme. Most is shipped. _partial · doc · design-muse.md, FIVE TO BUILD FIRST_
- **Design docs: The Fold and the flooded cathedral** — Two clean-room designs written by the workers; used as input to the live UI, not adopted as a whole. _partial · agent · thread 1 pos 1691-1715_
- **Prior art: Craig Reynolds' Boids and Robert Hodgin's Murmuration** — The agent read both primary sources and noted scale numbers (CPU about 1k agents, GPU about 40k). Hodgin's page gave no interaction evidence. _partial · agent · ex38_
- **Unified, cohesive single vision** — Tim asked for a unified, cohesive look with a single vision. Not verified as reached. _partial · Tim · ex36_
- **More visual, colour, rendering, shader and physics effects** — A test user asked for more of each. Later releases added many shader-based scenes; physics effects are not recorded as built. _partial · Tim · ex12, ex37_
- **Visual world-class redesign of the first shots** — Tim said the shots were not world class. The agent removed the cyan wash, dotted tentacles, oversized controls and intro paragraph, but would not claim world-class visuals. _partial · Tim · ex8_
- **Lessons from the moodboard: keep the ground near black** — Tetris Effect and Lumines read as light because the field stays dark. Darker open space was added in a later pass. _partial · agent · ex43, ex49_
- **Lessons from the moodboard: let a lensed disc define the form** — The Interstellar renders suggested that a lensed disc can define the form. Gravitational lensing shipped. _partial · agent · ex43, ex47_
- **Lessons from the moodboard: asymmetry and repeated scale elements** — Proposed asymmetric Doppler-style brightening and repeated elements to show scale. Not recorded as built. _partial · agent · ex43_
- **Concept imagery before rendering code (merged with image candidates and game-style studies)** — Tim asked for image candidates and game-style image studies before building the UI; image generation was used for the painted kit, later replaced by procedural painting. The agent proposed generating concept images to set a visual target before most rendering code. No later report says this was done. _unknown · agent · thread 1 pos 419, 1162, 1218; ex150_
- **Five proof criteria for the Orchard** — A still frame worth using as wallpaper, a captivating muted minute, a better minute with sound, free exploration that stays considered, and a second generated Orchard that surprises. No later report says whether all five were checked. _unknown · agent · ex150_
- **Use the extract-taste skill** — Tim mentioned the extract-taste skill as a way to define the look. No record of use. _unknown · Tim · thread 1 pos 1166_
- **Visual quality bar: modern, not old-game** — Tim does not want rendered objects to look like limited old-video-game graphics. The principle was written into docs/world.md. _shipped · Tim · ex153, ex155_
- **Moodboard of acclaimed visuals** — A 32-image moodboard with licence lines was built, covering works such as Tetris Effect and Interstellar. _shipped · Tim · ex40, ex43_
- **Rehearse the world offline** — npm run world:verify replays the scene offline. _shipped · doc · README.md, Rehearse the world_

## Game, play and creatures

Counts: 32 open, 3 deferred, 13 partial, 1 unknown, 24 shipped, 0 rejected or superseded (73 rows from 83 input rows).

### Game direction and scope

- **Future game core: style-agnostic scene graph** — The scene graph is independent of style, so the world "can grow inputs/interaction later". No game exists yet. _open · doc · PRD Round 4_
- **Later game: wayfinding, timed gates and gliding through gaps** — A later game can add local wayfinding, timed gates, and gliding through the gaps the school opens. Its score and progress cannot steer the station mix, gate music, or change another listener's timeline; the doc says to prototype the glide before committing to objectives. _open · doc · design-dot.md, Four lenses, one scene_
- **Later game path: avatar jelly with shepherd, ride and collect goals** — A later playable mode adds an avatar jelly, goals (shepherd stray archive jellies, ride currents, collect stars) and collision, without rebuilding rendering or state. _open · doc · design-muse.md, 2. The world_
- **Build The Fold in one lens** — The first five build items: one school, three audio drives, mobile gestures, a fixed recentre, and a no-3D and reduced-motion fallback, all playing live. _open · doc · design-dot.md, Build these five first_
- **Game expansion as a playable world (not where the project starts)** — Tim said the jellyfish pipeline could grow into a playable world, possibly a game with music as one feature. The agent's summary said it is "not where we're starting", so no game work is recorded. _deferred · agent · prehistory thread 1, ex2_

### Camera, framing and screen gestures

- **44-pixel recentre button, zoom controls and keyboard rotation** — Recentre is a 44 by 44 button; zoom controls and keyboard rotation are required, and sheets need escape and back. _open · doc · design-dot.md, Where everything lives_
- **Input and accessibility via semantic commands** — Keyboard, pointer, touch and remote map to semantic commands; reduced motion gets a quiet alternative with no camera kick or flashes. _open · doc · docs/world-architecture.md, The dimensions to scale_
- **Whale framing trial: extra room ahead while turning** — The second trial reached 10.63% and 10.18% offset and recentred. Neither change shipped, and the cost saving was not shown. _deferred · doc · docs/world-architecture.md, Whale trial_
- **Gesture rules: stationary tap pulses, double-tap resolved first** — A movement threshold stops a drag from firing a pulse; gestures belong only to the scene, never to dock controls or sheets. Round 7 shipped most gestures. _partial · doc · design-dot.md, Where everything lives_
- **Tap a jellyfish to follow it** — Tapping a jellyfish makes the camera follow it; tapping open water, double-tapping, pressing Escape, or sending a release event leaves follow mode. A listener can also mute locally, which does not stop the station. _shipped · doc · ex12, ex20, README, Listener features_
- **Tapping a creature switches the guide with no highlight ring** — Tim said a highlight on tap was distracting; tapping a jellyfish now changes the guide with no selection ring. _shipped · Tim · ex36_
- **Camera follows from behind and above** — Tim asked for the camera to follow from behind or above, to see where a creature is going; the agent reported that it does. _shipped · Tim · ex36_
- **Follow three creatures and choose a guide** — The agent tested six flight directions with three followed creatures; guides settled near horizontal centre. _shipped · agent · ex46_
- **Tap pulses the school, drag orbits** — A tap on open scene space sends a pulse through the school; dragging rotates the camera. _shipped · doc · PRD Round 4_
- **Mobile game controls** — One finger orbits with full range, two fingers pan, pinch zooms, double-tap recentres on the school, and a plain tap pulses it. _shipped · doc · PRD Round 7_
- **Full 360-degree camera orbit through the poles** — Round 8 widened vertical orbit to about 89 degrees; Round 12 removed the clamp so the camera crosses both poles with no horizon snap. Tim asked for this in ROADMAP section 1, row 6. _shipped · doc · PRD Round 8, Round 12, ROADMAP s1 r6_

### Flight, steering and control

- **Choose a destination and keep it after release** — The agent's review found that dragging only looked around, and releasing steered back to the automatic route, though Tim had asked for steering to be respected. Release now coasts and double-tap resumes the journey (ex51), but a destination that persists is not recorded. _open · agent · ex48, ex51_
- **Fly and steer: hold to steer, release to coast, tap to hover** — Hold and drag to travel freely; drag to look around while the school keeps its heading; tap open space to hover and tap again to continue. Release coasts, and double-tap returns to the guided ride. Earlier flight shipped as hold-and-steer (ex44). _shipped · doc · ex13, ex44, ex51, docs/world.md, Beyond the route_
- **Keyboard, mouse and touch control of the attached creature** — Tim wanted standard keyboard and mobile controls; WASD, arrows, Q and E, Shift, and two-thumb touch steering shipped. _shipped · Tim · ex59, ex64, ex66_
- **Stick-style control with a trailing body** — Turning felt like rotating a stick, so Tim asked for the tail to flow naturally; a trailing chain and tiller-style stick control shipped. The agent did not review the motion in real play. _shipped · Tim · ex67, ex70_
- **Guided ride with a free-flight option** — The camera holds a guided route and a player can take control; double-tapping resets the camera without teleporting the school. _shipped · doc · docs/world.md, The current system_
- **Only jellyfish can be ridden in the Orchard** — Trunks and limbs deflect the pilot; leaves, roots and other animals allow passage. _shipped · doc · docs/world.md, Orchard of Suns_

### Taking control of and following large creatures

- **Tap a larger creature to inhabit it** — In the recognition beat, the player taps a larger creature in a school and experiences the world from its mass and speed. Only a general take-control has been confirmed. _open · agent · ex135_
- **Visual effect when embodying a creature** — Tim suggested a visual effect when the viewer takes control of a creature; no later exchange mentions it. _open · Tim · ex59_
- **Follow a large creature (moth, whale) and small fish** — Tim asked to click creatures such as the moth, the whale and even tiny fish, and to follow them. The moth and whale can be followed; small fish are not mentioned in any shipped change. _partial · Tim · ex59, ex63, ex64_
- **Control other creatures (ray, whale, unicorn)** — Tim suggested controlling a ray, a whale or a unicorn instead of a jellyfish. The moth and whale can be flown; rays migrate but are not stated to be controllable, and there is no unicorn. _partial · Tim · ex67, ex70_
- **Taking the controls overrides the whale's route** — Taking the controls overrides the whale's route even after the music moves on. The choreography never steers the camera, so a listener who turns away can miss it. _partial · doc · docs/migrations.md, A whole song_

### Creature behaviour and intention

- **Creatures with their own purpose: feeding, energy and a route** — The agent's prior-art note said flocking alone is the 1987 baseline. The reef needs state such as feeding, energy and a route, so the school does not stay near one spot while the camera turns. _open · agent · ex38_
- **Creatures with intentions and relationships** — Creatures should have intentions, relationships and physical presence, and be worth watching apart from the music. The agent rated creature believability 4 out of 10. _open · agent · ex141_
- **Creature behaviour and emotional storytelling** — The agent said creature behaviour and emotional storytelling still have far to go. _open · agent · ex142_
- **Distinct species with personalities** — Each species should have a recognisable personality and behaviour. _open · agent · ex134_
- **Cinematic autopilot that finds interesting activity** — An autopilot should discover interesting activity and show it without input. _open · agent · ex134_
- **Jellyfish with agency: notice, investigate, flee, change course** — The agent's critique said the jellyfish has motion but almost no agency, and asked for creatures that investigate, hesitate and flee. Later work added bioluminescent responses and school reactions, but no creature goals or reasons to move. _partial · agent · ex57, ex75_
- **Creatures on an adventure; world lively and driven by the music** — Tim wanted creatures to feel as if they are on an exciting adventure, with a lively world driven by the music. Later releases added procedural life and music-reactive growth. _partial · Tim · ex12, ex51_
- **Creatures that do something, not just drift** — Tim said following a creature was uninteresting because creatures did nothing. The agent reported a school travelling through a living environment. _shipped · Tim · ex36_

### Creatures reacting to each other and to the rider

- **Creatures react to visitors (teamLab-style)** — Prior art (teamLab Graffiti Nature) senses nearby visitors and moves toward them. The agent recorded it as a search excerpt only and did not open the page. _open · agent · ex38_
- **Swimmer, neighbours and solid respond to a turn and a musical impulse** — The selected swimmer, its neighbours and a solid respond coherently; a turn propagates down a trailing body and a solid deflects the rider. Hidden neighbours, independent steering and fresh wakes on reuse are preserved, and any defect is reproduced before motion changes. A missing reset fails on the first reused frame. _open · doc · docs/foundation-release.md, Dispatch order (wave 1); Ten release gates (gate 3)_
- **Creatures react to one another, not just coexist** — Tim wanted creatures to react to each other, not just coexist, with one controllable; the agent listed investigate, avoid, follow and answer one another as the aim. Bioluminescent responses and parting around swimmers are live, and taking control of one is live, but there is no full interaction system and individual animals still overlap. _partial · Tim · ex59, ex66, ex75, ex80, ex104 (recalled), ex134_
- **Rider, solid body and neighbours respond before impact** — Neighbour swimmers glow before the pilot reaches the city, and a distant swimmer never reacts; the tests pin the existing behaviour. Removing a neighbour or a turn changes its expected trace, but independent identification of the motion is still open. _partial · doc · ex128, docs/foundation-evidence.md, Results (gate 3)_
- **Schools part around swimmers and respond to passage** — Schools part around a swimmer, bank away and reform after a passage. A passing pilot or visitor pushes groups apart, and the disturbance spreads between neighbouring groups through damped springs; reduced motion clears it. _shipped · doc · ex64, ex79, docs/world-architecture.md, Migrating schools_
- **Bioluminescent wave travels between creatures on strong beats** — Strong beats and collective reactions trigger a light that passes from creature to creature; gaps in the school break the chain. _shipped · agent · ex75_
- **Creatures swim independently, not attached to each other** — Tim said all creatures moved together and that he should control only one; each creature now swims independently. _shipped · Tim · ex66, ex70_

### Ecology, flowers and feeding

- **Ecology: one feeding or sheltering loop first** — Intent, perception and consequences persist across animations; the first target is one feeding or sheltering loop. _open · doc · docs/world-architecture.md, The dimensions to scale_
- **Creatures multiply when they eat** — Prior art from teamLab Graffiti Nature. Not built as far as the record shows. _open · agent · ex38_
- **Sanctuary on the back of an animal** — One animal's body is another's habitat: anemones grow on the host and small gliders fold into them. The host must stay interesting after the first reveal. _open · doc · docs/return.md, 2. A sanctuary on the back of an animal_
- **Creature ecology with relationships** — The agent's example chain was a whale displacing a school, spores attracting another species, and a musical change migrating the ecosystem. Schools now respond to a swimmer and disturbances spread through neighbouring groups; cross-species chains are not stated. _partial · agent · ex57, ex79_
- **A glider with a reason to fly** — A glider leaves a sun with an empty belly and carries gold to a dark bud, which should show where it went if the player arrives late. The ex158 reply reports pollinators carrying cargo, but not the late-arrival clue. _partial · agent · ex151, ex158_
- **Creatures open flowers and cast coloured light** — Approaching creatures make flowers open and light their bodies. Live. _shipped · agent · ex139_
- **Schools feed on flowers and carry pollen** — Schools feed, carry golden pollen away, and leave flowers to recover through the music. Live. _shipped · agent · ex139_
- **Flowers never change the user's course** — Flowers are permeable like the migrating sails and never change the course the user chose. _shipped · doc · docs/migrations.md, Windflower gardens_

### Music-driven encounters and migrations

- **Two-school light wave through the hollow crescent city** — The agent planned a first encounter in which a school gathers, banks away, and a wave of light travels through the city to a second school, timed to the song. A rehearsal script was written but not run, and the encounter file does not exist yet. _open · agent · ex92, ex93_
- **Two leaders: a near ray waits, then turns, and a second follows 2.4 seconds later** — A near ray waits through the approach and opens its wings at the attack; a second ray starts the same turn 2.4 seconds later. The open question is whether the animals convey the timing alone. _open · doc · docs/passage.md, Two leaders_
- **Orrery star: an independently authored musical interaction** — A materially different musical interaction at the existing star, on the same timing contract. The star stays solid, the orbit stays decorative, and the uncued appearance is unchanged. _open · doc · docs/foundation-release.md, Dispatch order (wave 3, Artist B)_
- **Phenomena instead of objects** — The agent said the team had built a whale, a moth and a tree, which are objects, and proposed events people would retell, such as a sleeping organism revealed as a constellation. No later exchange addresses this. _open · agent · ex71_
- **Creatures answer the audience with a glow wave** — The agent planned a bell and filament glow that travels from crown to rim when the audience responds. The plan was not implemented in that exchange, and it is unclear whether the later bioluminescent wave is this design. _unknown · agent · ex76_
- **Constellation whale at the song's strongest moment** — A large creature emerges through the opening at a song's strongest moment, and was reported live (ex135, ex140). The arrangement can give one interior rise a whale and can leave a song without a visitor; the visitor uses the existing selectable whale. _partial · doc · ex135, ex140, docs/migrations.md, A whole song_
- **First Migration: a four-minute journey** — The agent designed the migration as intimacy, discovery, recognition, build, release, participation, afterglow and rebirth. The live version anticipates musical rises, draws inward, opens on release, and settles into an afterglow. _shipped · agent · ex135, ex136, ex140_
- **Pilot bell carries a music wave to other animals** — The pilot's bell sends an invisible wave of the attack's weight to other animals; the pilot ignores its own outgoing wave. A deliberate tap can still send a visible ripple. _shipped · doc · docs/migrations.md, Where the listener looks_

### Physics, bodies and architecture

- **Creatures with anatomy-driven locomotion** — Creatures should move through convincing propulsion that follows their anatomy. _open · agent · ex134_
- **Weight, inertia, drag and flexible bodies** — Bodies should have weight, inertia, drag, flexible structure and wakes. The agent noted Tim had rejected creatures that rotate like objects on sticks or travel as if attached. _open · agent · ex134_
- **Species and population: a creature behind the camera still affects a nearby swimmer** — Spatial neighbourhoods for interactive actors and instanced distant crowds; grow the population 10 times and count active actors. _open · doc · docs/world-architecture.md, The dimensions to scale_
- **General-purpose physics engine, Rapier as candidate** — The agent said not to introduce a full physics engine without demonstrated need. Rapier is a candidate for demanding rigid contacts, but it is not adopted. _deferred · doc · ex72, ex81, docs/world-architecture.md, Stack choices and reversal criteria_
- **Collisions: the decision and collision physics** — Tim asked for a decision on whether there are collisions. Collisions around selected landmarks and their responses shipped; collision physics across the creatures is not built. _partial · Tim · ex66, ex80_
- **Forces and collisions: solid, permeable, hazard, decorative** — Solid, permeable, hazard and decorative volumes are declared explicitly, and solid deflection has separate tests. _partial · doc · docs/world-architecture.md, The dimensions to scale_
- **Flight and contact owned by the pilot** — The pilot owns steering, coasting, hover, thrust, rider changes and solid contacts; the view reads the result. _shipped · doc · docs/world-architecture.md, Flight and contact_
- **Orrery is a solid body** — A pilot who flies into the orrery at home stops, and the impact is raised; the test pins existing behaviour. _shipped · agent · ex109_

### Exploration, research and test plans

- **Exploration as discovering how something works** — Discovery should be understanding a mechanism rather than finding another spectacular object. Proposal only. _open · agent · ex147_
- **Curiosity: a still image of a clue suggests a direction** — Exploration should be driven by questions; if the answer can only be found on autopilot, revise the clue. _open · doc · docs/return.md, What to borrow from other disciplines_
- **Fork test: one dark mass, two paths, three carriers** — A flower fills a carrier, the load changes which path it can afford, and a delivery makes the destination hospitable. One musical change alters the cost of the crossing. _open · doc · docs/return.md, The first bet_
- **Turn-around test: enter backwards and return later** — Enter backwards, leave before delivery, and return later; check whether the destination still tells a coherent story. _open · doc · docs/return.md, The first bet_
- **Blind protocol: guided and manually steered approaches** — Two unseen songs and two approaches; cuts are directed, delayed 1.5 seconds, or absent. Two of three reviewers must identify the intended sequence and prefer the directed take, and a quiet control must not invent a response. _open · doc · docs/foundation-release.md, Blind protocol_
- **Deeper study of the 10 to 15 strongest references** — The agent proposed a closer look at composition, motion, musical causality, pacing and emotional direction. The breadth survey did not cover this. _open · agent · ex148_
- **Reference guide of 95 games and experiences** — Tim asked for games with a similar vibe to Tetris Effect and a beetle-on-a-track game; the agent wrote docs/game-references.md with 95 entries, each with a link and a point to study. _shipped · Tim · ex148_

## Listeners together (social)

59 ideas from 71 input rows: 15 open · 6 partial · 2 unknown · 3 deferred · 2 rejected · 31 shipped

### Shared station and joining

- **Join within 500 ms of the server playhead** — A device that wakes or reconnects rejoins the current airing within 500 ms of the server playhead, and a device that falls behind is rejoined explicitly; karaoke and the visualiser follow each listener's synchronized playback. _open · doc · design-dot, A shared station that survives real networks_
- **Build the shared stream first** — Two devices join the same airing mid-song and recover after a disconnect, with local playback controls kept apart from station state. _partial · doc · design-dot, Build these five first_
- **Five things to build first: shared timeline with listener count** — A server-owned timeline with mid-song join and a listener count; mid-song join is shipped and the count is not. _partial · doc · design-muse, FIVE TO BUILD FIRST IN A NEW WORLD_
- **One global stream on a server clock** — Everyone hears the same stream at the same time, like a radio rather than a personal library; the server owns the timeline, and clients sync their clock and re-seek on drift. _shipped · Tim · thread 1 pos 235 and 402; PRD.md, Live radio / stream truth_
- **Join-at toast** — After 20 seconds, the first playback says "you joined at M:SS of this track — the whole school is here for this moment" (PRD); design-muse's version reads "You joined at 1:23 of this track" and shows once per load. _shipped · doc · PRD.md Round 20 ledger; design-muse 3. Interface_

### Skipping and voting

- **Skip vote rule** — A skip skips for everyone, so half of the active browsers, rounded up and capped at four, must vote: 1 to 2 listeners need 1, 3 to 4 need 2, 5 to 6 need 3, and 7 or more need 4 (MusicBot and Juqed cited as prior art). The rule came from a test user who did not know skip was global and suggested voting. _shipped · Tim · ex12, ex20, ex186; README Listener features_
- **Solo skip** — A single listener can skip without limit; a lone-listener complaint from an earlier thread (ex229) said a lone listener had to vote, and the README now says a solo listener can skip without limit. _shipped · Tim · ex186, ex229; README Listener features_
- **Pair skip with a 60-second confirm** — Either of two listeners can skip immediately; after one browser skips alone, it needs the other listener's support for 60 seconds, a value the agent chose as its own judgment. A skip also needs a playable successor. _shipped · agent · ex186; README Listener features_
- **Larger groups: one-tap vote with the count shown** — Groups of three or more vote with one tap, and the current vote count is displayed. _shipped · agent · ex186_
- **Skip ends with an explicit result** — A skip reports "skipped for everyone — the station moved on", or says why it failed, because the old local-looking feedback was misleading. _shipped · doc · PRD.md Round 17 ledger_

### Likes and reactions

- **Any emoji as a room reaction** — Tim said listeners should be able to leave any emoji, not one of four; the studio notes say to allow arbitrary emoji, and the agent kept it in the backlog. _open · Tim · ex199, ex201; docs/studio.md Listening notes and follow-up_
- **Crowd reactions summon luminous organisms and a rare shared sight** — Other listeners' reactions create small lights that gather into a collective response, and a strong reaction could awaken a phenomenon everyone sees; only reaction capture exists, in the lab replay. _open · agent · ex135_
- **Double-tap the lead to like** — Likes can be made by a double tap on the lead jelly; the heart button is shipped, and the double tap on the lead is not confirmed. _partial · doc · design-muse 3. Interface_
- **Like songs, with like counts** — Listeners can like songs and see counts, possibly anonymously; anyone can like a song without an account, and counts are stored per track. Shipped as a heart-jelly with counts in the Wake. _shipped · Tim · thread 1 pos 402; PRD.md Live radio / stream truth_
- **Likes count only when they land** — A double tap is guarded, a failed like reverts with a toast, and the server count is the truth. _shipped · doc · PRD.md Round 13 ledger_
- **Reversible hearts (unlike)** — Tim asked to be able to unlike; the agent found the server only counted likes upward, and hearts can now be undone. _shipped · Tim · ex67, ex69_
- **Like count stacks under the heart** — The count sits inside the button instead of floating over bright water. _shipped · doc · PRD.md Round 15 ledger_
- **Emote reactions: four kinds** — Heart, fire, tears and wow, with rate limits; Tim relayed his brother Brennan's idea that people should see others engage with the music. _shipped · Tim · ex67, ex70_
- **Timestamped reactions along the song (reaction moments)** — Reactions are tied to a point in the song, such as a heart at one moment; counts are stored per track and second, persist across restarts, and replays add to the same moments. _shipped · Tim · ex67, ex69, ex70_
- **Shared visual wave** — A burst of reactions from several listeners sends a shared luminous wave through the scene; Tim relayed Brennan's "emote fuel" idea that enough reactions could boost the jellyfish. _shipped · Tim · ex67, ex69, ex70_

### Sharing songs, films and replays

- **Replay of anonymous crowd reactions and station changes** — The replay records four reaction kinds (heart, fire, tears, wow) with a group flag, plus station airing and archive changes; no names, text or ids are stored. Committed locally. _partial · agent · ex126_
- **Personal replay must not change the live station** — The agent found that Skip during a personal replay could change the station for everyone, and said it would fix it; the record does not confirm the fix, though private replay did ship (ex20). _unknown · agent · ex9_
- **Share preview image is untracked** — A review found the Open Graph image referenced a file that was not committed, so shared links show no picture; no fix is recorded. _unknown · agent · ex47_
- **Share a song or an exact moment** — A visitor can share a song, or send a shared-moment link to the exact passage at a timestamp; Tim asked for a share button in song details, and it now appears there, including for library songs (the main player already had one). _shipped · agent · ex11, ex197, ex201; README Listener features_
- **15-second portrait film** — A 15-second film with animated jellyfish, lyrics and audio, made on supported browsers as a sharing format. _shipped · agent · ex11; README Listener features_
- **Montage film of renders synced to station music** — A 24-second film of renders, synced to station music, was published. _shipped · agent · ex47_
- **Skipping a replay returns to live radio** — Skipping a replay returns the visitor to live radio. _shipped · doc · README Listener features_
- **160 shared recordings survive archive rotation** — The last 160 distinct shared recordings are kept after the archive rotates. _shipped · doc · README Listener features_

### Archive and library

- **The Wake: labelled river of cover-faced jellies to replay** — Recently aired songs in a labelled archive with replay, like counts and cover art; each past track is a jelly sized by likes and tinted by tags, and pooled history jellies shipped in Round 20. Built by the agent as the answer to the constellation complaint. _shipped · agent · thread 1 pos 1866; design-muse 2. The world_
- **See the songs you liked** — A Liked sort is in the Library. _shipped · Tim · ex67, ex70_
- **See how many people liked each song** — The Library shows like counts and a Popular sort. _shipped · Tim · ex67, ex70_
- **Encore: popular songs come back** — The most popular songs can return as encores. _shipped · Tim · ex67, ex70_

### Presence and listener counts

- **Count failures where a late listener misses a side** — Track results over the first cycle and on later returns, and count failures for a listener who joins late. _open · doc · docs/drive-home.md Decision_
- **Listener "your lens" chips** — Pasted links become lens chips that tint the listener's mote and are blended under the owner's taste; each chip can be removed. _open · doc · design-muse 3. Interface_
- **Set-piece: first open mid-song with a listener count** — The school fades in mid-song with "LIVE - 37 people hearing this exact moment" and the karaoke line already sweeping; the count is not shown. _open · doc · design-muse 5. Set-pieces_
- **Live listener count and LIVE pill** — The room service counts active peers, and the pill reads "LIVE - same song for everyone." An earlier note (ex69, ex70) reports the count shipped; the current docs say the LIVE word is shipped and the count is not, and the two design docs disagree (design-dot says to omit the count rather than invent presence). _partial · agent · ex69, ex70; design-muse 3. Interface; design-dot_
- **Each listener is a small mote near the lead** — Each present listener is a tiny mote; the shipped motes "claim no presence," so the listener count is not shown this way. _partial · doc · design-muse 2. The world_
- **Presence expiry and vote reset** — Presence expires after 25 seconds without a live check-in, and votes clear on rollover and on restart; counts are anonymous browser counts, not verified people. _shipped · doc · README Listener features_
- **Opt-in country flags instead of a map** — Tim said he did not want a map and preferred the visual experience; optional country flags shipped, and coordinates are not collected. _shipped · Tim · ex67, ex69, ex70_

### Shared world and synchronized events

- **Social scale: shared event IDs and sparse pose snapshots** — Shared event IDs and timestamps, with optional sparse pose snapshots for nearby active visitors only; the proof requires late join, reconnect, duplicates, missing packets and no opt-in, and a crowded room cannot allocate unbounded effects. _open · doc · docs/world-architecture.md, The dimensions to scale_
- **Synchronized multiplayer** — Tim asked how people in the scene could interact, possibly by sharing a seed and broadcasting coordinates over websockets; multiplayer creature synchronization was left unfinished, and the foundation defers it because none is required for the first two encounters. _deferred · Tim · ex67, ex70, ex81; docs/world-architecture.md, Decisions that need evidence_
- **Other deferred world items: physics, entity framework, visual editor, model training** — General physics, a full entity framework, a visual editor and a model-training project are deferred; none is required for the first two encounters. _deferred · doc · docs/world-architecture.md, Decisions that need evidence_
- **Late joiners do not recover another listener's flight** — A late joiner does not recover another listener's exact flight; history is bounded and local to the visit. _shipped · doc · docs/world.md, Orchard of Suns_
- **Local call that passes through neighbours** — A strong onset after a quiet interval starts a local call; a swimmer that receives it lights up and passes it to close neighbours. The pilot has right of way, and people who flew to different positions need not see the same chain. _shipped · doc · docs/world-architecture.md, Physical school and visual rigs_
- **Airing time keys social events** — Shared events are keyed by recording and airing start; a replay stays private, and a seek is not broadcast as a new reaction. _shipped · doc · docs/world-architecture.md, Three kinds of time_

### Retune directives

- **Global retune: the last listener sets the course** — Retune is global, so the last listener to speak sets the course for every listener. _shipped · doc · PRODUCT.md, Product truth_
- **Retune directives** — Anyone can send a free-form directive that reshapes the next song (the source heading calls this a listener's vote mechanic); light touch is the default, and Equal blend and Let Tim's taste lead are creative instructions, not measured mixes. _shipped · doc · README.md, Listener features_

### Listener feedback and taste

- **See how people engaged (re-listens, drop-off, skip points)** — Tim asked how people engaged with songs; timestamped reactions give part of this, and re-listen and drop-off data are not built. _open · Tim · ex67_
- **Log listener feedback without changing taste globally** — Do not infer dislike from a disconnect, a private seek or a single skip; log feedback at first without changing taste globally. _open · doc · docs/studio-programming.md, Program the next few songs_
- **Taste measured from voluntary replay, saves and early exits** — Use this only when exposure, position, listener and backup status are known, and never require owner grading; if evidence is sparse, say preference unknown. _open · doc · docs/principal-songwriter.md, Smallest comparison (Release decision)_
- **Count listener reports as votes** — Rejected: reports stay private and approximate, and they never count as votes. _rejected · doc · docs/studio.md, Listening notes and follow-up_

### Audience, access and product direction

- **Winning product for sharing musical moments** — Tim relayed a test user's doubt that "send a moment" felt weird and asked whether any proven product shares musical moments this way; no answer is recorded. _open · Tim · ex12_
- **Other proven social features** — Tim relayed the test user's suggestion for other proven social features; no feature is recorded. _open · Tim · ex12_
- **Make the station something people would share** — Tim asked the agent to rely less on his testing and aim for what it believes will go maximally viral; the record shows no viral-directed feature. _open · Tim · ex9_
- **No incognito launches for ordinary users** — Tim does not want any user to be able to start incognito stations; for now, access depends on knowing the URL. _open · Tim · ex363_
- **Keep the Chinese-language station content and add personal listening** — Tim does not want to remove content some listeners like, and he wants to hear his own music too. _open · Tim · ex363_
- **Spotify-style listener profiles** — The agent's summary of Tim's earlier words said these could come later; no reason is recorded. _deferred · agent · ex2_
- **Public joins, per-person accounts or anonymous sessions** — Rejected: this is one owner's private collection, so there are no public joins, per-person accounts or anonymous sessions. _rejected · doc · docs/private-stations.md, Access and storage_
- **Spotify and YouTube Music links for real references** — Tim suggested links for real songs and artists and said it could wait; the ex179 reply reports Spotify and YouTube Music reference searches in song details. _shipped · Tim · ex174, ex179_

## Station tuning and listener requests

Rows in: 129 · rows out: 102 · open 42 · partial 10 · unknown 6 · rejected 4 · superseded 1 · shipped 39 · deferred 0

### Typing a request and quick taste

- **Unbounded steering** — The station should answer any musical request. A Senegalese mbalax test showed the selector understood unfamiliar music poorly, and no fix is recorded. _open · agent · ex4_
- **Mood, scene and imagery requests** — Requests such as "the sound of wind through an empty playground" should be first-class inputs, not only song, artist or album names. No build is reported. _open · Tim · ex181_
- **Free-text creative intent kept whole** — Requests that do not fit a fixed vocabulary, such as "a song about a dog that does not recognise you but is a disco track", should stay intact instead of being reduced to tags. Not built. _open · agent · ex268_
- **Requests are radio-station requests** — Tim said a request is "actually like a radio station request not a song request". The next step was to separate programming, interpretation and performance. No station change is recorded yet. _open · Tim · ex333_
- **Two-artist blend request** — A listener names two artists and the station makes a new song from what they share. Single-artist tuning exists; the two-artist blend is not recorded as built. _partial · agent · ex2_
- **Gender and identity cues in the reading** — Tim said a female artist was not reflected in the reading and asked that such traits be captured when they matter, without fixed rules. No report says whether this changed. _unknown · Tim · ex160_
- **Free-text note steers the station** — Any visitor can type a note such as "happy song Imogen h.", "Willie Nelson vibes but hop hop" or "I feel sad", and an agent reads it into steering, including feelings or the sound of wind. The directive applies to the next song written. _shipped · doc · thread 1 pos 235, ex53, ex55, ex160–161, PRD Retune_
- **Instant artist or song redirect** — Name an artist or song in one field and the station changes at once, falling back to the words if the catalogue is slow. _shipped · Tim · thread 1 pos 1905_
- **Quick taste with several artists** — "A, B and C" is split and each name resolved, with a four-second limit and a partial flag. Tim called quick taste "extremely reliable". _shipped · doc · PRD R20_
- **Artist request steers toward that sound** — Typing an artist name gives a strong steer toward that artist's sound, deployed quickly. _shipped · Tim · ex160–161_
- **Very indirect requests** — Requests such as "the song the president really likes, ancient Greek style, plus xQc" are handled; the unidentified song is left open. Four live tests are reported. _shipped · Tim · ex171_
- **Request field on the player** — The request feature was buried in the drawer; a text field now sits on the player. _shipped · agent · ex69, ex70_

### Listener taste and anchors

- **Living taste that learns** — Taste keeps learning from skips, repeats and discoveries, with its different dimensions kept separate. Proposed; not built. _open · agent · ex4_
- **Suno-style weirdness and style sliders** — Suno's Safe-to-Chaos and Loose-to-Strong sliders were the model. Only the taste-bias part was built; no weirdness control is recorded. _open · agent · ex6_
- **Spotify taste import polish** — Spotify import is listed as low-priority polish, since the public-page scrape already covers it. _open · doc · ROADMAP section 2_
- **Preview a taste source before using it** — A public Spotify or YouTube link is previewed with title, artist and tags before the visitor chooses "Use as inspiration". Scraping is public-only, with no sign-in and no silent indexing. _open · doc · design-dot_
- **Shared, anchored, varied music for a feeling** — The station is a continuing sequence that the listener tunes over time; the strongest run of original music is the goal, and each single is only evidence. _open · doc · docs/vision.md_
- **Listener situation sets the tone** — Tim's recalled note said music should set the scene's tone. Open question: how far a listener's situation should shape the music without becoming the plot of every lyric. Plan: test opening runs and returns from different join points. _open · doc · chunk-06 ex229, studio.md Active decisions item 1_
- **Styles and genres the listener can customise** — Listeners can ask for a kind of music, and a retune directive exists. Full style control was not built as a separate feature. _partial · Tim · thread 1 pos 235_
- **Recent plays, requests and likes steer what comes next** — The station remembers recent plays, requests and likes and uses them to pick the next songs. The pipeline is meant to feed listener response back into each choice, which is not confirmed as complete. _partial · agent · ex3, ex28_
- **Adjustable taste bias** — A four-level choice in the player: request only, light touch, equal blend, or Tim's taste leads. Tim's taste is the default; zero leaves the listener's library out of the writing brief. Reference picks rotate when an artist repeats. This answers the complaint that the station replayed the library by default. _shipped · agent · ex2, ex6, ex8_
- **Taste from playlists and listener sources** — Paste a Spotify username, playlist link, YouTube link or song list; public pages are scraped and "mix in <name>'s taste" blends that shelf into the templates. Track credits are stored without guessing styles. The original ask was YouTube playlists and liked songs. _shipped · doc · thread 1 pos 0, PRD R2, PRD R3, README_
- **A request is a lens, not a replacement** — Listeners can ask for anything; the station returns the version Tim would most like, anchored in his library. _shipped · doc · PRD product truth, PRODUCT.md_

### Queue, backups and playback continuity

- **Program manual skips and backups from real songs** — Manual skips and backups come only from songs that are actually available. Repeats are guarded, but soft spacing is relaxed before silence. _open · doc · studio-programming, Program the next few songs_
- **Stream stops when nobody listens** — The stream does not run with no one there, and one listener leaving does not break the experience. Presence is saved: a return within 90 seconds changes nothing, and longer absences shift the start time instead of jumping ahead. Tim also wanted the music to keep going only while someone listens. _unknown · Tim · ex59, ex62, ex104_
- **Current song keeps playing during a request** — The current song plays on while a request is applied. New music gets priority over older requests, and a full queue moves the spare to the archive as a B-side. _shipped · doc · ex53, README_
- **Several songs queued ahead** — Three backup songs stay ready, and fresh songs come first. _shipped · Tim · ex59, ex64_
- **Skip works with an empty queue** — A skip with no queued song no longer fails as stale; the next song comes from the queue or the archive. _shipped · agent · ex62_
- **Finished song does not loop** — A song loops only when it is the only playable song, not while other songs exist. _shipped · agent · ex62_
- **Retune does not wait for the old song** — Retune stops the in-flight chat, render and cover requests at once, instead of waiting up to five minutes for the old song. _shipped · agent · ex62_
- **Unplayable queued songs are dropped** — A broken queued track is dropped and never goes on air. _shipped · agent · ex62, ex64_
- **No generation with no listeners** — Generation is skipped if the audience leaves after writing and before rendering. _shipped · agent · ex62_
- **Reload resumes the station** — Reloading the page used to start the same song from the beginning; reconnect continuity now keeps the station's position. _shipped · Tim · ex59, ex64_
- **Older songs kept in the library** — Songs are no longer deleted after 60 history entries; rotation moves into the searchable library. _shipped · agent · ex69, ex70_
- **Backups follow the tuning** — Archived songs are scored by how well they match the tuning, with fresh songs and encore votes first and recent repeats set aside. No extra AI calls. _shipped · Tim · ex162, ex164_
- **Free play clears a request** — Choosing Free play clears the request. _shipped · doc · README_
- **Radio never silent for a new listener** — An idle timeline freeze and a rewind of the last track when the queue drains mean a fresh listener never finds an empty queue. _shipped · doc · PRD R6_

### Research and interpreting a request

- **Use the eight known eric404 titles first** — Research starts with the eight known titles, then samples large catalogs by era. _open · doc · studio-programming, Research that changes the next song_
- **Structured creative direction step** — A step reads any listener request and produces sound, writing and creative direction, which the songwriter then writes from. The live director already sends structured JSON; this separate step is not built. _open · agent · ex268_
- **Train on live-shaped request text** — Tim asked whether training on what people type into the request box beats synthetic training prompts. The agent recommended live-shaped inputs plus some natural-language-only examples. Not tested. _open · Tim · ex268_
- **Requests as explicit requirements** — Keep the original note, and record each requirement, exclusion, reference and range with its basis, scope and uncertainty. The listener's words outrank inferences. _open · doc · studio-programming, Understanding a request_
- **Resolve artist, release and recording IDs first** — Ambiguous matches are quarantined. Each stored observation records source, retrieval time, use permissions, confidence and extractor version. _open · doc · studio-programming, Research that changes the next song_
- **Protect the live studio** — Use the local snapshot for private feelings and well-resolved requests. Identity lookups for unknown named references run in the background while the present song plays. _open · doc · studio-programming, Protect the live studio_
- **Beatport-style tempo and key data** — Tempo, key and subgenre data from Beatport-like catalogs was proposed. Beatport appears among the web sources, but there is no separate tempo and key lookup. _partial · agent · ex170, ex179_
- **Last.fm and MusicBrainz lookups** — Related artists and community tags from Last.fm, and artist disambiguation from MusicBrainz, were proposed. No later report mentions either. _unknown · agent · ex170_
- **Explicit preferences beat research** — Explicit listener preferences should win over research, and the model should reconcile conflicting evidence. No later report confirms this. _unknown · agent · ex170_
- **Limit extra style searches** — The model searched "glitch" on its own, which could reinforce a wrong guess. Restricting extra searches to styles the listener named was planned; no later report confirms it. _unknown · agent · ex171_
- **Failed second reading keeps the listener's words** — When a second reading fails, keep the listener's words and catalog genres. A catalog lookup verifies an artist credit, not the sound. _unknown · doc · studio.md, three-artist rehearsal_
- **Send the whole note out for enrichment** — Rejected: only validated public entities and bounded research questions leave the station. _rejected · doc · studio-programming, Understanding a request_
- **Keep personal context out of shared profiles** — Rejected: one listener's personal context never becomes part of a shared artist profile. _rejected · doc · studio-programming, Understanding a request_
- **Substitute a more famous artist for an unknown reference** — Rejected: if identity stays unclear, use only the reliable parts of the note. _rejected · doc · studio-programming, Protect the live studio_
- **Five-stage steering pipeline** — Understand, investigate catalog, interpret, compose and review, reported live. _shipped · agent · ex161_
- **Artist names read as the wrong artist** — A request for "eric404" was read as Eric B. & Rakim. The fix uses the stronger model and keeps unusual artist names. _shipped · Tim · ex169_
- **Failed readings are retried** — A failed reading could leave unrelated library music on air indefinitely; failed readings are now retried. _shipped · agent · ex169_
- **Catalog genres carried into writing and review** — Verified catalog genres pass through songwriting and editorial review. _shipped · agent · ex169_
- **Web research for the musical director** — After Tim asked why the station relied only on catalog metadata and model knowledge, the station gained web search. _shipped · Tim · ex170, ex171_
- **The model decides whether to research** — A nostalgic-summer request ran zero searches in the live test. _shipped · agent · ex171_
- **Music keeps playing during research** — Music continues while research runs or fails. _shipped · agent · ex171_

### Musical direction and variety

- **Steering too weak for distinct styles** — Simple songs came out generic, and children's music, with its own sound and lyric patterns, was not reproduced. Not reported as fixed. _open · Tim · ex174_
- **Director carries continuity, not the writer** — The writer was being asked to act as the DJ. The agent proposed moving continuity into the programming layer; not built. _open · agent · ex184_
- **Five directions are a replaceable technique** — Five directions should stay a swappable technique; variety should be defined by what the music is meant to do. _open · agent · ex188_
- **Director decides which dimensions matter** — Rather than a field for each dimension, which would become a formula, a director decides which dimensions matter for each request. _open · agent · ex202_
- **Suppress recently aired hooks and titles** — Recently aired hooks and titles are suppressed even when renamed. Repeated exposure and excessive novelty are measured together. _open · doc · studio-programming, What a handoff means_
- **Retain both directions for contrasting artists** — For contrasting artists, keep both as directions and blend only within one direction. A catalog match gives no vocal traits; for an open note the writer may invent the premise. _open · doc · principal-songwriter, From a request to a recording_
- **Musical individuality** — Consecutive songs should feel different while belonging to one station. Rotation and creative changes shipped; whether listeners hear it is not yet shown. _partial · agent · ex188, ex191_
- **Reference fidelity** — An artist request should produce music with that artist's recognisable traits. Artists now get distinct turns; fidelity is not yet measured. _partial · agent · ex188, ex191_
- **Round-robin direction rotation** — The first release rotated approved directions in order; the new picker replaced it. _superseded · doc · studio-programming, Programming a return_
- **Average sound replaced by distinct directions** — Two named artists had produced the same average sound each time, and contrasting steering did not change songs. Each song now pursues a distinct direction. _shipped · Tim · ex174, ex179_
- **Sparse-vocal keyword selector removed** — A regex supplied a sparse-vocal example even when the request asked for dense vocals. The selector was removed; each direction now gets its own vocal role. _shipped · agent · ex184, ex185_
- **Solo and fusion references kept distinct** — A solo request gets only its artist's references, and a fusion keeps both. Only a complete match to a catalog artist name narrows the evidence on one turn; an invalid pick leaves all evidence. _shipped · doc · ex189, ex191, studio-programming, Programming a return_
- **Direction picker with cooldown** — Unused directions come first, then recent ones rest, then the oldest returns, so requested directions come back reliably. _shipped · doc · ex190, ex191, studio-programming, Programming a return_
- **Requested sound gets its own turn before blends** — Each requested sound, including a named artist, gets a dedicated turn before optional blends, so it is not crowded out. Regression tests cover explicit overrides, fusions and single routes. _shipped · doc · ex332, ex336, vision.md, studio.md Active decisions item 1_

### Programming the sequence

- **Program the station like a DJ** — Songs are sequenced so a set has tension, relief, discovery and continuity. Adaptive programming is still planned; a DJ research entry was saved. _open · agent · ex28, ex181, ex188_
- **Judge the station by how songs follow each other** — Hold the recordings fixed and compare the actual order with another order. Track missed promises, time until a requested side first appears, and how often a backup breaks the spell. _open · doc · ex336, vision.md Where the limit comes from_
- **Program the next three songs** — Build alternatives for the next three positions, score fit, continuity, contrast and under-represented facets, then sample among strong ones with a logged seed. Commit only the next draft and never cancel an accepted song. _open · doc · studio-programming, Program the next few songs_
- **Connected first recording after a retune** — The first new recording after a retune should sound clearly connected. Afterwards the set holds, contrasts, resets or returns, depending on the request. Joining midway does not restart the set for everyone. _open · doc · studio-programming, What a handoff means_
- **Follow the failure** — If written choices stay narrow, change selection or audition another writer. If text changes but performance does not, test a rendering control. If strong tracks feel wrong together, improve sequencing. _open · doc · studio-programming, In order of commitment_
- **Adapt song length to listening time** — Song length should adapt to how long each listener actually stays, including someone who joins halfway through; an hour was only an example. _open · agent · ex334_
- **Gateway musical controls** — The gateway's new musical controls are live. _shipped · agent · ex336_

### Retune on screen

- **Retune sheet shows anchor and lens apart** — The sheet shows the station's anchor and the visitor's lens separately, for example "Station anchor: off-kilter soul. Your lens: an empty laundromat at midnight." _open · doc · design-dot, Where everything lives_
- **Bounded fair retune queue** — Submissions are accepted in bounded, fair order, one pending per visitor, and never interrupt the current track. _open · doc · design-dot, Where everything lives_
- **Up-next line names only ready tracks** — The up-next line names a track only when it is ready; otherwise it says "A new track is taking shape" or "Nothing queued". A bottom-bar line reads "next: generating from directive X" with a progress ring. _open · doc · design-dot, design-muse §3_
- **First retune as a coloured current** — The retune is one text field. The first retune shows as a coral knot on the seam with an "In line" status, flows through the school as a coloured current, and is credited on screen when the track starts. The current directive is always shown; the on-screen credit is not confirmed. _open · doc · design-dot, Three first visits; design-muse §3, §5_
- **Console status messages** — The console says "In line — shaping a track from your words" or "the station is bent to X". The design also asks for "Aired" and "Didn't air" states, which the docs do not show as shipped. _partial · doc · PRD R20, design-dot_
- **Retune only before the next track is committed** — A retune is accepted only before the next track is committed; otherwise the sheet says the request is in line for a later track. _partial · doc · design-dot, A shared station that survives real networks_
- **Directive shown on screen** — The screen states the directive the station is tuned to. _shipped · doc · PRD Retune_
- **Console drawer** — One edge tab, CONSOLE, holds the retune, taste, feed, up-next and archive panels; the main screen shows only the world. _shipped · doc · PRD R6_
- **Retune plus vibe presets, no accounts** — Quick preset chips let a visitor retune without typing. Retune and presets are the customisation; the product has no accounts. _shipped · doc · PRD Retune, PRODUCT.md_

### Private and multiple stations

- **Several stations, including genre and mode stations** — Genre or mode stations (work, study, exercise) were relayed from Tim's brother. Deferred at first to keep one live station for the shared experience and contain compute costs. Later Tim wants people to join or start stations, each configured differently, with spin-offs equal to the main station. _open · Tim · ex67, ex70, ex363_
- **Start a station from a song, artist or playlist** — Start a station from a song, artist, mashup or playlist, as in Spotify and YouTube Music radio. Not reported as built. _open · Tim · ex160_
- **Experimental station changes stay private** — Station changes under experiment stay out of the public station. No decision on whether or when to ship them is recorded. _open · agent · ex336_
- **Personal mix from the library** — A Mix toggle plays the next song in the current list privately; replays are marked "Private, only you". _shipped · agent · ex67, ex68, ex70_
- **Private stations and singles** — A private station keeps making songs while you listen: a one-time link pairs your browser, a request finishes even if you leave, and going back to shared radio rejoins the public broadcast. Linked from the Play and learn row. _shipped · doc · vision.md, private-stations.md My stations_

### Writing, casting and occasion requests

- **Keep listener context on occasion requests** — Do not remove listener context automatically. A request about an engagement must keep that subject. _open · doc · drive-home.md Decision_
- **Pair "for an occasion" with "about an occasion"** — The next test pairs for an occasion with about an occasion, a steady sound with alternation, and a required fusion with a rotation. _open · doc · drive-home.md Decision_
- **Separate casting for each alternative** — For a request naming several artists, each alternative gets its own texture, register or articulation. Giving every writer the whole blend mixes the artists back together. _open · doc · studio.md, Current focus_
- **Honour rhythm-only or no-singing requests** — Respect a listener who wants just the rhythm, no singing, or a different vocal character. _open · doc · studio.md, Current focus_
- **Line density and rests from timed lyrics** — Line density, refrain returns and vocal rests come from permitted timed lyrics. Source lines never go into the writer or an evaluation log; a missing transcription counts as unknown. _open · doc · studio-programming, Research that changes the next song_
- **Interpret a request into words to sing** — Keep the original text and tuning revision, flag conflicts between hard instructions, and automate only unambiguous checks. _open · doc · principal-songwriter, From a request to a recording_
- **Repeat of the drive-home set** — The narrow rotation change is kept for further use. Two sets were recorded and no preference verdict has been reached. _partial · doc · drive-home.md Decision_
- **Follow the feeling or stay closer to the story** — Two writer settings were compared on the same request. Both sets are playable and neither shows a preference. _partial · doc · drive-home.md, Two sets to play_
- **Learn combinations from single recordings** — Rejected: tempo, vocal density and instrumentation are never sampled as independent averages. _rejected · doc · studio-programming, Research that changes the next song_

## Player and listening experience

94 rows: 45 shipped · 21 partial · 20 open · 7 unknown · 1 superseded

### Tune-in, playback and controls

- **Pause on a live station** — A test user could not tell what pause means on a live station. No change is recorded. _open · Tim · ex12_
- **Phrase-aware joins between songs** — Play each full master cleanly by default. Consider mixing only at high confidence, and test clean joins before adding crossfades. _open · doc · docs/studio-programming, item 1_
- **Listen live gesture on first visit** — One "Listen live" tap starts audio. The tune veil covers that first tap. _partial · doc · design-dot "Where everything lives"_
- **First visit enters mid-chorus** — The title is legible above Listen live. After the tap, the visitor joins mid-chorus with no sign-up or gesture lesson. Mid-song join is shipped. _partial · doc · design-dot "Three first visits"_
- **Sleep timer fade and dock countdown** — The More sheet design adds a fade and a countdown in the dock. design-muse asks for 15, 30 or 60 minutes or end of track, with audio fading and the world dimming to near-black. Shipped sleep uses 30, 60 and 90 minutes. _partial · doc · design-dot "More sheet"; design-muse "3. Interface"_
- **Purpose of sleep unclear** — A test user was unsure why anyone would use sleep. The record does not say what the feature is or whether it changed. _unknown · Tim · ex12_
- **Tune-in veil and the first tap** — Audio must not start before the listener taps Listen. A veil asks for that first tap, Enter or Space dismisses it and moves focus to Play, and the timeline advances either way. _shipped · agent · ex9; PRD Round 17_
- **Mute control is obvious** — A test user could not work out how to mute. Live muting shipped. _shipped · Tim · ex12, ex20_
- **Sleep timer and spacebar play/pause** — The sleep timer offers 30, 60 and 90 minutes or off. A slept station stays asleep across track changes until an explicit play. Spacebar toggles play except in text fields. design-dot proposes 15, 30 and 60 minutes plus custom. _shipped · doc · PRD Round 4, Round 13 ledger_
- **Back button: previous track, restart, rejoin live** — A standard back button steps to the previous track, restarts the current one, or returns to live. The Previous control restarts privately, steps back and rejoins live. _shipped · Tim · ex174, ex179, ex181_
- **Volume slider removed from the phone deck** — OS media keys control volume on phones, and the slider no longer collides with the console tab. _shipped · doc · PRD Round 7 ledger_
- **Visible playback progress** — A 3-pixel progress line on the now-playing shard shows how far the song has played. _shipped · doc · PRD Round 7 ledger_
- **Skip immediately when alone** — With one listener or fewer, Skip acts at once and the button says Skip. With more listeners, it opens the vote dialog. _shipped · Tim · ex59, ex62, ex63_
- **Skip works after a throttled background tab** — After 25 seconds without a check-in, a click was rejected as stale. A vote now counts as a check-in. _shipped · agent · ex62_

### Archive, replay and the Wake

- **Archive pinholes and dated bends** — Aired tracks appear as pinholes behind the school, with a curated handful at first. In archive view they sort into dated bends. An encore has its own mark, and no rarity is tied to listening. _open · doc · design-dot "The place"_
- **Library of every retained song** — Songs were deleted after 60 entries, and Tim wanted the full history kept. The Library holds searchable, paged, replayable songs, and 59 were available at release. design-dot says the searchable list is not confirmed, so the status is unknown. _unknown · Tim · ex67, ex68, ex70; design-dot "Where everything lives"_
- **Scrubbing and seeking like a music player** — Drag or tap the timeline to seek privately, seek with the keyboard, and rejoin live at any time. design-dot lists scrub for the archive track, and says it is not confirmed. _unknown · Tim · ex181; design-dot "Where everything lives"_
- **Keep the station playing from the archive during training** — The agent said radio playback can continue from the archive while live production pauses during training. The record does not say whether this was verified. _unknown · agent · ex223_
- **Constellation of stars for aired songs** — Each aired song was a star in the sky, and tapping one replayed it. Tim said the constellation looked wrong and did not know what it was. Round 12 retired it in favour of the ARCHIVE entry and the Wake. _superseded · Tim · thread 1 pos 1683; PRD Round 6, Round 12 ledgers_
- **Replayable archive and the Wake** — Aired songs are saved with their air time, up to a cap. The labelled ARCHIVE entry opens the Wake, a river of jellies with a time rail. A tap replays a song privately, marked "replay - station continues live", with a way back to live. _shipped · Tim · thread 1 pos 402, pos 1683; PRD Live radio and Round 12; ROADMAP section 1 row 5; README "Listener features"; design-muse "3. Interface"_
- **Archive playback badge with pinned Back to live** — Replay shows an "Archive playback" badge and a pinned Back to live button. _shipped · doc · design-dot "Where everything lives"_

### Up next, status and feed

- **Studio failures shown in the interface** — The interface should explain what the studio is doing and where it failed. _open · agent · ex143_
- **Follow-along feed** — A live ticker and a console feed are shipped (Round 6). The feed sheet lists retune accepted, track shaping, now airing, and encore or reconnecting, read from server state with no fake progress bar. design-muse proposes a drawer where each entry jumps to its track; the tappable jump is not confirmed. _partial · doc · PRD "Follow along"; design-dot "Where everything lives"; design-muse "3. Interface"_
- **Top strip with station status spelled out** — A thin strip says "LIVE · Jellyfish Jam" and states the current status. Round 14 shortened it on phones. _partial · doc · design-dot "Where everything lives"; PRD Round 14_
- **Honest On air, Reconnecting and Encore states** — Local mute does not stop the station, and the state word is shown honestly. _partial · doc · design-dot "Where everything lives"_
- **History, retuning and the now-versus-next model** — A test user could not tell history from the live station, or now from next. The agent reported clearer station navigation, but the record does not show the logic was redesigned. _partial · Tim · ex12, ex20_
- **Up next panel and studio card** — An Up next panel with a studio card (stage, clock, detail) and a NEXT line under the progress bar show what plays next and what the studio is doing. A listening panel shows what is on air and next. Also covers a recalled listener complaint with no outcome recorded (ex229). _shipped · Tim · ex59, ex63, ex229; README "Listener features"_
- **One LIVE word for status** — The three status dots and the extra status chrome became one word: "● LIVE — same song for everyone" on desktop and "● LIVE" on phones. Encore shows in coral. _shipped · Tim · thread 1 pos 1159, pos 1683; PRD Round 12 ledger_
- **Live ticker under the transport** — The newest studio-feed event shows on one line. _shipped · doc · PRD Round 6 ledger_
- **Blank feed and queue fixed** — A leftover code reference blanked the feed, tank queue and Wake from Round 12 until it was fixed. _shipped · doc · PRD Round 16 ledger_
- **Dashboard reachable from the main app** — The studio view opens from More, On air, and a recent song's details. _shipped · Tim · ex207_
- **Web sources behind a station tuning** — The Request panel has an expandable Web sources list. Production cited four sources. _shipped · Tim · ex172_
- **Premiere label on first airings** — "LIVE · PREMIERE" marks a track airing for the first time. Older recordings with uncertain broadcast history stay unlabelled. _shipped · Tim · ex181_

### Camera and movement

- **Camera gives way to manual input** — There is no transfer jump and no involuntary camera takeover. Manual input wins on the next simulation step. _open · doc · docs/foundation-release, gate 2_
- **Free camera: pull back, pan, pinch zoom, mobile game controls** — Tim asked for pull-back, panning, pinch zoom and mobile game controls. Orbit and pinch were built. The full vertical orbit was still stuck at the poles at the 19:32 check. _partial · Tim · thread 1 pos 1334_
- **Camera follows its target within one pixel and returns to the guide** — Tested in portrait and landscape, including pinch cancellation and a disappearing target. Comfort on a phone is not judged. _partial · doc · docs/foundation-evidence, gate 2_
- **Free orbit through both poles, no limits** — The camera rotates with no vertical limit. It shipped as an unclamped pitch with a continuous up-vector. _shipped · Tim · thread 1 pos 1388, pos 1683, pos 1857_
- **Mouse wheel zoom and standard controls on desktop and phone** — Tim asked for wheel zoom and industry-standard controls on PC and phone. The release added wheel zoom and touch controls. A later recalled entry (ex104) names the same request but has no evidence in its chunk. _shipped · Tim · ex59, ex64, ex104_
- **Swimmer turns toward its direction of travel** — The swimmer turns toward where it moves, and the arrow keys turn it. _shipped · Tim · ex66_
- **Auto-return to autopilot after idling** — The guided flight resumes after 35 seconds with no input. _shipped · Tim · ex67, ex70_

### Interface layout and clutter

- **Player layout smaller so the visuals are not covered** — Tim said the UI takes too much vertical space and gets in the way of the visuals. The agent listed a more compact player as backlog. A dedicated player pass to give the world more vertical space is also open. _open · Tim · ex199, ex201; docs/studio, listening notes_
- **Audit the UI and strip anything unneeded** — Tim asked for an audit of the whole UI. The chrome was reduced and the Wake added; the full audit is not recorded as complete. _partial · Tim · thread 1 pos 1683_
- **Controls appear only when needed** — The agent's principles said controls should be discoverable but not permanently visible. Hairline controls were used, then reduced after the first shots were called not world class. _partial · agent · ex2, ex7, ex8_
- **Bottom dock with cover, title, play/mute, Archive, Retune and More** — Labelled Archive, Retune and More buttons sit in the dock. The current transport cluster covers part of this. _partial · doc · design-dot "Where everything lives"_
- **Station heading looks low quality** — A test user said the "Jellyfish Jam" heading looked low design quality. No change is recorded. _unknown · Tim · ex12_
- **World is the interface, with the UI out of the way** — Tim asked to move the UI aside without losing important parts. The UI now sits on top of the scene, and Rounds 14 to 16 enforced this on every surface. _shipped · Tim · thread 1 pos 1107; thread 2 pos 129; ROADMAP section 0; PRD Rounds 14-16_
- **Hide the player for an uninterrupted view** — A way to hide the player was added to the listening options. _shipped · agent · ex44_
- **Controls placed with intent** — Transport is centred in the thumb zone, archive sits bottom-left, the console lantern bottom-right, and the lens chip top-right. _shipped · doc · ROADMAP section 1, row 4_
- **Brand bar hidden on phones, plain text plate** — The brand bar is hidden on phones, and the now-playing plate has no glass or border. Tim's screenshot had shown three stacked boxes over the world. _shipped · doc · PRD Round 14 ledger; ROADMAP section 3_
- **Ticker lifted above the archive row** — The status ticker no longer collides with the archive button at 430 by 932. _shipped · doc · PRD Round 15 ledger_
- **Phone scroll and clipping fixed** — The body no longer scrolls, and the chrome clears the browser bar at 430 by 932. _shipped · doc · PRD Round 10 ledger_
- **Scroll lock on the page under the overlay** — A body overflow lock stops the page scrolling under the overlay URL bar. _shipped · Tim · thread 1 pos 1564_
- **Menu closes on outside tap and blur** — A full-screen catcher closes the drawer. Outside taps also close song details, vote and share dialogs, and Escape works too. _shipped · Tim · ex59, ex63_
- **Build the listening surface** — Visible now playing, complete karaoke lines, original cover, details and likes, searchable archive replay, and one-tap return to live. Most of this is shipped. _shipped · doc · design-dot "Build these five first"_

### Touch, keyboard and accessibility

- **Buttons show a pointer, 44-pixel targets and focus rings** — Buttons show a pointer cursor and match the look. The volume control is a custom styled slider with hover states, 44-pixel touch targets and focus rings. _shipped · Tim · ex59, ex63_
- **Mobile-first layout** — The base layout is the phone. Rounds 14 to 16 verified it at 430 by 932. _shipped · doc · PRD "Visual world"; PRD Rounds 14-16_
- **Console submit buttons as 44-pixel pills** — The buttons had been crushed into circles whose labels spilled past the card. _shipped · doc · PRD Round 16 ledger_
- **44-pixel satellite controls** — Skip, cast and sleep are at least 44 pixels, with explicit labels and states. _shipped · doc · PRD Rounds 17 and 19 ledgers_
- **Accessible names and pressed states** — Like, lantern, row likes and info buttons carry names and aria states. _shipped · doc · PRD Rounds 17 and 19 ledgers_
- **Reduced-motion mode keeps the world still** — With reduced motion on, the world stays still under the same controls. _shipped · agent · ex46_

### Song details and lyrics

- **Now-playing sheet with press-and-hold artwork** — The sheet shows artwork, tags, mix notes and a Like with count and pressed state. Press-and-hold reveals artwork with no chrome. _open · doc · design-dot "Where everything lives"_
- **Full song details, including lyrics** — Tim wanted every song's full details visible, including all lyrics. Tapping a title or the info mark opens the lyrics, templates, air time and like count. A test user found the details view poor, and the agent reported a redesign. _shipped · Tim · thread 1 pos 564; ex12, ex20; PRD Round 3 ledger_
- **Lyrics do not shift the layout** — A test user said lyrics popping in and out moved the layout. The agent reported stable lyric positioning. _shipped · Tim · ex12, ex20_
- **Three-line lyric display with subdued neighbours** — The previous line fades, the current line is brighter, and the next line is visible. Neighbouring text and short gaps show in subdued type and are not counted as matched. _shipped · Tim · ex213; docs/studio, Active decisions item 3_
- **Oops button for a glitch** — After Tim flagged stutter in a song, the Oops button in song details privately records the song, the playback position and the studio version. _shipped · Tim · ex199, ex201_

### Immersive world and creatures

- **Natural control of a major creature** — When the player controls a major creature, it should feel natural. The test is whether something fascinating happens when the player stops touching the controls. _open · agent · ex134_
- **Camera that explains what the creature experiences** — Beyond following the character, the camera should help the viewer understand what the character is experiencing. Proposal only. _open · agent · ex147_
- **Great currents as paths without rails** — Currents in space would give natural routes through infinity without placing the player on rails. Proposal only. _open · agent · ex149_
- **Membranes between worlds** — The player swims through a vertical iridescent sheet into a different medium, with no loading screen or teleport, and can swim back. This is section 3 of the agent's geography list; the source is cut off at section 4. Proposal only. _open · agent · ex149_
- **Freedom to leave any place** — Players can spend an hour in one place, or turn around and never return. The agent called this freedom essential. Proposal only. _open · agent · ex149_
- **Opening scene in the deep blue with the jellyfish** — The app opens with the player suspended in midnight blue beside a jellyfish, with a distant mountain-like structure to swim toward as the music develops. Proposal only. _open · agent · ex149_
- **Creature flight matches across display rates** — Pose, selection, contact, music and mode matched at 15, 30 and 60 Hz. This covers two routes and one renderer only. _partial · doc · docs/foundation-evidence, gate 1_
- **Late-night solo listen set-piece** — With one listener, the world dims to near-black with sand-coloured lyrics, and the school swims slower. The sleep timer is offered once. Turning the screen off drops render work while compatible background audio continues, and no reward counter asks the listener to stay. _partial · doc · design-muse "5. Set-pieces"; design-dot "Three first visits"_
- **Track info, history and user input shown in the world** — Tim suggested showing track data, history and user input inside the world. No record of this being done. _unknown · Tim · thread 1 pos 1107_
- **Tapping a creature leaves the player hidden** — In immersive mode, tapping a jellyfish did not restore the player. Escape is the only exit, and phones do not have Escape. No fix is recorded. _unknown · agent · ex47_
- **Take control and keep swimming after the encounter** — After the whale encounter, the player can take control and keep swimming. Live. _shipped · agent · ex140_

### Listening tests and private modes

- **Listener comparison player and matched base-versus-trained pairs** — Tim asked to peek at progress as a listener. The agent built a listening room and a matched comparison player, with writer identities hidden until reveal, for three requests with four writers each. Six matched base-versus-trained pairs with a reveal are next, showing who wrote the hook and whether the editor replaced the draft. The first pair is playable. The transcriber matched 94.5% of words, which says nothing about which song is better. _partial · Tim · ex294, ex300, ex317, ex318_
- **Browser-playable songs indistinguishable from Spotify or YouTube Music** — Tim wants to play something in the browser and think it is what he would hear on Spotify or YouTube Music. Browser-playable samples exist, but none has been shown to meet that bar. _partial · Tim · ex288_
- **Listener check: did a line stick, and did the song match the request** — The agent named this Tim's simplest test and promised a short example to judge in seconds. No standing listener check has been built. _open · agent · ex282_
- **Private modes for listening and producing** — Tim described leaving the live channel to listen to the library, moving to another channel, an incognito station, and a one-off "produce a song" studio that can be private or not. _open · Tim · ex363_

### Installed app, reloads and recovery

- **Tap to rejoin when the installed app is suspended** — Where the platform suspends playback, the app shows "Tap to rejoin" instead of promising background audio. _open · doc · design-dot "Where everything lives"_
- **Real background-tab test on a device** — A real hidden tab and a 15-minute device run have not been tested. The scripted run only simulated tab hiding. _open · agent · ex129_
- **Audio keeps playing through renderer and network failures** — A scripted Chrome run covers a lost WebGL context, a failed score fetch, a hidden tab during a station track change, and a missing optional script, and audio kept advancing in each case. The fault-recovery list (interrupted playback, hidden and restored tab, lost WebGL, mute, private replay, TV capture, then back to live) is not yet done. _open · agent · ex129; docs/foundation-release, wave 3_
- **Gate: checkpoint replay in a fresh browser** — A fresh browser reproduces a recorded session from the checkpoint. Corrupt input fails closed. A live tab recovers at current station time without replaying old reactions. _open · doc · docs/foundation-release, gate 9_
- **Live tab recovery of a flight** — A bounded lab flight can be resumed. Recovery of a live tab is separate and not done. _open · doc · docs/world-architecture, capability checkpoints_
- **Cast, and PWA install when supported** — The More sheet offers Cast and an install prompt where the platform allows it. _partial · doc · design-dot "Where everything lives"_
- **Media Session with like and retune actions** — Media Session with cover art is shipped. Like and retune actions on the lock screen are not confirmed. _partial · doc · design-muse "3. Interface"_
- **Track-boundary restart loop fix** — The client waits for the server timeline instead of reloading the same song. A recalled listener complaint says reloads keep restarting the same song, with no outcome recorded (ex229). A later round still lists "verify across a live track boundary" as open. _partial · Tim · PRD Round 2 ledger; ex229_
- **Checkpoint recovery of a session** — A script resumed an interrupted two-finger pinch from a checkpoint, and the changed tail diverged as expected. The agent reported it passing in the real lab. Reconstruction covers at most 60 seconds, and simulated visibility changes do not reproduce OS suspension. _partial · agent · ex113; docs/foundation-evidence, gate 9_
- **Branch from a saved moment with held fingers** — A held gesture can continue into an alternate ending after a checkpoint. A pointer cancel before the checkpoint clears the whole gesture. Tests pass. _partial · agent · ex112_
- **Installable PWA with background play and local storage, mobile first** — Tim asked for a real listening app on the phone, with background play and local storage. A manifest, icons and a service worker ship, and ROADMAP section 2 marks the app shipped. _shipped · Tim · thread 1 pos 402-419; PRD "Real web music player / PWA"; ROADMAP section 2_
- **Remember volume, name, likes and tuned-in state** — These are stored in localStorage. A like is kept only when it lands on the server. _shipped · doc · PRD "Real web music player / PWA", Round 13 ledger_
- **Background playback and OS media controls** — Audio keeps playing in the background, and lock-screen play, pause and next work. _shipped · doc · PRD "Real web music player / PWA"; ROADMAP section 2_
- **Stop the double reload on page load** — Reloading the page made everything load a second time after a few seconds. The agent reproduced it in Chrome and reports the fix deployed. _shipped · Tim · ex180_

## Music generation and sound

Part 1 of 3 (63 rows): open 35, partial 9, unknown 3, deferred 1, rejected 4, superseded 1, shipped 10. Whole area: 171 rows from 187 input rows.

### Station promise and quality bar

- **Faster new music than playback** — Tim asked whether production is wrong. The station was meant to make songs faster than they play, and he has seen little new music. _open · Tim · ex143_
- **Music must be the best in the world before features** — Tim said features do not matter if the music is weak. The aim is the best music the available models and compute allow. This is an ongoing bar. _open · Tim · ex174_
- **Learn the true limits of the music models** — Tim said the team must learn how to steer the models, using social media and Suno and Udio as sources, so the experience survives model upgrades and improves with them. _open · Tim · ex192_
- **Each track has a clear identity and a reason to exist** — The goal is songs people want to hear again, judged through taste, craft and judgment. No gate is recorded. _open · agent · ex27_
- **Discard competent but not extraordinary songs** — The station should be able to reject a song that is only competent. No gate is recorded. _open · agent · ex18_
- **Pick the strongest of several renders before airing** — The agent planned twenty concepts, four developed, two rendered, and only the strongest played, arguing this beats a better generator. Production renders one per song today. _open · agent · ex28, ex29_
- **Each song owes the listener every requested trait** — If a listener asks for distortion and a whisper, every track must include both. _open · doc · vision.md_
- **Pinnacle quality as the ceiling, not Tim's taste** — Tim said his liked playlist is only a default bias, and the station should aim at the highest quality and taste that appeal to everyone. Adjustable taste shipped. No evidence yet that quality reached that bar. _partial · Tim · ex18_
- **Sound like favorite curated non-AI records** — Tim said the pipeline did not sound like his favorite carefully curated, diverse non-AI songs and asked for a leap. The agent rebuilt the pipeline and said it was better but not at that standard. _partial · Tim · ex3_
- **Show how the song was made** — The agent read Tim's intent as wanting listeners to learn how each song was made. Liner notes shipped with the first pressing. No wider disclosure is recorded as built. _partial · agent · ex2, ex3_
- **Creative sampling of words** — Tim wanted the station to sample words creatively in the sound. No follow-up is recorded. _unknown · Tim · thread 1 pos 235_
- **Always-on AI station** — A radio that keeps making music through the AI gateway with the new ACE model, with no human needed to start a song. _shipped · Tim · thread 1 pos 0_
- **Honest radio: no "your library" claims** — The app wrongly claimed to play Tim's library. Copy and behaviour were corrected, so every song is generated live. _shipped · Tim · thread 1 pos 402_
- **Four "First Pressing" recordings with artwork and liner notes** — The agent published four original recordings as a starter set, each with its own artwork, and a collection with liner notes. _shipped · agent · ex3_

### Reference listening and taste

- **Reference set of extraordinary records** — Several definitions of greatness would guide the set: acclaimed, commercially enduring, genre specialists, world traditions, and the listener's favorites as one profile. The agent planned to start with hundreds of records, understood by melody, rhythm, emotion, arrangement and production, and expand if coverage helped. _open · agent · ex18, ex28_
- **Recognise recordings through their sound** — Tim asked whether the model can listen to reference recordings. The agent said current models cannot, so the station uses only catalog metadata and model knowledge. Not built. _open · Tim · ex165_
- **Musical analysis of reference recordings** — Measure instrumentation, vocal delivery, groove, dynamics, harmony, melody and production from reference recordings, then pass the findings to the songwriter. Ranked the next priority at 10 of 10 impact, at 96 to 97 percent confidence. Not built. _open · agent · ex165, ex208_
- **Reference-audio conditioning for generation** — A generator that accepts reference audio. ACE-Step 1.5 has this in ComfyUI, but it is untested here. _open · agent · ex165_
- **Edit from a source song (cover, remix, extend, inpaint)** — Suno and Udio let users edit from a source song rather than regenerate. The agent recorded this as research. No decision is recorded. _open · agent · ex6_
- **Full critical reviews to inform arrangement** — Use reviews, such as an EDMTunes review of "Lonely", to shape arrangement, because a genre label loses the interesting part. _open · agent · ex180_
- **Recording-level tempo and key distributions** — Build a starting BPM and key distribution from catalog data. Four recordings showed 126 to 127 BPM in minor keys, which the agent called enough for a starting point only. _open · agent · ex180_
- **Learn from Suno and Udio's song controls** — Tim asked what could be learned from Suno, Udio and other resources. The agent reported their controls. Taste sliders were adopted. The other ideas are not recorded as built. _partial · Tim · ex5_
- **Stop one Röyksopp reference dominating the selection** — A repeated artist request always chose one track. References now rotate, so the wider library gets a fair chance in free play. _shipped · agent · ex5_

### Songwriting, arrangement, vocals and revisions

- **Melody and lyrics written together** — A melody can suggest a better hook, and a line can prompt a new melody. Parts of a take can be kept. The agent proposed this as a third process beyond prompting and reference learning, with performances to audition and weak sections to rewrite. Only a score-reuse test is built. _open · agent · ex22, ex324, ex330_
- **Specialist songwriter architecture** — A musical director, a specialist that writes whole songs, a structure step, an editor and a recording step. Fable advised not to build the training side yet. Only the specialist's stanza role has been tested. _open · agent · ex313, ex314_
- **Derive family and tags from the caption, not the plan** — Labels such as "eurodance" and "acoustic" were applied to records that do not fit them. The proposal derives labels from the caption, so a label that disagrees with BPM or genre keywords fails. _open · agent · ex10_
- **Require a signature move and an explicit kick decision** — Captions had converged on 124 to 128 BPM melodic or future bass where the kick drops out. The proposal requires a move that differs from the last three captions, and an explicit "no kick until bar N" choice. _open · agent · ex10_
- **Musical phrases open new routes** — A breakdown opens a passage that leads somewhere new. The agent said the music changed thrust and ripples but not which passages existed. _open · agent · ex48_
- **Musical dramaturgy across whole songs** — Anticipation, tension, surprise, release, silence and transformation across an entire song. The agent rated musical responsiveness 5 out of 10. _open · agent · ex141_
- **Probe where the musical arc is lost** — Compare quiet-loud-quiet placed in prose tags with the same shape placed in lyric section markers, three seeds each, with a go or no-go rule. The probe is not reported as run. _open · agent · ex193_
- **Inspect the model's internal musical plan** — The model rewrites the prompt into an internal plan, and details can be lost. Inspecting that plan would show which instructions survive. No build is reported. _open · agent · ex209_
- **Give the Flash writer the actual duration, density and language requests** — Include the 25 seconds of room at the end, keep explicit density and language requests, and keep arrangement changes in order. Needs listening before it is trusted. _open · doc · renderer-steering.md_
- **Give the return a distinct, longer stanza** — Change the sung structure of the return while keeping the opening and chorus. Test across genres and languages before changing defaults. _open · doc · renderer-steering.md_
- **Songs with dynamic structure** — Tim asked for songs that move from quiet to anthem, or from rap to singing, with more interesting structure. He wondered whether the model is hard to steer this way. Not reported as built. _open · Tim · ex174_
- **Sound-alike voice or voice type** — Tim asked why a request such as "sounds exactly like" a named singer, or "gravelly or yodely", cannot be honoured, and said the pipeline should understand such requests. Only per-direction vocal guidance has shipped. _open · Tim · ex197_
- **Replace the hand-written disco rewrite with studio output** — The agent rewrote a trained draft by hand around its original hook and made two recordings to compare. The next step is to get that move into the studio so it works without manual edits. _open · agent · ex289, ex291_
- **Editable melody and chord score in ACE Flash** — The ACE Flash model supports an editable melody and chord score, but the gateway does not expose it. The agent said it may be added while keeping the same model. _open · agent · ex324_
- **Reuse a score only for intentional revisions, with protected instructions** — Reuse a score only when there is a musical reason, with no automatic extra take per song. Before use on air, protect explicit instructions and story facts, and compare time spent per playable song. _open · doc · studio.md, score-revision.md_
- **Compose before the first render when the score will inform a revision** — Compose the score first when it will inform the revision. _open · doc · score-revision.md_
- **Written performance gesture survives recording** — Compare a plain brief with a specific performance over the same words, then with words shaped to support it, in sparse and dense cases. _open · doc · studio.md_
- **Replacement renderer test: one word changed, performance kept** — Use one English chorus with a single word changed and the surrounding performance kept, and compare with a same-seed full regeneration. Failure to keep the performance blocks the claim of local editability. _open · doc · principal-songwriter.md_
- **Keep comic timing through a different musical relationship** — Idea to test: an awkwardly long pause before the band resolves a chord. A listener's explicit request for original instruments stays binding. _open · doc · studio.md_
- **Compare returns against a quiet steady instrumental** — Include a quiet instrumental whose job is to stay steady while several returns are compared. _open · doc · studio.md_
- **Record with the same render workflow; keep the section sequence and exact render input** — Align recognised words to each intended occurrence. A missing transcript cannot establish omission. _open · doc · principal-songwriter.md_
- **Longer recording prompts with more detail** — Tim asked whether long, detailed prompts help. The agent put 30 percent confidence that longer prompts alone improve quality. It recommended testing identical briefs across several seeds before changing the default. _deferred · Tim · ex209_
- **Editorial judgment loop: generate, audition, critique, reject, refine, then sequence** — The agent proposed the full loop. Competing hooks and self-critique before rendering shipped (ex11). Rejecting weak takes and sequencing are not recorded as shipped. _partial · agent · ex4, ex11_
- **No repeated titles or phrasing across the station** — The old station used "headlights" seven times in 24 titles. A new memory was meant to stop this, but a later review (ex10) found about seven of ten recent songs still shared one story shape. _partial · agent · ex3, ex10_
- **Concrete structural directions instead of vague ones** — Changing "keep it compact" to "two four-line verses and a four-line ending" moved one writer from 4 of 12 to 9 of 12 contrasts. Not shown to beat the base model on song quality. _partial · agent · ex305_
- **Milestone 4: musical architecture** — Dramatic transitions, changes in intensity and satisfying payoffs. Stronger transformation instructions and preserved dynamics shipped; the full architecture did not. _partial · agent · ex188, ex191, ex196_
- **Replace a few words while keeping the melody** — Reuse the original score and swap words. Six edits kept the sound closer than composing again, and one-line revisions kept the mix closer in six of six excerpts. One "Family chat" edit lost most of the new line in transcription. Reusing a composed score for intentional lyric revisions is experimental. _partial · agent · ex321, ex329; doc · vision.md, score-revision.md_
- **Two original songs written as examples** — The agent wrote "Listen to Us Now" and "One More Song" to explore what the automated writers missed. Their role in production is not recorded. _unknown · agent · ex24_
- **Songs come out instrumental when the reading mentions vocals** — Tim reported that songs came out instrumental while the musical reading discussed vocals, and called it a likely bug. The reply says four directions call for vocals but does not say the bug is fixed. _unknown · Tim · ex174, ex179_
- **Performance annotations in lyric section headers** — Detailed section annotations helped one seed and hurt two. They are kept out of the default. _rejected · agent · ex196, ex209_
- **Delay the horns by a chorus for variation** — Rejected as too small a variation. _rejected · doc · studio.md_
- **Longer duration allowance to create a softer return** — Adding notes lost twice and won once. A longer allowance did not reliably buy a soft return. _rejected · doc · renderer-steering.md_
- **Extra full render per song by default** — Never spend an extra full render per song by default. _rejected · doc · score-revision.md_
- **Eighteen handwritten arrangements lose their selection bonus** — The 18 arrangements took 54 percent of free-play selections and 100 percent of Röyksopp requests, which limited variety. The bonus was removed, and a later change removed the four-arrangement loop. _superseded · agent · ex4, ex8, ex29_
- **Musical interpretation and four contrasting arrangement ideas per request** — Each new request gets a description of its essential musical traits and four contrasting arrangement options. _shipped · agent · ex8_
- **Several musical directions per request, each drafted in turn** — The director plans several distinct directions for each request, and every draft gets a turn, including the song currently recording. Each draft gets one direction, and the writer sees its last three drafts. _shipped · agent · ex174, ex179; doc · README "How a song is made"_
- **Connect lyrical hooks to arrangements during composition** — Reported as shipped. The four-arrangement loop was removed in ex29. _shipped · agent · ex29_
- **Vocal character and delivery for each musical direction** — Each direction gets its own casting and delivery guidance. The agent's confidence that it improves audible results is 70 percent. Its effect is not yet measured. _shipped · agent · ex201, ex202_
- **Writer hears three vocal ideas with different singers** — For vocals the studio asks for three ideas with different speakers, forms and roles. A failed pitch leaves the writer to write directly. _shipped · doc · README "How a song is made"_
- **Separate what defines a direction from how a song expresses it** — A horn answering the singer had been treated as part of a direction's identity. The studio now separates identity from expression. _shipped · agent · ex203_

## Music generation and sound (part 2 of 3)

Part 2 of 3 (52 rows): open 21, partial 8, unknown 1, shipped 22.

### Song endings, length and mastering

- **Mastering checks for clipping, abrupt endings, harshness and silences** — Check clipping after encoding, abrupt endings, harshness and long silences, using level-matched comparisons. Avoid global processing that erases intentional dynamics. _open · doc · studio.md_
- **Post-production to make outputs sound better, cheaply** — Tim asked whether cheap, automated post-production could improve outputs. The mastering fix shipped. Further mastering work is in the backlog. _partial · Tim · ex197, ex196, ex201_
- **Full-length songs, 2:30 to 4:00, rendered to a 150 to 240 second target** — Tim wanted real song lengths, like radio, not 60 seconds, and a fade-out only as a backstop. Each track now has a varied length in that range, with up to 25 seconds of headroom, and the feed announces the target length. _shipped · Tim · thread 1 pos 464; PRD Round 2 ledger; README "How a song is made"_
- **Resolved song endings** — The songwriter writes an outro and an end marker, so each song sounds like a real song with a proper ending. The fade is kept as a backstop. _shipped · agent · ex2; PRD Round 2 ledger_
- **Smoothed endings for hard-cut renders** — Hard cuts are detected from the tail level and given an ffmpeg fade-out. The station counts "endings smoothed". _shipped · doc · PRD, Live radio / stream truth_
- **Master check: loudness, ending and MP3 encode** — FFmpeg measures length, level and ending, and applies one gain toward -14 LUFS with a -1.5 dBTP ceiling. It encodes a 256 kbps MP3, with a playable FLAC fallback. Dynamic normalisation is kept if the target is unreachable, gain would exceed +12 dB, or measurement fails. Tracks under a minute fail. _shipped · doc · README "How a song is made"; renderer-steering.md_
- **Mastering erased musical dynamics** — Fable challenged the blame on the music model. The mastering step was flattening a 10.28 dB rise. New mastering preserved it across ten test generations. _shipped · agent · ex196_
- **Songwriter given 25 fewer seconds than the model** — The songwriter's duration was 25 seconds shorter than the recording model's. Fixed. _shipped · agent · ex196_

### Playback, pace and transitions

- **Write the next song while the previous one renders** — Songs are generated one after another, so writing and recording do not overlap. _open · agent · ex143_
- **Stutter report on "Okay Was Never Okay"** — Check repeated reports at the same second across playback devices before treating the stutter as a generation pattern. _open · doc · studio.md_
- **Gate: music survives late join, seek, pause, repeat and stale responses** — No duplicate or stale cue, and playback is checked against the recorded attack clock. _open · doc · foundation-release.md_
- **One new track at a time, one ready track deep** — Generation starts only while someone listens, and the station keeps a replay reserve for long generations. Round 3 uses two workers, so this exact limit is not confirmed. _partial · doc · design-dot.md_
- **Build a viable generation loop** — Owner taste anchor, persisted assets, one bounded retune queue, an honest encore fallback, and zero generation when idle. Most of this is shipped; the bounded retune queue is not confirmed. _partial · doc · design-dot.md_
- **Music tied to the playback clock; seeks clear the cues** — Two scenes sampled about 5 and 21 ms from media time in a local fixture. A clock advance alone cannot prove audible output. _partial · doc · foundation-evidence.md_
- **No audible seam or restart between tracks** — The agent's summary of Tim's corrections named the seam and restarts. No fix is recorded. _unknown · agent · ex2_
- **Amazing transitions between tracks** — A test user wanted amazing transitions. The agent reported colourful transitions and a jellyfish dissolving into 4,200 particles as a transition. Quality is not verified on a phone. _shipped · Tim · ex12, ex20, ex47_
- **Two generation workers with zero-gap handoff** — Two workers keep the queue at 3 or 4. Round 3 records a 234-second track followed immediately by the next one. _shipped · doc · PRD Round 3 ledger_
- **Silence fix: refill the tank and watchdog** — After a restart the station could wait in silence. A refill and a 10-second watchdog put the newest finished song back on air. _shipped · doc · PRD Round 8 ledger_
- **Writes one song ahead while listeners are present** — Generation runs one song ahead only while listeners are present. A retune cancels the recording and the spare draft. _shipped · doc · README "How a song is made"_
- **Archive backups and encore priority** — Archive backups keep the station playing when the queue runs dry. Eligible encores take priority. _shipped · doc · README "How a song is made"_
- **Labelled encore instead of a silent gap** — If generation is late, the station airs a labelled encore rather than moving the start time or leaving silence. _shipped · doc · design-dot.md_

### Library tags and evidence

- **Library tags that are actually vocal** — Tim said a library track tagged instrumental, "fairy godmother", actually has vocals. Guessed attributes were removed across the library in ex179, but this track is not named as corrected. _partial · Tim · ex175, ex179_
- **Stop guessing library tags from batches of titles** — Tim questioned the indexer guessing tags in batches of 40 titles and artist names. The reply reports guessed attributes removed from all 427 library tracks. _shipped · Tim · ex176, ex179_
- **Evidence only for library songs; leave unknown traits blank** — Tim asked that the station not guess or hallucinate. The agent ruled that a model's description of a library track is not evidence, and unknown traits stay blank. _shipped · Tim · ex177, ex179_
- **Stop unsupported musical guesses surviving research** — A research failure let unsupported guesses survive catalog verification. Fixed. _shipped · agent · ex203_
- **Lay out current versus possible information sources for artists** — Tim asked for a list of current and possible information sources. The agent answered with a table of today's inputs and potential inputs. _shipped · Tim · ex180_

### Music drives the visual world

- **Rebirth: the next song changes the world** — The next song's character reshapes atmosphere, currents and active creatures, and draws the listener toward a new phenomenon. _open · agent · ex135_
- **Notes fire bioluminescent organs** — Individual notes should fire bioluminescent organs and set filaments resonating. _open · agent · ex134_
- **Percussion sends local impulses** — Percussion should send local physical impulses through creatures and matter. _open · agent · ex134_
- **Bass flexes massive structures** — Bass should flex massive structures and accelerate currents. _open · agent · ex134_
- **Vocal phrases make creatures communicate** — Vocal phrases should make creatures communicate and formations change. _open · agent · ex134_
- **Builds accumulate energy across the environment** — Builds should accumulate energy visibly across the environment. _open · agent · ex134_
- **Drops and choruses unfold transformations** — Drops and choruses should unfold extraordinary transformations. _open · agent · ex134_
- **Song transitions evolve the whole world** — A song change should evolve the whole world's atmosphere and behaviour. _open · agent · ex134_
- **A universe that remembers the music** — A verse phrase awakens a species that carries luminous material to places, and the chorus response comes from where it was deposited, so earlier music has later consequences. The agent called this the direction most distinctive to the product. Proposal only. _open · agent · ex146_
- **Reserve conspicuous musical responses for meaningful events** — Limit repeated musical effects so that big reactions mark real musical moments. Proposal only. _open · agent · ex147_
- **Three audio drives map to three movements** — Bass envelopes lift the school and bend the cloth. Transients draw short ripples. Prevailing pitch shifts the school's height. Each drive is slowed enough to read, and the visualiser stays calm on quiet tracks. _open · doc · design-dot.md_
- **Music shapes propagation across distance** — A low sustained phrase bends the journey, and a sudden rise sends energy across distances. The whole screen never flashes on every kick. _open · doc · world.md_
- **A place that recognises a tune** — A phrase opens a few chambers, and feeding leaves seeds in distant chambers. When the phrase returns, the first chambers are spent. The return is recognised from pitch distributions and rhythm, not from a loud instant. _open · doc · return.md_
- **Listen test: two changes at matched loudness** — Match two changes at comparable loudness, then ask whether a viewer can identify which turn the music explains. _open · doc · return.md_
- **Recipe-breaking test on steady loops and through-composed songs** — Use a steady loop, a song with a clear return, and a through-composed piece. A quiet crossing with no diversion is valid. A mandatory spectacle on every lift is a failure. _open · doc · return.md_
- **Phrase recognition as the next investment** — If the silent fork works, the next investment is phrase recognition. _open · doc · return.md_
- **Map the whole song to identities** — Mapping the whole song to identities is open. _open · doc · composition.md_
- **Beat-synced light and colour pulses from pitch and frequency** — Tim asked for pulses driven by pitch, frequency and accumulated metrics. He later said the jellyfish were not synced to the beat and the visualiser effects were missing. Round 2 added 2048-point FFT bands, kick detection and a synced bell contraction. _partial · Tim · thread 1 pos 1107, 1683_
- **Passage wave timed across the city** — The light wave reaches the first school 0.6 s after release, the middle of the city at 1.8 s, and the far school at 3 s. A rehearsal bug was found that tested the wrong data, and it was being fixed. _partial · agent · ex94_
- **Whole-song contour of colour along the school** — A measured vocal line sends colour along the school, and gaps in lyric timing stay quiet. The contour is stored at half-second steps. _partial · doc · migrations.md_
- **Architecture reshapes from the last five seconds of music** — Procedural architecture varies with geography and keeps reshaping itself from the preceding five seconds of music. _shipped · agent · ex137, ex139_
- **Stillness before release** — Musical anticipation creates visual stillness before a release. _shipped · agent · ex142_
- **Flowers tuned to different frequency bands** — Different flowers respond to different musical frequencies. _shipped · agent · ex139_
- **A sun loosened by a musical rise** — A sustained rise releases a ripe sun whose departure moves light across the branches and leaves an empty cradle. Later musical releases free suns from their cradles. _shipped · agent · ex151, ex158_
- **Prepared cues on air with live fallback** — The station prepares a score for each master and keeps up to 256 in memory. For 2.4 seconds before a rise the flock draws together. Missing scores fall back to live sound. _shipped · doc · world-architecture.md_
- **Music clock accent for attention** — The accent compares an attack with recent attacks, so equally loud beats settle into the background and a stronger attack stands out. _shipped · doc · migrations.md_

## Music generation and sound (part 3 of 3)

Part 3 of 3 (56 rows): open 41, partial 5, deferred 4, rejected 4, shipped 2.

### Training the songwriter

- **Stop investing in the current training recipe; no more adapter variations for now** — The latest recipe scored 25 of 36 on instruction following, against 29 of 36 for the original model. The agent said to stop investing and make no further incremental adapter tuning until the model and training architecture decisions are settled. Tim challenged the framing in ex337. _deferred · agent · ex336, ex339_
- **Scale training to 25,000 to 100,000 songs** — Grow the collection in steps if results justify it. The 4,200-song run showed most gains came early, so Fable advised postponing expansion, and the agent agreed. _deferred · agent · ex286, ex312_
- **Preference training from listener choices** — Learn from which drafts people prefer, once a strong supervised writer exists. Fable noted that passive replays and skips are a weak signal at this scale. _deferred · agent · ex298, ex308_
- **Curated versus broad training experiment** — Train adapters on broad versus curated human songs, then generate and judge lyrics. Tim approved it in ex280. A smaller 700-versus-1,400 comparison ran; the gains were real but the statistical comparison was inconclusive. _partial · agent · ex279, ex280_
- **Rich synthetic creative briefs as training input** — Generate briefs from each human lyric (genre, premise, delivery) and vary how much of that context each training example gets. An early test made the model about twice as sensitive to matching descriptions, but slightly worse on minimal prompts. _partial · agent · ex298, ex310_
- **Mixed-view overnight training on the same 1,400 songs** — Sample sparse, partial or detailed briefs per song, strip titles and hooks, add a supplied-first-line control, and use a falsifier written before training. Training started at 11:53 PM Central. If it fails, stop adapter training and ship base plus explicit directions. _partial · agent · ex335_
- **Trained model as the principal songwriter** — Today the trained writer contributes only an opening stanza, and the general model writes the full song. The target is for the trained writer to own the complete lyric sheet, with the other models directing and editing. _open · agent · ex309_
- **Training data design gets the most investment** — Tim asked how important the design of the training data is, including its structure and meaning. The agent agreed it is the most important remaining decision. _open · Tim · ex309_
- **Human lyric corpus from a larger source collection** — Build the best songwriting training set that can reasonably be assembled. Tim's citation comment questioned whether the existing sources were already large. The larger source has not been used. _open · agent · ex281_
- **Choose a better parent model** — Test whether a different base lifts the ceiling: a smaller dense model, a higher-capacity adapter, a 24GB-class open model for lyric craft, or a pretrained base instead of the chat-tuned Qwen4 model. The agent said the chat-tuned base was barely investigated, and no public blind creative test ranks these parents. _open · agent · ex298, ex337, ex354, ex360_
- **Specialized songwriter built from a pretrained base** — A four-stage path: a base model before chat tuning, continued training on a curated human song corpus, a stage for following creative direction, then sampling tuning. The agent called it a credible hypothesis, not a proven design. _open · agent · ex339_
- **Prioritize station comprehension, creative direction and a stronger writer before more training** — The agent recommended this order. In ex337 it said songwriting remains the main problem, and station sequencing does not make up for weak songs. _open · agent · ex336, ex337_
- **Matched-parent falsifier: direct SFT, CPT then SFT, CPT with replay** — Run three training arms on one base over three seeds before adopting continued pretraining. Prior work shows post-training narrows creative output, but no source tests CPT then SFT on creative writing. Research draft, not landed. _open · agent · ex344_
- **Reproducible public lyric generators** — Few full-song lyric generators publish reproducible code, data or weights. Research draft; no product decision recorded. _open · agent · ex341_
- **Human taste data that labels words** — Human preference data that marks which words or lines are good. Research draft; no decision recorded. _open · agent · ex342_
- **Content, taste and contamination in human catalogs** — How training catalogs are chosen, and whether they contain contamination. Research draft; no decision recorded. _open · agent · ex343_
- **LoRA rank, alpha and layer claims** — Check rank, alpha and layer-targeting claims directly with rank, alpha and layer sweeps. Research draft. _open · agent · ex345_
- **Controlled intermediate lyric tasks** — Controlled intermediate tasks to separate invention from execution. Research draft; no decision recorded. _open · agent · ex347_
- **Matched SFT control before diversity-weighted DPO** — Do not adopt the recipe as is. Run a matched SFT control first, scored with an embedding-diversity check. Research draft. _open · agent · ex348_
- **Spend the next training tokens at fixed updates** — Compare runs at equal total updates with at least three seeds, check held-out outputs for duplicate lines, and treat two epochs on creative data as a control. Research draft. _open · agent · ex351_
- **Lyric-first songwriting and whether it sets a ceiling** — Asks whether lyric-first work limits quality. The draft separates sung intelligibility, prosodic dissonance and hook salience as separate measures. Research draft. _open · agent · ex352_
- **Tiny overfit tests before trusting a failed fine-tune** — Run tiny overfit tests first, to separate wiring bugs from real results. Research draft. _open · agent · ex353_
- **Sampling-time repetition controls without retraining** — Loop suppression can remove intended repeats. Repetition may partly be a sampling problem, and this can be tested without a new training run. _open · agent · ex355, ex356_
- **SpinTunes same-prompt songs and judge reviews as data** — Several songwriters answer one prompt and publish lyrics, recordings and judges' reviews. This could teach the link between instructions, different solutions and critique. Scale and suitability are unverified, and no corpus was downloaded. _open · agent · ex358_
- **Measured metadata as training context** — An audit found tempo, key, danceability, loudness and listen counts for most of the 4,200 songs, and most of it went unused. Not wired into training. _open · agent · ex310_
- **Train a foundational music model** — The agent's priority table rated this very low. _rejected · agent · ex28_
- **Repeat the 1,400-song set three times instead of adding songs** — Tested as a rival to more songs. Repeated practice lost to 4,200 different songs on 114 of 131 unseen artists, so repetition was dropped as a way to add data. _rejected · agent · ex294_
- **Train the writer on blank and exact-opening briefs** — The 1,400-song recipe with varied context was stopped. It passed 25 of 36 literal checks, against 29 for the base. _rejected · doc · latitude.md_
- **Keep unmodified Qwen4 as the reference writer** — The unmodified model stays as the reference writer. _shipped · doc · latitude.md_

### Judging quality

- **Optional expanded audio experiment** — Pre-registered prompts, seeds and one-variable changes, at most 36 renders plus baselines, about 114 minutes. Deferred because it is an idle benchmark only, never a live batch. _deferred · doc · studio-programming.md_
- **Define a true training win** — Three tests: authenticity, range without copying, and steerability. Record the results, and check whether gains carry into the music. _open · agent · ex339_
- **Judge creative quality, not only loss, with a protocol we build** — Loss averages over every token and rewards common patterns such as rhyme and line breaks, giving little weight to the rare choices that make a song memorable. Public skills do not cover creative evaluation or error analysis, so the agent proposed building its own protocol. _open · agent · ex338, ex356_
- **Measure artistic quality without a full-time panel** — Research draft; the chat records the title only. No method or decision is recorded. _open · agent · ex349_
- **Blind 2x2 test before funding exposure-bias fixes** — Cross the prefix source (human or self-written) with the decoder, and judge blind, before spending on mitigations. _open · agent · ex350_
- **Cheap structural check before any human test** — Train two adapters at matched steps, one narrow and one broad, and score opening type and emotional arc against the base. Also run underfit and overfit tests by shortening training. _open · agent · ex346_
- **Deterministic checks for line counts, verses and chorus returns** — Re-check showed structural passes at 9 of 12 for broad structure, but 2 of 12 for line counts and 3 of 12 for chorus returns. Proposed as code checks, not model checks. _open · agent · ex313_
- **Benchmark stronger models on identical unseen lyrics using bits per byte** — A tokenizer-independent way to find the achievable minimum loss, alongside a scaling curve and a check of whether lower loss yields more convincing songs. _open · agent · ex295_
- **Blind 20-pair preference test** — Predeclare 20 blind pairs. A preference claim needs at least 15 wins under a two-sided sign test at 5 percent, with ties reported. _open · doc · studio-programming.md_
- **Independent audio detectors for voice, language, tempo, contrast and repetition** — Each control has its own detector and abstains when signals disagree. Thresholds and detector versions are frozen before generation. _open · doc · studio-programming.md_
- **Commercial parity claim needs blinded judgments against matched human work** — Needs a prespecified equivalence margin and enough listeners to bound the difference. No pass on loss, detectability, engagement or counts grants that claim. _open · doc · principal-songwriter.md_
- **Use the 18 arrangements only as evaluation examples** — The agent proposed keeping the arrangements as test cases, not as the station's creative vocabulary. No later decision is recorded. _open · agent · ex4_
- **Run matched recordings of promising differences through the current studio renderer** — Planned for promising differences only, after the readers are reliable. Not run. _open · agent · ex263_
- **Direction test: change one decision, compare whole sets** — Change one decision, such as which parts of the note reach the lyricist, and compare whole sets including the weakest stretch. _open · doc · vision.md_
- **Capability test: same strong material, count the cost of discarded attempts** — Give competing engines the same material and count the cost of the attempts they discard. _open · doc · vision.md_
- **Match the system prompt between training and evaluation** — Training and evaluation use different system prompts, so the "minus 11.1 versus base" comparison is not matched. Proposed rerunning base and mixed-3407 under the training prompt on the 48 requests. _open · agent · ex360_
- **Re-test the existing trained adapters after the export fix** — Re-judge the four existing trained adapters and the station's songwriter after the export is corrected. No retraining needed. _open · agent · ex361_
- **Investigate occasional extreme repetition** — Trained writers matched human repetition at typical levels but sometimes repeated far more than any training song. A next diagnostic test is documented. _open · agent · ex357_
- **Base-model control arm with no adapter** — Fable's review said the trained writer might win only because it got clearer directions. The untrained base was given the same instructions in the five-arm experiment. _partial · agent · ex314, ex315_
- **Five-arm training experiment (700 and 1,400 songs, passes, prompt style)** — Planned 528 drafts across 24 requests with two seeds each. By the next check, 56 were done and 384 were in progress. No preference verdict yet. _partial · agent · ex315, ex317_
- **Set a perplexity target** — Tim asked how low perplexity should go. The agent declined to invent a target such as 7 or 6, and kept 8.51 as the record to beat, with a plan to measure how far it can go. _rejected · agent · ex295_
- **Production descriptions benchmarked separately from lyrics** — Reusable blind production-description benchmarks sit next to the lyric benchmarks (22 tests pass). The agent noted the audio generator does not reliably follow every musical instruction. _shipped · agent · ex24_

### Programming the set

- **Keep one thread audible across the set and archive** — English vocals, warmth and a catch in the voice should run through the set, including archive picks. The drive and the engagement set the feeling, not every plot point. _open · doc · vision.md_
- **Carry one thing forward from the last committed song** — Pick one connection and one departure, and store the choice with its outcome. Not confirmed as built. _open · doc · studio-programming.md_
- **Plan musical handoffs: one thread kept, another changed** — A release can be silence. Avoid compulsory peaks, fixed A/B/C orders and constant novelty. A party set may need a reset; a study session can stay level. _open · doc · studio-programming.md_
- **Neighbour rules for openings and repeated questions** — After a sung outro that fills the space, choose a more spacious opening. If two consecutive songs use the same central question, change the narrator or subject. _open · doc · studio-programming.md_
- **Next: recording profiles to shape vocal density and arrangement** — Use real recording profiles, apply the same programming logic to a mood and an image with no catalog, and compare six-song runs with a cheap alternate order. _open · doc · studio-programming.md_

## Lyrics and songwriting

Whole area (217 input rows, 188 output rows): open 84 · deferred 11 · partial 23 · unknown 4 · rejected 26 · superseded 1 · shipped 39. Part 1 holds sections 1 to 4; part 2 holds sections 5 to 9.

### Lyric timing and karaoke display

- **Private playback with synchronised lyrics** — Private playback has no synchronised lyrics yet. _open · doc · docs/private-stations.md (Production)_
- **Karaoke sweep in the track tint** — The current lyric is swept word by word. The sweep is shipped; the tint is not confirmed. _partial · doc · design-muse.md §3_
- **Lyric ledge with "Not synced yet" label** — The ledge shows the current line and its neighbours, and highlights words only where timing exists. Without timing it should say "Not synced yet" and show the full text. The label is not confirmed. _partial · doc · design-dot.md (Where everything lives)_
- **Karaoke lyrics with word timing** — Tim asked for word-by-word timing from speech-to-text timestamps. Audio is sliced and transcribed, written lines are aligned to the sung segments, and the plate shows the current line live. _shipped · doc · thread 1 pos 868, PRD Round 4_
- **Lyric timing retries and re-timing sweep** — Lyrics ended halfway because speech-to-text chunks failed silently. Transcription retries stop lines ending early, and a boot-time sweep re-times recent tracks. _shipped · doc · thread 1 pos 1520, PRD Round 10, PRD Round 11_
- **Karaoke ledge with word sweep** — The previous and next lines are dimmed and the current line is swept word by word. Verified at 430 by 932. _shipped · doc · PRD Round 20_
- **Lyric timing verified against the audio** — Tim asked for proof that timing is correct, not a guess. /api/verify-lyrics transcribes each timed window and requires the sung words back. Six of six test tracks passed. _shipped · doc · thread 2 pos 740, PRD Round 20 final ledger_
- **Synced lines shown in player and film** — Only lines matched in order to short audio transcripts are synced in the player and the film. Unmatched lines stay in the full sheet. _shipped · doc · ex10, README (Listener features)_
- **Explain when synced lyrics are unavailable** — The deployed player says when synchronised lyrics cannot be shown and keeps the written lyrics. _shipped · agent · ex163_
- **Timing for one-word lines** — One-word lines could not be synchronised. The algorithm uses surrounding words when the evidence is clear. 16 of 42 sampled songs had very short lines. _shipped · agent · ex187_

### Lyric sync coverage and transcription

- **Whole-song transcription instead of isolated six-second pieces** — Transcribing whole recordings recovered lines the piece-by-piece method missed: 16 of 42 missing lines on one song and 9 of 11 on another. Full-song comprehension is proposed as the next step. _open · agent · ex217_
- **Align lyrics within passages bounded by confirmed phrases** — Next step: test a missing chorus and repeated one-word responses. Keep recognizer disagreement, timing conflicts and lyrics changed in the performance as separate causes. _open · doc · docs/studio.md (Live lyric decision, Dec 16, Action)_
- **Compare first and last chorus starts against heard audio** — Check the chorus start times against what is heard. Also measure time to queue under simultaneous generation before widening repairs. _open · doc · docs/studio.md (Live lyric decision, Dec 16, last paragraph)_
- **Confidence gates for lyric lines on three-artist tracks** — Compare sung words, transcript and alignment separately before loosening any confidence gate. _open · doc · docs/studio.md (Listening notes)_
- **Compare recognition and alignment on the same recordings** — Include repeated choruses and Persian in the comparison. _open · doc · docs/studio.md §3_
- **Cheap lyric timing, possibly through OpenRouter** — Tim asked whether timing can be done cheaply, possibly via OpenRouter. He was unsure it fits, since timing works on untextual data. _open · Tim · ex363_
- **Close the lyric timing gap to 95%+ with reliable timing** — Tim saw about two thirds of lyrics sync and asked why. The agent measured 83 of 143 lines, then 236 of 535 (44%) across 12 songs. The target is 95%+ of the lyrics actually sung. Timing is partly limited by reconstruction from short transcripts. _open · Tim · ex197, ex213, ex217, ex219_
- **Vocal separation before transcription** — Separation adds 24 to 30 seconds of CPU per song, so it stays off the production path. The agent named it the next experiment (ex168, ex217, ex221). Next step recorded in the studio doc: try it on Persian. _deferred · doc · ex168, ex217, ex221, docs/studio.md (English mix versus vocals)_
- **Recover missing lyric lines from timing** — Matched lines drive the lyric display and replay, and a miss is never counted as a match. Recovering more missing lines is still open. _partial · doc · docs/studio.md §3_
- **Lyric transcription accuracy (4 to 28 of 41 lines)** — On a new recording, matches rose from 4 to 28 of 41 lines. Eight of ten sampled passages passed an independent check. The agent said timing remains approximate. _partial · agent · ex11_
- **Lyric sync engine with false-match safeguards** — A new timing engine with safeguards against false matches repaired ten songs. English recording coverage rose from 41% to 73%; Persian from 0% to 10%. _partial · agent · ex216_
- **Automatic line rewrapping or word correction from transcripts** — The public transcription test does not support automatic rewrapping or word correction. _rejected · doc · docs/writer-pilot.md (Public transcription comparison)_
- **Forced alignment with a specialist singing model (Echora Kara)** — The model placed all 69 lines of an unrelated song, so it is not used as the sole timing source. It stays out of the player. Whether it had been used wrongly is not settled. _rejected · doc · ex221, docs/studio.md (Live lyric decision, Dec 16)_
- **Loosen every duration threshold to catch more lines** — It admitted an unrelated fragment on Waiting Up. Only the targeted long-line rule was kept. _rejected · doc · docs/studio.md (Live lyric decision, Dec 16, Action)_
- **Larger or alternate speech recognizer for mixes** — large-v3-turbo added only four lines beyond existing anchors. The wav2vec2 recognizer fit mixes poorly. Judged not worth the cost. _rejected · doc · docs/studio.md (English mix versus vocals)_
- **Longer 18-second transcription context windows** — Added only three safe lines across four masters with the existing matcher. _rejected · doc · docs/studio.md (Live lyric decision, Dec 16)_
- **Shorter audio windows to approximate timing** — Shorter windows matched 10 of 87 lines, against 24 of 87 at full length. _rejected · agent · ex168_
- **Six-second clips for lyric transcription** — Six-second clips were chosen over four-second clips to cut transcription requests by about a third. _shipped · doc · docs/studio.md (Live lyric decision, Dec 16)_
- **Allow two contiguous clips for long lines** — A long line may span two clips, with at most one unmatched word on either side. Six Clicks went from 23 to 24 matches with earlier matches intact. _shipped · doc · docs/studio.md (Live lyric decision, Dec 16, Action)_
- **Show songs whose lyrics existed but never displayed** — Tim asked how to tell when a song had lyrics that never reached the main view. The studio history now records lyric synchronisation. _shipped · Tim · ex174, ex179_

### Persian and other-language lyrics

- **Fuzzy recovery of Persian lyric lines** — Matches lines of nine or more letters within a clip, for Persian-tagged songs with an existing anchor. It needs independent song confirmation. The doc does not say whether this is deployed. _unknown · doc · docs/studio.md (Live lyric decision, Dec 16, Persian recovery)_
- **Persian forced alignment for known lyrics** — The research found no first-party Persian aligner. Candidates were Qwen3-ForcedAligner and MMS with romanization, the latter non-commercial only. Not run. _open · agent · ex166_
- **Fine-tune Nava on separated vocals (Persian)** — The ranked test list puts Nava on separated vocals in 30-second chunks, to compare with Qwen3-ASR. Not run. _open · agent · ex166_
- **Native speaker hand-times 20 to 30 Persian clips** — Hand-timed clips would let any ranking of recognizers be checked. Not done. _open · agent · ex166_
- **Qwen for synchronized lyrics in production** — With Persian set, Qwen matched 24 of 87 lines against 0 of 87 for the existing Parakeet route. It has no timestamps, so production is unchanged. Adoption is pending. _open · agent · ex168_
- **Persian lyrics for one song request** — The current request produced Persian lyrics that the editor flagged for grammar and idiom. The agent did not say how this was resolved. _open · agent · ex143_
- **Real-time Persian lyric sync can be skipped** — Tim said real-time Persian sync is not required if the available models cannot do it. Test ex168 found no timing support. _deferred · Tim · ex162_
- **English lyric sync first, Persian later** — Tim said Farsi may be tough, so English first is fine. English coverage improved; Persian remains at 10%. _partial · Tim · ex222_
- **Never force a Persian hint on mixed-script lyrics** — A forced Persian language hint on mixed Latin and Persian lyrics was rejected. _rejected · doc · docs/studio.md (Live lyric decision, Dec 16, Persian paragraph)_
- **Qwen3 forced aligner for Persian** — Qwen's forced aligner covers 11 languages and Persian is not one of them, so it is ruled out for Persian. _rejected · agent · ex168_
- **Research on Farsi and singing transcription models** — A research pass recorded four entries and ranked candidates. Qwen3-ASR-1.7B was recommended first. No models were installed. _shipped · agent · ex166_
- **Benchmark Qwen3-ASR on Persian sung clips** — Qwen3-ASR was tested on three Persian songs, with and without vocal separation, against a hand-made transcript. _shipped · agent · ex166, ex168_
- **Persian spelling and spacing variants in line matching** — Recognising variants raised one song from 1 to 7 matched lines, with no new false matches across 3,781 unrelated comparisons. _shipped · agent · ex221_

### Songwriting process: pitches, drafting and editing

- **Generate many cheap songwriting candidates, then select the best** — The agent proposed about 20 inexpensive candidates, recording the best two and airing only the stronger recording. Not recorded as built. A related idea (twenty concepts, four developed, two rendered) appears in ex28. _open · agent · ex14_
- **Write lyrics against melody, rhythm and phrasing** — The agent proposed that melody may suggest words, so lyrics-first may be the wrong architecture. Tim later reinforced lyrics first (ex36). _open · agent · ex15_
- **Write lyrics before melodies, as industry writers do** — Tim said songwriters often write words first and then find an artist to produce them. He was unsure this is right. No change is recorded. _open · Tim · ex36_
- **One writer gets the hook and the complete lyric** — The studio keeps exact promises, such as unchanged chorus returns, in code. The writer keeps freedom wherever the listener leaves room. The live station remains the reference until the whole path wins. _open · doc · docs/principal-songwriter.md (Decision)_
- **Test whether finalists repeatedly produce a refrain that fits and pays off** — Use the same sparse and detailed requests, a second draw per request, and a selection of complete recordings. _open · doc · docs/breadth-trial.md (Original drafts and decision)_
- **Stop drafter training; put effort into pitches and selection** — The strongest alternative in the research child's report. Pitch order changed the idea on at least 18 of 24 requests. The hosted writer is the quality reference. Not chosen. _open · agent · ex253_
- **Where the hook and idea come from** — Drafts copy a supplied hook: 48 of 48 repeated an offered line, and 0 of 48 did so without one. The pitch step may fix the idea before drafting. The agent recommended studying hook writing before blaming the drafter. Which pitch method gives better songs is unknown. _open · agent · ex253, ex270_
- **Supplied refrain versus withheld refrain** — Does a supplied refrain improve the rest of the song? The agent prepared 72 comparisons; they are not reported as run. The doc's refrain study found the same copying effect. Supply a requested line faithfully, and test before making suggestions binding. _open · doc · ex265, docs/writer-pilot.md (Artist text and controlled refrain study)_
- **Replace the optional questions if they become a formula** — Watch for a recognisable formula across repeated requests and several airings. Change the questions if one appears. _open · doc · docs/studio.md (Where an original song starts, closing)_
- **Editor left a stray emoji phrase in a vocal** — The editor kept "a skull emoji boom". Editorial judgment failed separately from delivery; this class of miss needs a fix. _open · doc · docs/score-revision.md (Six consecutive edits)_
- **Give the performance a job** — The singer may be funny, petty, tender, evasive or hard to hear when the piece calls for it. The brief sets no profanity target, euphemism rule, invented biography or stereotype. _open · doc · docs/studio-programming.md (First release, item 3)_
- **Isolate the source of blandness with one argument in three registers** — Run one fictional argument through the current writer in three registers, and through both editors. Keep these probes off air. _open · doc · docs/studio-programming.md (Parallel work)_
- **Calculate words per second before fixing lyric length for a 180-second render** — The adapter writes shorter lyrics (163 vs 197 words, then 169 vs 220). Only sung words per second can settle the target. Four drafts hit the length limit. _open · agent · ex253, ex263_
- **Repair rejected lyric passages instead of discarding the song** — After one failed revision the whole song is discarded and generation restarts. Of 17 rejected drafts, the agent saw a 10.5% success rate and 21 minutes between completed songs. _open · agent · ex143_
- **Composition: how words, repetition and syllables produce a transition** — The agent proposed studying how words, repetition, syllable density and section lengths make the model perform a dramatic transition. No build is reported. _open · agent · ex196_
- **Pitch slot chosen by position in the set** — Too little evidence to justify a selector. Do not add one on this evidence. _deferred · doc · docs/writer-pilot.md (December 17, studio order results)_
- **Pitch order changes the idea (real studio code)** — A 72-attempt run gave 29 of 70 usable songs that kept a proposed hook. Editing changed 26 songs but never changed whether a proposed line survived. The order effect is inconclusive. _partial · agent · ex253, ex259_
- **Editing may erase gains from training** — The editor can patch six lines or force a rewrite. The 72-song run found editing never changed hook survival. Rewrite effects on quality were not measured. _partial · agent · ex253, ex259_
- **Editor loop that keeps finding new reasons to reject** — The editor kept rejecting revisions for new reasons. The third draft passed after a fix. The fix is not reported as general. _partial · agent · ex191_
- **Writing memory, contrasting pitches and intent-aware editing behind one switch** — The three writing changes are implemented. Whether one reversible switch governs them is not stated. _partial · doc · docs/studio-programming.md (In order of commitment)_
- **Three genuinely different bets in one pitch call** — The pitch writer gets three short examples of musical decisions. The three-distinct-bets rule is planned, not confirmed as shipped. _partial · doc · docs/studio-programming.md (First release, item 2)_
- **Remove plot assignments; have the writer draft competing refrains first** — After the revenge-plot song was rejected, the agent proposed removing plot assignments and having the model write competing refrains before choosing one. _unknown · agent · ex13_
- **Read song form from bracket labels** — A worker built a reader for labels such as Verse, Chorus, Bridge and Drop, with a fixed allowlist. Tests pass locally; integration is not confirmed in this chunk. _unknown · agent · ex191_
- **Extra hook-selection call** — A selector fell back to ordinary choice twice, so no extra selection call ships. _rejected · doc · docs/studio.md (Where an original song starts, blind reading)_
- **Pairwise duel selection of pitches** — The selected-pitch trial failed both readers' reversal gates. _rejected · doc · docs/writer-pilot.md (December 16, duel trial)_
- **More suggestions per song to improve the songs** — Rejected as a substitute for better songs. _rejected · doc · docs/studio.md (Where an original song starts, blind reading)_
- **Competing hooks, narrative turns and an editorial rewrite** — The writer weighs several hooks and narrative turns, then runs an editorial rewrite pass before the song is rendered. _shipped · agent · ex3_
- **Creative pipeline checks recent records and critiques its own draft** — The writer pitches competing hooks, checks recent records for repeated ideas, writes the song, then critiques it before rendering. _shipped · agent · ex11_
- **Three competing songwriting pitches** — The writer produces three ideas with different voices, emotional angles and structures before one is chosen. _shipped · agent · ex183_
- **Optional human impulse offered in two of three pitches** — For vocal songs, one pitch stays free and the other two get an optional human impulse or moment. _shipped · doc · docs/studio.md (Where an original song starts, Dec 16)_
- **Pass earlier premise summaries to the pitch step** — Up to six earlier premise summaries from the same tuning go to the pitch step. They stay out of the lyric writer and the public track. _shipped · doc · docs/studio.md (Where an original song starts, Dec 16)_
- **Shorter hook instructions to fit the handoff limit** — In a development trial, revised instructions cut proposed hooks over 180 characters from 58 of 144 to 3 of 140. _shipped · doc · docs/studio.md (Where an original song starts, development trial)_
- **Explicit request for original invented words in hooks** — Added after a children's draft borrowed a famous nonsense word. This is a prompt instruction, not a guarantee. _shipped · doc · docs/studio.md (Where an original song starts, blind reading)_
- **Editor gets the intended effect as a goal** — The writer reports the intended effect, the pitch used and what to carry forward. The editor checks the words against the stated effect. _shipped · doc · docs/studio-programming.md (First release, item 4)_
- **In-song instrument and sung lines inside the existing writer contract** — An instrumental skips the pitch call. A sparse brief leaves instrumental space on the lyric sheet. An instrument can finish a vocal thought. _shipped · doc · docs/studio-programming.md (What changed in the first pass)_
- **Short vocal example only from a selected fragments role** — Only a selected fragments role supplies the short vocal example. Legacy or unknown roles get no example. _shipped · doc · docs/studio-programming.md (From creative decision to recording)_
- **Repair individual lyrics without regenerating the whole song** — Editors can fix single lyric lines and keep the rest of the song. _shipped · agent · ex144_
- **Rejected lyrics cannot be re-recorded without approval** — The agent found that rejected lyrics could be rewritten and recorded without a check. Requested lyric corrections now need approval before recording. _shipped · agent · ex36_
- **Stronger editorial checks for language mistakes and sung production instructions** — Checks for language errors and accidentally sung production instructions were added with the revised pipeline. _shipped · agent · ex29_
- **Remove contamination from previous lyrics and unrelated reference titles** — Reported as shipped with the revised pipeline. _shipped · agent · ex29_
- **Edit by exact-line replacement, with one full rewrite** — The editor replaces exact lines in up to three batches and may request one full rewrite. _shipped · doc · README.md (How a song is made)_

### Writer memory, returns and repetition

- **Relation-diversity gate** — A review found about seven of the last ten songs were about someone leaving. The proposal blocks a plan when three of the last ten share a relation (partner, ex, family, work, stranger). Titles and premises could be swapped, and the gate only compared title words. No edits were made. _open · agent · ex10_
- **Reject repeated lyric openers** — Three recent lyrics opened with rehearsal lines. The proposed gate blocks a plan whose first four words match a recent opener. _open · agent · ex10_
- **Plan optional section roles, density, breaks and return pattern in the direction call** — Duration uses comparable timed recordings and stays a soft instruction until enough observations exist. A precise listener instruction outranks an inferred plan. _open · doc · docs/principal-songwriter.md (From a request to a recording, item 3)_
- **Assemble repeated sections in code; a changed final chorus gets its own ID** — Identical references expand in code. The expanded text is checked against literal phrases and forbidden words. Unresolved soft judgments are admitted as unknown. _open · doc · docs/principal-songwriter.md (From a request to a recording, item 5)_
- **One bounded repair through the existing editor, then re-check** — Repair only the failing section, then re-expand and re-check. Unresolved hard failures go to the existing fallback. _open · doc · docs/principal-songwriter.md (From a request to a recording, item 5)_
- **Repetition loop in mixed-recipe writers** — Case 16 produced one line repeated 32 times in a brass-band song. Replay cases 12 and 16 with new decoding seeds. _open · doc · docs/latitude.md (Repetition diagnosis, Dec 18)_
- **Assemble requested exact chorus returns in code** — Assembly supports returns the listener explicitly asks for, not returns on every song. In the forward test it raised the requested-returns result to 12 of 12. The doc does not say this is shipped. _partial · doc · docs/studio.md (Active decisions, item 2), docs/principal-songwriter.md (Dec 18 forward comparison)_
- **Give the pitch writer the previous recording prompt on a return** — Lets the pitch writer solve the same problem differently. Old prose is withheld from the songwriter when usable pitches arrive. The first private trial still repeated the pair. _partial · doc · docs/studio.md (When a musical direction comes around again)_
- **Changed endings included in automated assembly** — Breadth repeated the opening on both changed-ending cases. Kept out of automated assembly pending independent evidence. _rejected · doc · docs/principal-songwriter.md (Private execution log, Correction 02)_
- **Blank-line grammar for repeat groups** — Failed; replaced by explicit header tokens for requested repeat forms. _rejected · doc · docs/principal-songwriter.md (Private execution log, Correction 02)_
- **Do not optimise word-level diversity or a repetition target** — The stretch goal is the number of recognisably different, compelling ways to satisfy the same request. _rejected · doc · docs/studio-programming.md (How we move quickly)_
- **Fixed menu of song forms rotated through in turn** — Never rotate through a fixed menu. _rejected · doc · docs/studio-programming.md (First release, item 2)_
- **Creative memory of recent songs** — The writing room summarises up to 12 drafts within the current tuning. The writer gets structural counts; only the editor gets recurring vocabulary. A new tuning starts its own memory, but duplicate protection spans tunings. The agent first called this a prototype that needs a better representation. The wider 12-record memory in the plan is not confirmed. _shipped · doc · ex183, ex184, ex185, docs/studio-programming.md (First release, item 1)_
- **Structural hints that never disqualify a song** — Recurring words, verse and chorus counts, and first-person English are counted across recent records. Hints may prompt a new angle but never block a song. _shipped · doc · README.md (How a song is made)_
- **Writer sees the previous draft's broad tags on a return** — Previous lyrics stay out of this summary. The editor alone sees which line numbers echo recent titles. _shipped · doc · docs/studio-programming.md (Programming a return)_
- **Pitch call restates the musical idea for a return** — The songwriter keeps the literal request. Missing or malformed restatements leave the existing direction in place. _shipped · doc · docs/studio.md (When a musical direction comes around again)_
- **Compare repeated lyric lines side by side** — The studio dashboard plays each repeated line's performances side by side. _shipped · agent · ex208_

### Writer model and experiments

- **Few-shot prompting, decoding settings or draft selection as the next lever** — Test against the same baseline when an observed defect warrants it. Require a trustworthy selector before generating extra candidates. _open · doc · docs/songwriter.md (Decisions we should not keep rediscovering)_
- **Different pretrained base for the writer** — Compare another pretrained base on the same data and original requests if the weaknesses persist. Scratch training has no demonstrated advantage. The agent first asked whether Qwen itself limits lyric quality (ex14). _open · doc · docs/songwriter.md (Decisions we should not keep rediscovering), ex14_
- **Standalone Qwen4 base with the same writer for the principal** — The forward test compared base and adapter. The adapter difference was -4.2 points and did not decide the choice. _open · doc · docs/principal-songwriter.md (December 18, complete forward comparison)_
- **Route to a specialist per request versus a mixed model** — Compare a mixed model against choosing a specialist for each request. _open · doc · docs/writer-pilot.md (Context 01, next comparison)_
- **Check premise diversity under minimal direction before adding examples** — Both sparse drafts from the first audition opened on the same images. Compare within pairs by ear. _open · doc · docs/writer-pilot.md (Sparse prompt audition)_
- **Preserve the listener's words and vary optional help within matched song groups** — Keep the two specialists and the base as controls. Test forward requests at low, intermediate and high specificity, including explicit overrides of misleading hints. _open · doc · docs/writer-pilot.md (Context 01, next comparison)_
- **Few-shot examples in the writer prompt** — One strong song from another genre beat the multi-stage writer on two requests, lost one and split three. The agent called it much cheaper. Tim called few-shot "low hanging fruit". The agent shipped three short technique descriptions and one worked example, then called that shallow and asked to develop it. _partial · Tim · ex24, ex183, ex184_
- **Specialised songwriting models: Suno ReMi, SongSage, Topline Writer v9** — The agent listed three dedicated songwriting models. Topline Writer v9 was run locally. Suno ReMi and SongSage are not recorded as tested. _partial · agent · ex23, ex24_
- **Topline Writer v9 as the writer, or as a drop-in specialist** — Topline won one genre (garage punk) consistently, and the agent saw no reason to replace Qwen. A later downloadable drop-in test was unusable: one reader hit the token limit on a case, and the comparison was excluded. _unknown · doc · ex24, docs/writer-pilot.md (Withheld hooks and screening closeout)_
- **Lyrics through the Vivid gateway at xhigh** — Tim chose ai.vivid.fish as the default lyric source and xhigh effort over speed. Lyrics are generated for each song. _shipped · Tim · thread 1 pos 170-184_
- **Keep the optional contributor in the live writing path** — The current live path, including the optional contributor, stays. The base writer remains the direct writing reference. _shipped · doc · docs/studio.md (Active decisions, item 2)_
- **Local lyric specialist offers a stanza on the default route** — It has a 25-second deadline; a late or failed response leaves the normal writer in charge. Skipped for hosted shifts and instrumental plans. Off with JAM_SONGWRITER=off. English only for now. The doc reports no validated preference advantage over the unmodified model. _shipped · doc · docs/studio.md (Local lyric specialist, Dec 17)_

### Training the songwriting model

- **Train a small standalone songwriting base model** — Tim asked whether to train a small base model instead of adapting Qwen4. The agent said starting from a smaller pretrained base may be right; training from scratch is a much larger task. Not started. _open · Tim · ex256_
- **Backtranslate human songs into plausible requests** — For each strong human song, write several requests at different levels of detail, each paired with the song as its target. A vague request fits thousands of songs, and repeated targets encourage memorisation. Research supports this only as a pairing check, not as evaluation targets. _open · agent · ex268, ex272_
- **Learn the art and learn the assignment as two tracks** — Train broadly on a larger, carefully selected set of human songwriting, and separately teach the model to respond to the studio's instructions. Not started. _open · agent · ex254_
- **Keep line breaks and sections of lyrics in training data** — The training data flattened one song's 14 opening lines into 6 long lines. Line structure came from a third-party synced-lyric source. Proposed: train on phrasing, sections, repeats and backing vocals. The data has not been changed. _open · agent · ex267_
- **Weight the 93 liked songs against the 1,402 other training songs** — A research child argued the non-liked targets set the taste. Weighting or tagging the 93 may matter more than verifying them. Not tested. _open · agent · ex270_
- **Adopt new examples before repeating old ones** — Breadth 01 found most of the predictive gain in the first 1,400 songs. Preserve both checkpoints. _open · doc · docs/songwriter.md (Where to invest)_
- **Draw new requests from saved adapters before retraining** — Keep random selection as a reference. _open · doc · docs/reach-trial.md (Hold expansion)_
- **Use the final adapter checkpoint for the first audition; keep the earlier one as challenger** — Brief differences are small and mechanical. They do not show whether a writer can invent an interesting song. _open · doc · docs/writer-pilot.md (December 16 validation result)_
- **Synthetic-free prompt input for training** — Remove unreliable targets from both arms equally, and freeze raw checksums before training. _open · doc · docs/principal-songwriter.md (What to teach, item 1)_
- **Verify corrected Latitude exports in the runtime** — A head-order audit found a discrepancy in 60 of 100 projections per adapter. Verify the corrected exports before attributing the result to training. _open · doc · docs/studio.md (Active decisions, item 2)_
- **Compare the adapter against the base on single-pitch input** — Reuse the existing selected-trial script. Not run. _open · agent · ex253_
- **Revision pass on real drafts, then train on winning edits** — A focused editing pass on studio drafts, with training on edits that win blind comparisons, to show whether that justifies more training spend. _open · agent · ex306, ex307_
- **Local teaching record per work** — Keep evidence spans out of model inputs. Omit unsupported claims. One work can support several views without counting as several examples. _open · doc · docs/principal-songwriter.md (What to teach if the comparison exposes a writing failure)_
- **Sample one view per work per pass: sparse, partial and detailed** — Flag synthetic notes as synthetic. Remove unrequested hook text and answer-bearing paraphrases. _open · doc · docs/principal-songwriter.md (What to teach, item 2)_
- **Cap dominant artists and preserve rare forms in training samples** — Reach guides sampling but never labels a lyric superior. Personal likes remain one slice. _open · doc · docs/principal-songwriter.md (What to teach, sampling layer)_
- **Learn from the writer's own mixed-language and nursery-rhyme requests** — Requests with Persian or wordplay need separate checks before training on them. _open · doc · docs/writer-pilot.md (Scaling 01 draft closeout)_
- **Mixed levels of creative direction in training inputs** — Sample training inputs from a genre word, a mood, a full brief and a request with competing constraints, in line with real requests. Fable challenged a mixed-input adapter as the next run; the agent agreed to first test which specialist fits each request. No mixed adapter has been trained. _deferred · agent · ex268, ex277_
- **Scale training to a larger corpus** — The agent said 1,500 songs is small against the 775,000 examples used by SongSage, then said not to expand tenfold until each example teaches more. The docs defer a 5,000-song reach expansion and about 25,000 songs until the evidence is strong. _deferred · doc · ex254, ex275, docs/reach-trial.md, docs/breadth-trial.md_
- **Direct preference training on lyrics** — Use only with comparable, credible preferences and a demonstrated shortcoming of supervised training. _deferred · doc · docs/songwriter.md (Decisions we should not keep rediscovering)_
- **Defer a new base, preference optimisation and larger training runs** — Until a specific observed failure justifies them. _deferred · doc · docs/writer-pilot.md (Scaling comparison 01)_
- **Promote the trained adapter to the live writer** — No adapter has won a comparison, so none is promoted. Production was left unchanged. _deferred · agent · ex263, ex265_
- **Correct wrong lyrics in the training set** — The agent found wrong words and a changed meaning in a fairy-godmother training lyric, traced to a community synced-lyric source. Of the 93 liked songs, 16 had comparable published lyrics, 2 matched exactly and 9 had missing line breaks. Correcting the 93 is proposed, not done. _partial · agent · ex268_
- **Local annotation of briefs for training examples** — Locally generated writing assignments were used for the reference set. The inferred labels are hypotheses. _partial · doc · songwriting-lora-project-brief.md (5. Create training examples)_
- **Breadth: train on fresh songs instead of repeat passes** — Both training runs favoured more distinct songs over extra passes, by held-out prediction accuracy. Fresh songs are kept for private work, with no public switch, and extra passes are dropped as the default. The next matched test of distinct examples over passes is still open. _partial · doc · ex265, docs/breadth-trial.md (Original drafts and decision), docs/writer-pilot.md (Scaling 01 closeout)_
- **Train a LoRA on top of Qwen** — Tim first suggested it, saying it might be a bad idea; the agent advised waiting for evidence. A songwriting LoRA pilot was later set for an overnight run. The overnight private adapter trained on 1,495 songs and was auditioned privately. It was not promoted. _partial · doc · ex5, ex183, ex212, docs/writer-pilot.md (First run)_
- **Rich-only assignments in training** — Its blank and short losses exceeded the sparse arm's, so the rich-only follow-up was not justified. _rejected · doc · docs/writer-pilot.md (Context 01, result, Dec 17)_
- **Loosen the training admission filter for compact songs** — The doc says not to loosen or tighten the filter on these observations. _rejected · doc · docs/writer-pilot.md (Screen trial 01)_
- **Trained Latitude adapter promoted** — Latitude failed its advance criterion at both training seeds using the saved exports. _rejected · doc · docs/studio.md (Active decisions, item 2)_

### Quality bar, evaluation and reference sources

- **Lyric and song databases to scrape or license** — Tim asked whether famous-song databases could be scraped. The agent listed LRCLIB (public API), LyricsGenius (scraping violates Genius terms), the McGill Billboard set (CC0 chords and structure), the Million Song Dataset (word counts only) and Musixmatch (licensing route). No ingestion is recorded. _open · Tim · ex16_
- **Small curated songwriting reference library (50 to 100 songs)** — A small set of songs the listener already loves might beat a large scraped dataset. The agent later proposed a diverse reference collection. _open · agent · ex16_
- **Retrieval of relevant reference songs for each request** — Select relevant examples from a curated collection for each song. Not built as far as the record shows. _open · agent · ex16_
- **Lyrics must be near-solved from freely available text** — Tim said lyrics are text and plenty is online, and a track whose lyrics read as AI or poorly written has already failed. He wants that to be impossible. _open · Tim · ex36_
- **Memorable hooks, natural phrasing and singability** — Recognisable human behaviour, natural phrasing and a hook that earns its repetition. The agent cited Tim's requirements for emotional intelligence and singability. No gate or measure is recorded. _open · agent · ex36, ex134_
- **Lyrics that read as commercially credible** — Tim's test user found songs about plumbing and orange peels did not look like successful songs. Tim said the latest lyrics would never go on the radio. Lyrics should credibly sit beside great commercially released songs. No change is recorded. _open · agent · ex12, ex13, ex134_
- **Open up artistic range in songwriting** — Widen language, perspective, personality, structure, performance and production. The agent proposed no profanity quota and no banned-word list. _open · agent · ex182_
- **Why songs almost never include profanity** — Tim asked whether something keeps the model from fully taking on platforms like Spotify. The app has no explicit profanity ban. Model preference or gateway behaviour could be the cause. Unresolved. _open · Tim · ex182_
- **Milestone 3: songwriting excellence** — More memorable hooks, distinctive voices, interesting perspectives and less generic language. No build is reported as complete. _open · agent · ex188_
- **Full lyrics and metadata for a small artist's whole catalogue** — Tim wants lyrics, metadata and reviewer information for every song of one small artist in the pipeline, and said more is better. The agent found synced lyrics for 7 of 8 sampled songs. Lyric permission is a separate question. _open · Tim · ex180_
- **Keep the work to lyrics and leave the music generator unchanged** — Tim asked whether the goal is only good lyrics, with ACE handling the music. The agent confirmed ACE stays unchanged. This is a scope decision, not a product change. _open · Tim · ex256_
- **Next step after the blind study: broad winner to editor confirmation** — If neither clears, keep the base and investigate observed failures before more training. Split by specificity to mixed training. _open · doc · docs/writer-pilot.md (Original songs 01, item 5)_
- **Blind human preference against prompted Qwen4 and a strong system prompt** — Judge with calibrated raters, keep model identities blinded, score lyrics before rendering audio, and set the numerical threshold before the final evaluation. _open · doc · songwriting-lora-project-brief.md (8. Baselines; proposed rubric)_
- **Test the payoff criterion before using it as a hard filter** — Payoff ratings differed sharply between reach groups. The criterion may measure how much evidence a reader sees. _open · doc · docs/writer-pilot.md (Scaling 01 closeout, overnight closeout)_
- **Wrong-brief rejection in place of right-brief preference** — Require improvements in following the correct brief, not only rejecting a wrong one. _open · doc · docs/writer-pilot.md (Context 01, next comparison)_
- **Fix the banned word the fresh writer still used in a refrain** — A real product defect. Keep it in the regression set. _open · doc · docs/breadth-trial.md (Original drafts and decision)_
- **Popularity-informed corpus with rich briefs and a quality filter** — Tim proposed scoring songs as well written, using popularity as a filter, and training toward similar work. The agent called this a legitimate primary approach. Popularity is a noisy proxy for appeal, not a craft measure. Partly tested by the Reach trial. _open · doc · ex278, songwriting-lora-project-brief.md (1. Mission; 4. Enrich metadata)_
- **Provisional candidate weights: craft 35%, unique listeners 30%, repeat listening 15%, critical recognition 10%, data quality 10%** — Provisional and subject to ablation. _open · doc · songwriting-lora-project-brief.md (4. Candidate scoring and diversity)_
- **Original Songs 01: blind preference study with reader qualification** — The plan is 60 fresh requests across vague, moderate and detailed direction, base against two adapters, 40 songs per level. The blind study first qualifies a reader on 40 damaged pairs; wins must reach 39 of 60, with at least 9 of 20 per tier. Reserved; it gates any preference verdict. _deferred · doc · ex277, docs/writer-pilot.md (Original songs 01)_
- **Shared station explicit-content policy change** — Changing the shared station's explicit-content policy would be a separate product decision. _deferred · doc · docs/studio-programming.md (First release, item 3)_
- **Profanity target, euphemism rule, invented biography or stereotype in prompts** — Not part of the performance brief. _rejected · doc · docs/studio-programming.md (First release, item 3)_
- **Stop optimising lyrics for listener counts; listen counts as a signal** — Among 1,235 same-artist pairs, the more-heard recording scored higher 450 times, tied 488 times and lower 297 times. Reach is a recording property, not a lyric label. An earlier comparison of play counts looked encouraging, but popularity also reflects non-lyric factors. _rejected · doc · docs/songwriter.md (Decisions we should not keep rediscovering), ex256_
- **Reach-selected songs for training (higher listener count)** — Promising on returns but missed the rule. Do not equate more repetition with better choruses. _rejected · doc · docs/reach-trial.md (December 17 results)_
- **Context adapter: higher-reach targets with inferred briefs** — Wider vocabulary gap, and the return gain reversed at other lengths. _rejected · doc · docs/reach-trial.md (December 17 results)_
- **Near-memorization and ten-word overlap checks** — Ten-word overlap scans run against training targets in each comparison. _shipped · doc · songwriting-lora-project-brief.md (8. Proposed rubric)_
- **Lyrics with an intentional, specific premise (Kinder Is Slower benchmark)** — The agent rewrote a premise as an original benchmark song. It said it has not shown the writer reaches this standard consistently. _shipped · agent · ex36_

### Prompt inputs, metadata and briefs

- **Analysis of song structure fed to the writer (syllables, stress, rhyme, tension, chorus placement)** — The agent proposed extracting how strong songs handle tension, syllable density, rhyme and chorus placement, and giving those observations to the writer. Later it recommended borrowing Semsong's idea of syllable, stress and rhyme structure, not its implementation, and moved it up the priority list. Prior art includes REFFLY, SongComposer, ROSVOT and Hookpad. _open · agent · ex16, ex204, ex207, ex208_
- **Richer metadata in prompts** — Preserve the listener's words. Compare partial assistance, omitted optional fields and specialist routing if performance divides by specificity. No mandatory JSON, XML or invented tempo. _open · doc · docs/songwriter.md (Decisions we should not keep rediscovering)_
- **Use only observed metadata; never invent BPM or genre** — A research child advised leaving genre absent and omitting rounded BPM. Only 38 of 93 liked songs have a usable tempo measurement. Adopted as a rule in the proposal; not yet applied to the training set. _open · agent · ex270_
- **Drop inferred line counts and width as conditioning where boundaries are unverified** — If boundary merges appear in more than about 10% of timed-source records, inferred width and line count should not be used except for verified songs. Not yet measured. _open · agent · ex270_
- **Translate listener intent into concrete musical form on fresh subjects at fixed duration** — Keep the old checkpoint as reference. Preserve supplied words and avoid one form for every request. _open · doc · docs/range-trial.md (Follow-up result)_
- **Do not put artist names or titles in model-facing songwriting prompts by default** — Design default: the prompt carries no artist or title. _open · doc · songwriting-lora-project-brief.md (4. Candidate scoring, enriched metadata)_
- **Use metadata to activate what the model learned from specific songs** — Tim's comment: metadata might steer the model toward what it learned from specific training samples, and so match their quality. The agent called this the central opportunity of conditional training. Not tested. _open · Tim · ex273_
- **Keep performed words, audible phrasing and printed layout as separate fields** — Preserve independent fields for performed words, audible phrasing and printed layout. _open · doc · docs/writer-pilot.md (Public transcription comparison)_
- **One plain-language rendering shared by training and serving** — The principal receives the verbatim note, direction, duration and explicit constraints. Fixed repeats are requested once per unique section. _open · doc · docs/principal-songwriter.md (From a request to a recording, item 4)_
- **Shorter-instruction replay** — The evaluation used a three-minute spec and training used a shorter one. Cross the two instructions with each writer. _open · doc · docs/latitude.md (Training instructions and evaluation, Dec 18)_
- **Jev contradiction detector between a field and an instruction** — No production vote. It must beat simple rules on labelled unseen examples before any use. _deferred · doc · docs/principal-songwriter.md (What to teach, item 5)_
- **Structured musical and writing fields as training or request input** — JSON fields for genre, delivery, perspective and premise were prototyped for the 93 liked songs. In a 48-request test, precise requirements passed 7 of 12 without the fields and 5 of 12 with them. Story passed 10 of 12 both ways; competing requirements passed 5 of 12 without and 8 of 12 with. The keep-the-fields rule (at least 5 net passes on precise cases) was not met. _partial · agent · ex267, ex272_
- **Sparse training prompts with no line-count hints** — Arm D shared fewer repeated lines than the detailed arm. No preference verdict exists, and sparse drafts cannot settle the hook question. _partial · doc · docs/writer-pilot.md (Scaling 01 draft closeout)_
- **Explicit stanza instructions to set length and return intent** — Both adapters passed the exploratory rule. Exploratory only, with no preference verdict. _partial · doc · docs/range-trial.md (Exploratory follow-up)_
- **Provenance in the details sheet** — The sheet would show the lyric and music models and the taste seeds used. Details are shipped; provenance on the sheet is not confirmed. _partial · doc · design-muse.md (3. Interface)_
- **Length and return-rate labels in the writer's training input** — The guided writer cleared 2 of 24 complete contrasts, against 6 of 24 for the previous writer. Labels did not reliably deliver the extremes. _rejected · doc · docs/range-trial.md (Main result, Dec 17)_
- **Mandatory JSON, XML or invented tempo in prompts** — No evidence supports it. _rejected · doc · docs/songwriter.md (Decisions we should not keep rediscovering)_
- **Suspend inferred line width and count in prompts** — Keep the listener's actual note verbatim for a future trial. _rejected · doc · docs/writer-pilot.md (Artist text and controlled refrain study, context)_
- **Repeated countable fields in the writer prompt** — Precise requests gained 2 and lost 4 against the note alone, short of the five net gains required. Not pursued. _rejected · doc · docs/writer-pilot.md (Request fields 01)_
- **Synthetic brief enrichment and a decision screen in the first build** — Removed from the first build because wrong context cost more than correct context helped, and no validated lyric judge exists. _superseded · doc · docs/principal-songwriter.md (What changed under challenge, item 1)_
- **Song details show the arrangement brief** — Opening a song's details shows its arrangement brief. _shipped · doc · README.md (How a song is made)_

## Performance and device load

40 rows: 21 open, 5 deferred, 2 partial, 3 unknown, 1 rejected, 0 superseded, 8 shipped.

### Live playback and idle gating

- **Nothing plays on page load** — Tim asked why nothing was already rendering on load. No fix is recorded. _unknown · Tim · thread 1 pos 1172_
- **Station runs continuously and generation waits for listeners** — The station keeps running, but it does not generate songs when nobody is listening. _shipped · Tim · thread 1 pos 402, 649_
- **Song restarts and live play stops after a fraction of a second** — The clock offset bug made playback restart and stop. The fix uses one clock base for the offset and Date.now, and a refillTank watchdog was added. _shipped · Tim · thread 1 pos 468, 568, 591_

### Frame budgets and device evidence

- **Frame budget per device tier** — Target 60 frames per second on capable hardware and a stable 30 on the constrained tier, with at least 95% of foreground frames within 1.1 times the tier budget and p95 input-to-visible response under 100 ms. Sustain it on representative devices while checking audio, heat, lifecycle and input response. Lower optional drawing cost first; never remove a solid or change a creature's identity to meet it. _open · doc · docs/world-architecture.md; docs/foundation-release.md gate 10_
- **Phone frame rate and sustained performance measured on a device** — Phone performance has never been measured. This includes the Orchard build cost (15 to 30 ms per form on desktop Node). The agent listed it as open after each release. _open · agent · ex36, ex41, ex42, ex51, ex116, ex121, ex158, ex163_
- **Phone performance envelope** — Establish how much complexity phones can afford before adding density. _open · agent · ex99_
- **Owner confirms the performance thresholds** — The agent chose the audio-gap, stall and growth limits because the gate did not state them, so the owner must confirm them. _open · agent · ex131_
- **Cheap frame counter for the recorder** — Reading the world object each frame adds overhead to the run being timed. A cheap counter getter would remove that cost, but it needs an edit to the world file. _open · agent · ex131_
- **Physical device runs and TV hardware checks** — The agent had no physical devices. Tim agreed to defer device validation to a joint check afterward. Simulated endurance passed, but physical 15-minute runs and TV hardware are still deferred. _deferred · doc · ex133; docs/foundation-evidence.md gate 10_
- **Device performance recorder and evaluator** — The recorder collects frame timing, input-to-frame latency as a proxy, audio gaps and memory growth from a real page. The evaluator reports unknown unless the operator declares a physical device, the same route and no capture. It is unit-tested against a fake page only. _partial · agent · ex131_
- **Measure frame times, GPU load and memory** — The agent proposed measuring these for each change. No measurement results are reported. _unknown · agent · ex72, ex81_

### Rendering cost and world detail

- **Scalable lighting with two competing events** — The next proof is that two competing events can yield to one another within a measured frame budget. _open · doc · docs/world-architecture.md capability checkpoints_
- **Tier 0 keeps or drops the eclipse choreography** — The agent asked whether tier 0 should drop the glint. Later it read tier 0 as having no choreography and gated the lock and ripple above tier 0. Tim has not confirmed this reading. _open · agent · ex108, ex132_
- **Detail that rewards approaching an object** — Performance-aware detail should increase as the player gets close to something. _open · agent · ex134_
- **Rust or Wasm kernel for a measured CPU stage** — Try it only after profiling shows CPU work whose savings survive transfer costs. _deferred · doc · docs/world-architecture.md stack choices_
- **Spatial index for neighbour cost** — Add one only when measured neighbour cost warrants it. _deferred · doc · docs/world-architecture.md decisions that need evidence_
- **Warm all lenses on an idle frame** — Each lens is warmed on an idle frame, and a switch to a cold lens returns to the current one. The documents do not say whether this is built. _unknown · doc · design-dot.md, Four lenses one scene_
- **World can be explored and grows dynamically, with lower render cost** — The renderer discards off-screen geometry and reuses a bounded neighbourhood. Average high-detail triangles fell from 560k to 309k. _shipped · Tim · ex51_
- **Tentacles on the GPU with fewer draw calls** — The agent moved tentacles onto the GPU and cut scene draw calls from 296 to 94 in the opening view. _shipped · agent · ex41_
- **Hidden tabs park the frame and density adapts** — Rendering stops when the document is hidden, and density adapts to the device. _shipped · doc · PRD Round 20 final ledger_

### Flight restore and endurance

- **Restore speed for long flights** — Restore replays the recorded history, so longer flights take longer. On desktop, a 54-second history restored in 2.69 s with matching later frames. _open · agent · ex113, ex119_
- **Endurance flight holds resources steady** — A 60-second tier-0 flight covered 1,129 units of travel with stable geometry, texture and shader counts. Desktop evidence only. _partial · agent · ex116_
- **Recycled creature slots start clean** — A creature that takes a slot after another one leaves carries none of the old wake, drag or glow. A test confirms this, with no code change. _shipped · agent · ex120_

### Studio capacity and production throughput

- **Persian songs still need many drafts** — Persian drafts often go through several revisions and still fail quality control, so throughput is unsolved. _open · agent · ex144_
- **Measure studio capacity before admitting extra work** — Headroom was essentially zero: 1,485 seconds of music came from 1,481 active studio seconds. Track fresh playable seconds, reserve and p95 time to a fresh master, and pause optional GPU work unless fresh runway exceeds two p95 production cycles plus a skip margin. Capacity and timing are also measured alongside the writing plan. _open · doc · ex181; docs/studio.md active decision 2; docs/studio-programming.md protect the live studio_
- **Benchmark 30 continuous completions before any tail estimate** — Until then, use the slowest observed cycle and prohibit optional production GPU jobs. _open · doc · docs/studio-programming.md conditions for expensive changes_
- **Live trial gate: ten consecutive completions** — Under ordinary load, including discarded work, sustained fresh seconds per active second must stay above one. Measured fallback time is reserved before a full draft starts. _open · doc · docs/principal-songwriter.md release decision_
- **Latency targets for retune and first airing** — p95 under 2 seconds from retune to admitting the new brief, and under 300 seconds to a playable new master. Queue delay and first airing are reported separately. _open · doc · docs/studio-programming.md conditions for expensive changes_
- **Parallel production workers with bounded queues** — Tim asked about maximum throughput. The agent measured 1.08 times realtime across ten completions and proposed separate writer, illustrator, recording, mastering, transcription and publisher workers. _open · agent · ex210_
- **Cover art need not wait for mastering** — Mastering waits for cover art, though mastering needs only audio. The agent called this removable. No build is reported. _open · agent · ex207_
- **Recording as the main cost** — Tim asked whether audio recording is the most expensive step. No answer is recorded. _open · Tim · ex363_
- **Quality plateau before cost and speed** — Tim asked to reach the quality plateau first and optimize cost and speed afterward, raising the quality ceiling with decision models if that helps. Optimization is deferred. _deferred · Tim · ex174_
- **Optional concurrent GPU lane** — Enable it only after 1.15 times fresh output over three hour-long sessions, with zero extra playback gaps and zero obsolete publications. _deferred · doc · docs/studio-programming.md conditions for expensive changes_
- **Keep production fast by preparing the next song in parallel** — The studio used to sit idle waiting for the queue. It now prepares one extra song in parallel. The first two songs went from 0.86 to 1.32 times playback speed, against a 1.5 to 2 times target. The agent noted the sample is small. _shipped · Tim · ex217_

### Lyric sync off the production path

- **Lyric sync and transcription run apart from production** — Transcription runs after mastering and only powers synchronized lyrics, so it should eventually run independently. Measured on one song, overlapping it with the next recording could lift throughput from 1.90 to 2.40 times. That is a 27% estimate that assumes no contention. Timing stays on the production path until queue delay is measured. _open · doc · ex210, ex211, ex212, ex223; docs/studio.md active decision 3_
- **Lyric call gets its own compute budget** — 437 seconds of audio took 507 seconds to generate, and a separate lyric call would draw on that same budget. Not yet addressed. _open · agent · ex253_
- **Second transcription pass with windows shifted by three seconds** — Rejected. It gained three lines at double the transcription cost, so every song's transcription cost is not doubled and no global second pass is run. _rejected · doc · docs/studio.md live lyric decision, December 16_

### Background research and playback protection

- **Deep research and slow learning never block playback** — Tim asked for slow learning to run in the background so the station keeps moving. The studio design runs one background job per entity, coalesced across tunings, with cancellation, retry backoff, finite queues and rate limits. A retune cancels obsolete station work. _open · doc · ex181; docs/studio-programming.md protect the live studio_
- **Bounded research with a six-hour cache** — Research runs at most three parallel searches per tuning, caches results for six hours, and reuses the musical reading for later songs. _shipped · agent · ex171_

### Station capacity under load

- **Adaptive station capacity with a global maximum** — Tim does not want a hard-coded station count, and stations should not block each other. Under load, stations draw more from the library, the user hears where the system is constrained, and some stations may go without cover art or lyric timing. A global maximum is still needed. _open · Tim · ex363_

## Studio tools and evaluation

188 rows in 10 sub-themes. Open 62 · deferred 15 · partial 42 · unknown 8 · rejected 15 · superseded 3 · shipped 43.

### Process, research and delegation

- **Dispatch dot and muse for clean-room designs with screenshots** — Tim asked for independent designs. Two design docs (The Fold, flooded cathedral) were written, but they were not merged into the UI at first. _partial · Tim · thread 1 pos 1469_
- **Dot and muse as implementers, not only consultants** — Workers were given repo grants and build prefixes; only the radio checkout binding worked after the thread move. Tim's rule: delegate only to dot and muse. _partial · agent · thread 1 pos 1691-1939, thread 2 pos 447_
- **Write every requirement into a PRD** — PRD rounds and a ROADMAP ledger hold the requirements; the ledger was committed in thread 1 at about 19:45. _shipped · Tim · thread 1 pos 426_
- **Research what leading generators do (Suno and others)** — Tim asked for research on what the leading edge does. The agent later researched Flash, Suno and Udio techniques and reported the findings. _shipped · Tim · ex183, ex196_

### Evaluation, judges and blind tests

- **Measure quality, taste and personalization as separate things** — Proposes evaluating these three independently. _open · agent · ex18_
- **Evaluator checks for recognition bias, verbosity and self-favouritism** — Proposes blinding artist names and popularity, and testing whether evaluators prefer long or model-written lyrics. _open · agent · ex18_
- **Memorability test: can listeners recall the hook the next day** — Measures whether listeners recognise the hook a day later. _open · agent · ex26_
- **Generalization test on unseen requests across genres, languages, moods and vocal styles** — Tests the station on requests it has never seen. _open · agent · ex26_
- **Single headline metric: how often a listener picks our song over an unfamiliar real song** — Proposed as the long-run benchmark for comparing models, prompts, LoRAs and pipelines. _open · agent · ex26_
- **Calibrate evaluators with degraded, mediocre and excellent songs** — Blind anonymous comparisons check which evaluators can separate degraded, mediocre and excellent work before they are trusted. For lyrics, an evaluator must also give consistent verdicts when competing lyrics are swapped. _open · agent · ex26, ex277_
- **Judge the finished record, not only the lyrics** — A line can become unforgettable with the right melody and delivery, so evaluation must hear the full record. _open · agent · ex27_
- **Automated research environment that tests new models against a sealed evaluation set** — Continuous experiments run on a separate, untouched evaluation set so the agents cannot game the metric. _open · agent · ex28_
- **Three ways to judge quality: blind comparisons, real songwriting benchmarks, rendered recordings** — Proposed as the measures of whether the writer's songs are compelling, memorable, singable and original. _open · agent · ex235_
- **Calibrate any evaluator against listener judgments before scaling** — Check future evaluators against a small set of listener judgments first. The research child named Tim's blind pair ratings (about 24 pairs) as the instrument. The agent rejected making Tim's taste the main source of supervision and wants independent evidence first. Fable suggested falling back to Tim's judgment if automated evaluation fails. Disputed; not decided. _open · agent · ex264, ex270, ex277_
- **Autoresearch loop that tunes writing strategies against a trusted objective** — Deferred until there is a trustworthy objective. The agent said it would help eventually, and recommended a bounded research phase first. _deferred · agent · ex18_
- **Blind benchmark of writing approaches (current engine, bare prompt, reference-informed, multi-candidate, stronger model)** — Proposed a blind comparison of five writing approaches across genres. A four-approach, six-genre test was run (ex24), and a blind evaluation system was built (ex30). _partial · agent · ex14, ex24, ex30_
- **Critics and judges should not decide what gets released** — Reversing presentation order often reversed AI critics' preferences. The agent said they should not decide release. A later evaluation confirmed the order sensitivity (ex30). No fix is recorded. _partial · agent · ex24, ex30_
- **Blind evaluation with damaged controls and reversed comparisons** — Includes deliberately damaged lyrics and reversed pairs to expose unreliable judges. An earlier run gave one of six scrambled controls a passing score, which the agent said needed fixing. _partial · agent · ex236_
- **Automated taste judge that picks the best lyric draft** — The agent proposed calibrated automated judges to rank drafts and choose the best lyrics, and said human grading should be rare. When Tim asked "judged how?", the agent withdrew it. Local AI readers caught scrambled lyrics but switched their choice on reversed order, so both were excluded. A separate automatic selector among drafts was deferred until it beat a random pick (ex320). Stopped: workshop comparisons and calibration failed joint reader checks. _rejected · doc · ex252, ex264, ex284, ex308, ex320, docs songwriter.md_
- **Decision models to verify synthetic briefs and dataset labels** — Using the local decision engines to check descriptions and label songs at scale was cut. The judges failed controls and no validated labels existed. _rejected · agent · ex311, ex314_
- **No recurring owner ballot** — The hard claim needs independent listening evidence, so there is no recurring owner ballot. _rejected · doc · docs vision.md (What earns confidence)_
- **Blind listening room with private preference record** — Two original compositions were rendered by two music models. Listeners hear anonymous performances and record preferences privately; the idea came from Google's MusicRL research. The agent called it the most important experiment. The standalone page shuffles two takes per request and hides the credits until a choice is made. _shipped · doc · ex8, docs README (Compare two performances)_
- **Blind comparison against a professional release, matched within 0.1 LUFS** — The first reference comparison used one professional recording, matched by genre and loudness. It shipped with credits shown after voting. _shipped · agent · ex26, ex31_
- **Calibration pairs for judges: blinded real excerpt against paraphrase** — Two blinded pairs (an American ballad and a Spanish medieval romance) can test whether a judge catches obvious losses, but cannot prove taste. _shipped · agent · ex19_
- **Blind evaluation study of complete recordings, with frozen benchmarks** — The agent built a blind listening study with frozen benchmarks, confidence intervals and comparison to real recordings. It found the AI judges too order-sensitive to choose songs. The docs describe frozen requests, level-matched blind playback and scoring against the private plan. No independent listener data is in yet. _shipped · doc · ex30, docs README (Evaluate complete recordings)_
- **Blind writer comparison harness with a blind lyric ballot** — Supports blind comparisons, matched settings and explicit failure counts. A baseline writer is compared with two others on a blind ballot; the first pilot found two readers preferred the revised writer on four of six briefs (screening results only). _shipped · doc · ex208, docs README (Comparing writers offline)_

### Listener and market data as signals

- **Collect every decision as a proprietary preference dataset** — Keep requests, model versions, drafts, selections, evaluations and listener behaviour to train preference models later. _open · agent · ex28_
- **Train a small model to recognise exceptional work** — The agent rated lightweight preference models as promising and called a foundational music model very low priority. _open · agent · ex28_
- **Predict commercial outcomes from the music alone, before the results** — A model predicts longevity and retention from audio and lyrics, tested on unseen artists. Popularity confounds were noted as the main challenge. _open · agent · ex34_
- **Inherit existing pretrained music models, embeddings or weights** — Check whether researchers have released reusable weights or embeddings, to avoid large compute costs. _open · agent · ex34_
- **Replace acoustic features with pretrained music embeddings in the market demo** — Basic acoustic features gave only a weak preference signal. The next experiment should use richer embeddings and must beat the benchmark on unseen artists. _open · agent · ex35_
- **Use listening behaviour as the training and learning signal** — Treats implicit judgments (repeat listens, enduring popularity, favourites, awards) as the main signal, noting that popularity mixes in marketing. Proposes learning from demonstrated preferences such as replays, saves, playlist additions and chart longevity, with occasional human checks. Tim asked whether this was already being done (ex274). Not built. _open · agent · ex234, ex273, ex274_
- **Contrastive comparisons from listening data** — Pairs such as a breakout song against other tracks on its album, an enduring hit against a fading one, a demo against its release, and different recordings of one composition. _open · agent · ex234_
- **Preference learning from listener choices** — Cites a music RL study where a learned preference model reached about 60% accuracy and improved the generator. The agent said this does not prove the approach works on complete songs or on this hardware. _open · agent · ex234_
- **Reduce reliance on human listening** — Tim said human listening judgments are extremely expensive and the system should depend on them as little as possible. The agent's plan treats human listening as occasional calibration only. _open · Tim · ex181_
- **Desirability from replays, saves, skips and listening completion** — Proposed as the desire signal, using voluntary replays, saves, skips and completion. Listening duration is recorded in the private listening room (ex29). The live station's behaviour data is not recorded as used for judgement. _partial · agent · ex26, ex29_
- **Use existing listening and market data to judge music, not new panels** — Tim said new listening tests were the wrong approach. The agent built a demo ranking 106,574 Free Music Archive recordings by existing listener behaviour. _partial · Tim · ex33, ex35_
- **Market data sources: streams, charts, Last.fm, playlists, RYM and AOTY, critics, YouTube** — Tim asked whether streaming and judgement data could be used. The agent listed eight source types; only the Free Music Archive demo is recorded as built. _partial · Tim · ex34_
- **Learn from generated recordings and from acclaimed music** — Tim said a lot of ground truth is in real, acclaimed music and credible human judgments. The agent timed the lyrics of 2025 Grammy song-of-the-year nominees. The station still has no searchable store of that knowledge. _partial · Tim · ex183_

### Recording checks and audio measures

- **Automated listening judge that scores each finished recording apart from its prompt** — Recordings would be evaluated by automated listening, independent of the prompt that made them; the agent calls this the next ceiling. As an off-path check on each master, cheap measurements would be reused, detectors calibrated on known perturbations, and a deliberately wrong answer included as a control. No build is reported. _open · doc · ex181, ex187, docs studio-programming (Parallel work)_
- **Choose between takes of one song and make alternate takes** — Save, compare and choose between takes, as in Udio's Sessions tool; the agent recorded this as research only. The agent rated intelligent selection between recordings at 9 of 10 impact and proposed spending surplus capacity on alternate takes and rejecting mediocre ones. No build is reported. _open · agent · ex6, ex208, ex210_
- **Generation timeouts for fresh recordings** — A fresh generation attempt timed out, so the reference comparison used an archived recording. No fix is recorded. _open · agent · ex31_
- **Musical hearing: vocal separation, note transcription and word alignment** — Inspired by ROSVOT, the agent proposed extracting notes from recorded singing. A cheap analysis of the finished mix recognised a returning melody poorly, so vocals must be separated first. No build is reported. _open · agent · ex207, ex208_
- **Milestone 5: a studio that listens** — The station recognises when recordings miss the intended sound and improves later generations. No build is reported. _open · agent · ex188_
- **Matched experiments: current scheduler against shuffled and homogeneous orders** — Hold out artists and prompt families. Include controls for wrong voice, missing transition, title-only changes, broken timing and changed loudness. _open · doc · docs studio-programming (Judge the recording)_
- **Separate words, score, performance and evidence** — A recording engine may accept only words and style; a better one may accept a melody or repair one phrase. Both should stay usable. _partial · doc · docs vision.md (The design)_
- **Measure the audio of generated recordings** — The agent measured 11 recent recordings for pulse and loudness contrast. This was an ad hoc check, not a standing measurement. _partial · agent · ex182_
- **Automatic rejection on aesthetic score or naive tempo check** — Never reject a track on an aesthetic score alone. A tempo check with half and double ambiguity must not reject automatically. _rejected · doc · docs studio-programming (Judge the recording; Check the ceiling)_
- **Automatic reject on a rule that could suppress valid musical choices** — Each proposed rule must name a valid musical choice it could suppress. Subjective measures stay out of admission until they predict the outcome. _rejected · doc · docs studio-programming (Check the ceiling before changing the studio)_
- **Keep creative intent, instructions and audio measures for each recording** — The writer records its intended effect, selected idea and departure, and the editor judges the draft against that intent. Each new recording keeps its intent, generation instructions and measured audio. _shipped · agent · ex185, ex187_
- **Record the renderer, seed and loudness for each song, with the catalog snapshot** — The station saves the renderer requested, the renderer the gateway reports, the seed, and loudness before and after mastering; this catches model changes and mastering faults. Private records also store the catalog snapshot and reported model. _shipped · doc · ex195, ex196, docs renderer-steering (Production safeguards)_
- **Decoded-audio checks, 256 kbps masters and a broken-recording guard** — Each recording is decoded and checked before it is published, masters are 256 kbps, and broken recordings are blocked. _shipped · agent · ex3_
- **Private listening audition page** — Listen.html holds the first takes for private comparison. _shipped · doc · docs latitude.md (Private recordings)_

### Studio pipeline, throughput and economics

- **Throughput bound: delivered seconds per active second** — Tracks production throughput against listening: how fast songs are made compared with how fast they play. An hour of studio work that yields 66 minutes of usable songs gives a bound; measure from arbitrary join points, through a full rotation and a return, across retunes and fallbacks. The next capacity check is delivered seconds per active second and replay frequency with both sides active. _open · doc · ex143, docs vision.md (Where the limit comes from), docs private-stations.md (Production)_
- **Change-cost baseline and break-even estimate, measured through matched trials** — The plan promised a measured baseline of development cost, but none was recorded, and the audit found no evidence of actual savings or break-even. Matched trials were proposed to measure it. _open · agent · ex118, ex122_
- **Observability: every attempt, rejection, delay and airing** — Private studio records link decisions, attempts, revisions and recordings, but the journal ends at queue admission today. Planned: join by attempt, track and airing to compute duplicate title concepts, hook reuse, retries, stage latency, fresh playable seconds per active second, skip losses and archive share. Export aggregates only. _open · doc · ex181, ex185, docs studio-programming (Parallel work)_
- **Add on-air, skip, loop and active-interval events to the journal** — Needed before claiming exact historical latency or reserve share. _open · doc · docs studio-programming (Parallel work)_
- **Report answering three listening questions** — How much of a listening hour came from new music; which delays came from failed writing, rendering, mastering, transcription or queueing; and what changed in words and audio for a new direction. _open · doc · docs studio-programming (Parallel work)_
- **Musical research and programming engine** — The agent proposed a research engine with five responsibilities. Tim said "yes" to it on a citation. The plan is written in the repo and the work is sequenced, but it is not built. _partial · agent · ex181_
- **Studio status line showing "Retrying" and backups** — Tim said the status line ("Studio · Retrying · 0:14", "Behind playback · 0.85× playback speed") does not look good. The agent restored a gateway permission that had caused the outage; no change to the status line was reported. _unknown · Tim · ex185_
- **Show fresh-versus-archive queue mix and production speed in the studio card** — The On Air studio card separates fresh queued songs from archive backups, shows production speed relative to playback, and shows failures and rejections. _shipped · agent · ex144_
- **Write the next song while the current one records** — The studio drafts the next song during recording, so a song is ready when the current one ends. _shipped · agent · ex144_
- **Retry rejected drafts without the 15-second cooldown** — A rejected draft is retried at once instead of waiting 15 seconds. _shipped · agent · ex144_
- **Ceiling check for every investment** — The agent wrote a standing check: every future investment must name the legitimate creative possibilities it might suppress. _shipped · agent · ex187_

### Studio history, dashboards and private records

- **Receipt per attempt with plan origin, digests, seed, timing, editor diff and failures** — Text is stored locally once, by reference. Private notes and corpus matches are never published. _open · doc · docs principal-songwriter.md (Example contract)_
- **Admin URL parameter reveals studio controls** — Tim proposed a URL parameter that shows the full studio controls without a password. These controls would stay out of the public release. _open · Tim · ex363_
- **Browse library songs by genre** — Tim wants to see which library songs share a genre, since the library metadata is not usable yet. Not reported as built. _open · Tim · ex174_
- **Track past requests and their lyrics** — Tim asked to see past requests, what they were tied to, and whether lyrics from past requests can be looked up. The studio history covers attempts; searching lyrics from past requests is not reported. _partial · Tim · ex174, ex179_
- **Private studio (incognito) mode with browser-based persistence** — Tim asked for a private mode persisted in local storage per browser, not per user. The agent says a private song was made in a temporary browser session; owner streaming and library checks were still pending. _partial · Tim · ex363_
- **Private song release verification** — Check that the recording streams to the owner, stays out of the public library, and leaves the shared request alone. The release is live and a private song was submitted during a shared station session; no result is recorded. _partial · agent · ex363_
- **Whether song details are song-specific** — Tim asked whether the tempo and lyric details in song details are specific to each song or are the station's tuning applied to every song. The ex179 reply reports song details with recording prompts and musical direction, but not this question. _unknown · Tim · ex174, ex179_
- **Show how a library song influenced a new song** — Tim saw "grown from" a library song and asked how that song influenced the result. No later report covers this. _unknown · Tim · ex174_
- **Private studio history log of attempts, revisions and rejections (600 events)** — Tim asked whether rejected songs and the studio's tuning at creation time are recorded. The log keeps up to 600 events in studio-log.json and joins brief, draft and recording by attempt, so failed drafts can expire. Revision reasons and discarded attempts stay private. _shipped · doc · ex174, ex179, docs README (Studio history), docs studio-programming_
- **Versioned studio, each song records its version** — Each new song records the studio version that made it, so versions can be filtered and compared; older songs are marked legacy. _shipped · Tim · ex198, ex201_
- **Inside the Studio dashboard** — A dashboard that shows the pipeline and lets Tim follow a song from request to playback, on a transit-line layout. _shipped · Tim · ex205, ex206_
- **Show parallel work in the dashboard** — The dashboard shows concurrent writing, recording and broadcasting, and cover art now has its own branch. _shipped · Tim · ex207_
- **Training and draft progress dashboard with plain-English tooltips** — Shows training loss and other key facts, each with a tooltip that explains it, and links to drafts and recordings. _shipped · doc · ex303, docs range-trial.md (Private dashboard)_
- **Each published track keeps a private record in its own directory** — Best-effort record kept through archival, with request fingerprint and digests. _shipped · doc · docs studio-programming (Check the ceiling before changing the studio)_

### Visual world review and rehearsal

- **Mute test: can a viewer predict the shelter choice?** — Pause before the fork and ask a fresh viewer which animal takes shelter and why; swap the path choices as a control. _open · doc · docs return.md (The first bet)_
- **Paired judgment before promoting a new default** — Pair A asks whether the composed scene is more surprising than the sea. Pair B asks whether hush reads as the Orchard's equal. Pair C removes the relationships. Reviewers choose blind on surreal, exciting and copy. _open · doc · docs composition.md (Mandatory paired visual judgment)_
- **Controlled experiment to isolate the competing scenery** — The next test should separate creature silhouettes, competing scenery and camera movement. It is documented in the repo's passage plan and has not been run. _open · agent · ex98_
- **Foundation priority: creative evaluation** — Improve how the team judges motion, composition and musical cause, because current reviewers have perceptual limits. _open · agent · ex99_
- **Private scoring record for blind ballots** — The review kit hides answers from reviewers, but the team needs a private record to score the ballots afterward. _open · agent · ex128_
- **Second blind review prefers the version without the school effect** — The reviewer mistook the city lights for the creatures. The revised encounter is built and verified locally but kept out of production. _deferred · agent · ex98_
- **Independent listeners to judge the choreography** — The agent had no independent listeners to call on. Preference for the new choreography is not yet proven. _deferred · agent · ex133_
- **Graphical world editor** — The agent said not to build a full graphical world editor at this stage. _deferred · agent · ex81_
- **Load any song at any timestamp and render variations** — Loads any song, scrubs time and renders variations automatically. A passage rehearsal script exists but has not been run. _partial · agent · ex72, ex81, ex93_
- **Visibility measurement for each school** — A dependency-free tool reports how much of a rendered frame changed and where. Nine tests pass; committed locally. _partial · agent · ex101_
- **Three-view rehearsal layout** — Three views: the swimmers alone, the full scene from a fixed camera, and the same scene with a pushed-in camera. Together they separate creature motion, scenery and camera movement. _partial · agent · ex102_
- **Matched rehearsal clips report scope and render cost** — Each comparison records the changed files, base commit, frame rate, quality tier and elapsed time per variant, and keeps the labels blind. Not run end to end. _partial · agent · ex106_
- **Matched comparison that holds the scene and varies only the school** — Replaces a comparison that also shifted city lights and sky with one that keeps the scene on time and changes only the school. _partial · agent · ex118_
- **Blind listening and motion review kit** — A static page plays three clips per case in order, asks what caused what before any ratings, and downloads a ballot. The answer key is not included. No browser run yet. _partial · agent · ex125_
- **Blinded comparison clips across two songs** — Twenty-four blinded clips cover two songs, two encounters and two flight approaches. Independent listeners have not yet judged them. _partial · agent · ex133_
- **Blind read of three finished musical cuts** — A blind reviewer ranked cut B first and A about equal to C, but the differences were weak. Creatures blended into the surrounding architecture, so a second choreography pass started. _superseded · agent · ex96_
- **Competing-light report (lights.json)** — Hides one scene root at a time to rank which light is costing the subject pixels. It found a rippling surface washing over the swimmers at the first response. _shipped · doc · ex115, docs passage.md (Light at the handoff)_
- **Guided camera recorded and held still** — Record the real guided camera path relative to the city, hold the view still, then add surroundings back one layer at a time. The lab records the real camera relative to a named parent, for local rehearsal only. _shipped · doc · ex100, docs passage.md (Isolate a gesture)_
- **Recorded film of a flight** — A recorded flight can be rendered to film with ORCHARD=1 and FILM=1. _shipped · doc · docs world.md (Orchard of Suns)_
- **Replay-based record of an input sequence** — A local mouse or touch session can be recorded and replayed, with picking exercised on each replay. _shipped · doc · docs world-architecture.md (Record an input sequence and replay it)_
- **Onset and expedition local rehearsals** — npm run world:onset checks eight pixels within 80 ms of an onset; npm run world:expedition flies five minutes with turns on all three axes. _shipped · doc · docs migrations.md (A whole song)_

### Songwriter training and dataset

- **Lyric training permissions** — Tim first said not to worry about permissions for the private pilot, then said lyric rights matter. The agent records that permissions for the training lyrics remain unresolved. _open · Tim · ex212, ex229_
- **Invest in creative originality and better training assignments before 10x data** — Recommended because the adapter learned prediction well (48 of 48 held-out songs), but both R&B drafts reached for the same clichés. The source does not show this being acted on. _open · agent · ex226_
- **Dataset construction and selection as a competitive advantage** — The agent said the dataset could become the most valuable asset and should carry over to a better base model later. _open · agent · ex250_
- **Extract several training tasks from each human song** — Examples: the premise as a prompt, a chorus as an opening, and an emotional brief as the prompt. The agent warned that generating many prompts per song risks memorization. _open · agent · ex250_
- **Fix the adapter export layout bug and re-export** — The exporter writes the out_proj LoRA matrix without the value-head reordering used by the base model. 300 of 500 projections failed the corrected comparison, and all passed after an in-memory fix. The agent named this the next priority; the fix status is not recorded, and two scripts showed uncommitted changes. _open · agent · ex361_
- **Include weaker examples with quality tags** — Tim suggested training might do better with all kinds of songs if they were tagged by quality. Deferred: the agent preferred to train on excellent examples first and use weaker ones later for preference learning. No later step adds weaker tagged examples. _deferred · Tim · ex214_
- **Increase training data 10x** — Tim asked whether 10x more data was needed or whether to invest elsewhere. The agent gave 55% odds (ex227) and then 75% (ex250), and said to wait for evidence. No scale-up is recorded. _deferred · Tim · ex222, ex227, ex250_
- **Prioritize high-quality artists and songs in training selection** — Tim asked that training favour high-quality artists so the studio consistently makes world-class music, not a diverse mix with some low-quality songs. The agent proposed selecting for craftsmanship, demonstrated appeal, independent recognition and data integrity. A local model screened 5,108 candidates for voice, lyrical payoff and musicality; a scrambled control still passed. _partial · Tim · ex214, ex215_
- **Primary objective: an exceptional lyric adapter for Qwen4 on owned hardware** — Tim asked the agent to focus. The agent set one goal, a lyric-writing adapter for Qwen4, with four phases: understand the current training, do prior-art research, build a training corpus, then push the adapter to its ceiling. _partial · agent · ex235, ex236_
- **Train a songwriting LoRA on Qwen4 to make the system truly perfect** — Tim's original wish. The adapter is training, but the source shows no assessment that the system is perfect. _partial · Tim · ex229_
- **Check adapter export math for repetition** — An upstream export bug was found and ruled out as the cause; all 400 exported projections matched their originals. Runtime behaviour and sampling remain open. _partial · agent · ex359_
- **Overnight 35B LoRA pilot** — Tim asked for training overnight. The agent scheduled it for 11:00 PM Central, bounded to 64 steps, with GPU 0 for training and GPU 1 kept on for Strata; fresh production may pause during training. The result is not in the source. _unknown · Tim · ex211, ex212_
- **Audit 2,409 previously ungraded songs** — The agent said this audit started alongside the overnight comparisons. Results are not in the source. _unknown · agent · ex247_
- **Air-audit CLI guard so importing it does not run the CLI** — A scheduled task asked for the guard to check module identity instead of argv, so a stdin import would not run the CLI. It was scheduled only after the 72-row study finished; no completion is reported. _unknown · agent · ex260_
- **Pay for human-work training** — The training idea was tested in Latitude 01, and the recipe was stopped there. _rejected · doc · docs vision.md (How we test it)_
- **Set aside: training a general music foundation model** — Excluded from the immediate objective as beyond the hardware and goal. _rejected · agent · ex235_
- **Set aside: a comprehensive music recommendation engine** — Excluded from the immediate objective. _rejected · agent · ex235_
- **Set aside: training an audio reward model** — Excluded from the immediate objective. _rejected · agent · ex235_
- **Set aside: solving hit prediction** — Excluded from the immediate objective. _rejected · agent · ex235_
- **Set aside: expanding handcrafted creative rules indefinitely** — Excluded from the immediate objective. _rejected · agent · ex235_
- **Set aside: replacing the whole recording pipeline** — Excluded from the immediate objective. _rejected · agent · ex235_
- **Staged training sizes (64, 500-1,000, 5,000, 20,000-50,000 songs)** — The agent first proposed scaling training in stages toward 50,000 examples, with each stage tested for gains. Later runs compared 700 and 1,400 songs instead. _superseded · agent · ex214_
- **Include Tim's liked-music playlist in training** — The original export had stopped at 100 songs. The agent recovered the full 225-entry playlist and added 93 distinct favourites after matching and screening. _shipped · Tim · ex215_
- **Reusable data preparation pipeline and scripts** — Preparation is scripted for reuse; the pipeline and progress reporting were committed in 9ee2c36, and the private training material stays local. _shipped · Tim · ex215_
- **Start overnight training now instead of at 11 PM** — Training started straight away on 1,495 screened songs, and the 11 PM launch was disabled. _shipped · Tim · ex221_
- **Audition samples with and without the LoRA** — Two prompts (late-night R&B and indie pop) were made with and without the adapter, using the same seeds and recording model. Produced a 104-second sampler, full recordings and a zip with lyrics. The adapter stays off the live station. _shipped · Tim · ex224, ex225_
- **Less creative input in audition prompts** — Tim found the first samples "kind of terrible". The rerun used only the two-word prompts and no other creative direction. _shipped · Tim · ex225_
- **Print the exact lyrics of audition drafts in chat** — Lyrics printed unedited, each with a subjective scorecard. _shipped · Tim · ex226_
- **Private lyric-quality dashboard for the training audit** — A private page shows the audit of the 93 liked songs, with the fairy godmother song first. _shipped · agent · ex270_
- **Side-by-side examples of training lyrics and model output** — A comparison file with three training songs and nine model outputs. _shipped · Tim · ex266_

### Training experiments and methods

- **Learn from SongSage's training recipe** — Study its approach: LoRA fine-tuning, then preference training on synthetic pairs. _open · agent · ex236_
- **Promotion gate: 31 of 48 blind wins, with no more serious failures** — A challenger must win at least 31 of 48 fresh assignments and pass recording checks. The development run picks a challenger but promotes nothing. _open · agent · ex236, ex237_
- **Multitask songwriting training (idea, hook, development, full song)** — Train one adapter on related tasks drawn from each human song: a listener request to a song, an emotion to a premise, a premise to a chorus, a weak draft to an improved draft, and two drafts to a preference. _open · agent · ex241_
- **Training prompts that match real listener requests rather than always stating line counts** — All 1,495 original training prompts specified line counts. The agent said this does not reflect how the studio works and proposed matching training inputs and outputs to the production songwriter. _open · agent · ex251_
- **Learning methods menu (diffusion, representation learning, RL, inference-time search, retrieval)** — Listed as complementary options. None was chosen in this chunk. _deferred · agent · ex234_
- **Variable assistance in training prompts (detailed, vague or almost none)** — The agent later recommended not building a curriculum yet: the two endpoints (full briefs and empty prompts) did not separate on validation loss. _deferred · agent · ex241_
- **Continued pretraining on a large lyric corpus** — Listed as worth testing at greater scale. Not started. _deferred · agent · ex241_
- **Direct preference optimization (DPO)** — Described as extremely interesting once reliable preferences exist. _deferred · agent · ex241_
- **Reward modelling and GRPO** — Reward modelling is potentially valuable but needs trustworthy judgments. GRPO was called premature until a trusted reward exists. _deferred · agent · ex241_
- **Distillation from a stronger teacher model** — Listed as promising for creative reasoning and revision. Not started. _deferred · agent · ex241_
- **Increase LoRA rank and train more layers** — Rated experimental, about 45% odds. The adapter trains roughly 14 million parameters with attention targets only. _deferred · agent · ex227_
- **Experiments A-E: 700 vs 1,400 songs, repeated passes, assignment design** — Five training comparisons were proposed. Later results show 1,400 distinct songs beat repeating 700, and more passes hurt prediction. The agent said neither result proves better original songwriting. _partial · agent · ex227_
- **Test a specialist lyric model (Topline Writer 12B) before funding more training** — The agent recommended testing this downloadable specialist first. It was later downloaded, verified and queued, then staggered because it competed for resources with existing workloads. _partial · agent · ex236_
- **Workshop 01: prompted base vs adapter on 24 studio pitch sheets** — Two writers (a well-prompted base model and the adapter) receive the same pitch sheets with identical instructions. The run was still in progress, with no winner declared. _partial · agent · ex236_
- **Blind readers scoring Workshop 01, run locally** — Two independent local readers, in separate contexts, judge the 48 original drafts blind. After the first reader completed 27 of 30 comparisons, no winner had been declared. No private material went to outside providers. _partial · agent · ex248_
- **Use Hugging Face training skills to apply methods correctly** — Tim asked whether the Hugging Face agent skills could teach the agent what it did not know. The agent checked the TRL training skill: it helps with implementation, not with what makes a song good. _partial · agent · ex241_
- **Detailed training makes the model use creative context** — A likelihood test on 48 songs by held-out artists, using rich, sparse and masked briefs. Detailed training gave about twice the sensitivity to relevant context, and most of that came from reacting more to incorrect direction. This does not show better writing; the generation-side test is still undone. _partial · agent · ex275_
- **Check Suno ReMi as a quality benchmark** — The agent could not establish standalone access to this commercial lyric model. _unknown · agent · ex236_
- **Songwriting-experiment skill for repeatable studio experiments** — Written in response to Tim's request to learn practical methods and apply them with full context; the research plan was updated to match. _shipped · agent · ex244-247_

### Writing, lyric checks and hooks

- **Judge the writer on minimal requests (indie pop, something angry, a song for my daughter, Persian folk, something never heard before)** — Proposed as the test set for originality. Requests are kept as minimal as possible so the writer's own choices show. _open · agent · ex227_
- **Measure clichés, premise diversity, hooks, repetition, copying and request fidelity** — Proposed as the metrics for writing quality, to be compared against real human-written songs in the same style. _open · agent · ex227_
- **Teach the studio to invent premises from sparse requests** — Tim asked whether it could write a song from a request as simple as "something bittersweet and danceable". The agent treats creating the situation as the top training target. Later work implemented partial creative exploration. _open · agent · ex230_
- **Shape pitches like training assignments so a LoRA stays in distribution** — So a promoted adapter receives inputs it was trained on. Not implemented in this source. _open · agent · ex232_
- **Learn which proposed ideas become compelling recordings (musical judgment)** — The third-ranked next step after the workshop; the agent judged it a foundation for later work. _open · agent · ex233_
- **Deeper musical execution: melody, rhythm, vocal delivery, arrangement** — Named as essential whatever the lyric writer becomes; not yet started. _open · agent · ex233_
- **Study how exceptional human songwriters develop hooks** — Proposed to find transferable techniques in existing human-written songs. _open · agent · ex240_
- **Build a 40-recording holdout to verify lyrics** — Proposed 40 rights-cleared current recordings, confirmed by edition and duration. Two listeners would annotate the words from audio before seeing candidate lyrics. Not built. _open · agent · ex271_
- **Same-writer ballot on the two base drafts** — Predicted two base drafts at different seeds would give an agreed winner in at least 8 of 24 requests. If agreed winners exceed 3 of 24, readers would be replaced. Not run. _open · agent · ex253_
- **Measure hook survival on live recordings with no model calls** — Run the line matcher over the private recording evidence. Count songs keeping a 3-word line from the chosen hook, any offered hook, and hits against unrelated songs as the chance floor. The go/no-go thresholds are the agent's judgment, not derived. Not run. _open · agent · ex253_
- **Remove the acceptance filter's bias toward long songs** — In 24 pairs of same-artist songs, the filter accepted the longer song 9 times and the shorter once; short songs passed at 29% against 57% for long ones. The agent proposed recognising concise, excellent lyrics before expanding training. Not fixed. _open · agent · ex260, ex261_
- **Generation-side test: do outputs follow forward-written sparse requests** — An independent model matches each output to its request among distractors. The likelihood test does not substitute for it. Not run. _open · agent · ex275_
- **Measure generated lyrics against human songwriting on language, rhythm, structure and repetition** — Compare generated songs with held-out successful human songs on vocabulary, syllable patterns, section lengths, rhyme, specificity, diversity and near-duplicates. A classifier could separate the two and reveal the differences. Not built. _open · agent · ex278_
- **Shuffled-lyric test: can someone tell ours from contemporary Spotify lyrics** — Asks how reliably a person can pick our lyrics out of a shuffled set of real contemporary lyrics. Occasional blind comparisons with real commercial lyrics were also proposed. Not run. _open · agent · ex285, ex286_
- **Scoring a published model's behaviour on listener-steering requests** — Measures learning, authenticity, diversity, originality and whether the writer does what the listener asked; a reviewer's version adds a corrupted-context probe. Partly built as mechanical checks; no listener-facing score yet. _open · agent · ex298, ex314_
- **Train the inverse task: sparse request to creative assignment** — Could be trained from the same pairs, but the agent gave low odds of moving the premise default at this scale. Held as a later option, then named as the first thing to try for teaching invention. _deferred · agent · ex232, ex233_
- **Classifier to separate formatting or topics from writing quality** — Could separate formatting without detecting anything interesting about writing. Deferred. _deferred · doc · docs reach-trial.md (Decision before generating drafts)_
- **Hook-invention experiment: briefs without hooks** — Tests whether the writer can invent a hook. Minimal-instruction and complete briefs were running, and briefs without hooks were queued. The agent also proposed a partial-assistance arm; the source does not show it being scheduled. _partial · agent · ex238, ex239_
- **Test whether the writer picks the best hook or simply the first** — Found 39 of 40 workshop songs repeated a supplied hook, and 35 of 40 used the first. In a 72-draft slot test the writer followed the first slot in 48 drafts. Pairs compared in both orders gave a consistent winner for 17 of 24 requests. _partial · agent · ex240-243_
- **Verify sung words, sung phrasing and printed line breaks as separate targets** — Research said these three targets must be stored in separate fields. A reproducible benchmark on 79 songs found 76 with word differences and 42 with line-break differences. Plain LRC timestamps are display cues, not phrase ends. _partial · agent · ex271_
- **Use public timed-lyric datasets as reference points** — Candidates: Jam-ALT, JamendoLyrics, MUSDB-ALT, Cadenza CLIP1 and DALI, each with timing or licence limits. Only the Jam-ALT / JamendoLyrics pair was used, on 79 songs. Commercial reuse terms are noncommercial in several sets. _partial · agent · ex271_
- **Fresh requests with real context, replacing the spent development requests** — The 24 development requests were spent. A later run used 48 fresh requests with real listener notes. Live-evidence requests remain the stated need. _partial · agent · ex253, ex272_
- **Blind pairwise preference tool for Tim** — A private, offline review page with 20 genuine comparisons and four identical controls. It saves choices locally and exports them. Built, not completed; Tim was not asked to finish it right away. _partial · agent · ex270_
- **Check that short lyrics are not truncated** — All 62 short songs matched their source lyrics. Rejected songs often had recurring hooks and substantial vocal coverage, so brevity was not treated as incompleteness. The automated intent assessment returned no usable answers. _partial · agent · ex262_
- **Check outputs for memorised training text** — The 528 drafts had only one ten-word overlap with training material (one word repeated ten times). The research child asked for a deterministic n-gram overlap check of outputs against training targets, and warned that cleaner artist text raises memorisation risk. _partial · agent · ex263, ex270_
- **Classifier that tells generated lyrics from human lyrics** — A blind classifier test as a diagnostic for unnatural writing habits. Later described as a cheap diagnostic only, not evidence of artistic quality. _partial · agent · ex286, ex287_
- **Second recognizer to check sung lyrics** — Allows up to 30% word differences and found the expected choruses. It was too noisy to reject songs automatically, since one misheard word can erase a chorus from exact-match scoring. _partial · agent · ex319, ex320_
- **Replace copied and garbled lines in blind-review samples** — The blind review flagged one chorus as borrowing from a copyrighted song ("replace before use") and several garbled or cut-off lines. The source does not show whether these were fixed. _unknown · agent · ex233_
- **Separate selection stage that judges pitches before the writer** — A selector call ranked first on one of six requests in blind review, but it was excluded from production because it had not earned its complexity. A later test found a separate choice pass flipped the bias to the last slot. _rejected · agent · ex232, ex233_
- **Revised acceptance filter that penalises repetition** — The revised filter was less consistent and rewarded duplicated lyrics more often; the original scores were kept. _rejected · agent · ex262_
- **Economy and coherence instruction in the scoring rubric** — Increased repeat instability and did not reduce the length effect; neither the padding diagnosis nor the revision is kept. _rejected · doc · docs writer-pilot.md (Screen trial 01 and Topline closeout)_
- **Generate more alternative ideas where creativity is cheap** — The agent first proposed generating more alternatives. The later review found the studio already generated three competing hooks, so more alternatives alone would not fix the problem. _superseded · agent · ex230_
- **Premise seeds and a premise field supplied from outside the model** — Code gives each pitch a different situation seed and records a premise field. The workshop keeps one pitch fully open and two seeded from human motivations and situations, as optional inspiration. _shipped · agent · ex232, ex233_
- **Creative memory of ideas across recent songs** — Remembers the ideas behind the last six comparable songs within a tuning, so it can notice the same story told with different props. It previously remembered only arrangements and structure. _shipped · agent · ex233_
- **Shorter pitches so hooks fit the writer's input limit** — Hooks over the input limit dropped from 58 of 144 to 3 of 140. Shorter hooks partly explain faster pitch generation (median 7.45 s to 4.57 s) and fewer repeated phrases. _shipped · agent · ex232, ex233_
- **Hook quality considered before the explanation** — The writer considers what makes the sung words compelling before reading the explanation attached to each pitch. _shipped · agent · ex233_
- **Keep ideas, the writer's choice and final premise privately to learn from production** — Proposed ideas, the writer's claimed choice and the final premise are retained privately, so the team can investigate where an interesting idea disappears. A premise bank built from the corpus would leave the machine during hosted-writer shifts. _shipped · agent · ex233_
- **Time lyrics view for matched lines** — Opens a view that compares the first and last matched occurrence of a line; playback uses the private replay route. _shipped · doc · docs studio.md (Decide where the song lost its idea)_
- **Studio Write reports offered lines found in the edited sheet** — Reports how many offered lines also appear in the edited sheet after normalization. This is evidence of shared wording only. _shipped · doc · docs studio.md (Local lyric specialist)_
- **One-word hook timing through a unique adjacent pair** — A unique adjacent pair in both texts can support a line break when transcript windows touch. _shipped · doc · docs studio-programming.md (Check the ceiling before changing the studio)_

## TV and casting

28 rows: 4 open, 0 deferred, 5 partial, 1 unknown, 3 rejected, 0 superseded, 15 shipped.

### Cast sender controls and feedback

- **Cast menu and icon on Tim's real phone** — The cast button had no icon and no menu on Tim's phone, and Tim asked whether web apps can offer casting. The check on his real phone is still unticked in PRD Rounds 4 and 6, and Tim's browser is Brave, whose Cast support is incomplete. _open · doc · thread 1 pos 1045; PRD Round 4, Round 6; research-cast.md_
- **Casting to speakers from the phone** — An early probe, not a requirement. The record shows no cast control for this. _open · agent · ex2_
- **Cast and the usual listener features** — Tim wants casting and the usual listener features. A Cast receiver at /cast and an iOS WebKit picker exist, but the cast button still did nothing at the last check. _partial · Tim · thread 1 pos 815, 1619_
- **Cast SDK sender with the default media receiver** — The sender works on Android and desktop and has an iOS AirPlay path. The page loads a media URL onto the receiver, and setting options to an empty object fixed a silent failure. _partial · doc · PRD Round 4; research-cast.md how web casting works_
- **Cast button responds and recovers after reload** — The button did nothing, and after a reload the phone kept playing. The Cast integration and retries were fixed, a version-pinned constant that stopped cast requests silently was removed, and controls reconnect after a reload. Tested with a simulated receiver only. _shipped · doc · ex55, ex56; PRD Round 11 ledger_
- **Cast volume, mute, device name and Stop casting** — The main player shows the device name, a volume slider with percentage, mute, and Stop casting, which returns audio to the phone. _shipped · Tim · ex56_
- **Every cast branch shows visible feedback** — Each branch ends in a session, a picker or an actionable toast with network or AirPlay advice. A debug hook exposes the cast state. _shipped · doc · research-cast.md fixes shipped in this round_
- **iOS AirPlay picker** — On iOS the WebKit picker is used while media is playing. Otherwise a toast explains the AirPlay route. _shipped · doc · research-cast.md browser matrix_

### Cast handoff and audio sync

- **Cast capture kept separate from speaker volume** — The analyser fed local output, so casting could starve its own capture. The agent proposed one playing source with capture separated from volume. EXCHANGE 55 fixed the Cast API and audio handoff, but whether capture is now separate is not stated. _partial · agent · ex52, ex55_
- **Live TV drift on a continuous relay clock** — The agent proposed replacing per-track audio reloads with a continuous relay clock, with explicit relay presence and expiry. No later exchange mentions it. _unknown · agent · ex52_
- **Cast handoff waits for the receiver** — The phone commits the handoff only after the receiver is ready and ignores stale session callbacks. It stops playing once the receiver confirms. The restore-local-playback path on failure is not stated. _shipped · agent · ex52, ex55_
- **Cast drift and doubled audio fixed** — A track change while casting no longer plays audio twice. Drift correction runs at most once every 30 seconds. _shipped · doc · PRD Round 13 ledger_

### Custom receiver on the TV

- **Register /cast as a Cast Custom Receiver** — This is Tim's manual step in the Cast developer console. Until it is done, the sender still uses the default receiver. _open · doc · ROADMAP.md sections 2 and 3; PRD Round 18_
- **Custom web receiver that puts the abyss on the TV** — A 1920 by 1080 receiver at /cast renders the school with title, cover, karaoke line and LIVE chip, from the same station state. Tim still has to register it in the Cast developer console and swap the app ID. _partial · doc · PRD Round 18 ledger; ROADMAP.md section 3; research-cast.md what cast could become_
- **Receiver shows only truthful state** — Only station media from known origins plays, and the receiver never says LIVE for a stream that is not playing. _shipped · doc · PRD Round 18 ledger_
- **Cast load message carries title and artist** — The TV shows the song's name even if /api/state is unreachable. _shipped · doc · PRD Round 18 ledger_
- **Cast sends audio and a simplified world view** — The receiver shows the school, karaoke line and cover, and the sender sends audio. _shipped · doc · design-muse.md 3 Interface; PRD Round 18 ledger_

### Live TV watching

- **Physical receiver check** — A physical receiver is to be checked separately from the stream and sender tests. _open · doc · docs/tv.md operation_
- **Cast the full experience to the TV (video, music, lyrics)** — Tim asked to cast video as well as audio to his big-screen TV. Cast live TV shipped at 1080p with stereo music and synced lyrics, rendered on the server GPU. The physical speaker and TV were not verified; only a simulated receiver was used. _shipped · Tim · ex52, ex55_
- **Live TV entry points** — Choose Cast live TV in Listening options. On the TV page, choose Cast live TV for the live channel or Cast audio for a speaker. For independent flight, open /tv in a WebGL browser and choose Watch live. _shipped · doc · docs/tv.md Jellyfish Jam on TV_
- **TV renderer runs on demand and stops when nobody is watching** — The renderer runs the station page in headless Chrome at 1920 by 1080 and stops 30 seconds after the last request. The agent had described the same automatic shutdown when no viewers are present. _shipped · doc · docs/tv.md operation; ex55_
- **Shared camera and song for all TV watchers** — There is one shared camera and song for everyone watching the stream, and the stream trails the radio by a few seconds. _shipped · doc · docs/tv.md Jellyfish Jam on TV_
- **Phone can disconnect after the TV starts** — A phone can disconnect once the TV has started playing the video stream. _shipped · doc · docs/tv.md Jellyfish Jam on TV_

### Practical edges and research

- **Build the practical edges** — Three more instant lenses, a labelled feed and up-next, a public reference preview, cast, a sleep timer, and verified installed and background behaviour on phones. Cast and sleep are partly shipped; Afterimage and the public preview are open. _partial · doc · design-dot.md build these five first_
- **Cast webapp research saved to divan** — Tim asked for webapp cast research. It was saved as divan bdc8992. _shipped · Tim · thread 1 pos 1619_

### Rejected cast routes

- **DLNA and UPnP casting** — Rejected: no browser API exists, so it would need a native wrapper. _rejected · doc · research-cast.md not worth it_
- **Server-side Spotify-Connect-style casting** — Rejected: the server cannot push audio to a device that never talks to it. _rejected · doc · research-cast.md not worth it_
- **Casting the installed PWA itself** — Rejected: install and cast are separate, and the installed app still needs a sender. _rejected · doc · research-cast.md not worth it_

## Infrastructure and operations

78 rows: 19 open, 9 deferred, 15 partial, 3 unknown, 3 rejected, 1 superseded, 28 shipped.

### Gateway and model access

- **Gateway returns JSON when text is requested** — The response_format=text option returns JSON, and verbose_json returns a 502. The agent logged this as a gateway bug. A later report does not say it was fixed. _open · agent · ex168_
- **Scale songwriting through OpenRouter** — Tim proposed OpenRouter for Qwen4 songwriting because he judged it cheap to scale. The agent has not assessed this yet. _open · Tim · ex363_
- **Run a local adapter through OpenRouter** — Tim noted that a local adapter could also be served through OpenRouter. _open · Tim · ex363_
- **Gateway control of the musical plan and score before recording** — The engine writes a musical plan and an ABC score before recording, but the gateway returns only audio. The agent is adding a way to inspect and edit both before a full take. The song models accept style, lyrics, duration and seed, but not a melody. _partial · Tim · ex325_
- **Model swappable through gateway aliases** — The model can be changed in the gateway as better ones are released. Songwriting and music generation both follow the gateway aliases. _shipped · Tim · ex11_
- **Qwen3-ASR as an opt-in transcription model** — Deployed through the gateway as an opt-in transcription model. The default models are unchanged. _shipped · Tim · ex167, ex168_
- **Dedicated jam-songwriter model through the Azizam gateway** — A separate model name in the existing gateway, approved by Tim. The agent reports it is deployed in the studio, but the recap did not re-check this. _shipped · agent · ex302, ex303, ex308_
- **Service failures counted apart from creative rejections** — Failures of the service and creative rejections are counted separately, with actionable error text. _shipped · agent · ex185_

### Songwriter adapters and lyric output

- **Per-request LoRA selection and deployment on the llama.cpp server** — Tim asked to send the lyric adapter with each request. The gateway routed the request to another provider and filtered the parameter. Per-request switching was verified locally in llama.cpp, and a dedicated model was recommended instead. Open checks: verify flags and endpoint behavior, test adapter on and off and concurrent requests, and never change default scaling globally on a shared service. _open · Tim · ex301, ex303; songwriting-lora-project-brief.md §6_
- **Head-order fix for adapter exports** — Each saved adapter failed the fused attention checks because of a feature-order mismatch. Write separate candidate exports and verify them before more training. _open · doc · docs/latitude.md, Head-order check_
- **Labelled lyric JSON on the production quantization, at real-time speed** — Before any matched recording, the agent required labelled JSON output on the production quantization, with sustained output at or above real time. The lab adapter is a converted file on a different quantization, and the docs forbid loading it on the production writer. _open · agent · ex253_
- **Named OpenAI-compatible worker with a pinned adapter for serving** — The gateway's request sanitizer dropped the adapter property. Verify plan access and model routing before exposing anything. _open · doc · docs/range-trial.md, Reproduction and serving_
- **English vocal trials only, with the route pinned per attempt** — Keep instrumentals, other languages and hosted shifts on existing paths. Cancel outstanding work on a retune. Never switch a shared adapter for one song. _open · doc · docs/principal-songwriter.md, item 7_
- **One opt-in route flag restores current behavior** — One flag restores the current behavior without rewriting history. _open · doc · docs/principal-songwriter.md, Example contract_
- **Whether the adapter scale is set for the whole model server** — The lab adapter scale is set for the whole server. If live calls share that server, the same switch could change pitching and editing too. The agent did not confirm whether the server supports a per-request adapter scale. _unknown · agent · ex253_
- **Global adapter toggle on the shared live writer** — Rejected: never toggle a shared live server's adapter globally. _rejected · doc · songwriting-lora-project-brief.md §6; writer-pilot.md, December 16_

### Training and compute

- **Offload work to the NAS or the MacBook** — Tim asked whether his MacBook could take load. It was unreachable and was judged unnecessary for the first run. The NAS is available if needed. _deferred · Tim · ex211, ex212_
- **Cloud training on Colab G4 for later runs** — Deferred: local training remains the default, and no cloud purchases happen without approval. _deferred · doc · songwriting-lora-project-brief.md §7_
- **Overnight training on both GPUs, taking the studio down if needed** — Tim said deep overnight training was fine and that the studio could be taken down to use both GPUs. The station switched to its temporary hosted writer before training started. The result is not yet known. _partial · Tim · ex334, ex335_
- **Hosted writer through OpenRouter during training windows** — The agent proposed hosting the writer so one 3090 could train while music generation ran on the other. Tim approved and supplied a key. The hosted writer started at 10:45 PM, and other Strata clients lost service during training. The docs now describe a time-limited, capped key for drafts during a training window. Listener notes, references and drafts go to OpenRouter in that window, while media, transcription and the training corpus stay local. The live station runs this temporary hosted writer under a $1 cap while experimental weights stay off air. _shipped · agent · ex218-220, ex315; docs/studio.md, Hosted writing during training_
- **Cheapest writer model for about pennies a day** — Tim asked for a free or near-free OpenRouter model. The agent compared daily costs and chose Qwen4 35B on a dedicated key with a $1 cap. _shipped · Tim · ex219, ex220_

### Live station operations

- **Zero listeners stop gateway work after a grace interval** — A short grace period absorbs device reconnects. Pending retunes wait for a live audience, and archive-only playback does not wake the generator. The presence gate is shipped, but the grace interval is not confirmed. _partial · doc · design-dot.md, A shared station that survives real networks_
- **Idle economy with the "waking the school" state** — With no listeners the school sleeps and generation pauses. The screen says "nobody listening - generation paused to save spend". Pausing is shipped, but the wording is not confirmed. _partial · doc · design-muse.md, 3. Interface_
- **Persist audio, lyrics, timing and cover before advertising** — A track is advertised only after its assets are saved. A failed cover uses a labelled temporary sleeve. _partial · doc · design-dot.md, A shared station that survives real networks_
- **Queue kept full, station never waits** — The engine keeps the queue at QUEUE_TARGET and advances when each song's real duration ends. It catches up after downtime. _shipped · doc · PRD.md, Live radio / stream truth_
- **QUEUE_TARGET raised to 3** — Round 2 records this as queued for the next deploy. The unticked env checkbox in section 1 is not updated. _shipped · doc · PRD.md, Round 2 ledger_
- **Presence gate: idle station stops generating** — When nobody has polled for 90 seconds, the station stops spending on generation. _shipped · doc · PRD.md, Round 3 ledger_
- **Five things to build first: persistence and economy** — Archive with likes and replay, feed, idle pause, and PWA background playback with Media Session. _shipped · doc · design-muse.md, FIVE TO BUILD FIRST IN A NEW WORLD_
- **Production ratio in /api/state** — The ratio divides completed seconds of new music by seconds of studio demand since startup. _shipped · doc · README.md, How a song is made_

### Private stations

- **Pairing link through scripts/pair-studio.sh** — The link lasts 15 minutes and pairs a browser for 30 days. Lock revokes access and does not erase songs. _shipped · doc · docs/private-stations.md, Access and storage_
- **Private station item limit set by JAM_PRIVATE_LIMIT** — The saved item limit is six, including singles, and can be set from 1 to 24. _shipped · doc · docs/private-stations.md, Production_
- **Presence expires after 45 seconds for private browsers** — A browser that stops sending presence expires after 45 seconds. Queued work rechecks presence before it starts. _shipped · doc · docs/private-stations.md, Production_
- **Shared and private work in one FIFO recorder** — Each side may have one recording outstanding. Covers arrive asynchronously. _shipped · doc · docs/private-stations.md, Production_

### Replay, determinism and checkpoints

- **Restore an entire live world from one checkpoint** — The agent said restoring a full live world from one checkpoint remains open. Only camera state is restorable. _open · agent · ex75, ex91_
- **Unified replay across camera, selection, physics and musical events** — The agent named this as the next foundation gap, so ambitious changes do not silently break existing behavior. _open · agent · ex80, ex81_
- **Replay recording of room reactions, releases and airing changes** — Stores elapsed time, order, reaction kind, group bit and synthetic identities. Replays locally without posting to the station. _open · doc · docs/foundation-release.md, Dispatch order (wave 1, Replay)_
- **Single clock authority for world time** — The agent's critique said three clocks coexist and that world state depends on frame history. It proposed one named clock. The release does not state whether this was done. _unknown · agent · ex73_
- **Save and replay a moment mid-turn or mid-gesture** — A simulation checkpoint can be rebuilt in a fresh browser and continued with a different ending. The lab reports exactly when the outcomes diverge. Committed locally. _partial · agent · ex113_
- **Landmark identity stable across revisits** — Tests confirm each site keeps its cell fields, transform and variation when visited in any order. Pinned values come from the unmodified code. Five tests pass. _partial · agent · ex109_
- **Reproduce any moment from a seed and record inputs** — Gesture recording and replay at 15, 30 and 60 fps shipped. A replay caught a deliberately misplaced tap. _shipped · agent · ex72, ex84, ex85, ex86, ex92_
- **Reproducible simulation across frame rates** — The same maneuver at 15 fps and 60 fps used to end about 15 units apart. It now matches at all common timestamps. _shipped · agent · ex73, ex74_
- **Debug hook for camera and style state** — The window exposes dist, yaw, pitch, pan and style for control tests. _shipped · doc · PRD.md, Round 7 ledger_

### Engine, renderer and world architecture

- **Foundation priority: simulation separate from rendering** — Creature behavior, physical interactions and environment dynamics should be separable from rendering enough to rehearse them alone. _open · agent · ex99_
- **Keep Three.js or rebuild the renderer** — The agent argued that the determinism problem sits above the renderer, so upgrading in place is lower risk. Later the agent recommended staying on Three.js, with any renderer change following measured bottlenecks. The foundation plan says the team is less sure of the eventual rendering backend. _deferred · agent · ex73, ex81, ex134_
- **Rust or WebAssembly for CPU performance** — Tim asked whether Rust and WASM should squeeze more CPU performance out of the project. The agent deferred this, saw no evidence the project needs it, and said any move should follow measured bottlenecks. _deferred · Tim · ex73, ex81, ex99_
- **Migrate the renderer to WebGPU, or compare it as a competing renderer** — The agent said not to migrate solely because WebGPU is newer. The world-architecture doc keeps WebGPU and TSL as a competing renderer, to benchmark against the transparent animal, the flock and the bloom composite before any switch. _deferred · agent · ex72, ex81; docs/world-architecture.md, Stack choices and reversal criteria_
- **PlayCanvas as challenger engine** — Test it only if material conversion dominates. Switching engines needs a capability that pays for the migration. _deferred · doc · docs/world-architecture.md, Stack choices and reversal criteria_
- **Entity-component framework** — Deferred: the agent said not to build a comprehensive entity-component framework yet. _deferred · agent · ex81_
- **One representation of world state that everything influences** — The agent proposed a shared world state, so one phenomenon such as a pressure wave can influence many systems. Shared musical signal and reproducible simulation shipped. A full shared world state is not stated. _partial · agent · ex72, ex81_
- **Selective architectural replacement beside the live experience** — The agent proposed a small purpose-built world engine that runs beside the existing experience and earns its place in production. A checkpoint-based camera and world foundation is in progress. _partial · agent · ex72, ex81, ex92_
- **Enumerate scaling dimensions** — Tim asked for a list of all the ways the world might need to scale, such as effects, creature counts, environments, animation and audiovisualisation. The foundation plan lists investments such as creative authoring and content cost, but not every dimension. _partial · Tim · ex73, ex81_
- **One musical signal read by every system** — Creatures, lighting, weather and environment effects all read the same immutable musical snapshot. _shipped · agent · ex73, ex74_
- **Separate pure field from mutable pilot, and sync by snapshot** — The agent proposed separating the deterministic field from the mutable flight state. Saving and restoring a school's physical state, including a partial rider transfer, shipped. _shipped · agent · ex73, ex75, ex80_
- **Native or streamed worlds** — Rejected: a link anyone can open, one shared audio stream and cheap local rendering are part of the experience, so no per-listener rendering service is assumed. _rejected · doc · docs/world-architecture.md, Stack choices and reversal criteria_

### Foundation and release rollout

- **Push once after acceptance and verify both domains** — After acceptance, verify the deployed revision, assets, health, audio and rollback path on both domains. _open · doc · docs/foundation-release.md, Ten release gates_
- **One cue contract with an explicit off switch for lab and player** — Off must preserve the baseline. No public activation yet. _open · doc · docs/foundation-release.md, Dispatch order (wave 2, Integrator)_
- **Independent switches for evidence, programming, text repairs and analysis** — A rollback preserves the live track, draft identity, local library and journal. _open · doc · docs/studio-programming.md, Conditions for expensive or disruptive changes_
- **Hold the single push until outstanding evidence is accepted** — Held: no public deployment, live listener intervention or external review invitation has been done yet. _deferred · doc · docs/foundation-evidence.md, Local review and rollback_
- **Encounter build toggled by a root attribute, with rollback** — Set the attribute to enable. Remove it, and any optional script, to roll back. The checked-in shell omits both, so the build is off by default. _partial · doc · docs/foundation-evidence.md, Local review and rollback_
- **Economics of changing the code as a foundation requirement** — Tim asked whether cost of change should be part of the foundation. The agent added measures such as context size, tokens and time to a verified result. No token savings are established yet. _partial · Tim · ex76, ex82_
- **Single-push release campaign with waves** — A plan to deliver all ten capabilities in one push, in waves of Claude work. Superseded by the later release and by the decision to release in stages. _superseded · agent · ex123_
- **Architecture keeps important creative decisions and guards against known mistakes** — Tim wants important learnings built into the architecture so builds cannot drift from plans, and asked that the team cannot do the wrong thing. The agent added AGENTS.md instructions, executable composition rules with tests, and an evaluation protocol. The EXCHANGE 162 reply reports 293 tests passing. _shipped · Tim · ex73, ex160, ex162_
- **Architectural foundation released to production** — Nine commits were pushed and deployed with 174 tests passing. The agent later said this showed a successful release, not architectural completion. _shipped · agent · ex121_

### Verification and bug finding

- **Prove retunes, retries and late metadata cannot lose or mislabel a master** — This is a requirement before further timing changes. _open · doc · docs/studio.md, Active decisions item 3_
- **Repeat the mastering probe after any model upgrade** — Check the decoded-audio hash again after an upgrade. _open · doc · docs/renderer-steering.md, Repeat the probe on an upgrade_
- **Silent failure on malformed station responses** — The station state fetch has a bare catch, so a malformed response fails with no message. The agent called this a robustness observation. _open · agent · ex129_
- **Verify the stack with the create-verification skill** — Tim asked for the pstack verification skill to be used. A dot job was dispatched, but its output is not confirmed. _partial · Tim · thread 1, pos 1691_
- **Collect and fix all known issues** — Tim asked for a single list of known issues to be fixed. The ROADMAP ledger covers them, and many risk classes are still open. _partial · Tim · thread 1, pos 1652_
- **Formal model of the timeline protocol** — Tim asked for all bugs to be found and fixed, using a formal model if possible. A TLA+ and everystate route was chosen; an earlier check used the wrong package (tear). A TLA+ model and harness were installed in .agents/skills. The model found that refillTank ranked by file time and could block a playable older track. That is fixed. _shipped · Tim · thread 1, pos 1530; PRD.md Round 14; ROADMAP.md section 1 row 9_
- **Failed optional writing falls back; failed lyric review blocks recording** — An optional pitch failure falls back to the main writer. A failed service call during required lyric review blocks recording without blaming the lyric. _shipped · doc · docs/studio-programming.md, Operational evidence_

### Hosting, data and persistence

- **Persistent score storage** — Deferred until archive misses warrant it. _deferred · doc · docs/world-architecture.md, Decisions that need evidence_
- **Offline assets survive upgrade and rollback** — In Chrome, all 30 offline assets were checked through an upgrade and a rollback. _partial · agent · ex132_
- **Cached new scripts must bump the service worker version** — A review found new scene files cached by URL with no version, so phones could keep old files. No bump is recorded. _unknown · agent · ex47_
- **No credentialed APIs** — Rejected: Tim said credentialed APIs must not be used. This is a constraint for any data source. _rejected · Tim · thread 1, pos 492_
- **Coolify deploy with subdomains** — Deployed to radio.vivid.fish and jellyfishjam.vivid.fish. _shipped · Tim · thread 1, pos 0_
- **Vivid-radio as its own registered project** — Split into its own thread because worker checkouts were bound to the wrong repo. Registered as a project. _shipped · agent · thread 1, pos 1939_
- **Reactions store no listener identity or location** — The persisted file holds only per-track second and kind counts. A test checks that no country or listener text is stored. _shipped · agent · ex69, ex70_
- **Songs and state survive redeploys** — Tracks and state.json are stored on the persistent DATA_DIR volume. _shipped · doc · PRD.md, Live radio / stream truth_

## Other

34 rows: 22 open, 4 deferred, 3 partial, 0 unknown, 1 rejected, 1 superseded, 3 shipped.

### Studio direction and planning

- **Simple, high creativity per unit of complexity** — Tim asked for a simple, focused design with smart trade-offs, not the most powerful engine. The ratio of creativity to complexity should be very high. _open · Tim · thread 1 pos 941_
- **Account for every note Tim has given** — Tim asked that every earlier note be fully accounted for. The ROADMAP ledger is the tracking surface. _open · Tim · thread 2 pos 404_
- **Address all feedback to a world-class standard** — Tim said earlier feedback had not been fully addressed and asked for hard research and no stopping. _open · Tim · thread 2 pos 565_
- **Ship a listener-facing improvement with each major investment** — The agent proposed this rule, with a time split of 60% audible, 25% research and 15% architecture, described as targets rather than quotas. _open · agent · ex188_
- **Design the feature model before building** — Tim asked for the design and ontology of private and public features to be worked out first, then handed to cheaper agents so he can focus on training. _open · Tim · ex363_
- **Translate the steering into builder vocabulary, name pioneers, and set a 10x bigger bar** — Tim asked for the steering to be translated into the terms builders use, with pioneers named. The agent's prior-art research covered Boids, Hodgin and teamLab. _partial · Tim · ex37, ex38_
- **Pause feature work until an artistic benchmark exists** — The agent recommended pausing features and holding deployment. Tim then asked for benchmarks and research, and features shipped again. _superseded · agent · ex14, ex16, ex20, ex24_
- **Consolidated studio vision and architecture doc** — docs/vision.md covers the studio vision and separates limits in programming, creative direction and models. It is a document, not a product change. _shipped · agent · ex336_

### World authoring and encounters

- **Foundation priority: world authoring** — Make it much cheaper to create extraordinary places and encounters, without touching unrelated systems. _open · agent · ex99_
- **Second contributor authors an encounter alone** — Independent creation of new encounters is not yet shown to be routine. One contributor changed the choreography in one file. Fresh contributors should build encounter modules from the contract, as disposable candidates with no access to the other solution, and paired trials run one at a time if needed. _open · doc · ex118, ex122; docs/foundation-release.md dispatch order wave 4_
- **Less handcrafting; let the procedural system make the art** — Tim asked the team to avoid handcrafting so that it does not become the bottleneck on what the experience can be. _open · Tim · ex142_
- **Make the migration a procedural engine, not a recipe** — Tim asked that the migration be built as a flexible part of the engine, so the recipe is not obvious. The agent built it and noted that two families of forms could become recognizable. _partial · Tim · ex136_

### Regions and world concepts

- **Civilisation inside a transparent planetary organism** — A region where a civilisation lives inside a transparent, world-sized organism. _open · agent · ex134_
- **Migrations through gravitational distortions** — Vast migrations pass through gravity-warped space. _open · agent · ex134_
- **Membrane between two physical realities** — A membrane separates two radically different physical realms. _open · agent · ex134_
- **Microscopic ecosystem revealed by approaching a star** — An object that first looks like a star turns out to be a microscopic ecosystem as the player approaches. _open · agent · ex134_
- **Each region has its own rules** — Every region should have its own spatial logic, ecology, lighting, physical behaviour and musical vocabulary. _open · agent · ex134_

### Music comprehension and quality

- **Broaden focus from vocals to musical comprehension** — Tim asked whether to focus on lyrics, artist comprehension or transitions. The agent proposed musical comprehension and creative direction, at 94% confidence in the direction and 65% in the implementation. _open · agent · ex197, ex202_
- **Audit of what else the pipeline is missing** — Tim asked for an audit. The agent scored 14 dimensions out of 10, including melody at 3 and harmony at 3, and named what each lacks. _shipped · Tim · ex197, ex202_

### Evaluation and experiments

- **Blind matched experiment clips** — Eight matched triplets on two songs exist. Blind decisions are still missing, and playback automation gave no votes. _open · doc · docs/foundation-evidence.md gate 5_
- **Offline review kit of 24 clips** — Reviewers describe cause and order before choosing timing and preference. An abstention stays an abstention. _open · doc · docs/foundation-evidence.md local review and rollback_
- **Freeze baseline, briefs and thresholds before world work starts** — Secure a physical constrained phone, a reference device and reviewers who can hear and see continuous clips. Missing hardware or audio review leaves the related claim open. _open · doc · docs/foundation-release.md start with the two ways this could fail_
- **Authoring cost comparison and payback** — Count discovery, input, output, review, repair and time to acceptance for two matched changes. Claim payback only if the saving is positive. _open · doc · docs/foundation-release.md economics and release_

### Public copy and sharing

- **Copy must not say "playing your library"** — Chips and copy must not claim the station plays the library, because every song is generated. The proposed header and tune-in line is "every song generated live · grown from Tim's library". The item is marked fix in progress and is unticked. _open · doc · PRD.md retune/customization; PRD.md copy/product voice_
- **Decide what to share publicly from the studio** — Tim asked whether to share the full studio or a public version with the public. This is undecided. _open · Tim · ex363_

### Rights, sources and data

- **Lyric rights gate before full-corpus training or distribution** — Permissions are unresolved. Owner direction is needed before training on full lyric corpora. _open · doc · songwriting-lora-project-brief.md section 3_
- **Billboard chart index and award lists as recognition signals** — Confirm chart rights and permitted use first. Coverage is limited and editorially biased. _open · doc · songwriting-lora-project-brief.md section 4, priorities 4 and 5_
- **Rights-cleared sources only for upload and publication** — Udio uploads must be rights-cleared and cannot be published if they came from an upload. Suno remixes of others' songs are not commercially eligible. Two rights-cleared folk recordings were later found for reference use. _partial · agent · ex6, ex31_
- **Spotify developer API metadata as a training or curation source** — Rejected: Spotify's developer terms restrict AI and ML uses. LFM-2b is also no longer available from its host. _rejected · doc · songwriting-lora-project-brief.md section 4_
- **LRCLIB joined to Persistfolio on title, artist and duration** — A unique match within three seconds was used for the overnight run. _shipped · doc · songwriting-lora-project-brief.md section 4 priority 1; writer-pilot.md first run_

### Deferred and later work

- **Listener profile from a Spotify username (brother's pipeline)** — Tim asked for a profile built from a Spotify username, then said Spotify is low priority and to do it later. A later polish item is still listed. _deferred · Tim · thread 1 pos 474-529_
- **Defer a broad artist database, a learned ranker, routine second renders and a permanent human review process** — Defer each one until a concrete failure justifies it. _deferred · doc · docs/studio-programming.md in order of commitment_
- **Compact standalone 4 to 8B songwriting model with its own LoRA** — Depends on the Qwen4 adapter meeting the evaluation criteria. _deferred · doc · songwriting-lora-project-brief.md section 6_
- **Packaging for Ollama, ComfyUI and an OpenAI-compatible service** — Start with widely supported formats after the MVP succeeds. _deferred · doc · songwriting-lora-project-brief.md section 9_
