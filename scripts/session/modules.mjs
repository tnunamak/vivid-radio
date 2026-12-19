import {readFileSync} from "node:fs"
import {strict as assert} from "node:assert"

// Data URLs cannot resolve relative imports. Traverse the actual module
// graph. A newly added game dependency must be in the player or fail here.
export function sessionModules(read=name=>readFileSync(new URL(name,import.meta.url),"utf8")) {
  const files=new Map()
  function include(name) {
    if(files.has(name))return
    files.set(name,null)
    const source=read(name).replace(/(from\s*|import\s*\(?\s*)(["'])([^"']+)\2/g,(_,prefix,quote,path)=>{
      assert(/^\.\/[a-z0-9-]+\.mjs$/.test(path),"Unsupported game import "+path)
      include(path.slice(2))
      return prefix+quote+"session/"+path.slice(2)+quote
    })
    files.set(name,source)
  }
  include("game.mjs")
  return files
}
