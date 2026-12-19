// Reopen already built, self-contained editions. No studio, player build,
// source recordings, score analysis or dependencies are needed at startup.
import {createServer} from "node:http"
import {constants} from "node:fs"
import {open} from "node:fs/promises"
import {join} from "node:path"
import {pipeline} from "node:stream/promises"
import {fileURLToPath,pathToFileURL} from "node:url"

const headers={
  "Cache-Control":"no-store",
  "Cross-Origin-Resource-Policy":"same-origin",
  "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; media-src blob:; img-src data:; frame-ancestors 'none'"
}

export function listen(root,port,radio=null){
  const drive=join(root,"drive.html"),rink=join(root,"stations","rink.html")
  const server=createServer(async(req,res)=>{
    function missing(){
      res.writeHead(404,{...headers,"Content-Type":"text/plain"})
      res.end("Missing")
    }
    // One loopback listener, two browser origins. Neither branch can
    // fall through to the other's files, including on a fixture failure.
    const bound=server.address()?.port
    if(!bound)return missing()
    const file=req.url==="/drive"?drive:req.url==="/rink"?rink:null
    if(req.headers.host==="localhost:"+bound){
      if(!radio||file)return missing()
      try{return await radio(req,res)}
      catch{if(res.headersSent)return res.destroy();return missing()}
    }
    if(!file||req.method!=="GET"||req.headers.host!=="127.0.0.1:"+bound)return missing()
    let handle
    try{
      // Open a fresh descriptor for each request. A replacement becomes
      // available on the next visit, even if the last one was a 404.
      handle=await open(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
      const stat=await handle.stat()
      if(!stat.isFile())return missing()
      res.writeHead(200,{...headers,"Content-Type":"text/html; charset=utf-8","Content-Length":stat.size})
      await pipeline(handle.createReadStream(),res)
    }catch{
      if(res.headersSent)res.destroy()
      else missing()
    }finally{
      await handle?.close()
    }
  })
  return server.listen(port,"127.0.0.1")
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const root=process.env.JJ_EDITIONS??fileURLToPath(new URL("../../runtime/chief/",import.meta.url))
  const radio=process.env.JJ_RADIO?(await import("../radio/fixture.mjs")).openFixture(process.env.JJ_RADIO):null
  const server=listen(root,Number(process.env.PORT??43871),radio)
  server.on("listening",()=>console.log("http://127.0.0.1:"+server.address().port+"/drive"))
}
