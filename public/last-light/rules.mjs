// Last Light. The whole game, with no drawing, clock or network in it.
// Hold: a line catches something and whirls it, hotter and hotter.
// Let go: it flies where you point. Whatever glows hurts. Nothing else does.
// Press as something hot arrives and you catch it, ready to send back.
// Hold a coral and it is you who whirls, and you who flies.
// The same seed and the same inputs always give the same match.
import { GIFTS, bend, pairsOf } from "./gifts.mjs?v=5";
export const STEP = 1 / 60;
export const RULES = {
  players: 24, radius: 2800,
  start: 60, most: 200, bright: 110, leak: .05, last: 24,
  swim: 420, nimble: 2, laden: .2, drag: .9, wall: .0008, top: 1250,
  reach: 330, reel: 620,
  // The whirl: seconds held until warm, hot and white hot, and the speed at each.
  heat: [0, .38, .95, 1.7], stone: [260, 560, 740, 930], self: [300, 520, 680, 850],
  tired: 3.1, grip: 1.5, orbit: 46, swing: 120,
  // Letting go as the whirl already points there is clean, and faster.
  clean: .42, cleanly: 1.17, against: 1.9, clumsy: .82, assist: .12,
  // A throw nobody aims goes for the nearest rival this close, where it is now. One you
  // point yourself goes for whoever is nearest that line, and meets where they will be.
  seek: 600, far: 780, sure: 0, lead: .85, cone: .28,
  cool: 380, hotDrag: .25, hotWall: .0006,
  catch: .33, sharp: .14, whiff: .34, eager: .12, rally: 1.09,
  bite: 1, bitten: .107, brush: .5, worn: 1.1, guard: .9, steal: .42, prize: 18, lose: .7, daze: .75, steady: 2.2,
  // What may be taken hold of (null is everything), and whether anyone can dash. The small
  // seas of the way in leave moves out, for you and your rivals alike.
  takes: null, dashes: true,
  burst: 430, burstCost: 4, burstRest: .42, bursting: .3, shove: 420,
  drain: 6, corals: 120, stones: 84, motes: 240,
  // seconds: wait, then close to this share of the first radius
  tides: [[26, 14, .68], [18, 12, .44], [15, 11, .27], [14, 10, .16], [28, 8, .1], [12, 10, 0]],
  // By the end every hit counts for more, and nobody is left a last flicker.
  // So matches end with a throw, not with the clock.
  // The first seconds are for finding your hands: hits grow to full weight by `ripe`.
  young: .55, ripe: 20,
  charged: 3, charge: 1.4, charging: .045, chargeMost: 3,
  // While the song lifts, whatever is whirled heats this much faster, for everyone.
  swell: 5, swelling: 1.7,
  pearls: [38, 86], pearlLight: 70, pearlFeed: 11,
  blooms: 6, bloomsEach: 2, slots: 3,
};

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Every sea has a shape, so where to swim is a new question each time.
// Each returns [x, y, size] in the order the reef should grow.
const ring = (r, n, gaps, turn, size) => Array.from({ length: n }, (_, i) => i / n).filter(t => Math.abs(((t * gaps) % 1) - .5) > .17).map(t => [Math.cos(t * 6.283 + turn) * r, Math.sin(t * 6.283 + turn) * r, size(t)]);
export const REEFS = [
  { id: "open", name: "Open reef", grow: () => [] },
  { id: "giants", name: "The Giants", grow: (rnd, R) => { const a = rnd() * 6.283; return [[0, 0, 150], ...Array.from({ length: 9 }, (_, i) => { const d = i < 4 ? .36 : .7, t = a + (i < 4 ? i / 4 : (i - 4) / 5 + .1) * 6.283; return [Math.cos(t) * R * d, Math.sin(t) * R * d, 95 + rnd() * 45]; })]; } },
  { id: "rings", name: "The Rings", grow: (rnd, R) => [.2, .44, .69].flatMap((d, i) => ring(R * d, 12 + i * 15, 3 + i, rnd() * 6.283, () => 34 + rnd() * 26)) },
  { id: "spiral", name: "The Spiral", grow: (rnd, R) => { const a = rnd() * 6.283, way = rnd() < .5 ? 1 : -1; return [0, 1].flatMap(arm => Array.from({ length: 34 }, (_, i) => { const t = (i + 2) / 36, th = a + arm * 3.1416 + way * t ** .7 * 7.4; return [Math.cos(th) * R * t * .95, Math.sin(th) * R * t * .95, 28 + t * 34 + rnd() * 10]; })); } },
  { id: "rivers", name: "The Rivers", grow: (rnd, R) => { const a = rnd() * 3.1416, c = Math.cos(a), s = Math.sin(a), bend = 180 + rnd() * 160, ph = rnd() * 6.283; return [-.62, -.2, .22, .64].flatMap((o, k) => Array.from({ length: 21 }, (_, i) => { const u = (i / 20 - .5) * 1.9 * R, v = o * R + Math.sin(u / 620 + ph) * bend; return (i + k * 3) % 7 === 0 ? null : [u * c - v * s, u * s + v * c, 34 + rnd() * 26]; }).filter(Boolean)); } },
  { id: "isles", name: "The Isles", grow: (rnd, R) => { const a = rnd() * 6.283; return [[0, 0], ...Array.from({ length: 7 }, (_, i) => { const d = i % 2 ? .4 : .72, t = a + i / 7 * 6.283; return [Math.cos(t) * R * d, Math.sin(t) * R * d]; })].flatMap(([x, y]) => [[x, y, 78], ...Array.from({ length: 9 }, () => { const t = rnd() * 6.283, d = 190 + rnd() * 190; return [x + Math.cos(t) * d, y + Math.sin(t) * d, 28 + rnd() * 22]; })]); } },
];
const size = light => 17 + 1.2 * Math.sqrt(light);
const mass = light => .6 + .09 * Math.sqrt(light);
export const heft = { size, mass };
const len = Math.hypot, turn = a => Math.atan2(Math.sin(a), Math.cos(a));

// How hot a whirl is after this many seconds: 0 cold, 1 warm, 2 hot, 3 white hot.
export function warmth(wound, R, most = 3) {
  let t = 0; while (t < most && wound >= R.heat[t + 1]) t++;
  return t;
}
export function pace(wound, table, R, most = 3) {
  const t = warmth(wound, R, most);
  if (t >= most) return table[most];
  return table[t] + (table[t + 1] - table[t]) * (wound - R.heat[t]) / (R.heat[t + 1] - R.heat[t]);
}
// What one hot thing takes, by how fast it was going.
export const loss = (speed, R) => R.bite + Math.max(0, speed - R.cool) * R.bitten;

// Where letting go now would send what you hold, how fast, and how well timed.
// The dotted line draws the same answer.
export function release(j, R, foes) {
  const b = j.line, self = b.kind === "coral", from = self ? j : b;
  const [ax, ay] = j.aim, far = len(ax, ay), near = !self && far > 1 && far < 130;
  const x = self || near ? ax : j.x + ax - b.x, y = self || near ? ay : j.y + ay - b.y;
  const dx = b.x - j.x, dy = b.y - j.y, side = (self ? -1 : 1) * j.spin;
  const along = Math.atan2(dx * side, -dy * side);
  const foe = !self && j.near && j.foe && !j.foe.out ? j.foe : null;
  let to = !far ? along : j.near ? Math.atan2(ay, ax) : Math.atan2(y, x);
  if (foe) { const t = len(foe.x - b.x, foe.y - b.y) / Math.max(j.fast, pace(j.wound, R.stone, R, j.k.most)) * (j.auto ? R.sure : R.lead); to = Math.atan2(foe.y + foe.vy * t - b.y, foe.x + foe.vx * t - b.x); }
  const off = Math.abs(turn(to - along)), heat = warmth(j.wound, R, j.k.most);
  // The sea never times a throw for you, so a clean one is always your own doing.
  const how = !heat ? "cold" : off < R.clean ? foe && j.auto ? "fair" : "clean" : off > R.against ? "clumsy" : "fair";
  let speed = Math.max(j.fast, pace(j.wound, self ? R.self : R.stone, R, j.k.most));
  speed = Math.min(R.top, speed * (how === "clean" ? R.cleanly : how === "clumsy" ? R.clumsy : 1));
  // A throw that nearly points at a rival bends to meet it.
  let mark = foe && foes ? [foe, to] : null, best = j.assist ?? R.assist;
  if (heat && foes && !j.near) for (const f of foes) {
    if (f === j || f === b || f.out) continue;
    const t = Math.min(1, len(f.x - from.x, f.y - from.y) / speed), fx = f.x + f.vx * t * .8 - from.x, fy = f.y + f.vy * t * .8 - from.y, d = len(fx, fy);
    if (d > 760) continue;
    const miss = Math.abs(turn(Math.atan2(fy, fx) - to)) - f.r / Math.max(60, d);
    if (miss < best) { best = miss; mark = [f, Math.atan2(fy, fx)]; }
  }
  if (mark) to = mark[1];
  return { x: Math.cos(to) * speed, y: Math.sin(to) * speed, speed, heat, how, mark: mark?.[0] || null };
}

export function createMatch({ seed = 1, rules: change = {}, players, gifts = [] } = {}) {
  const R = { ...RULES, ...change };
  if (players) R.players = players;
  const rnd = random(seed);
  const jellies = [], bodies = [], motes = [], burns = [], events = [];
  let id = 0, time = 0, chargedAt = -1, swellAt = -99, lifting = false, alive = R.players, winner = null;
  const tide = { x: 0, y: 0, r: R.radius, from: null, to: null, stage: -1, phase: "wait", left: 0 };
  const say = (kind, detail) => events.push({ kind, time, ...detail });

  const disc = (r, inner = 0) => {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(inner * inner + rnd() * (r * r - inner * inner));
    return [Math.cos(a) * d, Math.sin(a) * d];
  };
  function place(r, gap, tries = 30, cx = 0, cy = 0) {
    let best = null, room = -Infinity;
    for (let i = 0; i < tries; i++) {
      let [x, y] = disc(r); x += cx; y += cy;
      let free = Infinity;
      for (const b of bodies) if (!b.gone) free = Math.min(free, len(b.x - x, b.y - y) - b.r);
      if (free > room) { room = free; best = [x, y]; }
      if (free > gap) break;
    }
    return best;
  }
  function body(kind, x, y, r, m) {
    const b = { id: id++, kind, x, y, vx: 0, vy: 0, r, m, w: m === Infinity ? 0 : 1 / m, gone: false,
      by: -1, hot: false, rally: 0, thrownAt: -9, holder: null };
    bodies.push(b);
    return b;
  }

  /* ------------------------------------------------ the first sea */
  // Everyone starts on a wide ring, equally far from the middle and each other, with
  // a stone, a coral and a bloom of three gifts already within a moment's swim.
  const seats = Array.from({ length: R.players }, (_, i) => {
    const a = (i + .5) / R.players * Math.PI * 2, d = R.radius * (.8 - .24 * (i % 2));
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, a };
  });
  for (const s of seats) {
    const way = s.a + (rnd() < .5 ? 1 : -1) * (1.7 + rnd() * .4);
    s.stone = [s.x + Math.cos(way) * 190, s.y + Math.sin(way) * 190];
    body("coral", s.x - Math.cos(way) * 230, s.y - Math.sin(way) * 230, 30 + rnd() * 14, Infinity).look = rnd();
  }
  const land = R.reef ?? REEFS[Math.floor(rnd() * REEFS.length)].id;
  const kept = seats.map(s => body("seat", s.x, s.y, 130, 1)).concat(seats.map(s => body("seat", s.x - Math.cos(s.a) * 300, s.y - Math.sin(s.a) * 300, 125, 1)));
  // A shaped sea grows its reef along the shape, and scatters the rest.
  const shape = REEFS.find(f => f.id === land)?.grow(rnd, R.radius) || [];
  for (const [x, y, r] of shape) if (len(x, y) < R.radius * .97 && bodies.length < R.corals * 1.25 && bodies.every(b => len(b.x - x, b.y - y) > b.r + r + 58)) body("coral", x, y, r, Infinity).look = rnd();
  for (let i = bodies.filter(b => b.kind === "coral").length; i < R.corals * (shape.length ? .9 : 1); i++) {
    const r = 24 + rnd() * rnd() * 46, [x, y] = place(R.radius * .98, 130);
    body("coral", x, y, r, Infinity).look = rnd();
  }
  for (const s of kept) bodies.splice(bodies.indexOf(s), 1);
  // Coral never moves, so each patch of sea remembers the coral that can touch it.
  const reef = new Map(), cell = v => Math.floor(v / 160) + 2048;
  const cells = c => {
    const far = c.r + size(R.most) + 8, all = [];
    for (let x = cell(c.x - far); x <= cell(c.x + far); x++) for (let y = cell(c.y - far); y <= cell(c.y + far); y++) all.push(x * 4096 + y);
    return all;
  };
  const settle = c => { for (const key of cells(c)) { if (!reef.has(key)) reef.set(key, []); reef.get(key).push(c); } };
  for (const c of bodies) settle(c);
  // Only a sea that travels with its swimmer, as the lesson does, may set coral down elsewhere.
  function replant(c, x, y) { for (const key of cells(c)) { const at = reef.get(key); at.splice(at.indexOf(c), 1); } c.x = x; c.y = y; settle(c); }
  function stone(x, y, r = 16 + rnd() * 8) { const b = body("stone", x, y, r, (r / 20) ** 2 * 1.3); b.look = rnd(); return b; }
  for (let i = 0; i < R.stones; i++) stone(...(seats[i]?.stone || place(R.radius * .92, 60)));
  for (let i = 0; i < R.players; i++) {
    const j = body("jelly", seats[i].x, seats[i].y, size(R.start), mass(R.start));
    Object.assign(j, { slot: i, light: R.start, aim: [0, 0], hold: false, line: null, burstAt: -9,
      spin: 1, wound: 0, fast: 0, caught: 0, ready: false, eager: null, eagerFor: "", eagerUntil: 0, wants: null, to: [0, 0], wornUntil: 0, emptyUntil: 0, dazedUntil: 0, steadyUntil: 0, guardUntil: 0, moonAt: 0,
      shed: 0, place: 0, outs: 0, catches: 0, clean: 0, latchedAt: 0, dealt: 0, out: false, dark: 0, grazeAt: 0, blockedAt: -99, lastHurt: -1,
      gifts: [...(gifts[i] || [])], k: null, assist: undefined, auto: false, near: false, foe: null, from: -1, tappedAt: -9 });
    j.k = bend(j.gifts); weigh(j); jellies.push(j);
  }
  for (let i = 0; i < R.motes; i++) mote(...disc(R.radius * .96), 0, 0, 2);
  function mote(x, y, vx, vy, light, wait = 0) { motes.push({ x, y, vx, vy, light, at: time + wait, id: id++ }); }

  // A bag deals every gift once before any repeats, so a match is never all one thing.
  let bag = [], blooms = 0;
  function deal(not) {
    if (bag.length < 3) { const all = Object.keys(GIFTS).filter(g => !bag.includes(g)); for (let i = all.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [all[i], all[k]] = [all[k], all[i]]; } bag = [...all, ...bag]; }
    for (let i = bag.length - 1; i >= 0; i--) if (!not.includes(bag[i])) return bag.splice(i, 1)[0];
    return bag.pop();
  }
  function pod(x, y, gift, bloom = -1) {
    const b = body("pod", x, y, 16, .35);
    b.gift = gift; b.at = time + .5; b.bloom = bloom;
    return b;
  }
  // Three gifts grow together. Take one and the other two close.
  function bloom(x, y) {
    const n = blooms++, a = rnd() * 6.28, had = [];
    for (let i = 0; i < 3; i++) { const g = deal(had); had.push(g); pod(x + Math.cos(a + i * 2.094) * 82, y + Math.sin(a + i * 2.094) * 82, g, n); }
    say("bloom", { x, y });
  }
  if (R.blooms) { for (const s of seats) bloom(s.x - Math.cos(s.a) * 300, s.y - Math.sin(s.a) * 300); for (let i = 0; i < R.blooms; i++) bloom(...place(R.radius * .4, 150)); }
  function take(j, b) {
    if (b.gone || b.at > time || j.gifts.includes(b.gift)) return;
    // With full hands a gift is only swapped on purpose, by taking hold of it.
    if (j.gifts.length >= R.slots && j.line !== b) return;
    b.gone = true;
    if (b.bloom >= 0) for (const o of bodies) if (o.bloom === b.bloom && !o.gone) { o.gone = true; if (o.holder) drop(o.holder, "gone"); say("wither", { x: o.x, y: o.y, gift: o.gift }); }
    if (b.holder) drop(b.holder, "taken");
    const before = [...j.gifts]; j.gifts.push(b.gift);
    if (j.gifts.length > R.slots) scatterGift(j, j.gifts.shift());
    const had = pairsOf(before); j.k = bend(j.gifts); weigh(j);
    say("gift", { slot: j.slot, gift: b.gift, x: b.x, y: b.y });
    for (const pair of pairsOf(j.gifts)) if (!had.includes(pair)) say("pair", { slot: j.slot, pair });
  }
  function scatterGift(j, gift) {
    const a = rnd() * Math.PI * 2, b = pod(j.x + Math.cos(a) * 30, j.y + Math.sin(a) * 30, gift);
    b.vx = j.vx * .3 + Math.cos(a) * 190; b.vy = j.vy * .3 + Math.sin(a) * 190; b.at = time + 1.1; b.sinks = time + 13;
  }
  function weigh(j) { j.r = size(j.light); j.m = mass(j.light) * j.k.mass; j.w = 1 / j.m; }
  function feed(j, light) { j.light = Math.min(R.most, j.light + light); weigh(j); }

  /* ------------------------------------------------ hold */
  const dazed = j => j.dazedUntil > time;
  const dashing = j => time - j.burstAt < R.bursting;
  const untouchable = j => j.k.ghost && time - j.burstAt < j.k.ghost;
  // The same stone thrown again is another throw.
  const flight = b => b.id + ":" + Math.max(b.thrownAt || 0, b.burstAt || 0);
  // Something about to hit you, and how many seconds away it is.
  function incoming(j, within = 1) {
    let best = null, soon = within;
    for (const b of bodies) {
      if (b === j || b.gone || b.holder || !(b.hot || (b.kind === "jelly" && dashing(b)))) continue;
      if (b.by === j.slot && !(b.back > 0)) continue;
      const x = b.x - j.x, y = b.y - j.y, vx = b.vx - j.vx, vy = b.vy - j.vy, vv = vx * vx + vy * vy;
      if (vv < 32000) continue;
      const near = -(x * vx + y * vy) / vv, r = b.r + j.r + 26 * j.k.catch;
      if (near < -.03) continue;
      const mx = x + vx * near, my = y + vy * near, miss = mx * mx + my * my;
      if (miss > r * r) continue;
      const t = Math.max(0, near - Math.sqrt((r * r - miss) / vv));
      if (t < soon) { soon = t; best = b; }
    }
    return best && { body: best, in: soon, flight: flight(best) };
  }
  // The same function lights up the thing a press would grab, so the choice
  // is always visible before it is made.
  function target(j, stretch = 1) {
    const [ax, ay] = j.near ? j.to : j.aim, far = len(ax, ay);
    if (!far && !j.near) return null;
    const ux = ax / (far || 1), uy = ay / (far || 1), reach = R.reach * j.k.reach * stretch, d = Math.min(far, reach);
    let best = null, score = Infinity;
    for (const b of bodies) {
      if (b === j || b.gone || b.holder || (R.takes && !R.takes.includes(b.kind))) continue;
      // A rival can only be held while dazed. Awake, it has to be caught.
      if (b.kind === "jelly" && !(b.dazedUntil > time && b.steadyUntil <= time)) continue;
      if (b.kind === "pod" && j.gifts.includes(b.gift)) continue;
      // Hot things are only ever caught, never picked out of the water early.
      if (b.hot) continue;
      const dx = b.x - j.x, dy = b.y - j.y, gap = len(dx, dy);
      if (gap - b.r > reach || gap < 1) continue;
      const off = Math.acos(Math.max(-1, Math.min(1, (dx * ux + dy * uy) / gap)));
      // Hands with nothing to point with take the closest stone or stunned rival, whichever
      // way it lies. Anything else has to be swum at.
      if (off > .8 + b.r / gap && !(j.near && (b.kind === "stone" || b.kind === "jelly"))) continue;
      const s = j.near ? gap - b.r + off * 40 + (b.kind === "coral" ? 120 : b.kind === "jelly" ? -90 : 0) : Math.max(0, len(dx - ux * d, dy - uy * d) - b.r) + off * 90 - (b.kind === "jelly" ? 90 : b.kind === "pearl" ? 40 : 0);
      if (s < score) { score = s; best = b; }
    }
    return best;
  }
  function press(j) {
    if (dazed(j)) return;
    const hot = incoming(j, R.catch * j.k.catch);
    if (hot) return time >= j.emptyUntil ? seize(j, hot) : say("miss", { slot: j.slot, why: "late" });
    // Pressed a blink too soon and still holding: it counts when it gets there, and it
    // comes before anything that happens to lie in reach.
    const soon = incoming(j, .9), near = R.catch * j.k.catch + R.eager;
    if (soon && soon.in < near && time >= j.emptyUntil) { j.eager = soon.body; j.eagerFor = soon.flight; j.eagerUntil = time + near + .1; j.emptyUntil = time + R.whiff; return say("miss", { slot: j.slot, why: "early", near: true }); }
    // Held too long, your arms need a moment. A catch is still yours.
    if (j.wornUntil > time) return say("miss", { slot: j.slot, why: "worn" });
    const b = target(j);
    if (!b) {
      if (time >= j.emptyUntil) j.emptyUntil = time + R.whiff;
      // What you were plainly going for, though it is not in reach yet.
      const ahead = target(j, 2); j.wants = ahead?.kind === "coral" ? ahead : null;
      return say("miss", { slot: j.slot, why: soon ? "early" : "empty" });
    }
    latch(j, b);
  }
  // Holding on with an empty hand takes the first stone that comes into reach, or the
  // coral you were making for. A gift, a pearl or a rival always takes a fresh press.
  function reaching(j) {
    if (dazed(j)) return;
    if (j.eager && (time > j.eagerUntil || j.eager.gone || j.eager.holder || flight(j.eager) !== j.eagerFor || !(j.eager.hot || (j.eager.kind === "jelly" && dashing(j.eager))))) j.eager = null;
    if (j.eager) { const hot = incoming(j, R.catch * j.k.catch); if (hot && hot.body === j.eager) { j.eager = null; seize(j, hot); } return; }
    if (j.wornUntil > time) return;
    const b = target(j); if (b && (b.kind === "stone" || b === j.wants)) latch(j, b);
  }
  function latch(j, b) {
    const dx = b.x - j.x, dy = b.y - j.y, vx = j.vx - b.vx, vy = j.vy - b.vy, side = dx * vy - dy * vx;
    j.line = b; if (b.kind !== "coral") b.holder = j;
    j.latchedAt = time; j.rest = len(dx, dy); j.caught = 0;
    if (b.kind === "coral") {
      // Whatever speed you bring to a coral, you keep.
      j.spin = Math.abs(side) > 40 * j.rest ? -Math.sign(side) : j.aim[0] * -dy + j.aim[1] * dx > 0 ? -1 : 1;
      j.fast = Math.min(R.self[3], Math.abs(side) / j.rest); j.wound = since(j.fast * .97, R.self, j.k.most);
    } else { j.spin = j.aim[0] * -dy + j.aim[1] * dx > 0 ? 1 : -1; j.fast = 0; j.wound = j.k.warm ? R.heat[1] : 0; }
    if (b.kind === "jelly") { b.hot = false; if (b.line) drop(b, "held"); }
    say("grab", { slot: j.slot, target: b.id, on: b.kind });
  }
  function since(speed, table, most) {
    let t = 0; while (t < most && speed >= table[t + 1]) t++;
    return t >= most ? R.heat[most] : R.heat[t] + Math.max(0, speed - table[t]) / (table[t + 1] - table[t]) * (R.heat[t + 1] - R.heat[t]);
  }
  // Caught. It keeps its speed, and gains a little each time it changes hands.
  function seize(j, { body: b, in: when }) {
    const from = b.kind === "jelly" && !b.hot ? b.slot : b.by, speed = Math.max(R.stone[1], len(b.vx - j.vx * .3, b.vy - j.vy * .3)), own = b.by === j.slot, sharp = when < R.sharp * j.k.catch || (own && !!j.k.echo);
    const dx = b.x - j.x, dy = b.y - j.y;
    j.line = b; b.holder = j; j.latchedAt = time; j.rest = len(dx, dy); j.caught = time;
    j.spin = dx * (b.vy - j.vy) - dy * (b.vx - j.vx) > 0 ? 1 : -1;
    b.rally++; j.catches++;
    j.fast = Math.min(R.top, speed * (sharp ? R.rally * 1.06 : R.rally));
    if (own && j.k.juggle) j.fast = Math.max(j.fast, R.stone[3]);
    j.wound = Math.max(R.heat[1], since(j.fast, R.stone, j.k.most));
    b.hot = false; b.back = 0; b.by = j.slot; j.from = from; j.guardUntil = Math.max(j.guardUntil, time + .2);
    if (b.kind === "jelly") { b.dazedUntil = time + .5; if (b.line) drop(b, "held"); }
    // Light comes from a rival's throw. Your own gives you nothing you did not have.
    if (j.k.mirror && !own) feed(j, j.k.mirror);
    if (j.k.moon && !own) j.moonAt = Math.min(j.moonAt, Math.max(time + .6, j.blockedAt + 34));
    say("catch", { slot: j.slot, from, target: b.id, on: b.kind, sharp, rally: b.rally, speed: j.fast, x: b.x, y: b.y });
  }

  // Who a throw from a thumb, a stick or the keys goes for. Pointed, it is whoever is nearest
  // that line. Otherwise the nearest with clear water between, whoever threw what you caught
  // before that, and the same one as a moment ago if it is close.
  const rocks = bodies.filter(b => b.kind === "coral");
  function seek(j) {
    const b = j.line; let best = null, score = Infinity;
    if (!j.near || (b?.kind !== "stone" && b?.kind !== "jelly")) return null;
    const aim = Math.atan2(j.aim[1], j.aim[0]);
    for (const f of jellies) {
      if (f === j || f === b || f.out) continue;
      const x = f.x - j.x, y = f.y - j.y, d = len(x, y); if (d - f.r > (j.auto ? R.seek : R.far)) continue;
      let s = Math.abs(turn(Math.atan2(y, x) - aim)) - f.r / Math.max(60, d);
      if (!j.auto) { if (s > R.cone) continue; }
      else {
        const shut = rocks.some(c => { const t = ((c.x - j.x) * x + (c.y - j.y) * y) / (d * d || 1); return t > 0 && t < 1 && len(c.x - j.x - x * t, c.y - j.y - y * t) < c.r + b.r; });
        s = d + (shut ? 260 : 0) + (f.guardUntil > time ? 90 : 0) - (f === j.foe ? 70 : 0) - (j.caught && f.slot === j.from ? 400 : 0);
      }
      if (s < score) { score = s; best = f; }
    }
    return best;
  }

  /* ------------------------------------------------ let go */
  function drop(j, why) {
    const b = j.line;
    if (!b) return;
    j.line = null; if (b.holder === j) b.holder = null;
    if (b.kind === "jelly") b.steadyUntil = time + R.steady;
    say("release", { slot: j.slot, target: b.id, on: b.kind, why, how: "cold", heat: 0, speed: 0 });
  }
  function letGo(j) {
    const b = j.line;
    if (!b) return;
    if (b.kind === "pod" || b.kind === "pearl") return drop(j, "chose");
    j.foe = seek(j); const go = release(j, R, jellies), self = b.kind === "coral", on = self ? j : b;
    j.line = null; if (b.holder === j) b.holder = null;
    if (!go.heat && !self) j.tappedAt = time;
    if (go.heat || !self) {
      on.vx = go.x; on.vy = go.y; on.by = j.slot; on.hot = go.heat > 0; on.heat = go.heat; on.thrownAt = time; on.back = 0; on.struck = null; on.volley = 0; on.prey = null; on.pierce = false;
      if (self) { on.past = b; on.comet = !!j.k.meteor && go.heat > 0; if (on.comet) { on.vx *= j.k.meteor; on.vy *= j.k.meteor; } }
      if (!self) { const recoil = go.speed * .12 * Math.min(1.5, b.m / j.m); j.vx -= go.x / go.speed * recoil; j.vy -= go.y / go.speed * recoil; }
      if (!self && go.heat) { b.split = !!j.k.splinter && b.kind === "stone"; b.seeks = j.k.seeker || 0; b.pierce = !!j.k.pierce && !!j.caught; b.returns = j.k.returns && b.kind === "stone" ? j : null; b.comet = !!j.k.comet; b.arcs = j.k.arc || 0; b.jumps = j.k.jumps || 1; b.kin = j.k; b.hurl = b.kind === "stone" ? j.k.hurl : 1; }
      if (go.how === "clean") j.clean++;
      if (b.kind === "jelly") { b.steadyUntil = time + R.steady; b.dazedUntil = time + (go.heat ? .55 : .15); }
    }
    say("release", { slot: j.slot, target: b.id, on: b.kind, why: "chose", how: go.how, heat: go.heat, auto: j.auto, speed: go.speed, caught: j.caught > 0, rally: b.rally || 0 });
  }
  // Everything near is thrown outwards. What was flying at you flies away, and is yours.
  function ripple(j, wide) {
    for (const b of bodies) {
      if (b === j || b.gone || !b.w || b.holder === j) continue;
      const dx = b.x - j.x, dy = b.y - j.y, g = len(dx, dy);
      if (g > wide + b.r || !g) continue;
      if (b.hot && b.by !== j.slot && !b.holder) { const s = Math.max(R.stone[1], len(b.vx, b.vy)); b.vx = dx / g * s; b.vy = dy / g * s; b.by = j.slot; b.hurl = 1; b.struck = null; b.back = 0; b.returns = null; if (b.kind !== "jelly") continue; }
      const p = 420 * (1 - g / (wide + 105)) * Math.min(1.2, b.w); b.vx += dx / g * p; b.vy += dy / g * p;
      if (b.kind === "jelly") daze(b, j, .7);
    }
    say("ripple", { slot: j.slot, x: j.x, y: j.y, r: wide });
  }
  function burst(j) {
    const moving = len(...j.to) > 1, [ax, ay] = moving ? j.to : j.aim, d = len(ax, ay), cost = j.k.light ? 0 : R.burstCost;
    if (!d || time - j.burstAt < (j.k.rest || R.burstRest) || j.light <= cost + 1) return say("refused", { slot: j.slot, poor: j.light <= cost + 1 });
    const held = j.holder;
    // Held fast, a dash is how you slip the line. It takes a moment to come.
    if (held) { if (time - held.latchedAt < .3) return; drop(held, "slipped"); j.dazedUntil = 0; }
    else if (dazed(j)) return;
    j.light -= cost; j.burstAt = time; j.drunk = null; weigh(j);
    if (j.line?.kind === "coral") letGo(j);
    // A dash always goes where it points, whatever you were doing before.
    const along = Math.max(0, (j.vx * ax + j.vy * ay) / d), speed = Math.min(R.top, along + R.burst);
    j.vx = ax / d * speed + (j.vx - ax / d * along) * .25; j.vy = ay / d * speed + (j.vy - ay / d * along) * .25;
    if (j.k.ripple) ripple(j, j.k.ripple);
    if (cost) for (let i = 0; i < 2; i++) mote(j.x - ax / d * j.r, j.y - ay / d * j.r, -ax / d * 90 + (rnd() - .5) * 120, -ay / d * 90 + (rnd() - .5) * 120, R.burstCost / 4, .5);
    say("burst", { slot: j.slot, slipped: !!held });
  }
  // Dazed: whatever you held falls, and for a moment you can be taken hold of.
  function daze(j, by, seconds = R.daze) {
    if (j.steadyUntil > time || j.out || j.guardUntil > time || untouchable(j)) return false;
    const had = j.line; if (had) drop(j, "knocked");
    j.hot = false; j.dazedUntil = time + seconds; j.lastBy = by.slot; j.lastByAt = time;
    say("daze", { slot: j.slot, by: by.slot, lost: had && had.kind !== "coral" ? had.kind : null, x: j.x, y: j.y });
    return true;
  }

  /* ------------------------------------------------ being hit */
  function scatter(j, light, vx, vy, to = null) {
    const n = Math.max(3, Math.min(24, Math.round(light / 3)));
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, s = 60 + rnd() * 240;
      mote(j.x, j.y, vx * .35 + Math.cos(a) * s, vy * .35 + Math.sin(a) * s, light / n, .3); if (to) motes[motes.length - 1].to = to;
    }
  }
  function out(j, by, how) {
    if (j.out || winner) return;
    if (j.k.ember) {
      j.light = j.k.ember; j.gifts = j.gifts.filter(g => g !== "ember"); j.k = bend(j.gifts); weigh(j);
      j.guardUntil = time + 1.2; j.dazedUntil = 0; if (j.holder) drop(j.holder, "slipped");
      return say("ember", { slot: j.slot, x: j.x, y: j.y });
    }
    if (j.line) drop(j, "out"); if (j.holder) drop(j.holder, "out");
    // Two gifts are left for whoever gets there. They soon sink.
    for (const g of j.gifts.slice(-2)) scatterGift(j, g);
    j.out = j.gone = true; j.place = alive--; j.outAt = time;
    // Putting out a rival is worth the risk: the last of their light is yours.
    if (by >= 0 && by !== j.slot) { jellies[by].outs++; if (!jellies[by].out) { feed(jellies[by], R.prize); say("steal", { slot: by, from: j.slot, light: R.prize }); } }
    say("out", { slot: j.slot, by: by === j.slot ? -1 : by, how, place: j.place, x: j.x, y: j.y });
    if (alive === 2) say("duel", { slots: jellies.filter(k => !k.out).map(k => k.slot) });
    if (alive === 1) { winner = jellies.find(k => !k.out); winner.place = 1; say("win", { slot: winner.slot }); }
  }
  const charge = () => chargedAt < 0 ? Math.min(1, R.young + (1 - R.young) * time / R.ripe) : Math.min(R.chargeMost, R.charge + (time - chargedAt) * R.charging);
  // A graze takes light and nothing else. It never shields you from what comes next.
  function graze(j, kind, lost, by) {
    // Once someone has won, nothing more can happen to them.
    if (winner || j.guardUntil > time || j.out || untouchable(j) || j.grazeAt > time) return;
    j.grazeAt = time + .4; lost = Math.min(j.light, lost * charge()); j.light -= lost; j.lastHurt = by;
    say("hit", { slot: j.slot, by, lost, with: kind, rally: 0, x: j.x, y: j.y, graze: true });
    if (by >= 0 && !jellies[by].out) { jellies[by].dealt += lost; if (kind === "drink") { feed(jellies[by], lost); say("steal", { slot: by, from: j.slot, light: lost }); } }
    if (j.light <= .01) { j.light = 0; out(j, by, kind); } else weigh(j);
  }
  function hurt(j, from, lost, by, nx, ny) {
    if (winner || j.guardUntil > time || j.out || untouchable(j)) return 0;
    if (j.k.moon && time >= j.moonAt) { j.moonAt = Infinity; j.blockedAt = time; j.guardUntil = time + .35; if (j.k.mend) feed(j, j.k.mend); say("moon", { slot: j.slot, x: j.x + nx * j.r, y: j.y + ny * j.r }); if (j.k.eclipse) ripple(j, j.k.ripple); return 0; }
    lost *= j.k.frail * charge();
    // One hit never puts out a bright jelly. It leaves a last flicker to escape with.
    if (j.light > R.last && tide.stage < R.charged) lost = Math.min(lost, j.light - 8);
    lost = Math.min(lost, j.light);
    j.guardUntil = time + R.guard; j.dazedUntil = Math.max(j.dazedUntil, time + .28); j.hot = false; j.lastHurt = by;
    const full = !!j.line && j.line.kind !== "coral";
    if (j.line) drop(j, "hit"); if (j.holder) drop(j.holder, "hit");
    const thief = by >= 0 && by !== j.slot && !jellies[by].out ? jellies[by] : null;
    say("hit", { slot: j.slot, by, lost, full, with: from.kind, rally: from.rally || 0, x: j.x + nx * j.r, y: j.y + ny * j.r });
    // Whoever landed it drinks a share at once. The rest is anyone's.
    const share = thief ? thief.k.steal || R.steal : 0;
    if (thief) { thief.dealt += lost; feed(thief, lost * share); say("steal", { slot: by, from: j.slot, light: lost * share }); }
    scatter(j, lost * (1 - share) * R.lose, j.vx, j.vy, thief?.k.gather ? thief : null);
    j.light -= lost;
    if (j.light <= .01) { j.light = 0; out(j, by, from.kind); } else weigh(j);
    return lost;
  }
  function strike(b, j, nx, ny) {
    // b is hot and has met j. nx, ny point from j towards b.
    if (b.struck?.includes(j)) return false;
    const speed = len(b.vx, b.vy), by = b.by, lost = hurt(j, b, loss(speed, R) * (b.holder ? R.brush : b.hurl || 1), by, nx, ny);
    (b.struck ||= []).push(j);
    if (lost && b.arcs && by >= 0) {
      let at = j, power = lost * .75; const met = [j];
      for (let i = 0; i < (b.jumps || 1); i++) {
        const next = jellies.filter(k => !k.out && !met.includes(k) && k.slot !== by && len(k.x - at.x, k.y - at.y) < b.arcs).sort((a, c) => len(a.x - at.x, a.y - at.y) - len(c.x - at.x, c.y - at.y))[0];
        if (!next) break;
        say("arc", { x: at.x, y: at.y, to: [next.x, next.y] }); hurt(next, { kind: "arc" }, power, by, nx, ny); met.push(next); at = next; power *= .75;
      }
    }
    return true;
  }
  // The pieces fly on in a fan. They sink out of play after a few seconds.
  function splinter(b) {
    b.split = false; b.volley = id++; const k = b.kin || {};
    for (const side of [-1, 1]) {
      const c = Math.cos(side * .24), s = Math.sin(side * .24), n = body("stone", b.x, b.y, b.r * .7, b.m * .5);
      n.vx = b.vx * c - b.vy * s; n.vy = b.vx * s + b.vy * c;
      Object.assign(n, { by: b.by, hot: true, heat: b.heat, thrownAt: b.thrownAt, look: b.look, sinks: time + 4, seeks: k.shardSeek ? b.seeks : 0, comet: !!k.shardBurn, arcs: k.shardArc ? b.arcs : 0, returns: null, shard: true, hurl: b.hurl, volley: b.volley });
    }
    say("splinter", { x: b.x, y: b.y });
  }
  function collide(a, b) {
    if (a.holder === b || b.holder === a) { const p = a.kind === "pod" ? a : b.kind === "pod" ? b : null; if (p) take(p === a ? b : a, p); return; }
    if (a.kind === "pod" || b.kind === "pod") {
      const p = a.kind === "pod" ? a : b, j = p === a ? b : a;
      if (j.kind === "jelly") take(j, p);
      return;
    }
    const dx = b.x - a.x, dy = b.y - a.y, gap = len(dx, dy), low = a.r + b.r;
    if (gap >= low || !gap) return;
    const stoneLike = a.kind === "coral" || b.kind === "coral";
    if (stoneLike) {
      const j = a.kind === "coral" ? b : a, c = j === a ? b : a;
      // Whirling, you pass over coral. So does whatever you whirl, and you slip past the one you left.
      if (j.line === c || j.line?.kind === "coral" || (j.holder && j.kind !== "pearl") || (j.past === c && time - j.thrownAt < .5)) return;
    }
    // Pieces of one throw leave from the same spot. They pass each other by.
    if (a.volley && a.volley === b.volley) return;
    const nx = dx / gap, ny = dy / gap;
    // Something hot against someone.
    const hits = (h, j, sx, sy) => j.kind === "jelly" && glowing(h) && holderOf(h) !== j && !(h.by === j.slot && h !== j.line) && !untouchable(j);
    if (a.kind === "jelly" && untouchable(a) || b.kind === "jelly" && untouchable(b)) {
      const [g, o] = a.kind === "jelly" && untouchable(a) ? [a, b] : [b, a];
      if (o.kind === "jelly" && g.drunk !== o && gapped(a, b)) { g.drunk = o; if (g.k.drink) graze(o, "drink", g.k.drink, g.slot); if (!o.out) daze(o, g); }
      return;
    }
    if (a.kind === "jelly" && b.kind === "jelly" && glowing(a) && glowing(b)) {
      // Two hot rivals meet: the faster one wins, and a near tie is a clash that hurts nobody.
      const sa = len(a.vx, a.vy), sb = len(b.vx, b.vy);
      if (Math.abs(sa - sb) < .16 * Math.max(sa, sb)) { say("clash", { a: a.slot, b: b.slot, x: a.x + nx * a.r, y: a.y + ny * a.r }); a.hot = b.hot = false; }
      else if (sa > sb) { b.hot = false; strike(a, b, -nx, -ny); } else { a.hot = false; strike(b, a, nx, ny); }
    } else if (hits(a, b)) { sting(a, b, -nx, -ny); } else if (hits(b, a)) { sting(b, a, nx, ny); }
    else if (a.kind === "jelly" && b.kind === "jelly") shove(a, b, nx, ny);
    if (a.gone || b.gone) return;
    // A hunter's return goes on through whoever it has hit.
    if (a.pierce && a.hot && a.struck?.includes(b) || b.pierce && b.hot && b.struck?.includes(a)) return;
    const w = a.w + b.w; if (!w) return;
    const fix = (low - gap) / w;
    a.x -= nx * fix * a.w; a.y -= ny * fix * a.w; b.x += nx * fix * b.w; b.y += ny * fix * b.w;
    const close = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (close <= 0) return;
    // Someone flung into coral is hurt by it. Your own flight only bounces.
    if (stoneLike) {
      const j = a.kind === "coral" ? b : a, side = j === a ? 1 : -1;
      if (j.kind === "jelly" && j.hot && j.by !== j.slot) { j.hot = false; hurt(j, { kind: "coral" }, loss(close, R) * 1.1, j.by, nx * side, ny * side); if (j.gone) return; }
      if (j.returns && j.kind === "stone") j.returns = null;
    } else {
      // Two stones meeting: a whirled one guards whoever holds it.
      if (a.kind === "stone" && b.kind === "stone" && (glowing(a) || glowing(b))) { say("clash", { x: a.x + nx * a.r, y: a.y + ny * a.r }); for (const s of [a, b]) { s.hot = false; s.returns = null; if (s.holder) { const h = s.holder; h.fast *= .6; h.wound = Math.min(h.wound, R.heat[1] * .5); } } }
    }
    const e = stoneLike ? .9 : .7, p = (1 + e) * close / w;
    a.vx -= nx * p * a.w; a.vy -= ny * p * a.w; b.vx += nx * p * b.w; b.vy += ny * p * b.w;
    if (close > 120) say("knock", { a: a.id, b: b.id, x: a.x + nx * a.r, y: a.y + ny * a.r, close, coral: stoneLike });
  }
  const gapped = (a, b) => len(b.x - a.x, b.y - a.y) < a.r + b.r;
  const holderOf = b => b.holder;
  // What glows is what hurts: anything flying hot, and anything whirled past warm.
  function glowing(b) { return b.hot || !!(b.holder && b.kind !== "pod" && b.kind !== "pearl" && warmth(b.holder.wound, R, b.holder.k.most) > 0) || !!(b.kind === "jelly" && b.line?.kind === "coral" && warmth(b.wound, R, b.k.most) > 1); }
  function sting(h, j, nx, ny) {
    if (h.holder) h.by = h.holder.slot; else if (h.kind === "jelly" && !h.hot) h.by = h.slot;
    const kept = h.struck; if (h.holder || (h.kind === "jelly" && !h.hot)) h.struck = null;
    const landed = strike(h, j, nx, ny);
    if (h.holder) { h.struck = kept; if (landed) { const o = h.holder; o.fast *= .55; o.wound *= .4; } }
    else if (landed && h.kind === "jelly" && h.by !== h.slot) hurt(h, j, loss(len(h.vx, h.vy), R) * .6, h.by, -nx, -ny);
  }
  // A dash into a rival takes no light. It knocks loose whatever they were doing.
  function shove(a, b, nx, ny) {
    const da = dashing(a) && !dazed(a) && a.vx * nx + a.vy * ny > 180, db = dashing(b) && !dazed(b) && -(b.vx * nx + b.vy * ny) > 180;
    if (da === db) return;
    const [x, y, sx, sy] = da ? [a, b, nx, ny] : [b, a, -nx, -ny];
    if (daze(y, x)) { y.vx += sx * R.shove * y.w; y.vy += sy * R.shove * y.w; x.burstAt -= .12; }
  }

  /* ------------------------------------------------ the line */
  function whirl(j) {
    const b = j.line;
    if (!b) return;
    if (b.gone) return drop(j, "gone");
    const dx = b.x - j.x, dy = b.y - j.y, d = len(dx, dy) || 1, nx = dx / d, ny = dy / d;
    if (b.kind === "pod" || b.kind === "pearl") {
      // These trail behind on a slack line. A gift is drawn right in.
      const gap = b.kind === "pod" ? 0 : j.r + b.r + 46; j.rest = Math.max(gap, j.rest - R.reel * (b.kind === "pod" ? 1.3 : .4) * STEP);
      if (d > j.rest) { const v = (d - j.rest) * 14, k = 1 - Math.exp(-STEP * 16); b.vx += (j.vx - nx * v - b.vx) * k; b.vy += (j.vy - ny * v - b.vy) * k; }
      return;
    }
    j.wound += STEP * j.k.wind * (time - swellAt < R.swell ? R.swelling : 1);
    const self = b.kind === "coral", held = time - j.latchedAt;
    // Nothing can be held for ever. A rival works free sooner than a stone.
    if (held > (b.kind === "jelly" ? R.grip * j.k.grip : R.tired)) { say("tired", { slot: j.slot, on: b.kind }); if (b.kind !== "jelly") j.wornUntil = time + R.worn; return self ? letGo(j) : drop(j, "tired"); }
    const speed = Math.max(j.fast, pace(j.wound, self ? R.self : R.stone, R, j.k.most)), tx = -ny * j.spin, ty = nx * j.spin;
    if (self) {
      const ring = Math.max(b.r + j.r + 26, Math.min(b.r + R.swing, d)); j.rest += (ring - j.rest) * (1 - Math.exp(-STEP * 7));
      const pull = (d - j.rest) * 10, k = 1 - Math.exp(-STEP * 20), wx = -tx * speed + nx * (pull + 0), wy = -ty * speed + ny * (pull + 0);
      j.vx += (wx - j.vx) * k; j.vy += (wy - j.vy) * k;
      // Round a ring the straight step drifts outwards. Bring it back in.
      j.vx += nx * speed * speed / Math.max(40, d) * STEP; j.vy += ny * speed * speed / Math.max(40, d) * STEP;
      return;
    }
    const ring = j.r + b.r + R.orbit; j.rest = Math.max(ring, j.rest - R.reel * STEP);
    // The held thing is carried round with you, so your own swimming never upsets it.
    const fast = d > ring * 1.7 ? Math.min(speed, 240) : speed, w = fast / d, a = Math.atan2(dy, dx) + j.spin * w * STEP, r = d + (j.rest - d) * (1 - Math.exp(-STEP * 22));
    const x = j.x + j.vx * STEP + Math.cos(a) * r, y = j.y + j.vy * STEP + Math.sin(a) * r;
    b.vx = (x - b.x) / STEP; b.vy = (y - b.y) / STEP;
    // Its weight leans on you as it goes round.
    const lean = fast * .5 * Math.min(1.2, b.m / j.m) * STEP; j.vx += nx * lean; j.vy += ny * lean;
  }
  function tides() {
    if (tide.stage < 0 || (tide.phase === "close" && tide.left <= 0)) {
      tide.stage++;
      const next = R.tides[tide.stage];
      if (!next) { tide.phase = "done"; tide.left = Infinity; return; }
      const r = R.radius * next[2], room = Math.max(0, tide.r - r) * .8, clear = p => Math.min(...bodies.filter(b => b.kind === "coral").map(b => len(b.x - tide.x - p[0], b.y - tide.y - p[1]) - b.r), 400);
      // The last rings close on open water, never on the back of a giant.
      const [ox, oy] = Array.from({ length: tide.stage < 3 ? 1 : 10 }, () => disc(room)).reduce((a, b) => clear(b) > clear(a) ? b : a);
      tide.to = { x: tide.x + ox, y: tide.y + oy, r };
      tide.from = { x: tide.x, y: tide.y, r: tide.r };
      tide.phase = "wait"; tide.left = next[0];
      if (tide.stage && tide.to.r > 0) {
        for (let i = 0; i < R.bloomsEach; i++) bloom(...place(tide.to.r * .75, 120, 12, tide.to.x, tide.to.y));
        // What the dark has kept sinks away, so the last fights are fought in clear water.
        if (tide.stage >= 2) for (const b of bodies) if ((b.kind === "stone" || b.kind === "pod") && !b.gone && !b.holder && !b.hot && len(b.x - tide.x, b.y - tide.y) > tide.r + 60) b.sinks ||= time + 2;
        // Stones wash back in, so there is always something to throw.
        const there = bodies.filter(b => b.kind === "stone" && !b.gone && len(b.x - tide.to.x, b.y - tide.to.y) < tide.to.r).length;
        for (let i = there; i < 7 + tide.to.r / 60; i++) stone(...place(tide.to.r * .9, 60, 8, tide.to.x, tide.to.y));
      }
      if (tide.stage === R.charged) { chargedAt = time; say("charged", {}); }
      say("tide", { stage: tide.stage, ...tide.to });
    } else if (tide.phase === "wait" && tide.left <= 0) {
      tide.phase = "close"; tide.left = R.tides[tide.stage][1]; say("closing", { stage: tide.stage });
    }
    tide.left -= STEP;
    if (tide.phase === "close") {
      const t = 1 - Math.max(0, tide.left) / R.tides[tide.stage][1], { from, to } = tide;
      tide.x = from.x + (to.x - from.x) * t; tide.y = from.y + (to.y - from.y) * t; tide.r = from.r + (to.r - from.r) * t;
    }
  }
  function fly(b) {
    if (b.split && time - b.thrownAt > .13) splinter(b);
    // Seekers bend towards the nearest rival ahead of them.
    if (b.seeks && time - b.thrownAt > .08) {
      const a = Math.atan2(b.vy, b.vx), away = f => len(f.x - b.x, f.y - b.y);
      const ahead = f => !f.out && f.slot !== b.by && !b.struck?.includes(f) && away(f) < 520 && Math.abs(turn(Math.atan2(f.y - b.y, f.x - b.x) - a)) < 1.3;
      // Each piece of a swarm goes for somebody else, while there is somebody else.
      if (!b.prey || !ahead(b.prey)) { const taken = b.volley ? bodies.filter(o => o !== b && o.hot && o.volley === b.volley).map(o => o.prey) : [], all = jellies.filter(ahead).sort((p, q) => away(p) - away(q)); b.prey = all.find(f => !taken.includes(f)) || all[0] || null; }
      const best = b.prey, near = best && away(best);
      if (best) { const t = near / (len(b.vx, b.vy) || 1); steer(b, { x: best.x + best.vx * t * .7, y: best.y + best.vy * t * .7 }, b.seeks); }
    }
    if (b.returns) {
      const j = b.returns, s = len(b.vx, b.vy);
      if (j.out) b.returns = null;
      else if (!b.back && (s < 520 || time - b.thrownAt > .5)) { b.back = 1; b.struck = null; }
      if (b.back) { steer(b, j, 9); const want = 780, k = want / (len(b.vx, b.vy) || 1); if (k > 1) { b.vx *= 1 + (k - 1) * .2; b.vy *= 1 + (k - 1) * .2; } if (time - b.thrownAt > 2.2) { b.returns = null; b.back = 0; } }
    }
    if (b.comet && time > (b.burnAt || 0)) { b.burnAt = time + .07; burns.push({ x: b.x, y: b.y, r: b.r + 8, by: b.by, until: time + (b.kind === "jelly" ? 1 : 1.3), id: id++ }); }
  }
  function steer(b, to, rate) {
    const s = len(b.vx, b.vy), a = Math.atan2(b.vy, b.vx), d = turn(Math.atan2(to.y - b.y, to.x - b.x) - a), n = a + Math.max(-rate * STEP, Math.min(rate * STEP, d));
    b.vx = Math.cos(n) * s; b.vy = Math.sin(n) * s;
  }
  let pearls = 0, tick = 0;

  /* ------------------------------------------------ one step */
  // inputs[slot] = {x, y, hold, burst}: x and y point from the jelly. `near` takes what is
  // closest instead of what is pointed at, and `auto` leaves the aiming of a throw to the sea.
  function step(inputs) {
    if (tick || time) events.length = 0;
    if (winner) { time += STEP; return events; }
    time += STEP; tick++; tides();
    if (lifting) { lifting = false; swellAt = time; say("swell", {}); }
    if (tick % 30 === 0) for (let i = bodies.length - 1; i >= 0; i--) if (bodies[i].gone && bodies[i].kind !== "jelly") bodies.splice(i, 1);
    if (pearls < R.pearls.length && time >= R.pearls[pearls]) {
      pearls++;
      const [ox, oy] = disc(tide.to.r * .6), b = body("pearl", tide.to.x + ox, tide.to.y + oy, 24, 2.1);
      b.light = R.pearlLight; say("pearl", { x: b.x, y: b.y });
    }
    for (const j of jellies) {
      if (j.out) continue;
      const input = inputs[j.slot];
      if (input) {
        j.aim[0] = input.x; j.aim[1] = input.y;
        // Most hands swim where they point. Two sticks, or keys and a mouse, can part the two.
        j.to[0] = input.sx ?? input.x; j.to[1] = input.sy ?? input.y;
        j.auto = !!input.auto; j.near = !!input.near;
        // Taken away, or thought better of: what was held is put down, not thrown.
        if (input.cancel) { j.ready = false; if (j.line) drop(j, "down"); }
        if (input.hold && !j.hold) { j.eager = j.wants = null; j.ready = true; press(j); if (j.line) j.ready = false; }
        // Once it has held something, a hand has to open before it can close again.
        else if (input.hold && j.ready && !j.line) { reaching(j); if (j.line) j.ready = false; }
        if (!input.hold && j.hold && j.line) letGo(j);
        // An open hand is waiting for nothing.
        if (!input.hold) j.eager = null;
        j.hold = !!input.hold;
        if (input.burst && R.dashes) burst(j);
      }
      const [ax, ay] = j.to, d = len(ax, ay), lazy = Math.min(1, d / 60), busy = j.line ? j.line.kind === "coral" ? 0 : .7 : 1;
      if (d && !dazed(j) && !j.holder) {
        // Water should answer at once to empty hands. Carrying something, you are slow to turn.
        // Whatever is not yet going your way is pushed harder,
        // so a turn is quick while the top speed stays what it was.
        const ux = ax / d, uy = ay / d, push = R.swim * j.k.swim * lazy * busy / Math.sqrt(j.m), along = j.vx * ux + j.vy * uy;
        const top = (Math.sqrt(R.drag * R.drag + 4 * R.wall * push) - R.drag) / (2 * R.wall), quick = j.hot ? 0 : j.line ? R.laden : R.nimble, late = quick * Math.max(0, Math.min(2, 1 - along / (top + 1)));
        // What is left of the old way fades, so you go where you point and not past it.
        const fade = quick * R.drag * STEP, px = j.vx - ux * along, py = j.vy - uy * along;
        j.vx += ux * push * (1 + late) * STEP - px * fade; j.vy += uy * push * (1 + late) * STEP - py * fade;
      } else if (!d && !j.hot && !dazed(j) && !j.holder && j.line?.kind !== "coral") { j.vx *= 1 - R.nimble * R.drag * STEP; j.vy *= 1 - R.nimble * R.drag * STEP; }
      if (len(j.x - tide.x, j.y - tide.y) > tide.r) {
        j.dark += STEP; j.light -= R.drain * (1 + tide.stage * .45) * STEP;
        if (j.light <= 0) { j.light = 0; out(j, time - (j.lastByAt ?? -9) < 3 ? j.lastBy : -1, "dark"); if (winner) return events; continue; }
        weigh(j);
      } else j.dark = 0;
      // Too much light leaks out behind you, for anyone to follow and eat.
      if (j.light > R.bright) {
        const lost = (j.light - R.bright) * R.leak * STEP;
        j.light -= lost; j.shed += lost; weigh(j);
        if (j.shed > 2) { j.shed -= 2; mote(j.x, j.y, 0, 0, 2, 1.2); }
      }
    }
    for (const j of jellies) if (!j.out) { whirl(j); j.foe = seek(j); }
    for (const b of bodies) {
      if (b.gone || !b.w) continue;
      const s = len(b.vx, b.vy);
      if (b.hot) {
        fly(b);
        if (b.kind === "jelly" && b.by !== b.slot) { b.lastBy = b.by; b.lastByAt = time; }
        if (s < R.cool) { b.hot = false; b.returns = null; b.back = 0; b.rally = 0; }
      }
      const free = !b.holder && !(b.line?.kind === "coral");
      if (free) {
        const k = b.hot ? 1 - (R.hotDrag + s * R.hotWall) * STEP : Math.max(0, 1 - ((b.kind === "jelly" ? R.drag : 1.5) + s * R.wall) * STEP), cap = s > R.top ? R.top / s : 1;
        b.vx *= k * cap; b.vy *= k * cap;
      }
      b.x += b.vx * STEP; b.y += b.vy * STEP;
      if (b.sinks && b.sinks < time && !b.holder) { b.gone = true; continue; }
      if (b.kind === "pearl" && b.holder) {
        const j = b.holder, fed = Math.min(b.light, R.pearlFeed * STEP);
        b.light -= fed; feed(j, fed);
        if (b.light <= .01) { drop(j, "gone"); b.gone = true; say("drained", { x: b.x, y: b.y, slot: j.slot }); }
      }
    }
    for (let i = burns.length - 1; i >= 0; i--) {
      const f = burns[i]; if (f.until < time) { burns.splice(i, 1); continue; }
      for (const j of jellies) if (!j.out && j.slot !== f.by && len(j.x - f.x, j.y - f.y) < j.r + f.r) graze(j, "burn", 8, f.by);
      if (winner) return events;
    }
    const touch = (a, b) => {
      const low = a.r + b.r, dx = b.x - a.x, dy = b.y - a.y;
      if (dx < low && dx > -low && dy < low && dy > -low) collide(a, b);
    };
    const loose = bodies.filter(b => b.w && !b.gone);
    for (let i = 0; i < loose.length; i++) {
      const a = loose[i];
      for (const c of reef.get(cell(a.x) * 4096 + cell(a.y)) || []) { if (a.gone) break; touch(a, c); }
      for (let k = i + 1; k < loose.length && !a.gone; k++) if (!loose[k].gone) touch(a, loose[k]);
      if (winner) return events;
    }
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      if (m.vx || m.vy) { m.x += m.vx * STEP; m.y += m.vy * STEP; m.vx *= .965; m.vy *= .965; if (Math.abs(m.vx) + Math.abs(m.vy) < 2) m.vx = m.vy = 0; }
      // Resting motes are looked at every third step. Moving ones always.
      if (m.to && m.at <= time && !m.to.out) { const dx = m.to.x - m.x, dy = m.to.y - m.y, g = len(dx, dy) || 1; m.vx += dx / g * 60; m.vy += dy / g * 60; }
      if (m.at > time || (!m.vx && !m.vy && (m.id + tick) % 3)) continue;
      for (const j of jellies) {
        const dx = j.x - m.x, wide = j.k.lantern ? 200 : 95;
        if (dx > wide || dx < -wide || j.out) continue;
        const dy = j.y - m.y, d = dx * dx + dy * dy, near = j.r + 52 * (j.k.lantern || 1);
        if (d > near * near) continue;
        if (d < (j.r + 7) ** 2) {
          feed(j, m.light); say("eat", { slot: j.slot, light: m.light, x: m.x, y: m.y });
          motes[i] = motes[motes.length - 1]; motes.pop(); break;
        }
        const g = Math.sqrt(d); m.vx += dx / g * 30; m.vy += dy / g * 30; break;
      }
    }
    return events;
  }
  // The world outside says when. Never twice within twelve seconds.
  function swell() { if (!winner && time - swellAt > 12) lifting = true; }
  return { R, reef: land, swell, bloom, replant, get swelling() { return time - swellAt < R.swell ? 1 - (time - swellAt) / R.swell : 0; }, get charge() { return charge(); }, bodies, jellies, motes, burns, tide, step, target, incoming, glowing, dashing,
    get time() { return time; }, get alive() { return alive; }, get winner() { return winner; } };
}
