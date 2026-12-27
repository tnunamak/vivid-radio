// Everybody in the lagoon, and the dye of each.
import { rolesOf } from "../../kit/roles.mjs";
const { who } = rolesOf("secondsplash");
export const colours = who.map(it => it.colour);
export const names = who.map(it => it.name);
