import { clamp, STEP } from "../../kit/run.mjs";
import { badge } from "./badge.mjs";
import { colours, names } from "./crew.mjs";
import { point, R } from "./water.mjs";
import { GOAL, HOLD, PRAISE, showing, WRONG } from "./lesson.mjs";
import { shoal } from "./shoal.mjs";
import { busy, clear, inside, spot } from "./spot.mjs";
import { CALL } from "./calls.mjs";

// Draws the lesson on the glass over the sea: the pale fish that shows the
// goal, one line of words, and the answer to each stroke. Praise is small and
// short, for the race goes on under it: the gold that flies to the score says the rest.
const find = q => document.querySelector(q);
// Half the width of a line in the large letters, which stop shrinking on a narrow glass. What to do now is written larger still.
const SIZE = { now: [12, .036], hint: [7.3, .0205], last: [8.6, .027], call: [12, .0365] };
const across = (text, w, kind) => { const [least, part] = SIZE[kind] ?? [10, .024]; return text.length * Math.max(least, part * w); };
// Seconds for which the words of a task stand there. The ring stays.
const READ = 1.4;
export function teller(view, calm) {
  const say = find("#say"), layer = find("#show"), praise = find("#praise"), shout = find("#call"), white = find("#white");
  const [ring, burst, went, miss] = ["#ring", "#burst", "#went", "#miss"].map(q => layer.querySelector(q));
  const ghost = layer.querySelector("#ghost");
  ghost.innerHTML = '<ellipse rx="34" ry="30" fill="url(#halo)"/>' + badge({ fin: "#c9f6ff" });
  let words = "", said = null, place = null, called = null, spoken = null, stands = null;
  // at: where on the glass it belongs. Without one it has its usual place.
  const write = (text, tone = "", at = null) => {
    // Below the name, as long as that stands in the sea.
    tone += at ? " here" : view.named ? " low" : "";
    if (at && text) {
      const w = layer.clientWidth, half = Math.min(w / 2, 24 + across(text, w, tone.split(" ")[0]));
      say.style.transform = `translate(${clamp(at.x, half, w - half)}px,${Math.max(at.y, 74)}px)`;
    } else if (text) say.style.transform = "";
    const now = text + "|" + tone;
    if (now === words) return;
    words = now;
    say.textContent = text; if (tone.startsWith("goal")) say.innerHTML = "<span>Catch</span><span>gold!</span>";
    say.className = tone; say.hidden = !text;
  };
  const line = (it, a, b, from = 0, to = 1) => {
    it.setAttribute("x1", a.x + (b.x - a.x) * from); it.setAttribute("y1", a.y + (b.y - a.y) * from);
    it.setAttribute("x2", a.x + (b.x - a.x) * to); it.setAttribute("y2", a.y + (b.y - a.y) * to);
  };
  const circle = (it, p, r, opacity) => {
    it.setAttribute("cx", p.x); it.setAttribute("cy", p.y); it.setAttribute("r", Math.max(0, r)); it.style.opacity = opacity;
  };
  const off = (...all) => { for (const it of all) it.style.opacity = 0; };

  // The goal, shown before anybody has touched the sea.
  function goal(s, waiting) {
    const { flight } = showing(waiting), a = view.screen(s.players[0]), b = view.screen(shoal(s));
    const t = calm ? .55 : clamp(flight, 0, 1), eaten = calm ? 0 : clamp((flight - 1) / .75, 0, 1);
    circle(ring, b, 43 + (calm ? 0 : 4 * Math.sin(waiting * 4.2)), clamp((waiting - .4) * 3, 0, 1));
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    // It leaves a line behind it, so that one look says where it came from.
    line(went, a, { x, y });
    went.style.opacity = flight > 0 && !calm ? .9 * (1 - eaten) : 0;
    ghost.setAttribute("transform", `translate(${x} ${y}) rotate(${Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI}) scale(1.05)`);
    ghost.style.opacity = flight > 0 || calm ? .92 * (1 - eaten) * clamp(t * 6, 0, 1) : 0;
    circle(burst, b, 20 + 66 * Math.sqrt(eaten), flight > 1 && !calm ? 1 - eaten : 0);
    off(miss);
    // The two words stand on either side of the gold they are about, where
    // neither the hand nor the fish goes.
    write(GOAL, "goal", b);
  }

  // Below the score, or beside the fish: the first place that is free. It
  // stays there, and goes at once when the race comes to it.
  function cheer(s, verdict, age, finger, land) {
    const w = layer.clientWidth, h = layer.clientHeight, all = busy(s, view.screen, finger, w, h, land);
    const text = verdict.kind === "theirs" ? names[verdict.who] + "!" : verdict.say || (verdict.big ? "Yes!" : ""), wide = 6 + text.length * Math.max(8.9, .0264 * w), tall = 21;
    if (said !== verdict) {
      said = verdict;
      const me = view.screen(s.players[0]), off = wide + .12 * w;
      const low = white.getBoundingClientRect();
      place = text ? spot([{ x: w / 2, y: low.top + low.height + 45 }, { x: me.x, y: me.y + 74 }, { x: me.x, y: me.y - 74 }, { x: me.x + off, y: me.y }, { x: me.x - off, y: me.y }], wide, tall, all, w, h) : null;
      praise.textContent = text; praise.style.color = verdict.kind === "theirs" ? colours[verdict.who] : "";
    }
    if (place && !clear(place, wide, tall, all)) place = null;
    praise.hidden = !place;
    if (!place) return;
    praise.style.transform = `translate(${place.x}px,${place.y}px)`;
    praise.style.opacity = clamp((PRAISE - age) * 6, 0, 1);
  }

  // What to do with the gold that somebody has now: a ring where to go, and the words beside it, clear of the fish.
  // They are read once and do not move. The ring stays with the fish.
  function errand(s, asked, finger, land, still) {
    const { did, who } = asked, w = layer.clientWidth, h = layer.clientHeight, home = did === "home", text = home ? "Carry it home!" : `Ram ${names[who]}!`;
    const at = view.screen(home ? point(s.home.at[0], R) : s.players[who]), wide = Math.min(w / 2 - 6, 18 + across(text, w, "hint")), up = at.y < h / 2 ? 1 : -1;
    circle(ring, at, (home ? 52 : 38) + (calm ? 0 : 5 * Math.sin(s.tick * .12)), 1);
    if (still || (s.tick - asked.tick) * STEP > READ) return write("");
    if (spoken !== asked) {
      spoken = asked;
      const all = [...busy(s, view.screen, finger, w, h, land), ...(home ? [] : [{ ...at, r: 34 }])];
      stands = spot([{ x: at.x, y: at.y + up * 82 }, { x: w / 2, y: .4 * h }, { x: w / 2, y: .6 * h }, { x: at.x, y: at.y + up * 140 }], wide, 18, all, w, h) ?? { x: w / 2, y: (at.y < h / 2 ? .62 : .38) * h };
    }
    write(text, "hint", stands);
  }

  // What the whole sea says about the score. It pops up at the home it is about, and stays there.
  function proclaim(s, call) {
    shout.hidden = !call;
    if (!call) { called = null; return; }
    const age = (s.tick - call.tick) * STEP, w = layer.clientWidth, h = layer.clientHeight;
    if (called?.now !== call) {
      const big = call.kind !== "last" || !call.who, wide = Math.min(w / 2 - 6, 8 + across(call.text, w, big ? "call" : "last")), own = view.screen(point(s.home.at[call.who], R));
      const near = { x: own.x, y: own.y + (own.y > h / 2 ? -1 : 1) * .15 * h };
      // Clear of White, also where he flies while it is read.
      const [f] = s.players, all = busy(s, view.screen, null, w, h);
      if (!f.wet) for (const t of [.25, .5]) all.push({ ...view.screen({ ...f, x: f.x + f.vx * t, y: f.y + f.vy * t }), r: .1 * w });
      const free = [near, { x: w / 2, y: .4 * h }, { x: w / 2, y: .6 * h }, { x: w / 2, y: .3 * h }];
      called = { now: call, at: spot(free, wide, 26, all, w, h) ?? inside(near, wide, 26, w, h) };
      shout.textContent = call.text; shout.className = big ? "big" : ""; shout.style.color = call.who ? colours[call.who] : "";
    }
    // Whole at once, for the race may stand still in this very moment.
    const pop = calm ? 1 : 1 + .2 * clamp(1 - age / .2, 0, 1);
    shout.style.transform = `translate(${called.at.x}px,${called.at.y}px) scale(${pop})`;
    shout.style.opacity = clamp((CALL * STEP - age) * 5, 0, 1);
  }

  function draw({ s, waiting, verdict, word, pass, mark: at, newcomer, finger, land, task, call = null }) {
    proclaim(s, call);
    if (!s.tick && newcomer) return goal(s, waiting);
    const age = verdict ? (s.tick - verdict.tick) * STEP : 9, wrong = verdict?.kind === "wrong";
    off(ring, burst, went, miss, ghost);
    if (wrong || call || age >= PRAISE || s.over) { praise.hidden = true; said = null; }
    else cheer(s, verdict, age, finger, land);
    // Over the finger, and never under the thumb.
    const command = word && (() => {
      // Without a finger the hand shows it at the fish, and the words keep off.
      const h = layer.clientHeight, low = view.screen(s.players[0]).y < h / 2;
      if (finger) {
        const w = layer.clientWidth, all = busy(s, view.screen, finger, w, h, land), over = { x: finger.x, y: finger.y - 78 };
        write(word, pass ? "now" : "", spot([over, { x: w / 2, y: .4 * h }, { x: w / 2, y: .62 * h }], 74, 24, all, w, h) ?? over);
      } else write(word, pass ? "now" : "", { x: layer.clientWidth / 2, y: h * (low ? .7 : .3) });
    });
    if (!wrong || age >= HOLD || s.over) {
      if (task && !(finger && pass)) return errand(s, task, finger, land, !!call);
      if (command && !call) command(); else write("");
      if (at) circle(ring, view.screen(at), 40 + (calm ? 0 : 4 * Math.sin(s.tick * .12)), 1);
      return;
    }
    // Where that stroke went, and next to it the one that was wanted.
    const from = view.screen(verdict.from), gold = view.screen(verdict.gold);
    line(went, from, view.screen(verdict.went)); line(miss, from, gold, 0, calm ? 1 : clamp(age / .5, 0, 1));
    // The lines leave before the words, for the next stroke is on its way.
    const drawn = clamp((.85 - age) * 4, 0, 1);
    went.style.opacity = .8 * drawn; miss.style.opacity = drawn;
    circle(ring, gold, 43, drawn);
    write(WRONG[verdict.why], "wrong");
  }
  return { draw, clear() { praise.hidden = shout.hidden = true; said = called = spoken = null; off(ring, burst, went, miss, ghost); write(""); } };
}
