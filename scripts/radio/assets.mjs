// The station and rehearsal use the same game on the public player.
// Only a listener who starts a game needs these modules.
import {readFileSync} from "node:fs"
import {sessionModules} from "../session/modules.mjs"

const read = name => readFileSync(new URL(name,import.meta.url),"utf8")
const approved = new Set(["game.mjs","helm.mjs","current.mjs","course.mjs","circuit.mjs","memory.mjs"])

export function radioAssets() {
  const files = new Map()
  const imports = {}
  const modules = sessionModules(name => {
    if (!approved.has(name)) throw Error("Unapproved game module " + name)
    return read("../session/" + name)
  })
  for (const [name,body] of modules) {
    const url = "/session/" + name
    imports["session/" + name] = url
    files.set(url, {body,contentType:"text/javascript"})
  }
  for (const [name,contentType] of [["game.html","text/html"],["game.css","text/css"]]) {
    files.set("/session/" + name, {body:read("../session/" + name), contentType})
  }
  files.set("/radio-host.mjs", {body:read("../../public/radio-host.mjs"),contentType:"text/javascript"})
  files.set("/radio-host.css", {body:read("../../public/radio-host.css"),contentType:"text/css"})
  const shell = read("../../public/index.html")
  const slot = "<!-- radio modules -->"
  if (shell.split(slot).length !== 2) throw Error("Expected one radio module slot")
  const map = '<script type="importmap" id="radioModules">' + JSON.stringify({imports}) + '</script>'
  files.set("/", {body:shell.replace(slot,map),contentType:"text/html"})
  return files
}
