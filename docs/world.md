# The Sea Between Sizes

A bell no bigger than a hand leads us toward a star. What looked like dust around it resolves into the lights of a city. A wing fills the sky. The tiny lights move like a flock when the singer takes a breath.

## Close-up quality is a release criterion

The more familiar a form is, the more closely people inspect it. A spectacular distant silhouette must survive a slow pass at arm’s length from the side and behind. Inspect branch joints, leaf thickness, surface response, contact shadows, wing articulation and changes of detail in motion. A low-poly seam, repeated flat cards, rigid hinge, hovering attachment or glow hiding weak geometry is a reason to revise the form. Choose an unfamiliar material or simplify the silhouette deliberately when the literal object exceeds the rendering budget. Preserve convincing motion, depth and light on mobile by reducing secondary density first.

Review the same slow pass in portrait and landscape, at low and high detail, muted and with a real song. Include a manual detour and a second seed. Keep the existing world available until this evidence is convincing.

## Production direction

The production designer owns **scale ambiguity**. Hold the jellyfish at a readable size and let parallax overturn our first reading of the background. Pair the familiar with an impossible physical law. A city has windows and gravity points toward its own arc. A mechanical instrument contains a sun.

The cinematographer owns **blocking, reveals and negative space**. Leave air above the bell. Stage at least three depth planes. Give structures time to resolve before crossing them. Let the viewer orbit, take the lead or ride along without finding a back wall. Preserve a dark value range behind player text.

The effects artist owns **participating media, emission and secondary motion**. A luminous object should light the haze around it. Edges, interference colors and drifting afterimages share a palette of cold ink, nacre and hot gold. Thin surfaces put a different world on either side. Leave real darkness between bright things.

The simulation designer owns **local behavior**. Separation, alignment and cohesion make a school, as in [Craig Reynolds's Boids](https://www.red3d.com/cwr/boids/). [Robert Hodgin's Murmuration](https://roberthodgin.com/project/murmuration) shows how collective motion can read as one shape. Here, an impulse should change where the school goes, then dissipate.

The audio programmer owns **envelopes, transients and propagation**. A low sustained phrase bends the journey. The vocal range carries color. High frequencies catch the edges of dust. A sudden rise sends energy across distances. An onset is an event in space. In a loud song everything that stands waits wound up for the kick and is let go by it, near things first. In a quiet one it breathes. Never flash the whole screen on every kick.

## Review in motion

Watch the opening without touching anything, follow a smaller creature, turn around, cross a boundary, travel vertically and come back. Check silence, a sparse vocal and dense music. Look for visible resets, flat cutouts, eye fatigue, labels crossing the subject, and everything moving at the same speed. The test of the scene is what the listener discovers on the second look.

## How to read the references

- The artists behind [Tetris Effect](https://www.tetriseffect.game/) use thousands of individually dim points to make a single bright gesture. The track change here gathers seeds into a bell, then lets the points fly through one another.
- The [Interstellar lensing team](https://arxiv.org/abs/1502.03808) made the curvature of light legible through the apparent shape of an accretion disk. Our far sky uses an artistic approximation. Turn away from the flight path to see its folded arcs.
- [James Turrell’s Three Gems](https://commons.wikimedia.org/wiki/File:Three_Gems,_James_Turrell_Skyspace,_interior.jpg) frames the sky so a patch of air looks solid. The hollow of the city plays that role here. The sightline through it should always hold a second landscape.
- [Dylan Cole’s underwater concept art](https://www.avatar.com/dive-into-new-avatar-the-way-of-water-concept-art) is a reference for grouping many scales of detail into a readable image. The swimmer is the scale reference against distant architecture and close particulate matter.
- [Ryoji Ikeda](https://www.ryojiikeda.com/) treats precise patterns of information as material. The three currents here trace actual band envelopes from the previous five seconds of the song.

## The current system

A moving origin gives the camera an unbounded route with a finite rendering budget. Five authored landmarks recur with changes of order, scale, orientation and position. The surrounding mineral fields are generated from spatial coordinates. Hold, then drag to choose a direction. A normal drag looks around. Double tapping resets the camera without teleporting the school.

The sky, refracting layer and animal surface shaders approximate light. Flocking combines local steering on the jellyfish with cheaper shared streamlines for the large swarms. These are deliberate perceptual models. The scene does not simulate general relativity or fluid dynamics.

## Beyond the route

The opening follows a swimmer through the eclipse, under a ribbed vault, into the city and out into daylight. The school parts around approaching visitors. During the passage through the city, both the swimmer and the trailing camera have to clear the opening. The camera gives up that correction when the listener takes control.

Hold and steer to set a course. Release to coast. Drag to look around while the school keeps its heading. Tap open space to hover, then tap again to continue. Double tap to return to the guided ride from the current location. If the player is hidden, the first tap restores it.

Each 44-unit district can contain a ring, spiral, hanging formation or radial city. A coordinate determines its location, shape and color. The last 128 places that grew in response to nearby music can retain that growth during the session. Reloading clears the growth and preserves the underlying layout.

The renderer reuses a five-by-five-by-five neighbourhood. It tests bounds against the camera before submitting towers, sails, minerals and major landmarks. Lower detail reduces the draw distance for distant cities, orchard density, flock size, dust count and render resolution. Run `node --test voyage.test.js` to check return trips, camera direction, memory bounds, growth and triangle counts. Those counts exclude the player, jellyfish and postprocessing. They cannot predict phone frame times.

## Orchard of Suns

Open `/?sea=old&world=orchard` with the normal station. Append `&seed=28` for another grove. The seed controls geography. It never changes what the room hears. The station opens in the new sea. An incomplete Orchard bundle falls back to the original sea.

The guided path takes the gap between the trees. Follow a jelly or steer as in the sea. The broad trunks and thick limbs deflect the pilot. Leaves, fine roots and other animals allow passage. The little gold carriers are ambient wildlife. Only jellyfish are rideable in this region.

The clock, controls, weather grade, score, and player are shared. The Orchard supplies its own flight terrain, light sources, resident animation and sky. Start with the seed and the shape of a site in `public/orchard.js`. The fruit, its light and the silk trail use the same world-space displacement. A carrier can finish a delivery after the fruit leaves. Subsequent flights remain empty until it ripens again. History is bounded and local to the visit. A late joiner does not recover another listener's exact flight.

For a recorded flight run `ORCHARD=1 FILM=1 FPS=30 npm run world:lab -- recording.mp3 auto 15 540x960 directed 2 17`. The film uses the supplied recording's decoded score. Repeat with a different seed, a wheel and turn tape, and tier zero. Use the lifecycle test to check playback with a missing Orchard component. An offline film is not a phone frame-rate measurement.
