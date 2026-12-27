// The order of an ending, and nothing else: which part begins when, and how long it takes to come. It knows no
// game. A game asks with the seconds since its end and gets how far each part has come, 0 to 1, and paints that.
// Nothing here waits for anybody: a touch may start the next match at any moment.
import { clamp } from "../../kit/run.mjs";

//              from  takes   in seconds
export const PARTS = {
  clear:       [ .45,  .45], // The last catch is seen first. Then the match leaves the water,
  result:      [ .55,  .30], // and what it came to is said at once.
  drawing:     [ .70, 1.70], // Above it the match is drawn once more.
  best:        [1.30,  .40],
  rival:       [1.50,  .90], // Whoever comes next swims in,
  change:      [2.50,  .60], // and shows what is new.
  regret:      [2.60, 1.80], // What was lost lights up once.
  touch:       [2.40,  .50],
};
// calm: every part is simply there when its time has come.
export const closing = (parts = PARTS, calm = false) => age => Object.fromEntries(Object.entries(parts).map(([name, [from, takes]]) => [name, calm ? +(age >= from) : clamp((age - from) / takes, 0, 1)]));
