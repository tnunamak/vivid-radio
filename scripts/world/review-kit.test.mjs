import assert from "node:assert/strict"
import test from "node:test"
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,existsSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {execFileSync} from "node:child_process"
import {buildReview} from "./review-kit.mjs"

const root=mkdtempSync(join(tmpdir(),"review-kit-"))
process.on("exit",()=>rmSync(root,{recursive:true,force:true}))
function cut(name,{missing}={}){
  const d=join(root,name);mkdirSync(d)
  for(const l of ["A","B","C"])if(l!==missing)writeFileSync(join(d,l+".mp4"),name+l)
  writeFileSync(join(d,"key.json"),'{"key":{"A":"directed"}}')
  return d
}

test("copies only A/B/C mp4 under opaque ids and leaks nothing",()=>{
  const a=cut("secret-song-one"),b=cut("secret-song-two")
  const out=buildReview(join(root,"out"),[a,b])
  const cases=readdirSync(join(out,"cases"))
  assert.equal(cases.length,2)
  const keys=JSON.parse(readFileSync(out+".private.json"))
  assert.deepEqual(Object.keys(keys).sort(),cases)
  for(const c of cases)assert.equal(keys[c].key.A,"directed")
  assert.throws(()=>buildReview(join(root,"collision"),[a,b],{id:()=>"a".repeat(12)}),/collided/)
  for(const c of cases)assert.deepEqual(readdirSync(join(out,"cases",c)).sort(),["A.mp4","B.mp4","C.mp4"])
  const html=readFileSync(join(out,"index.html"),"utf8")
  for(const c of cases)assert.ok(html.includes(c))
  assert.ok(!/secret-song|directed|shifted|unscored|key\.json|https?:|fetch\(|XMLHttp/.test(html))
  assert.ok(!existsSync(join(out,"key.json")))
  assert.ok(html.includes("<video")&&!/autoplay/.test(html))
})

test("refuses overwrite, missing clips and empty input",()=>{
  const a=cut("ok"),bad=cut("bad",{missing:"C"})
  assert.throws(()=>buildReview(join(root,"o1"),[a,bad]),/Missing/)
  assert.ok(!existsSync(join(root,"o1")))
  buildReview(join(root,"o2"),[a])
  assert.throws(()=>buildReview(join(root,"o2"),[a]),/overwrite/)
  assert.throws(()=>buildReview(join(root,"o3"),[]),/Usage/)
})

test("embedded script parses and CLI runs",()=>{
  const out=execFileSync(process.execPath,[new URL("./review-kit.mjs",import.meta.url).pathname,join(root,"cli"),cut("cli1")],{encoding:"utf8"}).trim()
  const html=readFileSync(join(out,"index.html"),"utf8")
  const js=html.match(/<script>([\s\S]*)<\/script>/)[1]
  new Function(js)
})
