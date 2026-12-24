// The order people meet them in. EARLIER is the first round; CLASSICS are famous games rebuilt to
// compare against.
export const ORIGINALS = ["swallow", "moon", "pleat", "after", "splash", "lead", "root", "spider", "drum", "cake", "glass", "honey"];
export const EARLIER = ["leap", "rally", "riposte", "flush", "flick", "echo"];
export const CLASSICS = ["hills", "merge", "blocks"];
export const load = async (ids = [...ORIGINALS, ...EARLIER, ...CLASSICS]) => (await Promise.all(ids.map(id => import("./" + id + ".mjs")))).map(m => m.default);
