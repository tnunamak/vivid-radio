// Turns a match into something to look at: who trails what, what flies off,
// where the eye should be. It reads the match and never changes it.
import { ICONS } from "./gifts.mjs?v=5";
import { makes, PAIRS, GIFTS } from "./gifts.mjs?v=5";
import { STEP, release, warmth } from "./rules.mjs?v=5";

const GLYPH = Object.fromEntries(Object.keys(ICONS).map((g, i) => [g, i]));
export const GOLD = [1.35, .82, .3];
const HUES = [[.25, .8, 1.25], [1.05, .32, .8], [.45, 1.1, .62], [.62, .48, 1.35], [1.05, 1.0, .72], [.3, 1.05, 1.0], [1.0, .55, 1.15], [.8, 1.05, .35]];
// Cold, warm, hot, white hot. The same four colours everywhere, and no jelly wears one.
export const HEAT = [[.5, 1, .95], [1.7, .52, .14], [1.95, .2, .16], [1.9, 1.7, 1.95]];
const GIFT = [.45, 1.15, .85], LINE = HEAT[0], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const len = Math.hypot;

export const HUE_COUNT = HUES.length;
export const css = hue => "rgb(" + hue.map(c => Math.round(255 * Math.min(1, c / 1.35) ** .55)).join() + ")";
export const guestHue = g => HUES[g.hue % HUES.length];
export function createLife(match, hero, { calm = false, glow = GOLD, guests = [], rivals = [], first = -1, small = false, tall = false } = {}) {
  const looks = match.jellies.map((j, i) => ({
    hue: i === hero ? glow || GOLD : guests[i] ? guestHue(guests[i]) : HUES[(i * 5 + 3) % HUES.length], turn: Math.random() * 6.28, beat: Math.random(), rate: 1, kick: 0, light: j.light,
    arms: Array.from({ length: 6 }, (_, k) => ({ off: (k - 2.5) / 2.5, long: 7 + (k % 2) * 3, at: null })), flash: 0,
  }));
  const bits = [], waves = [], floats = [], bolts = [];
  const float = (x, y, text, look = "") => floats.push({ x, y, text, look, age: 0 });
  const cam = { x: match.jellies[hero].x, y: match.jellies[hero].y, zoom: 1, shake: 0, watch: hero };
  let duo = null, dawn = 0, dusted = 0, time = 0, hurt = 0, slow = 0, fade = 0;
  const R = match.R, me = () => match.jellies[hero];
  const mix = (b, a) => [(b.px ?? b.x) + (b.x - (b.px ?? b.x)) * a, (b.py ?? b.y) + (b.y - (b.py ?? b.y)) * a];
  // How hot a thing looks is exactly how hot it is.
  function tier(b) {
    if (b.hot) { const s = len(b.vx, b.vy); return s > 860 ? 3 : s > 640 ? 2 : 1; }
    const j = b.holder || (b.kind === "jelly" && b.line?.kind === "coral" ? b : null);
    return j && (j === b || b.kind === "stone" || b.kind === "jelly") ? warmth(j.wound, R, j.k.most) : 0;
  }
  const heat = b => [0, .42, .72, 1][tier(b)];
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
      else if (e.kind === "burst") { look.kick = 1; look.beat = .0; const go = len(...j.to) > 1 ? j.to : j.aim; const l = len(...go) || 1; if (near(j.x, j.y)) { spray(j.x - go[0] / l * j.r, j.y - go[1] / l * j.r, 9, 150, look.hue, .5, 7, -go[0] / l * 220, -go[1] / l * 220); wave(j.x, j.y, mine ? 5 : 3, 420); } }
      else if (e.kind === "grab") { if (near(j.x, j.y)) { const b = match.bodies.find(b => b.id === e.target); if (b) { const d = len(b.x - j.x, b.y - j.y) || 1; spray(b.x - (b.x - j.x) / d * b.r, b.y - (b.y - j.y) / d * b.r, 6, 110, LINE, .35, 6); } } }
      else if (e.kind === "release" && e.why === "chose" && e.heat) {
        look.kick = .7; const b = e.on === "coral" ? j : match.bodies.find(b => b.id === e.target);
        if (b && near(b.x, b.y)) { spray(b.x, b.y, 5 + e.heat * 5, 120, HEAT[e.heat], .4, 9, -b.vx * .3, -b.vy * .3); wave(b.x, b.y, 2 + e.heat * 3, 460); }
        if (mine) { cam.shake = Math.min(1, cam.shake + .06 * e.heat); if (e.how === "clean") { float(b.x, b.y - 24, "Clean", "good"); slow = Math.max(slow, .02 * e.heat); } }
      }
      else if (e.kind === "catch") {
        if (e.rally > 1 && (mine || e.from === hero)) { duo = { other: mine ? e.from : e.slot, until: time + 1.3 }; wave(e.x, e.y, 10 + e.rally * 5, 800); }
        look.flash = 1; look.kick = 1;
        if (near(e.x, e.y)) { spray(e.x, e.y, 14, 380, HEAT[0], .5, 9); wave(e.x, e.y, 14, 700); }
        if (mine) { slow = Math.max(slow, .09 + Math.min(.09, e.speed / 9000)); cam.shake = Math.min(1, cam.shake + .28); float(j.x, j.y - 40, e.rally > 1 ? "Rally ×" + e.rally : e.sharp ? "Perfect catch" : "Caught", "catch"); }
        else if (e.from === hero) float(e.x, e.y - 30, e.rally > 1 ? "Rally ×" + e.rally : "Caught!", "bad");
      }
      else if (e.kind === "daze") { look.flash = 1; if (near(e.x, e.y)) { spray(e.x, e.y, 12, 300, [1.2, 1.3, 1.5], .5, 8); wave(e.x, e.y, 8, 520); } if (mine) { cam.shake = Math.min(1, cam.shake + .4); slow = Math.max(slow, .06); } else if (e.by === hero) { cam.shake = Math.min(1, cam.shake + .22); slow = Math.max(slow, .05); float(e.x, e.y - 26, e.lost ? "Knocked loose" : "Dazed", "good"); } }
      else if (e.kind === "miss") { if (mine) { spray(j.x, j.y, 5, 120, [.5, .6, .65], .3, 6); if (e.why === "early") float(j.x, j.y - 34, "Too early", "bad"); if (e.why === "worn") float(j.x, j.y - 34, "Worn out", "bad"); } }
      else if (e.kind === "tired") { if (mine && e.on !== "jelly") float(j.x, j.y - 34, "Held too long", "bad"); }
      else if (e.kind === "refused") { if (mine && e.poor) float(j.x, j.y - 34, "Too little light", "bad"); }
      else if (e.kind === "ripple") { if (near(e.x, e.y)) { wave(e.x, e.y, 18, 760); spray(e.x, e.y, 16, e.r * 2.6, LINE, .4, 8); } }
      else if (e.kind === "pair") { look.flash = 1; if (near(j.x, j.y)) { spray(j.x, j.y, 34, 340, GIFT, .9, 11); wave(j.x, j.y, 16, 640); } }
      else if (e.kind === "swell") { wave(cam.x, cam.y, 34, 1700); for (const l of looks) l.flash = Math.max(l.flash, .5); }
      else if (e.kind === "win") { if (mine) { dawn = .001; slow = Math.max(slow, .25); look.flash = 1; wave(j.x, j.y, 30, 1500); } }
      else if (e.kind === "duel") { if (!me().out) slow = Math.max(slow, .16); for (const s of e.slots) looks[s].flash = 1; }
      else if (e.kind === "clash") { if (near(e.x, e.y)) { spray(e.x, e.y, 16, 520, [1.6, 1.5, 1.2], .35, 9); wave(e.x, e.y, 9, 640); } }
      else if (e.kind === "moon") { if (near(e.x, e.y)) { spray(e.x, e.y, 22, 360, [.9, 1.1, 1.5], .7, 9); wave(e.x, e.y, 10); } if (mine) float(e.x, e.y - 26, "Blocked", "good"); }
      else if (e.kind === "arc") { bolts.push({ x: e.x, y: e.y, to: e.to, age: 0 }); }
      else if (e.kind === "wither") spray(e.x, e.y, 5, 60, GIFT, .8, 7);
      else if (e.kind === "hit") {
        if (e.graze) { look.flash = Math.max(look.flash, .6); if (near(e.x, e.y)) spray(e.x, e.y, 6, 160, HEAT[2], .4, 7); if (mine) hurt = Math.max(hurt, .35); continue; }
        const close = near(e.x, e.y), big = clamp(e.lost / 40, .25, 1.4);
        look.flash = 1;
        if (close) { spray(e.x, e.y, 12 + big * 26, 260 + big * 260, look.hue, .8, 10, j.vx * .3, j.vy * .3); spray(e.x, e.y, 6 + big * 8, 480, [1.5, 1.4, 1.2], .4, 8); wave(e.x, e.y, 8 + 12 * big); }
        if (mine && e.full) float(j.x, j.y - 46, "Hands full", "bad"); if (mine) { hurt = 1; cam.shake = Math.min(1, cam.shake + .45 + big * .4); slow = Math.max(slow, .13); }
        else if (e.by === hero) { cam.shake = Math.min(1, cam.shake + .2 + big * .3); slow = Math.max(slow, .05 + big * .06); float(e.x, e.y - 20, "−" + Math.round(e.lost)); }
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

  let sea_ = null, seen_ = null;
  function draw(sea, { dt, alpha, size: [cw, ch], pulse, aim, target, entering = 1 }) {
    if (!glow) looks[hero].hue = [0, 2.1, 4.2].map(o => .85 + .55 * Math.sin(time * .9 + o));
    sea_ = sea; time += dt; hurt = Math.max(0, hurt - dt * 1.9); cam.shake = Math.max(0, cam.shake - dt * 1.7); fade = Math.min(1, fade + dt * 1.6);
    const me = match.jellies[hero], { tide } = match;
    if (cam.watch < 0 || match.jellies[cam.watch].out) { if (!me.out) cam.watch = hero; else if (cam.watch >= 0 || !match.winner) { const live = match.jellies.filter(j => !j.out).sort((a, b) => len(a.x - cam.x, a.y - cam.y) - len(b.x - cam.x, b.y - cam.y))[0]; if (live) cam.watch = live.slot; } }
    const seen = match.jellies[cam.watch < 0 ? hero : cam.watch], round = seen.line?.kind === "coral" ? seen.line : null, fast = len(seen.vx, seen.vy);
    let [sx, sy] = mix(seen, alpha); if (round) { sx = round.x + (sx - round.x) * .3; sy = round.y + (sy - round.y) * .3; }
    // Going round a coral, the eye rests on the coral. The sea never spins.
    const lead = round ? 0 : calm ? .08 : .2, k = 1 - Math.exp(-dt * (round ? 5 : cam.watch === hero ? 7 : 2.4));
    cam.x += (sx + seen.vx * lead - cam.x) * k; cam.y += (sy + seen.vy * lead - cam.y) * k;
    // With two left, the sea makes room for both.
    const last = match.alive === 2 && cam.watch === hero ? match.jellies.find(j => !j.out && j.slot !== hero) : null, apart = last ? len(last.x - seen.x, last.y - seen.y) : 0;
    if (last && apart < 900) { cam.x += ((sx + last.x) / 2 - cam.x) * k * .35; cam.y += ((sy + last.y) / 2 - cam.y) * k * .35; }
    // A rally is a duel in the middle of everything. The sea leans in on the two of you.
    const pair = duo && duo.until > time && cam.watch === hero && match.jellies[duo.other]; if (pair && !pair.out && !last && !calm) { const g = len(pair.x - seen.x, pair.y - seen.y); if (g < 700) { cam.x += ((sx + pair.x) / 2 - cam.x) * k * .3; cam.y += ((sy + pair.y) / 2 - cam.y) * k * .3; cam.zoom += (.9 + g / 3000 - cam.zoom) * k * .25; } }
    cam.zoom += ((last && apart < 900 ? .12 + apart / 2600 : 0) + (calm ? 1 : 1 + fast / 6200 + (seen.line ? .03 : 0)) - cam.zoom) * (1 - Math.exp(-dt * 2.2));
    // Everyone sees the same amount of sea, whatever the shape of the screen.
    const unit = Math.sqrt(cw * ch / (small ? 1210 * 770 : 1300 * 790)), open = 1 + (1 - ease(0, 1, entering)) * (R.radius / 640), w = cw / unit * cam.zoom * open, h = ch / unit * cam.zoom * open;
    const jolt = calm ? 0 : cam.shake * cam.shake * 17, ex = cam.x * ease(0, .9, entering), ey = cam.y * ease(0, .9, entering);
    const v = { x: ex + (Math.sin(time * 61) + Math.sin(time * 37)) * jolt * .5, y: ey + (Math.sin(time * 53 + 2) + Math.cos(time * 41)) * jolt * .5 + (tall ? h * .06 * ease(0, 1, entering) : 0), w, h };
    seen_ = v; const on = (x, y, r) => Math.abs(x - v.x) < w / 2 + r && Math.abs(y - v.y) < h / 2 + r;
    // The last light wins the sea back. The dark runs, and everything it hid lights up.
    if (dawn) {
      dawn += dt; const wide = dawn * dawn * 900; dusted -= dt;
      if (dusted < 0 && !calm) { dusted = .035; for (let i = 0; i < 4; i++) { const a = Math.random() * 6.283, d = Math.min(wide, 900) * (.3 + Math.random() * .7); bit(me.x + Math.cos(a) * d, me.y + Math.sin(a) * d, Math.cos(a) * 90, Math.sin(a) * 90 - 60, 1.5, 15, HUES[Math.floor(Math.random() * HUES.length)]); } }
    }
    const lamps = [], rocks = [];
    for (const j of match.jellies) {
      if (j.out) continue;
      const l = looks[j.slot]; l.light += (j.light - l.light) * (1 - Math.exp(-dt * 9));
      const [x, y] = mix(j, alpha), reach = 130 + 17 * Math.sqrt(l.light) + (j.slot === hero ? Math.min(420, dawn * 260) : 0);
      if (!on(x, y, reach * 2.4)) continue;
      const lamp = { x, y, reach, power: (.2 + .036 * Math.sqrt(l.light) + (j.slot === hero ? Math.min(.8, dawn * .5) : 0)) * (1 + .22 * pulse) + l.flash * .12, hue: l.hue.map(c => c ** 1.7 * .58) };
      if (j.slot === hero) lamps.unshift(lamp); else lamps.push(lamp);
    }
    for (const b of match.bodies) if (b.kind === "pearl" && !b.gone && on(b.x, b.y, 500) && lamps.length < 24) lamps.push({ x: b.x, y: b.y, reach: 260, power: .4, hue: [.8, .78, .7] });
    const shine = (x, y) => {
      let lx = 0, ly = 0, s = 0, r = 0, g = 0, b = 0;
      for (const l of lamps) { const dx = l.x - x, dy = l.y - y, d = len(dx, dy) + 1, p = l.power * 1.5 / (1 + (d / l.reach) ** 2 * 2.2); lx += dx / d * p; ly += dy / d * p; s += p; r += l.hue[0] * p; g += l.hue[1] * p; b += l.hue[2] * p; }
      const n = len(lx, ly) || 1; return [lx / n, ly / n, Math.min(1.5, s), s ? [r / s * 1.5, g / s * 1.5, b / s * 1.5] : [0, 0, 0]];
    };
    const labels = []; let choice = null;
    sea.begin();
    // Close to a bloom, each gift says its name, and the one you head for says what it does.
    if (!me.out) {
      let close = null, best = 330; for (const b of match.bodies) if (b.kind === "pod" && !b.gone && !b.holder && b.at <= match.time) { const d = len(b.x - me.x, b.y - me.y); if (d < best) { best = d; close = b; } }
      const full = me.gifts.length >= R.slots;
      if (close && match.alive > 2 && (!full || best < 190)) {
        const far = len(...aim) || 1; let most = Infinity;
        for (const b of match.bodies) if (b.kind === "pod" && !b.gone && (b === close || !full && close.bloom >= 0 && b.bloom === close.bloom)) {
          const dx = b.x - me.x, dy = b.y - me.y, d = len(dx, dy) || 1, s = d * (1.5 - (dx * aim[0] + dy * aim[1]) / d / far), own = me.gifts.includes(b.gift), pair = own ? null : makes(b.gift, me.gifts);
          labels.push({ x: b.x, y: b.y - b.r - 12, text: GIFTS[b.gift].name + (pair ? " → " + PAIRS[pair].name : ""), hue: own ? [.5, .55, .6] : pair ? [1.4, 1.05, .5] : GIFT });
          if (!own && s < most) { most = s; choice = { gift: b.gift, pair }; }
        }
      }
    }
    for (const b of match.bodies) {
      if (b.gone || b.kind === "jelly") continue;
      const [x, y] = mix(b, alpha); if (!on(x, y, b.r * 2 + 20)) continue;
      const held = target === b ? .22 + .1 * Math.sin(time * 9) : 0;
      if (b.kind === "coral") { const s = shine(x, y); sea.sprite(0, x, y, b.r * 1.03, b.look * 6.28, b.look, held, 0, LINE, 1, ...s); if (me && !me.out && len(x - me.x, y - me.y) < 720) rocks.push({ x, y, r: b.r, d: len(x - me.x, y - me.y) }); }
      else if (b.kind === "stone") {
        const v2 = len(b.vx, b.vy); b.spin = (b.spin ?? b.look * 6) + v2 * dt * .012;
        const hot = heat(b), sunk = b.sinks ? clamp(b.sinks - match.time, .15, 1) : 1; sea.sprite(1, x, y, b.r * 1.04 * sunk, b.spin, b.look, Math.max(held, hot), 0, LINE, 1, ...shine(x, y));
        if (hot) { trail(b, x, y, hot, HEAT[tier(b)], dt); spikes(b, x, y); }
        if (me && !me.out && len(x - me.x, y - me.y) < 500) rocks.push({ x, y, r: b.r * .9, d: len(x - me.x, y - me.y) });
      } else if (b.kind === "pearl") sea.sprite(4, x, y, b.r * (.7 + .3 * Math.sqrt(b.light / R.pearlLight)), 0, 0, 0, 0, LINE);
      else if (b.kind === "pod") { const grow = (b.at > match.time ? .5 : 1) * (b.sinks ? clamp((b.sinks - match.time) / 2, .2, 1) : 1); sea.sprite(5, x, y + Math.sin(time * 1.6 + b.id) * 3, b.r * 1.3 * grow, 0, GLYPH[b.gift], 0, 0, GIFT, me.gifts.includes(b.gift) ? .3 : 1); }
    }
    rocks.sort((a, b) => a.d - b.d).splice(16);
    for (const f of match.burns) if (on(f.x, f.y, 40)) { const t = f.until - match.time; sea.sprite(7, f.x, f.y, f.r * (.9 + .3 * Math.sin(time * 13 + f.id)), 0, 1.6, 0, 0, HEAT[2], Math.min(1, t) * .8); }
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
      if (hot) { trail(j, x, y, hot, HEAT[tier(j)], dt); spikes(j, x, y); }
      if (guests[j.slot] && !me.out && (rivals.includes(j.slot) || (j.slot === first && match.time < 9) || j.slot === me.lastHurt || match.alive <= 4 || j.holder === me || me.holder === j)) labels.push({ x, y: y - j.r - 9, text: guests[j.slot].name, hue: l.hue });
      if (j.line && !j.line.gone) {
        const b = j.line, [bx, by] = mix(b, alpha), dx = bx - x, dy = by - y, d = len(dx, dy) || 1, slack = clamp((j.rest - d) / 60), pts = [], left = (b.kind === "jelly" ? R.grip * j.k.grip : b.kind === "pearl" || b.kind === "pod" ? 1e9 : R.tired) - match.time + j.latchedAt, tired = clamp(1 - left / .7);
        for (let i = 0; i <= 14; i++) { const t = i / 14, bow = Math.sin(t * 3.1416) * slack * 22 + Math.sin(t * 25 - time * 26) * 1.6 * (1 - slack); pts.push([x + dx / d * j.r * .8 + (dx - dx / d * (b.r * .85 + j.r * .8)) * t - dy / d * bow, y + dy / d * j.r * .8 + (dy - dy / d * (b.r * .85 + j.r * .8)) * t + dx / d * bow, 3.6 - slack * 1.2, (.85 - tired * .35) * (tired > .1 ? .6 + .4 * Math.sin(time * 40) : 1)]); }
        const t = b.kind === "pod" || b.kind === "pearl" ? 0 : warmth(j.wound, R, j.k.most), mine = j.slot === hero;
        sea.ribbon(pts, t ? HEAT[t] : l.hue.map(c => c * .7 + .35));
        // The path of the whirl fills up towards the next heat.
        if (b.kind !== "pod" && b.kind !== "pearl") {
          const hub = b.kind === "coral" ? [bx, by] : [x, y], next = Math.min(3, t + 1), part = t >= j.k.most ? 1 : clamp((j.wound - R.heat[t]) / (R.heat[t + 1] - R.heat[t]));
          if (t) sea.sprite(6, hub[0], hub[1], d, 0, .035, 0, 1, HEAT[t], mine ? .3 : .1);
          sea.sprite(6, hub[0], hub[1], d, Math.atan2(y - hub[1] || dy, x - hub[0] || dx), .03 + .012 * t, 0, Math.max(.02, part), HEAT[t >= j.k.most ? t : next], mine ? .8 : .22);
        }
      }
      sea.sprite(2, x, y, j.r * 1.16, l.turn, open2 * .75 + l.kick * .25, clamp(l.light / 130), Math.max(hot, l.flash * .7), l.hue, j.guardUntil > match.time && Math.sin(time * 42) > .2 ? .55 : 1);
      if (j.dazedUntil > match.time && !j.holder) for (let i = 0; i < 3; i++) { const a = time * 7 + i * 2.094; sea.sprite(8, x + Math.cos(a) * j.r * 1.35, y - j.r * .7 + Math.sin(a) * j.r * .45, 4, 0, 0, 0, 0, [1.5, 1.5, 1.2], .9); }
      if (j.k.moon && match.time >= j.moonAt) { const a = time * 2.2 + j.slot; sea.sprite(4, x + Math.cos(a) * (j.r + 13), y + Math.sin(a) * (j.r + 13), 6, 0, 0, 0, 0, LINE); }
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
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.age += dt; if (b.age > .22) { bolts.splice(i, 1); continue; } const pts = [], dx = b.to[0] - b.x, dy = b.to[1] - b.y, l = len(dx, dy) || 1; for (let k = 0; k <= 9; k++) { const t = k / 9, w = k % 9 ? (Math.random() - .5) * 46 : 0; pts.push([b.x + dx * t - dy / l * w, b.y + dy * t + dx / l * w, 4, 1 - b.age / .22]); } sea.ribbon(pts, [1.2, 1.5, 2.2]); }
    for (let i = waves.length - 1; i >= 0; i--) { const wv = waves[i]; wv.age += dt; wv.r += wv.speed * dt; wv.speed *= Math.exp(-dt * 1.6); if (wv.age > .75) waves.splice(i, 1); }
    for (let i = floats.length - 1; i >= 0; i--) { floats[i].age += dt; floats[i].y -= 34 * dt; if (floats[i].age > .9) floats.splice(i, 1); }
    const out = Math.max(0, len(me.x - tide.x, me.y - tide.y) - tide.r);
    sea.draw({ ...v, time, pulse: calm ? pulse * .35 : pulse, calm: calm ? .3 : 1, dread: me.out ? 0 : clamp(out / 100), lamps, rocks, hurt: calm ? hurt * .3 : hurt, fade,
      tide: dawn ? [me.x, me.y, tide.r + len(me.x - tide.x, me.y - tide.y) + dawn * dawn * 900] : [tide.x, tide.y, tide.r], next: !dawn && tide.to && tide.phase === "wait" && tide.to.r > 0 ? [tide.to.x, tide.to.y, tide.to.r] : [0, 0, 0],
      waves: waves.map(q => ({ x: q.x, y: q.y, r: q.r / cam.zoom, power: q.power * (1 - q.age / .75) })) }, split);
    return { ...v, toScreen: (x, y) => [((x - v.x) / w + .5) * cw, ((y - v.y) / h + .5) * ch], toSea: (x, y) => [v.x + (x / cw - .5) * w, v.y + (y / ch - .5) * h], floats, out, labels, choice };
  }
  // Danger has a shape as well as a colour: whatever would hurt you wears teeth.
  function spikes(b, x, y) { if (b.slot !== hero && b.by !== hero && b.holder !== me()) sea_.sprite(6, x, y, b.r * 1.42, -time * 5, .13, 3 + 2 * tier(b), 1, HEAT[tier(b)], .85); }
  // A small arrow round you, towards something worth knowing about that is out of sight.
  function pip(sea, me, x, y, tx, ty, hue, size = 1) {
    const a = Math.atan2(ty - y, tx - x), c = Math.cos(a), s = Math.sin(a), g = me.r + 74, w = 8 * size;
    sea.ribbon([[x + c * (g - w) - s * w, y + s * (g - w) + c * w, 2.4, .9], [x + c * g, y + s * g, 2.8, 1], [x + c * (g - w) + s * w, y + s * (g - w) - c * w, 2.4, .9]], hue);
    sea.sprite(8, x + c * (g - 15), y + s * (g - 15), 4.5 * size, 0, 0, 0, 0, hue, .9);
  }
  function trail(b, x, y, hot, hue, dt) { if (Math.random() < dt * (calm ? 14 : 46)) bit(x + (Math.random() - .5) * b.r, y + (Math.random() - .5) * b.r, b.vx * .12, b.vy * .12, .5, b.r * (.5 + hot * .4), hue, 2.2); }
  // What you would catch, where letting go would send it, and the way to safety.
  function guide(sea, me, alpha, target, aim) {
    const [x, y] = mix(me, alpha), l = looks[hero];
    sea.sprite(6, x, y, me.r + 15, -1.5708, .022, 0, clamp(l.light / 100, .02, 1), l.light < 22 ? [1.5, .4, .3] : l.hue, .4 + l.flash * .6 + (l.light < 22 ? .35 + .3 * Math.sin(time * 9) : 0));
    if (target && !me.line) { const [tx, ty] = mix(target, alpha), dx = tx - x, dy = ty - y, d = len(dx, dy) || 1; for (let s = me.r + 24; s < d - target.r - 12; s += 17) sea.sprite(8, x + dx / d * s, y + dy / d * s, 2.4, 0, 0, 0, 0, LINE, .5); }
    if (me.line && !me.line.gone && me.line.kind !== "pod" && me.line.kind !== "pearl") {
      const go = release(me, R, match.jellies), b = me.line.kind === "coral" ? me : me.line, clean = go.how === "clean" && go.heat; let [px, py] = mix(b, alpha), vx = go.x, vy = go.y;
      const hue = HEAT[go.heat], many = 10 + go.heat * 7;
      for (let i = 0; i < many; i++) { for (let k = 0; k < 2; k++) { const s = len(vx, vy), g = 1 - (go.heat ? R.hotDrag + s * R.hotWall : R.drag + s * R.wall) * STEP; vx *= g; vy *= g; px += vx * STEP; py += vy * STEP; } if (i > 0) sea.sprite(8, px, py, (clean ? 5.4 : 3.4) - i * .06, 0, 0, 0, 0, hue, (1 - i / many) * (clean ? 1 : .45)); }
      if (go.mark) { const [mx, my] = mix(go.mark, alpha); sea.sprite(6, mx, my, go.mark.r * 1.7, -time * 2, .05, 3, 1, hue, .9); }
    }
    // Something hot is coming. The ring closes as it does, and lights when a press would catch it.
    const hot = match.incoming(me, .85), busy = !!me.line;
    if (me.emptyUntil > match.time && !busy) sea.sprite(6, x, y, me.r + 11, -1.5708, .04, 0, clamp((me.emptyUntil - match.time) / R.whiff), [.55, .6, .65], .8);
    if (hot) { const a = Math.atan2(hot.body.y - y, hot.body.x - x), c = Math.cos(a), s = Math.sin(a), g = me.r + 30 + hot.in * 60; sea.ribbon([[x + c * (g + 12) - s * 13, y + s * (g + 12) + c * 13, 3, 1], [x + c * g, y + s * g, 3.6, 1], [x + c * (g + 12) + s * 13, y + s * (g + 12) - c * 13, 3, 1]], [1.8, .45, .25]); }
    if (hot && busy) sea.sprite(6, x, y, me.r + 12 + hot.in * 190, 0, .03, 9, 1, [1.7, .4, .2], .6);
    else if (hot) { const now = hot.in <= R.catch * me.k.catch, ready = (me.eager && hot.flight === me.eagerFor) || (me.emptyUntil <= match.time && me.dazedUntil <= match.time); sea.sprite(6, x, y, me.r + 12 + hot.in * 190, 0, now ? .09 : .035, 0, 1, now && ready ? [.9, 1.9, 1.8] : [1.7, .5, .25], now ? 1 : .35 + .5 * (1 - hot.in / .85)); if (now && ready) sea.sprite(6, x, y, me.r + 10, 0, .07, 0, 1, [.9, 1.9, 1.8], .8); }
    // Out of sight but worth knowing: a pearl, a bloom while a hand is free, the last rival.
    const off = b => Math.abs(b.x - cam.x) > seen_.w / 2 || Math.abs(b.y - cam.y) > seen_.h / 2, closest = kind => match.bodies.filter(b => b.kind === kind && !b.gone && !b.holder).sort((a, b) => len(a.x - x, a.y - y) - len(b.x - x, b.y - y))[0];
    const pearl = match.bodies.find(b => b.kind === "pearl" && !b.gone && b.holder !== me); if (pearl && off(pearl)) pip(sea, me, x, y, pearl.x, pearl.y, [1.4, 1.35, 1.2], 1.15);
    if (me.gifts.length < R.slots) { const b = closest("pod"); if (b && off(b) && len(b.x - x, b.y - y) < 1500) pip(sea, me, x, y, b.x, b.y, GIFT, .85); }
    if (match.alive <= 3) for (const j of match.jellies) if (!j.out && j !== me && off(j)) pip(sea, me, x, y, j.x, j.y, looks[j.slot].hue, 1.2);
    const { tide } = match, soon = tide.to && tide.to.r > 0 ? tide.to : tide, away = len(me.x - soon.x, me.y - soon.y) - soon.r;
    if (away > 0 && (tide.phase === "close" || tide.left < 9)) {
      const a = Math.atan2(soon.y - me.y, soon.x - me.x), c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < 3; i++) { const g = me.r + 40 + i * 15 + (time * 26) % 15, f = .95 * Math.sin((i + (time * 26 % 15) / 15) / 3 * 3.1416); sea.ribbon([[x + c * (g - 9) - s * 11, y + s * (g - 9) + c * 11, 2.6, f], [x + c * g, y + s * g, 2.8, f], [x + c * (g - 9) + s * 11, y + s * (g - 9) - c * 11, 2.6, f]], [1.3, .5, 1.1]); }
    }
  }
  return { before, saw, pace, draw, looks, cam };
}
