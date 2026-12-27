// The order of an ending, and nothing else: which part begins when, and how long it takes to come. It knows no
// game. A game asks with the seconds since its end and gets how far each part has come, 0 to 1, and paints that.
// Nothing here waits for anybody: a touch may start the next match at any moment. After two seconds all of it is there.
import { clamp } from "../../kit/run.mjs";

//              from  takes   in seconds
export const PARTS = {
  clear:       [ .40,  .35], // The last catch is seen first. Then the match leaves the water,
  result:      [ .45,  .25], // and what it came to is said at once.
  drawing:     [ .50,  .85], // Above it stands what was won.
  best:        [ .90,  .30],
  rival:       [ .80,  .60], // Whoever comes next swims in,
  change:      [1.30,  .65], // and shows what is new.
  turn:        [1.10,  .85], // The moment that decided most happens once more.
  board:       [1.20,  .30], // The numbers of the match have moved to the result.
  touch:       [1.30,  .30],
};
// calm: every part is simply there when its time has come.
export const closing = (parts = PARTS, calm = false) => age => Object.fromEntries(Object.entries(parts).map(([name, [from, takes]]) => [name, calm ? +(age >= from) : clamp((age - from) / takes, 0, 1)]));
