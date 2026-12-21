import {createTidePool, TIDE_POOL} from "./tide-pool.mjs?v=84";
import {gardenFor} from "./tide-gardens.mjs?v=84";
import {poolFor,cleanShot} from "./tide-log.mjs?v=84";

// An attempt is just a list of launches. Save one before the first frame of
// the stroke, so a phone closing mid-flight and an uninterrupted run agree.
export function tideChallenge(index) {
  const {seed} = poolFor(index);
  const garden = gardenFor(index,seed);
  const pool = createTidePool(garden);
  const size = garden.plankton.length;
  const limit = index < 2 ? 342 : Math.round(38*size + 18 + Math.max(0,7-index)*16);
  return {pool,limit};
}

// A dart needs a little glow to move at all. A short stroke keeps the
// rest. The last pull automatically stops at the remaining light.
export function pull(power, remaining) {
  const minimum=24;
  if (!Number.isFinite(power) || power<0 || power>1 || remaining<minimum) return null;
  const force=Math.min(power,Math.floor((remaining-minimum)/76*1e6)/1e6);
  const cost=minimum+Math.round(76*force);
  return {power:force,cost:remaining-cost<minimum?remaining:cost};
}

export function createTideRound(book) {
  let index, pool, limit, remaining, view, record, shots, chain, longest, won, last;
  let clock, elapsed, samples, practice, extra;
  function finish(events) {
    for (const e of events) {
      if (e.type === "capture") {
        chain++;
        longest = Math.max(longest,chain);
      }
    }
    if (view.phase !== "complete" || won) return;
    const first = record.next === index;
    const score = {shots:view.strokes,chain:longest};
    record = practice ? book.improve(index,score) : book.complete(index,score,shots);
    won = {first:first && record.next === index+1, best:record.recent.find(b => b.index===index)};
  }
  function start(at) {
    const state = book.read();
    // A replay can improve a best without overwriting a later swim.
    practice = Number.isInteger(at) && at>=0 && at<state.next;
    record = practice ? state : book.begin(state.next);
    index = practice ? at : record.active?.index ?? record.next;
    extra = !practice && !!record.active?.extra;
    ({pool,limit} = tideChallenge(index));
    if (extra) limit=Math.round(limit*1.25);
    remaining = limit;
    shots = [];
    samples = [];
    chain = longest = 0;
    won = last = null;
    view = pool.snapshot();
    for (const s of practice ? [] : record.active?.shots ?? []) {
      if (view.phase !== "aim" || remaining<=0) break;
      if (!launch(s,true)) break;
      pool.settle();
      view = pool.snapshot();
      finish(pool.drainEvents());
    }
    return snapshot();
  }
  function phase() {
    if (won) return "won";
    if (view.phase === "aim" && remaining <= 0) return "spent";
    return view.phase;
  }
  function prepare(s) {
    const target=pull(s?.power,remaining);
    return target && cleanShot({...s,power:target.power});
  }
  function launch(s,replay=false) {
    if (phase() !== "aim") return false;
    const shot=prepare(s);
    if (!shot) return false;
    if (!replay && !practice) {
      record = book.record(index,[...shots,shot],shots,extra);
      const saved=record.active;
      if (saved?.index !== index || !!saved.extra !== extra || saved.shots.length!==shots.length+1 ||
          JSON.stringify(saved.shots)!==JSON.stringify([...shots,shot])) {
        start();
        return false;
      }
    }
    if (!pool.shoot(shot,shot.power).ok) return false;
    remaining -= pull(shot.power,remaining).cost;
    last = shot;
    samples = [view.position];
    shots.push(shot);
    chain = clock = elapsed = 0;
    view = pool.snapshot();
    pool.drainEvents();
    return true;
  }
  function advance(seconds,instant=false) {
    if (phase() !== "glide") return [];
    // Let a fast bank read in real time and compress the long tail of drag.
    // Always integrate the exact same fixed steps, including after a pause.
    clock += Math.max(0,seconds);
    const until = instant ? TIDE_POOL.maxGlideSeconds+1 : 1.08*clock+1.44*clock*clock;
    const events = pool.step(until-elapsed);
    elapsed = until;
    view = pool.snapshot();
    samples.push(view.position);
    if (samples.length>30) samples.shift();
    pool.drainEvents();
    finish(events);
    return events;
  }
  function snapshot() {
    return {...view,index,practice,extra,limit,remaining,chain,longest,won,last,phase:phase(),
      next:record.next,stored:record.stored,recent:record.recent,trail:samples};
  }
  return {start,launch:s=>launch(s),advance,snapshot,phase,
    preview(s) {
      if (phase()!=="aim"||!s) return null;
      const shot=prepare(s);
      if (!shot) return null;
      return {...pool.preview(shot,shot.power),...pull(shot.power,remaining)};
    },
    retry(boosted=false) {
      if (practice || won) return start(index);
      if (boosted && phase()!=="spent") return snapshot();
      book.retry(index,shots,boosted);
      return start();
    },
    next:() => start(book.read().next)};
}
