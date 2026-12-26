// The opponent gets a picture of the water every twelfth of a second.
// A decision survives long enough to be seen and wrong-footed.
import { Math } from "../../kit/maths.mjs";
import { clamp, random } from "../../kit/run.mjs";

export function opponent(seed) {
  const r = random(seed ^ 192501);
  return {
    pictures: [], turn: 0, bank: 0, pull: 0, aim: 0,
    patience: r.in(.77, 1.21), reach: r.in(2.9, 4.45), favoured: r.pick([-1, 1]),
    wind: r.in(.032, .051), read: r.in(.13, .43), wait: 3 + r.int(2),
  };
}

function observe(s) {
  const [you, me] = s.rings;
  const openings = [];
  for (let j = 2; j < s.rings.length; j++) {
    const w = s.rings[j];
    if (w.h > me.h && w.h - me.h < 5.5) {
      openings.push({ x: w.x - me.x, h: w.h - me.h, dx: w.dx, r: w.r, id: w.id });
    }
  }
  return {
    x: you.x - me.x, h: you.h - me.h, dx: you.dx, dh: you.dh,
    r: me.r, v: me.dh, side: me.dx, at: me.x, left: s.height - me.h, openings,
  };
}

function choose(red, v) {
  const { h, x, r, side, left } = v;
  const intercept = x + v.dx * red.read;
  const draw = intercept * 1.45 - side * .19;
  const shelter = Math.abs(intercept) < 1.12;
  const nearing = left < 5.9 * red.patience;
  // Keep the speed from the last squeeze if the surface is within reach.
  if (nearing && h < -.1 && r < 1.15) {
    const direction = Math.abs(x) > .05 ? -Math.sign(x) : red.favoured;
    return [direction * clamp((left - 1.2) * .7, 0, .96), 0, -1];
  }
  if (h > .14 && h < 2.65 && shelter) return [draw, 0, 0];

  let best = null, cost = Infinity;
  for (const w of v.openings) {
    const shift = w.x + w.dx * .64;
    if (w.h > red.reach || Math.abs(shift) > w.h * .82 + .46) continue;
    const expense = w.h + Math.abs(shift) * .94 - w.r * .24 - (w.id === red.aim ? .6 : 0);
    if (expense < cost) { cost = expense; best = w; }
  }
  if (best && left > 3) return [(best.x + best.dx * .5) * 1.4 - side * .26, 0, best.id];
  // Give the pass early enough to take it back. Opening also costs speed.
  if (h < -.42 && h > -1.85 && !nearing && shelter) {
    return [draw, r < 1.12 && v.v > v.dh && left > 7 ? red.patience : 0, 0];
  }
  if (h > 0 && h < 4.1 && Math.abs(intercept) < 1.56) return [draw, 0, 0];
  // Don't waste the run by following a decoy out into the undertow.
  return [Math.abs(v.at) > 1.7 ? -.38 * v.at : 0, 0, -1];
}

export function raceRed(s) {
  const red = s.red, body = s.rings[1];
  if (s.tick % 10 === 0) {
    red.pictures.push(observe(s));
    if (red.pictures.length > red.wait) {
      const picture = red.pictures.shift();
      if (s.tick >= 222 && s.tick >= red.turn) {
        const [bank, pull, aim] = choose(red, picture);
        red.bank = clamp(bank, -1, 1);
        red.pull = clamp(pull, 0, 1);
        red.turn = s.tick + (aim === red.aim ? 20 : 40);
        red.aim = aim;
      }
    }
  }
  body.bank += clamp(red.bank - body.bank, -red.wind, red.wind);
  body.pull += clamp(red.pull - body.pull, -red.wind, red.wind);
}
