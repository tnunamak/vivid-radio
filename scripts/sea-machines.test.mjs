// The dreamt machines of the sea stand in a shader. These tests take the sums out of that shader and do them here.
import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createMachines, MACHINES, TICKS} = await import("../public/sea/dream-machines.js"); hooks.deregister()
const things = createMachines({THREE, water: {glsl: "", uniforms: {}}}, {}), shader = things[0].object.children[0].material, code = shader.vertexShader, TAU = Math.PI * 2
const formula = (name, args) => { const text = code.match(new RegExp(`\\b${name}=([^;]*);`))[1]; return new Function(...args, `const {sin,cos,floor}=Math,step=0; return ${text.replaceAll("floor(k/2.)", "Math.floor(k/2)").replaceAll("uTick", "tick").replaceAll("uOpen", "open").replaceAll("who.y", "chance")}`) }
const at = formula("at", ["k", "w", "tick", "chance"]), sw = formula("sw", ["k", "tick", "open"])

test("no machine jumps when its clock begins again", () => {
  const rounds = [...code.matchAll(/([\d.]+)\*uTick\b|uTick\*([\d.]+)/g)]; assert.ok(rounds.length >= 1)
  const dt = 1.25 / 60, most = f => { let usual = 0; for (let t = 0; t < 60; t += dt) usual = Math.max(usual, Math.abs(f(t + dt) - f(t))); return [Math.abs(f(dt / 2) - f(TICKS - dt / 2)), usual] }
  for (let k = 0; k < 48; k++) for (const chance of [0, .37, .99]) { const [jump, usual] = most(t => at(k, k % 2 * 2 - 1, t, chance)); assert.ok(jump <= usual * 1.01, `lamp ${k} of the loom: ${jump} against ${usual}`) }
  for (let k = 0; k < 60; k++) { const [jump, usual] = most(t => sw(k, t, 1)); assert.ok(jump <= usual * 1.01, `pendulum ${k}: ${jump} against ${usual}`) }
  for (const seconds of [12, 40]) assert.equal(TICKS % seconds, 0, "the sheet breathes and the loom turns a whole number of times")
  const bad = t => .5 + .46 * Math.sin(t * .35), [jump, usual] = most(bad); assert.ok(jump > usual * 5, "this test would notice the old lamps")
})
test("nobody is sent through the lamp of a pendulum, however far it swings", () => {
  const {clear} = MACHINES.find(m => m.name === "pendulums"), old = (x, y, z) => { const r = Math.hypot(x, z); return Math.max(Math.abs(r - 12) - 1 - Math.max(0, 11 - y) * .5, Math.abs(y - 2) - 11.5) }
  let widest = 0, worst = -9, before = -9
  for (const open of [0, .5, 1]) for (let k = 0; k < 60; k += 7) for (let tick = 0; tick < 12; tick += .05) for (const down of [4, 10, 16.6]) {
    const s = sw(k, tick, open), a = k / 60 * TAU, r = 12 + down * Math.sin(s), p = [Math.cos(a) * r, 11 - down * Math.cos(s), Math.sin(a) * r]; widest = Math.max(widest, Math.abs(s)); worst = Math.max(worst, clear(...p)); before = Math.max(before, old(...p)) }
  assert.ok(widest > .639, "it really swings: " + widest); assert.ok(worst <= -.9, "the middle of a lamp is a whole lamp inside: " + worst); assert.ok(before > 2, "this test would notice the old border: " + before)
  assert.ok(clear(0, -5, 0) > 2 && clear(0, 30, 0) > 5 && clear(30, 0, 0) > 5 && clear(12, -12, 0) > 4, "and there is room beside it")
})
test("the machines' shader asks nothing that is undefined", () => {
  const reversed = text => [...text.matchAll(/smoothstep\(([-\d.]+),([-\d.]+),/g)].filter(m => +m[1] >= +m[2]).map(m => m[0]), all = code + shader.fragmentShader
  assert.deepEqual(reversed(all), []); assert.equal(reversed("smoothstep(12.,0.,x)").length, 1); assert.match(shader.fragmentShader, /face=min\(abs\(dot\(N,V\)\),1\.\)/)
})
test("the shader has what every machine is made of, and builds the light of the sea once", () => {
  const known = [...shader.fragmentShader.matchAll(/if\(what<(\d)?\.5\)/g)].map(m => +(m[1] ?? 0)); assert.deepEqual(known, [0, 1], "glass and skin; all the rest is light")
  for (const thing of things) for (let x = 0; x < 1; x += .013) { thing.enter(x); const [body, , drop] = shader.uniforms.uMatter.value.toArray(); for (const m of [body, drop]) assert.ok([...known, 3].includes(m), `${thing.name} wears ${m}, which the shader does not know`) }
  assert.equal(shader.fragmentShader.split("void main").at(-1).split("seaLight(").length - 1, 1, "a phone builds all of it once more for each place that asks")
})
