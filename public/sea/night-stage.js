// WHOLE OTHER WORLDS. Far off in the haze stands a dark round opening with light in it. The jellyfish swims to it, it grows until it is the
// whole picture, and then we are in another world, drawn live, with our jellyfish still before us. The song's great moment falls in there.
// When the song has calmed, the same opening shows the sea again, grows, and we are home in another place.
//
//   away      a world is fetched and made ready long before it is wanted (night-stage-guest.js)
//   approach  the opening (night-stage-hole.js) stands over 100 m off on a free line; the lead swims there, in time for the release
//   inside    the sea is not drawn. The world goes straight into the sea's own picture, and the lead alone is drawn over it by the sea's lens
//   home      the world is still the picture, the sea stands in the opening
//
// A world that is a place in the sea (night-place.js) has no opening. It stands on that line itself, she swims in by its gate, and instead of `home` comes
//   stays     its ground and its sky give way to the sea, she swims off, and it stands there behind her until nobody sees it
//
// The lead is led as a game leads it: water.match (calm.js) lends a stretch of sea, and while it is lent no dive, gate, temple, crossing or
// guest begins. So this part stands in for water.match while it is at work and puts back what was there. If a real game asks, it gives way.
//
//   water.night = {state, name, at: seconds of frame.t when the opening appears, null if none is planned, k: 0..1 how much of the picture is the other world}
import {createDim, createHole} from "./night-stage-hole.js"
import {createGuest} from "./night-stage-guest.js"
import {createRiver} from "./night-stage-river.js"
import {IN, OUT, STOP, WIDEN, clear, createPlace} from "./night-place.js"
import {createPair} from "./lens-pair.js"
import {HOLD_PLACES, HOLD_NEAR, HOLD_WIDE, createHold} from "./night-hold.js"
import {choose} from "./night-choose.js"

/** The worlds. Another one is one more line. tint: the light its opening gives far off, linear. heart: where in its picture (-1..1) its main thing stands, which is then in the middle of
 *  the small opening. light: what shines on the lead in there, if the world does not say so itself (`light` below). cut: it does not stand in the sea yet (night-place.js), one would
 *  only be cut to it: it waits until it does, and comes only when asked for by name.
 *  Rose does stand in it and waits too: it is too much work on the way out (Jan 2 2027). */
export const WORLDS = [
  {name: "eclipse", load: () => import("./night-eclipse.js"), tint: [1, .84, .64], heart: [-.16, .15], light: music => ({r: .80, g: .92, b: 1.12, power: .92 * (music.after ?? 0)})},
  {name: "octa", load: () => import("./night-octa.js"), tint: [.95, .56, .74], heart: [0, .34], light: music => ({r: 1.08, g: .70, b: .84, power: .80 * (music.after ?? 0)})}, // a dark body over a desert that opens into a flower
  {name: "ferro", load: () => import("./night-ferro.js"), tint: [.46, .22, .11], heart: [0, -.06], light: music => ({r: 1.12, g: .72, b: .62, power: .75 * (music.after ?? 0)})}, // black water that stands up into a flower of spires
  {name: "frost", load: () => import("./night-frost.js"), tint: [.52, .90, .86], heart: [0, .20], light: music => ({r: .62, g: 1.10, b: .86, power: .75 * (music.after ?? 0)})}, // somebody made of light, under the ice of a lake
  {name: "hourglass", load: () => import("./night-hourglass.js"), tint: [1, .74, .52], heart: [0, .22], light: music => ({r: 1.20, g: .80, b: .46, power: .80 * (music.after ?? 0)})}, // a desert under a thread of gold, and the sky is glass
  {name: "carousel", load: () => import("./night-carousel.js"), tint: [.62, .38, .22], heart: [-.02, .10], light: music => ({r: 1.15, g: .76, b: .52, power: .70 * (music.after ?? 0)})}, // a carousel whose animals gallop up and become stars
  {name: "train", load: () => import("./night-train.js"), tint: [1, .62, .74], heart: [-.12, .08], light: music => ({r: 1.12, g: .78, b: .54, power: .70 * (music.after ?? 0)})}, // a night train that climbs into a sky full of trains
  {name: "procession", cut: true, load: () => import("./night-procession.js"), tint: [.74, .66, 1], heart: [0, .20], light: music => ({r: .86, g: .80, b: 1.15, power: .65 * (music.after ?? 0)})}, // a line of lanterns between the feet of giants, who bow to it
  {name: "mirage", load: () => import("./night-mirage.js"), tint: [1, .80, .74], heart: [0, .05], light: music => ({r: 1.12, g: .84, b: .66, power: .75 * (music.after ?? 0)})}, // a pale desert, and a city that hangs head down over it
  {name: "books", cut: true, load: () => import("./night-books.js"), tint: [1, .70, .46], heart: [0, .10], light: music => ({r: 1.22, g: .78, b: .42, power: .80 * (music.after ?? 0)})}, // a canyon of shelves whose books fly up into a golden sky
  {name: "orrery", load: () => import("./night-orrery.js"), tint: [1, .78, .46], heart: [-.20, .12], light: music => ({r: 1.20, g: .84, b: .48, power: .80 * (music.after ?? 0)})}, // a small observatory, and the sky is a brass machine
  {name: "carpet", cut: true, load: () => import("./night-carpet.js"), tint: [1, .58, .66], heart: [.10, .14], light: music => ({r: 1.15, g: .74, b: .62, power: .75 * (music.after ?? 0)})}, // a carpet that unrolls, and its pattern gets up as a garden
  {name: "kite", load: () => import("./night-kite.js"), tint: [1, .74, .50], heart: [-.30, .06], light: music => ({r: 1.22, g: .70, b: .40, power: .80 * (music.after ?? 0)})}, // a child, a line into a glowing cloud, and the dragon that comes out of it
  {name: "moonswing", cut: true, load: () => import("./night-moonswing.js"), tint: [.80, .84, 1], heart: [-.04, .24], light: music => ({r: .92, g: .96, b: 1.12, power: .70 * (music.after ?? 0)})}, // a swing that hangs from the moon
  {name: "tea", cut: true, load: () => import("./night-tea.js"), tint: [1, .90, .82], heart: [-.08, .20], light: music => ({r: 1.10, g: .84, b: .62, power: .65 * (music.after ?? 0)})}, // the steam of a bowl of tea, and the land of mountains in it
  {name: "dandelion", load: () => import("./night-dandelion.js"), tint: [1, .84, .56], heart: [-.05, .34], light: music => ({r: 1.18, g: .88, b: .50, power: .75 * (music.after ?? 0)})}, // a dandelion as high as a tower that lets its passengers go
  {name: "rollcity", load: () => import("./night-rollcity.js"), tint: [1, .70, .72], heart: [-.10, .32], light: music => ({r: 1.10, g: .76, b: .92, power: .70 * (music.after ?? 0)})}, // a town on the inside of a tube, that swings open
  {name: "leviathan", load: () => import("./night-leviathan.js"), tint: [1, .60, .74], heart: [0, .22], light: music => ({r: 1.16, g: .74, b: .70, power: .75 * (music.after ?? 0)})}, // a village on a floating island, and the island opens its eye
  {name: "shaft", load: () => import("./night-shaft.js"), tint: [.50, .33, .20], heart: [-.06, .34], light: music => ({r: 1.14, g: .86, b: .58, power: .70 * (music.after ?? 0)})}, // a round tower with lit windows, and in it a shaft without end: the stair lets go of the wall and winds up out of its crown
  {name: "dancer", load: () => import("./night-dancer.js"), tint: [1, .70, .62], heart: [-.02, .34], light: music => ({r: 1.16, g: .80, b: .72, power: .75 * (music.after ?? 0)})}, // somebody dances before the sun, and the skirt runs out and becomes the land
  {name: "droste", whirls: true, load: () => import("./night-droste.js"), tint: [1, .82, .52], heart: [0, .32], light: music => ({r: 1.12, g: .86, b: .66, power: .65 * (music.after ?? 0)})}, // a picture in a picture in a picture, and the fall through all of them
  {name: "loom", load: () => import("./night-loom.js"), tint: [1, .72, .50], heart: [-.06, .20], light: music => ({r: .96, g: .88, b: 1.06, power: .65 * (music.after ?? 0)})}, // a warp as wide as the night, and the land that is woven into it
  {name: "balloon", load: () => import("./night-balloon.js"), tint: [.26, .20, .16], heart: [0, .18], light: music => ({r: 1.18, g: .74, b: .62, power: .65 * (music.after ?? 0)})}, // slack silk round one lamp, that fills to a dome with the moon in its crown
  {name: "cello", load: () => import("./night-cello.js"), tint: [1, .62, .42], heart: [0, .22], light: music => ({r: 1.10, g: .80, b: .84, power: .65 * (music.after ?? 0)})}, // the hall inside a cello, whose lid opens on a sky of instruments
  {name: "umbrellas", cut: true, load: () => import("./night-umbrellas.js"), tint: [1, .40, .46], heart: [-.02, .30], light: music => ({r: 1.10, g: .76, b: 1.02, power: .65 * (music.after ?? 0)})}, // a rainy square seen from above: the red umbrella lifts off, and the town below is a flower
  {name: "fern", load: () => import("./night-fern.js"), tint: [.62, 1, .62], heart: [.06, .34], light: music => ({r: .96, g: 1.12, b: .70, power: .70 * (music.after ?? 0)})}, // one rolled fern as high as a tower uncurls into a cathedral of leaves
  {name: "paper", cut: true, load: () => import("./night-paper.js"), tint: [1, .84, .66], heart: [-.10, .28], light: music => ({r: 1.10, g: .92, b: .76, power: .60 * (music.after ?? 0)})}, // a paper map on a table folds itself up into a gorge with towns, a bridge and a moon on a thread
  {name: "bell", load: () => import("./night-bell.js"), tint: [1, .60, .30], heart: [0, .28], light: music => ({r: 1.14, g: .84, b: .66, power: .65 * (music.after ?? 0)})}, // inside a bell as large as a cathedral: at the stroke the figures leave the wall and walk up into the light
  {name: "house", load: () => import("./night-house.js"), tint: [1, .74, .44], heart: [-.10, .36], light: music => ({r: 1.14, g: .84, b: .74, power: .65 * (music.after ?? 0)})}, // a house front in the snow, everybody alone behind a window: it comes apart into floating rooms, and they dance
  {name: "herd", load: () => import("./night-herd.js"), tint: [.55, .72, 1], heart: [.16, .44], light: music => ({r: .92, g: .86, b: 1.18, power: .65 * (music.after ?? 0)})}, // somebody lights stars from a ladder: the constellations step out of the sky as beasts of dark glass, and walk
  {name: "mother", load: () => import("./night-mother.js"), tint: [1, .64, .42], heart: [0, .28], light: music => ({r: 1.02, g: .84, b: 1.14, power: .65 * (music.after ?? 0)})}, // a silent vault: it takes a breath, lifts, and was the bell of a jellyfish as large as a mountain
  {name: "upside", whirls: true, load: () => import("./night-upside.js"), tint: [1, .78, .46], heart: [0, .26], light: music => ({r: 1.16, g: .88, b: .62, power: .65 * (music.after ?? 0)})}, // a ballroom with one huge chandelier: it turns into a tree of light, and the dancers go on head down on the ceiling
  {name: "peacock", load: () => import("./night-peacock.js"), tint: [.36, .86, .78], heart: [-.10, .30], light: music => ({r: .92, g: 1.04, b: .86, power: .65 * (music.after ?? 0)})}, // a dark wood of feathers: it opens into a wheel of eyes
  {name: "pomegranate", load: () => import("./night-pomegranate.js"), tint: [1, .40, .32], heart: [.12, .28], light: music => ({r: 1.16, g: .78, b: .72, power: .65 * (music.after ?? 0)})}, // a vault of rubies: it cracks with gold and opens like a flower, and somebody floats away on a seed
  {name: "globe", load: () => import("./night-globe.js"), tint: [.84, .66, 1], heart: [.04, .30], light: music => ({r: 1.06, g: .92, b: .96, power: .65 * (music.after ?? 0)})}, // a snowy street at night, somebody sweeps: we go back through its sky, and it hangs in a glass ball among hundreds of little worlds
  {name: "moths", load: () => import("./night-moths.js"), tint: [1, .66, .36], heart: [.06, .44], light: music => ({r: 1.16, g: .84, b: .80, power: .65 * (music.after ?? 0)})}, // the old grey tower: its bark is thousands of sleeping moths, and under them stands a lantern as high as the sky
  {name: "musicbox", load: () => import("./night-musicbox.js"), tint: [1, .76, .46], heart: [-.08, .22], light: music => ({r: 1.14, g: .82, b: .78, power: .65 * (music.after ?? 0)})}, // old brass in the dark, somebody walks on a great drum: the lid of the music box opens, and a dancer as tall as a tower rises among her mirror images
  {name: "mobile", load: () => import("./night-mobile.js"), tint: [.86, .94, 1], heart: [.10, .26], light: music => ({r: 1.12, g: .84, b: .88, power: .65 * (music.after ?? 0)})}, // a garden in the morning mist, somebody hangs out washing: the mist sinks, and it is one of many islands on a mobile as large as the evening sky
  {name: "silk", load: () => import("./night-silk.js"), tint: [.74, .38, .22], heart: [.02, .30], light: music => ({r: 1.10, g: .92, b: .92, power: .65 * (music.after ?? 0)})}, // a closed flower as tall as a cathedral with one seam of light: inside is a hall of silk in coloured twilight, and it opens and stays open
  {name: "masks", load: () => import("./night-masks.js"), tint: [.74, .80, 1], heart: [0, .32], light: music => ({r: 1.16, g: .80, b: .74, power: .65 * (music.after ?? 0)})}, // a wall of sleeping porcelain faces by moonlight, somebody walks by with a lamp: they all turn round, and together they are one sleeping woman
  {name: "sand", cut: true, load: () => import("./night-sand.js"), tint: [1, .70, .42], heart: [.08, .44], light: music => ({r: 1.14, g: .82, b: .84, power: .65 * (music.after ?? 0)})}, // a raked garden at night, somebody draws the lines by a lamp: the garden lies in the palm of an open hand as large as a valley, and it closes gently
  {name: "mountain", load: () => import("./night-mountain.js"), tint: [1, .68, .42], heart: [.04, .20], light: music => ({r: 1.16, g: .84, b: .70, power: .65 * (music.after ?? 0)})}, // somebody lets one paper lantern go; thousands rise, and in their light the dark mountain is a seated figure that holds them in its hands
  {name: "wings", cut: true, load: () => import("./night-wings.js"), tint: [.82, .88, 1], heart: [-.35, .12], light: music => ({r: 1.10, g: .86, b: .92, power: .65 * (music.after ?? 0)})}, // somebody in a red coat walks over pale snow hills; they lift and were the folded wings of one white bird, high over the clouds
  {name: "giantshadow", load: () => import("./night-giantshadow.js"), tint: [1, .60, .26], heart: [.18, .30], light: music => ({r: 1.14, g: .84, b: .74, power: .65 * (music.after ?? 0)})}, // somebody carries a small lamp past a jug and a pear; their shadows on the wall join and are somebody huge, who bends over the light
  {name: "ink", load: () => import("./night-ink.js"), tint: [1, .80, .58], heart: [-.15, .28], light: music => ({r: 1.12, g: .86, b: .84, power: .65 * (music.after ?? 0)})}, // somebody paints one long stroke and the ink will not dry; it is a horse as big as the sky, leaping before a red sun
  {name: "blossom", load: () => import("./night-blossom.js"), tint: [1, .72, .76], heart: [-.12, .19], light: music => ({r: 1.10, g: .82, b: .96, power: .65 * (music.after ?? 0)})}, // a lamp beside one bud on a dark bough, and the bough is a twig of a tree as large as the sky
  {name: "rain", load: () => import("./night-rain.js"), tint: [.72, .80, 1], heart: [.03, .15], light: music => ({r: .92, g: .92, b: 1.10, power: .65 * (music.after ?? 0)})}, // somebody small walks through silver threads of rain, and the same threads bend into the vaults of a cathedral as high as the sky
  {name: "organ", load: () => import("./night-organ.js"), tint: [1, .78, .62], heart: [.03, .16], light: music => ({r: 1.12, g: .88, b: .86, power: .65 * (music.after ?? 0)})}, // somebody with a lantern follows a narrow street, and it is the mouth of the greatest pipe of an organ as big as a mountain
  {name: "shell", load: () => import("./night-shell.js"), tint: [1, .80, .82], heart: [-.14, .03], light: music => ({r: 1.02, g: .92, b: 1.04, power: .65 * (music.after ?? 0)})}, // a child with a candle goes up a worn stair beside a pearl wall, and it is one room of a shell as large as the night
  {name: "marionette", load: () => import("./night-marionette.js"), tint: [1, .66, .54], heart: [0, .40], light: music => ({r: 1.14, g: .80, b: .62, power: .72 * (music.after ?? 0)})}, // somebody in red dances on threads; they end in two hands of evening cloud, which let go, and the stage is the moon
  {name: "starlings", load: () => import("./night-starlings.js"), tint: [1, .62, .50], heart: [.20, .20], light: music => ({r: 1.24, g: .74, b: .46, power: .85 * (music.after ?? 0)})}, // somebody under an old tree lets one bird fly from the hand, and the whole flock pours after it and is one swallow as large as the sky
  {name: "meadow", load: () => import("./night-meadow.js"), tint: [1, .66, .56], heart: [.04, .18], light: music => ({r: 1.10, g: .84, b: .90, power: .65 * (music.after ?? 0)})}, // somebody with a lantern walks through poppies and cornflowers at dusk, and the meadow is two sleeping faces that lean against each other
  {name: "rose", cut: true, load: () => import("./night-rose.js"), tint: [.68, .74, 1], heart: [-.04, .26], light: music => ({r: 1.02, g: .84, b: 1.10, power: .70 * (music.after ?? 0)})}, // somebody sweeps petals of light on a stone floor: they are a rose window as large as the sky, and it opens, a flower of glass
  {name: "circus", load: () => import("./night-circus.js"), tint: [1, .66, .50], heart: [0, .26], light: music => ({r: 1.16, g: .78, b: .62, power: .70 * (music.after ?? 0)})}, // the tent opens, and the rope goes on from star to star
  {name: "cards", load: () => import("./night-cards.js"), tint: [1, .80, .68], heart: [0, .24], light: music => ({r: 1.12, g: .84, b: .80, power: .70 * (music.after ?? 0)})}, // a house of cards lifts and lies down as a staircase into the night
  {name: "mill", load: () => import("./night-mill.js"), tint: [1, .84, .60], heart: [0, .24], light: music => ({r: 1.14, g: .88, b: .66, power: .70 * (music.after ?? 0)})}, // a mill grinds stars, and its sails turn the Milky Way
  {name: "cage", load: () => import("./night-cage.js"), tint: [1, .88, .70], heart: [0, .26], light: music => ({r: .92, g: .92, b: 1.10, power: .70 * (music.after ?? 0)})}, // a moon is let out of its cage, and the bars are the branches of a willow
  {name: "watch", load: () => import("./night-watch.js"), tint: [1, .80, .50], heart: [0, .22], light: music => ({r: 1.18, g: .88, b: .56, power: .70 * (music.after ?? 0)})}, // a pocket watch: its wheels glide apart and are round lands in the night sky
  {name: "lantern", load: () => import("./night-lantern.js"), tint: [1, .78, .56], heart: [0, .24], light: music => ({r: 1.14, g: .84, b: .66, power: .70 * (music.after ?? 0)})}, // halls of silk inside one lantern: the walls turn to gauze, and it is one of hundreds
]
export const ON = true // false: no other world at all, and nothing of this part is made
export const EVERY = 2 // one song in so many has one
/** For films and tests. at: seconds of frame.t when the opening appears, whatever the song does; name: which world, also one that is not in the list. */
export const TEST = {at: null, name: null, calm: null /* true, false: whether its shaders are built with regard for a phone that stops for each; by itself only without `at` */}

const LOOK = 12 * Math.PI / 180 // no more than this the lens looks down as it comes to a gate: else one sees bare floor or empty water
const STAND = 45 // seconds a place is left standing at the most
export const FAR = 124, WAY = 30, BEFORE = 10.5, REST = 12, MOST = 25, HOME = 84, BACK = 11, PREPARE = 24 // metres to the opening; seconds of the way there, inside before the release, and after it at least and at most; metres and seconds of the way back; seconds to make a world ready
const SOON = 18, PACE = 3.75, FURTHEST = 196 // a place is seen so many seconds earlier, if it is made by then and nothing stands on the longer way; metres she swims in a second towards it, and where it stands at the most
const LIVE = .7 // of the picture's size, while it is seen through the opening: inside it is whole
const LONG = 90 // seconds before she is there from when on the way there is led to it (night.goal)
const EARLY = 3 // seconds before its time from when on a free line to it is looked for; where free lines are rare the first one is taken, and the way there is so much longer
const ASK = 25, LOSE = 17 // seconds before the moment: from when to when this asks to be the picture of it (water.arc)
const SWALLOW = 2.5 // seconds after she is inside in which what still floats before the lens is taken in, one after the other
const AHEAD = .1 // seconds before she is inside: older than that, the water painted for her entry is not used
const SINK = 2, GO = .8 // seconds after she is inside in which the water sinks into that world's dark, wherever the world leaves the picture free; and in which the animals far off in it are gone
const RISE = 2, ROUND = 30, CLEAR = 1.2 // and after she is home, in which the small things round her come back, from the glass outwards to so many metres; then, in so many seconds, what is further off comes out of the haze
const BELL = 1.15 // metres: half the breadth of her bell
const SMALL = 6.5, RADIUS = 10.5, NEAR = 21 // metres: how large it is far off and close by, and from where it fills the picture
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

/** The release that a world is built round: the greatest for which there is time before it and after it. Times in seconds of frame.t. */
export function chooseCue(cues, ends, t, lead = WAY + BEFORE + PREPARE) {
  let best = null; for (const c of cues ?? []) if (c.t - t > lead && (ends ?? Infinity) - c.t > REST + BACK + 2 && (!best || c.size > best.size + .02)) best = c
  return best
}

export function create(ctx) {
  if (!ON) return {object: new ctx.THREE.Group(), step() {}, draw() {}, dispose() {}}
  const {THREE, renderer, camera, water, post, quality, random, reduced, seed} = ctx, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  const hole = createHole(THREE, water), dim = createDim(THREE, renderer), object = new THREE.Group(), u = hole.u; const site = createPlace(THREE, water), pair = createPair(THREE); object.add(hole.sheet, hole.plug, site.sheet); const river = createRiver({THREE, quality}); object.add(river.object)
  const some = WORLDS.filter(w => !w.cut && !(reduced && w.whirls)) // whoever has asked for less motion is spared the worlds that turn over whole
  const phase = Math.floor(random() * EVERY), turn = Math.floor(random() * 997), way = reduced ? WAY + 6 : WAY
  const night = water.night = {state: "away", name: null, at: null, k: 0, guest: null, covers: false /* a place hides what is further off than itself, or is about to */, veil: 0 /* 1 as she comes home, 0 twelve seconds later: how much of the sea's large forms is still dark water */, bare: false /* for a measurement: the plain sea at this moment */, paid: 0, spared: 0 /* and the pixels of this picture drawn for the opening alone, and those of the sea left out behind it */,
    /** An opening is due within half a minute, or overdue: no other part that takes the whole picture is to begin now, for it would still have it then. */
    get soon() { return night.state === "away" && night.at !== null && !guest?.failed && t > night.at - 32 }}
  const at = V(), along = V(0, 0, -1), a = V(), b = V(), c = V(), up = V(0, 1, 0), q = new THREE.Quaternion()
  let songs = -1, cues = null, owed = false, cue = null, guest = null, count = 0, age = 0, hold = 0, show = 0, covered = false, all = 0, t = 0, gain = 1, radius = RADIUS, lent = null, scout = null, peak = 0, loud = 0, bend = null, scene = null, lead = null, busy = false, near = 0, parting = -1, pace = 0, told = null, over = 0, apartBy = 0, waking = false, veil = 0, won = false, slow = false, row = null, darkness = 0, sight = 20, rising = -1, room = -1, tries = 0, rare = false, place = null, blind = 0, ended = 0
  const stood = V() // where the lens of the last picture was. At the beginning of a step the camera stands where the sea's director wants it
  const u_ = water.uniforms, gaze = pair.gaze, berth = V(), say = state => { if (state !== "approach" && state !== "inside" && water.arc?.winner?.name === night.name) water.arc.claim(night.name, 0) /* it closes before its time: the moment is the sea's again */; night.state = state; age = 0; parting = -1; over = 0 }
  const set0 = water.setMedium; const setMedium = water.setMedium = (...w) => { told = typeof w[0] === "number" ? w : null; return set0.apply(water, w) } // what the song asks for, before this part turns it

  // ---- the target that is seen through the opening
  // Each has its own use and keeps its size: a target whose depth has been looked at cannot be given another one (the card's memory for it is fixed).
  const heldPlace = createHold(THREE), heldCorners=Array.from({length:8},()=>V()), heldAfter=Array.from({length:8},()=>V()), heldBounds=[0,0,0,0], heldDraw=[0,0,0,0], heldNames=["place","place past"], fullPlace=[-1,-1,1,1], directCut=[0,0,1,1]; let placeMoves=false, checkingPlaceEye=false, placeEyeOK=true, drawOwn=0, drawOpen=0; const placeDrawOptions={clear:0,eye:()=>see(drawOwn,drawOpen)}
  let hides = true // the picture of the sky can have a depth of its own: rise() leaves out of it what a place hides
  const targets = new Map(), let_go = (...names) => { for (const name of names) { const x = targets.get(name); x?.depthTexture?.dispose(); x?.dispose(); targets.delete(name) } }
  const target = (name, scale, deep = false) => {
    const w = Math.max(16, Math.round(whole.w * scale)), h = Math.max(16, Math.round(whole.h * scale)), old = targets.get(name), flat = name === "sky" || name === "water"; if (old?.width === w && old.height === h) return old
    let_go(name); const from = post.scene, {format, type, internalFormat} = from.texture, made = new THREE.WebGLRenderTarget(w, h, {...(name === "place" || name === "place past") ? {type: THREE.HalfFloatType} /* it is clear where the place is not */ : {format, type, internalFormat}, depthBuffer: !flat || name === "sky" && hides, samples: flat ? 0 : from.samples}); if (flat) made.texture.wrapS = made.texture.wrapT = THREE.MirroredRepeatWrapping /* turned with the lens (sink), it goes on beyond its border */; if (deep) made.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType)
    targets.set(name, made); return made
  }
  const whole = {w: 1, h: 1}; post.fit((w, h) => { whole.w = w; whole.h = h }) // the size of the picture, as it is now
  let newer = "still 1", taken = -9, span = 1

  // ---- the loan
  const lend = () => { const real = water.match, mine = Object.create(real ?? {closed: () => false, sees: () => false, before() {}, give() {}, watch: () => false, ask: () => false, gone: 0, sure: 0}, {on: {value: true}, state: {value: "night"}, ready: {value: null}, near: {value: null}, held: {value: false, writable: true}, aim: {value: null, writable: true}}); water.match = mine; lent = {mine, real} }
  const unlend = () => { if (!lent) return; if (water.match === lent.mine) { if (lent.real) water.match = lent.real; else delete water.match } lent = null }
  const wanted = () => !!lent && (water.match !== lent.mine || !!lent.real?.on) // a game has asked for the sea
  const free = () => !(water.match?.on || water.match?.held || water.free > .02 || water.looks || water.dive?.active || water.dive?.k > 0 || water.plane?.active || water.temple?.on || water.morph?.on || water.door?.stage || water.pearls?.on || water.portal?.lead || water.portal?.cam || water.portal?.drawing?.on || water.song?.flying > 0)
  const gentle = () => TEST.calm ?? TEST.at === null
  const later = () => { if (!guest?.dear || guest.failed || !gentle() || !guest.ready && ++guest.missed > 3) return false; cue = scout = null; night.at = null; return owed = true } // it comes with the next great moment, and until then what is left is done at its ease
  const forget = () => { heldPlace.reset(); stand(null); guest?.dispose(); guest = null; night.guest = night.name = night.at = null; cue = null; scout = null }

  // ---- where it stands: on a line from the lead, near its way, on which nothing solid stands. A few lines are looked along in each step
  function* search(far, P, V0, cone = 1.25) {
    const head = V().copy(V0).setY(0); if (head.lengthSq() < .01) head.set(0, 0, -1); head.normalize(); const side = V(-head.z, 0, head.x); let best = null
    for (let i = 0; i < 150; i++) {
      const r = Math.sqrt(i / 150) * cone, w = i * 2.39996, yaw = r * Math.cos(w), lift = (guest?.place ? .10 /* to a gate one comes on the level */ : .42) * r * Math.sin(w) - .02, d = V().copy(head).multiplyScalar(Math.cos(yaw)).addScaledVector(side, Math.sin(yaw)).multiplyScalar(Math.cos(lift)); d.y = Math.sin(lift)
      let least = 9, shut = 0; for (let s = 6; s < far + 8; s += 5) { const need = 7.5 + 3 * s / far /* she swims round whatever is nearer than that, and would leave the line */, k = water.clear?.(P.x + d.x * s, P.y + d.y * s, P.z + d.z * s) ?? 60; least = Math.min(least, k - 2.5); if (k < need) shut += 1 - Math.max(0, k) / need }
      const score = Math.min(0, least) * 3 - shut * 2 - r * (cone > 1 ? .9 : 3) - .9 * Math.acos(clamp(d.dot(gaze), -1, 1)); // a lane where the lens looks already is the better one
      if (!best || score > best.score) best = {score, d, clear: least > 0 && shut < 3}
      if (i % 6 === 5) yield best
    }
    return best
  }

  // ---- begin, go in, come home
  function open(frame) {
    lend(); say("approach"); won = TEST.at !== null && !water.arc; slow = false; night.at = null; covered = false; show = all = 0; gain = 1; bend = null
    const P = frame.lead.position; along.copy(scout.best.d); const least = scout.far; let far = least; do at.copy(P).addScaledVector(along, far += 2); while (far < least + 26 && at.distanceTo(stood) < least) // far from her and from the lens, which may look at her from ahead
    place = guest.place; if (place) { heldPlace.reset(); placeMoves = false; place.stay = true; site.stand(place, at, along) }
    u.uSeed.value = turn + count; scout = null
  }
  // A song has its own dark, and some are brown. Out of the other world she comes into the blue one; the sea goes over to its own again as its forms come back.
  let ownDark = null; const blue = () => { ownDark ??= {was: water.dark, song: water.opening}; water.dark = 0 }, ownAgain = () => { if (ownDark && water.dark === 0 && ownDark.song === water.opening /* the next song has chosen for itself */) water.dark = ownDark.was; ownDark = null }
  function enter() { sight = Math.max(camera.position.distanceTo(lead.position) + 7, a.subVectors(at, camera.position).dot(b.set(0, 0, -1).applyQuaternion(camera.quaternion))); covered = true; blue(); let_go("trial", "still 1", "still 2", "live"); u.uPicture.value = u.uPast.value = null; if (place) { heldPlace.reset(); let_go("place", "place past"); site.sheet.visible = false; site.enter() } say("inside"); wet = place ? {at: 0, picture: null} : null; water.almanac?.note("night-" + night.name); peak = 0; room = -1; tries = 0 }
  // She comes out before it, and the sea is there again round both. Then she swims off to the side that is free, its light goes with her, and it stands where it stood.
  function depart({lead}) {
    say("stays"); scout = null; covered = false; all = show = 1; blind = ended = 0; veil = 1; rising = 0; waking = true; site.leave(guest.eye, camera); at.copy(site.at); const P = lead.position; u_.uDawn.value = clamp((water.clear?.(P.x, P.y, P.z) ?? 60) * .9, 7, 17)
    camera.getWorldDirection(along); const open = s => { let sum = 0; for (let i = 1; i < 7; i++) sum += Math.min(20, water.clear?.(P.x - along.z * s * i * 8, P.y + i, P.z + along.x * s * i * 8) ?? 20); return sum }, s = open(1) >= open(-1) ? 1 : -1; off.set(-along.z * s, .12, along.x * s).addScaledVector(along, -.35).normalize(); river.begin(row?.tint ?? [1, .9, .8], off)
  }
  const off = V()
  function leave(frame) { if (place && !guest.failed) return depart(frame); say("home"); covered = false; show = all = 0; const P = frame.lead.position; u_.uDawn.value = clamp((water.clear?.(P.x, P.y, P.z) ?? 60) * .9, 7, 17); camera.updateMatrixWorld(); along.set(row?.heart?.[0] ?? 0, row?.heart?.[1] ?? 0, .5).unproject(camera).sub(camera.position).normalize(); /* out of the heart of that world */ at.copy(camera.position).addScaledVector(along, HOME); river.begin(row?.tint ?? [1, .9, .8], along) }
  function home() { const stayed = night.state === "stays"; /* then the sea has long been back, and nothing of it is to come a second time */ covered = false; if (!stayed) { waking = true; rising = 0 } if (!stayed || lent) river.through(); river.object.visible = river.on; say("away"); unlend(); hole.sheet.visible = hole.plug.visible = site.sheet.visible = false; place = null; let_go(...[...targets.keys()].filter(name => name !== "sky" || rising < 0)); u.uPicture.value = u.uPast.value = u.uDepth.value = null; forget() }
  /** Nobody is to see that something went wrong: what stands open closes, or the sea comes back at once. */
  function give(frame) { if (night.state === "approach") say("closing"); else if (night.state === "stays") ended = Math.max(ended, 1e-3); else if (night.state === "inside") leave(frame) }

  // What lies on the way there (way-*.js) is led by this: {position, tint, left: seconds}, from LONG before she is there. Where the opening will stand is known only when it does;
  // until then it is a point as far off where the lens looks, for there the free line is looked for first, and then it glides to the real one.
  const goal = {position: V(), tint: [1, 1, 1], left: 0}, heading = V()
  function toward(dt, due) {
    const there = night.state === "approach"; if (!(there || night.state === "away" && night.at !== null && row && !guest?.failed) || due > LONG || due < -9) { night.goal = null; return }
    camera.getWorldDirection(a); a.y += .15; a.normalize(); if (!night.goal) heading.copy(a); const off = heading.angleTo(a); if (off > .07) heading.lerp(a, (1 - .07 / off) * Math.min(1, dt * 2.5)).normalize() /* it stands still in the water, until the lens would lose it */
    if (there) a.copy(at); else a.copy(camera.position).addScaledVector(heading, FAR); if (night.goal) goal.position.lerp(a, 1 - Math.exp(-dt * (there ? .7 : 4))); else goal.position.copy(a)
    goal.tint = row.tint; goal.left = Math.max(0, due); night.goal = goal
  }

  // The song's one great moment, if somebody says which that is (water.arc); otherwise this chooses among the releases itself.
  const great = () => { const m = water.arc?.moment; return m && Number.isFinite(m.in) ? m : null }
  function plan() {
    if (cues !== water.cues) { const first = cues === null; cues = water.cues; songs = water.almanac?.songs ?? songs + 1; if (songs % EVERY === phase) owed = true; if (night.state === "away") { if (!later()) forget() } else { cue = null; if (!first && night.state === "approach") say("closing") } }
    const now = great(); if (cue && now && now.in > 0) cue.t = t + now.in // it knows best
    if (night.state !== "away") return
    if (TEST.at !== null) { if (count || guest) return; cue = null; for (const c of cues ?? []) if (c.t > TEST.at + 20 && (!cue || c.size > cue.size)) cue = c; night.at = TEST.at }
    else {
      if (guest?.failed) { forget(); owed = false; return }
      if (!guest && !owed) return
      if (guest && cue) { night.at = cue.t - way - BEFORE; return } // a pause or a seek moves the cue itself
      const m = great(); cue = water.arc ? m && m.in > way + BEFORE + 8 && (water.ends ?? Infinity) - t - m.in > REST + BACK + 2 ? {t: t + m.in, size: m.size ?? 1} : null : chooseCue(cues, water.ends, t, way + BEFORE + 8); if (!cue) return; night.at = cue.t - way - BEFORE; if (night.at - t > PREPARE + 30) return // not yet
    }
    if (guest) return // the one that was not ready in time for the last moment
    row = TEST.name ? WORLDS.find(w => w.name === TEST.name) ?? {name: TEST.name, load: () => import(`./night-${TEST.name}.js`), tint: [.6, .6, .7]} : choose(some, water.named, name => water.almanac?.ago("night-" + name) ?? Infinity, name => water.almanac?.chance("night", name) ?? 0)
    if (!row) return; guest = night.guest = createGuest({...ctx}, row, {seed: seed + count * 31 + songs & 0xffff, release: cue ? cue.t - night.at : 36, whole, likeTarget: scale => target("trial", scale), mask: site.mask}); night.name = row.name; /* for the way out: rise() */ if (!dim.ready(target("sky", 1))) { hides = false; let_go("sky"); dim.ready(target("sky", 1)) } dim.ready(target("water", .5)) /* and in: sink() */; u.uTint.value.setRGB(...row.tint); u.uHeart.value.set(...row.heart ?? [0, 0])
  }

  // What shines on her in there: `light` of a world, or of its line in the register. {r, g, b, power, x?, y?, z?}: linear, and where it comes from as the lens sees it, from above and behind if it does not say.
  const shine = {colour: new THREE.Color(), from: V(0, .62, -.78), k: 0, day: 1 /* 0: before the great moment, when she is the lamp there */}, step0 = water.stepMedium, sunWas = V()
  const stepMedium = water.stepMedium = (...w) => { const r = step0.apply(water, w), k = shine.k; if (k > .002) { u_.uSunColor.value.lerp(shine.colour, k); const y = (shine.colour.r + shine.colour.g + shine.colour.b) / 3; for (const [name, part] of [["uMid", .10], ["uShallow", .34]]) u_[name].value.lerp(tint.copy(shine.colour).multiplyScalar(part), k * .8) } return r }
  const tint = new THREE.Color()
  function light(dt, music) {
    // What a line of the register says holds for the time after the great moment. Before it that world is darker, and shines on her as its opening did from far off
    const l = night.state === "inside" || night.state === "home" || night.state === "stays" ? guest?.light ?? dusk(music) : null, want = l ? clamp(l.power) * (night.state === "home" || night.state === "stays" ? clamp(1 - age / 4) : 1) : 0
    shine.day += ((guest?.light ? 1 : clamp(music.after ?? 0)) - shine.day) * Math.min(1, dt * 1.6)
    if (l) { shine.colour.setRGB(l.r, l.g, l.b); if (l.y !== undefined) shine.from.set(l.x ?? 0, l.y, l.z ?? -.5).normalize() } shine.k += (want - shine.k) * Math.min(1, dt * 1.6)
  }

  const DUSK = {colour: .5, power: .5}, dim_ = {}
  function dusk(music) {
    const full = row?.light?.({...music, after: 1}), k = clamp(music.after ?? 0), before = row?.tint; if (!full || !before) return full ?? null
    Object.assign(dim_, full); ["r", "g", "b"].forEach((name, i) => { dim_[name] = mix(before[i] * DUSK.colour, full[name], k) }); dim_.power = mix(DUSK.power, full.power, k); return dim_
  }

  // Where she stands in the picture, how large, and how she shines: for the world she is in, which cannot see her (night-her.js)
  const her = {x: 0, y: 0, size: .1, r: 1, g: .5, b: .3, power: 0, pulse: 0, here: 0, front: 0}
  let before_ = null // what of the world passes before her: it is drawn with the sea, last of all
  function stand(front) { if (front === before_) return; if (before_) object.remove(before_); before_ = front; if (front) { object.add(front); front.traverse(o => { o.renderOrder += 2000; o.frustumCulled = false }) } }
  function seeHer(dt) {
    const g = u_.uHeroGlow.value, most = Math.max(g.r, g.g, g.b, .01), inside = night.state === "inside"; a.copy(lead.position).applyMatrix4(camera.matrixWorldInverse); const z = Math.max(.5, -a.z), tan = Math.tan(camera.fov * Math.PI / 360)
    her.x = clamp(a.x / z / tan / camera.aspect, -1.2, 1.2); her.y = clamp(a.y / z / tan, -1.2, 1.2); her.size = BELL / z / tan; her.r = g.r / most; her.g = g.g / most; her.b = g.b / most; her.power = Math.min(1.3, most / 1.7); her.pulse = clamp(lead.squeeze ?? 0)
    her.here = inside || place ? 1 : night.state === "approach" ? smooth(.35, 1, look.full) : 1 - smooth(.2, .9, look.full)
    her.front = clamp(her.front + (inside && parting < 0 && age > SWALLOW ? dt / 2 : -dt / 1.6)); if (before_) before_.visible = inside && her.front > .002; return her
  }

  // How large the hole stands in the picture: its radius in half heights, its middle (-1..1), and whether it covers all of it.
  const look = {r: 0, x: 0, y: 0, full: 0}
  function measure() {
    camera.updateMatrixWorld(); if (place) { a.copy(at).project(camera); look.x = a.x; look.y = a.y; look.r = 1; look.full = all; return }
     const tan = Math.tan(camera.fov * Math.PI / 360), wide = tan * camera.aspect, D = Math.max(.1, camera.position.distanceTo(at)), need = NEAR * Math.hypot(tan, wide) / .88
    radius = mix(mix(SMALL, RADIUS, smooth(112, 50, D)), Math.max(RADIUS, need), smooth(62, NEAR + 1, D)) * mix(.25, 1, smooth(0, 1, show)) * (1 + Math.max(0, NEAR - D) * .25) * Math.exp(over * .3)
    a.copy(at).applyMatrix4(camera.matrixWorldInverse); const z = Math.max(.1, -a.z); look.x = a.x / z / wide; look.y = a.y / z / tan; look.r = radius / z / tan
    // the corner that is furthest out, in radii of the hole. The sheet faces the lens, so the picture's corners lie in its plane
    const off = Math.max(...[-1, 1].flatMap(i => [-1, 1].map(j => Math.hypot((i - look.x) * camera.aspect, j - look.y)))) / look.r; look.full = a.z < 0 ? 1 / (off * 1.13) : 0
  }

  // The lens on the way: behind the lead, she low in the picture and the opening above her, so both are always seen.
  function lens(dt, {position: P}) {
    const want = night.state === "away" || night.state === "closing" || night.state === "stays" && age > OUT + 5 ? 0 : smooth(.3, reduced ? 9 : 6.5, night.state === "approach" ? age : 99) * (1 - clamp(water.free ?? 0)); hold += clamp(want - hold, -dt / 5, dt / 2); if (hold <= 0) return pair.free()
    const k = hold * hold * (3 - 2 * hold), tall = clamp((1 - camera.aspect) / .54), tan = Math.tan(camera.fov * Math.PI / 360), inside = night.state === "inside", ease = Math.min(1, dt * (reduced ? 1 : 2)); near += ((inside ? 1 : smooth(.45, 1, look.full)) - near) * ease
    const d = mix(8.5, 10.5, tall) + (apartBy += ((inside && parting < 0 ? 5 : 0) - apartBy) * Math.min(1, dt * .3)), sway = reduced ? 0 : .12 * Math.sin(t * .09)
    const hx = mix(-.06, 0, near), hy = mix(mix(.10, .24, tall), 0, near), lx = mix(.26, .14, tall) + sway, ly = mix(-.30, -.40, tall)
    if (inside || night.state === "stays") a.copy(along); else { a.subVectors(at, stood); if (place) a.y += 13 * smooth(25, 110, a.length()); /* far off the whole of it, near by its gate */ const far = a.length(); a.normalize(); if (place) { const least = -Math.sin(mix(1.2, LOOK, smooth(48, 24, far))); if (a.y < least) a.setY(0).setLength(Math.sqrt(1 - least * least)).setY(least) } }
    if (hold < .02) camera.getWorldDirection(gaze)
    pair.turn(dt, a, reduced ? .18 : .42); pair.take(camera, P, d, hx, hy, lx, ly, k)
  }

  // A world has one great moment. A real song breathes and lets go many times before it, and a world that heard all of that would be over when the moment comes.
  // So these four are played to it from the one cue; all else is the song as it is.
  const conducted = {}, conduct = m => { if (!cue) return m; const d = t - cue.t; Object.assign(conducted, m)
    conducted.build = d < 0 ? smooth(-14, -.4, d) : 0; conducted.gather = d < 0 ? smooth(-4, -.4, d) : 0; conducted.release = d >= 0 && d < 1.2 ? 1 - d / 1.2 : 0; conducted.after = smooth(0, .15, d) * (1 - smooth(11, 17, d)); return conducted }

  function step(frame) {
    back()
    const {dt} = frame; pace = dt; t = frame.t; lead = frame.lead; river.step(dt, lead, whole.h, camera); river.object.visible = false; scene = object.parent ?? scene; hook(); plan(); age += dt; if (wet && (wet.at += dt) >= SINK) { wet = null; let_go("water") } night.k = 0; night.covers = false; const m = conduct(frame.music)
    veil = night.state === "home" ? 1 : Math.max(0, veil - dt / 12); night.veil = smooth(0, 1, veil)
    if (ownDark && (night.state === "away" || night.state === "stays") && veil < .6) ownAgain()
    if (rising >= 0 && ((rising += dt) > RISE + CLEAR || night.state !== "away" && night.state !== "stays")) { rising = -1; let_go("sky") }
    if (waking) { u_.uDawn.value = u_.uDawn.value * 1.0062 + .01; if (u_.uDawn.value > 260) { u_.uDawn.value = 1e4; waking = false } } // home, the sea's forms come out of the dark as she swims on
    darkness = clamp(darkness + (night.state === "inside" || night.state === "home" ? dt / 5 : -dt / 16)); if (darkness > 0 && told) { const k = darkness * darkness * (3 - 2 * darkness), sum = told.reduce((x, y) => x + y, 0) || 1; set0.apply(water, [.82, 0, .03, .15].map((x, i) => mix(told[i] / sum, x, k))) }
    const P = lead.position, due = cue ? cue.t - BEFORE - t : TEST.at !== null ? TEST.at + way - t : -1; toward(dt, due)
    if (night.state === "away") {
      hole.sheet.visible = hole.plug.visible = false
      const early = TEST.at === null && guest?.ready && guest.place && !reduced ? SOON : 0, due_ = cue ? cue.t - BEFORE - t : 0, reach = guest?.place ? clamp(STOP + PACE * due_, FAR, FURTHEST) : FAR
      if (night.at !== null && t > night.at - EARLY - early && (t > night.at - EARLY || scout || free())) {
        if (!scout) camera.getWorldDirection(gaze); scout ??= {far: reach, it: search(reach + 14, P.clone(), gaze.clone(), rare ? 2.7 : 1.25 /* nothing free ahead: also beside, above and behind */), best: null}
        const r = scout.it.next(); if (r.value) scout.best = r.value
        const late = t - night.at; const fits = r.done && scout.best.clear && guest?.ready && free(); if (fits && (t >= night.at - early || rare && TEST.at === null)) { count++; owed = rare = false; open(frame) }
        else if (r.done) { rare ||= !scout.best.clear && t > night.at - EARLY; scout = null } // the lead has swum on: look again from where she is
        if (night.state === "away" && late > 9) { rare = false; if (!later()) forget(); if (TEST.at !== null) count++ } // something else has this moment: the next song may have one
      }
      lens(dt, lead); stood.copy(camera.position); river.object.visible = river.on; return
    }
    if (guest.failed && (night.state === "approach" || night.state === "inside")) give(frame)
    if (night.state === "approach" && !won) { // who is the picture of the great moment? Unasked, or with nobody to ask, it is this
      const m = great(); if (!m) won = !water.arc; else if (m.in <= ASK) { won = water.arc.claim(night.name, clamp(.35 + (guest.ready ? .25 : 0) + (seen() ? .25 : 0) + .15 * (1 - clamp((camera.position.distanceTo(at) - 75) / 40)))) === true; if (!won && m.in < LOSE) { unlend(); say("closing"); slow = true } } // another has it: this stays a far sight for a while, and she swims where she likes
    }
    if (wanted() && night.state !== "home") { if (night.state === "stays") unlend(); else give(frame) }
    const over_ = () => { home(); lens(dt, lead); stood.copy(camera.position); river.object.visible = river.on } // also this last picture is seen by our lens, which gives way slowly
    if (guest.failed && night.state === "stays") return over_()
    const shows = night.state === "stays" ? ended > 0 ? -1 / 3 : 1 : night.state === "closing" ? slow ? age < 5 ? 0 : -1 / 6 : -1 / 2.5 : 1 / (night.state === "home" ? guest.failed ? 1.2 : 3.5 : place ? mix(3, 9, smooth(130, 170, camera.position.distanceTo(at))) /* far off it comes out of the haze as slowly as a shore */ : 5); if (shows <= 0 || show > 0 || age > 9 || Math.abs(look.x) < .8 && Math.abs(look.y) < .85 && look.r > 0) show = clamp(show + shows * dt) // nobody misses how it opens
    if ((night.state === "closing" || night.state === "stays") && show <= 0) return over_()
    if (night.state === "stays") {
      if (lent) { if (water.match === lent.mine) water.match.aim = {x: P.x + off.x * 5, y: P.y + off.y * 5, z: P.z + off.z * 5, way: {x: off.x, y: off.y, z: off.z}}; if (age > OUT + 6) { unlend(); river.through() } }
      if (age > OUT + 6 && blind > 1 || cues !== water.cues && age > 20) return over_(); if (age > STAND) ended = 1 // nobody sees it: it is gone
    } else if (night.state === "home") { // in the dark nobody can tell who of the two moves: she swims slowly, and the opening comes
      const e = clamp(age / BACK), D = HOME * (18 / HOME) ** (e * e * (3 - 2 * e) * .6 + e * .4) * Math.exp(-Math.max(0, age - BACK) * .5); at.copy(stood).addScaledVector(along, D); u_.uDawn.value = Math.min(u_.uDawn.value, Math.max(6, (water.clear?.(P.x, P.y, P.z) ?? 60) * .9))
      if (water.match === lent?.mine) water.match.aim = {x: P.x + along.x * 3, y: P.y + along.y * 3, z: P.z + along.z * 3, way: {x: along.x, y: along.y, z: along.z}}
    } else if (night.state === "approach") {
      // There in time: the further behind, the quicker, within what she can swim.
      a.subVectors(at, P); if (place) a.y -= 3.4 * smooth(70, 25, a.length()) /* the lens is over her, and it is to pass the gate in the middle */; if (place) a.y *= 1 + .9 * smooth(22, 50, a.length()) /* and she is level with it well before */; const far = a.length(); a.divideScalar(far); along.lerp(a, dt * 2).normalize()
      const stop = place ? STOP : NEAR, left = Math.max(1, due), togo = Math.max(0, stood.distanceTo(at) - stop); if (!place && togo / left > 7.6) over += dt * clamp(Math.log(1 / Math.max(.02, look.full)) / .3 / left, 0, 1.5) // whatever held her up, it opens wider by itself, and she is there in time, not before
      const v = clamp(togo / left, 2, 7.6), real = lead.velocity.dot(along); gain = clamp(gain + (v - real) * dt * .12, .7, 2.2)
      const ask = (clamp(v * gain, .8, 8) + .8) / .9; if (water.match === lent.mine) water.match.aim = {x: P.x + along.x * ask, y: P.y + along.y * ask, z: P.z + along.z * ask, way: {x: along.x, y: along.y, z: along.z}}
    } else if (night.state === "inside") {
      for (let i = 0; i < 6 && tries < 2400; i++, tries++) { const w = tries * 2.39996, far = 20 + 100 * ((tries * .618034) % 1), h = ((tries * .7548777) % 1 - .5) * 70; b.set(P.x + Math.cos(w) * far, P.y + h, P.z + Math.sin(w) * far); const k = Math.min(34, water.clear?.(b.x, b.y, b.z) ?? 60) - b.distanceTo(P) * .07; if (k > room) { room = k; berth.copy(b) } }
      b.subVectors(berth, P); if (place && (water.clear?.(P.x + along.x * 9, P.y + along.y * 9, P.z + along.z * 9) ?? 60) > 5) b.copy(along).setY(along.y * .3).multiplyScalar(7) /* on into it, as long as the sea has room there */; const far = b.length(), ask = (clamp(far / 4, .5, 8) + .8) / .9; if (water.match === lent?.mine) { b.divideScalar(Math.max(far, .1)); water.match.aim = {x: P.x + b.x * ask, y: P.y + b.y * ask, z: P.z + b.z * ask, way: {x: b.x, y: b.y, z: b.z}} }
      a.copy(lead.velocity); a.y *= .4; if (!place && a.lengthSq() > .2) along.lerp(a.normalize(), dt * .35).normalize() }
    if (place && night.state === "inside" && m.after > .1) { // while it sounds the lens goes round to where the sea is open: there it will stand when the sea is back
      scout ??= {it: search(118, P.clone(), V().copy(along).setY(0), 2.6), best: null, d: null}; const r = scout.it.next(); if (r.value) scout.best = r.value; if (r.done) { scout.d ??= V().copy(scout.best.d).setY(0).normalize(); a.copy(scout.d); along.lerp(a.addScaledVector(b.set(-along.z, 0, along.x), along.dot(a) < -.9 ? .5 : 0), dt * .5).normalize() }
    }
    lens(dt, lead); stood.copy(camera.position); if (night.state === "stays") blind = site.bounds(camera) ? 0 : blind + dt /* by the lens one looks through, not by the sea's own */; measure(); stand(guest.front); guest.step(m, seeHer(dt)); light(dt, m)
    // Its edge shades what is behind it, up to the corners of the picture. That goes before it is the whole picture, and not with it
    if (place) { // its ground and its sky grow as the lens comes near, or when it is time. Outside again they give way
      const D = camera.position.distanceTo(at); if (night.state === "approach") all = Math.min(1, Math.max(all, Math.min(all + dt / 1.5, Math.max(smooth(WIDEN, STOP, D), due < 1 ? 1 : 0)))); else if (night.state === "stays") all = 1 - smooth(.3, OUT - 1, age); night.covers = all > 0 || night.state === "approach" && (D < WIDEN + 12 || due < 3) // its ground and sky hide what is further off, or are about to
      site.step(camera, dt)
    } else if (night.state !== "inside" && look.full > (reduced ? .30 : .85)) all = clamp(all + dt / (reduced ? 3.5 : 1.3))
    const full = all >= 1
    if (night.state === "approach" && full) enter()
    else if (night.state === "home" && full) return home()
    else if (night.state === "inside") {
      loud += ((m.level ?? 0) - loud) * Math.min(1, dt * 1.2); peak = Math.max(peak - dt * .01, loud); const since = cue ? t - cue.t : age - BEFORE, calm = loud < peak * .78 || (m.after ?? 0) < .2 && loud < .45
      if (since > MOST || since > REST && calm || (water.ends ?? Infinity) - t < BACK + 2 || cues !== water.cues || !cue && TEST.at === null) parting = Math.max(parting, 0)
      if (parting >= 0 && (parting += dt) > 2) leave(frame) // she comes nearer again
    }
    const g = place ? all : Math.max(smooth(.22, .95, look.full), all); night.k = night.state === "inside" ? 1 : night.state === "home" ? 1 - g : g
    if (place) { hole.sheet.visible = hole.plug.visible = false; river.object.visible = night.state === "stays" && river.on; return }
    hole.sheet.visible = night.state !== "inside"; hole.sheet.position.copy(at); hole.sheet.quaternion.copy(camera.quaternion); hole.sheet.scale.setScalar(radius * (all > 0 ? 8 : 1)); u.uWide.value = all > 0 ? 8 : 1
    hole.plug.visible = hole.sheet.visible && night.state === "approach" && show >= 1 && !night.bare; a.set(0, 0, -1).applyQuaternion(camera.quaternion); b.subVectors(at, camera.position); const z = Math.max(.1, b.dot(a)), least = camera.position.distanceTo(P) + 7, f = (Math.max(z, least) + .6) / z /* behind the sheet, which never stands nearer than that */; hole.plug.position.copy(camera.position).addScaledVector(b, f); hole.plug.quaternion.copy(camera.quaternion); hole.plug.scale.setScalar(radius * f)
  }

  // ---- the pictures
  const box = (scale, w, h, more = 1.1) => { const lx = look.r * more / camera.aspect, ly = look.r * more, z = u.uZoom.value, free = 1 - u.uHold.value, sx = (u.uMid.value.x - u.uHeart.value.x * z) * free, sy = (u.uMid.value.y - u.uHeart.value.y * z) * free // what of the target the hole can show
    if (all > 0) return null; const x0 = clamp(((look.x - lx - sx) / z + 1) / 2), x1 = clamp(((look.x + lx - sx) / z + 1) / 2), y0 = clamp(((look.y - ly - sy) / z + 1) / 2), y1 = clamp(((look.y + ly - sy) / z + 1) / 2)
    return [Math.floor(x0 * w), Math.floor(y0 * h), Math.max(1, Math.ceil(x1 * w) - Math.floor(x0 * w)), Math.max(1, Math.ceil(y1 * h) - Math.floor(y0 * h))] }
  const seen = () => look.r > 0 && Math.abs(look.x) < 1 + look.r * 1.9 / camera.aspect && Math.abs(look.y) < 1 + look.r * 1.9
  const pays = (target, cut) => { night.paid += cut ? cut[2] * cut[3] : target.width * target.height; return cut }
  function draw() {
    night.paid = night.spared = 0
    const forms = scene?.children[0]?.material?.uniforms?.uFarReady?.value; if (forms && veil > 0 && !night.bare) { farWas = forms; farKept.copy(forms); const most = 2.7 * (1 - smooth(0, 1, veil)) /* they are counted in seconds of light */; for (let i = 0; i < 4; i++) if (i !== 1) /* the white water is bright by itself: without its forms its border is a bare edge */ forms.setComponent(i, Math.min(forms.getComponent(i), most)) } // the sea's own picture of its distance: dark water at first
    if (night.state === "away") { if (guest && t < (night.at ?? t) + 1) guest.prepare(!gentle() ? null : night.at === null ? Infinity : night.at - t); return }
    if (night.bare) { heldPlace.reset(); hole.sheet.visible = hole.plug.visible = site.sheet.visible = false; return }
    if (night.state !== "approach" && night.state !== "closing" && shine.k > .002) { sunWas.copy(u_.uSun.value); sunKept = true; u_.uSun.value.copy(shine.from).applyQuaternion(camera.quaternion).lerp(sunWas, 1 - shine.k).normalize()
      warmth ??= findWarmth(); if (warmth) { warmWas = warmth.value; warmth.value *= 1 - .9 * shine.k * shine.day } } // a cool light from outside, and her own fire low
    if (night.state === "inside") return sleep()
    if (place) return lay()
    u.uClip.value.set(camera.near, camera.far); u.uSize.value.set(whole.w, whole.h); u.uMid.value.set(look.x, look.y); u.uAll.value = smooth(0, 1, all); u.uShow.value = smooth(0, 1, show); u.uHome.value = night.state === "home" ? 1 : 0
    if (night.state === "home") { u.uGain.value = 1; u.uHazy.value = 0; u.uZoom.value = 1; u.uHold.value = 1; const to = target("home", 1, true); u.uPicture.value = u.uPast.value = to.texture; u.uMix.value = 1; u.uDepth.value = to.depthTexture; sleep(); return }
    const part = look.r / Math.min(1, camera.aspect), zoom = reduced ? 1 : clamp(part ** .6, .05, 1), g = smooth(.22, .95, look.full); u.uZoom.value = zoom; u.uBend.value.set(look.r / camera.aspect, look.r).multiplyScalar(.1 / zoom).clampScalar(0, .16) /* a tenth of the hole: a fifth drew things near the rim out to eight times their length, a quarter folds the picture back */; u.uHold.value = reduced ? 1 : smooth(.45, 1, part)
    const D = camera.position.distanceTo(at); u.uLeast.value = camera.position.distanceTo(lead.position) + 7; u.uGain.value = mix(1.25, 1, g); u.uHazy.value = smooth(80, 116, D) * (1 - smooth(.12, .8, look.full)) /* late, it opens wide from far off: the haze is gone before it is the whole picture */; if (all <= 0) { u.uWide.value = 1; hole.sheet.scale.setScalar(radius) }
    if (hole.plug.visible) night.spared = Math.round(Math.min(1, Math.PI / 4 * (look.r * .74) ** 2 / camera.aspect) * whole.w * whole.h)
    if (!seen()) return
    // Far off it is a still, drawn anew a few times a second at half size, one melting into the next. Only large and near is it drawn live, and then the sea behind it is not (the plug).
    const every = part < .4 ? .5 : part < .75 ? .22 : .08
    if (zoom < .86 && !reduced) {
      const fresh = !targets.has("still 1"); if (fresh || t - taken >= every || t < taken) { newer = newer === "still 1" ? "still 2" : "still 1"; const to = target(newer, .5); guest.draw(to, pays(to, box(1, to.width, to.height, 1.25))); if (fresh) for (const name of ["still 1", "still 2"]) if (name !== newer) guest.draw(target(name, .5)); taken = t; span = every }
      u.uPicture.value = target(newer, .5).texture; u.uPast.value = target(newer === "still 1" ? "still 2" : "still 1", .5).texture; u.uMix.value = clamp((t - taken) / span)
    } else { let_go("still 1", "still 2"); const to = target("live", LIVE); guest.draw(to, pays(to, box(1, to.width, to.height))); u.uPicture.value = u.uPast.value = to.texture; u.uMix.value = 1 }
  }
  /** The place among the sea: drawn by the sea's lens into a picture of its own that is clear where it is not, and laid over the sea at its distance. */
  function lay() {
    const b = site.bounds(camera,.02,HOLD_PLACES?heldBounds:null); site.sheet.visible = false; if (!b && all <= 0) { heldPlace.reset(); return }
    const bounds=all>0?fullPlace:b, x0=bounds[0],y0=bounds[1],x1=bounds[2],y1=bounds[3],D=Math.max(1,a.subVectors(at,camera.position).dot(c.set(0,0,-1).applyQuaternion(camera.quaternion))),own=night.state==="stays"?1-smooth(0,OUT,age):0,v=site.u
    const useHold=HOLD_PLACES&&all<=0&&own===0&&camera.isPerspectiveCamera&&Number.isFinite(t)&&camera.position.distanceTo(at)>HOLD_NEAR&&!guest.failed&&!placeMoves /* it stands as far off as the lens needs, and the kept picture's lens is wider: it would come nearer in one picture */
    let to; v.uHeld.value=0;v.uMix.value=1;v.uPastPicture.value=null;drawOwn=own;drawOpen=all
    if(useHold){
      const w=Math.max(16,Math.round(whole.w*LIVE*HOLD_WIDE)),h=Math.max(16,Math.round(whole.h*LIVE*HOLD_WIDE)); site.bounds(camera,.02,heldDraw,HOLD_WIDE); for(let i=0;i<4;i++)heldDraw[i]/=HOLD_WIDE
      const plan=heldPlace.plan(camera,site.corners(heldCorners),at,bounds,t,whole.w,whole.h,w,h,place.still,place,true,heldDraw)
      to=plan.fresh?target(heldNames[plan.slot],LIVE*HOLD_WIDE):targets.get(heldNames[plan.slot])
      if(plan.fresh){
        checkingPlaceEye=true;placeEyeOK=true;let ok=false
        try{ok=guest.draw(to,pays(to,plan.cut),null,placeDrawOptions)}finally{checkingPlaceEye=false}
        if(!ok){heldPlace.reset();return}
        // Some places alter the borrowed eye or its box in see() (notably the way out). Their pictures must remain live.
        site.corners(heldAfter);for(let i=0;i<8;i++)if(heldAfter[i].distanceToSquared(heldCorners[i])>1e-8)placeEyeOK=false
        heldPlace.commit(camera,heldCorners,at,bounds,HOLD_WIDE)
      }
      v.uHeld.value=1;v.uHoldNow.value.copy(plan.warp);v.uRect.value.copy(plan.rect);v.uTexel.value.set(1/w,1/h);v.uMix.value=plan.mix
        if(plan.oldSlot>=0){v.uPastPicture.value=targets.get(heldNames[plan.oldSlot]).texture;v.uHoldPast.value.copy(plan.oldWarp);v.uPastRect.value.copy(plan.oldRect)}
      if(plan.fresh&&!placeEyeOK)heldPlace.live() // shown, but never again
    }else{
      heldPlace.reset();if(targets.has("place past"))let_go("place past");to=target("place",LIVE);const w=to.width,h=to.height,l=Math.floor((x0+1)/2*w),d=Math.floor((y0+1)/2*h)
      directCut[0]=l;directCut[1]=d;directCut[2]=Math.max(1,Math.ceil((x1+1)/2*w)-l);directCut[3]=Math.max(1,Math.ceil((y1+1)/2*h)-d)
      guest.draw(to,pays(to,all>0?null:directCut),null,placeDrawOptions)
    }
    const near = Math.max(D, camera.position.distanceTo(lead.position) + 7), far = night.state === "stays" ? 1 / mix(1 / camera.far, 1 / near, smooth(0, OUT, age)) : near /* inside it stood at the end of sight, and the sea grades light by distance: in one picture its colours would leap */; v.uPicture.value = to.texture; v.uSize.value.set(whole.w, whole.h); v.uBox.value.set(x0, y0, x1, y1); v.uDepth.value = clamp(camera.far / (camera.far - camera.near) * (1 - camera.near / far))
    const lamp = night.state === "stays" ? 0 : smooth(0, 1, show) * (1 - all) * .75 * smooth(40, 90, D) * (place.glow ?? 1) /* far off it shows the way. Near by the gate has its own light, and this would hang before it like mist */; v.uTint.value.setRGB(...row.tint).multiply(tint.setRGB(1, .8, .55)); v.uGlow.value.set(look.x, look.y, 7 / D / Math.tan(camera.fov * Math.PI / 360), lamp)
    const plane = water.uniforms.uPlane.value; v.uSide.value = water.uniforms.uPlaneOn.value > 0 && a.copy(camera.position).dot(plane) + plane.w < 0 ? 1 : 0
    v.uSolid.value = smooth(0, .4, show) /* out of the haze: first it hides what is behind it, then it has its own light */; v.uClear.value = smooth(0, 1, show) * mix(clear(D), 1, Math.max(all, night.state === "stays" ? 1 - smooth(OUT, OUT + 14, age) : 0)); site.sheet.visible = true
  }
  const see = (own, open, t = null) => { const eye = guest.eye, undo = site.look(eye, camera, own, t); if(checkingPlaceEye){heldPlace.widen(eye.projectionMatrix,HOLD_WIDE);eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()} if(own<1)heldPlace.beforeEye(eye); place.see(eye, own, open, site.where(lead.position)); if(own<1){eye.updateMatrixWorld();placeMoves=!heldPlace.sameEye(eye);if(checkingPlaceEye)placeEyeOK=!placeMoves} return () => { undo(); place.see(eye, 1, 1) } }
  const findWarmth = () => { let found = null; scene.children.find(o => o.userData.lead)?.traverse(o => { found ??= o.material?.uniforms?.uWarm ?? null }); return found }
  // While the other world is the picture, it goes first into the sea's own target, and of the sea only the lead is drawn over it.
  const hidden = [], farKept = new THREE.Vector4(); let warmth = null, warmWas = null, farWas = null, sunKept = false, was = null, before = null, after = null, mine = null
  const sleep = () => { const she = scene.children.find(o => o.userData.lead); for (const o of scene.children) if (o !== she && o !== object && o !== scene.children[0] && o.visible) { hidden.push(o); o.visible = false } } // the sea behind: not its animals, not their shadows. Its sky stays (sea.js adds it first)
  const back = () => { if (warmWas !== null) { warmth.value = warmWas; warmWas = null } if (farWas) { farWas.copy(farKept); farWas = null } if (sunKept) { u_.uSun.value.copy(sunWas); sunKept = false } for (const o of hidden) o.visible = true; hidden.length = 0; if (was !== null) { renderer.autoClear = was; was = null } }
  /** What is visible now, from `from` to `end` metres and no further. Every depth is what it is without this, or, with `k` below 1, nearer to the end of sight. */
  function between(from, end, k = 1) {
    const near = camera.near, far = camera.far, p = camera.projectionMatrix.elements, p10 = p[10], p14 = p[14], gl = renderer.getContext(), deep = z => mix(1, far / (far - near) * (1 - near / z), k)
    p[10] = -(end + from) / (end - from); p[14] = -2 * end * from / (end - from); gl.depthRange(deep(from), deep(end))
    try { renderer.render(scene, camera) } finally { gl.depthRange(0, 1); p[10] = p10; p[14] = p14 }
  }
  // Inside, the sea is gone. What floats near the lens at that moment (a butterfly, a flower, motes) would be gone from one picture to the next. So for SWALLOW seconds it is drawn over the world,
  // and the end of sight for it comes nearer, from behind her, where the opening stood, to the glass: each goes into the world as that plane passes it. Hardly anything of the sea lies before the plane.
  const edge = () => sight * (camera.near * 3 / sight) ** clamp(age / SWALLOW) // so far off is what it has not reached yet
  function swallow() {
    const those = [...hidden], she = scene.children.find(o => o.userData.lead), sky = scene.children[0], shown = sky.visible; for (const o of those) o.visible = true; she.visible = sky.visible = false
    busy = true; try { between(camera.near, edge()) } finally { busy = false; she.visible = true; sky.visible = shown; for (const o of those) o.visible = false }
  }
  // A place need not fill the picture when she is in: below a gate or beside a wall there may still be open water, and without the sea that is black from one picture to the next. So the water
  // itself, alone, is painted once more, lies behind the world, turns with the lens, and sinks into the dark. What swims in it beyond the plane of swallow(), also what that has just taken in,
  // goes on swimming and gives way to the same water. Where the world covers the picture nothing of this is seen.
  // The picture in which she enters has enough to do. So the water is painted in the one before, and at half size: it is soft. Not earlier: a part of its light
  // stands still in the picture while the lens turns. Only when that is missing or too old (AHEAD) is it painted where she enters.
  let wet = null // at: seconds since she is in
  let early = null // the water painted beforehand: the picture, when, and with which lens
  function paint() {
    const keep = target("water", .5), sky = scene.children[0], were = scene.children.map(o => o.visible), to = renderer.getRenderTarget(), mode = renderer.autoClear, held = busy
    for (const o of scene.children) o.visible = o === sky; busy = 2 // nobody else is asked about this one
    try { renderer.autoClear = true; renderer.setRenderTarget(keep); renderer.render(scene, camera) } finally { renderer.setRenderTarget(to); renderer.autoClear = mode; busy = held; scene.children.forEach((o, i) => { o.visible = were[i] }) }
    early = {picture: keep, at: t, q: camera.quaternion.clone(), p: camera.projectionMatrix.clone()}
  }
  const fresh = most => early && early.picture === targets.get("water") && t >= early.at && t - early.at < most
  const stands = () => night.state === "inside" ? 1 / mix(1 / sight, 1 / camera.far, smooth(0, SWALLOW, age)) : camera.far // so far off the whole picture is, for whoever grades by distance (hook)
  const rays = [[0, 0], [-.6, .6], [.6, .6], [-.6, -.6], [.6, -.6]], hour = z => { let sum = 0; for (const [x, y] of rays) { const e = camera.projectionMatrix.elements; a.set((x + e[8]) / e[0], (y + e[9]) / e[5], -1).applyQuaternion(camera.quaternion); sum += water.hour(camera.position, a, z) } return sum }
  const camera_ = () => ({q: camera.quaternion, p: camera.projectionMatrix})
  function sink(to, broken = false) { // broken: the world has failed just now. Then the picture sinks as it stands
    const she = scene.children.find(o => o.userData.lead), sky = scene.children[0], shown = sky.visible, ours = object.visible, those = [...hidden], eye = broken ? wet.eye ?? camera_() : {q: guest.eye.quaternion, p: guest.eye.projectionMatrix}, keep = target("water", .5), light = 1 - smooth(0, SINK, wet.at), stay = 1 - smooth(0, GO, wet.at), shade = water.hour ? Math.min(1, hour(camera.far) / hour(stands())) : 1 /* this water is far off, and is graded as if it stood where the world stands: too bright by so much */, mode = renderer.autoClear
    she.visible = object.visible = sky.visible = false; busy = 2
    try {
      if (wet.picture !== keep) { if (!fresh(AHEAD)) paint(); wet.picture = keep; wet.eye = {q: eye.q.clone(), p: eye.p.clone()}; wet.from = {q: eye.q.clone().multiply(camera.quaternion.clone().invert()).multiply(early.q) /* the sea's lens has turned since, and the world is seen through its own */, p: early.p}; early = null }
      renderer.setRenderTarget(to); renderer.autoClear = false; dim.over(keep.texture, 1, stay > 0 ? light : light * shade, wet.from, eye)
      if (stay > 0) { for (const o of those) o.visible = true; between(edge(), camera.far); for (const o of those) o.visible = false; if (stay < 1) dim.over(keep.texture, 1 - stay, light, wet.from, eye); if (shade < 1) dim.over(keep.texture, 1 - shade, 0) /* and they */ }
    } finally { renderer.setRenderTarget(to); renderer.autoClear = mode; busy = false; she.visible = true; object.visible = ours; sky.visible = shown; for (const o of those) o.visible = false }
  }
  // And home again they would all be there at once. So they come as they went, the nearest first: the sky, then they, as far as sight goes by now, and then she and the river of light.
  // What is larger and further off than ROUND would be cut by such a plane. It comes out of the haze in the last second: it is drawn first, and over it the same sky once more, which gives way.
  // The sky is the dearest of all, so it is painted once, into a picture of its own, and that is laid down twice.
  // After every drawing three.js makes one dot of the four samples of each, colour and depth, for the whole picture. Of all those copies only the last is read, and the drawing that goes on after this makes it.
  // So meanwhile the target says it has no samples: then none is made. But the card's own target is chosen by the same number, so it is right for the moment in which it is bound.
  // And a place that is left stands before most of that sky. Where it hides it, the sky is not painted: the place's mask lies before it in depth, and is taken away again before anything else is drawn.
  const lensOfMask = new THREE.Camera()
  function rise() {
    const she = scene.children.find(o => o.userData.lead), sky = scene.children[0], those = scene.children.filter(o => o !== she && o !== object && o !== sky && o.visible), shown = object.visible, near = camera.near * 3, haze = smooth(0, 1, (rising - RISE) / CLEAR)
    const see = (theirs, its) => { for (const o of those) o.visible = theirs; sky.visible = its }, to = renderer.getRenderTarget(), samples = to.samples, into = target => { to.samples = samples; renderer.setRenderTarget(target); to.samples = 0 }
    she.visible = object.visible = false; busy = 2 // nobody else is asked about these
    try {
      see(false, true); const own = haze > 0 && haze < 1 ? target("sky", 1) : null; into(own ?? to); was = renderer.autoClear
      if (hides && shown && site.sheet.visible && site.mask.userData.ready && site.u.uHeld.value < .5) { renderer.clear(); renderer.autoClear = false; renderer.render(site.mask, lensOfMask); renderer.render(scene, camera); if (!own) renderer.clearDepth() } else renderer.render(scene, camera)
      if (own) { into(to); dim.over(own.texture, 1) } renderer.autoClear = false
      if (haze > 0) { see(true, false); between(ROUND, camera.far, haze); if (own) dim.over(own.texture, 1 - haze) }
      see(true, false); between(camera.near, near * (ROUND / near) ** clamp(rising / RISE))
    } finally { to.samples = samples; renderer.setRenderTarget(to); busy = false; she.visible = true; object.visible = shown; for (const o of [sky, ...those]) { hidden.push(o); o.visible = false } }
  }
  function hook() {
    if (!scene || mine) return; before = scene.onBeforeRender; after = scene.onAfterRender
    scene.onBeforeRender = mine = (r, s, eye, to) => {
      if (!busy && !night.bare && eye === camera && to === post.scene && (night.state === "away" || night.state === "stays") && rising >= 0) { before?.call(scene, r, s, eye, to); return rise() }
      if (busy === 2) return
      if (!busy && !night.bare && place && eye === camera && to === post.scene && night.state === "approach" && (1 - all) * 1.5 <= 1.2 * pace /* it cannot open faster (step): she may be in with the next picture */ && !fresh(1.5 * pace)) { before?.call(scene, r, s, eye, to); return paint() }
      if (busy || night.bare || eye !== camera || to !== post.scene || night.state !== "inside" && night.state !== "home") return before?.call(scene, r, s, eye, to)
      const she = scene.children.find(o => o.userData.lead)
      if (night.state === "home" && seen()) { // the sea without her, as it will be, where the hole shows it
        busy = true; const sea = target("home", 1, true); she.visible = hole.sheet.visible = false; river.object.visible = river.on; for (const o of scene.children) if (o !== scene.children[0] && o !== object && o !== she && o.visible) { hidden.push(o); o.visible = false } const cut = pays(sea, box(1, sea.width, sea.height)); sea.scissorTest = !!cut; if (cut) sea.scissor.set(...cut)
        try { renderer.setRenderTarget(sea); renderer.render(scene, camera) } finally { sea.scissorTest = false; busy = river.object.visible = false; she.visible = hole.sheet.visible = true; renderer.setRenderTarget(to) }
      }
      const over = night.state === "home" && show >= 1 && look.r > 0 ? look.r * .74 : 0 // as far as the plug reaches, the hole is whole
      const coming = place && night.state === "inside" && age < IN ? {eye: () => see(smooth(0, IN, age), 1, age), under: wet && (() => sink(to))} : undefined
      if (!guest.draw(to, null, over ? [look.x, look.y, over / camera.aspect, over] : null, coming)) { renderer.setRenderTarget(to); renderer.clear(); if (wet) sink(to, true) }
      // The sea grades its light by distance, and so does this world's picture: it stood as far off as the opening, and goes from there to the end of sight, not in one picture
      const far = stands(), depth = renderer.state.buffers.depth
      renderer.setRenderTarget(to); depth.setClear(Math.min(1, camera.far / (camera.far - camera.near) * (1 - camera.near / far))); renderer.clearDepth(); depth.setClear(1); was = renderer.autoClear; renderer.autoClear = false; if (night.state === "inside" && age < SWALLOW) swallow()
      for (const o of scene.children) if (o !== she && o !== object && o.visible) { hidden.push(o); o.visible = false }
    }
    scene.onAfterRender = (r, s, eye, to) => { if (was !== null && !busy) { renderer.autoClear = was; was = null; if (night.state !== "away") return } if (busy !== 2) after?.call(scene, r, s, eye, to) }
  }
  const smooth0 = post.smooth, smoothed = post.smooth = function (job) { if (night.k > .88 && !night.bare && job.out.texture === this.layer) return; return smooth0.call(this, job) } // the shafts of the sea are gone by then: none are made
  const draw0 = post.draw, grade = ["uApart", "uRank", "uStand", "uPale"]
  const drawn = post.draw = function (n) {
    back(); const k = night.k; if (!(k > 0) || night.bare) return draw0.call(this, n)
    const kept = grade.map(name => this.grade[name].value), layer = this.layer
    try { const [apart, rank, stand, pale] = kept; this.grade.uApart.value = apart * (1 - k); this.grade.uRank.value = rank * (1 - k); this.grade.uStand.value = mix(stand, .45, k); this.grade.uPale.value = pale * (1 - k); this.layer = dim.of(layer, 1 - smooth(0, .88, k)); return draw0.call(this, n) }
    finally { grade.forEach((name, i) => { this.grade[name].value = kept[i] }); this.layer = layer }
  }
  return {
    object, step, draw,
    dispose() { back(); ownAgain(); unlend(); forget(); if (post.draw === drawn) post.draw = draw0; if (post.smooth === smoothed) post.smooth = smooth0; if (water.stepMedium === stepMedium) water.stepMedium = step0; if (waking || night.state === "home") u_.uDawn.value = 1e4; if (scene && scene.onBeforeRender === mine) { scene.onBeforeRender = before; scene.onAfterRender = after } let_go(...targets.keys()); hole.dispose(); site.dispose(); river.dispose(); dim.dispose(); if (water.setMedium === setMedium) water.setMedium = set0; if (water.night === night) delete water.night },
  }
}
