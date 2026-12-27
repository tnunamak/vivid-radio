// Everybody in the lagoon, and the dye of each. Red and Rose were taken for one
// side, so where gold is carried home the third fish is Violet, and Rose comes a
// race later. In a recording from before the homes the third one is still Rose.
import { rolesOf } from "../../kit/roles.mjs";
const { who } = rolesOf("secondsplash"), OLD = [0, 1, 3, 2, 4, 5];
export const colours = who.map(it => it.colour);
export const names = who.map(it => it.name);
export function crew(home) {
  who.forEach((it, i) => { const { name, colour } = home ? it : who[OLD[i]]; names[i] = name; colours[i] = colour; });
}
