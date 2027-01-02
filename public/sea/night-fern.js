// A forest of ferns as large as towers, still rolled up. On the release all the spirals uncurl, from the stalk outward, and lie over us as a green roof.
import {BODY, DROP, LEAF, MOTH, SHAFT, SKY, SPORE, STEM} from "./night-fern-shaders.js"
import {N, POWER, curl, grove, hill} from "./night-fern-grove.js"
import {sharing} from "./night-join.js"
import {createHer} from "./night-her.js"
export const about = {name: "fern", says: "a forest of rolled-up ferns, high as towers, uncurls over us into a roof of green light"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k
const SHUT = .33, DONE = 1.45 // the border between open and rolled, before and after
export function* create({THREE, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(48, width / Math.max(1, height), .5, 3000), rnd = random ?? (() => .5), kept = [], keep = x => { kept.push(x); return x }
  const {all, hero, far, gate, roots} = grove(rnd), firm = all.length - roots.length, ROWS = all.length, WIDE = N + 2, live = new Float32Array(WIDE * ROWS * 4), rest = new Float32Array(WIDE * ROWS * 4)
  yield; const sheet = a => keep(new THREE.DataTexture(a, WIDE, ROWS, THREE.RGBAFormat, THREE.FloatType)), tLive = sheet(live), tRest = sheet(rest)
  const u = Object.fromEntries(Object.entries({uT: 0, uOpen: 0, uLight: .6, uLow: 0, uPx: 800, uLampOn: 1, uHaze: .0046, uShaft: 0, uWalk: 0, uFace: 1, uTall: 1.35, uOwn: 1, uRoom: 1, uFade: 1, uFly: 0, uShow: 1, uShake: 0, uRise: 0, uDust: 0, uBeat: 0, uHill: 0}).map(([k, value]) => [k, {value}]))
  const by = new THREE.Vector3(.8, 1.8, -13), her = createHer(THREE, {by, reach: 4}); Object.assign(u, her.u, {tCurl: {value: tLive}, uAt: {value: new THREE.Vector3()}, uSun: {value: new THREE.Vector3(0, .17, -1).normalize()}, uLamp: {value: new THREE.Vector3()}, uWho: {value: new THREE.Vector3()}, uMoth: {value: new THREE.Vector3()}, uHold: {value: new THREE.Vector2(.30, .74)}})
  const VEIL = {transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const shade = ([vertexShader, fragmentShader], own, more) => keep(new THREE.ShaderMaterial({uniforms: own ? {...u, ...own} : u, vertexShader, fragmentShader, toneMapped: false, ...VEIL, ...more})), SOLID = {depthTest: true} // what stands on the hill is hidden by it
  let order = 0; const put = (g, m, Kind = THREE.Mesh) => { const x = new Kind(keep(g), m); x.frustumCulled = false; x.renderOrder = order++; scene.add(x); return x }
  const grid = (nx, ys, g = new THREE.BufferGeometry(), to = 1, zf = () => 0) => { const p = [], ix = [], ny = ys.length; for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) { p.push(i / nx * to, ys[j], zf(i / nx)); if (i < nx && j < ny - 1) { const n = i * ny + j; ix.push(n, n + 1, n + ny + 1, n, n + ny + 1, n + ny) } } g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g }
  const slots = (g, name, size, list) => { g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size)); g.instanceCount = list.length / size; return g }
  const quad = g => { g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -.1, 0, 1, -.1, 0, 1, 1.6, 0, -1, 1.6, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g }
  const dots = (names, n) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); for (const [k, size, list] of names) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(list), size)); return g }

  yield; const ball = keep(new THREE.SphereGeometry(900, 96, 48)); yield; const skyMesh = put(keep(new THREE.SphereGeometry(900, 48, 32)), shade(SKY, null, {...SOLID, blending: THREE.NoBlending /* nothing is there before it */})) // denser balls: sky cloud and shaft streaks are worked out at their corners
  yield; const ground = shade(SKY, {uHill: {value: 1}}, {depthTest: true, depthWrite: true, side: THREE.FrontSide}), hillMesh = (() => { const A = 72, S = 44, p = [], ix = []; for (let j = 0; j <= S; j++) for (let i = 0; i <= A; i++) p.push(...hill(i % A / A * 2 * Math.PI, j / S)); for (let j = 0; j < S; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return put(g, ground) })()
  yield; hillMesh.geometry.computeVertexNormals()
  const stem = shade(STEM, null, SOLID), leaf = shade(LEAF, null, SOLID), stemF = shade(STEM, {uFade: {value: 0}}, SOLID), leafF = shade(LEAF, {uFade: {value: 0}}, SOLID), veiled = [], group = (list, pairs, bends, fade, seg = N - 1) => { const m = put(slots(grid(seg, [-1.45, 0, 1.45], new THREE.InstancedBufferGeometry(), N - 1, x => 1 - Math.pow(1 - x, POWER)), "iRow", 1, list.map(f => f.row)), fade ? stemF : stem); if (fade) veiled.push(m); if (!pairs) return m
    const rows = [], p = []; for (const f of list) for (const side of [-1, 1]) for (let i = pairs - 1; i >= 0; i--) { rows.push(f.row); p.push(.185 + (i + (side > 0 ? .5 : 0)) / pairs * .80, side, rnd(), 0) } const g = slots(grid(bends, [-1, 1], new THREE.InstancedBufferGeometry(), 1, x => 1 - Math.pow(1 - x, 1.7)), "iRow", 1, rows); slots(g, "iP", 4, p); const l = put(g, fade ? leafF : leaf); if (fade) veiled.push(l) }
  yield; group(all.slice(0, far / 2), 20, 7, true, 42); yield; group(all.slice(far / 2, far), 24, 8, true, 42) // beyond the hill: fewer corners along stalk and leaflet
  yield; const hanging = group(roots, 0, 0, false, 63)
  let bodyMat, mothMat, dropMat, sporeMat
  for (const f of all.slice(far, firm)) { yield; const big = f.arch || (f.L < 90 && f.z > -45) // the gate and the two near ones keep every corner; the rest are smaller in the picture
    group([f], 42, big ? 24 : f === hero ? 18 : f.L > 100 ? 12 : 10, false, big ? N - 1 : f === hero ? 96 : 63)
    if (f === hero) { put(quad(new THREE.BufferGeometry()), bodyMat = shade(BODY)); const m = new THREE.BufferGeometry(); m.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -.4, 0, 0, .35, 0, 1, .7, 0, .7, -.5, 0, -1, .7, 0, -.7, -.5, 0]), 3)); m.setIndex([0, 1, 2, 0, 2, 3, 0, 1, 4, 0, 4, 5]); put(m, mothMat = shade(MOTH)) } }
  yield; { const d = [], r = [], from = all.slice(far, firm); for (let i = 0; i < 110; i++) { const f = i < 46 ? hero : from[Math.floor(rnd() * from.length)]; r.push(f.row); d.push(.02 + .9 * rnd(), rnd(), rnd(), rnd()) } put(dots([["iRow", 1, r], ["iD", 4, d]], 110), dropMat = shade(DROP, {tCurl: {value: tRest}}), THREE.Points) }
  yield; const shafts = put(ball, shade(SHAFT)), dust = put(dots([["iS", 4, Array.from({length: 340 * 4}, rnd)]], 340), sporeMat = shade(SPORE), THREE.Points)

  yield; const lean = all.map(() => ({at: 0, go: 0, edge: SHUT})); let T = 0, since = -1, was = false, low = 0, open = 0, light = .6, tight = 0, rise = 0, resting = 0, walked = 0, foot = .215, tremble = 0
  const look = new THREE.Vector3(), sun = u.uSun.value, who = u.uWho.value, lamp = u.uLamp.value, moth = u.uMoth.value, place = new Float32Array(4)
  // As a place in the sea, at half measure: a hill of moss and roots that hangs in the dark, and the forest on it. Two ferns bend over the gate and part before her, warm light lies between the stems.
  // When the sea comes back round her the whole forest, open now, draws back from her (uAt) and sinks away behind her
  let mine = null, left = false, outT = 0, part = 1
  const CLOSED = [-34, -50, -100, 34, 48, 0], site = {gate: [0, 3, -6], box: [...CLOSED], glow: 0 /* its light lies between the stems */, stay: false,
    see(e, own, open, she) { if (!mine) return; if (she && own < 1 && since > 2) left = true; part = she && since < 0 && own < 1 ? Math.max(own, soft((30 - Math.hypot(she.x, she.y - 3, she.z + 6)) / 24)) : 1; u.uOwn.value = own; u.uRoom.value = Math.max(0, (open - .08) / .92) /* the last breath of its sky nobody sees */; const beyond = stemF.uniforms.uFade.value = leafF.uniforms.uFade.value = soft((open * own * own - .1) / .9); /* the rows beyond the hill are there for the lens inside only */ for (const x of veiled) x.visible = beyond > .004; hillMesh.visible = own < .96; hanging.visible = ground.depthWrite = own < .5; skyMesh.visible = open > .08; /* the hill comes first where it is solid: no sky is reckoned behind it */ hillMesh.renderOrder = own < .5 ? -1 : 1; shafts.visible = open > .45 /* the faintest go first */ && u.uShaft.value > .002; dust.visible = open > .01 && mine.open > .01; u.uHaze.value = mix(.0009, mine.haze, own * open)
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 } }}
  const spot = (f, s) => { const i = (1 - Math.pow(1 - s, 1 / 1.8)) * (N - 1), k = Math.min(N - 2, Math.floor(i)), o = (f.row * WIDE + k) * 4, e = i - k, h = f.row * WIDE * 4 + N * 4, y = live[h + 3], x = mix(live[o], live[o + 4], e) * f.m; place[0] = f.x + Math.cos(y) * x; place[1] = live[h + 1] + mix(live[o + 1], live[o + 5], e); place[2] = f.z - Math.sin(y) * x; place[3] = mix(live[o + 2], live[o + 6], e) }
  const bend = dt => { for (const f of all) { const q = lean[f.row], t = since < 0 ? -1 : since - f.wait - (f.late ?? 0), on = t > 0 && resting < .5 ? 1 : 0
      // the arch is a heavy spring: it goes a little too far and trembles out; the border runs evenly along it
      const goal = t > 0 ? 1 - .16 * resting : 0; for (let i = 0; i < 2; i++) { q.go += ((goal - q.at) * 6 * soft(t / .6) - q.go * 2.6) * dt / 2; q.at += q.go * dt / 2 }
      q.edge = t > 0 ? mix(SHUT, DONE, soft((t - .25) / 2.35)) - resting * .78 : SHUT
      if (f.arch) { f.part ??= 1; f.part += (part - f.part) * Math.min(1, dt * 1.6) } const sway = .035 * Math.sin(T * .43 + f.seed * 20) * (.5 + low) + .008 * Math.sin(T * .9 + f.seed * 50) + tremble * .012 * Math.sin(T * 47 + f.seed * 90)
      curl(live, f.row, f, q.edge, q.at, 1 + .05 * low - .13 * tight * (1 - soft(t / .6)), sway + (f.arch ? f.arch * (1 - f.part) * 3.33 : 0))
      const h = (f.row * WIDE + N) * 4; live[h] = f.x + (f.arch ? f.m * 5 * f.part : 0); live[h + 1] = f.y - (f.sink ?? 0) * soft(t / 3); live[h + 2] = f.z; live[h + 3] = mix(f.yaw, f.yawOpen, soft(t / 3)); live[h + 4] = f.L; live[h + 5] = f.m * (f.leaf ?? 1); live[h + 6] = f.seed; live[h + 7] = f.twist }
    tLive.needsUpdate = true; if (since < 0) { rest.set(live); tRest.needsUpdate = true } }
  const step = ({dt, music: m, her: hh}) => { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const on = m.release > .15; if (on && !was && since < 0) since = 0; was = on; if (since >= 0) since += dt
    low += (sat(m.low) - low) * Math.min(1, dt * 2.5); const g = sat(m.gather); tight += ((since < 0 ? g : 0) - tight) * Math.min(1, dt * 3); tremble += ((since < 0 ? g : 0) - tremble) * Math.min(1, dt * 4)
    if (since > 7) resting += ((site.stay || sat(m.after) >= .5 ? 0 : 1) - resting) * Math.min(1, dt * .35)
    open = since < 0 ? 0 : soft((since - .25) / 2.6) * (1 - .55 * resting); light += (.62 + .18 * sat(m.level) - .16 * g * (since < 0 ? 1 : 0) + (since < 0 ? 0 : .22) * sat(m.after) - .25 * resting - light) * Math.min(1, dt * .9)
    bend(dt); const up = since < 0 ? 0 : soft(since / 3.6) * 13 + Math.min(12, 0) + 12 * (1 - Math.exp(-since / 15)); rise = up
    if (!site.stay || since < 0) left = false; outT = left ? outT + dt : 0; const away = u.uAt.value, go = outT * outT / (outT + 2.5); away.set(0, -.16 * Math.max(0, outT - 3) ** 2, -7.5 * go)
    for (let i = 0; i < 6; i++) site.box[i] = CLOSED[i] + away.getComponent(i % 3) + (since > 0 ? (i < 3 ? -4 : 4) : 0)
    const near = soft((T + 3) / 25), entry = 1 - soft(T / 14); eye.position.set((mix(5, 0, near) + .9 * Math.sin(T * .10)) * .5 - 1.25 * entry, (up + .5 * Math.sin(T * .16)) * .5, 10 * (1 - near) - 12 * entry); look.set(.01 * Math.sin(T * .08), mix(.02, .10, soft(since / 3.2)), -1).add(eye.position); eye.lookAt(look); eye.updateMatrixWorld()
    const k = soft(since / 3.6); by.set(mix(.8, 2.5, k), mix(1.8, 6, k), mix(-13, -34, k)); her.step(hh, eye, dt); const hl = u.uHerLight.value, quarter = mix(1, .25, k); hl.x *= quarter; hl.y *= quarter; hl.z *= quarter
    sun.set(open * (.05 * Math.sin(T * .17) + .03 * Math.sin(T * .07)), mix(.185, .215, open), -1).normalize()
    // they walk a few steps, stand, and are then lifted: always just behind the place where the frond is still rolled
    walked += dt * (since < 0 ? 1 - g : 0); const aim = since < 0 ? .215 + .05 * soft(walked / 16) : .60; foot += (aim - foot) * (since < 0 ? 1 : Math.min(1, dt * 1.3 * soft(since / 1.5))); spot(hero, foot); const thick = (.0042 + .019 * (1 - foot)) * mix(1, .42, open) * hero.L
    who.copy(away).add(look.set((place[0] - Math.sin(place[3]) * thick * .9) * .5, (place[1] + Math.abs(Math.cos(place[3])) * thick * .9) * .5, place[2] * .5)); const wave = since > 3.5 ? 1 : 0, h = u.uHold.value; h.x += (.30 + wave * .10 * Math.sin(T * 2.1) - h.x) * Math.min(1, dt * 4); h.y += (.74 + wave * (.26 + .05 * Math.sin(T * 4.2)) - h.y) * Math.min(1, dt * 2)
    u.uWalk.value = walked * 4; const tall = u.uTall.value; lamp.set(who.x + h.x * tall, who.y + h.y * tall, who.z + .5)
    moth.set(lamp.x + .95 * Math.sin(T * 1.3) + .25 * Math.sin(T * 4.1), lamp.y + .65 + .55 * Math.sin(T * 1.9 + 1) + .15 * Math.sin(T * 5.3), lamp.z + .5 * Math.cos(T * 1.3)); u.uBeat.value = T * 17
    u.uT.value = T; u.uOpen.value = open; u.uHaze.value = mix(.0046, .0027, open); u.uLight.value = light; u.uLow.value = low; u.uLampOn.value = 1 + .25 * open; u.uShake.value = tremble + .5 * her.pulse; u.uFly.value = since < 0 ? 0 : Math.max(.0011, since - .1); u.uShow.value = 1 - soft((since - 9) / 4); if (since > 0) u.uRise.value += dt * (1 + 2 * low); u.uDust.value = open * (1 + .3 * her.pulse) * (.8 + .6 * low); u.uShaft.value = .34 * open * light; shafts.visible = u.uShaft.value > .002; skyMesh.visible = true; for (const x of veiled) x.visible = true; hanging.visible = hillMesh.visible = false; dust.visible = open > .01; mine = {haze: u.uHaze.value, open}; u.uOwn.value = u.uRoom.value = 1; stemF.uniforms.uFade.value = leafF.uniforms.uFade.value = 1 }
  const frame = (w, h) => { eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect > 1 ? 44 : 48; eye.updateProjectionMatrix(); u.uPx.value = h / 2 / Math.tan(eye.fov * Math.PI / 360) }
  yield "small things"; yield* sharing([bodyMat, mothMat]); yield* sharing([dropMat, sporeMat]); yield "small things" // one shader for each pair, for most phones stop for every one
  yield; frame(width, height); yield; step({dt: 0, music: {}})
  return {scene, eye, step, resize: frame, place: site, dispose() { for (const x of new Set(kept)) x.dispose() }}
}
