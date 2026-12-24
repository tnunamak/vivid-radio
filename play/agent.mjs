// The lab without a screen. One JSON command a line, one JSON answer back.
//   printf '{"do":"open","game":"echo"}\n{"do":"start","seed":7}\n' | node agent.mjs
// Everything the page can do is here, because both ask the same desk. What only this has is
// time in your own hands: a phone's clock runs by itself, and here you say how much passes.
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { COMMANDS, createDesk } from "./kit/desk.mjs";
import { play } from "./kit/mind.mjs";
import { replay } from "./kit/session.mjs";
import { load } from "./games/index.mjs";
import { loadPairs } from "./versions/pairs.mjs";

const EXTRA = {
  help: "This list.", wait: "Let time pass. { ms }", tap: "Touch and lift. { x, y, ms? }", drag: "Slide along a path. { path: [[x, y], ...], ms?, lift? }",
  save: "Remember this moment.", load: "Go back to one. { id }", bot: "Watch a simulated player. { game, seed?, skill? }", replay: "Play a recorded match again. { play }",
};
export async function createAgent(options) {
  const games = await load(), pairs = await loadPairs(), desk = createDesk(games, { pairs, ...options }), saves = [];
  let heard = [];
  const session = () => { if (!desk.match) throw new Error("Start a game first."); return desk.match; };
  const pass = seconds => { heard.push(...session().pass(seconds)); desk.settle(); };
  const tell = () => { const events = heard; heard = []; return { ...desk.do("look"), heard: events }; };
  const touch = (type, x, y) => desk.do("touch", { type, x, y });
  const does = {
    help: () => ({ ...COMMANDS, ...EXTRA }),
    wait({ ms = 100 }) { pass(ms / 1000); return tell(); },
    tap({ x, y, ms = 50 }) { touch("down", x, y); pass(ms / 1000); if (desk.screen === "play") touch("up", x, y); pass(.02); return tell(); },
    drag({ path, ms = 150, lift = true }) {
      const { input } = session(), steps = Math.max(1, Math.round(ms / 1000 * 120));
      touch(input.down ? "move" : "down", ...path[0]); pass(1 / 120);
      for (let n = 1; n <= steps && desk.screen === "play"; n++) {
        const at = n / steps * (path.length - 1), i = Math.min(path.length - 2, Math.floor(at)), f = at - i, a = path[i], b = path[i + 1] ?? a;
        touch("move", a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); pass(1 / 120);
      }
      if (lift && desk.screen === "play") { touch("up", ...path.at(-1)); pass(.02); }
      return tell();
    },
    save() { saves.push({ game: desk.game, turn: desk.turn, screen: desk.screen, last: desk.last, match: session(), kept: session().save() }); return { saved: saves.length }; },
    load({ id }) { const kept = saves[id - 1]; if (!kept) throw new Error("No such save."); Object.assign(desk, { game: kept.game, turn: kept.turn, screen: kept.screen, last: kept.last, match: kept.match }); kept.match.load(kept.kept); heard = []; return tell(); },
    bot({ game, seed = 1, skill = .7 }) { const found = games.find(g => g.id === game); if (!found) throw new Error("No game called " + game + "."); return play(found, { seed, skill }).record(); },
    replay({ play: played }) { return replay(played.version ? pairs.find(p => p.rules[played.version]).rules[played.version] : games.find(g => g.id === played.game), played).record(); },
  };
  return command => {
    const { do: name, ...more } = command ?? {};
    if (Object.hasOwn(does, name)) return does[name](more);
    if (!Object.hasOwn(COMMANDS, name)) throw new Error("Use one of: " + Object.keys(does.help()).join(", ") + ".");
    return desk.do(name, more) ?? tell();
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const act = await createAgent();
  for await (const line of createInterface({ input: process.stdin })) {
    if (!line.trim()) continue;
    let answer; try { answer = act(JSON.parse(line)); } catch (e) { answer = { error: e.message }; }
    console.log(JSON.stringify(answer));
  }
}
