// What somebody said is too dear to lose to a bad signal, so it waits on the phone until it is
// taken. Each word has the stamp of when it was said (consent.mjs) and is asked about again right
// before it goes. Every page of the phone shares the list. It has a name of its own ("said"),
// because a page of the version before writes over "unsent" with a list that knows no stamps.
import { consentOf } from "./consent.mjs";

// post   (body) => a promise of whether the site took it.
export function createOutbox({ keep, post }) {
  // spare is what the phone would not take, and gone what it would not let go of.
  const consent = consentOf(keep), gone = new Set(); let spare = [], sending = Promise.resolve();
  const stored = () => { const list = keep.get("said"); return Array.isArray(list) ? list.filter(q => q?.id) : []; }, has = (list, { id }) => list.some(q => q.id === id);
  const waiting = () => { const list = stored(); return [...list, ...spare.filter(q => !has(list, q))].filter(q => consent.good(q.stamp) && !gone.has(q.id)); };
  const save = list => { keep.set("said", list); const kept = stored(); spare = list.filter(q => !has(kept, q)); };
  const box = {
    add(body) { const stamp = consent.stamp(); if (!stamp) return; save([...waiting(), { ...body, stamp, id: crypto.randomUUID?.() ?? String(Math.random()) }]); box.flush(); },
    tidy() { save(waiting()); },
    flush() {
      return sending = sending.then(async () => {
        for (let q; [q] = waiting(), q;) { const { stamp, id, ...body } = q; if (!await post(body)) break; gone.add(id); box.tidy(); }
        box.tidy();
      }).catch(() => {});
    },
  };
  return box;
}
