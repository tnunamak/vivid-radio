// Build a fresh public directory. The station still serves its ordinary
// index, shared links and audio. The optional game loads only when a listener opens it.
import {cpSync, mkdirSync, writeFileSync} from "node:fs"
import {basename,join} from "node:path"
import {radioAssets} from "./assets.mjs"

const [output, enabled] = process.argv.slice(2)
if (!output || !["0", "1"].includes(enabled))
  throw Error("Expected a new output directory and JAM_PLAY_ALONG=1 or 0")

mkdirSync(output)
cpSync(new URL("../../public/", import.meta.url), output, {
  recursive:true,
  filter:path => enabled === "1" || basename(path) !== "last-light",
})
if (enabled === "1") {
  const assets = radioAssets()
  mkdirSync(join(output, "session"))
  for (const [url, file] of assets) {
    if (url.startsWith("/session/"))
      writeFileSync(join(output, url), file.body, {flag:"wx"})
  }
  writeFileSync(join(output, "index.html"), assets.get("/").body)
}
