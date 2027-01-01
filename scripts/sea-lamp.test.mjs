import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {test} from "node:test"

// The lead's light, run as the shader has it. The ground is nearly always ten to thirty metres behind the lead (measured over
// a song), and the lamp once died after three: nothing in the picture changed when it was switched off.
const text = readFileSync(new URL("../public/sea/light-shadow.js", import.meta.url), "utf8")
const body = text.match(/mediump vec3 seaLamp\(vec3 p,vec3 N\)\{([^}]*)\}/)[1].replace(/vec3 h=uHeroPos-p[^;]*;/, "")
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a, b) => a.map((x, i) => x - b[i])
const words = {dot, length: a => Math.hypot(...a), max: Math.max, inversesqrt: x => 1 / Math.sqrt(x), smoothstep: (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }, vec3: () => 0, uLampOn: 1, uLampNow: 1}
const run = new Function("h", "e", "N", ...Object.keys(words), body.replace(/\b(?:mediump |highp )?(?:float|vec3) (?=\w+=)/g, "var "))
const lead = [0, 0, 0], eye = [0, 0, 8], lamp = (p, N) => run(less(lead, p), less(eye, p), N, ...Object.values(words))

test("the lead lights the ground behind it, in a pool that stays round it", () => {
  for (const far of [6, 12, 20, 30]) {
    const at = aside => { const wide = aside * (far + 8) / 8; return lamp([wide, 0, -far], [0, 0, 1]) } // aside: metres across the picture, where the lead is. A phone sees four
    assert.ok(at(2) > .1, `ground ${far} m behind takes light round the bell: ${at(2)}`)
    assert.ok(at(4) < at(2) * .5, `and beside it, still in the picture, it has faded: ${at(4)}`)
  }
  assert.ok(lamp([3, 0, 0], [-1, 0, 0]) > 5 * lamp([3, 0, 0], [1, 0, 0]), "what turns away from the lead stays dark, so shapes stand out")
})
