// Where ingredients are worked out: beside the page, in a worker of their own that is there only while there is something to do. A film or a
// test does it on the spot, to the same numbers. A page without workers does not do it at all: half a second is too long to stand still.
// What kit-check.js has already passed is only read again (tidy); a stranger is judged here in full before anybody sees it.
import {check, tidy} from "./kit-check.js"
import {bake} from "./kit-make.js"

/** cook(description, fine, passed, marks of what the sea has) -> {d, got} or {wrong: [what to put right]} */
export function cook(raw, fine, passed, marks) {
  try { if (!passed) { const r = check(raw, marks); if (!r.ok) return {wrong: r.says.filter(s => s.ok === false).map(s => s.text)}; const {baked, d} = r; return {d, got: fine === 1 ? baked : bake(d, fine)} }
    const {d, wrong} = tidy(raw); return wrong.length ? {wrong} : {d, got: bake(d, fine)} } catch (error) { return {wrong: [String(error?.message ?? error)]} }
}
export function createKitchen(patient) {
  let worker = null, n = 0, over = false; const open = new Map()
  const answer = (id, dish) => { const then = open.get(id); open.delete(id); if (!open.size) { worker?.terminate(); worker = null } then?.(dish) }
  return {
    get busy() { return open.size > 0 },
    /** then(dish) on the spot in a film, or when the worker has it. It is always told, if only that it cannot be. */
    cook(raw, fine, passed, marks, then) {
      if (over) return; if (!patient) return then(cook(raw, fine, passed, marks))
      let id; try { if (!worker) { worker = new Worker(new URL("./kit-cook.js", import.meta.url), {type: "module"}); worker.onmessage = ({data}) => answer(data.id, data.dish); worker.onerror = () => { for (const id of [...open.keys()]) answer(id, {wrong: ["the worker stopped"]}) } }
        id = ++n; open.set(id, then); worker.postMessage({id, raw, fine, passed, marks: passed ? null : marks}) } catch { const wrong = {wrong: ["there is no worker here"]}; if (open.has(id)) answer(id, wrong); else then(wrong) } },
    dispose() { over = true; open.clear(); worker?.terminate(); worker = null },
  }
}
if (typeof WorkerGlobalScope === "function" && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = ({data: {id, raw, fine, passed, marks}}) => {
  const dish = cook(raw, fine, passed, marks), g = dish.got; globalThis.postMessage({id, dish}, g ? [g.body, g.at, g.company.ways, ...g.index, ...g.levels].map(a => a.buffer) : [])
}
