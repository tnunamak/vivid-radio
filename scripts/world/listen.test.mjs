import assert from "node:assert/strict"
import {once} from "node:events"
import {mkdir,mkdtemp,rename,rm,symlink,writeFile} from "node:fs/promises"
import {request} from "node:http"
import {join} from "node:path"
import {test} from "node:test"
import {listen} from "./listen.mjs"

async function setup(t,radio){
  await mkdir("runtime/world",{recursive:true})
  const root=await mkdtemp("runtime/world/edition-test-")
  t.after(()=>rm(root,{recursive:true,force:true}))
  const server=listen(root,0,radio)
  await once(server,"listening")
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  const {address,port}=server.address()
  assert.equal(address,"127.0.0.1")
  function read(path,method="GET",host=address+":"+port){
    return new Promise((resolve,reject)=>{
      request({hostname:address,port,path,method,headers:{Host:host}},async res=>{
        try{
          let text=""
          for await(const chunk of res)text+=chunk
          resolve({text,status:res.statusCode,headers:res.headers})
        }catch(error){reject(error)}
      }).on("error",reject).end()
    })
  }
  return {port,read,root}
}

test("the private player serves only exact reads of ready, self-contained editions",async t=>{
  const {port,root,read}=await setup(t)
  const drive=join(root,"drive.html"),rink=join(root,"stations/rink.html")
  await mkdir(join(root,"stations"))
  assert.equal((await read("/drive")).status,404)
  await writeFile(drive,"first")
  assert.equal((await read("/drive")).text,"first")
  assert.equal((await read("/rink")).status,404)
  await writeFile(rink,"second")
  await writeFile(drive+".ready","replacement")
  await rename(drive+".ready",drive)
  for(const [path,body] of [["/drive","replacement"],["/rink","second"]]){
    const {headers,status,text}=await read(path)
    assert.equal(status,200)
    assert.equal(text,body)
    assert.equal(headers["content-type"],"text/html; charset=utf-8")
    assert.equal(headers["cache-control"],"no-store")
    assert.equal(headers["cross-origin-resource-policy"],"same-origin")
    assert.equal(headers["content-security-policy"],"default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; media-src blob:; img-src data:; frame-ancestors 'none'")
    assert.equal(headers["access-control-allow-origin"],undefined)
    for(const method of ["HEAD","POST","OPTIONS"])assert.equal((await read(path,method)).status,404)
    for(const host of ["example.com","localhost:"+port,"127.0.0.1","127.0.0.1:"+(port+1)])
      assert.equal((await read(path,"GET",host)).status,404)
  }
  for(const path of ["/","/drive/","/drive?x","//drive","/foo/../drive","/%64rive","/rink/","/rink?","/stations/rink.html","/audio/a","/api/score/a","/world.js"])
    assert.equal((await read(path)).status,404,path)
  await rm(rink)
  await symlink("../drive.html",rink)
  assert.equal((await read("/rink")).status,404)
  await rm(rink)
  await mkdir(rink)
  assert.equal((await read("/rink")).status,404)
})

test("a local radio fixture has its own exact origin, never a fallback to the editions",async t=>{
  const seen=[]
  const {root,read,port}=await setup(t,async(req,res)=>{
    seen.push(req.url)
    if(req.url==="/radio"){
      res.writeHead(200,{"Content-Type":"text/plain"})
      return res.end("radio rehearsal")
    }
    if(req.url==="/interrupt")res.write("partial")
    throw Error("an absent asset must stay private")
  })
  const local="localhost:"+port
  await writeFile(join(root,"drive.html"),"edition")
  assert.equal((await read("/drive")).text,"edition")
  assert.equal((await read("/radio")).status,404)
  for(const host of ["localhost","localhost:"+(port+1),"example.com:"+port])
    assert.equal((await read("/radio","GET",host)).status,404)
  assert.deepEqual(seen,[])
  assert.equal((await read("/radio","GET",local)).text,"radio rehearsal")
  assert.equal((await read("/drive","GET",local)).status,404)
  assert.equal((await read("/rink","GET",local)).status,404)
  assert.deepEqual(seen,["/radio"])
  const failure=await read("/missing","GET",local)
  assert.equal(failure.status,404)
  assert.equal(failure.text,"Missing")
  assert.equal(failure.headers["access-control-allow-origin"],undefined)
  await assert.rejects(read("/interrupt","GET",local),/aborted|socket hang up|reset/i)
  assert.equal((await read("/drive")).text,"edition")
  assert.equal((await read("/radio","GET",local)).status,200)
})
