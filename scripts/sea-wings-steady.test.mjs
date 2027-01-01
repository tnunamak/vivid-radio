// The wings of the moths and the petals of the blossoms bend through straight to the other side without a jerk. Their bend is worked out on the card, by arc() in life-dream.js:
// its own text is run here, and the limbs are moved as the shader moves them, sixty steps a second.
import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
const text = readFileSync(new URL("../public/sea/life-dream.js", import.meta.url), "utf8"), {sin, cos, abs, hypot, PI} = Math
const [, body] = text.match(/^vec2 arc\(float a,float c,float l\)\{ (.*?) \}/m), arc = new Function("a", "c", "l", "const {sin,cos,abs}=Math;" + body.replace(/float /g, "let ").replace(/return vec2\((.*)\)(\/c)?;/, (_, xy, by = "") => `return [${xy}].map(x=>x${by});`))
const mix = (a, b, k) => a + (b - a) * k, PX = 990 / 12 // points of a phone's picture to one metre, 12 m off
// The lines of the two shapes that are worked out again below. If one changes there, change it here.
for (const line of ["float A=(.14+.70*sin(late)*(.6+.4*min(drive,2.)))*still,C=(.95*sin(late-1.2)+.10)*still; vec2 q=arc(A,-C,out_/span)*span;", "late=ph-hind*.7-v*.55", "span=mix(.80,.56,hind)", "beat=.5+.5*sin(t+.55*sin(t));", "float A=mix(mix(.78,1.6,beat),.62,drive),C=mix(-.55+1.3*(.5+.5*sin(t-1.25)),1.75,drive),", "L=mix(.46,.36,odd)*(1.-.25*drive); vec2 q=arc(A,C,v)*L;"]) assert.ok(text.includes(line), line)
const wing = hind => (ph, u, v) => { const late = ph - hind * .7 - v * .55, a = hind ? mix(.02, -1.34, u) : mix(1.02, -.2, u), r = hind ? .52 + .1 * sin(u * 3) : .8 - .22 * abs(u - .22) ** 1.6, x = r * v * sin(a), span = hind ? .56 : .8, A = .14 + .7 * sin(late) * .9, C = .95 * sin(late - 1.2) + .1, q = arc(A, -C, r * v * cos(a) / span); return [x, q[1] * span - x * .3 * cos(late) * v, q[0] * span] }
const petal = odd => (ph, u, v) => { const t = ph + odd * PI, beat = .5 + .5 * sin(t + .55 * sin(t)), q = arc(mix(.78, 1.6, beat), -.55 + 1.3 * (.5 + .5 * sin(t - 1.25)), v), L = odd ? .36 : .46; return [-q[0] * L, q[1] * L, (u - .5) * .2] }
const normal = (at, ph, u, v) => { const o = at(ph, u, v), p = at(ph, u + .01, v), q = at(ph, u, v - .01), [a, b] = [p, q].map(w => w.map((x, i) => x - o[i])), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], m = hypot(...n); return n.map(x => x / m) }
// The largest difference between one step and the next: of the place, in points, and of the way the skin faces, in degrees
function jerk(at, rate, size) { let place = 0, turn = 0
  for (const u of [.1, .3, .6]) for (const v of [.5, .8, .99]) { const P = [], N = []; for (let n = 0; n < 2 * 2 * PI / rate * 60; n++) { P.push(at(n / 60 * rate, u, v).map(x => x * size * PX)); N.push(normal(at, n / 60 * rate, u, v)) }
    for (let n = 2; n < P.length; n++) { const d = S => hypot(...S[n].map((x, i) => x - 2 * S[n - 1][i] + S[n - 2][i])); place = Math.max(place, d(P)); turn = Math.max(turn, d(N) * 180 / PI) } }
  return {place, turn} }
for (const [name, at, rate, size] of [["a moth's forewing", wing(0), 2.9, 1.8], ["a moth's hindwing", wing(1), 2.9, 1.8], ["a great moth's wing", wing(0), 1.4, 5], ["a petal of the outer ring", petal(0), 2.4, 1.2], ["a petal of the inner ring", petal(1), 2.4, 1.2]])
  test(`${name} bends through straight without a jerk`, () => { const {place, turn} = jerk(at, rate, size); assert.ok(place < 1 && turn < 1, `${place.toFixed(2)} points and ${turn.toFixed(2)} degrees from one step to the next`) })
test("a limb that is clearly bent has the same shape as ever, and a straight one is straight", () => {
  for (let a = -2; a < 2; a += .23) for (let c = -2; c <= 2; c += .07) for (const l of [0, .3, 1, 1.2]) { const q = arc(a, c, l); if (abs(c) > .05) assert.ok(hypot(q[0] - (sin(a) - sin(a - c * l)) / c, q[1] - (cos(a - c * l) - cos(a)) / c) < 1e-6, `${a} ${c} ${l}`) }
  for (const c of [0, 1e-9, -1e-9]) { const q = arc(.7, c, 1); assert.ok(hypot(q[0] - cos(.7), q[1] - sin(.7)) < 1e-8) }
})
