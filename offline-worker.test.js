const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const origin = "https://radio.test", id = "0123456789abcdef";
const worker = fs.readFileSync("public/sw.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const name = worker.match(/const CACHE = "([^"]+)"/)[1];
const replay = "/audio/" + id + "?replay=1";

function sandbox(options = {}) {
  const handlers = {}, stores = new Map(), calls = [], claims = [];
  const path = request => {
    const url = new URL(request.url || request, origin);
    return url.pathname + url.search;
  };
  const caches = {
    keys:async()=>[...stores.keys()], has:async key=>stores.has(key),
    delete:async key=>stores.delete(key),
    match: async (request, {cacheName}) => stores.get(cacheName)?.get(path(request))?.clone(),
    open: async key => {
      if (!stores.has(key)) stores.set(key,new Map());
      const data=stores.get(key);
      return {
        match: async request => data.get(path(request))?.clone(),
        put: async (request,response) => data.set(path(request),response),
        addAll: async requests => {
          const fetched=await Promise.all(requests.map(request=>network(request)));
          if (fetched.some(r=>!r.ok || r.status===206)) throw Error("Cache.addAll rejected");
          requests.forEach((request,i)=>data.set(path(request),fetched[i]));
        },
      };
    },
  };
  async function network(request) {
    const key=path(request);
    calls.push(request);
    if (options.network) return options.network(key);
    const type=key.endsWith(".html")?"text/html":key.endsWith(".json")?"application/json":
      key.endsWith(".png")?"image/png":key.includes(".css")?"text/css":"text/javascript";
    if (key === options.broken) return new Response("not an asset", {status:options.status||404,
      headers:{"Content-Type":"text/html"}});
    const headers={"Content-Type":type};
    if (key === "/index.html?sea=new") return new Response(require("./player-page").playerPage({originalUrl:key}), {headers:{"Content-Type":"text/html"}});
    if (key === "/index.html" && options.transient) headers["Cache-Control"] = "no-store";
    return new Response(key==="/index.html"?options.html||html:key,{headers});
  }
  class RequestHere extends Request {
    constructor(url,init) { super(new URL(url,origin),init); }
  }
  const self={
    addEventListener:(name,fn)=>handlers[name]=fn,
    clients:{claim:()=>claims.push(true), matchAll:async ({includeUncontrolled}) =>
      includeUncontrolled && options.tab ? [{url:origin+options.tab}] : []},
    registration:{active:options.active},
    jamDownloads:{file:async key=>options.file?.(key)},
  };
  vm.runInNewContext(worker,{URL,Response,Request:RequestHere,location:{origin},self,caches,fetch:network});
  async function send(type, data={}) {
    const pending=[];
    handlers[type]({...data,waitUntil:promise=>pending.push(promise)});
    await Promise.all(pending);
  }
  function ask(address, init={}) {
    let answer;
    const request={url:new URL(address,origin).href,method:"GET",mode:"cors",...init,
      headers:new Headers(init.headers)};
    handlers.fetch({request,respondWith:promise=>answer=promise});
    return answer;
  }
  return {stores,calls,send,ask,claims};
}

test("only explicit replay can read downloads, and requests never create new recordings",async()=>{
  const opened=[];
  const {ask,calls}=sandbox({file:key=>{opened.push(key); return {audio:new Blob(["saved"], {type:"audio/mpeg"})};}});
  for(const route of ["/api/state","/api/room","/api/private","/api/private/x/audio/"+id,
    "/api/library?ids="+id,"/studio/listen.html","/studio/score.mjs","/admin","/cast","/tv",
    "/audio/"+id,"/audio/"+id+"?token=x","/s/room","/s/"+id,"/cover/"+id,"/other.html",
    "/audio/"+id+"?replay=1&token=x","https://foreign.test"+replay,"/private/audio/"+id+"?replay=1"]) {
    assert.equal(ask(route),undefined,route);
  }
  assert.equal(ask(replay,{method:"POST"}),undefined);
  assert.equal(ask(replay,{cache:"no-store",destination:""}),undefined,"a re-download goes to the origin");
  assert.deepEqual(opened,[]);
  assert.equal(await (await ask(replay,{destination:"audio"})).text(),"saved");
  assert.deepEqual(opened,[id]);
  assert.deepEqual(calls,[]);
});

test("byte ranges use the complete file, including suffix, clamped end, 416 and fallback",async()=>{
  const {ask,calls}=sandbox({file:()=>({audio:new Blob(["0123456789"], {type:"audio/flac"})})});
  for(const [range,status,text,content] of [
    [null,200,"0123456789",null], ["bytes=-",200,"0123456789",null], ["bytes=0-0",206,"0","bytes 0-0/10"],
    ["bytes=5-",206,"56789","bytes 5-9/10"], ["bytes=-3",206,"789","bytes 7-9/10"],
    ["bytes=7-90",206,"789","bytes 7-9/10"], ["bytes=-40",206,"0123456789","bytes 0-9/10"],
    ["bytes=10-",416,"","bytes */10"],["bytes=9-1",416,"","bytes */10"],["bytes=-0",416,"","bytes */10"],
    ["bytes=9999999999999999999999999-",416,"","bytes */10"],
    ["bytes=1-2,4-5",200,"0123456789",null], ["items=0-1",200,"0123456789",null],
  ]) {
    const response=await ask(replay,{headers:range?{Range:range}:{}});
    assert.equal(response.status,status,range);
    assert.equal(response.headers.get("Content-Type"),"audio/flac");
    assert.equal(response.headers.get("Accept-Ranges"),"bytes");
    assert.equal(response.headers.get("Cache-Control"),"no-store");
    assert.equal(response.headers.get("Content-Range"),content);
    assert.equal(Number(response.headers.get("Content-Length")),text.length);
    assert.equal(await response.text(),text,range);
  }
  const stale=await ask(replay,{headers:{Range:"bytes=0-0","If-Range":"old"}});
  assert.equal(stale.status,200);
  assert.equal(calls.length,0);
});

test("a missing or unreadable download falls through to exactly the requested network replay",async()=>{
  for(const file of [()=>undefined,()=>{throw Error("denied");}]) {
    const {ask,calls}=sandbox({file});
    const response=await ask(replay,{headers:{Range:"bytes=10-"}});
    assert.equal(await response.text(),replay);
    assert.equal(calls.length,1);
    assert.equal(calls[0].headers.get("Range"),"bytes=10-");
  }
});

test("cold and failed navigations open only the local player, retaining public deep links",async()=>{
  const options={transient:true};
  const {ask,send,stores,calls}=sandbox(options);
  await send("install");
  const cached=stores.get(name);
  assert.ok(!cached.has("/")&&!cached.has("/index.html"));
  assert.ok(![...cached.keys()].some(path=>/^\/(audio|api|studio|s|cover)\//.test(path)));
  for(const req of calls) {
    assert.equal(req.credentials,"omit");assert.equal(req.cache,"reload");assert.equal(req.redirect,"error");
  }
  for(const network of [()=>{throw Error("offline");},()=>new Response("bad gateway",{status:502})]) {
    options.network=network;
    for(const path of ["/","/?launch=1","/index.html","/s/"+id+"?t=12","/downloads.html"]) {
      const response=await ask(path,{mode:"navigate"});
      assert.equal(await response.text(),"/downloads.html",path);
    }
    for(const path of ["/admin","/studio/listen.html","/api/private","/random","/s/not-a-recording","/tv","/game.html"])
      assert.equal(ask(path,{mode:"navigate"}),undefined,path);
    assert.equal(ask("/unknown.mjs"),undefined);
    assert.equal(await (await ask("/downloads.js?offline=1")).text(),"/downloads.js");
  }
  options.network=()=>new Response("gone",{status:410});
  assert.equal((await ask("/s/"+id,{mode:"navigate"})).status,410);
  const ready=[];
  const query=()=>send("message",{data:"jj:downloads-ready",ports:[{postMessage:data=>ready.push(data)}]});
  await query();
  cached.delete("/offline-player.js");
  await query();
  assert.deepEqual(ready,[true,false]);
});

test("installing from a new sea skips its fallback and still keeps the offline player",async()=>{
  for (const tab of ["/?sea=new", "/?sea=play", "/"]) {
    const {send,stores}=sandbox({tab});
    await send("install");
    const assets=stores.get(name);
    assert.ok(assets.has("/downloads.html") && assets.has("/offline-player.js"));
    assert.equal(assets.has("/vendor/three-160.min.js"),tab==="/");
    assert.equal([...assets.keys()].some(path=>path.startsWith("/world.js?")),tab==="/");
  }
});

test("a broken update keeps the previous player and unrelated cache intact",async()=>{
  for (const options of [
    {broken:"/downloads.js"}, {broken:"/offline-player.js",status:200},
    {html:html.replace(/world\.js\?v=\d+/,"world.js?v=0")},
    {broken:"/downloads.css",status:206}
  ]) {
    const {send,stores,claims}=sandbox(options);
    stores.set("jj-shell-v2",new Map([["/downloads.html","working"]]));
    stores.set("other-app",new Map());
    await assert.rejects(send("install"));
    assert.deepEqual([...stores.keys()],["jj-shell-v2","other-app"]);
    assert.equal(stores.get("jj-shell-v2").get("/downloads.html"),"working");
    assert.deepEqual(claims,[]);
  }
});

test("an accidental same-name update cannot overwrite the active shell on a failed write",async()=>{
  const {send,stores}=sandbox({active:{},broken:"/downloads.js"});
  stores.set(name,new Map([["/downloads.html","working"]]));
  await assert.rejects(send("install"));
  assert.equal(stores.get(name)?.get("/downloads.html"),"working");
});

test("activation retires just older Jam shells and never takes over before activation",async()=>{
  const {send,stores,claims}=sandbox({html:html+'<script src="/collection.js"></script><script src="/listener.js"></script>'});
  for (const key of ["jj-shell-v1","jj-shell-v2","another-product","jj-shell-not-mine"]) stores.set(key,new Map());
  await send("install");
  assert.equal(stores.has("jj-shell-v2"),true);
  assert.equal(claims.length,0);
  assert.equal(stores.get(name).has("/collection.js"),true);
  assert.equal(stores.get(name).has("/listener.js"),true);
  await send("activate");
  assert.deepEqual([...stores.keys()],["another-product","jj-shell-not-mine",name]);
  assert.equal(claims.length,1);
});

test("a new script absent from the worker inventory rejects the update",async()=>{
  const {send,stores}=sandbox({html:html+'<script src="/new-crossing.js?v=86"></script>'});
  await assert.rejects(send("install"), /versions/);
  assert.equal(stores.size,0);
});

test("an online page cannot silently substitute an unversioned older script or stylesheet",async()=>{
  const options={}, {send,ask}=sandbox(options);
  await send("install");
  options.network=()=>new Response("bad gateway",{status:502});
  for (const [path,destination] of [["/library.js","script"],["/downloads.js","script"],["/library.css","style"]]) {
    assert.equal((await ask(path,{destination})).status,502);
  }
  assert.equal((await ask("/downloads.js?offline=1",{destination:"script"})).status,200);
});

test("a public script requested with a listener header or private response cannot replace a cached file",async()=>{
  const options={}, {send,ask,stores}=sandbox(options);
  await send("install");
  const cached=stores.get(name);
  const script=[...cached.keys()].find(key=>key.startsWith("/world.js?v="));
  for (const [headers,control] of [[{"X-Jam-Listener":"private"},"public"],[{}, "private"],[{}, "no-store"]]) {
    options.network=()=>new Response("private", {headers:{"Content-Type":"text/javascript","Cache-Control":control}});
    await ask(script,{headers});
    await new Promise(setImmediate);
    assert.equal(await cached.get(script).clone().text(),script);
  }
  options.network=()=>new Response(new Uint8Array([0,1,2]));
  await ask(script);
  await new Promise(setImmediate);
  assert.equal(await cached.get(script).clone().text(),script,"reject an untyped response during a refresh");
});
