// The paper sea (public/sea/paper.js): the fourth rare world, by the same rules as the drawing, the glass and the cloth.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {readFileSync} from "node:fs"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createPaper, PAPERSETS, paperGLSL} = await import("../public/sea/paper.js"), {glassGLSL} = await import("../public/sea/glass.js"), {wovenGLSL} = await import("../public/sea/woven.js"), {createGate} = await import("../public/sea/portal-gate.js"), {createPost} = await import("../public/sea/post.js"), {createAlmanac} = await import("../public/sea/almanac.js")
hooks.deregister()
const quiet = {hitKick: 0, level: .6, release: 0, beat: false}, source = name => readFileSync(new URL("../public/sea/" + name, import.meta.url), "utf8")
const bench = (water = {}) => { const post = createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5}), camera = new THREE.PerspectiveCamera(50, .55, .05, 220); return {post, paper: createPaper({THREE, water, post, camera}, createGate(THREE)), lead: {position: new THREE.Vector3(3, 0, 0)}} }
const count = (text, what) => (text.match(what) || []).length
// Seven depths, the picture once, the dive's lens once.
const dotReads = glsl => count(glsl, /paperDeep\(/g) - 1 + count(glsl, /textureLod\(a,/g) + count(glsl, /texelFetch\(uShown/g)
// Words that GLSL keeps for itself: a phone refuses the whole picture for one of them.
const KEPT = /\b(?:float|vec[234]|int|bool|mat3)\s+(?:[\w.=()*+\-/,]*,)?(cast|input|output|half|fixed|sample|filter|common|partition|active|noise|template|this|union|using|goto|inline|long|short|double|smooth|flat|patch|resource|shared)\b/
const falling = glsl => [...glsl.matchAll(/smoothstep\((-?[\d.]+),(-?[\d.]+),/g)].filter(m => +m[1] >= +m[2]).map(m => m[0])
test("a sheet costs no more reads a dot than the drawing", () => {
  assert.equal(dotReads(paperGLSL), 9); assert.ok(dotReads(paperGLSL + "float x(vec2 w){return paperDeep(w)+paperDeep(w);}") > 10, "a greedier one is counted")
  assert.doesNotMatch(paperGLSL, /texture2D\(|dFdx|dFdy|fwidth/, "after an early return every read must say its level")
})
test("no rare world uses a word that GLSL keeps, or a smoothstep that falls", () => {
  for (const glsl of [paperGLSL, glassGLSL, wovenGLSL]) { assert.doesNotMatch(glsl, KEPT); assert.deepEqual(falling(glsl), []) }
  assert.match("float z2=1.,cast=(.6)", KEPT, "the word that broke the first paper"); assert.equal(falling("smoothstep(.4,.1,x)").length, 1)
})
test("nothing of the paper costs anything while there is none; it floods out and back", () => {
  const {post, paper, lead} = bench(); paper.draw(false); assert.equal(post.drawing, null); paper.draw(true); assert.equal(post.drawing, paper.material)
  paper.flood({x: 0, y: 0, z: 0}); let n = 0; while (paper.run) { paper.step({dt: 1 / 60, music: quiet, lead}, false); n++ } assert.ok(n > 150 && n < 420, n + " steps"); assert.equal(paper.world, 1)
  paper.flood(lead.position); while (paper.run) paper.step({dt: 1 / 60, music: quiet, lead}, false); assert.equal(paper.world, 0); paper.draw(false); assert.equal(post.drawing, null); paper.dispose()
})
test("the sheets follow the kick and rest again, the shadows follow the loudness", () => {
  const {paper, lead} = bench(), run = (music, every) => { let most = 0; for (let n = 0; n < 240; n++) { const beat = every && n % every === 0; paper.step({dt: 1 / 60, music: {...music, beat, hitKick: beat ? 1 : 0}, lead}, false); most = Math.max(most, paper.uniforms.uPaperBeat.value) } return [most, paper.uniforms.uPaperLoud.value, paper.uniforms.uPaperBeat.value] }
  const loud = run({level: 1}, 60), still = run({level: 0}); assert.ok(loud[0] > .5 && loud[2] < .05 && loud[1] > .75 /* the rest is the snare's */, loud.join()); assert.ok(still[0] < .05 && still[1] < .05, still.join())
  assert.match(paperGLSL, /beat=uPaperBeat; out_\+=uPaperLamp/); assert.match(paperGLSL, /len=\([^;]*uPaperLoud\)/)
})
test("the holes are closed where their rows change, and a star has a middle", () => {
  const at = paperGLSL.match(/step\((\.\d+),soon\)\),open_=smoothstep\(\.0,(\.\d+),abs\(soon-(\.\d+)\)\)/); assert.ok(at, "the rows and the closing"); assert.equal(at[1], at[3], "closed exactly at the change")
  assert.ok(+at[2] < +at[1] && +at[1] + +at[2] < 1, "open again before the sheets themselves change"); assert.match(paperGLSL, /r=\.24\*open_/)
  // At the change open_ is 0, so every kind of hole has no size: only the bias keeps its softened edge from leaving a dot. The softest edge (fine rows, on the lead) is .06 of a row wide.
  const bias = paperGLSL.match(/shape\+=(\.\d+)\*\(1\.-open_\)/), soft = paperGLSL.match(/smoothstep\(-(\.\d+)\/dots,(\.\d+)\/dots,shape\)/), wave = paperGLSL.match(/h\.x\+=(\.\d+)\*(open_)\*sin/)
  const dots = +soft[2] / .06, mask = shape => { const k = Math.min(1, Math.max(0, (shape * dots + +soft[1]) / (+soft[1] + +soft[2]))); return 1 - k * k * (3 - 2 * k) }
  assert.equal(mask(bias ? +bias[1] : 0), 0, "a closed hole is gone"); assert.ok(mask(0) > .5, "without the bias it would be a dot"); assert.ok(wave, "the ripple of the lace goes to nothing there too")
  assert.match(paperGLSL, /float w=atan\(q\.y,dot\(q,q\)>1e-8\?q\.x:1e-4\);/, "atan(0,0) is not defined")
})
test("the portal asks it like the others, and every paper comes in time", () => {
  assert.match(source("portal.js"), /\{key: "paper", ctrl: paper, rows: PAPERSETS, seen: \(\) => "paper"\}/); assert.match(source("early.js"), /\bpaper\.js\b/)
  assert.equal(new Set(PAPERSETS.map(p => p.name)).size, PAPERSETS.length); assert.equal(bench().paper.wish(1), null, "without a journal there is none")
  const seen = new Set(); for (const seed of [1, 2, 3, 4]) { const almanac = createAlmanac(seed, ["@20812"]), {paper} = bench({almanac}); for (let song = 0; song < 600; song++) { const row = paper.wish(song * 7); if (row) { seen.add(row.name); paper.choose(row); paper.flood({x: 0, y: 0, z: 0}); paper.land(); paper.world = 0 } almanac.turn() } }
  assert.equal(seen.size, PAPERSETS.length, [...seen].join())
})
test("a sheet that is nearly clear hides nothing from a rare world, and is unchanged outside of one", () => {
  const text = source("geometry-plane-skin.js"), cut = text.indexOf("if(edge*edge<uBare)discard;"), last = text.indexOf("edge*=mix(.30,1.,"), out = text.indexOf("gl_FragColor=vec4(c,there);")
  assert.ok(last > 0 && last < cut && cut < out, "judged by how much of it is there in the end, before it leaves a dot and its depth")
  assert.match(text, /uBare: f\(\)/); assert.match(text, /if\(uBare>0\.\)there\*=smoothstep\(uBare,uBare\+min\(\.12,uBare\),there\);/); assert.match(text, /if \(there >= bare\) left \*= 1 - there \* \(bare > 0 \? soft\(bare, bare \+ Math\.min\(\.12, bare\), there\) : 1\)/, "coverOf judges each layer of the sheet as the picture does")
})
