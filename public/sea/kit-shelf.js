// The shelf: what there is to be met, and where the files lie. /kit/shelf.json names every ingredient that has passed, with what somebody who
// chooses needs to know (kind, size, where it lives, whom it goes with, how rare); its own file is fetched only when it is wanted.
// This is the one place where files come in. A later job on the server has only to put a file and a new line on the shelf there, or to
// hand both to offer() while a song plays. Nothing else in the sea asks the net for anything.
export const FACETS = ["id", "name", "about", "kind", "size", "rare", "lives", "meets"]
export const facts = d => ({...Object.fromEntries(FACETS.map(k => [k, d[k]])), many: d.company.count, light: d.colours})

export function createShelf(from = "/kit/", ask = globalThis.fetch?.bind(globalThis)) {
  const items = new Map(), whole = new Map(), sea = []
  const get = async path => { const r = await ask(from + path); if (!r.ok) throw Object.assign(Error(path + " " + r.status), {gone: r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429}); return r.json() }
  const lost = error => error.gone || error instanceof SyntaxError // not there, or broken. Anything else is the net, which may be better later
  return {
    /** [{id, kind, size, rare, lives, meets, many, …}] in an order that does not change */
    get list() { return [...items.values()].sort((a, b) => a.id < b.id ? -1 : 1) },
    /** the marks of everything there is, against which a stranger is held (kit-check.js) */
    get marks() { return [...sea, ...items.values()].filter(x => x.mark).map(({id, kind, mark}) => ({id, kind, mark})) },
    has: id => items.has(id), of: id => items.get(id),
    /** An ingredient from anywhere, whole. passed: kit-check.js has already said yes to it; without that it is judged before it is seen. mark: what the judge measured; from it one knows how near the thing must come to be large enough. */
    offer(raw, passed = false, mark) { if (!raw?.id || items.has(raw.id)) return false; whole.set(raw.id, {raw, passed}); items.set(raw.id, {...raw, mark, many: raw.company?.count ?? 1, lives: {home: "pass", stay: 40, moments: ["any"], air: ["any"], ...raw.lives}, meets: {skins: [], companies: [], bodies: [], never: [], ...raw.meets}, rare: raw.rare ?? "sometimes"}); return true },
    /** Whatever is on the shelf in the net. A shelf that cannot be read is an empty one; if it was the net, it is asked for again after so many seconds. */
    async open(waits = [5, 20, 60, 180]) { for (const wait of [...waits, 0]) try { const {items: l, sea: s = []} = await get("shelf.json"); sea.push(...s); for (const x of l) if (/^[a-z][a-z0-9-]{1,31}$/.test(x.id) && !items.has(x.id)) items.set(x.id, x); break } catch (error) { if (lost(error)) break; if (wait) await new Promise(r => setTimeout(r, wait * 1000)) } return this },
    /** One whole ingredient, or undefined. It leaves the shelf only when it is not there or broken; after a failure of the net it can be asked for again. */
    async take(id) { if (!whole.has(id) && items.has(id)) try { whole.set(id, {raw: await get(id + ".json"), passed: true}) } catch (error) { if (lost(error)) items.delete(id) } return whole.get(id) },
    now: id => whole.get(id),
  }
}
