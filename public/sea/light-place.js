// Where the great burning body of this place stands. water.sun = {x, y, z, radius, r, g, b, power, kind, born}
//
// It is a real place in the world, tens of metres off, so passing it is seen. Its place is chosen from the picture: where the lead
// leaves room, with nothing solid in the way. The director casts it with water.cast.sun: called, it rises into the picture from
// outside; not called, it sets by the nearest edge and only its light falls in. sun.seen tells which. power 0..1 is how far it burns: kindling, dial and song together.
// Its fire stands against its medium, never with it: heart, flame, crust, and what it throws on others. Pale fires leave orange and red to the lead
export const FIRES = {
  pearl: {core: [3.1, 2.95, 3.0], flame: [2.05, 1.38, 1.58], crust: [.11, .03, .08], cast: [1.32, 1.02, 1.14]},       // white with a rose edge
  champagne: {core: [3.3, 3.0, 2.35], flame: [2.05, 1.62, .98], crust: [.10, .05, .05], cast: [1.34, 1.12, .80]},     // pale gold, far lighter than the lead
  spring: {core: [2.9, 3.2, 1.7], flame: [1.28, 1.62, .66], crust: [.07, .02, .10], cast: [1.02, 1.16, .70]},          // young leaf green
  orchid: {core: [2.95, 2.7, 3.3], flame: [1.42, 1.06, 2.15], crust: [.08, .02, .13], cast: [1.12, .95, 1.42]},       // white with a violet edge
  violet: {core: [2.3, 1.3, 3.2], flame: [.62, .16, 2.3], crust: [.10, .02, .10], cast: [.92, .62, 1.55]},            // deep violet on plum ink
  honey: {core: [3.3, 2.8, 1.7], flame: [2.25, 1.40, .46], crust: [.02, .10, .11], cast: [1.42, 1.04, .56]},          // honey on dark jade
  ice: {core: [2.2, 3.3, 3.1], flame: [.12, 1.55, 1.70], crust: [.10, .02, .16], cast: [.50, 1.14, 1.20]},            // sea-green ice: rare, see below
}
// What may burn in each medium. The song says where the list begins, each next body of the song takes the next fire
const MAY = {
  blue: ["champagne", "pearl", "honey"], plum: ["pearl", "champagne", "spring", "orchid"], ink: ["champagne", "orchid", "pearl", "spring"], moss: ["violet", "orchid", "pearl"],
  white: ["violet"], gold: ["orchid", "spring", "pearl", "violet"], violet: ["champagne", "spring", "pearl", "honey"],
}
const DARK = ["blue", "plum", "ink", "moss"], part = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233 + 4.1) * 43758.5453; return x - Math.floor(x) }
// Ice turns a dark room back into a sea: only in gold, only as the first body, and only one song in five of those whose dark is blue or moss
export const iceSong = (dark, opening) => (dark === 0 || dark === 3) && opening % 5 === 2
export function pick(medium, dark, opening, count) {
  const name = medium === "night" ? DARK[dark] : medium, list = MAY[name]; if (count === 0 && iceSong(dark, opening) && name === "gold") return "ice"
  return list[(Math.floor(part(opening, 3) * 64) + count) % list.length]
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export function createPlace({THREE, water, camera, seed}) {
  const V = () => new THREE.Vector3(), at = V(), ray = V(), side = V(), up = V(), to = V(), best = V(), home = V(), way = V(), fire = Object.fromEntries(["core", "flame", "crust", "cast"].map(k => [k, V()]))
  const sun = water.sun = {x: 0, y: 60, z: -60, radius: 12, r: 1, g: 1, b: 1, power: 0, kind: 0, born: -9}, state = {placed: false, count: 0, unseen: 0, fade: 1, wrapped: null}
  const hash = k => { const x = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
  // One body keeps one fire as long as it burns: a mean of two opposite fires is grey. The medium it really hangs in decides,
  // which wanders and may be split in two by a plane.
  const HOME = [[-.62, -.45, -.64], [.75, .38, .54], [-.70, .10, .70], [.62, -.22, -.75]], MEDIA = ["night", "white", "gold", "violet"] // the quarter of the far that each medium holds, as in water.js
  const flame = V(), paler = V()
  const paint = forced => { const u = water.uniforms, p = u.uPlane.value, s = u.uPlaneOn.value > .5 && sun.x * p.x + sun.y * p.y + sun.z * p.z + p.w < 0 ? 1 : 0, share = u.uShare.value[s], darks = water.medium.dark ?? [1, 0, 0, 0]
    to.set(sun.x, sun.y, sun.z).sub(camera.position).normalize(); let most = 0, top = -1; HOME.forEach((h, m) => { const k = share.getComponent(m), w = smooth(0, .08, k) * Math.exp(9 * (k - 1) + 5 * (to.x * h[0] + to.y * h[1] + to.z * h[2])); if (w > top) { top = w; most = m } })
    const name = forced ?? pick(MEDIA[most], darks.indexOf(Math.max(...darks)), water.opening ?? seed, state.count - 1); state.palette = name; state.medium = MEDIA[most]
    for (const f in fire) fire[f].fromArray(FIRES[name][f]); flame.copy(fire.flame); paler.copy(fire.core).multiplyScalar(.62) }
  // Three sizes, all far off: it is the light of the picture. The jellyfish is what one looks at, so it keeps well away from it
  const SPOTS = [[-.62, 1.24], [.62, 1.24], [-.3, 1.28], [.3, 1.28], [0, 1.3], [-1.2, .72], [1.2, .72], [-1.22, .2], [1.22, .2]] // just beyond the edge: one sees where the light comes from, and nothing there asks to be looked at
  const SIZES = [{far: 112, r: 12, spots: SPOTS}, {far: 96, r: 8, spots: SPOTS}, {far: 104, r: 9.5, spots: SPOTS}]
  const lens = () => { camera.updateMatrixWorld(); side.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1); ray.setFromMatrixColumn(camera.matrixWorld, 2).negate(); return Math.tan(camera.fov * Math.PI / 360) }
  // The way out of the picture that is nearest to a point: across the screen, at the same depth
  const edge = (to, x, y) => { const across = camera.aspect - Math.abs(x) < 1 - Math.abs(y); return across ? to.copy(side).multiplyScalar(Math.sign(x) || 1) : to.copy(up).multiplyScalar(Math.sign(y) || 1) } // x, y in half heights
  const choose = (frame, inside) => { // several spots in this picture; the freest wins
    const tall = lens(), aspect = camera.aspect, first = !state.placed, clear = state.under, lead = frame.lead.position, start = Math.floor(hash(50 + state.count) * 3)
    at.copy(lead).sub(camera.position); const lz = Math.max(at.dot(ray), .1), lx = at.dot(side) / (lz * tall), ly = at.dot(up) / (lz * tall); let top = -1e9, size = SIZES[1], bx = 0, by = .5
    for (let turn = 0; turn < 3 && top < -1; turn++) { const now = SIZES[(start + turn) % 3], {far, r} = now, rad = r / (far * tall)
      now.spots.forEach(([sx, y], i) => { const x = sx * aspect; to.copy(ray).addScaledVector(side, x * tall).addScaledVector(up, y * tall).normalize(); let open = 9
        if (clear) for (let k = 8; k <= far + 8; k += 7) open = Math.min(open, clear(camera.position.x + to.x * k, camera.position.y + to.y * k, camera.position.z + to.z * k) - (k > far - r ? r * .7 : 2 + k * .1))
        const score = Math.min(open, 4) - Math.max(0, rad + .6 - Math.hypot(lx - x, ly - y)) * 30 + hash(i * 3 + turn * 41 + state.count * 11) * 5; if (score > top) { top = score; size = now; bx = x; by = y } }) }
    const {far, r} = size; best.copy(camera.position).addScaledVector(ray, far * .9).addScaledVector(side, bx * tall * far * .9).addScaledVector(up, by * tall * far * .9)
    sun.radius = r * (1 + .2 * hash(40 + state.count)); edge(way, bx, by)
    // How far to go along the way until corona and all are outside
    const across = Math.abs(way.dot(side)) > .5, room = (across ? aspect - Math.abs(bx) : 1 - Math.abs(by)) * tall * far * .9 + sun.radius * 1.9
    state.off = inside && first ? 0 : room; state.enter = inside ? 0 : -1; home.copy(best); best.addScaledVector(way, state.off); sun.x = best.x; sun.y = best.y; sun.z = best.z
    const opening = water.opening ?? Math.floor(hash(3) * 4); sun.kind = (((opening + state.count) % 4) + 4) % 4; sun.born = first ? frame.t - 9 : frame.t; state.placed = true; state.count++; state.fade = 1; state.unseen = 0; state.push = 0; state.hidden = 0; state.shut = false; state.inside = inside; paint()
  }
  // The director casts the picture. Not cast: the body stands outside the frame and only its light falls in.
  // It is the light of the picture, small and far, not one more thing on the stage, so it stays whatever else the director shows.
  // A white world is full of light already and has it set.
  const cast = () => state.wanted = water.medium.pale < (state.wanted ? .6 : .4)
  return {
    sun, fire, state, paint,
    step(frame, dt) { // after the parts have moved, so the lens and the lead are where the picture will have them
      camera.updateMatrixWorld()
      if (!state.wrapped) { // whoever steers clear of worlds steers clear of this too
        const under = state.under = water.clear; if (under) water.clear = state.wrapped = (x, y, z) => { const d = Math.hypot(x - sun.x, y - sun.y, z - sun.z) - sun.radius * 1.35; return state.placed && d < 60 ? Math.min(under(x, y, z), d) : under(x, y, z) } }
      const still = !!water.match?.on, wanted = still && state.placed ? !!state.wanted : cast(); /* it is passed by like a rock: as long as a game has the sea it stays where it stands */ if (!state.placed) choose(frame, wanted)
      const tan = lens(); at.set(sun.x, sun.y, sun.z).sub(camera.position); const d = at.length(), depth = at.dot(ray), tall = tan * Math.max(depth, .1), px = at.dot(side), py = at.dot(up), beyond = Math.max(Math.abs(py) - tall, Math.abs(px) - tall * camera.aspect), out = depth < 0 || beyond > sun.radius * 3.4 // its solid part has left the picture
      if (state.enter >= 0 && state.enter < 1 && wanted) { // it rises into its place from outside
        state.enter = Math.min(1, state.enter + dt / 5); const left = state.off * (1 - smooth(0, 1, state.enter)); sun.x = home.x + way.x * left; sun.y = home.y + way.y * left; sun.z = home.z + way.z * left }
      const leave = !still && !wanted && depth > 0 && beyond < sun.radius * 1.9 // and sets by the nearest edge, as fast as the picture is high in three seconds
      if (leave && state.push === 0) { state.enter = 1; edge(way, px / tall, py / tall) }
      if (leave) state.gone = 0; state.push = leave ? Math.min(1, state.push + dt / 1.4) : Math.max(0, state.push - dt / 1.4)
      if (state.push > 0) { const v = state.push * state.push * tall * .62 * dt; sun.x += way.x * v; sun.y += way.y * v; sun.z += way.z * v }
      if (state.under && frame.n % 12 === 0) { let open = 9; for (let k = 1; k < 12; k++) { const s = k / 12; if (d * s < d - sun.radius * 1.2) open = Math.min(open, state.under(camera.position.x + at.x * s, camera.position.y + at.y * s, camera.position.z + at.z * s)) } state.shut = open < -.5 } // something solid stands before it
      state.hidden = state.shut && !out ? (state.hidden ?? 0) + dt : 0
      if (wanted && depth > 0) { // it gives way to the lead: a slow drift across the picture, at most an eighth of its height a second
        best.copy(frame.lead.position).sub(camera.position); const z = Math.max(best.dot(ray), .1) * tan, dx = px / tall - best.dot(side) / z, dy = py / tall - best.dot(up) / z, far = Math.hypot(dx, dy), behind = smooth(.45, .05, far - sun.radius / tall), need = sun.radius / tall + .48, over = smooth(0, .5, need - far)
        state.yield = (state.yield ?? 0) + ((still ? 0 : over) - (state.yield ?? 0)) * Math.min(1, dt / .8); const v = state.yield * .25 * tall * dt / Math.max(far, .05)
        state.behind = (state.behind ?? behind) + (behind - (state.behind ?? behind)) * Math.min(1, dt / 1.2); fire.flame.copy(flame).lerp(paler, .7 * state.behind) // behind the lead it burns paler, so the lead stands out by brightness too
        best.copy(side).multiplyScalar(dx * v).addScaledVector(up, dy * v); home.add(best); sun.x += best.x; sun.y += best.y; sun.z += best.z }
      state.unseen = out && !(state.enter >= 0 && state.enter < 1) ? state.unseen + dt : 0
      // Out of the picture and called again, or left far behind: it goes out unseen, and another stands ready
      if (still && !(wanted && depth > 0)) state.yield = (state.yield ?? 0) * (1 - dt / .8); sun.still = !(state.enter >= 0 && state.enter < 1 && wanted) && state.push === 0 && !(state.yield > .02)
      if (!still && (wanted && (state.unseen > 1.2 || state.hidden > 3.5) || !wanted && out && (d > 130 || depth < -60) && state.unseen > 3)) { state.fade = Math.max(0, state.fade - dt / 1.2); if (state.fade <= 0) choose(frame, wanted) } else state.fade = Math.min(1, state.fade + dt / 1.5)
      const dial = Math.min(1, Math.max(0, frame.dial ?? .5)); { const loud = water.loud ?? 1, big = .5 + .5 * loud; state.swell = state.swell === undefined ? big : state.swell + Math.max(-.4 * dt, Math.min(1.1 * dt, big - state.swell)) } // small and dim in a hush, and it grows with the song
      sun.grown = smooth(0, 2.5, frame.t - sun.born) * state.swell
      sun.level = sun.grown * state.fade * (.6 + .4 * dial) // without the song
      sun.power = sun.level * (.16 + .28 * (water.loud ?? 1) + .80 * (water.burst ?? 0)) * (water.arc?.light ?? 1) * (1 - .7 * (water.arc?.given ?? 0)); state.out = out && beyond > sun.radius * 3.2; sun.seen = !out && !(state.hidden > .5)
      // The light is always there. The burning body grows out of it only when it is called on stage in a loud part
      const called = Math.max(smooth(.15, .6, water.cast?.sun ?? 1) * smooth(.45, .75, water.loud ?? 1), smooth(.1, .5, water.burst ?? 0)); sun.body = (sun.body ?? 0) + Math.max(-dt / 2, Math.min(dt / 1.2, called - (sun.body ?? 0)))
      sun.shown = (sun.shown ?? 0) + ((sun.seen ? Math.min(1, sun.level * 1.4) : 0) - (sun.shown ?? 0)) * Math.min(1, dt / 1.2)
      sun.r = fire.cast.x; sun.g = fire.cast.y; sun.b = fire.cast.z
    },
  }
}
