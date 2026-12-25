// What a person sees and hears of a session: the picture, the blows and the band.
// The title screen, a real game, a replay and the cover art are all this.
import { STEP, W } from "./run.mjs";
import { openSession, replay } from "./session.mjs";
import { createJuice } from "./juice.mjs";
import { drawAsk } from "./journey.mjs";
const WORD = { d: "down", u: "up", m: "move", c: "cancel", w: "wake" };
const quiet = { play() {} };

export function createMatch(game, { seed, tune, level, from = null, sound = quiet, calm = false, recording = null } = {}) {
  // `from` is a match that was put down half way. `recording` is one to watch.
  const session = from ? replay(game, from) : openSession(game, recording ?? { seed, tune, level }), juice = createJuice(sound, { calm }); sound.from?.(game);
  let owed = 0, at = 0;
  const tick = () => {
    if (recording) for (; at < recording.log.length && recording.log[at][0] <= session.s.tick; at++) { const [, letter, x, y] = recording.log[at]; session.send(WORD[letter], x, y); }
    // A blow is heard from the side of the picture it happened on.
    for (const e of session.tick()) { const { cam } = session.s; sound.place?.((e.x - cam.x) * cam.z / W * 2 - 1); e.kind === "end" && !(session.s.won && game.fx.end) ? juice.sound(session.s.won ? "chord" : "end", ...(session.s.won ? [[5, 9, 12, 16, 19, 24], .12, .09] : [])) : e.kind === "offer" && !game.fx.offer ? juice.sound("chord", [7, 12], .06, .08) : e.kind === "chosen" && !game.fx.chosen ? (juice.sound("chord", [9, 14, 17], .08, .05), juice.buzz(14)) : game.fx[e.kind]?.(juice, e, session.s); }
    sound.place?.();
  };
  return {
    session, juice, game,
    get s() { return session.s; },
    get finished() { return session.s.over || (recording && session.s.tick >= recording.ticks); },
    // Never tries to catch up on more than a twelfth of a second, so a hitch is a pause and not a lurch.
    run(dt) {
      owed = Math.min(owed + dt, 1 / 12);
      while (owed >= STEP) { tick(); owed -= STEP; }
      juice.step(Math.min(dt, .05));
      game.live?.(juice, session.s, session.input);
    },
    draw(g) {
      const { s } = session, [x, y] = juice.offset();
      g.save(); g.translate(x, y); game.draw(g, s, session.input);
      g.save(); g.scale(s.cam.z, s.cam.z); g.translate(-s.cam.x, -s.cam.y); juice.draw(g, !s.cam.x && s.cam.z === 1); g.restore();
      juice.over(g, W, s.H); g.restore();
      if (s.ask) drawAsk(g, s, game);
    },
  };
}
