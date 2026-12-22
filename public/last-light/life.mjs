// Turns a match into something to look at: who trails what, what flies off,
// where the eye should be. It reads the match and never changes it.
import { ICONS } from "./gifts.mjs?v=1";
import { STEP, thrown } from "./rules.mjs?v=1";

const GLYPH = Object.fromEntries(Object.keys(ICONS).map((g, i) => [g, i]));
export const GOLD = [1.35, .82, .3];
const HUES = [[.25, .8, 1.25], [1.05, .32, .8], [.45, 1.1, .62], [.62, .48, 1.35], [1.2, .42, .36], [.3, 1.05, 1.0], [1.0, .55, 1.15], [.8, 1.05, .35]];
const GIFT = [.45, 1.15, .85], LINE = [.5, 1, .95], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const len = Math.hypot;

export function createLife(match, hero, { calm = false } = {}) {
  const looks = match.jellies.map((j, i) => ({
    hue: i === hero ? GOLD : HUES[(i * 5 + 3) % HUES.length], turn: Math.random() * 6.28, beat: Math.random(), rate: 1, kick: 0, light: j.light,
    arms: Array.from({ length: 6 }, (_, k) => ({ off: (k - 2.5) / 2.5, long: 7 + (k % 2) * 3, at: null })), flash: 0,
  }));
  const bits = [], waves = [], floats = [];
  const cam = { x: match.jellies[hero].x, y: match.jellies[hero].y, zoom: 1, shake: 0, watch: hero };
  let time = 0, hurt = 0, slow = 0, fade = 0;
  const R = match.R;
  const mix = (b, a) => [(b.px ?? b.x) + (b.x - (b.px ?? b.x)) * a, (b.py ?? b.y) + (b.y - (b.py ?? b.y)) * a];
  const heat = (b, s = len(b.vx, b.vy)) => ease(R.bite * .86, R.bite * 1.25, s * (b.kind === "stone" ? R.stone : 1));
  const bit = (x, y, vx, vy, life, size, hue, long = 1) => { if (bits.length < 900) bits.push({ x, y, vx, vy, life, all: life, size, hue, long }); };
  const spray = (x, y, n, speed, hue, life = .7, size = 9, vx = 0, vy = 0, long = 2.6) => {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = speed * (.25 + Math.random() * .9); bit(x, y, vx + Math.cos(a) * s, vy + Math.sin(a) * s, life * (.4 + Math.random() * .8), size * (.5 + Math.random() * .8), hue, long); }
  };
  const wave = (x, y, power, speed = 620) => { waves.push({ x, y, r: 6, power: power * (calm ? .3 : 1), speed, age: 0 }); if (waves.length > 6) waves.shift(); };
  const near = (x, y) => clamp(1 - len(x - cam.x, y - cam.y) / 900);

  function before() { for (const b of match.bodies) { b.px = b.x; b.py = b.y; } }
  function saw(events) {
    for (const e of events) {
      const mine = e.slot === hero, look = looks[e.slot], j = match.jellies[e.slot];
      if (e.kind === "eat") { look.flash = Math.max(look.flash, .3); if (near(e.x, e.y) > .2) bit(e.x, e.y, 0, 0, .22, 14, look.hue); }
      else if (e.kind === "burst") { look.kick = 1; look.beat = .0; const l = len(...j.aim) || 1; if (near(j.x, j.y)) { spray(j.x - j.aim[0] / l * j.r, j.y - j.aim[1] / l * j.r, 9, 150, look.hue, .5, 7, -j.aim[0] / l * 220, -j.aim[1] / l * 220); wave(j.x, j.y, mine ? 5 : 3, 420); } }
      else if (e.kind === "grab") { if (near(j.x, j.y)) { const b = match.bodies.find(b => b.id === e.target); if (b) { const d = len(b.x - j.x, b.y - j.y) || 1; spray(b.x - (b.x - j.x) / d * b.r, b.y - (b.y - j.y) / d * b.r, 6, 110, LINE, .35, 6); } } }
      else if (e.kind === "release" && mine && e.why === "chose") look.kick = .6;
      else if (e.kind === "hit") {
        const close = near(e.x, e.y), big = clamp(e.lost / 40, .25, 1.4);
        look.flash = 1;
        if (close) { spray(e.x, e.y, 12 + big * 26, 260 + big * 260, look.hue, .8, 10, j.vx * .3, j.vy * .3); spray(e.x, e.y, 6 + big * 8, 480, [1.5, 1.4, 1.2], .4, 8); wave(e.x, e.y, 8 + 12 * big); }
        if (mine) { hurt = 1; cam.shake = Math.min(1, cam.shake + .45 + big * .4); slow = Math.max(slow, .13); }
        else if (e.by === hero) { cam.shake = Math.min(1, cam.shake + .2 + big * .3); slow = Math.max(slow, .05 + big * .06); floats.push({ x: e.x, y: e.y - 20, text: "−" + Math.round(e.lost), age: 0 }); }
      } else if (e.kind === "steal") {
        const from = match.jellies[e.from];
        if (near(j.x, j.y)) for (let i = 0; i < 7; i++) bits.push({ x: from.x, y: from.y, vx: (Math.random() - .5) * 420, vy: (Math.random() - .5) * 420, life: .6, all: .6, size: 10, hue: looks[e.from].hue, long: 1.6, to: j });
      } else if (e.kind === "knock") { if (e.close > 260 && near(e.x, e.y)) spray(e.x, e.y, 5 + e.close / 110, e.close * .35, [.7, .95, 1], .4, 6); }
      else if (e.kind === "splinter") spray(e.x, e.y, 16, 420, [.8, .95, 1.1], .5, 9);
      else if (e.kind === "out") {
        if (near(e.x, e.y)) { spray(e.x, e.y, 60, 520, look.hue, 1.3, 13); spray(e.x, e.y, 20, 200, [1.4, 1.3, 1.1], 1.6, 9); wave(e.x, e.y, 26, 760); }
        if (e.by === hero) { slow = .22; cam.shake = Math.min(1, cam.shake + .45); }
        if (mine) { slow = .7; hurt = 1; cam.shake = 1; }
        if (e.slot === cam.watch) cam.watch = e.by >= 0 && !match.jellies[e.by].out ? e.by : -1;
      } else if (e.kind === "gift") { if (near(e.x, e.y)) { spray(e.x, e.y, 18, 230, GIFT, .7, 9); wave(e.x, e.y, 6, 380); } if (look) look.flash = 1; }
      else if (e.kind === "ember") { spray(e.x, e.y, 50, 460, [1.6, .8, .3], 1.1, 13); wave(e.x, e.y, 22); }
      else if (e.kind === "pearl") { spray(e.x, e.y, 40, 300, [1.3, 1.25, 1.1], 1.4, 12); wave(e.x, e.y, 14, 520); }
    }
  }
  // How fast the match should run just now. A heavy moment hangs in the air.
  function pace(dt) { if (slow > 0 && !calm) { slow -= dt; return .16; } return 1; }

  function draw(sea, { dt, alpha, size: [cw, ch], pulse, aim, target, entering = 1 }) {
    time += dt; hurt = Math.max(0, hurt - dt * 1.9); cam.shake = Math.max(0, cam.shake - dt * 1.7); fade = Math.min(1, fade + dt * 1.6);
    const me = match.jellies[hero], { tide } = match;
    if (cam.watch < 0 || match.jellies[cam.watch].out) { if (!me.out) cam.watch = hero; else if (cam.watch >= 0 || !match.winner) { const live = match.jellies.filter(j => !j.out).sort((a, b) => len(a.x - cam.x, a.y - cam.y) - len(b.x - cam.x, b.y - cam.y))[0]; if (live) cam.watch = live.slot; } }
    const seen = match.jellies[cam.watch < 0 ? hero : cam.watch], [sx, sy] = mix(seen, alpha), fast = len(seen.vx, seen.vy);
    const lead = calm ? .1 : .24, k = 1 - Math.exp(-dt * (cam.watch === hero ? 7 : 2.4));
    cam.x += (sx + seen.vx * lead - cam.x) * k; cam.y += (sy + seen.vy * lead - cam.y) * k;
    cam.zoom += ((calm ? 1 : 1 + fast / 6200 + (seen.line ? .03 : 0)) - cam.zoom) * (1 - Math.exp(-dt * 2.2));
    // Everyone sees the same amount of sea, whatever the shape of the screen.
    const unit = Math.sqrt(cw * ch / (1300 * 790)), open = 1 + (1 - ease(0, 1, entering)) * (R.radius / 640), w = cw / unit * cam.zoom * open, h = ch / unit * cam.zoom * open;
    const jolt = calm ? 0 : cam.shake * cam.shake * 17, ex = cam.x * ease(0, .9, entering), ey = cam.y * ease(0, .9, entering);
    const v = { x: ex + (Math.sin(time * 61) + Math.sin(time * 37)) * jolt * .5, y: ey + (Math.sin(time * 53 + 2) + Math.cos(time * 41)) * jolt * .5, w, h };
    const on = (x, y, r) => Math.abs(x - v.x) < w / 2 + r && Math.abs(y - v.y) < h / 2 + r;
    const lamps = [], rocks = [];
    for (const j of match.jellies) {
      if (j.out) continue;
      const l = looks[j.slot]; l.light += (j.light - l.light) * (1 - Math.exp(-dt * 9));
      const [x, y] = mix(j, alpha), reach = 130 + 17 * Math.sqrt(l.light);
      if (!on(x, y, reach * 2.4)) continue;
      const lamp = { x, y, reach, power: (.2 + .036 * Math.sqrt(l.light)) * (1 + .22 * pulse) + l.flash * .12, hue: l.hue.map(c => c ** 1.7 * .58) };
      if (j.slot === hero) lamps.unshift(lamp); else lamps.push(lamp);
    }
    for (const b of match.bodies) if (b.kind === "pearl" && !b.gone && on(b.x, b.y, 500) && lamps.length < 24) lamps.push({ x: b.x, y: b.y, reach: 260, power: .4, hue: [.8, .78, .7] });
    const shine = (x, y) => {
      let lx = 0, ly = 0, s = 0, r = 0, g = 0, b = 0;
      for (const l of lamps) { const dx = l.x - x, dy = l.y - y, d = len(dx, dy) + 1, p = l.power * 1.5 / (1 + (d / l.reach) ** 2 * 2.2); lx += dx / d * p; ly += dy / d * p; s += p; r += l.hue[0] * p; g += l.hue[1] * p; b += l.hue[2] * p; }
      const n = len(lx, ly) || 1; return [lx / n, ly / n, Math.min(1.5, s), s ? [r / s * 1.5, g / s * 1.5, b / s * 1.5] : [0, 0, 0]];
    };
    sea.begin();
    for (const b of match.bodies) {
      if (b.gone || b.kind === "jelly") continue;
      const [x, y] = mix(b, alpha); if (!on(x, y, b.r * 2 + 20)) continue;
      const held = target === b ? .22 + .1 * Math.sin(time * 9) : 0;
      if (b.kind === "coral") { const s = shine(x, y); sea.sprite(0, x, y, b.r * 1.03, b.look * 6.28, b.look, held, 0, LINE, 1, ...s); if (me && !me.out && len(x - me.x, y - me.y) < 720) rocks.push({ x, y, r: b.r, d: len(x - me.x, y - me.y) }); }
      else if (b.kind === "stone") {
        const v2 = len(b.vx, b.vy); b.spin = (b.spin ?? b.look * 6) + v2 * dt * .012;
        const hot = heat(b); sea.sprite(1, x, y, b.r * 1.04, b.spin, b.look, Math.max(held, hot), 0, LINE, 1, ...shine(x, y));
        if (hot > .1) trail(b, x, y, hot, [1.3, .62, .25], dt);
        if (me && !me.out && len(x - me.x, y - me.y) < 500) rocks.push({ x, y, r: b.r * .9, d: len(x - me.x, y - me.y) });
      } else if (b.kind === "pearl") sea.sprite(4, x, y, b.r * (.7 + .3 * Math.sqrt(b.light / R.pearlLight)), 0, 0, 0, 0, LINE);
      else if (b.kind === "pod") { const grow = b.at > match.time ? .5 : 1; sea.sprite(5, x, y + Math.sin(time * 1.6 + b.id) * 3, b.r * 1.3 * grow, 0, GLYPH[b.gift], 0, 0, GIFT, me.gifts.includes(b.gift) ? .3 : 1); }
    }
    rocks.sort((a, b) => a.d - b.d).splice(16);
    for (const m of match.motes) if (on(m.x, m.y, 20)) sea.sprite(3, m.x + Math.sin(time * .9 + m.id) * 3, m.y + Math.cos(time * .7 + m.id * 2) * 3, 9 + Math.min(9, m.light * 1.5), 0, (m.id % 17) / 17, 0, 0, m.light > 2.3 ? [1.2, .95, .55] : [.45, 1.05, .95], m.at > match.time ? .5 : .95);
    const split = sea.mark;
    // Everything soft: lines, arms, wakes.
    for (const j of match.jellies) {
      if (j.out) continue;
      const l = looks[j.slot], [x, y] = mix(j, alpha);
      l.flash = Math.max(0, l.flash - dt * 3.2); l.kick = Math.max(0, l.kick - dt * 2.4);
      const sp = len(j.vx, j.vy), far = len(...j.aim), face = sp > 70 ? Math.atan2(j.vy, j.vx) : far ? Math.atan2(j.aim[1], j.aim[0]) : l.turn;
      l.turn += Math.atan2(Math.sin(face - l.turn), Math.cos(face - l.turn)) * (1 - Math.exp(-dt * 8));
      l.beat += dt * (.75 + sp / 620 + l.kick * 2.4);
      if (!on(x, y, 300)) { for (const a of l.arms) a.at = null; continue; }
      const cx = Math.cos(l.turn), sy2 = Math.sin(l.turn), open2 = .5 + .5 * Math.cos(l.beat * 6.283), hot = heat(j);
      for (const a of l.arms) {
        const rx = x - cx * j.r * .32 - sy2 * a.off * j.r * .62, ry = y - sy2 * j.r * .32 + cx * a.off * j.r * .62, gap = j.r * .36;
        a.at ||= Array.from({ length: a.long }, (_, i) => [rx - cx * gap * i, ry - sy2 * gap * i]);
        a.at[0][0] = rx; a.at[0][1] = ry;
        for (let i = 1; i < a.at.length; i++) {
          const n = a.at[i], p = a.at[i - 1], sway = Math.sin(time * 2.6 + i * .8 + a.off * 3 + j.slot) * (6 + i * 1.6) * dt * (calm ? .5 : 1);
          n[0] += -sy2 * sway - cx * 16 * dt; n[1] += cx * sway - sy2 * 16 * dt;
          const dx = n[0] - p[0], dy = n[1] - p[1], d = len(dx, dy) || 1; if (d > gap) { n[0] = p[0] + dx / d * gap; n[1] = p[1] + dy / d * gap; }
        }
        const many = a.at.length; sea.ribbon(a.at.map(([px, py], i) => [px, py, (1 - i / many) * j.r * .19 + 1.2, (1 - i / many) * (.5 + .5 * hot + .35 * l.flash)]), hot > .3 ? [1.3, 1.1, .9] : l.hue);
      }
      if (hot > .05) trail(j, x, y, hot, l.hue, dt);
      if (j.line && !j.line.gone) {
        const b = j.line, [bx, by] = mix(b, alpha), dx = bx - x, dy = by - y, d = len(dx, dy) || 1, slack = clamp((j.rest - d) / 60), pts = [], tired = b.kind === "jelly" ? clamp((match.time - j.latchedAt) / (R.grip * j.k.grip)) : 0;
        for (let i = 0; i <= 14; i++) { const t = i / 14, bow = Math.sin(t * 3.1416) * slack * 22 + Math.sin(t * 25 - time * 26) * 1.6 * (1 - slack); pts.push([x + dx / d * j.r * .8 + (dx - dx / d * (b.r * .85 + j.r * .8)) * t - dy / d * bow, y + dy / d * j.r * .8 + (dy - dy / d * (b.r * .85 + j.r * .8)) * t + dx / d * bow, 3.6 - slack * 1.2, (.85 - tired * .55) * (tired > .6 ? .6 + .4 * Math.sin(time * 40) : 1)]); }
        sea.ribbon(pts, l.hue.map(c => c * .7 + .35));
      }
      sea.sprite(2, x, y, j.r * 1.16, l.turn, open2 * .75 + l.kick * .25, clamp(l.light / 130), Math.max(hot, l.flash * .7), l.hue, j.guardUntil > match.time && Math.sin(time * 42) > .2 ? .55 : 1);
      if (target === j) sea.sprite(6, x, y, j.r * 1.55, time, .05, 4, 1, LINE, .9);
    }
    if (target && target.kind !== "jelly" && !me.out) { const [x, y] = mix(target, alpha); sea.sprite(6, x, y, target.r + 11, time * .8, .035, target.kind === "coral" ? 6 : 4, 1, LINE, .8); }
    if (!me.out && entering >= 1) guide(sea, me, alpha, target, aim);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.life -= dt; if (b.life <= 0) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; }
      const t = b.life / b.all;
      if (b.to) { const g = 1 - t; b.vx += (b.to.x - b.x) * 60 * g * dt; b.vy += (b.to.y - b.y) * 60 * g * dt; }
      const drag = Math.exp(-dt * (b.to ? 3 : 2.6)); b.vx *= drag; b.vy *= drag; b.x += b.vx * dt; b.y += b.vy * dt;
      const s = len(b.vx, b.vy); if (on(b.x, b.y, 30)) sea.sprite(7, b.x, b.y, b.size * (.45 + .55 * t), s > 5 ? Math.atan2(b.vy, b.vx) : 0, 1 + Math.min(b.long, s / 150), 0, 0, b.hue, t * 1.3);
    }
    for (let i = waves.length - 1; i >= 0; i--) { const wv = waves[i]; wv.age += dt; wv.r += wv.speed * dt; wv.speed *= Math.exp(-dt * 1.6); if (wv.age > .75) waves.splice(i, 1); }
    for (let i = floats.length - 1; i >= 0; i--) { floats[i].age += dt; floats[i].y -= 34 * dt; if (floats[i].age > .9) floats.splice(i, 1); }
    const out = Math.max(0, len(me.x - tide.x, me.y - tide.y) - tide.r);
    sea.draw({ ...v, time, pulse: calm ? pulse * .35 : pulse, calm: calm ? .3 : 1, dread: me.out ? 0 : clamp(out / 100), lamps, rocks, hurt: calm ? hurt * .3 : hurt, fade,
      tide: [tide.x, tide.y, tide.r], next: tide.to && tide.phase === "wait" && tide.to.r > 0 ? [tide.to.x, tide.to.y, tide.to.r] : [0, 0, 0],
      waves: waves.map(q => ({ x: q.x, y: q.y, r: q.r / cam.zoom, power: q.power * (1 - q.age / .75) })) }, split);
    return { ...v, toScreen: (x, y) => [((x - v.x) / w + .5) * cw, ((y - v.y) / h + .5) * ch], toSea: (x, y) => [v.x + (x / cw - .5) * w, v.y + (y / ch - .5) * h], floats, out };
  }
  function trail(b, x, y, hot, hue, dt) { if (Math.random() < dt * (calm ? 14 : 46)) bit(x + (Math.random() - .5) * b.r, y + (Math.random() - .5) * b.r, b.vx * .12, b.vy * .12, .5, b.r * (.5 + hot * .4), hue, 2.2); }
  // What you would catch, where letting go would send it, and the way to safety.
  function guide(sea, me, alpha, target, aim) {
    const [x, y] = mix(me, alpha), l = looks[hero];
    sea.sprite(6, x, y, me.r + 15, -1.5708, .022, 0, clamp(l.light / 100, .02, 1), l.light < 22 ? [1.5, .4, .3] : GOLD, .4 + l.flash * .6 + (l.light < 22 ? .35 + .3 * Math.sin(time * 9) : 0));
    if (target && !me.line) { const [tx, ty] = mix(target, alpha), dx = tx - x, dy = ty - y, d = len(dx, dy) || 1; for (let s = me.r + 24; s < d - target.r - 12; s += 17) sea.sprite(8, x + dx / d * s, y + dy / d * s, 2.4, 0, 0, 0, 0, LINE, .5); }
    if (me.line && !me.line.gone && me.line.kind !== "pod" && me.line.kind !== "pearl") {
      const b = me.line.kind === "coral" ? me : me.line; let [px, py] = mix(b, alpha), [vx, vy] = b === me ? [b.vx, b.vy] : thrown(me, b, me.aim, R); const hot = heat(b, len(vx, vy));
      for (let i = 0; i < 24; i++) { for (let k = 0; k < 2; k++) { const s = len(vx, vy), g = 1 - (R.drag + s * R.wall) * STEP; vx *= g; vy *= g; px += vx * STEP; py += vy * STEP; } if (i > 1) sea.sprite(8, px, py, 3.6 - i * .08, 0, 0, 0, 0, hot > .3 ? [1.6, 1.1, .7] : LINE, (1 - i / 24) * (.35 + hot * .6)); }
    }
    const { tide } = match, soon = tide.to && tide.to.r > 0 ? tide.to : tide, away = len(me.x - soon.x, me.y - soon.y) - soon.r;
    if (away > 0 && (tide.phase === "close" || tide.left < 9)) {
      const a = Math.atan2(soon.y - me.y, soon.x - me.x), c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < 3; i++) { const g = me.r + 40 + i * 15 + (time * 26) % 15, f = .95 * Math.sin((i + (time * 26 % 15) / 15) / 3 * 3.1416); sea.ribbon([[x + c * (g - 9) - s * 11, y + s * (g - 9) + c * 11, 2.6, f], [x + c * g, y + s * g, 2.8, f], [x + c * (g - 9) + s * 11, y + s * (g - 9) - c * 11, 2.6, f]], [1.3, .5, 1.1]); }
    }
  }
  return { before, saw, pace, draw, looks, cam };
}
