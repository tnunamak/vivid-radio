// What a moon asks for, tried once, with the player's own thumb. High moon: the sea goes slowly while a falling and a
// rising hand come, each with an arrow and what it is worth, and the player takes one. The rising one counts, and the
// race goes on with it. With the falling one the race itself waits: what it brought stands there, and so does the way
// that the other one would have been, then night falls and the same moment is there again. Far moon: two are on their
// way in, and the sea goes slowly until they are, or until the thumb moves. A touch is answered in the same picture.
import { clamp } from "../../kit/run.mjs";
import { rolesOf } from "../../kit/roles.mjs";
import { K } from "./meeting.mjs";
import { far, leads, worth } from "./first.mjs";
import { glint, ring } from "./brush.mjs";
import { pairLens } from "./lens.mjs";

const SLOW = .3, AGAIN = .42, HOLDS = .36; // How fast the sea goes: while only one is left, when it counts, and on the way in.
const SEEN = 2.6, DUSK = .3, DAWN = .4, LONGEST = 5; // Seconds.
const RIM = 0x131738, SKY = 0x0b1236, ways = rolesOf("takeme"), FALL = parseInt(ways.fall.slice(1), 16), RISE = parseInt(ways.rise.slice(1), 16);
// And while there are both: so that the falling one can be taken for as long as somebody needs to read two numbers.
const READ = 1.6; export const both = leaves => Math.min(.16, leaves / (120 * READ));
export const metres = m => m > 0 ? m + " m closer" : m < 0 ? -m + " m back" : "0 m closer";
export const WORDS = {
  choose: ["Whose hand?", "One falls, one rises"], falls: ["It was falling", "Let it go by, the next one rises"], rises: ["Yes, that one!", "Let the falling ones go by"],
  weak: ["Weak pull!", "Pull down, let go on gold"], strong: ["Strong pull!", "A rising hand makes it easier"], again: ["Now it counts!", ""], hold: ["Keep holding!", "Gold line: it takes you in"],
};

export function trial() {
  let it = null;
  const to = phase => { it.phase = phase; it.age = 0; };
  return {
    // Is there a copy, and the race waits?
    get apart() { return !!it && !it.counts && ["choose", "flies", "shows", "dusk"].includes(it.phase); },
    // Did the player take the rising hand?
    tried: false,
    get phase() { return it?.phase ?? null; },
    letby(moment, s) { it = { ...moment, from: s.tick, here: far(s), meets: s.tick + moment.better.caught }; to("choose"); },
    hold() { it = {}; to("hold"); },
    stop() { it = null; },
    // How fast the sea goes now. thumb: is one on the glass?
    pace(s, thumb) { return !it ? 1 : it.phase === "hold" ? thumb ? HOLDS : 1 : thumb || it.phase === "shows" && s.bodies[0].vy > 0 ? 1 : { choose: s.tick <= it.from + it.leaves ? both(it.leaves) : SLOW, shows: SLOW, again: AGAIN }[it.phase] ?? 1; },
    // After every tick, of the copy and of the race. Yes: what was only tried until now counts, and the race goes on with it.
    see(s) {
      if (!it) return false; const end = s.events.find(e => e.kind === "release"), late = s.tick > it.meets + (s.finger ? 200 : 14);
      if (it.phase === "choose" && s.grip) { it.took = s.grip.id; it.counts = it.took !== it.falls; to("flies"); if (it.counts) { this.tried = it.took === it.rises; if (!this.tried) it = null; return true; } }
      else if (it.phase === "choose" && (late || s.over)) { this.tried = false; it = null; return true; } // Nobody chose.
      if (it?.phase === "flies" && (end || s.over || s.events.some(e => e.kind === "splash" && e.id === 0))) {
        const p = s.bodies[0], got = s.over ? it.here : it.here - far(s) + worth(s), top = Math.max(0, p.vy);
        it.got = got; it.ends = { x: p.x + p.vx * top / K.gravity, y: p.y + top * top / (2 * K.gravity) }; to("shows");
      }
      if (it?.phase === "again" && (s.grip || late || s.over)) it = null;
      if (it?.phase === "hold" && (!s.grip || s.grip.pull || !leads(s) || s.over)) it = null;
      if (it?.counts && s.over) it = null; // The end of a race has its own words.
      return false;
    },
    // After every picture. Yes: it is dark, and the race may have the glass again.
    pass(dt, touching) {
      if (!it) return false; it.age += dt;
      if (it.phase === "flies" && it.age > LONGEST) { if (it.counts) it = null; else { it.got = 0; to("shows"); } }
      if (it?.phase === "shows" && it.age > SEEN && (it.counts || !touching || it.age > 2 * SEEN)) { if (it.counts) it = null; else to("dusk"); }
      if (it?.phase !== "dusk" || it.age <= DUSK) return false; to("again"); return true;
    },
    // [what it is about, and in smaller letters what to do]
    get words() {
      if (!it || it.phase === "flies" || it.phase === "dusk") return null; if (it.phase !== "shows") return WORDS[it.phase];
      const well = it.got >= it.better.metres - 3; return WORDS[it.took === it.falls ? well ? "strong" : "falls" : it.got >= 4 ? "rises" : "weak"];
    },
    // Where a number belongs: [{ x, y, says, falls }] on the picture that was drawn last.
    marks: [],
    draw(g, v, s, time) {
      this.marks = []; if (!it) return; const { phase } = it;
      const dark = phase === "dusk" ? clamp(it.age / DUSK, 0, 1) : phase === "again" ? 1 - clamp(it.age / DAWN, 0, 1) : 0;
      if (phase === "choose" || phase === "shows") {
        const { project } = pairLens(v, s.bodies[0]), on = clamp(it.age / .25, 0, 1), now = s.tick - it.from;
        const way = (all, from, c, says) => {
          const dots = []; let far = 0; for (let i = Math.max(from, 0); i < all.length; i += all.length - i > 20 ? 5 : 2) { const q = project(all[i].x, all[i].y), p = dots.at(-1); if (p && Math.hypot(q.x - p.x, q.y - p.y) < 9) continue; far++; dots.push(q); }
          if (!far) return; const end = dots.at(-1), lit = Math.floor(time * 22) % 14;
          for (const [more, tone, a] of [[1.7, RIM, .7], [0, c, 1]]) dots.forEach((q, i) => g.disc(q.x, q.y, 2.7 + more + ((i - lit) % 14 === 0), tone, a * on, 10));
          ring(g, end.x, end.y, 11, 5.6, RIM, .7 * on); ring(g, end.x, end.y, 11, 2.8, c, on); glint(g, end.x, end.y, 15, 0xfffdf0, on);
          this.marks.push({ x: end.x, y: end.y, says, falls: false });
        };
        if (phase === "choose") for (const [id, { metres: m, caught }, tone, up] of [[it.falls, it.worse, FALL, -1], [it.rises, it.better, RISE, 1]]) {
          const b = s.bodies[id]; if (!b || now > caught + 12 && s.focus !== id && s.other !== id) continue; const q = project(b.x, b.y), x = q.x + (q.x < v.w / 2 ? -1 : 1) * 30, tip = q.y - up * (17 + 3 * Math.sin(time * 6)), end = q.y + up * 15; g.disc(q.x, q.y, 40, tone, .3 * on, 24, 0);
          for (const [wide, c, a] of [[9, RIM, .75], [4.4, tone, 1]]) { g.line(x, end, x, tip, wide, c, a * on); for (const side of [-1, 1]) g.line(x + side * 9, tip + up * 10, x, tip, wide, c, a * on); }
          this.marks.push({ x: q.x, y: q.y, says: metres(m), falls: up < 0 });
        }
        else {
          // What the thumb has won, and beside it the hand that was let go.
          const e = project(it.ends.x, it.ends.y), falling = it.took === it.falls; ring(g, e.x, e.y, 11, 5.6, RIM, .7 * on); ring(g, e.x, e.y, 11, 2.8, falling ? FALL : 0xffd45a, on);
          this.marks.push({ ...e, says: metres(it.got), falls: falling }); if (falling && it.got < it.better.metres - 3) way(it.better.way, it.worse.caught, RISE, metres(it.better.metres));
        }
      }
      if (dark) g.quad(0, 0, v.w, 0, v.w, v.h, 0, v.h, SKY, dark);
    },
  };
}
