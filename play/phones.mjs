// For the tests: one phone with several pages on it, and the pages people had open before stamps.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./files.mjs";
import { keepIn } from "./kit/keep.mjs";

// What is stored, as a browser has it. blind: reading is forbidden. stuck: nothing more is taken.
export class Disk {
  m = new Map(); blind = false; stuck = false; room = Infinity;
  get size() { let all = 0; for (const [k, v] of this.m) all += k.length + v.length; return all; }
  // Nearly full: a run that is there can be written again, a little longer, but there is no room for a second.
  get full() { return this.room < Infinity; } set full(on) { this.room = on ? this.size + 90 : Infinity; }
  see() { if (this.blind) throw new Error("SecurityError"); }
  get length() { this.see(); return this.m.size; } key(i) { this.see(); return [...this.m.keys()][i] ?? null; } getItem(k) { this.see(); return this.m.get(k) ?? null; }
  setItem(k, v) { this.see(); v = String(v); const had = this.m.get(k); if (this.stuck || this.full && v.length > (had?.length ?? -k.length) && this.size + v.length - (had?.length ?? -k.length) > this.room) throw new Error("QuotaExceededError"); this.m.set(k, v); } removeItem(k) { this.see(); this.m.delete(k); }
}
// Each page has a keep of its own over the same disk.
export const keepOn = disk => keepIn(() => disk);
// The pages people had open before stamps kept things like this. They give nothing way.
function keepBefore(disk) {
  const look = name => { const text = disk.getItem("lab:" + name); return text === null ? undefined : JSON.parse(text) ?? undefined; };
  return { look, get(name) { try { return look(name); } catch { return undefined; } }, set(name, value) { try { disk.setItem("lab:" + name, JSON.stringify(value)); return true; } catch { return false; } },
    hide(name, text) { try { disk.setItem("lab:" + name, "~" + text); return true; } catch { return false; } }, hidden(name) { try { const text = disk.getItem("lab:" + name); return text?.[0] === "~" ? text.slice(1) : undefined; } catch { return undefined; } } };
}

// The last version that was released without stamps, taken from git and not from memory.
export const BEFORE = "0d9b010";
export const beforeFile = name => { try { return execFileSync("git", ["-C", ROOT, "show", BEFORE + ":play/" + name], { maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] }); } catch { return null; } };
export async function before() {
  if (!beforeFile("kit/recorder.mjs")) return null; const dir = mkdtempSync(join(tmpdir(), "before-")); process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
  execFileSync("tar", ["-x", "-C", dir], { input: execFileSync("git", ["-C", join(ROOT, ".."), "archive", BEFORE, "play/kit", "play/games", "play/versions"], { maxBuffer: 1e8 }) });
  const from = name => import(pathToFileURL(join(dir, "play", name))), [{ createRecorder }, { createDesk }, { load }, { loadPairs }] = await Promise.all(["kit/recorder.mjs", "kit/desk.mjs", "games/index.mjs", "versions/pairs.mjs"].map(from));
  return { createRecorder, createDesk, load, loadPairs };
}
// An old page: its recorder and desk, and how its app.mjs put them together.
export function oldPage(old, games, disk, { post, row = () => {}, pairs = [] }) {
  const keep = keepBefore(disk), recorder = old.createRecorder({ keep, shelf: disk, post, every: () => {}, wait: () => {}, clock: () => 1e12 }), desk = old.createDesk(games, { keep, pairs, tell: (kind, body) => { if (recorder.on) row(kind, body); } });
  return { recorder, desk, keep, go(name, body) { try { desk.do(name, body); } catch { recorder.see(desk, name, body, true); return false; } recorder.see(desk, name, body); return true; },
    tap() { recorder.turn(!recorder.on); }, hears() { const on = disk.m.get("lab:quiet") !== "true"; recorder.turn(on); } };
}
