// PEARLS: what the song gives to whoever takes hold of the lead (?sea=play). Nobody sees any of it until then, and it is gone soon after.
//
// The song lays a line of lights through the open water, one for each beat that is coming. Each drifts so that a lead which keeps to the
// line meets it on its beat. A light that is met follows the lead on a string, and pulses there. One that is missed goes out, and takes the
// last of the string with it. When the song lets go, the whole string bursts: the longer it is, the more of the sea lights up.
// So there is no score to read: how well you swim is what the sea looks like.
//
//   water.pearls = {rules, on 0..1, string, best, met, missed, burst}
// Whoever swims looks from behind: what lies ahead of the lead is the game, and the sea's own lens films it from the side.
//
//   water.behind = which way that lens looks, while it has the picture, for director.js: "right" is right on the screen.
//   water.shown  = {p, q}: the lens as it was on the screen a step ago, for door.js, which runs before this part.
//   water.haste  = how much faster the lead swims than a free one, for director.js. A longer string is quicker.
import * as THREE from "/vendor/three-160.module.js"

export const AHEAD = 4.2, REACH = 1.9, APART = .4, LONGEST = 48, NEXT = .95 // seconds of beats laid out, metres to meet one, seconds between two, pearls, metres between two on the string
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

/** The line itself: points a metre apart, winding, and bending away from what is solid. Knows no picture. */
export function createLine({random, clear = () => 60}) {
  const points = []; let from = 0, yaw = 0, rise = 0, turn = 0, lift = 0, goal = [0, 0], left = 0
  const put = () => {
    if (--left < 0) { left = 7 + random() * 9; const side = turn > 0 ? -1 : 1; goal = [side * (.03 + random() * .05), (random() - .5) * .5] } // to one side, then to the other
    const p = points.at(-1); turn += (goal[0] - turn) * .3; lift += (goal[1] - lift) * .12; let best = null, top = -1e9
    for (const [a, b] of [[0, 0], [.22, 0], [-.22, 0], [0, .25], [0, -.25], [.4, .2], [-.4, .2], [.4, -.2], [-.4, -.2]]) { // the first that is free, else the freest
      const w = yaw + turn + a, h = clamp(lift + b, -.55, .55), x = p.x + Math.sin(w) * Math.cos(h) * 5, y = p.y + Math.sin(h) * 5, z = p.z + Math.cos(w) * Math.cos(h) * 5, room = Math.min(3.4, clear(x, y, z)) - Math.abs(a) * .5 - Math.abs(b) * .5
      if (room > top) { top = room; best = [w, h] } if (room > 3.3) break
    }
    yaw = best[0]; rise += (best[1] - rise) * .5; points.push({x: p.x + Math.sin(yaw) * Math.cos(rise), y: p.y + Math.sin(rise), z: p.z + Math.cos(yaw) * Math.cos(rise)})
  }
  return {
    get end() { return from + points.length - 1 }, get start() { return from },
    begin(at, way) { points.length = 0; from = 0; yaw = Math.atan2(way.x, way.z); rise = lift = clamp(Math.asin(clamp(way.y, -1, 1)), -.4, .4); turn = 0; left = 0; points.push({x: at.x, y: at.y, z: at.z}) },
    /** The place s metres along. */
    at(s, out) { while (this.end < s + 1) put(); const k = clamp(s - from, 0, points.length - 1.001), i = Math.floor(k), f = k - i, p = points[i], q = points[i + 1] ?? p; out.x = p.x + (q.x - p.x) * f; out.y = p.y + (q.y - p.y) * f; out.z = p.z + (q.z - p.z) * f; return out },
    /** How far along somebody is who was at s before, and how far from the line. */
    near(at, s) { let best = s, d = 1e9; for (let k = Math.max(from, s - 2); k <= s + 5; k += .25) { this.at(k, near); const e = Math.hypot(near.x - at.x, near.y - at.y, near.z - at.z); if (e < d - 1e-6) { d = e; best = k } } return {s: best, off: d} },
    forget(s) { while (from < s - 12 && points.length > 2) { points.shift(); from++ } },
  }
}
const near = {x: 0, y: 0, z: 0}

/** The rules: which lights lie where, which are met, and the string. Told the time, the coming beats and where the lead is. */
export function createString({random, clear}) {
  const line = createLine({random, clear}), lights = [], trail = [], string = []; let s = 0, pace = 4, lost = 0, last = -1, on = false
  const it = {
    line, lights, string, trail, met: 0, missed: 0, best: 0, get on() { return on }, get at() { return s },
    begin(at, way) { on = true; line.begin(at, way); s = 0; lost = 0; last = -1; lights.length = 0; trail.length = 0; trail.push({x: at.x, y: at.y, z: at.z}) },
    end() { on = false; lights.length = 0 },
    shift(seconds) { for (const l of lights) { l.t += seconds; l.born += seconds } last += seconds }, // the song moved against the picture
    /** @returns what happened: "met", "missed" or "" */
    step(dt, t, beats, P, V) {
      let said = ""
      // Where the lead has been, for the string to hang on.
      const h = trail[0]; if (!h || Math.hypot(P.x - h.x, P.y - h.y, P.z - h.z) > .12) { trail.unshift({x: P.x, y: P.y, z: P.z}); if (trail.length > LONGEST * NEXT / .12 + 30) trail.pop() }
      if (on) {
        const {s: now, off} = line.near(P, s), v = Math.hypot(V.x, V.y, V.z); s = Math.max(s, now); pace += (Math.max(2.5, v) - pace) * dt * .8; line.forget(s)
        lost = off > 4.5 ? lost + dt : 0; if (lost > 1) { line.begin(P, v > .3 ? {x: V.x / v, y: V.y / v, z: V.z / v} : {x: 0, y: 0, z: 1}); s = 0; lost = 0; lights.length = 0; last = t + 1.2 } // it comes to whoever has left it
        for (const beat of beats) if (beat > Math.max(last + APART, t + 1) && beat < t + AHEAD) { last = beat; lights.push({t: beat, s: s + pace * (beat - t), born: t, x: 0, y: 0, z: 0, k: 0}) }
        for (let i = lights.length - 1; i >= 0; i--) {
          const l = lights[i], due = l.t - t, goal = s + pace * due; if (due > .25) l.s += clamp(goal - l.s, -3.2 * dt, 3.2 * dt) // it drifts to be there on its beat, and holds still for the last moment
          line.at(l.s, l); l.k = Math.min(1, l.k + dt * 1.6); const d = Math.hypot(l.x - P.x, l.y - P.y, l.z - P.z)
          if (d < REACH) l.near = true; if (l.near && (due < .1 || l.s <= s || d > REACH)) { // in reach, it is met on its beat, or as it is passed
            lights.splice(i, 1); it.met++; if (string.length < LONGEST) string.push({x: l.x, y: l.y, z: l.z, age: 0}); it.best = Math.max(it.best, string.length); said = "met" }
          else if (l.s < s - 1.6 || due < -2.5) { lights.splice(i, 1); it.missed++; string.pop(); said ||= "missed" }
        }
      }
      // Each pearl hangs at its own place on the way the lead has come, and hurries there when it is new.
      let along = 0, k = 0, i = 0; for (const p of string) { const want = 1.5 + i++ * NEXT; while (k < trail.length - 1) { const a = trail[k], b = trail[k + 1], l = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); if (along + l >= want) break; along += l; k++ } const q = trail[Math.min(k, trail.length - 1)], e = Math.min(1, dt * (3 + p.age * 6)); p.age += dt; p.x += (q.x - p.x) * e; p.y += (q.y - p.y) * e; p.z += (q.z - p.z) * e }
      return said
    },
    /** Where the line goes, so many metres on: for the lens. */
    ahead(metres, out) { return on ? line.at(s + metres, out) : null },
    /** The song let go: all of them, as they hang. */
    burst() { const all = string.map(p => ({x: p.x, y: p.y, z: p.z})); string.length = 0; return all },
  }
  return it
}

const SPARKS = 420
/** The lens behind the lead. It goes where the lead has been, so nothing stands in its way, a little above and looking past it. */
export const BACK = 6.2, ABOVE = 1.5, PAST = 9, TOWARD = .65
export function createChase({clear = () => 60, camera = {fov: 50, aspect: .48}} = {}) {
  const SIDE = new THREE.Vector3(1, 0, 0), tall = () => Math.tan(camera.fov * Math.PI / 360), wide = () => camera.aspect
  const at = new THREE.Vector3(), q = new THREE.Quaternion(), to = new THREE.Vector3(), way = new THREE.Vector3(), aim = new THREE.Vector3(), look = new THREE.Quaternion(), m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0); let k = 0
  return {at, q, get k() { return k },
    /** From the picture as it is now. */
    begin(camera, V) { at.copy(camera.position); q.copy(camera.quaternion); way.copy(V).normalize() },
    step(dt, held, P, V, trail, goal = null) {
      k = clamp(k + (held ? dt / 1.6 : -dt / 2.6)); if (V.lengthSq() > .3) way.lerp(aim.copy(V).normalize(), 1 - Math.exp(-dt * 3)).normalize()
      let along = 0, i = 0; for (; i < trail.length - 1 && along < BACK; i++) along += Math.hypot(trail[i].x - trail[i + 1].x, trail[i].y - trail[i + 1].y, trail[i].z - trail[i + 1].z)
      if (trail[i]) to.set(trail[i].x, trail[i].y, trail[i].z); else to.copy(P); if (along < BACK) to.addScaledVector(way, along - BACK) // it has not swum that far yet
      for (const up of [ABOVE, ABOVE * .5, 0]) { if (clear(to.x, to.y + up, to.z) > .95 || !up) { to.y += up; break } }
      at.lerp(to, 1 - Math.exp(-dt * 4.5)); for (let f = 0; f < 6 && clear(at.x, at.y, at.z) < .9; f++) at.lerp(P, .14) // between two free places something may stand: then nearer to the lead
      aim.copy(P).addScaledVector(way, PAST); if (goal) aim.lerp(to.set(goal.x, goal.y, goal.z), TOWARD); look.setFromRotationMatrix(m.lookAt(at, aim, UP)); q.slerp(look, 1 - Math.exp(-dt * 5))
      // Whatever it looks at, the lead stays in the picture: a phone held upright is narrow.
      to.copy(P).sub(at).applyQuaternion(look.copy(q).invert()); if (to.z < -.5) for (const [x, most, axis] of [[to.x, .6 * tall() * wide(), UP], [to.y, .7 * tall(), SIDE]]) { const is = Math.atan2(x, -to.z), may = Math.atan(most), over = is - clamp(is, -may, may); if (over) q.multiply(look.setFromAxisAngle(axis, axis === UP ? -over : over)) }
      return smooth(0, 1, k)
    }}
}

export function create({water, renderer, camera, seed, reduced}) {
  let n0 = seed >>> 0; const own = () => { n0 = n0 + 0x6D2B79F5 | 0; let t = Math.imul(n0 ^ n0 >>> 15, 1 | n0); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const rules = createString({random: own, clear: (x, y, z) => water.clear?.(x, y, z) ?? 60}), info = water.pearls = {rules, on: 0, string: 0, best: 0, met: 0, missed: 0, burst: 0}; water.haste = 1
  // One cloud of points for all of it: the lights ahead, the string, and what a burst throws out.
  const most = 24 + LONGEST + SPARKS, g = new THREE.BufferGeometry(), at = new Float32Array(most * 3), how = new Float32Array(most * 4); g.setAttribute("position", new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("how", new THREE.BufferAttribute(how, 4).setUsage(THREE.DynamicDrawUsage)) // how: metres across, warm 0..1, light, ring 0..1
  const tall = {value: 800}, material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: {uTall: tall},
    vertexShader: "attribute vec4 how; uniform float uTall; varying vec4 h; void main(){h=how; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(uTall*.5*projectionMatrix[1][1]*how.x/max(.4,-p.z),uTall*.3); h.z*=smoothstep(70.,18.,-p.z)*smoothstep(.3,1.6,-p.z);}",
    fragmentShader: `varying vec4 h; void main(){vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.)discard;
      float core=smoothstep(.34,.16,r),halo=pow(1.-r,3.),ring=smoothstep(.13,.0,abs(r-.72))*h.w; vec3 c=mix(vec3(.55,1.,1.25),vec3(1.5,.86,.34),h.y);
      gl_FragColor=vec4((c*(halo*.55+ring*.8)+mix(c,vec3(1.4),.55)*core*1.9)*h.z,1.);}`})
  const object = new THREE.Points(g, material); object.frustumCulled = false; object.renderOrder = 4; object.userData.lead = true; object.visible = false // as the lead, it is seen in both worlds of an opening
  const chase = createChase({camera, clear: (x, y, z) => water.clear?.(x, y, z) ?? 60}); const sparks = [], goal = {x: 0, y: 0, z: 0}; let on = 0, beat = 0, open = false, free = 0, rest = 99; const shown = {p: new THREE.Vector3(), q: new THREE.Quaternion()}
  return {
    object,
    step({t, dt, music, lead, steer}) {
      rest = steer ? 0 : rest + dt // the finger may be lifted for a moment and put down again
      const holds = !reduced && rest < 2.5 && (water.free ?? 0) > .9 && !water.dive?.active && !water.plane?.active && !water.door?.stage && !water.portal?.lead, P = lead.position, V = lead.velocity
      if (holds && !rules.on) { const v = V.length(); if (!chase.k) chase.begin(camera, V); rules.begin(P, v > .3 ? {x: V.x / v, y: V.y / v, z: V.z / v} : lead.forward) } else if (!holds && rules.on) rules.end()
      on = clamp(on + (holds ? dt * 1.5 : -dt * .35)); free = holds ? 0 : free + dt; if (free > 4 && rules.string.length && Math.floor(free * 6) !== Math.floor((free - dt) * 6)) rules.string.pop() // let go, they leave one after another
      if (on || rules.string.length) { rules.step(dt, t, water.beats ?? [], P, V) }
      if (holds || chase.k) { const w = chase.step(dt, holds, P, V, rules.trail, rules.ahead(PAST, goal)); if (w && !(water.dive?.k > 0) && !water.door?.stage) { camera.position.lerp(chase.at, w); camera.quaternion.slerp(chase.q, w); camera.updateMatrixWorld(); water.behind = w > .5 ? chase.q : undefined } else water.behind = undefined }
      if (chase.k && !water.door?.stage) { shown.p.copy(camera.position); shown.q.copy(camera.quaternion); water.shown = shown } else water.shown = undefined
      water.haste = 1 + on * (1.1 + .9 * smooth(0, 24, rules.string.length)); beat = music.beat ? 1 : beat * Math.exp(-dt * 6)
      const opens = music.release > .05; if (opens && !open && rules.string.length) { info.burst = rules.string.length; const all = rules.burst(), each = Math.max(3, Math.min(14, Math.floor(SPARKS / all.length))); for (const p of all) for (let i = 0; i < each && sparks.length < SPARKS; i++) { const y = own() * 2 - 1, w = own() * 6.283, f = 3 + own() * (5 + all.length * .16), r = Math.sqrt(1 - y * y); sparks.push({x: p.x, y: p.y, z: p.z, u: Math.cos(w) * r * f, v: y * f + 1.5, w: Math.sin(w) * r * f, age: -own() * .25, life: 1.6 + own() * 2.2, warm: own()}) } } open = opens
      for (let i = sparks.length - 1; i >= 0; i--) { const q = sparks[i], e = Math.exp(-dt * 1.5); q.age += dt; if (q.age > q.life) { sparks.splice(i, 1); continue } if (q.age < 0) continue; q.u *= e; q.v = q.v * e + .12 * dt; q.w *= e; q.x += q.u * dt; q.y += q.v * dt; q.z += q.w * dt }
      Object.assign(info, {on, string: rules.string.length, best: rules.best, met: rules.met, missed: rules.missed})
    },
    draw({t}) {
      let n = 0; const put = (p, size, warm, light, ring) => { if (n >= most) return; at[n * 3] = p.x; at[n * 3 + 1] = p.y; at[n * 3 + 2] = p.z; how[n * 4] = size; how[n * 4 + 1] = warm; how[n * 4 + 2] = light; how[n * 4 + 3] = ring; n++ }
      for (const l of rules.lights) { const due = l.t - t; put(l, 1.5 + .5 * smooth(1, 0, due), smooth(1.6, 0, due), l.k * (.55 + .75 * smooth(1.8, 0, due)) * on, smooth(2.2, .4, due)) } // it warms as its beat comes near
      rules.string.forEach((p, i) => put(p, .62 + .34 * beat * Math.max(0, 1 - i * .04), .75, (.7 + 1.1 * beat * Math.exp(-i * .07)) * Math.min(1, p.age * 4), 0))
      for (const q of sparks) if (q.age > 0) { const k = q.age / q.life; put(q, .34 * (1 - k * .5), q.warm, 1.5 * (1 - k) * (1 - k), 0) }
      tall.value = renderer.domElement.height; object.visible = n > 0; g.setDrawRange(0, n); g.attributes.position.needsUpdate = g.attributes.how.needsUpdate = n > 0
    },
    dispose() { g.dispose(); material.dispose(); delete water.pearls; delete water.behind; delete water.shown },
  }
}
