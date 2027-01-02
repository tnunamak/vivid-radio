// Silver threads of rain in the dark, and somebody small who walks through them with one hand lifted; round the hand the rain bends aside.
// Then they open both arms, and the dry room opens with them: the same threads run down along ribs and pillars that nobody can see, a cathedral as high as the sky.
// In the sea it stands as a great church of rain, with two spires and gold light deep in its door. The thin rain in the door bends aside round her as she comes in. After the great moment we go slowly
// back from under the vaults, until we see the whole of it from its front; so it stays there, and the sea comes back round it.
import {HALL, RAIN_FRAG, RAIN_VERT, plot, threads} from "./night-rain-threads.js"
import * as R from "./night-rain-room.js"
import {createHer} from "./night-her.js"
import {ahead, createClock} from "./night-clock.js"
export const about = {name: "rain", says: "somebody small walks through silver threads of rain that bend aside round a lifted hand: then the same threads bend into the vaults of a cathedral as high as the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const QUIET = [["uBell", 1.25], ["uBellTall", 2.1], ["uMoon", .48]] // the rain as it falls before the great moment

export function* create({THREE, random, width, height, kept = []}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width / Math.max(1, height), .1, 300), owned = []
  const u = Object.fromEntries(Object.entries({uOpen: 0, uOwn: 1, uRoom: 1, uTime: 0, uPixel: .002, uSoft: 0, uBell: 1.25, uHigh: 1, uBroad: 1, uDeep: 50, uBellTall: 2.1, uSway: 1, uFocus: 1, uFall: 0, uLit: 1, uWave: 0, uWaveGlow: 0, uChoir: 0, uMoon: 1, uGoldK: .5, uAspect: 1, uHorizon: 0, uZoom: 1, uLampWide: 7, uBack: new THREE.Matrix4(), uTall: 1, uArms: 0, uStride: 0, uWalk: 1, uEye: V3(), uWho: V3(), uLampAt: V3(0, 4.5, HALL.NEAR - HALL.BAYS * HALL.B - 3), uNave: 0, uBudget: 1.08, uThin: new THREE.Vector2(), uGate: 0, uKeep: 0, uShape: -1, uCrop: new THREE.Vector4(0, 0, 1, 1)}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, light = true, more = {}) => { const {defines, ...uniforms} = more
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...u, ...uniforms}, ...(defines ? {defines} : {}), side: THREE.DoubleSide, transparent: light, depthTest: false, depthWrite: false, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {}), extensions: {derivatives: true}})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); kept.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2)
  const by = V3(.13, .3, 18), her = createHer(THREE, {by, reach: 9}); Object.assign(u, her.u)
  const room = add(quad, R.ROOM_VERT, R.ROOM_FRAG, 0); const lamp = add(quad, R.WHO_VERT, R.WHO_FRAG, .5, true, {uPart: {value: 2}}); const floor = add(quad, R.WHO_VERT, R.WHO_FRAG, -1, true, {uPart: {value: 4}}); yield "room"
  // Until she is in, the place is drawn into a smaller picture, which is a little blurred when it is laid over the sea. The first whole pictures begin as soft as that, and grow sharp within a second or so
  let outside = false, grown = 1
  // Each rain is made three times over the same threads: as it falls straight, before the great moment (CALM, seen from outside or from inside), as the built hall (GREAT, after it, from inside), and the plain one for everything between. Only one is ever drawn; the other two stand hidden so their shaders are built and warmed with the rest, not at the gate. Far off, the straight rain runs on fewer, uneven pieces along each thread, where it is straight or gently curved; near the gate they run on the full pieces again, so the picture at the gate is the one it was.
  const rains = [], ROWS = [0, .05, .11, .18, .26, .35, .45, .55, .66, .77, .87, .94, 1]
  const list = yield* plot(random), rain = function* (some, n, order) { const mine = list.filter(some); mine.forEach((t,i) => {t.rank=(i*.6180339887)%1}); const full = yield* threads(THREE, mine, n), far = yield* threads(THREE, mine, ROWS)
    owned.push(far); kept.push(far)
    const group = {full: add(full, RAIN_VERT, RAIN_FRAG, order, true, {defines: {}}), calm: add(full, RAIN_VERT, RAIN_FRAG, order, true, {defines: {CALM: 1}}), great: add(full, RAIN_VERT, RAIN_FRAG, order, true, {defines: {GREAT: 1}}), fullGeo: full, farGeo: far}
    group.calm.visible = group.great.visible = false; rains.push(group); yield "rain" }
  const pick = (kind, far) => { for (const g of rains) { g.full.visible = kind === "full"; g.calm.visible = kind === "calm"; g.great.visible = kind === "great"; g.calm.geometry = far ? g.farGeo : g.fullGeo; } }
  // how much of the church is drawn from d metres off its gate: a third at 130, half at 60, all of it from 5 m in (the budget in the vertex program fades the rest in and out, and the others carry their light)
  const budget = d => d <= 5 ? 1.08 : d <= 14 ? mix(1.08, .72, (d - 5) / 9) : d <= 30 ? mix(.72, .54, (d - 14) / 16) : d <= 60 ? mix(.54, .48, (d - 30) / 30) : mix(.48, 1 / 3, Math.min(1, (d - 60) / 70))
  yield* rain(t => t.fall[3] > 0, 24, 1); const bell = add(quad, R.WHO_VERT, R.WHO_FRAG, 2, true, {uPart: {value: 0}}); yield* rain(t => t.fall[3] < 0, 30, 3); const walker = add(quad, R.WHO_VERT, R.WHO_FRAG, 4, true, {uPart: {value: 1}}); const rose = add(quad, R.WHO_VERT, R.WHO_FRAG, 2.5, true, {uPart: {value: 3}})

  const p = V3(), way = V3(), song = createClock(), rawP = V3(), corner = V3(), rawQ = new THREE.Quaternion(), ownQ = new THREE.Quaternion(), inv = new THREE.Quaternion(), turnQ = new THREE.Quaternion(); let lampSize = 7, gold = .3, since = -1, home = 0, was = 0, walk = 0, low = 0, level = 0, wave = 99, wasKick = 0, rise = 0, fov = 46, deep = 42, left = false, backT = 0, naveT = 0, departedAt = -1, close = 0
  const lens = () => { eye.fov = fov; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -rise; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld()
    const f = 1 / Math.tan(fov * Math.PI / 360); u.uBack.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse);
    u.uPixel.value = 2 / f / height; u.uAspect.value = eye.aspect; u.uBroad.value = 1 + .8 * ease(.7, 1.6, eye.aspect); u.uHorizon.value = rise - Math.tan(eye.rotation.x) * f; u.uZoom.value = 2.36 / f } // the lens is shifted; also in resize, which comes between two steps
  // The part of the picture in which something of the room is left, when it ends `reach` metres beyond the line of its door and spires
  const crop = (e, reach) => { const b = u.uBroad.value, x = 13.4 * b + 1 + reach, c = u.uCrop.value; let l = 1, r = -1, d = 1, t = -1
    for (let i = 0; i < 4; i++) { corner.set(i & 1 ? x : -x, i & 2 ? 43 + reach : -14.5 - 2 * reach, HALL.NEAR).applyMatrix4(e.matrixWorldInverse); if (corner.z > -.5) { c.set(0, 0, 1, 1); return }
      corner.applyMatrix4(e.projectionMatrix); l = Math.min(l, corner.x); r = Math.max(r, corner.x); d = Math.min(d, corner.y); t = Math.max(t, corner.y) }
    l = Math.max(-1, l); r = Math.min(1, r); d = Math.max(-1, d); t = Math.min(1, t); c.set((l + r) / 2, (d + t) / 2, Math.max(0, r - l) / 2, Math.max(0, t - d) / 2) }
  // The gate is the mouth of the nave, between the first pillars. From outside only the threads and the lamp are there; the room, its sky and floor, grows with `open`, and the walker is only seen from inside.
  const wide = () => 1 + .8 * ease(.7, 1.6, width / Math.max(1, height)), site = {gate: [0, 3.5, HALL.NEAR], box: [-15, -10, -48, 15, 46, 18], glow: 0, stay: false, /* its door has its own gold lamp and rose */
    see(e, real, open, she) {
      if (she && real < 1 && since > 5 && !left) { left = true; departedAt = since } // the borrowed lens starts its way out
      // The way out is the way in run backwards, by the time since she left: the hall lets go of its front and the rain falls straight there, a curtain that is open round the lamp; the curtain closes, the rose lights up over the door, and the dark thins into the water
      const leaving = left && she && real < 1, gone = leaving ? since - departedAt : 0, own = leaving ? Math.min(real, 1 - ease(0, 2.2, gone)) : real
      if (leaving) { const quiet = ease(.1, 1.9, gone); u.uOpen.value *= 1 - quiet; for (const [name, value] of QUIET) u[name].value = mix(u[name].value, value, quiet) }
      if (leaving) {
        // The sea's own lens swims on; keep the church in the borrowed lens while she leaves, then turn off it.
        // Map the drawn church's actual exterior box back into the unmodified lens, for stage.bounds before the next see().
        rawP.copy(e.position); rawQ.copy(e.quaternion); const lend = 1-ease(0,.88,real)
        e.position.lerp(p,lend); e.quaternion.slerp(ownQ,lend)
        const fly = ease(Math.max(26.6,departedAt+5.4),Math.max(28.8,departedAt+7.6),since)
        e.quaternion.premultiply(turnQ.setFromAxisAngle(way.set(0,1,0),1.32*fly*lend)); e.updateMatrixWorld()
        inv.copy(e.quaternion).invert(); const b=wide(), box=site.box
        box[0]=box[1]=box[2]=Infinity; box[3]=box[4]=box[5]=-Infinity
        const extend = () => {corner.sub(e.position).applyQuaternion(inv).applyQuaternion(rawQ).add(rawP)
          box[0]=Math.min(box[0],corner.x-2);box[1]=Math.min(box[1],corner.y-2);box[2]=Math.min(box[2],corner.z-2);box[3]=Math.max(box[3],corner.x+2);box[4]=Math.max(box[4],corner.y+2);box[5]=Math.max(box[5],corner.z+2)}
        for(let i=0;i<8;i++){corner.set((i&1?17:-17)*b,i&2?48:-22 /* so deep hangs its picture in the water */,i&4?23:-52);extend()}
        const L=mix(Math.max(lampSize,22),lampSize,own)
        for(let i=0;i<4;i++){corner.set(i&1?L:-L,i&2?L:-L,0).applyQuaternion(e.quaternion).add(u.uLampAt.value);extend()}
      }
      const m = e.projectionMatrix.elements, f = m[5]; e.updateMatrixWorld(); const sharp = 1 - ease(0, .12, own) /* 1 at the gate, 0 a second later */
      const d = Math.hypot(e.position.x, e.position.y - 3.5, e.position.z - HALL.NEAR), gate=leaving?1-ease(1.5,3.6,gone):since<0&&she?(1-ease(12,29,d))*(1-ease(.36,.96,own)):0
      u.uGate.value=gate;u.uOwn.value = own; const near = sat((40.4 - d) / 15) /* 0 about 18 s before the release, 1 three and a half seconds later */, coming = she && !leaving && own < 1 && (open > 0 || since < 0 && near > 0); u.uRoom.value = leaving ? 1 - ease(1.3, 3.4, gone) : coming ? Math.max(1 - (1 - sat(near / .78)) ** 3 /* bright water shines through a thin cover: so it darkens evenly to the eye */, open) : open; u.uKeep.value = leaving && e.position.z > HALL.NEAR + 2 ? 1 - ease(2.7, 4.2, gone) : 0 /* behind the door it stays dark until the curtain has closed */; u.uShape.value = -1; u.uCrop.value.set(0, 0, 1, 1); if (leaving && u.uRoom.value <= .002) crop(e, 1)
      if (coming && open < 1 && e.position.z > HALL.NEAR + 2) { const reach = 46 * Math.max(open ** 1.7, .26 * near ** 2.4); u.uShape.value = reach; crop(e, reach) }
      if (she) close = near; room.visible = Math.max(u.uRoom.value, u.uKeep.value) > .002 && u.uCrop.value.z > 0 && u.uCrop.value.w > 0; floor.visible = own < 1 && (leaving ? u.uKeep.value < 1 && gone > 2 : open < .4) && u.uOpen.value < .5; rose.visible = own < 1 && u.uOpen.value < .25; u.uEye.value.copy(e.position)
      u.uBudget.value = own >= 1 ? 1.08 : mix(budget(d), Math.min(.40, budget(d)), leaving ? ease(.2, 1.3, gone) : 0) /* fewer and broader threads while the hall, its curtain and the sea are all in the picture */; const thin = (1 - own) * sat((1.02 - u.uBudget.value) / .32); u.uThin.value.set(.34 * thin, .50 * thin * (1 - ease(.45, .95, gate))); pick(own >= 1 && u.uOpen.value >= 1 ? "great" : u.uOpen.value === 0 && gate===0 && (own === 0 || own >= 1) ? "calm" : "full", own === 0 && d > 28)
      bell.visible = own > 0 && u.uOpen.value < .13; walker.visible = own > 0; lamp.visible = true /* the bell and the walker are nothing from outside; the lamp is always there: inside its picture has no dark round it, but still its light */
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * mix(5, her.reach, own)) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 }
      u.uBack.value.multiplyMatrices(e.matrixWorld, e.projectionMatrixInverse); u.uLampWide.value = mix(Math.max(lampSize, 22), lampSize, own); u.uGoldK.value = mix(Math.max(gold, .8) + 1.5 * (1 - u.uOpen.value) * ease(24, 95, e.position.z - HALL.NEAR) /* seen through the whole haze the lamp has to carry */, gold, own)
      e.getWorldDirection(way); u.uPixel.value = 2 / f / Math.max(1, height) * mix(1.43, 1, own) * (1 + (grown - 1) * sharp); u.uSoft.value = grown > 1 ? sharp*(1-gate) : 0; if (she) outside = own === 0; u.uAspect.value = e.aspect; u.uHorizon.value = -m[9] - Math.tan(Math.asin(Math.max(-1, Math.min(1, way.y)))) * f; u.uZoom.value = 2.36 / f } }
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0; left = false; departedAt=-1; backT = 0; naveT = 0; song.tempo = 1 } was = m.release
      // if the song is taken back while we are here, all runs back softly, until the next release
      if (since >= 0) { const back = !site.stay && ahead(m, since); since = back || song.tempo < .999 ? song.step(since, dt, m) : since + dt
        if (back) { home = Math.max(0, home - dt / 2); if (since <= 0) { since = -1; home = 0 } } else if (since > 4 && !site.stay) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), k = since < 0 ? 0 : soft(-.2, 2.9, since) * stay, gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1, since), aspect = width / Math.max(1, height), broad = ease(.7, 1.6, aspect) /* a wide picture: a broader nave, and nearer */
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9)
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick; wave += dt * 7; if (wave > 34 && since > 2 && (kick || wave > 40)) wave = -3
      const stop = since < 0 ? 1 - .8 * gather : mix(k, 1, home), pace = (.34 + .21 * k) * stop; walk += dt * pace * Math.exp(-walk / 9); const z = -1.5 - walk /* the walker walks on down the nave, slower as the depth takes them */
      u.uTime.value = age; u.uOpen.value = since < 0 ? 0 : ease(-.1, 2.8, since) * stay; u.uFall.value += dt * mix(.34 + .25 * level, .36 + .24 * level, k) * (1 - .55 * gather)
      u.uBell.value = mix(1.15 + .12 * low + .25 * gather, 9, k) + .18 * her.pulse * (1 - k); u.uBellTall.value = mix(2.05 + .15 * low + .3 * gather, 34, k); u.uFocus.value = 1 - .7 * k; u.uSway.value = .5 + level
      u.uMoon.value = mix(.42 + .14 * low, .38, k) * (1 + 1.1 * k * (1 - k) * 4 * .5); u.uGoldK.value = gold = mix(.30 + .2 * gather, .5, k); u.uLampWide.value = lampSize = mix(7, 16, k); u.uWave.value = wave; u.uWaveGlow.value = k * .16 * ease(-3, 1, wave) * (1 - ease(28, 34, wave))
      bell.visible = u.uOpen.value < .13; walker.visible = lamp.visible = true; u.uBudget.value = 1.08; u.uGate.value=u.uKeep.value=0; u.uThin.value.set(0, 0); pick(u.uOpen.value >= 1 ? "great" : u.uOpen.value === 0 ? "calm" : "full", false)
      u.uArms.value = ease(0, 1.1, since) * stay; u.uStride.value += dt * 5.2 * stop; u.uWalk.value = stop; u.uTall.value = 1
      u.uWho.value.set(mix(-.17, 0, k) + .05 * Math.sin(walk * .9) * (1 - k), 0, z)
      const late = since > 0 ? ease(2, 15, since) * stay : 0
      if (since >= 0) deep += dt * (1.5 + 9 * (m.hitSwell ?? 0)); else deep = 42; u.uDeep.value = deep; u.uHigh.value = mix(.55, 1, soft(.1, .95, k)) * (1 + .05 * late)
      // As long as the great moment lasts the lens stays in the nave and goes slowly forward along it, drifting to one side and back on a path with no end to be seen (a 96 s round: in at the door, deep under the vaults, and home again). It draws back only when the sea comes back round the place (`left`, in the sea), or when `after` falls (on its own); then in the present way, back out through the door in a shallow arc over the same 13.6 s (in the sea in 5, or the whole of it is never seen again), until the spires are in the picture. If `after` rises again the way back is undone just as slowly.
      if (since >= 0) naveT += dt; u.uNave.value = naveT
      const leaving = since > 4 && (left || home > .02 || !site.stay && m.after < .85); backT = Math.max(0, Math.min(13.6, backT + dt * (leaving ? left ? 2.6 : 1 : -1)))
      const out = since < 0 ? 0 : ease(0, 13.6, backT) * stay, arc = Math.sin(Math.max(0, since - 2.2) * .16) * out, turn = .20 * arc, deepIn = Math.max(0, since - 3), naveZ = 3.5 + 16 * Math.cos(Math.PI * deepIn / 48), naveX = 2.4 * Math.sin(deepIn * .105), high = mix(mix(.95, 1.7 + 1.7 * ease(0, 24, deepIn), k), 6.4, out)
      fov = mix(46 - 4 * broad, 76 - 10 * broad, k); rise = mix(mix(.16, .42 + .06 * broad, k), -.02, out); p.set(mix(mix(.10 * Math.sin(age * .1), naveX, k), 0, out), high, mix(mix(z + 14.5 - 3.5 * broad - gather, naveZ - 4 * broad, k), HALL.NEAR + 50 + 6 * broad, out))
      { const c = HALL.NEAR - 8, d = p.z - c; p.x += Math.sin(turn) * d; p.z = c + Math.cos(turn) * d }
      eye.position.copy(p); eye.aspect = aspect; eye.rotation.set(mix(mix(0, .24 - .07 * ease(0, 24, deepIn), k), .03, out), turn - naveX * .035 * k * (1 - out), .012 * Math.sin(age * .07), "YXZ"); lens(); ownQ.copy(eye.quaternion)
      // she keeps over the wet stone: as far before us as her line of sight is still high enough over it
      { const f = eye.projectionMatrix.elements[5], slope = Math.max(.05, (u.uHorizon.value + .38) / f), d = Math.min(9, (high - mix(.42, 2.6, out)) / slope); by.set(p.x - Math.sin(turn) * d, high - slope * d, p.z - Math.cos(turn) * d) }
      u.uEye.value.copy(p); her.step(h, eye, dt); room.visible = true; rose.visible = floor.visible = false
      if(!left) { const b = wide(), up = since < 0 ? 46 : 47; site.box.splice(0,6,-15*b,since >= 0 ? -1 : close > 0 ? -28 /* the water before the door closes in streaks that hang so deep */ : -10,-48,15*b,up,18) }
      u.uOwn.value = u.uRoom.value = 1; u.uShape.value = -1; u.uCrop.value.set(0, 0, 1, 1)
    },
    resize(w, h) { grown = outside && h > height * 1.05 ? h / height : 1; width = w; height = h; eye.aspect = w / Math.max(1, h); lens() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
