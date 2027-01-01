// What the shaders of the far worlds cost a phone that draws nothing while it builds one.
// What is measured here, each time: which shaders a world asks for, and how many times, on a card that only listens; exact on every computer. What is NOT measured here: their cost. That is a saved figure, scripts/night/shaders.json,
// which scripts/night/shaders.mjs took with the offline compiler of one phone's chip (Mali-G715). So this test knows only that a figure belongs to the shaders that the world has now, and that it is small enough.
import assert from "node:assert/strict"
import test from "node:test"
import {HERE, THREE, worldOf} from "./night/made.mjs"
import {shadersOf, table} from "./night/shaders.mjs"
const {join, share} = await import("../public/sea/night-join.js")

const STOPS = 12 // each is a stop that a listener sees. There is no exception
const LONGEST = 120, SUM = 250 // a shader of 120 stops a phone for a sixth to a third of a second (1.4 to 2.4 times its figure, seen with four shaders of the sea)
// Dearer than that since before there was this rule. A figure here may only become smaller, and a world that has come under the limit leaves the list. None is to be added.
const MORE = {longest: {}, sum: {orrery: 386, leviathan: 366, droste: 331, carpet: 279, rollcity: 273, globe: 265}}
const HOW = name => `node scripts/night/shaders.mjs ${name} --save (that file says what it needs)`
const names = (await worldOf(HERE, "stage")).WORLDS.map(w => w.name), figures = table()

test("every far world has a saved figure, and it is that of the shaders it has now", async () => {
  const wrong = []; for (const name of names) { const {own, print} = await shadersOf(name), saved = figures[name]
    if (!saved) wrong.push(`${name} has no figure yet: ${HOW(name)}`); else if (saved.print !== print) wrong.push(`the shaders of ${name} have changed since they were measured: ${HOW(name)}`); else assert.ok(own.size > 0, name) }
  assert.deepEqual(wrong, [])
})
test("no far world stops a phone more than twelve times", async () => {
  const wrong = []; for (const name of names) { const {stops} = await shadersOf(name); if (stops > STOPS) wrong.push(`${name} stops a phone ${stops} times, and ${STOPS} is the most: let its small things share a shader (share in public/sea/night-join.js), and do not throw away a material that is used again`) }
  assert.deepEqual(wrong, [])
})
test("small shaders become one: what is the same is there once, what only has the same name gets another, and the parts share their ways from corner to dot", () => {
  const AIR = "vec3 air(float e){return vec3(e);}\n", A = ["attribute float aK; uniform float uT; varying vec2 vU; varying float vK; void main(){ vU=position.xy; vK=aK+uT; gl_Position=vec4(position,1.); }", AIR + "varying vec2 vU; varying float vK; const float S=2.; float f(float x){return x*S;} void main(){ gl_FragColor=vec4(air(f(vK))+vU.x,1.); }"]
  const B = ["uniform float uT; varying vec2 vP; void main(){ vP=position.xy*uT; gl_Position=vec4(position,1.); }", AIR + "uniform float uT; varying vec2 vP; const float S=3.; float f(float x){return x*S;} void main(){ gl_FragColor=vec4(air(f(vP.x)),1.); } // B"]
  const {vertexShader: v, fragmentShader: f} = join([A, B]), many = (text, what) => text.split(what).length - 1
  assert.equal(many(f, "vec3 air("), 1); assert.equal(many(f, "return x*S;"), 1); assert.equal(many(f, "return x*S_1;"), 1); assert.ok(f.includes("air(f_1(j_vec2_0.x))")); assert.equal(many(v, "varying vec2"), 1); assert.equal(many(v, "uniform float uT;"), 1); assert.equal(many(v, "varying "), 2); assert.equal(many(f, "void main()"), 1)
  assert.throws(() => join([A, ["uniform vec2 uT; void main(){ gl_Position=vec4(uT,0.,1.); }", B[1]]]), /uT is something else/); assert.throws(() => join([A, [A[0], "#ifdef X\n#endif\nvoid main(){}"]]), /cannot tell/)
  const m = (texts, more) => new THREE.ShaderMaterial({vertexShader: texts[0], fragmentShader: texts[1], uniforms: {uT: {value: 1}}, ...more}), a = m(A), b = m(B), c = m(A), uT = b.uniforms.uT; share([a, b, c, b]); assert.deepEqual([a, b, c].map(x => x.uniforms.uPart.value), [0, 1, 0]); assert.equal(a.fragmentShader, b.fragmentShader); assert.equal(b.uniforms.uT, uT)
  assert.throws(() => share([m(A), m(B, {side: THREE.DoubleSide})]), /is not/); const d = m(A), e = m(B, {side: THREE.DoubleSide}); share([d, e], THREE.DoubleSide); assert.equal(d.side, THREE.DoubleSide); assert.throws(() => share([m(A), m(B, {transparent: true})]), /is not/)
})
test("no far world holds a phone for long at once, nor for long in all", () => {
  for (const name of names.filter(n => figures[n])) for (const [what, limit] of [["longest", LONGEST], ["sum", SUM]]) { const got = figures[name][what], more = MORE[what][name]
    if (more === undefined) assert.ok(got <= limit, `${name}: ${what} ${got}, and ${limit} is the most. Call a large function from one place only (a loop chooses what it is given), and give things that never show together a shader each`)
    else { assert.ok(got <= more, `${name}: ${what} ${got}, and it was ${more}: it may only become smaller`); assert.ok(got > limit, `${name} has come under ${limit}: take it out of MORE.${what}`) } }
})
test("the name for the shaders of a world changes with a shader, and not with a note in it", async () => {
  const {own, print} = await shadersOf("shaft"), {nameOf, bare} = await import("../public/sea/warm.js"), all = f => nameOf([...own.values()].map(s => nameOf(bare(f(s.v)).trim(), bare(f(s.f)).trim())).sort().join(), "")
  assert.equal(all(x => x), print); assert.equal(all(x => x + "// a note\n"), print); assert.notEqual(all(x => x.replace("1.", "2.")), print)
})
