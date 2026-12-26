// Every twelfth of a second red gets an old picture of the water. Once a
// turn starts it lasts long enough to be seen and wrong-footed. The hand
// and the forecast are private to the player.
import { Math } from "../../kit/maths.mjs";
import { clamp, random } from "../../kit/run.mjs";

export function opponent(seed) {
  const r = random(seed ^ 192501);
  return {
    pictures: [], turn: 0, bank: 0, pull: 0, aim: 0,
    patience: r.in(.77, 1.21), reach: r.in(3.6, 5.45), favoured: r.pick([-1, 1]),
    wind: r.in(.032, .051), read: r.in(.13, .43), wait: 3 + r.int(2),
    last: 0, side: 0, until: 0, tracked: 0, returning: false,
    bold: r.in(.76, 1.42), commitment: 93 + 13 * r.int(4),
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
    x: you.x - me.x, h: you.h - me.h, dx: you.dx, dh: you.dh, size: you.r,
    r: me.r, speed: me.dh, side: me.dx, dr: me.dr, at: me.x, left: s.height - me.h,
    clock: s.tick, passes: s.passes, openings,
  };
}

function opening(red, water) {
  let best = null, cost = Infinity;
  for (const w of water.openings) {
    const shift = w.x + w.dx * .89;
    if (w.h > red.reach || Math.abs(shift) > w.h * .94 + .61) continue;
    const expense = .65 * w.h + Math.abs(shift) * .66 - w.r * .42 - (w.id === red.aim ? 1.2 : 0);
    if (expense < cost) { cost = expense; best = w; }
  }
  return best;
}

function choose(red, v) {
  const { h, x, r, side, left, clock } = v;
  const intercept = x + v.dx * red.read;
  const draw = intercept * 1.45 - side * .19;
  const shelter = Math.abs(intercept) < 1.12;
  // Watch the breaks on the way up. The bolder swimmer who keeps
  // trying to shake us will risk one more exchange near the surface.
  // A cautious one guards an early lead and can be caught in the act.
  const risk = red.bold > 1.27;
  const nearing = left < (risk ? 5.9 : 5.2) * red.patience;
  // A lone leader has nobody to pull it through the next opening.
  // Come back across silver's path with an open lip. The wider turn
  // when far ahead is a visible offer. Race flat out at the surface.
  if (h < -2) red.returning = true;
  if (h > -1.54 || left <= 5.3) red.returning = false;
  if (red.returning) {
    const sweep = h < -2.32 ? Math.sin(clock * .0205) * 1.38 : 0;
    return [sweep ? draw * .68 + sweep : Math.abs(intercept) < .8 ? draw * .62 : draw, 1, -3];
  }
  // Catch the last squeeze. Further down, arrange another one by giving
  // way in front or refusing the first hole offered from above.
  if (nearing) {
    if (left < (risk ? 4.58 : 2.65) && h < .26 && r < .94 && v.speed > 1.87) return [draw, -1, 0];
    const enough = left > (risk ? 2.45 : 4.12) * red.patience;
    if (h < -.08 && h > -1.85 && enough && shelter) return [draw, 1, 0];
    if (h > .08 && h < 1.85 && enough && shelter && v.size > 1.18) {
      return [draw, left > 4.3 && v.dr < 0 && r < 1.05 ? .57 : 0, 0];
    }
    if (!enough && h < -.08 && r < 1.12) {
      const away = Math.abs(x) > .05 ? -Math.sign(x) : red.favoured;
      return [away * clamp((left - .76) * .84, 0, .96), 0, -1];
    }
  }

  const best = opening(red, v);
  // After a pass, break for another column. If silver has been sticking
  // close all the way up, fake a break even in the open sea.
  if (clock > 426) {
    const together = Math.abs(x) < .28 && Math.abs(h) < 1.7;
    red.tracked += .17 * (+together - red.tracked);
  }
  if (h < -.18 && r < 1.07 && v.speed > v.dh && v.passes > 1 && left > 6.9 && clock > red.last + 190) {
    red.last = clock;
    const gap = best ? best.x + best.dx * .68 : 0;
    const away = Math.abs(intercept) > .14 ? -Math.sign(intercept) : red.favoured;
    const want = Math.abs(gap) > .36 ? Math.sign(gap) : away;
    red.side = Math.abs(v.at) > .96 && v.at * want > 0 ? -want : want;
    red.favoured *= -1;
    if (Math.abs(gap) > .69 || red.tracked * red.bold > .42) red.until = clock + red.commitment;
  }
  if (clock < red.until && left > 5 && Math.abs(v.at) < 2) {
    return [red.side * .94, r < .86 && v.speed > 1.86 ? -.53 : 0, -2];
  }

  if (h > .05 && h < 2.2 && shelter && (red.aim === 0 || h < 1.15 || !best)) return [draw, 0, 0];
  if (best && left > 3) return [(best.x + best.dx * .91) * 1.65 - side * .16, 0, best.id];
  if (h < -.42 && h > -1.85 && !nearing && shelter) {
    return [draw, r < 1.12 && v.speed > v.dh && left > 7 ? red.patience : 0, 0];
  }
  if (h > 0 && h < 4.1 && Math.abs(intercept) < 1.96) return [draw, 0, 0];
  return [Math.abs(v.at) > 1.7 ? -.38 * v.at : 0, 0, -1];
}

export function raceRed(s) {
  const red = s.red, body = s.rings[1];
  if (s.tick % 10 === 0) {
    red.pictures.push(observe(s));
    if (red.pictures.length > red.wait) {
      const picture = red.pictures.shift();
      if (s.tick < 222) {
        // Meet a swimmer breaking sideways by opening along the path
        // of the moving ring. A full bank can still outrun the turn.
        const side = picture.x + picture.dx * .61;
        const reach = Math.abs(side) > .45 && picture.h < -.18 && picture.dx * side > .1;
        red.bank = reach ? clamp(side * 2.4 - picture.side * .14, -.86, .86) : 0;
        red.pull = reach ? .26 : 0;
      } else if (s.tick >= red.turn) {
        const [bank, pull, aim] = choose(red, picture);
        red.bank = clamp(bank, -1, 1);
        red.pull = clamp(pull, -1, 1);
        red.turn = s.tick + (aim === red.aim ? 20 : 40);
        red.aim = aim;
      }
    }
  }
  body.bank += clamp(red.bank - body.bank, -red.wind, red.wind);
  body.pull += clamp(red.pull - body.pull, -red.wind, red.wind);
}
