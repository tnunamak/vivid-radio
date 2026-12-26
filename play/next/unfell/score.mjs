import { END } from "./fall.mjs";

// Two bars of four, at 120 bpm. One real second and one second of the
// fall each have 120 ticks. In a resting picture only the song loops.
const MODE = [0, 2, 3, 7, 10, 12, 14, 15, 19, 22, 24];
const KEYS = [-3, -2, 0, 2, 4, 5];
export const keyOf = s => KEYS[(s.seed + s.round) % KEYS.length];

export function score(s, play) {
  const root = keyOf(s), p = s.path;
  // pitch is in semitones from the middle of the instrument's range.
  function strike(e, volume) {
    const x = e.x ?? p.x[s.cursor];
    const power = Math.min(1, (e.speed ?? e.power ?? 240) / 320);
    if (e.kind === "bell") {
      const b = s.world.bells[e.k];
      const pitch = root + MODE[6 - Math.floor(b.rx / 24)];
      play("bell", pitch, volume * (.23 + .27 * power), x);
      play("pearl", pitch + 12, volume * .102, x, .052);
    } else if (e.kind === "skip") {
      play("splash", root + 4, volume * (.21 + .2 * power), x);
      play("drop", root + 7, volume * .31, x);
      play("drop", root + 14, volume * .17, x + 35, .08);
    } else if (e.kind === "bank") {
      play("knock", root + (x > 200 ? 7 : 0), volume * (.13 + .24 * power), x);
    } else if (e.kind === "echo" || e.kind === "wake") {
      play("thread", root + (e.side ? 10 : 3), volume * (.18 + .26 * power), x);
      play("pearl", root + (e.side ? 17 : 10), volume * .09, x, .04);
      if (e.kind === "wake" || e.recalled) {
        play("bell", root + (e.side ? 14 : 12), .23 * volume, x, .056);
        play("drop", root + (e.side ? 22 : 19), .15 * volume, x, .157);
      }
    }
  }

  if (s.phase === "fall" || s.phase === "ready") {
    const rest = s.phase === "ready", t = rest ? s.age % END : s.cursor;
    const gain = rest ? .44 * Math.max(.21, 1 - s.age / 1500) : 1;
    if (rest && s.age > 0) {
      for (const h of p.hits) if (h.t === t) strike(h, gain);
      for (const h of p.pulls) {
        if (h.when === t && h.power >= 30) strike({ ...h, kind: "echo", x: p.x[t] }, gain);
      }
    }
    if ((!rest || s.age > 0) && t % 60 === 0 && t < END && (rest || s.rate === 1 || t % 120 === 0)) {
      const beat = t / 60;
      if (beat === 0 || beat === 4) {
        play("depth", root + (beat ? -5 : 0), .32 * gain, 200);
        play("thread", root + (beat ? 2 : 7), .095 * gain, 127);
      } else if (beat === 2 || beat === 6) {
        play("thread", root + (beat === 2 ? 3 : 10), .105 * gain, 279);
      } else if (rest) play("wash", root + MODE[beat], .122 * gain, p.x[t]);
    }
  }
  for (const e of s.events) {
    if (e.kind === "catch") {
      play("knock", root - 3, .46, e.x);
      play("thread", root + (e.side ? 10 : 3), .43, e.x);
    } else if (e.kind === "turn") {
      play("drop", root + (e.side ? 10 : 3), .28, e.x);
    } else if (e.kind === "release") {
      play("wash", root, .38, e.x);
      play("pearl", root + (e.side ? 17 : 10), .22, e.x);
    } else if (e.kind === "land") {
      play("depth", root + (e.side ? 7 : 0), .46, e.x);
      play("splash", root, .24, e.x);
      play("bell", root + (e.side ? 10 : 7), .29, e.x, .04);
    } else if (e.kind === "point" || e.kind === "over") {
      const ending = e.side ? [12, 10, 7, 3, 0] : [0, 7, 12, 15, 19, 24];
      for (let k = 0; k < (e.kind === "over" ? ending.length : 3); k++) {
        play("thread", root + ending[k], .36 - .028 * k, p.x[END], .08 + k * .122);
      }
    } else strike(e, 1);
  }
}
