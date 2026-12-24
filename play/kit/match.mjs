// One match on a canvas: rules, player, blows and picture. The title screen, the real
// game, a replay and the cover art are all this, with a different hand on the finger.
import { STEP, W, begin, advance, createInput, finger, random, clamp } from "./run.mjs";
import { createJuice } from "./juice.mjs";
export function createMatch(game, { seed, H = 760, sound = { play() {} }, bot = null, calm = false, log = null }) {
  const s = begin(game, seed, H), input = createInput(), mind = { skill: bot, r: random(seed * 7 + 1) }, juice = createJuice(sound, { calm }); let owed = 0, mark = 0;
  if (bot != null) input.queue.push({ type: "wake", x: input.x, y: input.y });
  const tick = () => {
    if (bot != null && s.stop <= 0 && !s.over) finger(input, game.bot(s, mind));
    if (log && !s.over && s.stop <= 0) for (; mark < log.pending.length; mark++) { const e = log.pending[mark]; log.push([s.tick, e.type[0], Math.round(e.x * 10) / 10, Math.round(e.y * 10) / 10]); }
    advance(game, s, input);
    for (const e of s.fx) if (e.kind === "end") juice.sound("end"); else game.fx[e.kind]?.(juice, e); s.fx.length = 0;
  };
  return {
    s, input, juice, game,
    push(type, x, y) { if (s.over) return; const e = { type, x, y }; input.queue.push(e); log?.pending.push(e); },
    // Never tries to catch up on more than a twelfth of a second, so a hitch is a pause and not a lurch.
    run(dt) { owed = Math.min(owed + dt, 1 / 12); while (owed >= STEP) { tick(); owed -= STEP; } juice.step(Math.min(dt, .05)); },
    draw(g) {
      const [x, y] = juice.offset(); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.translate(x, y); game.draw(g, s);
      g.save(); g.scale(s.cam.z, s.cam.z); g.translate(-s.cam.x, -s.cam.y); juice.draw(g, !s.cam.x && s.cam.z === 1); g.restore(); juice.over(g, W, H); g.restore();
    },
  };
}
export const fieldHeight = (w, h) => Math.round(clamp(W * h / w, 640, 900));
