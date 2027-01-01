// The echo sea (public/sea/echo.js): the fifth rare world, seen only by the echoes of the song. By the same rules as the drawing, the glass, the cloth and the paper.
import test from "node:test"
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {registerHooks} from "node:module"
import {readFileSync} from "node:fs"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createEcho, ECHOES, echoGLSL, SHELLS, GAP, RUNS, FILLS, SKINS, THIN, FORMS, radiusAt} = await import("../public/sea/echo.js"), {createInk, inkGLSL, PAPERS, REST, ODDS} = await import("../public/sea/ink.js"), {createGlass, GLASSES, glassGLSL} = await import("../public/sea/glass.js"), {createWoven, WEAVES, wovenGLSL} = await import("../public/sea/woven.js"), {createPaper, PAPERSETS, paperGLSL} = await import("../public/sea/paper.js"), {createGate} = await import("../public/sea/portal-gate.js"), {createPost} = await import("../public/sea/post.js"), {createAlmanac} = await import("../public/sea/almanac.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js"), portal = await import("../public/sea/portal.js")
hooks.deregister()
const quiet = {kick: .5, hitKick: 0, hitSnare: 0, level: .6, release: 0, beat: false}, source = name => readFileSync(new URL("../public/sea/" + name, import.meta.url), "utf8"), DT = 1 / 60
const post = () => createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5})
const bench = (water = {}, extra = {}) => { const p = post(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220); return {post: p, water, echo: createEcho({THREE, water, post: p, camera, ...extra}, createGate(THREE)), lead: {position: new THREE.Vector3(3, 0, 0)}} }
const count = (text, what) => (text.match(what) || []).length
const dotReads = glsl => count(glsl, /echoDeep\(/g) - 1 + count(glsl, /textureLod\(a,/g) + count(glsl, /texelFetch\(uShown/g)
const KEPT = /\b(?:float|vec[234]|int|bool|mat3)\s+(?:[\w.=()*+\-/,]*,)?(cast|input|output|half|fixed|sample|filter|common|partition|active|noise|template|this|union|using|goto|inline|long|short|double|smooth|flat|patch|resource|shared)\b/
const falling = glsl => [...glsl.matchAll(/smoothstep\((-?[\d.]+),(-?[\d.]+),/g)].filter(m => +m[1] >= +m[2]).map(m => m[0])
// Plays a song: every = seconds between two heartbeats, snare = seconds between two snares. look() after each step.
const play = (b, seconds, {every = .5, snare = 0, power = 1, loud = 1, still = false} = {}, look = () => {}) => { const heart = b.water.heart ??= {count: 0, pulse: 0, power}; b.water.loud = loud; heart.power = power
  for (let n = 0; n < seconds * 60; n++) { const t = n * DT, on = p => p && !still && Math.floor((t + 1e-6) / p) !== Math.floor((t - DT + 1e-6) / p); if (on(every)) heart.count++; b.echo.step({dt: DT, lead: b.lead, music: {...quiet, level: loud, hitSnare: on(snare) ? 1 : 0}}, false); look(t) } }
const alive = b => b.echo.uniforms.uEchoHow.value.filter(h => h.x > 0).length

test("an echo costs no more reads a dot than the glass, and each says its level", () => {
  assert.equal(dotReads(echoGLSL), 7); assert.ok(dotReads(echoGLSL + "float x(vec2 w){return echoDeep(w);}") > 7, "a greedier one is counted")
  assert.doesNotMatch(echoGLSL, /texture2D\(|dFdx|dFdy|fwidth/, "after an early return every read must say its level")
})
test("no word that GLSL keeps, no smoothstep that falls, no comment that swallows code", () => {
  assert.doesNotMatch(echoGLSL, KEPT); assert.deepEqual(falling(echoGLSL), []); const swallows = glsl => glsl.split("\n").filter(l => /\S.*\/\//.test(l) && /[;{}]/.test(l.slice(l.indexOf("//"))))
  assert.deepEqual(swallows(echoGLSL), []); assert.equal(swallows("float a=1.; // half; float b=2.;").length, 1); assert.equal(falling("smoothstep(.4,.1,x)").length, 1); assert.match("float half=1.", KEPT)
})
test("the four older worlds keep their shader text to the byte", () => {
  const sum = text => createHash("sha256").update(text).digest("hex").slice(0, 16), was = {ink: "5772055ff844d1f8", glass: "7408c2df002d7566", woven: "4843caf74cdbab02", paper: "4b1868f144c8ad30"}
  for (const [name, text] of Object.entries({ink: inkGLSL, glass: glassGLSL, woven: wovenGLSL, paper: paperGLSL})) { assert.equal(sum(text), was[name], name); assert.notEqual(sum(text + " "), was[name]) }
})
test("nothing of it costs anything while there is none; it floods out and back", () => {
  const {post, echo, lead} = bench(); echo.draw(false); assert.equal(post.drawing, null); echo.draw(true); assert.equal(post.drawing, echo.material)
  echo.flood({x: 0, y: 0, z: 0}); let n = 0; while (echo.run) { echo.step({dt: DT, music: quiet, lead}, false); n++ } assert.ok(n > 150 && n < 420, n + " steps"); assert.equal(echo.world, 1)
  echo.flood(lead.position); while (echo.run) echo.step({dt: DT, music: quiet, lead}, false); assert.equal(echo.world, 0); echo.draw(false); assert.equal(post.drawing, null); echo.dispose()
})
test("no dot is without a colour: every root is taken of something that is not below nothing", () => {
  // The way through the middle of a shell passes the lead itself. There rounding makes the square of the distance a little less than 0, and its root is no number: a black dot.
  const roots = glsl => [...glsl.matchAll(/sqrt\((\w+)\)/g)].map(m => m[1]), safe = glsl => roots(glsl).every(x => glsl.includes(x + "=max(") || glsl.includes(x + "=clamp(") || glsl.includes(x + ">0.?sqrt(" + x)); assert.ok(roots(echoGLSL).length >= 2); assert.ok(safe(echoGLSL))
  assert.ok(!safe(echoGLSL.replace("q=max(dot(y,y)-b*b,0.)", "q=dot(y,y)-b*b")), "as it first was"); assert.match(echoGLSL, /return out_\/\(1\.\+max\(max\(out_\.r,max\(out_\.g,out_\.b\)\)-1\.,0\.\)\*\.5\); }/, "and none is brighter than the last buffer holds")
})
test("a beat sends a shell out from where the lead was, always outwards; the last beats stand one behind the other", () => {
  const b = bench(), at = b.echo.uniforms.uEchoAt.value; let last = 0; play(b, .45, {every: 9, still: false}); b.water.heart.count++; b.echo.step({dt: DT, lead: b.lead, music: quiet}, false)
  assert.deepEqual(at[0].toArray().slice(0, 3), [3, 0, 0]); b.lead.position.set(50, 0, 0)
  for (let n = 0; n < 60; n++) { b.echo.step({dt: DT, lead: b.lead, music: quiet}, false); assert.ok(at[0].w > last, "outwards"); last = at[0].w } assert.equal(at[0].x, 3, "it stays where it began")
  assert.ok(Math.abs(at[0].w - radiusAt(60 * DT)) < .01); play(b, 6, {every: .5}); const far = at.filter((_, i) => b.echo.uniforms.uEchoHow.value[i].x > 0).map(a => a.w); assert.ok(far.length >= 4, far.join()); assert.deepEqual(far, [...far].sort((x, y) => x - y))
})
test("a kick is broad and a snare thin; louder goes further and brighter", () => {
  const first = song => { const b = bench(); let got = null; play(b, 1.4, song, () => { const h = b.echo.uniforms.uEchoHow.value[0]; if (h.x > (got?.x ?? 0)) got = h.clone() }); return got }
  const kick = first({every: 1, loud: 1}), snare = first({every: 0, snare: 1, loud: 1}), soft = first({every: 1, loud: .16, power: .3}); assert.ok(kick.y > 2 * snare.y, "broad and thin"); assert.ok(kick.x > snare.x)
  assert.ok(kick.x > 1.2 * soft.x, "brighter"); assert.ok(1 / kick.z > 1.5 / soft.z, "further"); assert.ok(soft.x > .4, "a soft song is still seen")
})
test("in silence one last shell stands round the lead and glows slowly, and it goes on its way when there is sound again", () => {
  const b = bench(), {uEchoAt: at, uEchoHow: how, uEchoHush: hush} = b.echo.uniforms, silent = {still: true, loud: 0}; play(b, 3, {every: .5}); assert.ok(alive(b) > 2); play(b, 14, silent); assert.equal(alive(b), 1)
  const wide = [], glow = []; b.lead.position.set(20, 0, 0); play(b, 12, silent, () => { wide.push(at.value[0].w); glow.push(how.value[0].x) })
  assert.ok(Math.max(...wide) - Math.min(...wide) < .1, "it stands"); assert.ok(wide[0] > 15 && wide[0] < 40, "round the lead, near enough to be seen: " + wide[0]); assert.ok(at.value[0].x > 19, "it stays with the lead")
  assert.ok(Math.min(...glow) > .25 && Math.max(...glow) > 1.3 * Math.min(...glow), "it glows"); assert.ok(Math.max(...glow.slice(1).map((x, i) => Math.abs(x - glow[i]))) < .01, "slowly"); const dark = hush.value; assert.equal(alive(b), 1, "and no other is sent")
  const kept = b.echo.shells[0], from = at.value[0].w; play(b, 1, {every: .5, loud: 0}); assert.equal(alive(b), 1, "a heart without a song sends nothing"); play(b, .4, {every: 9, loud: .3}); assert.ok(at.value[b.echo.shells.indexOf(kept)].w > from + 8, "off it goes")
  { const calm = bench({}, {reduced: true}); play(calm, 5, {every: .5, loud: 1}); assert.ok(calm.echo.uniforms.uEchoHush.value < .02, "nor with reduced motion") }
  play(b, 5, {every: .8, loud: .3}); assert.ok(hush.value > 1.5 * dark, "quiet music has more light than silence"); play(b, 5, {every: .5, loud: 1}); assert.ok(hush.value < .02, "and a loud song needs none of that")
})
// What lights a broad part of the picture at one place, as in the shader: the wide light and the bright front of the shells, the lines averaged over the
// part they fill, a release, the soap skins, the page that goes by and the edge of the flood. In the light that a screen gives off (0..1), for a pale form in the brightest night.
const PALE = .7, HUE = .72, LINES = .35, edge = x => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k) }
const rimOf = (w, off) => (1 - edge(Math.abs(off) / (14 + w * .3))) * Math.min(w * .035, 1) // of a page
const lightAt = (u, F) => { let lit = 0, crest = 0, tint = 0, plate = 0; const far = v => Math.hypot(F.x - v.x, F.y - v.y, F.z - v.z), fill = u.uEchoFill.value, hush = u.uEchoHush.value
  for (const [i, h] of u.uEchoHow.value.entries()) if (h.x > 0) { const a = u.uEchoAt.value[i], r = far(a), s = a.w - r, k = Math.max(-9, Math.min(9, s / (h.y * (1 + r * .03)))), left = Math.max(1 - r * h.z * .36, 0) ** 2 * h.x, top = Math.max(1 - k * k * .3, 0) ** 2, tail = s > 0 ? Math.exp(-s / (15 + r * .16)) : 0, broad = h.y > 2
    if (broad) { lit += left * Math.max(tail, top); crest += left * top } tint += left * top; plate += Math.floor(Math.floor(Math.abs(h.w)) / 16) / 63 }
  assert.ok(plate < 1.001, "one soap skin at most, shared"); lit = 1 - Math.exp(-lit * 1.35); crest = Math.min(crest, 1.2); const l = PALE, power = Math.max(.38 + .6 * fill, lit), page = u.uEchoPage.value, hot = page.w > 0 ? rimOf(page.w, page.w - far(page)) : 0
  let y = l * l * .34 + PALE * (.06 + .95 * l * (1 - .55 * l)) * (.7 * lit + .42 * crest + .4 * fill) + (PALE * (.75 + .5 * l) + .1 * lit) * LINES * power * 1.15 + HUE * tint * (crest * .12 + .7 * LINES) + HUE * plate * .33 * hush + PALE * Math.sqrt(l) * .3 * hush + HUE * hot * (.05 + .25 * LINES)
  y /= 1 + Math.max(y - 1, 0) * .5; const from = u.uEchoFrom.value, way = from.w > 0 ? (from.w - far(from)) / (.4 + from.w * .03) : -1, there = u.uEchoWorld.value, m = there + (1 - 2 * there) * edge(way), rim = way > 0 && way < 1 ? 4 * way * (1 - way) : 0
  return (y * m + .45 * (1 - m)) * (1 - rim * .55) + HUE * rim * .55 }
// The most rises of a tenth within any second (59 steps apart at the most), each after a fall of a tenth.
const mostRises = light => { let low = light[0], high = low, up = 0, most = 0; const rises = []; for (const [i, x] of light.entries()) { low = Math.min(low, x); high = Math.max(high, x); if (up <= 0 && x - low >= .1) { rises.push(i); up = 1; high = x } else if (up >= 0 && high - x >= .1) { up = -1; low = x } } for (const i of rises) most = Math.max(most, rises.filter(j => j >= i && j < i + 60).length); return most }
// A ride over a song: the lead at a speed (m/s) towards places on the way, beside it and behind it; some stand in the world, some come against it as fast as it swims, as what a lens sees in one spot may.
const ride = ({speed = 0, every = .42, first = .01, seconds = 9, snare = 0, loud = 1, burst = () => 0, dive = 0, choice = 0, flood = 0, extra = {}}) => { const b = bench({burst: 0, heart: {count: 0, pulse: 0, power: 1}, loud}, extra), u = b.echo.uniforms, P = b.lead.position.set(0, 0, 0); b.echo.world = u.uEchoWorld.value = 1; u.uEchoFrom.value.w = u.uEchoPage.value.w = 0; b.echo.step({dt: DT, lead: b.lead, music: {...quiet, level: loud}}, false)
  const places = [[6, 0], [20, 3], [50, 0], [90, 0], [-20, 0], [-60, 0], [0, 30], [50, 0, 1], [120, 4, 1]].map(([x, y, comes]) => ({F: {x, y, z: 0}, comes, light: []})); let beat = first, snap = snare / 2
  for (let n = 1; n < seconds * 60; n++) { const t = n * DT; P.x += speed * DT; b.water.burst = burst(t); if (t >= beat) { b.water.heart.count++; beat += every } const hit = snare && t >= snap; if (hit) snap += snare
    if (dive && n % Math.round(dive * 60) === 0) { b.echo.leapt(); P.x += 300; for (const p of places) p.F.x += 300 } if (choice && n % Math.round(choice * 60) === 0) b.echo.choose(ECHOES[n % 3]); if (flood && n === Math.round(flood * 60)) b.echo.flood(P)
    b.echo.step({dt: DT, lead: b.lead, music: {...quiet, level: loud, hitSnare: hit ? 1 : 0}}, false); u.uEchoWorld.value = b.echo.world; for (const p of places) { if (p.comes) p.F.x -= speed * DT; p.light.push(lightAt(u, p.F)) } }
  return Math.max(...places.map(p => mostRises(p.light))) }
const SPEEDS = [0, 5, 9, 20, -5, -9, -20], BEATS = Array.from({length: 11}, (_, i) => .3 + i * .03) // 20 m/s: faster than anybody can swim with help (16.8 seen; director.js: .25 + 9.5 * 1.7, an eighth more when bold)
test("it does not flash: two broad shells reach every place far enough apart, whatever the song and the ride do", () => {
  // Shown on the births alone, for any place: the ring in the world, nothing of the light.
  let least = 9, sent = 0; for (const speed of SPEEDS) for (const every of [...BEATS, .125]) { const b = bench({heart: {count: 0, pulse: 0, power: 1}, loud: 1}), P = b.lead.position.set(0, 0, 0), births = []; let was = null, t = 0
    for (let n = 0; n < 900; n++) { t += DT; const v = speed * (n % 300 < 200 ? 1 : -1); P.x += v * DT; if (Math.floor(t / every) !== Math.floor((t - DT) / every)) b.water.heart.count++; b.echo.step({dt: DT, lead: b.lead, music: {...quiet, level: 1, hitSnare: n % 23 ? 0 : 1}}, false); const now = b.echo.shells[0]; if (now.broad && now.age === 0) births.push({t, x: b.echo.uniforms.uEchoAt.value[0].x}); was = now }
    const ageAt = r => { let lo = 0, hi = 20; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (radiusAt(m) < r) lo = m; else hi = m } return lo }; sent += births.length
    for (let i = 1; i < births.length; i++) for (const far of [-150, -40, -5, 5, 40, 150]) { const F = births[i].x + far; least = Math.min(least, births[i].t + ageAt(Math.abs(far)) - births[i - 1].t - ageAt(Math.abs(F - births[i - 1].x))) } }
  assert.ok(sent > 500); assert.ok(least >= GAP - 2 * DT, "the closest two came " + least + " s apart"); assert.ok(GAP / (1 + 20 / RUNS) >= 1 / 3 - 1e-9, "and a lens that rushes against them meets no more than three a second"); assert.ok(radiusAt(.5) - radiusAt(0) >= RUNS * .5, "none runs slower than that")
})
test("all that lights a broad part together rises no more than three times a second, at any speed, beat, release, dive or choice", () => {
  assert.match(echoGLSL, /broad=h\.y>2\.\?left:0\.; lit\+=broad\*max\(tail,top\); crest\+=broad\*top; tint\+=hue\*left\*top;/); assert.match(echoGLSL, /\(\(\.70\*lit\+\.42\*crest\)\+\.40\*uEchoFill\)/); assert.match(echoGLSL, /skinned\*smoothstep\(3\.,24\.,L\)/); assert.match(echoGLSL, /\*hot\*\(\.05\+\.25\*drawn\)/); assert.match(echoGLSL, /strung\([^;]*\(h\.y>2\.\?\.035:0\.\)\)/)
  let most = 0, usual = 0; const check = song => { const n = ride(song); most = Math.max(most, n); assert.ok(n <= 3, n + " rises in a second: " + JSON.stringify({...song, burst: !!song.burst})); return n }
  for (const speed of SPEEDS) for (const every of BEATS) { usual = Math.max(usual, check({speed, every, snare: every * 1.5})); check({speed, every, first: .2, loud: .2, snare: every}) }
  const twice = t => Math.max(0, 1 - Math.abs(t % 3 - .5) * 3, 1 - Math.abs(t % 3 - 1.3) * 3), sudden = t => t % .5 < .25 ? 1 : 0
  for (const speed of [0, 9, 20, -9]) for (const every of [.36, .42, .5]) { for (const burst of [twice, sudden]) for (const extra of [{}, {reduced: true}]) check({speed, every, burst, extra}); for (const dive of [.4, .7, 1.1, 2.3]) check({speed, every, dive, burst: twice}); for (const choice of [.3, .8, 1.7]) check({speed, every, choice, burst: twice}); for (const flood of [2, 2.2, 2.45]) check({speed, every, flood, burst: twice}) }
  assert.ok(usual >= 1 && most >= 2, "and it is not dark: " + [usual, most])
  assert.match(echoGLSL, /left\*=fall\?0\.:left\*h\.x;/, "a dive lands in the light that was seen from above")
  // What needs no arrival cannot make a tenth between two of them.
  const slow = (b, name, steps) => { const l = []; play(b, steps, {every: .4}, () => l.push(name(b))); let most = 0; for (let i = 20; i < l.length; i++) most = Math.max(most, l[i] - l[i - 20]); return most }, c = bench({burst: 1})
  assert.ok(slow(c, b => b.echo.uniforms.uEchoFill.value, 3) <= FILLS / 3 + 1e-6); assert.ok(SKINS / 3 * .33 * HUE < .1 && FILLS / 3 * (PALE * .4 * .47 + .6 * PALE * 1.1 * LINES * 1.15) < .1)
})
test("a shell that has stood through a silence counts from where it is; a flood has fewer; a short release still gets its height", () => {
  const b = bench({heart: {count: 0, pulse: 0, power: 1}, loud: 0}), at = b.echo.uniforms.uEchoAt.value, ride = () => { b.lead.position.x += 9 * DT }; play(b, 8, {still: true, loud: 0}, ride); const stood = b.echo.shells.find(r => r.age >= 0); let next = null
  play(b, 2, {every: .1, loud: 1}, () => { ride(); const r = b.echo.shells[0]; if (next === null && r.broad && r.age === 0) next = stood.age - Math.abs(at[b.echo.shells.indexOf(stood)].x - at[0].x) / RUNS }); assert.ok(next >= GAP - 2 * DT && next < GAP + .15, "" + next)
  const c = bench({heart: {count: 0, pulse: 0, power: 1}, loud: 1}), births = []; c.echo.flood({x: 0, y: 0, z: 0}); play(c, 3, {every: .1}, t => { if (c.echo.shells[0].broad && c.echo.shells[0].age === 0) births.push(t) }); assert.ok(c.echo.run > 0 && births.length >= 3); for (let i = 1; i < births.length; i++) assert.ok(births[i] - births[i - 1] >= GAP * 1.5 - DT)
  const e = bench({heart: {count: 0, pulse: 0, power: 1}, loud: 1}); play(e, 3); e.echo.leapt(); play(e, .1, {still: true}); e.lead.position.x += 400; let soon = 0; play(e, 1.2, {every: .1}, t => { if (!soon && e.echo.shells[0].broad) soon = t }); assert.ok(soon > GAP - .15 && soon < GAP + .15, "half a second after a dive, however far it went: " + soon)
  const d = bench({burst: 1}); play(d, .4); d.water.burst = 0; let top = 0; play(d, 2, {}, () => { top = Math.max(top, d.echo.uniforms.uEchoFill.value) }); assert.ok(top > .4, "it rises on after the music let go: " + top)
})
test("the rim of a page rises over three tenths of a second or more, at every place, also for a lens that comes to meet it", () => {
  assert.match(echoGLSL, /hot=uEchoPage\.w>0\.\?\(1\.-smoothstep\(0\.,14\.\+uEchoPage\.w\*\.3,abs\(edge\)\)\)\*min\(uEchoPage\.w\*\.035,1\.\):0\.,/)
  for (const far of [0, 3, 10, 30, 80, 150]) for (const meets of [0, 20]) { let w = .5, F = far, was = 0, from = null, top = 0, t = 0, whole = 0; for (; w < 330; t += DT) { w += DT * (24 + w * .5); F = Math.max(0, F - meets * DT); const x = rimOf(w, w - F); if (from === null && x > .02) from = t; if (x > top) { top = x; whole = t - from } was = x } assert.ok(whole >= .3 || top < .3, `${far} m, ${meets} m/s: ${whole.toFixed(2)} s`) }
})
test("whoever whirls the view round and round sees less light, softly back again; one look round hardly changes it", () => {
  const camera = new THREE.PerspectiveCamera(50, .55, .05, 220), echo = createEcho({THREE, water: {heart: {count: 0, pulse: 0, power: 1}, loud: 1, clear: () => near}, post: post(), camera}, createGate(THREE)), u = echo.uniforms, lead = {position: new THREE.Vector3()}; let yaw = 0, near = 60
  const turn = (seconds, speed) => { let least = 1, last = u.uEchoRest.value, most = 0; for (let n = 0; n < seconds * 60; n++) { yaw += speed(n) * DT; camera.position.set(8 * Math.sin(yaw), 0, 8 * Math.cos(yaw)); camera.rotation.set(0, yaw, 0); camera.updateMatrixWorld(); echo.step({dt: DT, lead, music: quiet}, false); echo.draw(true); least = Math.min(least, u.uEchoRest.value); most = Math.max(most, u.uEchoRest.value - last); last = u.uEchoRest.value } return {least, most} }
  assert.equal(turn(4, () => 1.5).least, 1, "a ride that turns"); assert.ok(turn(2, n => n < 24 ? 8 : 0).least > .85, "one look round"); turn(4, () => 0)
  assert.ok(turn(3, n => n % 24 < 6 ? 32 : 0).least < .35, "one way"); turn(4, () => 0); assert.ok(turn(3, n => (n % 48 < 24 ? 1 : -1) * (n % 24 < 6 ? 32 : 0)).least < .35, "to and fro"); const back = turn(5, () => 0); assert.ok(back.most < .03 && u.uEchoRest.value > .95); assert.match(echoGLSL, /echoing\(v,c,halo,d,W,mine,star\)\*uEchoRest/)
  const swim = (metres, speed) => { near = metres; let least = 1; for (let n = 0; n < 240; n++) { camera.position.x += speed * DT; camera.updateMatrixWorld(); echo.step({dt: DT, lead, music: quiet}, false); echo.draw(true); least = Math.min(least, u.uEchoRest.value) } return least }; turn(5, () => 0)
  assert.ok(swim(20, 17) > .99, "fast through open water"); assert.ok(swim(3, 4) > .99, "a usual ride close by a form"); assert.ok(swim(1.5, 13) < .35, "fast along a wall")
})
test("a fast song still shows every beat: a thin shell where no broad one may go", () => {
  const b = bench({heart: {count: 0, pulse: 0, power: 1}, loud: 1}); let births = 0, broad = 0; play(b, 8, {every: .42}, () => { const r = b.echo.shells[0]; if (r.age === 0) { births++; if (r.broad) broad++ } }); assert.ok(births >= 18, births + " shells for 19 beats"); assert.ok(broad >= 8 && broad <= 11, broad + " broad ones")
  const c = bench({heart: {count: 0, pulse: 0, power: 1}, loud: 1}); let all = 0; play(c, 8, {every: .6}, () => { const r = c.echo.shells[0]; if (r.age === 0 && r.broad) all++ }); assert.ok(all >= 12, "a hundred beats a minute: all broad")
})
test("however fast the song, no more than three broad shells a second, and none is cut off while it shines", () => {
  const b = bench(), how = b.echo.uniforms.uEchoHow.value, births = [], ends = []; let count = null, before = [], ring = null
  play(b, 12, {every: 1 / 8, snare: 1 / 5}, t => { const now = b.echo.shells.map((r, i) => ({r, x: how[i].x, y: how[i].y, age: r.age})); for (const s of now) if (s.age === 0 && s.y > 2) births.push(t)
    for (const s of before) if (s.x > 0 && !now.some(q => q.r === s.r && q.age > s.age)) ends.push(s.x); before = now })
  assert.ok(births.length > 10); for (const t of births) assert.ok(births.filter(x => x >= t && x < t + 1).length <= 3, "at " + t); assert.ok(GAP > 1 / 3)
  assert.ok(Math.max(0, ...ends) < .13, "the strongest that vanished had " + Math.max(0, ...ends)); assert.ok(THIN * (SHELLS - 1) > .9, "a shell lives long enough to be seen on its way")
})
test("the figure on a shell belongs to it for life, fades before it goes, and the next one is another", () => {
  const b = bench(), how = b.echo.uniforms.uEchoHow.value, forms = new Map(), films = new Map(); play(b, 8, {every: .53, snare: .21}, () => { for (const [i, r] of b.echo.shells.entries()) if (how[i].x > 0 && r.age >= 0) { assert.ok(r.skin <= r.left, "its soap skin goes as softly as it does"); const w = Math.abs(how[i].w), key = b.echo.shells[i], was = forms.get(key); if (was && r.age > was.age) { assert.equal(Math.floor(w) % 16, was.form); assert.ok(w % 1 <= was.film + 1e-6 && was.film - w % 1 < DT / THIN + 1e-6, "it does not jump") } forms.set(key, {form: Math.floor(w) % 16, film: w % 1, age: r.age}); films.set(i, w % 1) } })
  assert.ok(films.get(0) > .9 && films.get(3) < .004, "only the newest carry one"); for (let i = 0; i < FORMS.length; i++) assert.notEqual(FORMS[i], FORMS[(i + 1) % FORMS.length]); assert.match(echoGLSL, /code=floor\(abs\(h\.w\)\),form=mod\(code,16\.\)/); assert.match(echoGLSL, /fract\(abs\(h\.w\)\)>\.004/)
})
test("a release fills the place with light, softly; with reduced motion all of it is less", () => {
  const fill = (burst, extra) => { const b = bench({burst}, extra), l = []; play(b, 2, {still: true}, () => l.push(b.echo.uniforms.uEchoFill.value)); return l }, full = fill(1), rest = fill(.1), calm = fill(1, {reduced: true})
  assert.ok(full.at(-1) > .9); assert.ok(rest.at(-1) < .01); assert.ok(calm.at(-1) < .35); assert.ok(full[5] < .5, "not at once")
  const strong = extra => { const b = bench({}, extra); play(b, .8, {every: .5}); return Math.max(...b.echo.uniforms.uEchoHow.value.map(h => h.x)) }; assert.ok(strong({reduced: true}) < .4 * strong({}))
})
test("a dive leaves the shells behind, and the same song gives the same shells", () => {
  const b = bench(); play(b, 3); assert.ok(alive(b) > 2); b.echo.leapt(); assert.equal(alive(b), 0)
  // Another rare world comes, this one sleeps, and then it comes again: nothing of the first visit may be there, neither shells nor light nor the count of beats.
  const c = bench({burst: 1}); play(c, 5, {every: .37, snare: .6}); c.water.burst = 0; const {uEchoFill: fill, uEchoHush: hush, uEchoBeat: beat} = c.echo.uniforms; assert.ok(alive(c) > 2 && fill.value > .5); hush.value = 1; beat.value = 1
  c.water.heart.count += 40; c.echo.choose(ECHOES[0]); assert.equal(alive(c), 0); assert.deepEqual([fill.value, hush.value, beat.value], [0, 0, 0]); assert.ok(c.echo.shells.every(r => r.age < 0)); c.echo.step({dt: DT, lead: c.lead, music: quiet}, false); assert.equal(alive(c), 0, "a beat that was missed is not sent late")
  const fresh = bench(); fresh.water.heart = {count: 0, pulse: 0, power: 1}; fresh.echo.choose(ECHOES[0]); fresh.echo.step({dt: DT, lead: fresh.lead, music: quiet}, false); const strengths = b => { const l = []; play(b, 3, {every: .6, snare: .9}, () => l.push(b.echo.uniforms.uEchoHow.value.map(h => +Math.abs(h.x).toFixed(5)).join())); return l }; assert.deepEqual(strengths(c), strengths(fresh), "the light of its shells begins like the first time; only which figure and which light come next goes on")
  const run = () => { const b = bench(); play(b, 5, {every: .47, snare: .7}); return JSON.stringify([b.echo.uniforms.uEchoAt.value, b.echo.uniforms.uEchoHow.value]) }; assert.equal(run(), run()); assert.doesNotMatch(source("echo.js"), /Math\.random|Date\.now|performance\.now|ctx\.random/)
})
test("lines grow in between and never jump, and none is finer than three dots", () => {
  // As in the shader: coarse lines at whole sizes, finer ones half way between them with the strength "soon". Which lines are seen, and how strongly, just before and after the size changes?
  const m = echoGLSL.match(/soon=1\.-smoothstep\(0\.,(\.\d+),o-k\),size=exp2\(k\+1\.\)/), rows = echoGLSL.match(/log2\(one\*mix\(mix\((\d+)\.,(\d+)\.,smoothstep\(110\.,170\.,D\)\),(\d+)\.,step\(\.5,mine\)\)\)/), core = echoGLSL.match(/core=(\.\d+)\+/), soft = echoGLSL.match(/smoothstep\(core,core\+(\d\.\d)\+gone,x\)/); assert.ok(m && rows && core && soft)
  const lines = (o, end) => { const k = Math.floor(o), x = Math.min(1, (o - k) / end), soon = 1 - x * x * (3 - 2 * x), size = 2 ** (k + 1), seen = new Map(); for (let i = 0; i <= 64 / size; i++) { seen.set(i * size, 1); if (soon > .001) seen.set((i + .5) * size, soon) } return seen }
  const apart = end => { let most = 0; for (const o of [0, 1, 2]) { const a = lines(o - 1e-6, end), b = lines(o + 1e-6, end); for (const x of new Set([...a.keys(), ...b.keys()])) if (x <= 64) most = Math.max(most, Math.abs((a.get(x) ?? 0) - (b.get(x) ?? 0))) } return most }
  assert.ok(apart(+m[1]) < .01, "no line comes or goes at the change"); assert.ok(apart(3) > .2, "one that is not ready in time would")
  assert.ok(2 * (+core[1] + +soft[1] / 2) >= 3, "three dots wide at half its light"); assert.ok(Math.min(...rows.slice(1).map(Number)) >= 12, "and lines that face us stand four times as far apart")
  assert.match(echoGLSL, /mix\(max\(strung\([^;]*,mean,1\.-smoothstep\(4\.,9\.,gaps\)\)/, "closer than that they melt into an even glow")
  // How they swing must not jump at the change either: with the size doubled and the finer ones ready, the same swing as before.
  const wave = echoGLSL.match(/wave=dot\(Q,vec3\([^)]*\)\)\*1\.05\/size;.*\*mix\(sin\(wave\),sin\(2\.\*wave\),soon\);/); assert.ok(wave); const swing = (x, size, soon) => (1 - soon) * Math.sin(x / size) + soon * Math.sin(2 * x / size); for (let x = 0; x < 20; x += .7) assert.ok(Math.abs(swing(x, 4, 0) - swing(x, 8, 1)) < 1e-9)
})
test("four ways to echo take turns, each lying on the form", () => {
  const b = bench(), pages = new Set(); b.echo.flood(b.lead.position); play(b, 80, {every: .5}, () => pages.add(b.echo.uniforms.uEchoTick.value.y % 4)); assert.equal(pages.size, 4, [...pages].join()); assert.match(echoGLSL, /kind=mod\(cut,4\.\)/)
  for (const [n, what] of [[/if\(kind<\.5\)\{vec3 d=q-from/, "rings"], [/if\(kind<1\.5\)return/, "sheets"], [/if\(kind<2\.5\)\{/, "waves"], [/else \{ vec3 m1,m2/, "stars"]]) assert.match(echoGLSL, n, what)
})
test("a line that slides by is drawn as wide as it went, but not on the first picture, nor after a leap or a cut", () => {
  const b = bench(), {uEchoSlide: slide, uEchoSpin: spin} = b.echo.uniforms, camera = new THREE.PerspectiveCamera(50, .55, .05, 220), echo = createEcho({THREE, water: {}, post: post(), camera}, createGate(THREE)), u = echo.uniforms
  const at = (x, turned, gated = true) => { camera.position.set(x, 0, 0); camera.rotation.set(0, turned, 0); camera.updateMatrixWorld(); echo.draw(gated); return [u.uEchoSlide.value.length(), u.uEchoSpin.value.length()] }
  assert.deepEqual(at(100, 1), [0, 0], "the first"); const went = at(100.2, 1.01); assert.ok(Math.abs(went[0] - .2) < 1e-6 && went[1] > .005 && went[1] < .011, went.join())
  const p = new THREE.Vector3(4, -7, -30), then = p.clone().applyEuler(new THREE.Euler(0, 1, 0)), now = p.clone().applyEuler(new THREE.Euler(0, 1.01, 0)); assert.ok(u.uEchoSpin.value.clone().cross(now).distanceTo(now.clone().sub(then)) < .003, "the vector says what the whole turn would"); assert.deepEqual(at(130, 1), [0, 0], "a cut"); assert.ok(at(130.1, 1)[0] > .09); echo.leapt(); assert.deepEqual(at(130.2, 1), [0, 0], "a leap")
  at(130.3, 1); at(130.4, 1, false); assert.deepEqual(at(130.5, 1), [0, 0], "and when it was away"); assert.equal(slide.value.length() + spin.value.length(), 0)
})
test("with a journal that has never heard of it, all five worlds together come as rarely as the four did, and never the same twice", () => {
  const old = "*1 20600 20811 90 900|drawn:850 ink-own:700 glass:760 woven:810 paper:850", first = new Set()
  for (const seed of [1, 2, 3, 4, 5]) { const run = keys => { const water = {almanac: createAlmanac(seed, ["@20812", old])}, almanac = water.almanac, ctx = {THREE, water, post: post(), camera: new THREE.PerspectiveCamera()}, gate = createGate(THREE), came = []
      const all = {ink: [createInk, PAPERS, r => r.name], glass: [createGlass, GLASSES, () => "glass"], woven: [createWoven, WEAVES, () => "woven"], paper: [createPaper, PAPERSETS, () => "paper"], echo: [createEcho, ECHOES, () => "echo"]}, worlds = keys.map(key => ({key, ctrl: all[key][0](ctx, gate), rows: all[key][1], seen: all[key][2]}))
      for (let song = 0; song < 900; song++) { const next = portal.chooseRare(worlds.map(w => ({w, row: w.ctrl.wish(300), ago: Math.min(...w.rows.map(r => almanac.ago(w.seen(r))))})), almanac.chance("drawn kind")); if (next) { const {ctrl, key} = next.w; ctrl.choose(next.row); ctrl.flood({x: 0, y: 0, z: 0}); ctrl.land(); ctrl.world = 0; came.push([song, key]) } almanac.turn() } return came }
    const four = run(["ink", "glass", "woven", "paper"]), five = run(["ink", "glass", "woven", "paper", "echo"]); assert.ok(five.length > 5); assert.deepEqual(five.map(x => x[0]), four.map(x => x[0]), "in the very same songs"); first.add(five[0][1])
    for (let i = 1; i < five.length; i++) { assert.notEqual(five[i][1], five[i - 1][1]); assert.ok(five[i][0] - five[i - 1][0] >= REST) } assert.equal(new Set(five.slice(0, 5).map(x => x[1])).size, 5, "all five within five turns") }
  assert.deepEqual([...first], ["echo"], "the one that nobody has seen comes first"); assert.ok(ODDS < 1)
})
test("the portal asks it like the others, and every night comes in time", () => {
  assert.match(source("portal.js"), /\{key: "echo", ctrl: echo, rows: ECHOES, seen: \(\) => "echo"\}/); assert.match(source("early.js"), /\becho\.js\b/)
  assert.equal(new Set(ECHOES.map(p => p.name)).size, ECHOES.length); assert.equal(bench().echo.wish(1), null, "without a journal there is none")
  const seen = new Set(); for (const seed of [1, 2, 3, 4]) { const almanac = createAlmanac(seed, ["@20812"]), {echo} = bench({almanac}); for (let song = 0; song < 600; song++) { const row = echo.wish(song * 7); if (row) { seen.add(row.name); echo.choose(row); echo.flood({x: 0, y: 0, z: 0}); echo.land(); echo.world = 0 } almanac.turn() } }
  assert.equal(seen.size, ECHOES.length, [...seen].join())
})
test("in the sea: it is seen in the frame, runs out, and the colours flood back", () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), p = post(), it = portal.create({THREE, water, camera, post: p, quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)})
  const hall = water.portal, echo = hall.echo, lead = {position: new THREE.Vector3(400, 0, 0), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}; let t = 0, seen = 0
  const go = until => { for (let n = 0; n < 6000 && !until(); n++) { t += DT; lead.position.addScaledVector(lead.velocity, DT); water.uniforms.uHeroPos.value.copy(lead.position); camera.position.copy(lead.position).add({x: 0, y: 1, z: 7}); camera.lookAt(lead.position); it.step({dt: DT, t, music: {...quiet, beat: n % 30 === 0}, lead, life: .5}); it.draw({camera, lead, t}); if (hall.ink === 1 && !echo.on) seen++ } assert.ok(until(), "it goes on") }
  hall.mood = "echo"; hall.call(); go(() => echo.run > 0); hall.mood = undefined; assert.ok(seen > 60, "first it is seen in the frame"); assert.ok(alive({echo}) > 0, "and already sounds there"); assert.ok(echo.uniforms.uEchoIs.value.distanceTo(lead.position) < 80, "the rings lie round the lead's way"); assert.equal(p.drawing, echo.material); assert.equal(hall.drawing, echo)
  go(() => echo.world === 1); go(() => hall.state === "open" && hall.ink === 1); go(() => echo.world === 0); go(() => hall.state === "away"); assert.equal(p.drawing, null); it.dispose()
})
