// The light of every surface (seaLit in public/sea/water.js) is the dearest thing the sea asks of a phone. What made it cheaper leaves no trace in the picture,
// so a picture cannot guard it: the shadow comes before anything else, and nothing at a place is worked out twice.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {readFileSync} from "node:fs"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createWater} = await import("../public/sea/water.js"), {createKeys} = await import("../public/sea/light-keys.js")
hooks.deregister()
const source = name => readFileSync(new URL("../public/sea/" + name, import.meta.url), "utf8"), count = (text, what) => text.split(what).length - 1
const body = (text, head) => { const from = text.indexOf(head); assert.ok(from >= 0, head + " is there"); return text.slice(from + head.length, text.indexOf("\n}", from)) }
const LIT = "Lit seaLit(vec3 N,vec3 V,vec3 p,mediump float thin,mediump float ao){", ASK = "mediump float lit=seaShade(p,N);"
const shadeFirst = glsl => body(glsl, LIT).trim().startsWith(ASK) && count(body(glsl, LIT), "seaShade(") === 1
const stageOnce = glsl => count(glsl, "seaStage(p)") === 1 && body(glsl, "void seaSet(").includes("staged=seaStage(p)") && body(glsl, "Lit seaRim(").includes("k=staged;")
const awayOnce = text => count(text.slice(text.indexOf("const WAKE"), text.indexOf("// Moves what the part has just placed")), "distance(p,uHeroPos)") === 1

test("the shadow on a surface is asked for before anything else", () => {
  const {glsl} = createWater(); assert.ok(shadeFirst(glsl))
  const late = glsl.replace(ASK, "").replace("  float nv=dot(N,V)", "  " + ASK + "\n  float nv=dot(N,V)"); assert.ok(late.includes(ASK)); assert.ok(!shadeFirst(late), "asked for later, it is refused")
})
test("where the stage is and how far the lead is are worked out once", () => {
  const {glsl} = createKeys({THREE, water: createWater()}); assert.ok(stageOnce(glsl)); assert.ok(!stageOnce(glsl.replace("k=staged;", "k=seaStage(p);")), "a second look is refused")
  const pulse = source("pulse.js"); assert.ok(awayOnce(pulse)); assert.ok(!awayOnce(pulse.replace("float r=awayHere,", "float r=distance(p,uHeroPos),")), "a second measure is refused")
})
test("the skin between two waters still finds the lines that it changes", () => {
  const {glsl} = createWater(); let text = glsl
  for (const [, from, to] of source("geometry-plane-skin.js").match(/const softly = .*/)[0].matchAll(/\.replace\(("(?:[^"\\]|\\.)*"), ("(?:[^"\\]|\\.)*")\)/g)) { assert.equal(count(glsl, JSON.parse(from)), 1, from); text = text.replace(JSON.parse(from), JSON.parse(to)) }
  const lit = body(text, LIT); assert.ok(!lit.includes("seaShade(")); assert.equal(count(lit, "mediump float lit=1.;"), 1); assert.ok(lit.indexOf("lit=1.;") < lit.indexOf("*lit;"), "its own shade is there before the sun needs it")
})
