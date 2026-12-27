import { feats, looks, saved, season, whole } from "../../kit/progress.mjs";
import { clamp, STEP } from "../../kit/run.mjs";
import { owns, TIDES as RULED } from "./ring.mjs";
import { breaks, goal } from "./shoal.mjs";
import { names } from "./crew.mjs";

// The career of Second Splash, put together from the pieces in
// kit/progress.mjs: five rivals to a season, feats, what a fish can wear,
// and the skills that have been learnt. It reads a race and never changes it.
export const RIVALS = names.slice(1), SEASON = RIVALS.length;
export const TIDES = ["First Tide", "Spring Tide", "High Tide", "Storm Tide", "King Tide"];
// The career goes as far as there are rules. After the last race it rests, and goes on when the next tide comes.
export const tideOf = c => Math.min(c.season, RULED);
export const ended = c => c.season > RULED;
export const tide = c => TIDES[tideOf(c) - 1];

// Four goals in each tide, all in the words of the rule that gold counts at home. tide: when it opens. from: the smallest race it can happen in.
// at: how far a race came with it, and how far it is.
const QUICK = 2;
export const FEATS = [
  { id: "row", tide: 1, from: 1, name: "Bring three home unrobbed", at: r => [r.row, 3], done: r => r.row >= 3 },
  { id: "clear", tide: 1, from: 1, name: "Win by three", at: r => [r.won ? r.margin : 0, 3], done: r => r.won && r.margin >= 3 },
  { id: "quick", tide: 1, from: 1, name: `Bring two home in ${QUICK} seconds`, at: r => [QUICK / r.gap, 1], done: r => r.gap <= QUICK },
  { id: "ahead", tide: 1, from: 2, name: "Win without ever being behind", at: r => [r.won ? 1 / (1 + r.behind) : 0, 1], done: r => r.won && !r.behind },
  { id: "own", tide: 2, from: 1, name: "Ride your own wave to gold", at: r => [r.own, 1], done: r => r.own >= 1 },
  { id: "twice", tide: 2, from: 2, name: "Two second splashes in one race", at: r => [r.own, 2], done: r => r.own >= 2 },
  { id: "both", tide: 2, from: 1, name: "Catch and bring home in one leap", at: r => [r.both, 1], done: r => r.both >= 1 },
  { id: "crest", tide: 2, from: 1, name: "Win with a throw of your own wave", at: r => [r.won && r.last === 0 ? 1 : r.own ? .5 : 0, 1], done: r => r.won && r.last === 0 },
  { id: "knock", tide: 3, from: 2, name: "Rob a rival in the air", at: r => [r.knocks, 1], done: r => r.knocks >= 1 },
  { id: "steal", tide: 3, from: 2, name: "Rob a rival", at: r => [r.steals, 1], done: r => r.steals >= 1 },
  { id: "thief", tide: 3, from: 2, name: "Rob twice in one race", at: r => [r.steals, 2], done: r => r.steals >= 2 },
  { id: "behind", tide: 3, from: 2, name: "Win from two behind", at: r => [r.won ? r.behind : 0, 2], done: r => r.won && r.behind >= 2 },
  { id: "theirs", tide: 4, from: 1, name: "Ride a rival's wave to the gold", at: r => [r.theirs, 1], done: r => r.theirs >= 1 },
  { id: "two", tide: 4, from: 1, name: "Ride two rival waves in one race", at: r => [r.theirs, 2], done: r => r.theirs >= 2 },
  { id: "last", tide: 4, from: 1, name: "Win by one", at: r => [r.won ? 1 / r.margin : 0, 1], done: r => r.won && r.margin === 1 },
  { id: "fair", tide: 4, from: 2, name: "Win after every rival has scored", at: r => [r.fed - !r.won, r.field], done: r => r.won && r.fed === r.field },
  { id: "five", tide: 5, from: 1, name: "Bring four home unrobbed", at: r => [r.row, 4], done: r => r.row >= 4 },
  { id: "swift", tide: 5, from: 2, name: "Win inside twelve seconds", at: r => [r.won ? 12 / r.seconds : 0, 1], done: r => r.won && r.seconds <= 12 },
  { id: "deep", tide: 5, from: 2, name: "Win from three behind", at: r => [r.won ? r.behind : 0, 3], done: r => r.won && r.behind >= 3 },
  { id: "whole", tide: 5, from: 2, name: "Ride your own wave, rob and win", at: r => [Math.min(1, r.own) + Math.min(1, r.steals) + r.won, 3], done: r => r.own > 0 && r.steals > 0 && r.won },
];

// Reads one race as it goes by.
export function witness() {
  let r, flight, ate;
  const race = {
    get read() { return r; },
    reset() {
      flight = null; ate = -Infinity;
      r = { home: false, goal: 0, row: 0, far: 0, own: 0, theirs: 0, both: 0, knocks: 0, steals: 0, behind: 0, gap: Infinity, near: Infinity, robbed: [], last: null, fed: 0, flights: [], run: 0 };
    },
    tick(s, events) {
      for (const e of events) {
        if (e.kind === "leap" && !e.who) {
          if (flight && !flight.count && !s.home) r.run = 0;
          // In the tide of the own wave only the throw that counts twice is one.
          const thrown = e.kick > 13 && (e.from || !owns(s) || s.players[0].second);
          flight = { x: e.x, y: e.y, wave: thrown ? e.from : null, count: 0, down: false };
        }
        if (e.kind === "spill" && e.meal && !e.from && e.who) r.knocks++;
        if (e.kind === "rob" && !e.from) r.run = 0;
        if (e.kind === "rob" && !e.who) {
          r.steals++; r.last = null;
          if (!e.wet) r.knocks++;
          if (!r.robbed.includes(e.from)) r.robbed.push(e.from);
        }
        // From the bite to the place at home without a second leap.
        if (e.home && !e.who) {
          r.row = Math.max(r.row, ++r.run);
          if (flight?.count) r.both++;
          r.gap = Math.min(r.gap, (s.tick - ate) * STEP); ate = s.tick;
        }
        if (e.stolen && !e.who) { r.steals++; r.last = null; const from = events.find(q => q.kind === "spill" && !q.from)?.who; if (from && !r.robbed.includes(from)) r.robbed.push(from); }
        // How far White still was when a rival took the gold it flew to.
        if ((e.kind === "take" || e.kind === "scatter") && e.who && !e.stolen && !e.home && flight && !flight.down) r.near = Math.min(r.near, Math.hypot(e.x - s.players[0].x, e.y - s.players[0].y));
        // With breaking waves the bite comes first and counts later.
        const bite = !e.who && e.who !== null && !e.stolen && !e.home && (e.kind === "take" || e.kind === "scatter" && !(breaks(s) && e.n));
        if (bite && flight) {
          // A fish can also slide onto the gold after it has landed.
          const far = flight.down ? 0 : Math.hypot(e.x - flight.x, e.y - flight.y);
          flight.count++;
          if (flight.count === 2 && !s.home) r.both++;
          if (flight.count === 1) {
            if (flight.wave === 0) r.own++; else if (flight.wave > 0) r.theirs++;
            if (!s.home) r.row = Math.max(r.row, ++r.run);
          }
          r.last = flight.wave;
          r.far = Math.max(r.far, far);
          if (!s.home) { r.gap = Math.min(r.gap, (s.tick - ate) * STEP); ate = s.tick; }
          r.flights.push({ x0: flight.x, y0: flight.y, x1: e.x, y1: e.y, far, wave: flight.wave });
        }
        if (e.kind === "land" && !e.who && flight) flight.down = true;
      }
      r.behind = Math.max(r.behind, Math.max(...s.score.slice(1)) - s.score[0]);
      if (s.over) {
        const other = Math.max(...s.score.slice(1));
        Object.assign(r, { home: !!s.home, goal: goal(s), tide: s.tide ?? 1, fed: s.score.slice(1).filter(n => n > 0).length, over: true, won: s.winner === 0, margin: Math.abs(s.score[0] - other), seconds: s.tick * STEP, level: s.level, field: s.players.length - 1,
          eaten: s.score[0], rival: names[s.winner || Math.max(1, s.score.indexOf(other, 1))] });
      }
    },
  };
  race.reset();
  return race;
}

// The first win leaves Red's fins, and the end of every later tide one more
// coat. Three of the four goals of a tide bring a wake, so one that is too
// hard for somebody blocks nothing.
const goals = c => TIDES.filter((_, i) => FEATS.filter(f => f.tide === i + 1 && c.feats.includes(f.id)).length >= 3).length;
const EARNED = {
  coat: c => 1 + +(c.season > 1 || c.beaten > 0) + clamp(c.season - 2, 0, TIDES.length - 1),
  wake: c => 1 + goals(c),
};
// Before there were tides every rival left a coat, and any two, five and
// nine feats brought a wake. Whoever has something keeps it.
const BEFORE = {
  coat: c => 1 + (c.season > 1 ? SEASON : c.beaten),
  wake: c => 1 + [2, 5, 9].filter(n => c.feats.length >= n).length,
};
const kinds = Object.keys(EARNED), most = 1 + TIDES.length;
const own = (c, had) => Object.fromEntries(kinds.map(k => [k, Math.max(EARNED[k](c), whole(had?.[k], 1, most, 1))]));
const wear = looks(Object.fromEntries(kinds.map(k => [k, c => c.owned[k]])));
// The goals of this tide first, then what is left of the earlier ones.
const wish = feats(FEATS, 4), year = season(SEASON);
const wishes = (c, tide = tideOf(c)) => feats(FEATS.filter(f => f.tide <= tide).sort((a, b) => (b.tide === tide) - (a.tide === tide) || a.tide - b.tide), 4);

// How often the same race was lost since it was last won, over all visits.
const raceOf = (tide, level) => tide + ":" + level;
export const lost = (c, level, tide = tideOf(c)) => c.lost[raceOf(tide, level)] ?? 0;
const counts = it => Object.fromEntries(Object.entries(it ?? {}).filter(([, n]) => Number.isInteger(n) && n >= 0));

// first: what this page knows. Whatever else is there was won on a later page, and this one leaves it as it is.
const listed = (all, first = []) => [...new Set([...first, ...(Array.isArray(all) ? all : []).filter(k => typeof k === "string" && /^[a-z]{1,12}\d?$/.test(k))])].slice(0, 60);

// Somebody from before careers starts with the rivals their level says
// they have beaten. tides: how many there were when it was written. Seasons
// were once counted on by day without an end, and nobody has won a night
// that he never swam.
export function read(it, level = 1) {
  const c = { ...year.read(it, level - 1), feats: listed(it?.feats, wish.read(it?.feats)), tides: RULED }, most = whole(it?.tides, 1, RULED, 1) + 1;
  if (c.season > most) Object.assign(c, { season: most, beaten: 0 });
  c.owned = own(c, it?.owned ?? Object.fromEntries(kinds.map(k => [k, BEFORE[k](c)])));
  return { ...c, look: wear.read(it?.look, c), said: typeof it?.said === "string" ? it.said : "",
    told: counts(it?.told), lost: counts(it?.lost),
    robs: whole(it?.robs, 0, 9999, 0),
    skills: listed(it?.skills) };
}
// Two careers of one phone. The one that has come further counts, and every
// feat and skill of both is there.
export function both(mine, theirs) {
  const ahead = theirs.season > mine.season || theirs.season === mine.season && theirs.beaten > mine.beaten ? theirs : mine;
  return read({ ...mine, season: ahead.season, beaten: ahead.beaten, tides: RULED, owned: Object.fromEntries(kinds.map(k => [k, Math.max(mine.owned[k], theirs.owned[k])])), feats: [...mine.feats, ...theirs.feats], skills: [...mine.skills, ...theirs.skills], robs: Math.max(mine.robs, theirs.robs), lost: { ...theirs.lost, ...mine.lost } });
}
// Version 2 since there are nights. A page from before them reads such a career
// and leaves it alone: it would write it back without the nights that were won.
export const careers = name => saved(name, 2, read, both);
export const open = (c, level) => wishes(c).open(c.feats, level);
// The one worth showing after a race: just won, or else the closest.
export function closest(open, r, won = []) {
  if (!open.length) return null;
  const here = open.filter(f => f.from <= r.level), all = here.length ? here : open;
  const near = f => { const [have, need] = f.at(r); return Math.min(.99, have / need); };
  const it = all.find(f => won.includes(f.id)) ?? all.reduce((a, b) => near(b) > near(a) ? b : a), [have, need] = it.at(r);
  return { ...it, won: won.includes(it.id), have: won.includes(it.id) ? need : Math.min(need - 1, Math.floor(have)), need };
}
export const choices = c => wear.count(c);
export const change = c => ({ ...c, look: wear.next(c.look, c) });

// What one finished race adds, and what is new in it. A new look is put
// on at once. The race counts for the tide it was swum in: another page may
// have brought the career into the next one meanwhile.
export function after(c, r) {
  const { tide = tideOf(c) } = r, won = wishes(c, tide).won(c.feats, r.level, r);
  const next = { ...c, feats: [...c.feats, ...won], lost: { ...c.lost, [raceOf(tide, r.level)]: r.won ? 0 : lost(c, r.level, tide) + 1 }, ...(r.won && !ended(c) && tide === tideOf(c) && year.after(c, r.field)) };
  next.owned = own(next, c.owned);
  const gained = wear.gained(c, next);
  next.look = wear.newest(c.look, next, gained);
  return { career: next, news: { feats: won, beaten: next.beaten === c.beaten && next.season === c.season ? null : c.beaten, looks: gained } };
}

// Every line is about something that happened. More than one way to say
// it, so that the same words never come twice in a row.
const say = (kind, weight, lines) => ({ kind, weight, lines });
const robbed = ({ robbed: who = [], rival }) => who.length > 2 ? ["three", "four", "five"][who.length - 3] + " rivals" : who.map(i => names[i]).join(" and ") || rival;
const often = n => ["never", "once", "twice"][n] ?? n + " times";
export function moments(r) {
  const out = [], m = Math.round(r.far);
  const whom = robbed(r);
  if (r.steals) out.push(say("steal", 9 + r.steals, r.steals > 1 ? [`${r.steals} catches stolen from ${whom}`, `You robbed ${whom}` + (r.robbed?.length === r.steals ? "" : " " + often(r.steals))] : [`Stolen from ${whom}`, `${whom} had it. You took it`]));
  if (r.both) out.push(say("both", 11, r.home ? ["Caught and home in one leap", "One leap, from the gold to your home"] : ["Two schools, one leap", "Two bites in one flight"]));
  if (r.won && r.behind >= 2) out.push(say("behind", 8 + r.behind, [`From ${r.behind} behind`, `${r.behind} down, and you won`]));
  if (r.won && r.margin === 1) out.push(say("last", 8, [r.home ? "Won with the last gold" : "Won on the last catch", `Just ahead of ${r.rival}`]));
  if (!r.won && r.near < 12 && r.near > 1) out.push(say("near", 10, [`${Math.ceil(r.near)} metres from the gold`, `${r.rival} by ${Math.ceil(r.near)} metres`]));
  if (!r.won && r.margin === 1) out.push(say("close", 12, [`One short of beating ${r.rival}`, `${r.rival} by a single fin`]));
  if (r.own) out.push(say("own", 6 + r.own, r.own > 1 ? [`${r.own} second splashes`, "Your own wave threw you " + often(r.own)] : ["A second splash", "Thrown by your own wave"]));
  if (r.row >= 3) out.push(say("row", 5 + r.row, r.home ? [`${r.row} home, none robbed`, `Nobody robbed you of ${r.row}`] : [`${r.row} schools in ${r.row} leaps`, `${r.row} leaps, ${r.row} catches`]));
  if (r.won && r.margin >= 3) out.push(say("clear", 6, [`${r.margin} clear of ${r.rival}`, `${r.rival} never got close`]));
  if (r.knocks && !r.steals && !r.home) out.push(say("knock", 6, ["A catch knocked loose", "Your wave shook one free"]));
  if (r.theirs) out.push(say("theirs", 5, ["Thrown to the gold by a rival's wave", "Their wave, your catch"]));
  if (r.gap <= (r.home ? QUICK : 1.5)) out.push(say("quick", 5, r.home ? [r.gap < .5 ? "Two home at once" : `Two home in ${r.gap.toFixed(1)} seconds`] : [`Two catches in ${r.gap.toFixed(1)} seconds`, `${r.gap.toFixed(1)} seconds between bites`]));
  // A catch in the water has no length.
  if (r.flights.length && m > 4) out.push(say("far", 3, [`A ${m} metre leap`, `${m} metres to the gold`, `Longest leap: ${m} metres`]));
  out.push(say("plain", 1, r.won ? ["The lagoon is yours", "First to " + { 3: "three", 4: "four", 5: "five" }[r.goal]] : [`${r.rival} took this one`, "The gold was close"]));
  return out;
}
// Somebody who watches a recording is not White, so its line speaks of White.
export const watched = line => line.replace(/\byours?\b/gi, "White's").replace(/\byou\b/gi, "White");
// told: how often each kind has been said. What happens all the time makes
// room for what is rarer, and two schools in one leap is news only twice.
export function moment(r, said, told = {}) {
  const worth = m => m.kind === "both" && told.both >= 2 ? .5 : m.weight / (1 + .3 * Math.min(9, told[m.kind] ?? 0));
  const all = moments(r).sort((a, b) => worth(b) - worth(a)), [was, text] = (said ?? "").split("|");
  const pick = all.find(m => m.kind !== was) ?? all[0];
  const lines = pick.lines.filter(l => l !== text), line = lines[Math.floor(r.seconds * 120) % lines.length];
  return { kind: pick.kind, line, said: pick.kind + "|" + line, told: { ...told, [pick.kind]: (told[pick.kind] ?? 0) + 1 } };
}
