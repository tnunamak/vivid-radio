// The other animals: schools, small parties at right and wrong sizes, drifters, and the great ones.
// frame.life decides how many are awake and how near they come. They arrive out of the haze or out of the floating worlds and leave the
// same way. Nothing here knows a floor or a level: places are given as (right, up, beyond the lead) of a slowly following view.
import * as kinds from "./life-kinds.js"
import {createSchool} from "./life-school.js"
import {createParties} from "./life-reef.js"
import {createDrifters} from "./life-drift.js"
import {createGiant, spare as greatSpare} from "./life-giant.js"
import {createHost, spare as hostSpare} from "./life-host.js"
import {dreams} from "./life-dream.js"

export function create(ctx) {
  const {THREE, quality: q, random} = ctx, object = new THREE.Group(), many = x => Math.max(1, Math.round(x * (q.amount < 1 ? .7 : 1))), fine = q.detail > .8, segments = fine ? [12, 10] : [8, 7]
  const flip = () => random() < .5 ? 1 : -1, mix = (a, b) => a + (b - a) * random()
  // a wandering loop that keeps mostly to the far side of the lead, at every height, and sometimes comes between
  const loop = (n, reach, high, near, deep) => { const s = flip(), tilt = mix(-.9, .9), lift = random() * 6.28; return Array.from({length: n}, (_, i) => { const a = i / n * Math.PI * 2, r = mix(.75, 1.2); return [s * Math.cos(a) * reach * r, high * (Math.sin(a * 2 + lift) * .7 + Math.sin(a + tilt * 3) * .7), near + (deep - near) * (.5 + .5 * Math.sin(a + tilt)) * r] }) }
  const away = () => { const a = random() * 6.28, h = mix(-20, 20); return [Math.cos(a) * 30, h, Math.abs(Math.sin(a)) * 24 + 12] }
  const mood = () => { const s = [2, 1, 3]; for (let i = 2; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]] } return s.filter(k => k !== 2) }
  const stage = {free: 14 + 20 * random(), who: null, meet: null, beasts: ctx.water.beasts = []} // only one school at a time makes a great shape, or goes to meet the lead
  const schools = [
    createSchool(ctx, {...kinds.ember, count: many(1500), shy: 1.9, dims: [2.6, 1.6, 1.8], clear: 2, size: .15, segments, at: .52, phase: random(), pace: 1.5, home: away(), stage, forms: mood(), mill: mix(1.5, 2.1), great: mix(5, 6.5), loop: loop(8, 7, 3.6, 4, 12)}),
  ]
  const glow = {uBurst: {value: 0}, uWas: {value: 0}}, extra = hostSpare(q); for (const k in greatSpare) extra[k] = (extra[k] ?? 0) + greatSpare[k]
  const small = createParties(ctx, glow, extra), drift = createDrifters(ctx), great = createGiant(ctx), host = createHost(ctx, dreams), all = [...schools, small, drift, great] // the great ones stay last
  small.more.push(host.list, great.list); for (const s of all) object.add(s.object)
  const view = {R: new THREE.Vector3(1, 0, 0), U: new THREE.Vector3(0, 1, 0), B: null, A: new THREE.Vector3(), wide: 1}, to = new THREE.Vector3(), up = new THREE.Vector3()
  object.userData.once = true; object.userData.life = all; object.userData.host = host
  // The cast. One small party near, one great body in the middle distance when it has its turn (garden-turn.js), never more than one of each kind of size; a school or
  // two far off; and the host, whose number follows water.burst and the dial. water.opening tells which ones a song begins with.
  // After the song's greatest release the ear rests: crowd falls under .2, the nearest stays, the others go, nobody arrives.
  const cast = {cues: null, opening: null, turn: 0, swap: 0, main: -99, hush: false, one: null, far: .5, back: 0}
  const nearest = L => { let best = 24, one = null; const at = (thing, p) => { const d = p.distanceTo(L); if (d < best) { best = d; one = thing } }
    small.parties.forEach(p => { if (p.on) at(p, p.fish[0].pos) }); return great.whale.out || great.rays.out ? great : one }
  const choose = frame => {
    const {dt, life, t} = frame, crowd = ctx.water.stage?.crowd ?? .5, b = ctx.water.burst ?? frame.music.release, bold = Math.min(1, Math.max(-1, ctx.water.bold ?? 0)), song = ctx.water.cues !== cast.cues
    if (song || (ctx.water.opening ?? 0) !== cast.opening) { cast.cues = ctx.water.cues; cast.opening = ctx.water.opening ?? 0; cast.turn = Math.abs(cast.opening) * 2; cast.swap = 24 + 10 * random(); if (Math.abs(cast.opening) % 3 === 1) cast.come = true }
    for (const c of cast.cues ?? []) if (c.size > .999 && c.t > t - dt && c.t <= t) cast.main = t
    // the director casts the picture: with cast.host low nothing of mine is near or in the middle, and what is there goes away
    const h = Math.min(1, Math.max(0, ctx.water.cast?.host ?? 1)); cast.low = h < (cast.low ? .38 : .3); host.part = h; host.room += ((crowd < .25 ? 9 : 0) - host.room) * dt * .5
    // on the last minute of the way to a place its own pieces lead her there (way-heralds.js): the others make room, and nobody new comes
    const led = ctx.water.night?.goal?.left < 60; cast.led = (cast.led ?? 0) + ((led ? 1 : 0) - (cast.led ?? 0)) * Math.min(1, dt * .25)
    const after = t - cast.main, hush = after > 3 && after < 24 && crowd < (cast.hush ? .25 : .2), sleep = life < .03
    if (hush && !cast.hush) cast.one = nearest(frame.lead.position); if (cast.hush && !hush) cast.back = 5; cast.hush = hush; cast.back = Math.max(0, cast.back - dt)
    great.hold = hush || sleep || cast.low; great.leave = cast.low; drift.rest = hush || cast.low; if (cast.come && !great.hold) { cast.come = false; great.whale.come() } drift.dry = false; glow.uBurst.value = b; cast.far += (Math.max(0, Math.min(1, (hush ? .22 : .40 + .75 * b) * (.75 + .45 * bold))) - cast.far) * dt * (hush ? .5 : 2.5); if (t < .1) cast.far = .5 * (.75 + .45 * bold); host.want = cast.far * (.12 + .88 * h) * (1 - .75 * cast.led); host.led = cast.led
    if (hush) { schools.forEach(s => { s.hurry = true; s.on = false }); small.parties.forEach(p => { p.on = cast.one === p && !cast.low }); return }
    cast.swap -= dt; if (cast.swap <= 0) { cast.swap = 24 + 16 * random(); cast.turn++ }
    const T = cast.turn, kinds = small.kinds.length, big = small.kinds[(T * 2 + 1) % kinds].name === "petal" ? (T * 2 + 2) % kinds : (T * 2 + 1) % kinds, // a blossom is never the great one: flat and large it is a star
      passing = ctx.water.passing = great.whale.out || great.rays.out, more = b > .5 && !passing && bold > -.5 && !cast.back && !led
    small.parties.forEach((p, i) => { const k = Math.floor(i / 3); p.on = !sleep && !cast.low && (i % 3 === 2 ? !passing && ctx.water.turn?.kind === "creature" && !cast.back && k === big : i % 3 === T % 2 ? k === (T * 2 + 3) % kinds : more && k === (T * 2 + 4) % kinds) })
    // the swarm of torn silk is for the loud: called by a burst, a while after the song began, soon gone, and never while a wonder arrives
    const wonder = (ctx.water.stage?.id ?? -1) !== -1 && (ctx.water.stage.focus === "wonder" || ctx.water.stage.focus === "meet"), off = sleep || cast.back || wonder || cast.low || led
    cast.swarm = off ? 0 : b > .5 && (frame.songAge ?? t) > 15 && bold > -.5 ? 11 : Math.max(0, (cast.swarm ?? 0) - dt); schools.forEach(s => { s.hurry = wonder || cast.low || led; s.on = cast.swarm > 0 })
  }
  // When the world falls to another place the lens is there from one step to the next. The company goes with it: each keeps its place in the picture,
  // and swims on from there. It asks the lens, which follows a step after the lead.
  const eye = new THREE.Vector3(), turned = new THREE.Quaternion(), turn = new THREE.Quaternion()
  const along = ({position, quaternion}) => {
    if (!host.company || position.distanceTo(eye) < 20) return
    turn.copy(quaternion).multiply(turned.invert())
    for (const f of host.company) { for (const p of [f.pos, f.star.last]) p.sub(eye).applyQuaternion(turn).add(position); f.dir.applyQuaternion(turn); f.vel.applyQuaternion(turn) }
  }
  const was = [] // the light spreads: far ones follow the near ones by a third of a second
  return {
    object,
    step(frame) {
      const {camera, lead, dt} = frame; along(camera); to.set(0, 0, -1).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion)
      view.wide = Math.min(1, Math.max(.42, camera.aspect / 1.6)) // a tall screen sees less to the sides
      if (!view.B) { view.B = to.clone(); view.U.copy(up) } else { view.B.addScaledVector(to.sub(view.B), dt * 1.4).normalize(); view.U.addScaledVector(up.sub(view.U), dt * 1.4) }
      view.U.addScaledVector(view.B, -view.U.dot(view.B)).normalize(); view.R.crossVectors(view.B, view.U)
      to.copy(lead.position).sub(camera.position).normalize().add(view.B).normalize(); if (!view.A.lengthSq()) view.A.copy(to); view.A.addScaledVector(to.sub(view.A), dt * 1.4).normalize() // from the lens, past the lead, half way to the middle of the picture
      choose(frame); was.push(glow.uBurst.value); if (was.length > 20) was.shift(); glow.uWas.value = was[0]; view.whale = great.whale; for (const s of all) s.step(frame, view); host.step(frame, view)
      const B = stage.beasts, W = great.whale, Y = great.rays; B.length = 0; if (W.out) for (const x of [7, 1, -6]) B.push({x: W.pos.x + W.dir.x * x, y: W.pos.y + W.dir.y * x, z: W.pos.z + W.dir.z * x, r: x < -5 ? 2 : 3.2}); if (Y.out) B.push({x: Y.pos.x, y: Y.pos.y, z: Y.pos.z, r: 2.6})
      eye.copy(camera.position); turned.copy(camera.quaternion)
    },
    draw(frame) { great.draw(frame); for (const s of all) if (s !== great) s.draw(frame) },
    dispose() { for (const s of all) s.dispose() },
  }
}
