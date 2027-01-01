// Somebody small climbs low steps with a candle beside a pale curved wall. It is the wall of one chamber, and the chamber is one of many: a shell as large as the night, in which people live.
import * as F from "./night-shell-form.js"
import {climber, housed, rooms} from "./night-shell-lives.js"
import * as G from "./night-shell-shaders.js"
export const about = {name: "shell", says: "a candle goes up a worn stair beside a pale shining wall: it is one chamber of a shell as large as the night, and in every chamber somebody has a light"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 38, SIZE = 10, INWARD = 41, OUTWARD = 4, HOME = Math.PI * 1.02 // chamber 0, where the candle is, lies to the left

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .5, 400), owned = []
  const u = Object.fromEntries(Object.entries({uRun: 0, uWave: -60, uWaveLight: 0, uLow: 0, uEye: V3(), uCandle: V3(), uKey: V3(-.45, .62, .64).normalize(), uCandleLight: 1, uKeyLight: 0, uThin: 0, uHeart: 0, uNight: 1, uAspect: 1, uRoll: 0, uFar: 0, uTime: 0, uMiddle: new THREE.Vector2(), uMan: V3(), uUp: new THREE.Vector2(0, 1), uWalk: 0, uClimb: 0, uSlide: 0, uHome: HOME}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, light = false) => { const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor} : {})}), mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2), places = (from, to) => { const all = []; for (let i = to; i >= from; i--) all.push([HOME + i * F.D, SIZE * Math.exp(F.B * i * F.D), i, random()]); return all }
  add(quad, G.SKY_VERT, G.SKY_FRAG, 0)
  const parts = [[yield* F.tube(), places(-INWARD, OUTWARD)], [yield* F.wall(), places(-INWARD, 1)], [yield* F.stair(), places(-16, OUTWARD)], [yield* F.lip(), places(OUTWARD + 1, OUTWARD + 1)]], first = add(yield* F.geometry(THREE, ...parts[0]), G.SHELL_VERT, G.SHELL_FRAG, 1)
  for (const p of parts.slice(1)) { const g = yield* F.geometry(THREE, ...p), m = new THREE.Mesh(g, first.material); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); owned.push(g) }
  add(yield* climber(THREE), G.MAN_VERT, G.MAN_FRAG, 1); let room = null; const lived = places(-22, 2).filter(p => p[2] && p[2] !== 1), kinds = yield* rooms(THREE)
  for (let i = 0; i < kinds.length; i++) { const g = yield* housed(THREE, kinds[i], lived.filter(p => (p[2] === 2 ? 0 : (p[2] + 100) % kinds.length) === i)); if (!room) room = add(g, G.ROOM_VERT, G.ROOM_FRAG, 1); else { const m = new THREE.Mesh(g, room.material); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); owned.push(g) } }
  const halos = places(-INWARD, 2).filter(p => p[2] && p[2] !== 1).map(p => [...p.slice(0, 3), 0]); halos.push([0, 1, 0, 1], [0, 1, 0, 2]); for (let i = -32; i < 14; i++) halos.push([0, 1, i + .6 * random(), 1.5]); const spots = halos.map(p => p[3] === 1 ? [0, 0, 0, .9] : p[3] === 2 ? [0, 0, 0, 2.6] : p[3] === 1.5 ? [random(), random(), random(), .42] : [Math.cos(F.D * .3) * .86, Math.sin(F.D * .3) * .86, -.12, .13])
  const glow = new THREE.InstancedBufferGeometry(); glow.index = quad.index; glow.setAttribute("position", quad.attributes.position); glow.setAttribute("place", new THREE.InstancedBufferAttribute(new Float32Array(halos.flat()), 4)); glow.setAttribute("spot", new THREE.InstancedBufferAttribute(new Float32Array(spots.flat()), 4)); glow.instanceCount = halos.length; add(glow, G.GLOW_VERT, G.GLOW_FRAG, 3, true)
  const side = V3(); let since = -1, home = 0, was = 0, low = 0, walk = 0, way = 0, wave = 99, wasKick = 0, climb = 0, slide = 0
  return {scene, eye,
    step({dt, age, music: m}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), aspect = width / Math.max(1, height), wide = ease(.7, 1.6, aspect)
      const k = since < 0 ? 0 : soft(.25, 2.9, since) * stay, late = since > 0 ? ease(2, 18, since) * stay : 0, lit = since < 0 ? 0 : ease(.1, 2.4, since) * stay
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5)
      way += dt * .0075; walk += dt * 3.1; slide += dt * (.012 + .05 * (m.level ?? 0)); u.uSlide.value = slide % 1
      // where the candle is: an angle on the floor, going down toward the middle
      const a = F.D * (.62 - Math.min(.5, way)), A = HOME + a, r = SIZE * Math.exp(F.B * a), floor = r * (1 - F.LIFT - .006), up = A + Math.PI + F.LEAN, ux = Math.cos(up), uy = Math.sin(up), rx = uy, ry = -ux
      u.uUp.value.set(ux, uy); u.uMan.value.set(Math.cos(A) * floor, Math.sin(A) * floor, -.9); u.uWalk.value = walk
      u.uCandle.value.copy(u.uMan.value); u.uCandle.value.x += (-rx * .29 + ux * .705) * .5; u.uCandle.value.y += (-ry * .29 + uy * .705) * .5; u.uCandle.value.z += .05
      const near = 5.2, FAR = mix(59, 39, wide) * (1 - .05 * late), d = near * Math.pow(FAR / near, k), w = (d - near) / (FAR - near), roll0 = up - Math.PI * 2.5, roll = mix(roll0, .46, soft(0, 1, k)) + .30 * late, rc = Math.cos(roll), rs = Math.sin(roll)
      const half = Math.tan(FOV * Math.PI / 360), tx = u.uMan.value.x + (ux * .5 + rx * .1), ty = u.uMan.value.y + (uy * .5 + ry * .1), sx = mix(2.4, -6, wide), sy = mix(8.3, 3, wide), gx = -(sx * rc - sy * rs), gy = -(sx * rs + sy * rc)
      const yaw = mix(0, mix(-.20, -.50, late), k), tip = mix(0, mix(.04, .17, late), k)
      const cx = mix(tx, gx, w), cy = mix(ty, gy, w)
      side.set(Math.cos(roll) * Math.sin(yaw) - Math.sin(roll) * Math.sin(tip), Math.sin(roll) * Math.sin(yaw) + Math.cos(roll) * Math.sin(tip), Math.cos(yaw)).normalize(); eye.position.set(cx, cy, 0).addScaledVector(side, d); eye.up.set(-Math.sin(roll), Math.cos(roll), 0); eye.lookAt(cx, cy, 0); eye.aspect = aspect; eye.updateProjectionMatrix(); eye.updateMatrixWorld(); u.uEye.value.copy(eye.position)
      u.uMiddle.value.set(sx / (FAR * half) * w, sy / (FAR * half) * w); u.uAspect.value = aspect; u.uRoll.value = roll; u.uFar.value = k; u.uTime.value = age; climb = since < 0 ? 0 : climb + dt * .11 * stay; u.uClimb.value = climb % 46
      u.uRun.value = since < 0 ? 0 : 50 * ease(.3, 2.8, since) * stay; u.uKeyLight.value = mix(.02, .42, lit); u.uThin.value = since < 0 ? .1 * sat(m.gather) : mix(.1, 1, ease(0, .8, since)) * stay; u.uHeart.value = lit * (1.3 + .7 * low); u.uCandleLight.value = (1 + .06 * Math.sin(age * 7.1) + .05 * Math.sin(age * 3.3)) * mix(1, 1.6, lit)
      wave += dt; const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick ?? 0; if (since > 2.4 && (kick && wave > 2.6 || wave > 4.2)) wave = 0; u.uWave.value = -INWARD + wave * 22; u.uWaveLight.value = lit * ease(0, .4, wave) * (1 - ease(1.8, 2.6, wave)) * (.7 + low)
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
