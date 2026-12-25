// What a blow looks, sounds and feels like. Rules say what happened; this answers.
import { TAU, clamp } from "./run.mjs";
import { disc, ring, text, glow } from "./ink.mjs";
export function createJuice(sound, { calm = false, buzzes = true } = {}) {
  let bits = [], rings = [], words = [], shaking = 0, wash = null, lit = [];
  const k = {
    sound: (...a) => sound.play(...a), band: (...a) => sound.band?.(...a),
    burst(x, y, color, { n = 12, speed = 220, size = 5, life = .55, dir = null, wide = TAU, pull = 0 } = {}) { for (let i = 0; i < n && bits.length < 420; i++) { const a = dir == null ? Math.random() * TAU : dir + (Math.random() - .5) * wide, v = speed * (.25 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: size * (.5 + Math.random() * .8), t: 0, life: life * (.6 + Math.random() * .7), color, pull }); } },
    ring(x, y, r, color, w = 5, life = .35) { rings.push({ x, y, r, color, w, t: 0, life }); },
    say(x, y, str, color = "#fff", size = 22) { words.push({ x: clamp(x, 40, 1e9), y, str, color, size, t: 0 }); if (words.length > 14) words.shift(); },
    shake(a) { if (!calm) shaking = Math.min(16, Math.max(shaking, a)); },
    // Never more than three in a second, whatever happens in a game: quicker flashing of the whole screen can bring on a seizure.
    flash(color, a = .35) { if (calm) return; lit = lit.filter(t => k.time - t < 1); if (lit.length > 2) return; lit.push(k.time); wash = { color, a }; },
    buzz(...ms) { if (buzzes && k.touch) try { navigator.vibrate?.(ms); } catch { /* Not every phone can. */ } },
    // How hard the last blow landed, for the lens to pull the colours apart by.
    get force() { return shaking / 16; }, time: 0,
    touch: false,
    clear() { bits = []; rings = []; words = []; shaking = 0; wash = null; },
    offset() { return shaking > .2 ? [(Math.random() - .5) * shaking, (Math.random() - .5) * shaking] : [0, 0]; },
    step(dt) {
      k.time += dt;
      shaking *= Math.exp(-9 * dt); if (wash && (wash.a -= dt * 1.6) <= 0) wash = null;
      const keep = b => (b.t += dt) < b.life; bits = bits.filter(keep); rings = rings.filter(keep); words = words.filter(w => (w.t += dt) < .95);
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; const d = Math.exp(-3.2 * dt); b.vx *= d; b.vy = b.vy * d + b.pull * dt; }
    },
    draw(g, still = true) {
      for (const r of rings) { const p = r.t / r.life, e = 1 - (1 - p) ** 3; g.globalAlpha = 1 - p; ring(g, r.x, r.y, r.r * (.35 + .65 * e), r.color, r.w * (1 - p) + .5); }
      for (const b of bits) { const p = 1 - b.t / b.life; g.globalAlpha = Math.min(1, p * 2); disc(g, b.x, b.y, b.r * p, b.color); }
      g.globalAlpha = 1;
      for (const w of words) { const p = w.t / .95, pop = p < .12 ? .6 + p / .12 * .55 : p < .2 ? 1.15 - (p - .12) / .08 * .15 : 1; g.globalAlpha = p > .65 ? (1 - p) / .35 : 1; g.save(); g.translate(w.x, w.y - 34 * (1 - (1 - p) ** 3)); g.scale(pop, pop); if (still) { const half = Math.min(196, w.str.length * w.size * .3 + 6), x = clamp(w.x, half, 400 - half); g.translate(x - w.x, 0); } text(g, w.str, 1.5, 2, w.size, "#0007"); text(g, w.str, 0, 0, w.size, w.color); g.restore(); }
      g.globalAlpha = 1;
    },
    over(g, w, h) { if (wash) { g.globalAlpha = Math.max(0, wash.a); g.fillStyle = wash.color; g.fillRect(-260, -260, w + 520, h + 520); g.globalAlpha = 1; } },
    glow,
  };
  return k;
}
