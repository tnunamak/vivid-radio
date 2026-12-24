// The same games without a screen, for an agent. One JSON command a line, one JSON answer back.
//   echo '{"do":"start","game":"echo","seed":7}' | node agent.mjs
// Commands: games, start, tap, drag, hold, wait, state, save, load, bot, replay.
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { STEP, begin, advance, clone, createInput, finger, random, replay, simulate } from "./kit/run.mjs";
import { load } from "./games/index.mjs";
const SKIP = new Set(["trail", "cuts", "ghosts", "shoves", "loops", "path", "cam", "rand", "ys", "deck"]);
export const view = s => JSON.parse(JSON.stringify(s, (k, v) => SKIP.has(k) ? undefined : typeof v === "number" ? Math.round(v * 100) / 100 : v));
export async function createSession() {
  const games = Object.fromEntries((await load()).map(g => [g.id, g])); let game, s, input, saves = new Map(), events = [];
  const need = () => { if (!s) throw new Error("Start a game first."); }, one = () => { advance(game, s, input); for (const e of s.fx) events.push(e.kind); s.fx.length = 0; }, pass = ms => { for (let n = Math.round(ms / 1000 / STEP); n > 0 && !s.over; n--) one(); }, tell = () => { const seen = events; events = []; return { game: game.id, events: seen, state: view(s) }; }, put = (type, x, y) => input.queue.push({ type, x, y });
  const start = (id, seed = 1, H = 760) => { if (!Object.hasOwn(games, id)) throw new Error("No game called " + id + "."); game = games[id]; s = begin(game, seed, H); s.fx.length = 0; input = createInput(); events = []; };
  const does = {
    games: () => Object.values(games).map(({ id, name, how, tip }) => ({ id, name, how, tip })), start: c => { start(c.game, c.seed, c.H); return tell(); }, state: () => { need(); return tell(); }, wait: c => { need(); pass(c.ms ?? 100); return tell(); },
    tap: c => { need(); put("down", c.x, c.y); pass(c.ms ?? 50); put("up", c.x, c.y); pass(20); return tell(); }, hold: c => { need(); put(input.down ? "move" : "down", c.x, c.y); pass(c.ms ?? 100); if (c.release) { put("up", c.x, c.y); pass(20); } return tell(); },
    drag: c => { need(); const p = c.path, each = (c.ms ?? 150) / Math.max(1, p.length - 1); put(input.down ? "move" : "down", ...p[0]); one(); for (let i = 1; i < p.length; i++) { const steps = Math.max(1, Math.round(each / 1000 / STEP)); for (let n = 1; n <= steps && !s.over; n++) { put("move", p[i - 1][0] + (p[i][0] - p[i - 1][0]) * n / steps, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * n / steps); one(); } } if (c.release !== false) { put("up", ...p.at(-1)); pass(20); } return tell(); },
    // Save and load let an agent try several futures from one moment.
    save: () => { need(); const id = saves.size + 1; saves.set(id, { game, s: clone(s), input: structuredClone(input) }); return { saved: id }; }, load: c => { const k = saves.get(c.id); if (!k) throw new Error("No such save."); game = k.game; s = clone(k.s); input = structuredClone(k.input); events = []; return tell(); },
    bot: c => { start(c.game, c.seed); s = simulate(game, c.seed ?? 1, c.skill ?? .7, { seconds: c.seconds }); return tell(); }, replay: c => { start(c.play.game, c.play.seed, c.play.H); s = replay(game, c.play); return tell(); },
  };
  return c => { if (!c || !Object.hasOwn(does, c.do)) throw new Error("Use one of: " + Object.keys(does).join(", ") + "."); return does[c.do](c); };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const act = await createSession(); for await (const l of createInterface({ input: process.stdin })) { if (!l.trim()) continue; let out; try { out = act(JSON.parse(l)); } catch (e) { out = { error: e.message }; } console.log(JSON.stringify(out)); } }
