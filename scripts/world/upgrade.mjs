// Exercise the installed worker in a disposable Chrome profile. Serve only
// the two shell manifests, never mount the station or start its engine.
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {execFileSync} from "node:child_process"
import {readFileSync} from "node:fs"
import {createServer} from "node:http"
import {once} from "node:events"
import {chromium} from "playwright-core"

const three=readFileSync("node_modules/three/build/three.min.js")
function shell(base){
  const read=path=>base?execFileSync("git",["show",base+":public"+path]):readFileSync("public"+path)
  const worker=read("/sw.js")
  const cache=worker.toString().match(/const CACHE = "([^"]+)"/)[1]
  const files=new Map([["/sw.js",worker]])
  for(const url of JSON.parse(worker.toString().match(/const SHELL = (\[.*\]);/)[1])){
    const path=url.split("?")[0]
    files.set(url,path==="/vendor/three-160.min.js"?three:read(path==="/"?"/index.html":path))
  }
  return {cache,files}
}
const old=shell("10112ee"), next=shell()
assert.notEqual(old.cache,next.cache)
let serving=old
const server=createServer((req,res)=>{
  // A quiet harness avoids the app's intentional reload on controllerchange.
  if(req.url==="/probe")return res.writeHead(200,{"Content-Type":"text/html"}).end("<title>Upgrade</title>")
  const body=serving.files.get(req.url)
  if(!body)return res.writeHead(404).end()
  const type=req.url.startsWith("/index")||req.url==="/"?"text/html":req.url.includes(".js?")||req.url.endsWith(".js")?"text/javascript":req.url.includes(".css")?"text/css":"application/octet-stream"
  res.writeHead(200,{"Content-Type":type,"Cache-Control":"no-store"}).end(body)
})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome"})
try{
  server.listen(0,"127.0.0.1")
  await once(server,"listening")
  const page=await browser.newPage()
  await page.goto("http://127.0.0.1:"+server.address().port+"/probe")
  for(const version of [old,next,old]){
    serving=version
    await page.evaluate(async()=>{
      const sw=navigator.serviceWorker
      const change=new Promise(done=>sw.addEventListener("controllerchange",()=>done(),{once:true}))
      const r=await sw.getRegistration()
      if(r)await r.update()
      else await sw.register("/sw.js")
      await change
      const active=sw.controller
      if(active.state!=="activated")await new Promise(resolve=>active.addEventListener("statechange",()=>{if(active.state==="activated")resolve()}))
    })
    assert.deepEqual(await page.evaluate(()=>caches.keys()),[version.cache])
    await page.context().setOffline(true)
    try {
      for(const [url,bytes] of version.files){
        if(url==="/sw.js")continue
        const matches=await page.evaluate(async ([path,expected])=>{
          const response=await fetch(path)
          const digest=await crypto.subtle.digest("SHA-256",await response.arrayBuffer())
          return response.ok && Array.from(new Uint8Array(digest)).join()===expected
        },[url,Array.from(createHash("sha256").update(bytes).digest()).join()])
        assert.ok(matches,version.cache+" offline mismatch "+url)
      }
    }finally{await page.context().setOffline(false)}
    console.log(version.cache,version.files.size-1,"offline assets matched")
  }
}finally{await browser.close();server.close()}
