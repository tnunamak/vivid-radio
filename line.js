// The line of requests that wait for a song: whose turn it is, and when a request that
// fails has had its chance.
//
// A failure alone never says whose fault it was, the studio's or the request's. Only a
// finished song proves that the studio works. So a request that fails goes behind the
// others, and its failure counts only if another song was finished since it failed last.
// While nothing is finished nobody is blamed, however long that takes. When everybody who
// waits has failed twice, a song of the station's own takes a turn, so there can always be
// a proof. Line.tla checks that each request is made, or its listener is told.
const {serviceDown} = require("./maintenance");

const COUNTS = 4;             // failures that count before a request ends
const MOST = 100;             // about six hours of studio work
const EACH = 5;               // places for one listener
const LONGEST_PAUSE = 300_000;

// state.directive is the current request, open until its first song. state.owed holds the
// ones that were promised a song before a later one replaced them. state.finished counts
// the live station's finished songs. Personal songs may use another writer and prove nothing.
function createLine({state, now = Date.now, pause = 18_000}) {
  const free = {text: "", by: "", at: null, influence: 35};
  const troubled = new Set(); // whose songs a service failed since the last finished one
  let retryAt = 0, rounds = 0;
  const place = t => t.turn ?? t.at ?? 0;
  const inTurn = list => list.sort((a, b) => place(a) - place(b));
  const waiting = () => inTurn([...state.owed, state.directive].filter(t => t.open));
  const fails = t => t.failedAt === state.finished ? t.fails : 0; // since the last finished song

  function next() {
    const asked = waiting();
    // With nobody waiting the current request goes on, unless it cannot be made.
    const all = asked.length ? asked : state.directive.failed ? [] : [state.directive];
    return all.find(t => !fails(t)) ?? all.find(t => fails(t) < 2) ?? inTurn([...all, free])[0];
  }
  // Whoever has not failed since the last finished song need not wait for the pause.
  function ready() {
    const t = next();
    return fails(t) && now() < retryAt ? null : t;
  }
  function leave(t) {
    for (const key of ["open", "turn", "tries", "fails", "failedAt", "who"]) delete t[key];
    state.owed = state.owed.filter(other => other !== t);
  }
  function finished(t) {
    state.finished++;
    leave(t);
    troubled.clear();
    retryAt = rounds = 0;
  }
  // Returns true when this was the request's last chance. A rejected draft is written anew at once.
  function failed(t, error, rejected = false) {
    const counts = t.open && t.failedAt != null && t.failedAt !== state.finished;
    t.fails = fails(t) + 1;
    t.failedAt = state.finished;
    t.turn = Math.max(now(), ...[...waiting(), free].map(place)) + 1;
    if (counts) t.tries = (t.tries || 0) + 1;
    if (serviceDown(error)) troubled.add(t);
    const over = t.tries >= COUNTS;
    if (over) {
      leave(t);
      t.failed = true;
      state.missed = [{at: t.at, text: t.text}, ...state.missed].slice(0, MOST);
    }
    if (rejected) retryAt = now();
    else if (fails(next())) retryAt = now() + Math.min(LONGEST_PAUSE, pause * 2 ** rounds++);
    return over;
  }

  const same = text => Boolean(state.directive.open && state.directive.text === text);
  // Better an honest no than a promise nobody can keep.
  function refusal(text, who) {
    if (!text || same(text)) return null;
    if (state.owed.length >= MOST) return `The studio already has ${MOST} requests waiting. Try again later.`;
    if (waiting().filter(t => t.who === who).length >= EACH) return `You already have ${EACH} requests waiting. Try again when one of them is made.`;
    return null;
  }
  // Whoever was told that a request is saved gets one song for it, also when another request
  // replaces it. That is everyone who asks in a break or behind others. The same words again
  // are the same request. Returns false for those.
  function ask({text, by, influence, who}, resting) {
    const before = state.directive;
    if (same(text)) {
      if (resting) before.promised = true;
      return false;
    }
    if (before.open && (resting || before.promised || state.owed.length)) state.owed.push(Object.assign(before, {promised: true}));
    state.directive = {text, by, at: Math.max(now(), (before.at || 0) + 1), open: Boolean(text), ...(text && {who}),
      ...(text && (resting || state.owed.length) && {promised: true}), soundStatus: text ? "pending" : "ready", influence};
    return true;
  }
  // Is a song for this still wanted? The station's own gives way to a request that never had a try.
  const wants = t => t === free ? waiting().every(w => w.failedAt != null) : t === state.directive || state.owed.includes(t);
  // For the page, by the time each request was made. Nothing here says who asked.
  const report = () => ({waiting: waiting().map(t => t.at), missed: state.missed,
    again: waiting().filter(t => t.tries || fails(t) > 1).map(t => t.at)});
  // Two different songs failed at the writer or the recorder, and none was finished since.
  const away = () => troubled.size > 1;
  return {ready, finished, failed, refusal, ask, wants, waiting, report, away};
}
module.exports = {createLine};
