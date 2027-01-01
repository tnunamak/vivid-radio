const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

// A file the server needs and the image lacks stops the radio at its start.
function missing(dockerfile) {
  const image=dockerfile.split(/^FROM /m).at(-1);
  const copied=new Set([...image.matchAll(/(?:\.\/)?([\w./-]+\.c?js)\b/g)].map(m=>m[1]));
  const seen=new Set(), lacking=new Set(), next=["server.js","front.js"];
  while(next.length) {
    const file=next.pop();
    if(seen.has(file)) continue;
    seen.add(file);
    if(!copied.has(file) && !file.startsWith("public/")) lacking.add(file);
    for(const [,id] of fs.readFileSync(path.join(__dirname,file),"utf8").matchAll(/\brequire\(\s*["'](\.[^"']+)["']\s*\)/g)) {
      const wanted=path.join(path.dirname(file),id);
      const found=[wanted,wanted+".js",wanted+".cjs"].find(name=>/\.c?js$/.test(name) && fs.existsSync(path.join(__dirname,name)));
      if(found) next.push(found);
    }
  }
  return [...lacking];
}

test("the release image carries every file the server loads",()=>{
  const dockerfile=fs.readFileSync(path.join(__dirname,"Dockerfile"),"utf8");
  assert.deepEqual(missing(dockerfile),[]);
  assert.deepEqual(missing(dockerfile.replace(" library-match.js","")),["library-match.js"]);
});
