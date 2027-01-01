// The blown forms of the glass forest: a few profile curves turned round an
// axis and bent, merged into one geometry. Each vertex knows its stem, its
// height up the stem, how thick the glass is there, when the release light
// reaches it, and its faint tint. Profiles run up the outside, over a rolled
// lip, and down the hollow inside, so bells are truly hollow.

const TAU = Math.PI * 2
const clamp01 = x => Math.max(0, Math.min(1, x))
const smooth = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const gauss = (x, c, w) => { const d = (x - c) / w; return Math.exp(-d * d) }

// One profile: points of [height fraction, radius in metres, thickness 0..1].
// kind 0 is a tall stem with knots and a closed bud; kind 1 is a stem that
// opens into a bell with a rolled lip and a hollow throat.
function profile(kind, bellR, seedling) {
  const pts = []
  const push = (y, r, th) => pts.push([y, Math.max(r, 0.001), th])
  if (kind === 0) {
    const N = 46
    for (let i = 0; i <= N; i++) {
      const s = i / N
      let r = 0.62 * (1 - s) + 0.16 + 0.30 * gauss(s, 0.30, 0.045) + 0.24 * gauss(s, 0.58, 0.04) + 0.17 * gauss(s, 0.82, 0.035)
      r *= 1 - 0.92 * smooth(0.94, 1, s) // the bud closes
      if (seedling) r *= 0.55
      push(s, r, 0.35 + 0.65 * gauss(s, 0.30, 0.06) + 0.5 * gauss(s, 0.58, 0.05) + 0.8 * (1 - smooth(0, 0.12, s)))
    }
  } else {
    const N = 34
    for (let i = 0; i <= N; i++) { // the stem, up to where the bell begins
      const s = i / N, y = s * 0.52
      let r = 0.58 * (1 - s * 0.55) + 0.13 + 0.20 * gauss(s, 0.45, 0.07)
      push(y, r, 0.4 + 0.6 * (1 - smooth(0, 0.25, s)) + 0.4 * gauss(s, 0.45, 0.08))
    }
    const M = 30
    for (let i = 1; i <= M; i++) { // the bell flares, lip rolls over
      const s = i / M, y = 0.52 + s * 0.48
      const flare = Math.pow(smooth(0.08, 1, s), 1.7)
      let r = 0.39 + (bellR - 0.39) * flare + 0.16 * bellR * gauss(s, 0.97, 0.05)
      push(y, r, 0.22 + 0.55 * gauss(s, 0.97, 0.06) + 0.25 * (1 - s))
    }
    const K = 20
    for (let i = 1; i <= K; i++) { // down the hollow inside of the bell
      const s = i / K, y = 1 - s * 0.34
      const r = Math.max(0.05, (bellR * 0.92) * (1 - Math.pow(s, 1.6) * 0.96))
      push(y, r, 0.5 + 0.4 * s)
    }
    push(0.64, 0.02, 0.9) // the throat closes inside
  }
  return pts
}

// [x, z, height, kind, bell radius, bend x, bend z, tint]
const TINTS = [[0.82, 0.94, 1.0], [0.78, 1.0, 0.92], [1.0, 0.92, 0.80], [0.88, 0.90, 1.0]]
export const STEMS = [
  [-7, -72, 46, 1, 3.1, 2.6, -1.0, 0],   // the hero bell, edge-lit in the quiet
  [14, -88, 40, 0, 0, -3.4, 0.6, 1],
  [-20, -52, 30, 1, 2.3, 1.8, 0.4, 2],
  [9, -44, 26, 1, 2.0, -1.6, -0.5, 0],
  [-13, -26, 22, 0, 0, 1.2, 0.8, 3],    // near, passes beside the camera
  [16, -30, 20, 1, 1.8, -2.0, 0.3, 1],
  [-3, -58, 34, 0, 0, 2.2, -0.6, 2],
  [22, -64, 28, 1, 2.1, -2.4, 0.9, 3],
  [0, -150, 54, 1, 3.8, 1.4, 0, 0],     // the far great bell, seen small first
  [-34, -120, 38, 0, 0, 3.0, 0.5, 1],
  [26, -128, 44, 1, 3.0, -2.8, -0.4, 2],
  [-52, -105, 30, 1, 2.2, 2.0, 0.7, 3],
  [48, -110, 34, 0, 0, -3.2, 0.2, 0],
  [-9, -15, 5.5, 0, 0, 0.5, 0.2, 1],    // seedlings, small beside the huge
  [10.5, -17, 6.5, 1, 0.85, -0.6, 0.1, 2],
  [3.5, -38, 7.5, 1, 0.95, 0.4, -0.2, 3],
]

export function buildGlass(THREE, detail, random) {
  const around = Math.max(18, Math.round(34 * detail))
  const P = [], TH = [], STEM = [], HF = [], FILL = [], TINT = [], PHASE = [], BASE = [], I = []
  let base = 0
  for (let si = 0; si < STEMS.length; si++) {
    const [x, z, h, kind, bellR, bendX, bendZ, tint] = STEMS[si]
    const pts = profile(kind, bellR, h < 9)
    const phase = random() * TAU
    const dist = Math.hypot(x, z - 30)
    const fill = clamp01((dist - 38) / 125) // the light fills near to far
    const lean = (random() - 0.5) * 0.05
    for (let i = 0; i < pts.length; i++) {
      const [yf, r, th] = pts[i]
      const y = yf * h
      const bendK = yf * yf
      const cx = x + bendX * bendK + lean * y, cz = z + bendZ * bendK
      // a hand-blown unevenness: the wall breathes a little round the axis
      for (let j = 0; j < around; j++) {
        const a = (j / around) * TAU
        const wob = 1 + 0.035 * Math.sin(a * 3 + phase + yf * 5) + 0.02 * Math.sin(a * 5 - phase)
        P.push(cx + Math.cos(a) * r * wob, y - 0.6, cz + Math.sin(a) * r * wob)
        TH.push(Math.min(1.4, th)); STEM.push(si); HF.push(yf); FILL.push(fill)
        TINT.push(TINTS[tint][0], TINTS[tint][1], TINTS[tint][2])
        PHASE.push(phase); BASE.push(x, z)
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      for (let j = 0; j < around; j++) {
        const a = base + i * around + j, b = base + i * around + (j + 1) % around
        const c = a + around, d = b + around
        I.push(a, c, b, b, c, d)
      }
    }
    base += pts.length * around
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute("aThick", new THREE.Float32BufferAttribute(TH, 1))
  g.setAttribute("aStem", new THREE.Float32BufferAttribute(STEM, 1))
  g.setAttribute("aH", new THREE.Float32BufferAttribute(HF, 1))
  g.setAttribute("aFill", new THREE.Float32BufferAttribute(FILL, 1))
  g.setAttribute("aTint", new THREE.Float32BufferAttribute(TINT, 3))
  g.setAttribute("aPhase", new THREE.Float32BufferAttribute(PHASE, 1))
  g.setAttribute("aBase", new THREE.Float32BufferAttribute(BASE, 2))
  g.setIndex(I)
  g.computeVertexNormals()
  return g
}
