// Build a fresh public directory. The station still serves its ordinary
// index, shared links and audio. The optional game loads only when a listener opens it.
import {cpSync, mkdirSync, writeFileSync} from "node:fs"
import {basename,dirname,join} from "node:path"
import {files,ROOT} from "../../play/files.mjs"
import {stamp} from "../../play/rules.mjs"
import {radioAssets} from "./assets.mjs"

const [output, enabled] = process.argv.slice(2)
if (!output || !["0", "1"].includes(enabled))
  throw Error("Expected a new output directory and JAM_PLAY_ALONG=1 or 0")

mkdirSync(output)
cpSync(new URL("../../public/", import.meta.url), output, {
  recursive:true,
  filter:path => enabled === "1" || basename(path) !== "last-light",
})
// The phone games live at /play/, whether or not the station offers its own game.
for (const name of files()) {
  const to = join(output, "play", name)
  mkdirSync(dirname(to), {recursive:true})
  cpSync(join(ROOT, name), to)
}
// A recorded match names the exact rules it was played by.
writeFileSync(join(output, "play/stamp.json"), JSON.stringify({rules:stamp()}))
if (enabled === "1") {
  const assets = radioAssets()
  mkdirSync(join(output, "session"))
  for (const [url, file] of assets) {
    if (url.startsWith("/session/"))
      writeFileSync(join(output, url), file.body, {flag:"wx"})
  }
  writeFileSync(join(output, "index.html"), assets.get("/").body)
}
