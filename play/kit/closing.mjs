// The order of an ending, and nothing else: which part begins when, and how long it takes to come. It knows no
// game. A game has a table of its parts, { name: [from, takes] } in seconds since its end, asks with the seconds
// that have passed and gets how far each part has come, 0 to 1, and paints that.
// Nothing here waits for anybody: a touch may start the next match at any moment.
import { clamp } from "./run.mjs";

// calm: every part is simply there when its time has come.
export const closing = (parts, calm = false) => age => Object.fromEntries(Object.entries(parts).map(([name, [from, takes]]) => [name, calm ? +(age >= from) : clamp((age - from) / takes, 0, 1)]));
