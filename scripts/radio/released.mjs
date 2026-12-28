// The station as it is released, in a folder of its own: the very files that the Dockerfile puts into the image, and the public folder that image.mjs makes.
// For tests that ask what a phone really gets, because the working copy holds files that no phone can have.
import {spawn} from "node:child_process"
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync} from "node:fs"
import {homedir} from "node:os"
import {dirname, join} from "node:path"
import {fileURLToPath} from "node:url"

const HERE = fileURLToPath(new URL("../../", import.meta.url))
export function assemble(dir) {
  const last = readFileSync(join(HERE, "Dockerfile"), "utf8").split(/^FROM /m).at(-1)
  for (const [, line] of last.matchAll(/^COPY (?!--from)(.+)$/gm)) { const names = line.trim().split(/\s+/), to = names.pop(); for (const name of names) { const into = join(dir, to, to.endsWith("/") ? name.split("/").at(-1) : ""); mkdirSync(dirname(into), {recursive: true}); cpSync(join(HERE, name), into, {recursive: true}) } }
  symlinkSync(join(HERE, "node_modules"), join(dir, "node_modules"))
  if (existsSync(join(HERE, "runtime/world/core"))) cpSync(join(HERE, "runtime/world/core"), join(dir, "runtime/world/core"), {recursive: true}) // npm run world:build
  return dir
}
/** Starts it with nothing from outside: no key, no songs but those in data, and a studio that reaches nobody. Gives its address, its folder and how it ends. */
export async function released({data = null} = {}) {
  mkdirSync(join(homedir(), ".tmp"), {recursive: true}); const dir = mkdtempSync(join(homedir(), ".tmp", "released-")), run = (file, args) => spawn(process.execPath, [file, ...args], {cwd: dir, stdio: ["ignore", "pipe", "pipe"], env: {PATH: process.env.PATH, HOME: dir, PORT: "0", DATA_DIR: data ?? join(dir, "kept"), JAM_SONGWRITER: "off", LIBRARY_LOOKUP: "off", AZIZAM_BASE: "http://127.0.0.1:9", NODE_ENV: "production"}})
  let child = null; const end = async () => { if (child && child.exitCode === null && child.signalCode === null) { const gone = new Promise(done => child.once("exit", done)); child.kill(); await gone } rmSync(dir, {recursive: true, force: true}) }
  try {
    assemble(dir); const made = run(join(HERE, "scripts/radio/image.mjs"), [join(dir, "public"), "1"]); let said = ""; made.stderr.on("data", b => { said += b }); if (await new Promise(done => made.once("exit", done))) throw Error(said)
    child = run("server.js", []); said = ""; const port = await new Promise((done, fail) => { child.stdout.on("data", b => { said += b; const at = /listening on :(\d+)/.exec(said); if (at) done(at[1]) }); child.stderr.on("data", b => { said += b }); child.once("exit", () => fail(Error("The station did not start: " + said))) })
    return {url: "http://127.0.0.1:" + port, dir, end}
  } catch (e) { await end(); throw e }
}
