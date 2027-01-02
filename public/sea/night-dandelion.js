// A golden morning deep in a meadow, seen by somebody the size of an insect. One dandelion clock stands there, its silver sphere as wide as a house is tall,
// the low sun exactly behind it. On a leaf under its heart somebody with a hat and a small bag waits, as for a train. On the release one long breath of wind
// comes, the clock leans and opens, and its seeds sail off, each a silver parasol with a basket and a passenger; the one who waited catches a stalk, and we rise with them.
// As a place in the sea the sphere itself stands in the dark, silver and blue with a gold heart, no grass about it and its stem lost below. In front the rays
// stand apart like a curtain, and she goes in between them, into the sphere itself: rays all round her like the spokes of a dome, and through them the morning.
// On the way back the heart still holds its last third of seeds, whole and lit, and some lights fly away from it. It is thought in its own measure, S of a metre
// to one of these (night-dandelion-shaders.js): the sphere is 124 of them across, its heart 52 up.
import {S, QUAD_VERT, SKY_FRAG, BLADE_VERT, BLADE_FRAG, STEM_VERT, STEM_FRAG, CARD_VERT, HEAD_FRAG, SEED_VERT, SEED_FRAG, WHO_FRAG, SPARK_VERT, SPARK_FRAG} from "./night-dandelion-shaders.js"
import {createHer} from "./night-her.js"
import {createClock} from "./night-clock.js"
export const about = {name: "dandelion", says: "a dandelion clock as high as a tower lets its passengers go into the morning"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const N = 360, HIGH = 52, RIM = 62
// How the one who waits holds himself: head, shoulder, hip, knee, foot, knee, foot, hand, other hand, bag. x to the right, y up, from the seat, the hand that holds, or the ground
const SIT = [.10, 1.62, .02, 1.12, 0, .16, .62, .20, .70, -.62, .50, .12, .46, -.72, .50, .42, -.42, .30, -.80, .30]
const HANG = [-.28, -.92, -.06, -1.16, -.34, -2.10, -.30, -2.86, -.86, -3.42, -.62, -2.72, -1.28, -3.10, .02, -.05, .42, -1.86, .50, -2.20]
const StanD = [.06, 3.02, 0, 2.50, 0, 1.48, .10, .80, .06, .10, -.10, .80, -.20, .10, .62, 2.62, -.44, 1.56, -.48, 1.16]
const PERCH = [-13, 36, 20] // the leaf under the heart where he waits, inside the sphere and seen through the curtain

export function* create({THREE, random, width, height}) {
  let tan = .466 // half the height of the picture at a distance of one; a wide screen gets a longer lens, or the clock stands small in it
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / height, .15, 500), trash = [], v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a = 0, b = 1) => a + (b - a) * random()
  const u = {uT: {value: 0}, uRise: {value: 0}, uLow: {value: 0}, uGone: {value: 0}, uGust: {value: 0}, uLean: {value: 0}, uFocus: {value: 60}, uSeed: {value: rand(0, 40)}, uGlow: {value: 1}, uLens: {value: 1}, uSun: {value: v3(.1, .42, -.9).normalize()}, uCam: {value: v3()}, uDrift: {value: new THREE.Vector2()},
    uOwn: {value: 1}, uOpen: {value: 1}, uSeal: {value: 0}, uDawn: {value: 0}, uRest: {value: 0}, uR: {value: v3(1)}, uU: {value: v3(0, 1)}, uF: {value: v3(0, 0, -1)}, uTan: {value: new THREE.Vector2()}, uSpread: {value: new THREE.Vector2()}, uHead: {value: v3(0, HIGH, 0)}, uFoot: {value: v3(0, -16, 0)}, uFly: {value: -10}, uScale: {value: height / (2 * tan)}, uJ: {value: Array.from({length: 10}, () => new THREE.Vector2())}}
  const her = createHer(THREE, {by: v3(0, 8, 7), reach: 6}); Object.assign(u, her.u) // she hangs inside the sphere, between the curtain and the heart, and her light falls on what she passes
  const paint = (vertexShader, fragmentShader, more) => { const m = new THREE.ShaderMaterial({uniforms: more ? {...u, ...more} : u, vertexShader, fragmentShader, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}); trash.push(m); return m }
  const put = (geometry, material, order) => { const m = new (geometry.isPoints ? THREE.Points : THREE.Mesh)(geometry, material); m.frustumCulled = false; m.renderOrder = order; trash.push(geometry); scene.add(m); return m }
  const plane = new THREE.PlaneGeometry(2, 2), card = (fragment, order, w, h, mx, my) => { const own = {uAt: {value: v3()}, uRight: {value: v3(1)}, uUp: {value: v3(0, 1)}, uSize: {value: new THREE.Vector2(w, h)}, uMid: {value: new THREE.Vector2(mx, my)}}; return Object.assign(put(plane, paint(CARD_VERT, fragment, own), order), {own}) }
  yield; const sky = put(plane, paint(QUAD_VERT, SKY_FRAG), 0)

  // ---- grass, only inside: below the sphere and far off against the morning. From outside there is none at all
  const ribbon = (n, place) => { const g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= n; i++) { p.push(-1, i / n, 0, 1, i / n, 0); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2) }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); for (const [name, size, list] of place) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size)); g.instanceCount = place.length ? place[0][2].length / place[0][1] : 1; return g }
  const grass = (list, order) => { list.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z)); return put(ribbon(12, [["aBase", 3, list.flatMap(b => [b.x, -14, b.z])], ["aForm", 4, list.flatMap(b => [b.h, b.w, b.lean, b.droop ?? .4])], ["aKind", 4, list.flatMap(b => [b.n ?? rand(), b.ear ? 1 : 0, b.near ?? 0, b.dew ?? 0])]]), paint(BLADE_VERT, BLADE_FRAG, {uFade: {value: 1}}), order) }
  yield; const meadowList = []
  for (let i = 0; i < 150; i++) { const a = rand(0, Math.PI * 2), r = 95 + 205 * Math.pow(random(), 1.4); meadowList.push({x: Math.cos(a) * r, z: Math.sin(a) * r - 30, h: rand(26, 64), w: rand(.8, 1.7), lean: rand(-9, 9), ear: random() < .28}) }
  for (let i = 0; i < 130; i++) { const a = rand(0, Math.PI * 2), r = 20 + 52 * random(), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 19 && z > 8) continue; meadowList.push({x, z, h: rand(14, 34), w: rand(.35, .8), lean: rand(-4, 4), droop: rand(.2, .7), ear: random() < .2, dew: 1}) }
  yield; const meadow = [grass(meadowList, 2)]
  yield; put(ribbon(40, []), paint(STEM_VERT, STEM_FRAG), 3); const head = card(HEAD_FRAG, 4, 66, 66, 0, 0)

  // ---- the seeds: some hundreds of rays from the heart, each ending in a little star of hairs; where each one is, is worked out below and sent sorted from far to near
  yield; const bowl = (() => { const p = [], part = [], ix = [], R = 3, S = 22; p.push(0, 0, 0); part.push(0); for (let r = 1; r <= R; r++) for (let s = 0; s < S; s++) { const a = s / S * Math.PI * 2, q = r / R * 1.02; p.push(Math.cos(a) * q, Math.sin(a) * q, 0); part.push(0); const n = (s + 1) % S, at = k => 1 + (r - 1) * S + k; if (r === 1) ix.push(0, at(s), at(n)); else ix.push(at(s) - S, at(s), at(n), at(s) - S, at(n), at(n) - S) }
    for (const k of [1, 2]) { const at = p.length / 3; p.push(-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0); part.push(k, k, k, k); ix.push(at, at + 1, at + 2, at, at + 2, at + 3) } const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1)); g.setIndex(ix); return g })()
  const send = ["iA", "iB", "iC"].map(name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); bowl.setAttribute(name, a); return a }); bowl.instanceCount = N; put(bowl, paint(SEED_VERT, SEED_FRAG), 9)
  yield; const who = card(WHO_FRAG, 10, 4.8, 7.8, -.2, -.2)
  yield; const own = Array.from({length: N}, (_, i) => { // sunflower order on a ball
    const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [Math.cos(a) * r, y, Math.sin(a) * r], lee = .5 + .5 * (d[0] * .9 - d[1] * .25), spark = i % 13 > 0
    return {d, go: .15 + 1.9 * sat(lee * .86 + rand(0, .14)), last: rand(4.6, 6.6), sx: rand(-1, 1), sy: rand(-.22, 1.02), far: spark ? 150 + 380 * random() : rand(70, 140), vx: rand(-.056, .012), vy: rand(-.022, .038), spin: rand(0, 6), turn: rand(-.4, .4), a: rand(0, 6.3), b: rand(0, 6.3), size: rand(.92, 1.1), n: (i * 89 % N + .5) / N, stay: i % 3 === 0 ? 1 : 0, one: 0} }) // the last third, spread over the whole sphere, stays whole and lit on the way back
  // The few that come close are set by hand: where they hang in the picture (across, up, how far), how they move there, and when they are at that place
  yield; const near = [[.44, .82, 70, -.040, .034, 7.5], [-.40, .60, 95, .022, .010, 7.5], [-1.62, 1.10, 42, .045, .030, 6.5], [1.02, -.35, 55, -.030, .190, 8.5], [.04, 1.02, 150, -.012, -.014, 8], [.74, .30, 170, -.022, .012, 8], [-.84, .22, 135, .014, .022, 8.5], [-.10, .16, 240, -.01, .006, 8]]
  const byLee = own.map((s, i) => i).sort((a, b) => own[b].d[2] - own[a].d[2]); near.forEach((m, k) => { const s = own[byLee[k * 3 + 1]]; [s.sx, s.sy, s.far, s.vx, s.vy, s.mid] = m; s.hand = 1; s.stay = 0; s.last = 4.8 + .2 * k; s.bare = k === 2; if (k === 1) { s.one = 1; s.go = .55; s.size = 1.02 } })
  for (let i = 0; i < N; i += 4) if (!own[i].hand && !own[i].stay) { const s = own[i], side = own[i].d[0] < 0 ? -1 : 1; s.sx = side * rand(1.5, 2.6); s.far = rand(60, 130); s.sy = rand(-.6, 1.3) } // these go past us, outside the picture
  // Every third point of a Fibonacci sphere is NOT another Fibonacci sphere.
  // Keep the flight and original curtain exactly as drawn; on the way out the
  // remaining clocks settle along the nearest directions of their own sphere.
  const held=own.filter(s=>s.stay), M=held.length, dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],az=d=>Math.atan2(d[2],d[0])
  const finish=Array.from({length:M},(_,i)=>{const y=1-(i+.5)/M*2,r=Math.sqrt(1-y*y),a=i*2.399963;return [r*Math.cos(a),y,r*Math.sin(a)]})
  // Match small latitude bands in azimuth, choosing the cyclic shift with
  // the smallest total turn. Thus the new sphere settles without a swirl.
  for(let i=0;i<M;i+=14){const a=held.slice(i,i+14).sort((a,b)=>az(a.d)-az(b.d)),b=finish.slice(i,i+14).sort((a,b)=>az(a)-az(b));let best=-Infinity,k=0
    for(let j=0;j<a.length;j++){let score=0;for(let l=0;l<a.length;l++)score+=dot(a[l].d,b[(l+j)%a.length]);if(score>best){best=score;k=j}}
    for(let j=0;j<a.length;j++)a[j].end=b[(j+k)%a.length];yield "retained globe"}
  yield; const ONE = own.find(s => s.one), order = Int16Array.from({length: N}, (_, i) => i), pos = new Float32Array(N * 3), axis = new Float32Array(N * 3), form = new Float32Array(N * 4), deep = new Float32Array(N)

  // ---- pollen inside the sphere, and the seeds of all the other clocks far off
  yield; const dust = new THREE.BufferGeometry(), slots = [], motes = []; for (let i = 0; i < 420; i++) { slots.push(random(), random(), random(), random()); motes.push(i < 90 ? 1 : 0) } dust.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(420 * 3), 3)); dust.setAttribute("aSlot", new THREE.Float32BufferAttribute(slots, 4)); dust.setAttribute("aMote", new THREE.Float32BufferAttribute(motes, 1)); dust.isPoints = true; const dustMesh = put(dust, paint(SPARK_VERT, SPARK_FRAG), 6)

  let now = 0, fly = -1, low = 0, gust = 0, lean = 0, breath = 0, kick = 0, glow = 1, was = false, ownSeen = null, gone = -1 /* seconds since she left */, seenOwn = 0, entered = 0, entering = false, bend = 0, herIn = null, lastDt = 1 / 60
  const song = createClock(2.5)
  const P = u.uCam.value, F = u.uF.value, R = u.uR.value, U = u.uU.value, SUN = u.uSun.value, H = u.uHead.value, at = v3(), perch = v3(...PERCH), grip = v3(), look = v3(), target = v3()
  function place() {
    const lift = ease((fly - 1.2) / 7), rest = ownSeen === null ? ease((fly - 10) / 4.6) : gone < 0 ? 0 : ease((gone - .3) / 3.5), entry = Math.max(ease(entered / 6), ease(fly / 2.5)) // the way back runs on gone, not on the song: by gone 4 the sphere stands whole again, however long she stayed
    // the eye starts just behind the gate, drifts in through the curtain to inside the sphere, rises with the seeds, and draws back only when she leaves: however long she stays, the great picture holds and keeps living
    const qx = mix(0, -5, entry), qy = mix(35, 27, entry), qz = mix(68, 37, entry)
    P.set(mix(mix(qx, -16, lift) + Math.sin(now * .11) * .9, 3, rest), mix(mix(qy, 84, lift) + Math.sin(now * .17 + 1) * .4, 36, rest), mix(mix(qz, 16, lift), 98, rest))
    lean = -.03 * breath + .10 * gust; u.uLean.value = lean; H.set(-lean * 14 + Math.sin(now * .5) * .3, HIGH - lean * lean * 6 + Math.sin(now * .4) * .25, lean * 3)
    // the sun stands behind the heart whenever we can see the heart, and low before us in the great picture
    SUN.set(mix(mix(.10, .05, lift), .08, rest), mix(mix(.42, .16, lift), .30, rest), -1).normalize()
    target.copy(H).lerp(look.set(6, 58, -80), lift * (1 - rest))
    F.copy(target).sub(P).normalize(); const roll = .04 * lift * (1 - rest) * Math.sin(now * .27 + .6) + .01 * Math.sin(now * .19)
    R.set(-F.z, 0, F.x).normalize(); U.crossVectors(R, F); at.copy(R).multiplyScalar(Math.cos(roll)).addScaledVector(U, Math.sin(roll)); U.crossVectors(at, F); R.copy(at)
    eye.position.copy(P).multiplyScalar(S); eye.up.copy(U); at.copy(P).add(F); eye.lookAt(at.x * S, at.y * S, at.z * S); eye.updateMatrixWorld()
    u.uRise.value = ease((P.y - 30) / 55); u.uFocus.value = mix(mix(48, 70, lift), 95, rest); u.uGlow.value = glow; u.uRest.value = rest; u.uDawn.value = Math.max(ease((entered - .6) / 6), ease(fly / 2.5)) // the morning comes up when she is in
    bend += (Math.exp(-(((P.z - 50) / 24) ** 2)) * Math.exp(-(((P.y - 33) / 28) ** 2)) - bend) * Math.min(1, lastDt * 2.5) // the curtain bends a little as she passes through it
    return rest
  }
  function seeds(rest) {
    const settle=gone>=0?ease((gone-.65)/3.15):0,curtain=gone>=0?1-ease(gone/.6):1
    const ax = tan * Math.min(eye.aspect, 1.25), cl = Math.cos(lean * .30), sl = Math.sin(lean * .30), swell = 1 + .012 * Math.sin(now * .9) + .02 * low - .035 * breath + .012 * kick
    for (let i = 0; i < N; i++) { const s = own[i], j = i * 3, t = s.stay ? -1 : fly - s.go, free = ease(t / 1.5), sway_ = Math.sin(now * .8 + s.a) * .012
      let [x,y,z]=s.d;if(s.stay&&settle>0){x=mix(x,s.end[0],settle);y=mix(y,s.end[1],settle);z=mix(z,s.end[2],settle);const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l}
      const dx = x * cl - y * sl + sway_, dy = x * sl + y * cl, dz = z, tremble = t < 1 ? gust * .8 * Math.sin(now * 17 + s.a * 5) * (1 - ease(t)) : 0, rim = RIM * swell
      let px = H.x + dx * rim + tremble, py = H.y + dy * rim, pz = H.z + dz * rim, len = 55, size = 7.4 * s.size
      const part = sat((13 - Math.abs(px)) / 6) * sat((dz - .35) / .3) * sat((py - 10) / 10) * sat((57 - py) / 10) * (1 - ease(Math.max(0, t) / 1.2)) * curtain
      if (part > 0) { const side = px < 0 ? -1 : 1; px += side * ((11.5 - Math.abs(px)) + bend * 3.5) * part; pz += part * (4 + bend * 2) } // in front the rays stand apart like a curtain, six metres wide and nine high, and the gold heart shines deep in it
      if (t > 0) { const out = 16 * (1 - Math.exp(-t * .8)); px += dx * out - t * 2.2 - t * t * 1.15; py += dy * out * .8 + t * 2.4 + (Math.sin(t * 1.7 + s.a) - Math.sin(s.a)) * .8; pz += dz * out + t * 1.5 + t * t * .7 + (Math.sin(t * 1.3 + s.b) - Math.sin(s.b)) * .8
        let k = ease((t - .55) / s.last); const T = fly - (s.mid ?? 8), sink = s.far < 140 ? 1.5 : -.34
        const sx = s.sx + s.vx * T + .018 * Math.sin(now * .37 + s.a), sy = s.sy + s.vy * T + .022 * Math.sin(now * .46 + s.b) + sink * rest * (s.hand ? 1 : .6 + s.n), sd = s.far * (1 + .35 * rest)
        const wx = P.x + F.x * sd + (R.x * sx * ax + U.x * sy * tan) * sd, wy = P.y + F.y * sd + (R.y * sx * ax + U.y * sy * tan) * sd, wz = P.z + F.z * sd + (R.z * sx * ax + U.z * sy * tan) * sd
        len = mix(len, 10, free); size = mix(size, 8.6 * s.size, free)
        if (s.one) { const c = ease(t / 1.25); px = mix(px, perch.x + 1, c); py = mix(py, perch.y + 12, c); pz = mix(pz, perch.z, c); const g = ease((fly - 11.2) / 3.2); px = mix(px, wx, k = ease((t - 1.15) / 3.6)); py = mix(py, wy, k); pz = mix(pz, wz, k); px = mix(px, perch.x + 1, g); py = mix(py, perch.y + 12, g); pz = mix(pz, perch.z, g) } // his seed comes down to the leaf, carries him away, and brings him back to it
        else { px = mix(px, wx, k); py = mix(py, wy, k); pz = mix(pz, wz, k) } }
      const tx = (Math.sin(now * .63 + s.a) * .17 - .12 * (1 - rest)) * (s.one ? .7 : 1), tz = Math.cos(now * .51 + s.b) * .17; const nx = mix(dx, tx, free), ny = mix(dy, 1, free), nz = mix(dz, tz, free), nl = Math.hypot(nx, ny, nz) || 1
      pos[j] = px; pos[j + 1] = py; pos[j + 2] = pz; axis[j] = nx / nl; axis[j + 1] = ny / nl; axis[j + 2] = nz / nl
      form[i * 4] = size; form[i * 4 + 1] = len; form[i * 4 + 2] = s.spin + s.turn * Math.max(0, t) * free; form[i * 4 + 3] = s.one || s.bare ? 0 : ease((t - .9) / 2); deep[i] = (px - P.x) * F.x + (py - P.y) * F.y + (pz - P.z) * F.z }
    for (let i = 1; i < N; i++) { const o = order[i], d = deep[o]; let k = i - 1; while (k >= 0 && deep[order[k]] < d) { order[k + 1] = order[k]; k-- } order[k + 1] = o }
    const A = send[0].array, B = send[1].array, C = send[2].array
    for (let i = 0; i < N; i++) { const o = order[i], k = i * 4, j = o * 3, f = o * 4; A[k] = pos[j]; A[k + 1] = pos[j + 1]; A[k + 2] = pos[j + 2]; A[k + 3] = form[f]; B[k] = axis[j]; B[k + 1] = axis[j + 1]; B[k + 2] = axis[j + 2]; B[k + 3] = form[f + 1]; C[k] = form[f + 2]; C[k + 1] = form[f + 3]; C[k + 2] = mix(1, sat((105 - Math.hypot(pos[j] - H.x, pos[j + 1] - H.y, pos[j + 2] - H.z)) / 45), ownSeen === null ? 0 : rest); C[k + 3] = own[o].n
      if(gone>=0&&!own[o].stay&&rest>0){const x=pos[j]*S,y=pos[j+1]*S,z=pos[j+2]*S,r=Math.max(form[f]*1.1,form[f+1]+7)*S,edge=Math.min(x-WIDE[0],y-WIDE[1],z-WIDE[2],WIDE[3]-x,WIDE[4]-y,WIDE[5]-z)-r;C[k+2]*=mix(1,ease(edge/2),rest)} } // from outside, what has flown far fades inside the box; the last third on the heart stays, and some lights fly away from it
    send[0].needsUpdate = send[1].needsUpdate = send[2].needsUpdate = true
  }
  const ONE_AT = own.indexOf(ONE)
  function people(rest) {
    const j = ONE_AT * 3, f = ONE_AT * 4, len = form[f + 1]; grip.set(pos[j] - axis[j] * len, pos[j + 1] - axis[j + 1] * len, pos[j + 2] - axis[j + 2] * len)
    const t = fly - ONE.go, hold = ease((t - .75) / .6), off = ease((fly - 14.1) / .7), A = who.own.uAt.value.copy(perch).lerp(grip, hold); A.lerp(perch, off)
    const J = u.uJ.value, kickLegs = Math.sin(now * 1.9) * .13 * (1 - hold), trail = Math.sin(now * 1.3) * .16 * hold * (1 - off), reach = ease((fly - .2) / .9) * (1 - hold)
    for (let i = 0; i < 10; i++) { let x = mix(mix(SIT[i * 2], HANG[i * 2], hold), StanD[i * 2], off), y = mix(mix(SIT[i * 2 + 1], HANG[i * 2 + 1], hold), StanD[i * 2 + 1], off); if (i === 4) x += kickLegs; if (i === 6) x -= kickLegs; if (i > 1 && i < 7) x += trail * (i === 2 ? .3 : i % 2 ? .6 : 1); if (i === 7) { x = mix(x, .55, reach); y = mix(y, 2.3, reach) } J[i].set(x * 1.9, y * 1.9) }
    who.own.uRight.value.copy(R); who.own.uUp.value.copy(U)
    head.own.uAt.value.copy(H); head.own.uRight.value.copy(R); head.own.uUp.value.copy(U)
  }
  const resize = (w, h) => { eye.aspect = w / h; eye.fov = w > h ? 37 : 50; tan = Math.tan(eye.fov * Math.PI / 360); u.uLens.value = w > h ? .5 : 1; eye.updateProjectionMatrix(); u.uTan.value.set(tan * w / h, tan); u.uSpread.value.set(tan * w / h, tan); u.uScale.value = h / (2 * tan) * S }
  const view = (own, open) => { u.uOwn.value = own; u.uOpen.value = open;u.uSeal.value=own<1?(gone>=0?ease((gone-.4)/2.1):1-open):0; sky.visible = dustMesh.visible = open > .01; for (const m of meadow) { m.visible = open * u.uDawn.value > .01; m.material.uniforms.uFade.value = open * u.uDawn.value } } // no sky, no grass and no pollen while it is shut: only the sphere, its stem lost below, and the heart through the curtain
  const show = () => { const rest = place(); seeds(rest); people(rest); her.step(herIn, eye, lastDt); u.uHerAt.value.set(her.at.x / S, her.at.y / S, her.at.z / S, her.radius / S * her.here); u.uHerLight.value.w *= S * S; view(1, 1) } // see() is not called while she is inside, so the step sets all the inside picture needs
  const SHUT = [-19, -4, -19, 19, 34, 19], WIDE = [-21.5, -6, -20.5, 21.5, 35.5, 20.5] // what is seen of it, shut and on the way out
  const back = {d: v3(), was: v3(), want: v3(), r: v3(), u: v3(), f: v3()}
  // The sea's lens turns after her as she leaves. It is flown back and held so that the sphere hangs whole in the upper part of the picture, wherever the lens looks; then it is let go and the sphere drifts out
  function hold(e) { const {d, was, want, r, u: up, f} = back, M = e.matrixWorld, m = e.projectionMatrix.elements, across = 1 / m[0], high = 1 / m[5], D = Math.max(RIM * S / (.70 * across), RIM * S / (.62 * high))
    e.updateMatrixWorld(); r.setFromMatrixColumn(M, 0); up.setFromMatrixColumn(M, 1); f.setFromMatrixColumn(M, 2)
    want.set(H.x, H.y, H.z).multiplyScalar(S).addScaledVector(f, D).addScaledVector(r, .10 * across * D).addScaledVector(up, -.26 * high * D).sub(e.position).multiplyScalar(ease(gone / 5))
    if (gone === 0) { d.set(0, 0, 0); was.set(0, 0, 0) } const k = 1 - ease((gone - 8.8) / 2.6); d.x += (want.x - was.x) * k; d.y += (want.y - was.y) * k; d.z += (want.z - was.z) * k; was.copy(want); return d }
  const site = {gate: [0, 9, 14.1], box: SHUT.slice(), stay: false, glow: .3,
    see(e, own, open, she) { ownSeen = own; if (own > .02 && own < .99 && fly <= 2) entering = true
      if (own < 1) { if (gone < 0 && fly >= 0 && own < seenOwn - 1e-5 && seenOwn > .5) gone = 0; seenOwn = own } // she is leaving, and only after the release
      let openSea = open
      if (own < 1 && gone >= 0) { const {x: dx, y: dy, z: dz} = hold(e)
        e.position.x += dx; e.position.y += dy; e.position.z += dz; for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - [dx, dy, dz][i % 3]
        if (she) { she.x += dx; she.y += dy; she.z += dz }
        openSea = 1 - ease((gone - 1.2) / 2.6) // its sky and ground are gone by gone 4; the sphere stands by itself in the dark
      } else if (gone < 0) for (let i = 0; i < 6; i++) site.box[i] = SHUT[i]
      view(own, openSea); e.updateMatrixWorld(); u.uCam.value.copy(e.position).divideScalar(S); u.uR.value.setFromMatrixColumn(e.matrixWorld, 0); u.uU.value.setFromMatrixColumn(e.matrixWorld, 1); u.uF.value.setFromMatrixColumn(e.matrixWorld, 2).multiplyScalar(-1); for (const c of [head, who]) { c.own.uRight.value.copy(u.uR.value); c.own.uUp.value.copy(u.uU.value) }
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own) / S, mix(she.y, her.at.y, own) / S, mix(she.z, her.at.z, own) / S, mix(1.15, her.radius, own) / S); u.uHerLight.value.w = 1 / (Math.max(c.w, .05) * her.reach) ** 2 } }}
  yield; resize(width, height); show()
  return {scene, eye, place: site, resize,
    step({dt, music: m, her: h}) { herIn = h; lastDt = dt || 1 / 60; if (gone >= 0) gone += dt || 0; if (entering || fly >= 0) entered += dt || 0
      dt = Math.min(.05, Math.max(0, dt || 0)); now += dt; const on = m.release > .15; if (fly < 0 && (on && !was || m.after > .6)) fly = 0; was = on
      if (fly >= 0) fly = song.step(fly, dt, m) // the song was taken back: this clock runs back too, and waits at 0 for the next release
      const follow = (v, goal, speed) => v + (goal - v) * (1 - Math.exp(-dt * speed))
      low = follow(low, sat(m.low), 2); kick = follow(kick, sat(m.hitKick), 9); breath = follow(breath, fly < 0 ? sat(m.gather) : 0, fly < 0 ? 2.2 : 3.5)
      gust = follow(gust, fly < 0 ? .035 * sat(m.build) * (1 - sat(m.gather)) : .10 + .90 * ease(fly / .9) * (1 - ease((fly - 2.6) / 4)), 3.2); glow = follow(glow, fly < 0 ? .86 + .10 * low + .12 * breath : 1.06, 1.4)
      u.uT.value = now; u.uLow.value = low; u.uGust.value = gust; u.uFly.value = fly < 0 ? -10 : fly; u.uGone.value = ease(fly / 2.8); u.uDrift.value.x += dt * 5 * u.uRise.value; u.uDrift.value.y -= dt * 27 * u.uRise.value
      show() },
    dispose() { for (const x of trash) x.dispose() }}
}
