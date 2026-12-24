// The order people meet them in. `kin` marks a famous game rebuilt to compare against.
export const ORIGINALS = ["leap", "swing", "rally", "riposte", "flush", "flick", "echo", "shoal"];
export const CLASSICS = ["hills", "merge", "blocks"];
export const load = async (ids = [...ORIGINALS, ...CLASSICS]) => (await Promise.all(ids.map(id => import("./" + id + ".mjs")))).map(m => m.default);
