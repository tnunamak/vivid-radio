// Composition: new worlds made by putting old worlds together, not by adding one-off models.
//
// An operator takes one or two honest distance functions (see garden-worlds.js: f, ext, mats, mat, grow, thin)
// and returns another. The rules that keep it honest:
//   - the surface stays inside ext (ext grows, or the parts shrink to fit, never the other way round);
//   - the slope stays at most about 1: cutting, joining and shelling keep the slope of their parts, and the
//     bending operators pay for their stretch by scaling f down (an underestimate is safe for the mesher and
//     for camera clearance; the surface itself, where f is 0, does not move);
//   - mat and grow are carried over, in the part's own coordinates where a part was moved;
//   - thin never claims a part finer than the operators actually build, so the mesher's fineness stays sane;
//   - a part is only evaluated near its own box. Far away its distance is the distance to that box, which is
//     never larger than the true distance, so a composed world costs little more than its dearest part.
// The grammar at the bottom picks the chain from the cell's own numbers r(n) alone: no chance, no clock.
const {sin, cos, abs, max, min, floor, sqrt, PI} = Math, TAU = PI * 2
const mix = (a, b, x) => a + (b - a) * x
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }, smax = (a, b, k) => -smin(-a, -b, k)
const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c)
const THIN_FLOOR = .05 // of R: the finest wall, strand or shell an operator will claim, so composition trades a little fineness for variety. Only for parts that shrink: a sheet that is merely bent keeps its true thickness, or the mesher tears it

// A part placed at centre c, scaled by s, optionally turned about the upright axis. Outside its box (plus a
// margin, so the join stays smooth) it answers with the box distance and never evaluates the part at all.
function placed(form, c, s, yaw = 0, margin = .3) {
  const ex = form.ext[0] * s, ey = form.ext[1] * s, ez = form.ext[2] * s, cy = cos(yaw), sy = sin(yaw)
  const local = (x, y, z) => { const dx = x - c[0], dz = z - c[2]; return [(dx * cy - dz * sy) / s, (y - c[1]) / s, (dx * sy + dz * cy) / s] }
  return {
    ext: [ex, ey, ez], centre: c, scale: s, local,
    f(x, y, z) {
      const dx = abs(x - c[0]) - ex, dy = abs(y - c[1]) - ey, dz = abs(z - c[2]) - ez
      if (dx > margin || dy > margin || dz > margin) return hypot(max(dx, 0), max(dy, 0), max(dz, 0))
      const p = local(x, y, z); return s * form.f(p[0], p[1], p[2])
    },
    mat: form.mat ? (x, y, z) => { const p = local(x, y, z); return form.mat(p[0], p[1], p[2]) } : null,
    grow: form.grow ? (x, y, z, nx, ny, nz) => { const p = local(x, y, z); return form.grow(p[0], p[1], p[2], nx * cy - nz * sy, ny, nx * sy + nz * cy) } : null,
  }
}
const plain = form => placed(form, [0, 0, 0], 1, 0, 1e9) // the host itself, evaluated everywhere

// Carry the host's clothing over, with the guest showing where the guest is nearer. A form holds only two
// materials, so in a pair the host's inner blend gives way to the guest; unary operators keep everything.
function dressed(host, guest, hostPart, guestPart, extra) {
  const second = guest.mats[0] === host.mats[0] ? guest.mats[1] : guest.mats[0]
  return {
    mats: [host.mats[0], second],
    mat: (x, y, z) => guestPart.f(x, y, z) < hostPart.f(x, y, z) ? (second === guest.mats[1] && guestPart.mat ? guestPart.mat(x, y, z) : 1) : 0,
    grow: (x, y, z, nx, ny, nz) => (guestPart.f(x, y, z) < hostPart.f(x, y, z) ? guestPart.grow : hostPart.grow)?.(x, y, z, nx, ny, nz) ?? .3,
    windows: host.windows, soft: host.soft, ...extra,
  }
}
const unary = (form, f, ext, thin, map, extra = {}) => ({
  f, ext, mats: form.mats, thin, slow: form.slow, steep: form.steep, windows: form.windows, soft: form.soft, radial: form.radial,
  mat: form.mat ? (x, y, z) => { const p = map(x, y, z); return form.mat(p[0], p[1], p[2]) } : undefined,
  stripe: form.stripe ? (x, y, z) => { const p = map(x, y, z); return form.stripe(p[0], p[1], p[2]) } : undefined,
  grow: form.grow ? (x, y, z, nx, ny, nz) => { const p = map(x, y, z); return form.grow(p[0], p[1], p[2], nx, ny, nz) } : undefined,
  ...extra,
})

// Hollow the host to a shell, cut a mouth in it, and put another world inside where it can be seen.
export function hollow(host, guest, R, r) {
  const wall = max(R * .075, min(R * .16, (host.thin || R * .1) * .9)), H = plain(host)
  const room = min(host.ext[0], host.ext[1], host.ext[2]) - wall * 1.4
  const s = max(.24, min(.66, room / max(guest.ext[0], guest.ext[1], guest.ext[2]) * .96,
    (min(host.ext[0], host.ext[2]) - R * .1) / hypot(guest.ext[0], guest.ext[2]), (host.ext[1] - R * .06) / guest.ext[1]))
  const G = placed(guest, [(r(1) - .5) * R * .14, (r(2) - .5) * R * .12, -R * .06], s, r(3) * TAU, R * .4)
  const mouth = [0, (r(4) - .5) * R * .3, host.ext[2] * .72], mouthR = R * mix(.3, .42, r(5))
  const f = (x, y, z) => {
    const d = H.f(x, y, z), shell = max(d, -(d + wall))
    const cut = smax(shell, mouthR - hypot(x - mouth[0], y - mouth[1], z - mouth[2]), R * .05)
    return min(cut, G.f(x, y, z)) * .92
  }
  return {f, ext: [...host.ext], thin: max(R * THIN_FLOOR, min(wall, (guest.thin || R * .1) * s)), slow: (host.slow ?? 1) + (guest.slow ?? 1) * .45, steep: max(host.steep ?? 1.35, 1.5),
    ...dressed(host, guest, {f: (x, y, z) => max(H.f(x, y, z), -(H.f(x, y, z) + wall)), grow: H.grow}, G)}
}

// Cut windows through the host in the guest's own shape: the guest is the hole, not the thing.
export function windows(host, guest, R, r) {
  const H = plain(host), s = mix(.72, .95, r(1))
  const G = placed(guest, [(r(2) - .5) * R * .3, (r(3) - .5) * R * .3, 0], s, r(4) * TAU, R * .42)
  const f = (x, y, z) => smax(H.f(x, y, z), -G.f(x, y, z), R * .045) * .92
  // The cut faces take the guest's material, so the rim of every window reads as a different substance.
  return {f, ext: [...host.ext], thin: max(R * THIN_FLOOR, min(host.thin || R * .1, R * .09)), slow: (host.slow ?? 1) + (guest.slow ?? 1) * .5, steep: max(host.steep ?? 1.35, 1.5),
    mats: [host.mats[0], guest.mats[0] === host.mats[0] ? guest.mats[1] : guest.mats[0]],
    mat: (x, y, z) => abs(G.f(x, y, z)) < R * .07 ? 1 : 0, grow: H.grow, windows: host.windows, soft: host.soft}
}

// Twist about the upright axis, more at the top than at the bottom.
export function twist(form, R, r) {
  const amt = mix(.55, 1.15, r(1)) * (r(2) < .5 ? -1 : 1), H = plain(form)
  const map = (x, y, z) => { const a = amt * y / R, c = cos(a), s = sin(a); return [x * c - z * s, y, x * s + z * c] }
  const m = min(R * 1.35, max(form.ext[0], form.ext[2]) * 1.12)
  return unary(form, (x, y, z) => { const p = map(x, y, z); return H.f(p[0], p[1], p[2]) * .8 }, [m, form.ext[1], m], (form.thin || R * .1) * .9, map)
}

// Bend it over, as if its own gravity pulled sideways. The map is the inverse bend, so the surface is exact.
export function bend(form, R, r) {
  const amt = mix(.22, .42, r(1)) * (r(2) < .5 ? -1 : 1), H = plain(form)
  const map = (x, y, z) => [x + amt * (y * y) / R - amt * R * .3, y, z]
  const reach = abs(amt) * form.ext[1] * form.ext[1] / R + abs(amt) * R * .3
  return unary(form, (x, y, z) => { const p = map(x, y, z); return H.f(p[0], p[1], p[2]) * .76 },
    [form.ext[0] + reach, form.ext[1], form.ext[2]], (form.thin || R * .1) * .9, map)
}

// Repeat it round an axis: a ring of smaller selves with empty water in the middle.
export function orbit(form, R, r) {
  const n = 3 + floor(r(1) * 3), s = mix(.44, .52, r(2)), ring = R * mix(.48, .56, r(3)), tilt = (r(4) - .5) * R * .3
  const parts = []
  for (let i = 0; i < n; i++) { const a = i / n * TAU + r(5) * TAU
    parts.push(placed(form, [cos(a) * ring, (i % 2 ? tilt : -tilt) * .5, sin(a) * ring], s, -a + (r(6) - .5), R * .4)) }
  const f = (x, y, z) => { let d = 1e9; for (const p of parts) d = min(d, p.f(x, y, z)); return d * .94 }
  const reach = ring + s * hypot(form.ext[0], form.ext[2]) * .94, tall = s * form.ext[1] + abs(tilt) * .5
  return {f, ext: [reach, tall, reach], mats: form.mats, thin: max(R * THIN_FLOOR, (form.thin || R * .1) * s), slow: (form.slow ?? 1) * 1.7, steep: form.steep,
    mat: form.mat ? (x, y, z) => { let best = parts[0], bd = 1e9; for (const p of parts) { const d = p.f(x, y, z); if (d < bd) { bd = d; best = p } } return best.mat ? best.mat(x, y, z) : 0 } : undefined,
    stripe: form.stripe ? (x, y, z) => { let best = parts[0], bd = 1e9; for (const p of parts) { const d = p.f(x, y, z); if (d < bd) { bd = d; best = p } } const q = best.local(x, y, z); return form.stripe(q[0], q[1], q[2]) } : undefined,
    grow: (x, y, z, nx, ny, nz) => { let best = parts[0], bd = 1e9; for (const p of parts) { const d = p.f(x, y, z); if (d < bd) { bd = d; best = p } } return best.grow ? best.grow(x, y, z, nx, ny, nz) : .3 },
    windows: form.windows, soft: form.soft}
}

// Nest it in itself at smaller scales, budding off its own shoulder.
export function nest(form, R, r) {
  const H = plain(form), a = r(1) * TAU
  const bud = placed(form, [cos(a) * R * .52, R * mix(.3, .55, r(2)), sin(a) * R * .52], mix(.42, .5, r(3)), r(4) * TAU, R * .38)
  const bud2 = placed(form, [cos(a + 2.4) * R * .62, -R * mix(.25, .5, r(5)), sin(a + 2.4) * R * .62], mix(.24, .3, r(6)), r(7) * TAU, R * .3)
  const f = (x, y, z) => smin(smin(H.f(x, y, z), bud.f(x, y, z), R * .1), bud2.f(x, y, z), R * .07) * .94
  const growX = max(R * .52 + bud.scale * hypot(form.ext[0], form.ext[2]) * .94, R * .62 + bud2.scale * hypot(form.ext[0], form.ext[2]) * .94),
    growY = max(R * .55 + bud.ext[1], R * .5 + bud2.ext[1])
  return {f, ext: [max(form.ext[0], growX) + R * .03, max(form.ext[1], growY) + R * .03, max(form.ext[2], growX) + R * .03], mats: form.mats,
    thin: max(R * THIN_FLOOR, (form.thin || R * .1) * .45), slow: (form.slow ?? 1) * 1.6, steep: form.steep, windows: form.windows, soft: form.soft,
    mat: form.mat ? (x, y, z) => { const d = H.f(x, y, z); return bud.f(x, y, z) < d ? bud.mat(x, y, z) : bud2.f(x, y, z) < d ? bud2.mat(x, y, z) : form.mat(x, y, z) } : undefined,
    grow: (x, y, z, nx, ny, nz) => { const d = H.f(x, y, z); return (bud.f(x, y, z) < d ? bud.grow : bud2.f(x, y, z) < d ? bud2.grow : H.grow)?.(x, y, z, nx, ny, nz) ?? .3 }}
}

// Let one melt into another: two worlds leaning together until the join forgets which was which.
export function melt(a, b, R, r) {
  const s = mix(.78, .88, r(1)), gap = R * mix(.24, .34, r(2)), lift = (r(3) - .5) * R * .4
  const A = placed(a, [-gap, -lift * .5, 0], s, r(4) * TAU, R * .42), B = placed(b, [gap, lift * .5, (r(5) - .5) * R * .2], s, r(6) * TAU, R * .42)
  const k = R * mix(.28, .42, r(7)), f = (x, y, z) => smin(A.f(x, y, z), B.f(x, y, z), k) * .92
  return {f, ext: [gap + s * max(hypot(a.ext[0], a.ext[2]), hypot(b.ext[0], b.ext[2])) * .94 + k * .3, s * max(a.ext[1], b.ext[1]) + abs(lift) * .5 + k * .3, s * max(hypot(a.ext[0], a.ext[2]), hypot(b.ext[0], b.ext[2])) * .94 + R * .1 + k * .3],
    thin: max(R * THIN_FLOOR, min(a.thin || R * .1, b.thin || R * .1) * s), slow: ((a.slow ?? 1) + (b.slow ?? 1)) * .8, steep: max(a.steep ?? 1.35, b.steep ?? 1.35),
    ...dressed(a, b, A, B)}
}

// Split along a clean cut and pull the halves apart, so the inside faces show.
export function split(form, R, r) {
  const upright = form.ext[1] > form.ext[0] * 1.25 && form.ext[1] > form.ext[2] * 1.25
  const gap = R * mix(.13, .22, r(1)), H = plain(form), axis = upright ? 1 : 0
  const half = (x, y, z, sign) => {
    const p = [x, y, z]; p[axis] -= sign * gap // back to the uncut world
    if (-sign * p[axis] > R * .45) return -sign * p[axis] // far across the cut: the plane is the nearer face
    return max(H.f(p[0], p[1], p[2]), -sign * p[axis]) // kept only on its own side of the cut
  }
  const f = (x, y, z) => min(half(x, y, z, 1), half(x, y, z, -1)) * .94
  const ext = [...form.ext]; ext[axis] += gap
  const map = (x, y, z) => { const p = [x, y, z]; p[axis] += p[axis] > 0 ? -gap : gap; return p }
  return unary(form, f, ext, form.thin || R * .1, map, {
    mat: (x, y, z) => { const p = [x, y, z], near = abs(abs(p[axis]) - gap) < R * .06 && hypot(x, y, z) < R * 1.1
      if (near && form.mats[0] !== form.mats[1]) return 1
      if (!form.mat) return 0; const q = map(x, y, z); return form.mat(q[0], q[1], q[2]) }})
}

// Wear it to lace: a regular field of round holes eaten through a solid, until light comes through everywhere.
export function lace(form, R, r) {
  const H = plain(form), cell = R * mix(.38, .5, r(1)), hole = cell * mix(.4, .47, r(2)), ox = r(3) * cell, oy = r(4) * cell, oz = r(5) * cell
  const mod = (v, o) => { const q = (v + o) / cell; return (q - floor(q) - .5) * cell }
  const f = (x, y, z) => {
    const d = H.f(x, y, z); if (d > cell) return d * .9
    const g = hypot(mod(x, ox), mod(y, oy), mod(z, oz)) - hole
    return smax(d, -g, R * .035) * .88
  }
  return unary(form, f, [...form.ext], max(R * THIN_FLOOR, min(form.thin || R * .1, cell - hole * 2 + R * .05)), (x, y, z) => [x, y, z])
}

export const OPERATORS = {hollow, windows, twist, bend, orbit, nest, melt, split, lace}

// ---- The grammar: which chains are good, which are never made, and which are rare enough to be wonders ----
// Cost is a rough multiple of a plain stone's meshing work, from the Node cost table. A chain may not cost
// more than the dearest plain kind, so dear kinds mostly travel alone and cheap kinds do the combining.
export const COST = {stone: 1, planet: 1.1, towers: 1.2, hall: 1.2, bridge: 1.9, bloom: 1.7, fruit: 1.9, cavern: 2.2, tree: 2.3, ribbon: 2.3, rings: 2.5, folds: 3.1,
  doorway: 1, parasol: 1.3, egg: 1, cloud: 1.2}
const SOLID = ["stone", "planet", "fruit", "cavern", "egg", "cloud"] // can be hollowed, windowed or laced
const SHEET = ["folds", "ribbon", "bloom", "parasol"] // already thin: never a host for cutting, never a small guest
const GUESTS = ["stone", "planet", "tree", "towers", "bridge", "rings", "bloom", "fruit", "doorway", "egg", "cloud", "hall"]
const BUDGET = 3.3
// The strangest, kept rare: each is a whole recipe, met about once in a few dozen worlds.
const RARE = [
  ["orbit", "bloom", null], ["melt", "cavern", "cloud"], ["lace", "tree", null], ["melt", "folds", "ribbon"],
  ["nest", "rings", null], ["hollow", "egg", "bloom"], ["orbit", "doorway", null], ["split", "planet", null],
  ["windows", "stone", "tree"], ["melt", "cloud", "towers"],
]
const pick = (list, x) => list[min(list.length - 1, floor(x * list.length))]

// composeWorld(kind, R, r, makeKind) -> {form, recipe}. makeKind(kind, R, rOffset) builds a plain world.
// Plain worlds remain common; composition is the larger share, two operators the smaller, rare the smallest.
export function composeWorld(kind, R, r, makeKind) {
  const base = makeKind(kind, R, 0), roll = r(200)
  if (roll < .3) return {form: base, recipe: kind}
  const guestKind = (op, salt) => {
    let g = pick(GUESTS, r(salt))
    if (g === kind || SHEET.includes(g) || (COST[kind] ?? 1.5) + (COST[g] ?? 1.5) * .55 > BUDGET) g = pick(["stone", "planet", "egg", "cloud"], r(salt + 1))
    if (g === kind) g = kind === "stone" ? "planet" : "stone"
    return g
  }
  const apply = (form, hostKind, op, salt) => {
    const rr = n => r(salt + n)
    if (op === "hollow" || op === "windows" || op === "melt") {
      const g = guestKind(op, salt + 20), guest = makeKind(g, R, salt + 40)
      return {form: OPERATORS[op](form, guest, R, rr), recipe: `${op}(${hostKind},${g})`}
    }
    return {form: OPERATORS[op](form, R, rr), recipe: `${op}(${hostKind})`}
  }
  const vast = R > 15, calm = ["twist", "bend", "split"] // a giant is seen whole and from far: it keeps its own form, turned or parted. Smaller copies of it would be too thin for its grid
  if (roll < .345 && !vast) { // rare
    const [op, hostKind, guest] = pick(RARE, r(201))
    const host = hostKind === kind ? base : makeKind(hostKind, R, 60)
    if (guest) return {form: OPERATORS[op](host, makeKind(guest, R, 90), R, n => r(210 + n)), recipe: `rare ${op}(${hostKind},${guest})`}
    return {form: OPERATORS[op](host, R, n => r(210 + n)), recipe: `rare ${op}(${hostKind})`}
  }
  const unaryOps = ["twist", "bend", "orbit", "nest", "split"]
  const binaryOps = SOLID.includes(kind) ? ["hollow", "windows", "melt"] : ["melt"]
  const ops = [...unaryOps, ...binaryOps, ...(SOLID.includes(kind) ? ["lace"] : [])]
  // Dear kinds get one gentle operator at most; cheap kinds may chain two.
  const dear = (COST[kind] ?? 1.5) > 2.1
  let op = pick(dear || vast ? calm : ops, r(202))
  let out = apply(base, kind, op, 220)
  if (!dear && roll >= .84) { // a second operator, always a bend or twist over the first, never two cuts
    const second = pick(["twist", "bend"], r(203))
    out = {form: OPERATORS[second](out.form, R, n => r(260 + n)), recipe: `${second}(${out.recipe})`}
  }
  return out
}
