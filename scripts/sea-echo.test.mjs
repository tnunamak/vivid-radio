// The echo sea (public/sea/echo.js): the fifth rare world, seen only by the echoes of the song. By the same rules as the drawing, the glass, the cloth and the paper.
import test from "node:test"
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {registerHooks} from "node:module"
import {readFileSync} from "node:fs"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createEcho, ECHOES, echoGLSL, SHELLS, GAP, THIN, FORMS, radiusAt} = await import("../public/sea/echo.js"), {glassGLSL} = await import("../public/sea/glass.js"), {wovenGLSL} = await import("../public/sea/woven.js"), {paperGLSL} = await import("../public/sea/paper.js"), {createGate} = await import("../public/sea/portal-gate.js"), {createPost} = await import("../public/sea/post.js"), {createAlmanac} = await import("../public/sea/almanac.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js"), portal = await import("../public/sea/portal.js")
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
  const sum = text => createHash("sha256").update(text).digest("hex").slice(0, 16), was = {glass: "0514b59496e3df69", woven: "d342f0d48e61fca3", paper: "19e80c59d4fd5614"}
  for (const [name, text] of Object.entries({glass: glassGLSL, woven: wovenGLSL, paper: paperGLSL})) { assert.equal(sum(text), was[name], name); assert.notEqual(sum(text + " "), was[name]) }
})
test("nothing of it costs anything while there is none; it floods out and back", () => {
  const {post, echo, lead} = bench(); echo.draw(false); assert.equal(post.drawing, null); echo.draw(true); assert.equal(post.drawing, echo.material)
  echo.flood({x: 0, y: 0, z: 0}); let n = 0; while (echo.run) { echo.step({dt: DT, music: quiet, lead}, false); n++ } assert.ok(n > 150 && n < 420, n + " steps"); assert.equal(echo.world, 1)
  echo.flood(lead.position); while (echo.run) echo.step({dt: DT, music: quiet, lead}, false); assert.equal(echo.world, 0); echo.draw(false); assert.equal(post.drawing, null); echo.dispose()
})
test("no dot is without a colour: every root is taken of something that is not below nothing", () => {
  // The way through the middle of a shell passes the lead itself. There rounding makes the square of the distance a little less than 0, and its root is no number: a black dot.
  const roots = glsl => [...glsl.matchAll(/sqrt\((\w+)\)/g)].map(m => m[1]), safe = glsl => roots(glsl).every(x => glsl.includes(x + "=max(") || glsl.includes(x + ">0.?sqrt(" + x)); assert.ok(roots(echoGLSL).length >= 2); assert.ok(safe(echoGLSL))
  assert.ok(!safe(echoGLSL.replace("q=max(dot(y,y)-b*b,0.)", "q=dot(y,y)-b*b")), "as it first was"); assert.match(echoGLSL, /return out_\/\(1\.\+max\(max\(out_\.r,max\(out_\.g,out_\.b\)\)-1\.,0\.\)\*\.5\); }/, "and none is brighter than the last buffer holds")
})
test("a beat sends a shell out from where the lead was, always outwards; the last beats stand one behind the other", () => {
  const b = bench(), at = b.echo.uniforms.uEchoAt.value; let last = 0; play(b, .45, {every: 9, still: false}); b.water.heart.count++; b.echo.step({dt: DT, lead: b.lead, music: quiet}, false)
  assert.deepEqual(at[0].toArray().slice(0, 3), [3, 0, 0]); b.lead.position.set(50, 0, 0)
  for (let n = 0; n < 60; n++) { b.echo.step({dt: DT, lead: b.lead, music: quiet}, false); assert.ok(at[0].w > last, "outwards"); last = at[0].w } assert.equal(at[0].x, 3, "it stays where it began")
  assert.ok(Math.abs(at[0].w - radiusAt(60 * DT)) < .01); play(b, 6, {every: .5}); const far = at.filter((_, i) => b.echo.uniforms.uEchoHow.value[i].x > 0).map(a => a.w); assert.ok(far.length >= 4, far.join()); assert.deepEqual(far, [...far].sort((x, y) => x - y))
})
test("a kick is broad and a snare thin; louder goes further and brighter; silence sends nothing", () => {
  const first = song => { const b = bench(); let got = null; play(b, 1.4, song, () => { const h = b.echo.uniforms.uEchoHow.value[0]; if (h.x > (got?.x ?? 0)) got = h.clone() }); return got }
  const kick = first({every: 1, loud: 1}), snare = first({every: 0, snare: 1, loud: 1}), soft = first({every: 1, loud: 0, power: .3}); assert.ok(kick.y > 2 * snare.y, "broad and thin"); assert.ok(kick.x > snare.x)
  assert.ok(kick.x > 1.2 * soft.x, "brighter"); assert.ok(1 / kick.z > 1.5 / soft.z, "further"); assert.ok(soft.x > .4, "a soft song is still seen")
  const b = bench(); play(b, 8, {still: true}); assert.equal(alive(b), 0); play(b, 3, {every: .5}); assert.ok(alive(b) > 2); play(b, 14, {still: true}); assert.equal(alive(b), 0, "the light goes out")
})
test("however fast the song, no more than three broad shells a second, and none is cut off while it shines", () => {
  const b = bench(), how = b.echo.uniforms.uEchoHow.value, births = [], ends = []; let count = null, before = [], ring = null
  play(b, 12, {every: 1 / 8, snare: 1 / 5}, t => { const now = b.echo.shells.map((r, i) => ({r, x: how[i].x, y: how[i].y, age: r.age})); for (const s of now) if (s.age === 0 && s.y > 2) births.push(t)
    for (const s of before) if (s.x > 0 && !now.some(q => q.r === s.r && q.age > s.age)) ends.push(s.x); before = now })
  assert.ok(births.length > 10); for (const t of births) assert.ok(births.filter(x => x >= t && x < t + 1).length <= 3, "at " + t); assert.ok(GAP > 1 / 3)
  assert.ok(Math.max(0, ...ends) < .13, "the strongest that vanished had " + Math.max(0, ...ends)); assert.ok(THIN * (SHELLS - 1) > .9, "a shell lives long enough to be seen on its way")
})
test("the figure on a shell belongs to it for life, fades before it goes, and the next one is another", () => {
  const b = bench(), how = b.echo.uniforms.uEchoHow.value, forms = new Map(), films = new Map(); play(b, 8, {every: .5}, () => { for (const [i, r] of b.echo.shells.entries()) if (how[i].x > 0 && r.age >= 0) { const w = Math.abs(how[i].w), key = b.echo.shells[i], was = forms.get(key); if (was && r.age > was.age) { assert.equal(Math.floor(w), was.form); assert.ok(w % 1 <= was.film + 1e-6 && was.film - w % 1 < DT / THIN + 1e-6, "it does not jump") } forms.set(key, {form: Math.floor(w), film: w % 1, age: r.age}); films.set(i, w % 1) } })
  assert.ok(films.get(0) > .9 && films.get(3) < .004, "only the newest carry one"); for (let i = 0; i < FORMS.length; i++) assert.notEqual(FORMS[i], FORMS[(i + 1) % FORMS.length]); assert.match(echoGLSL, /form=floor\(abs\(h\.w\)\)/); assert.match(echoGLSL, /fract\(abs\(h\.w\)\)>\.004/)
})
test("a release fills the place with light, softly; with reduced motion all of it is less", () => {
  const fill = (burst, extra) => { const b = bench({burst}, extra), l = []; play(b, 2, {still: true}, () => l.push(b.echo.uniforms.uEchoFill.value)); return l }, full = fill(1), rest = fill(.1), calm = fill(1, {reduced: true})
  assert.ok(full.at(-1) > .9); assert.ok(rest.at(-1) < .01); assert.ok(calm.at(-1) < .35); assert.ok(full[5] < .5, "not at once")
  const strong = extra => { const b = bench({}, extra); play(b, .8, {every: .5}); return Math.max(...b.echo.uniforms.uEchoHow.value.map(h => h.x)) }; assert.ok(strong({reduced: true}) < .4 * strong({}))
})
test("a dive leaves the shells behind, and the same song gives the same shells", () => {
  const b = bench(); play(b, 3); assert.ok(alive(b) > 2); b.echo.leapt(); assert.equal(alive(b), 0)
  const run = () => { const b = bench(); play(b, 5, {every: .47, snare: .7}); return JSON.stringify([b.echo.uniforms.uEchoAt.value, b.echo.uniforms.uEchoHow.value]) }; assert.equal(run(), run()); assert.doesNotMatch(source("echo.js"), /Math\.random|Date\.now|performance\.now|ctx\.random/)
})
test("lines grow in between and never jump, and none is finer than three dots", () => {
  // As in the shader: coarse lines at whole sizes, finer ones half way between them with the strength "soon". Which lines are seen, and how strongly, just before and after the size changes?
  const m = echoGLSL.match(/soon=1\.-smoothstep\(0\.,(\.\d+),o-k\),size=exp2\(k\+1\.\)/), rows = echoGLSL.match(/log2\(one\*mix\(sky\?(\d+)\.:(\d+)\.,(\d+)\.,step\(\.5,mine\)\)\)/), core = echoGLSL.match(/core=(\.\d+)\+/), soft = echoGLSL.match(/smoothstep\(core,core\+(\d\.\d),x\)/); assert.ok(m && rows && core && soft)
  const lines = (o, end) => { const k = Math.floor(o), x = Math.min(1, (o - k) / end), soon = 1 - x * x * (3 - 2 * x), size = 2 ** (k + 1), seen = new Map(); for (let i = 0; i <= 64 / size; i++) { seen.set(i * size, 1); if (soon > .001) seen.set((i + .5) * size, soon) } return seen }
  const apart = end => { let most = 0; for (const o of [0, 1, 2]) { const a = lines(o - 1e-6, end), b = lines(o + 1e-6, end); for (const x of new Set([...a.keys(), ...b.keys()])) if (x <= 64) most = Math.max(most, Math.abs((a.get(x) ?? 0) - (b.get(x) ?? 0))) } return most }
  assert.ok(apart(+m[1]) < .01, "no line comes or goes at the change"); assert.ok(apart(3) > .2, "one that is not ready in time would")
  assert.ok(2 * (+core[1] + +soft[1] / 2) >= 3, "three dots wide at half its light"); assert.ok(Math.min(...rows.slice(1).map(Number)) >= 12, "and lines that face us stand four times as far apart")
  assert.match(echoGLSL, /mix\(max\(strung\([^;]*,mean,1\.-smoothstep\(4\.,9\.,gaps\)\)/, "closer than that they melt into an even glow")
})
test("four ways to echo take turns, each lying on the form", () => {
  const b = bench(), pages = new Set(); b.echo.flood(b.lead.position); play(b, 80, {every: .5}, () => pages.add(b.echo.uniforms.uEchoTick.value.y % 4)); assert.equal(pages.size, 4, [...pages].join()); assert.match(echoGLSL, /kind=mod\(cut,4\.\)/)
  for (const [n, what] of [[/if\(kind<\.5\)\{vec3 d=q-from/, "rings"], [/if\(kind<1\.5\)return/, "sheets"], [/if\(kind<2\.5\)\{/, "waves"], [/else \{ vec3 m1,m2/, "stars"]]) assert.match(echoGLSL, n, what)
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
