// Upside: in a round hall at dusk hangs one chandelier as large as a house, a closed and heavy drop of crystal with few candles. Somebody
// tiny sits on its great ring with a lamp; far below the dancers go round. In the breath the crystals lean to one side, hang slantwise,
// then outward: weight itself changes. On the release up becomes down. The hall turns over, and the drop opens: now it stands, a tree of
// light, its arms spread like a crown, its crystals streaming upward; and over us, on what is the ceiling now, the dancers go round head
// down, their skirts open towards us like flowers. Only when she leaves does it hang again, all its candles lit.
import {createLeave, leaving, createLookBack} from "./night-leave.js"
import {arms, candlePins, candles, card, crystals, dancers, dust, exterior, flames, frame, halos as rings, lowestFirst, sitter, threads} from "./night-upside-geo.js"
import {ARM_V, CANDLE_V, CRYSTAL_V, DANCER_F, DANCER_V, DUST_F, DUST_V, FLAME_F, FLAME_V, FRAME_V, GLOW_F, GLOW_V, GOLD, HALL_F, HALL_V, PLAIN_F, SITTER_V, THREAD_F, THREAD_V, OUT_V, OUT_F} from "./night-upside-shaders.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
export const about = {name: "upside", says: "a closed chandelier as large as a house hangs in a dark hall; the hall turns over, and it stands as a tree of light under a sky of dancers"}
const clamp = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { const k = clamp(x); return k * k * (3 - 2 * k) }, smooth = x => { const k = clamp(x); return k * k * k * (k * (6 * k - 15) + 10) }, mix = (a, b, t) => a + (b - a) * t
const ARMS = 12, S = 1.5, GATE = [0,-41.7,16.4], SHUT = [-20,-47,-20,20,11,20], WIDE = [-20,-46,-20,20,11,20], AWAY = 104

export function* create({THREE, random, width, height, plan}) {
  const told = plan?.findIndex(r => r.release > .1) ?? -1, due = told > 0 ? told / 60 : 20, scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, 1, .5, 400), owned = []
  const her = createHer(THREE, {tall: 1.2}), u = {...her.u, uShell: {value: 1}, uCover: {value: 0}, uTime: {value: 0}, uOpen: {value: 0}, uLean: {value: 0}, uOut: {value: 0}, uSpin: {value: 0}, uUp: {value: new THREE.Vector2(1, 0)}, uGlow: {value: .2}, uChime: {value: 0}, uLit: {value: 0}, uSlant: {value: 0}, uPx: {value: 800},
    uRound: {value: 0}, uWaltz: {value: 0}, uBig: {value: 1}, uWide: {value: new THREE.Vector2(1, 0)}, uWarm: {value: .1}, uSeats: {value: Array.from({length: 13}, () => new THREE.Vector4())}}
  const light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}, over = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const add = (kind, geo, vertexShader, fragmentShader, order, how = {}, own = {}) => { const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader, toneMapped: false, ...how}), o = new THREE[kind](geo, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); owned.push(m, geo); return o }
  const pins = candlePins(ARMS), two = {side: THREE.DoubleSide}
  const seats = [...Array.from({length: 9}, (_, i) => [i / 9 * 6.2832, 9.6, [0, 1, 2, 0, 3, 1, 0, 2, 3][i], random()]), ...Array.from({length: 4}, (_, i) => [i / 4 * 6.2832 + .4, 4.4, [1, 0, 3, 0][i], random()])]
  const hall = add("Mesh", card(THREE), HALL_V, HALL_F, -1, {...over, transparent: false, depthTest: false}); yield "hall"
  const danceCover={value:1}, dance = add("Mesh", yield* dancers(THREE, seats), DANCER_V, DANCER_F, 1, {...over,...two,transparent:false,depthWrite:true}, {uDanceCover:danceCover}); yield "dancers"
  const body = add("Mesh", yield* frame(THREE), FRAME_V, GOLD, 1, two); yield "frame"
  const ribs = add("Mesh", yield* arms(THREE, ARMS), ARM_V, GOLD, 1, two); yield "arms"
  const lights = add("Mesh", yield* candles(THREE, pins), CANDLE_V, GOLD, 1, two); yield "candles"
  // Keep the original inner crystal/dust random stream: old outer shell used 980 draws. New exterior gets its own seeded stream.
  let shellSeed=Math.floor(random()*4294967296)>>>0; for(let i=1;i<980;i++){random();if(i%256===255)yield "the outer seed"} const shellRandom=()=>((shellSeed=(Math.imul(1664525,shellSeed)+1013904223)>>>0)/4294967296)
  const shells = (yield* exterior(THREE, shellRandom)).map(g => add("Mesh", g, OUT_V, OUT_F, 0, {...over, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: true})); const low = []; for (const o of shells) low.push({...yield* lowestFirst(THREE, o.geometry), plain: o.geometry.index}); const shine = add("Mesh", yield* rings(THREE), OUT_V, OUT_F, 4, {...over, side: THREE.DoubleSide, forceSinglePass: true}); yield "the three tiers and curtains"
  const drops = add("Mesh", yield* crystals(THREE, random), CRYSTAL_V, PLAIN_F, 2, two); yield "crystals"
  const man = add("Mesh", yield* sitter(THREE), SITTER_V, DANCER_F, 1, {...over,...two,transparent:false,depthWrite:true}, {uDanceCover:{value:1}}); yield "sitter"
  const strings = add("LineSegments", yield* threads(THREE), THREAD_V, THREAD_F, 3, light); yield "threads"
  const flame = add("Points", flames(THREE, pins), FLAME_V, FLAME_F, 5, light), flecks = add("Points", yield* dust(THREE, 420, random), DUST_V, DUST_F, 5, light); yield "dust"
  const halos = [], glow = () => { const own = {uAt: {value: new THREE.Vector3()}, uSize: {value: new THREE.Vector3(1, 0, 0)}, uTint: {value: new THREE.Vector3()}}; halos.push(add("Mesh", card(THREE), GLOW_V, GLOW_F, 4, {...light, depthTest: false}, own)); return own }
  const air = glow(), heart = glow(), lamp = glow(), airTint = new THREE.Vector3(), heartTint = new THREE.Vector3() // of the hall: they go with it
  // What shares a shader draws exactly what it drew alone.
  yield* sharing([body.material, ribs.material, lights.material]); const way = createLeave(THREE, scene, {outside: [...shells, shine], solid: shells, cleared: false, order: .5}); yield* sharing([strings.material, ...halos.map(h => h.material), way.veil.material]); yield* way.prepare(); yield* sharing([dance.material,man.material]); yield* sharing([flame.material,flecks.material]); yield "the shared shaders"
  let tall = height, broad = width; const fit = (w, h) => { tall = h; broad = w; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uPx.value = S*h * .5 * eye.projectionMatrix.elements[5] }; fit(width, height)
  let time = 0, since = -1, back = 0, open = 0, glowNow = .2, rest = 0, spin = 0, round = 0, waltz = 0, lean = 0, out = 0, lull = 0, chime = 0, grav = {x: 0, v: 0}, lastOutside = -1, entry = 0, gone = -1, seenOwn = 0, entered = false

  // What no lens can see is not sent: what hangs above the picture, and the dancers beside it. It is asked for the lens that really draws. The crystals lie in their list from the lowest up, and in the closed drop they stay so.
  const CLOSED = [(t, a) => 5.1 + 6.6 * t, (t, a) => 12.2 + 8.6 * Math.sin(a), (t, a) => 12.2 + 6 * Math.sin(a), t => 12.3 + 1.5 * t, t => 10.2 + 1.7 * t], ON = drops.geometry.attributes.aOn.array, MANY = ON.length / 4, deep = new Float32Array(MANY)
  { const at = i => { const t = ON[i * 4 + 1]; return CLOSED[Math.min(4, Math.round(ON[i * 4]))](t, t * Math.PI / 2) }, was = ON.slice(), order = Array.from({length: MANY}, (_, i) => i).sort((a, b) => at(b) - at(a)), heights = order.map(at); order.forEach((i, k) => { for (let j = 0; j < 4; j++) ON[k * 4 + j] = was[i * 4 + j]; deep[k] = -heights[k] - 2.5 }) } yield "the crystals, lowest first"
  const upTo = (from, y) => { let a = 0, b = from.length; while (a < b) { const m = a + b >> 1; if (from[m] <= y) a = m + 1; else b = m } return a }
  const SEAT = dance.geometry.attributes.aSeat, seatsWere = SEAT.array.slice(), sides = new THREE.Frustum(), both = new THREE.Matrix4(), ball = new THREE.Sphere(); let wide = 0, whole = false, seatKey = -1
  { const P = dance.geometry.attributes.position; for (let i = 0; i < P.count; i++) wide = Math.max(wide, Math.hypot(P.getX(i), P.getY(i)-.95, P.getZ(i))) } wide = wide * 1.2 + .35
  let frameLow = 0; { const P = body.geometry.attributes.position; for (let i = 0; i < P.count; i++) frameLow = Math.min(frameLow, -P.getY(i)) }
  const inner = [[body, frameLow - .5], [ribs, -13], [lights, -14], [man, -15]]
  scene.onBeforeRender = (_, __, lens) => {
    sides.setFromProjectionMatrix(both.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse)); const {normal: n, constant} = sides.planes[3], out = Math.hypot(n.x, n.z), cut = r => whole && n.y < -.1 ? (constant + out * r * S) / -n.y / S : Infinity // so high the picture reaches, anywhere within r of the chain
    const high = cut(20), near = since < 0 ? cut(10) : Infinity
    shells.forEach((o, i) => { const g = o.geometry, {index, from, plain} = low[i], to = whole ? index : plain; if (g.index !== to) g.setIndex(to); g.setDrawRange(0, whole ? upTo(from, high) * 3 : Infinity) })
    drops.geometry.instanceCount = near === Infinity ? MANY : upTo(deep, near); for (const [o, y] of inner) o.geometry.setDrawRange(0, y > near ? 0 : Infinity)
    let key = 0, many = 0; const big = u.uBig.value; seats.forEach((s, i) => { const a = s[0] + u.uRound.value * (s[1] < .6 ? -1 : 1), r = s[1] * u.uWide.value.x; ball.center.set(Math.cos(a) * r, -31+.95*big, Math.sin(a) * r).multiplyScalar(S); ball.radius = wide * big * S; if (sides.intersectsSphere(ball)) { key |= 1 << i; many++ } })
    if (key !== seatKey) { seatKey = key; let k = 0; for (let i = 0; i < seats.length; i++) if (key >> i & 1) { for (let j = 0; j < 4; j++) SEAT.array[k * 4 + j] = seatsWere[i * 4 + j]; k++ } SEAT.needsUpdate = true }
    dance.geometry.instanceCount = many
  }

  const show = (e, own, sky, she) => {
    const mine = own < 1, left = mine && gone >= 0, go = leaving(left ? gone : -1), part = left ? go.room : 1 - (1 - clamp(sky)) ** 2, veiled = left ? part > .002 : mine && part > .002 && part < .998, cover = part > .002 ? 1 : 0; u.uCover.value = cover; hall.visible = cover > .001; u.uShell.value = left ? go.out : ease(1-own); shine.visible = u.uShell.value > .001; for (const o of shells) { o.visible = shine.visible; o.material.depthWrite = u.uShell.value > .995 }
    // As long as the outer house is whole it hides what is behind it: it goes first, and the hall after everything solid, only where nothing stands. While it fades the hall must lie under it
    whole = !veiled && shine.visible && u.uShell.value > .995; for (const o of shells) { o.material.transparent = !whole; o.renderOrder = whole ? -1 : 0 } hall.renderOrder = whole ? 3 : -1; hall.material.depthTest = whole; dance.renderOrder = whole ? 4 : veiled ? 0 : 1; if (veiled) way.on(part, go.light, u.uShell.value); else way.off()
    dance.visible = cover > .001; danceCover.value = cover; flecks.visible = part > .02 && u.uOpen.value > .02; flecks.geometry.setDrawRange(0, Math.round(420 * part)); halos[0].visible = halos[1].visible = part > .002; halos[0].material.uniforms.uTint.value.copy(airTint).multiplyScalar(part); halos[1].material.uniforms.uTint.value.copy(heartTint).multiplyScalar(part); halos[2].visible = true
    u.uPx.value = S*tall*.5*e.projectionMatrix.elements[5]
    if(she){ const c=her.u.uHerAt.value; c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(.85,her.radius,own)); her.u.uHerLight.value.w=1/(Math.max(.01,c.w)*her.reach)**2 }
    else {her.u.uHerAt.value.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);her.u.uHerLight.value.w=1/(Math.max(.01,her.radius)*her.reach)**2}
  }
  // The way out: the sea's lens turns aside after her, so for a while it is carried back with the whole chandelier before it, and then lets it go on the side on which she leaves it. The box goes the other way by as much.
  const CENTRE = new THREE.Vector3(0, -26, 0), off = new THREE.Vector3(), corner = new THREE.Vector3(), inverse = new THREE.Quaternion(), fitMax = (a,b) => {const d=Math.max(0,4-Math.abs(a-b));return Math.max(a,b)+d*d/16}
  const lookBack = createLookBack(THREE)
  const place = {gate: GATE.slice(), box: SHUT.slice(), stay: false, glow: 0, see(e, own, sky, she) {
    const mine = own < 1
    if (mine && gone < 0) { lastOutside = time; if (since >= 0 && own < seenOwn - 1e-5 && seenOwn > .5) gone = 0; seenOwn = own }
    if (mine && gone >= 0) { lookBack.from(e, gone); const hold = ease(gone / 4.5); e.getWorldDirection(off); inverse.copy(e.quaternion).invert(); let distance=AWAY;for(let j=0;j<8;j++){corner.set(WIDE[j&1?3:0],WIDE[j&2?4:1],WIDE[j&4?5:2]).sub(CENTRE).applyQuaternion(inverse);distance=fitMax(fitMax(distance,corner.z+Math.abs(corner.x)*e.projectionMatrix.elements[0]/.84),corner.z+Math.abs(corner.y)*e.projectionMatrix.elements[5]/.84)}
      off.multiplyScalar(-distance).add(CENTRE).sub(e.position).multiplyScalar(hold); e.position.add(off); off.copy(lookBack.to(e)); for (let i = 0; i < 6; i++) place.box[i] = WIDE[i] - off.getComponent(i % 3) + (i < 3 ? -2.5 : 2.5)
      if (she) { she.x += off.x; she.y += off.y; she.z += off.z } }
    show(e, own, sky, she)
  }}
  eye.position.set(GATE[0], GATE[1], GATE[2]-5); eye.lookAt(0,GATE[1],0); eye.updateMatrixWorld(); show(eye,1,1)
  return {scene, eye, place, step({dt, music: m, her: h}) {
    dt = Math.min(.05, Math.max(0, dt || 0)); time += dt; if(entered || time-lastOutside>.11) entry=Math.min(6,entry+dt); else entry=0; if(entry>.24) entered=true; const after = clamp(m.after), gather = clamp(m.gather)
    if (since < 0 && (clamp(m.release) > .1 || after > .4)) since = 0
    if (since >= 0) since += dt
    const turned = Math.max(0, since), left = Math.max(0, due - time)
    if (gone >= 0) { gone += dt; back = gone } // Only the sea taking her back may end the picture, never the elapsed time or a quiet second.
    const there = smooth(turned / 2.7), home = ease(back / 3.8) /* at once: the hall stands on its head, half a turn from the sea's lens, and which way round it comes back must be clear before that lens counts */, q = there * (1 - home), ready=since>=0 ? ease(turned/3.2) : 0
    lull += ((since < 0 ? gather : 0) - lull) * (1 - Math.exp(-dt * 3)) // one smoothed value: the next song may take the held breath away at once
    const roll = Math.PI * (there + home) + .05 * Math.sin(Math.PI * clamp((turned - 2.05) / 1.5)) * ease((turned - 2.05) / .5) + -.05 * ease(lull)
    rest += ((back > 0 ? 1 : 0) - rest) * (1 - Math.exp(-dt * .5))
    // Weight: first aside, then slantwise, then outward.
    const aside = since < 0 ? .42 * ease(gather / .7) : .42 * Math.exp(-turned * 2.2), wide = since < 0 ? .55 * ease((gather - .55) / .45) : .55 * Math.exp(-turned * 1.5)
    lean += (aside + .018 * Math.sin(time * .7) - lean) * (1 - Math.exp(-dt * 3)); out += (wide - out) * (1 - Math.exp(-dt * 3))
    open = ease(turned / 2.2) * (1 - home) + .05 * Math.sin(Math.max(0, turned - 2.3) * 1.5) * Math.exp(-Math.max(0, turned - 2.3) * .5) * (turned > 2.3 ? 1 : 0) * (1 - home)
    grav.v += ((roll - grav.x) * 60 - grav.v * 12) * dt; grav.x += grav.v * dt
    spin += dt * (.018 + .11 * q); round += dt * (.10 + .05 * q); waltz += dt * (.75 + .25 * q); chime = Math.max(chime * Math.exp(-dt * 3), clamp(m.hitKick) * .6, clamp(m.hitSnare) * .6, clamp(m.hitSwell))
    glowNow += (.32 + .10 * clamp(m.build) + .66 * ready - glowNow) * (1 - Math.exp(-dt * 2.2))
    // The way: from far, a little below the drop; in the turn we come close under its root and look up the whole tree.
    const far = 40 + 2.3 * left * left / (left + 8), z = mix(far, 39 - 2 * ease((turned - 3) / 12), q), y = mix(-17 + .3 * Math.sin(time * .2), -5, q), heart0 = mix(-13, -15, q), pitch = Math.atan2(y - heart0, z), at = mix(.27 + .145 * ease((left - 8) / 12), .42, q) // the heart of the chandelier stands at this height of the picture, and the hall turns round it
    // The own eye stays in the picture; the outward flight belongs to the supplied sea lens in see().
    const arrive = smooth(entry / 6)
    eye.position.set(mix(0,Math.sin(time*.1)*.7*S,arrive), mix(GATE[1],y*S,arrive)+home*9, mix(GATE[2]-5,z*S,arrive))
    eye.rotation.set(mix(0,-pitch,arrive),0,0); eye.rotateZ(roll); eye.fov=mix(55,75,q); eye.setViewOffset(broad,tall,0,(.5-mix(.5,at,arrive))*tall,broad,tall); eye.updateProjectionMatrix(); eye.updateMatrixWorld(); u.uPx.value=S*tall*.5*eye.projectionMatrix.elements[5]
    u.uTime.value = time; u.uOpen.value = open; u.uLean.value = lean; u.uOut.value = out; u.uSpin.value = spin; u.uUp.value.set(Math.cos(grav.x), Math.sin(grav.x)); u.uSlant.value = Math.max(-.6, Math.min(.6, (roll - grav.x) * 1.5 + lean * .5)); u.uGlow.value = glowNow; u.uChime.value = chime; u.uLit.value = ease((turned - .8) / 1.6)
    u.uRound.value = round; u.uWaltz.value = waltz * 1.3; u.uBig.value = mix(1.05, 2.45, q); u.uWide.value.x = mix(.86, 1, q); u.uWarm.value = .35 + .65 * ease((turned - .5) / 2)
    seats.forEach((s, i) => { const a = s[0] + round * (s[1] < .6 ? -1 : 1), r = s[1] * u.uWide.value.x; u.uSeats.value[i].set(Math.cos(a) * r, Math.sin(a) * r, 0, 0) })
    const k = Math.min(1, open), ra = 1.35 + spin, rr = mix(4.9, 6.4, k)
    air.uAt.value.set(0, -14, 0); air.uSize.value.x = mix(13, 21, k); airTint.set(.52, .235, .068).multiplyScalar(.10 + .10 * (glowNow - .2)); heart.uAt.value.set(0, mix(-13, -12, k), 0); heart.uSize.value.x = mix(6, 9, k); heartTint.set(.95, .50, .17).multiplyScalar(.05 + .20 * (glowNow - .2))
    const cr = Math.cos(ra), sr = Math.sin(ra), hx = .88 * sr + .58 * cr, cg = Math.cos(grav.x), sg = Math.sin(grav.x); lamp.uAt.value.set(cr * rr + hx * cg - 1.32 * sg, -mix(12, 12.7, k) + hx * sg + 1.32 * cg, sr * rr - .88 * cr + .58 * sr); lamp.uSize.value.x = .85; lamp.uTint.value.set(1.5, .85, .32).multiplyScalar(.45); her.step(h,eye,dt); show(eye,1,1)
  }, resize: fit, dispose() { way.dispose(); for (const o of owned) o.dispose(); scene.clear() }}
}
