const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { MessageChannel } = require("node:worker_threads");

const id = "0123456789abcdef", other = "fedcba9876543210";
const track = { id, title: "Light through water", durationSec: 45, tags: "dub", studioVersion: "2026.a", airedAt: 1700000000000,
  lyrics: "Hold on", timings: [{ text: "Hold on", start: 1, end: 2, measured: true, prompt: "private" }],
  liked: true, likeCount: 40, caption: "private", directive: "private", templates: ["private"],
  listener: "private", note: "private" };
const fakeAudio = () => new Response("12345678", { headers: { "Content-Type": "audio/mpeg", "Content-Length": "8" } });
const read = path => fs.readFileSync("public/" + path, "utf8");

function client(options = {}) {
  const calls = [], records = new Map(), events = {}, prompts = [], seen = [];
  const store = async (op, key) => {
    if (op === "getAll") return [...records.values()];
    if (op === "put") {
      if (options.fail) throw options.fail;
      records.set(key.track.id, structuredClone(key));
    }
    if (op === "delete") records.delete(key);
    if (op === "get") return records.get(key);
  };
  const fetch = async (url, opts) => {
    calls.push([url, opts]);
    if (url.startsWith("/api/library?ids=")) return Response.json(options.data || { tracks: [track] });
    if (url === "/cover/" + id) return new Response("cover", { headers: { "Content-Type": "image/png" } });
    return (options.audio || fakeAudio)();
  };
  const nodes = { installJam: {hidden:true}, installHelp: {textContent:"Browser menu"} };
  const window = {
    addEventListener(type, fn) { events[type] = fn; },
    document: { getElementById: key => nodes[key] },
    navigator: { userAgent: "", ...options.navigator },
    matchMedia: () => ({matches:!!options.installed}),
  };
  const context = { Blob, MessageChannel, Response, AbortSignal, URL, setTimeout, clearTimeout, module:{exports:{}}, window };
  vm.runInNewContext(read("downloads.js"), context);
  const { createDownloads, installControl } = context.module.exports;
  const api = createDownloads({store, fetch, ready:options.ready || (async()=>{}),
    check:options.check || (async()=>{}), notify: () => seen.push(records.size) });
  installControl(window);
  return { api, calls, records, events, prompts, seen, nodes };
}

test("one public lookup, a whole replay and only listening metadata survive a save", async () => {
  const {api, calls, records, seen} = client();
  let notices=0;
  const stop=api.subscribe(()=>notices++);
  await api.save({id, title:"private", audio:"/api/private/station/audio/"+id});
  assert.deepEqual(calls.map(c=>c[0]), ["/api/library?ids="+id, "/audio/"+id+"?replay=1"]);
  for (const [,args] of calls) {
    assert.equal(args.credentials, "omit");
    assert.equal(args.cache, "no-store");
    assert.equal(args.redirect, "error");
    assert.equal(args.referrerPolicy, "no-referrer");
  }
  const saved=(await api.list())[0];
  assert.equal(saved.title, track.title);
  assert.equal(saved.studioVersion, track.studioVersion);
  assert.equal(saved.airedAt, track.airedAt);
  assert.equal(saved.timings[0].start,1);
  assert.equal(saved.bytes,8);
  assert.doesNotMatch(JSON.stringify([...records.values()]), /private|likeCount|liked|templates|directive/);
  assert.equal(await records.get(id).audio.text(),"12345678");
  await api.save({id});
  assert.equal(calls.length,2, "duplicate tap is local");
  assert.equal(notices,1);
  stop();
  await api.remove(id);
  assert.equal((await api.list()).length,0);
  assert.deepEqual(seen,[1,0]);
  assert.equal(notices,1);
});

test("untrusted references, missing public IDs and a worker that cannot reopen fail closed", async () => {
  for (const ref of [null, {}, {id:["0123456789abcdef"]}, {id:"../123"}, {id,station:"other"}, {id,station:""}, {id,station:null}, {id,private:true}, {id,room:"other"}]) {
    const {api,calls}=client();
    await assert.rejects(api.save(ref), /public/);
    assert.equal(calls.length,0);
  }
  for (const tracks of [[], {0:track,length:1}, [{...track,id:other}], [track,track], [{id}],
    [{...track,title:" "}], [{...track,durationSec:-1}], [{...track,private:true}],
    [{...track,room:"paired"}], [{...track,station:""}]]) {
    const {api,calls,records}=client({data:{tracks}});
    await assert.rejects(api.save({id}), /public/);
    assert.equal(calls.length,1);
    assert.equal(records.size,0);
  }
  const {api,calls}=client({ready:async()=>{throw Error("not ready");}});
  await assert.rejects(api.save({id}));
  assert.equal(calls.length,0);
});

test("broken transfers, HTML, partial media and invalid audio never become playable", async () => {
  for (const audio of [
    () => new Response("missing", {status:404}),
    () => new Response("login", {headers:{"Content-Type":"text/html"}}),
    () => new Response("", {headers:{"Content-Type":"audio/mpeg"}}),
    () => new Response("part", {status:206,headers:{"Content-Type":"audio/mpeg"}}),
    () => new Response("part", {headers:{"Content-Type":"audio/mpeg","Content-Range":"bytes 0-3/8"}}),
    () => new Response("part", {headers:{"Content-Type":"audio/mpeg","Content-Length":"8"}}),
    () => {throw new TypeError("interrupted");},
    () => new Response(new ReadableStream({start(c){c.error(Error("interrupted"));}}),{headers:{"Content-Type":"audio/flac"}})
  ]) {
    const {api,records,seen}=client({audio});
    await assert.rejects(api.save({id}));
    assert.equal(records.size,0);
    assert.equal(seen.length,0);
  }
  const {api,records}=client({check:async()=>{throw Error("decode");}});
  await assert.rejects(api.save({id}));
  assert.equal(records.size,0);
});

test("a failed commit does not publish, and the next explicit save can recover",async()=>{
  const options={fail:new DOMException("insufficient storage","QuotaExceededError")};
  const {api,seen,records}=client(options);
  await assert.rejects(api.save({id}), /space|storage/i);
  assert.equal(records.size,0);
  assert.equal(seen.length,0);
  options.fail=null;
  await api.save({id});
  assert.equal(records.size,1);
  assert.deepEqual(seen,[1]);
  records.get(id).audio=new Blob([]);
  assert.equal((await api.list()).length,0,"a missing file is never advertised");
  await api.save({id});
  assert.equal((await api.list()).length,1);
});

test("removal during a save wins and a second save remains possible",async()=>{
  function deferred() {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return {promise, resolve};
  }
  const gate = deferred(), started = deferred();
  const {api,records}=client({audio:async()=>{started.resolve(); await gate.promise;return fakeAudio();}});
  const save=api.save({id});
  await started.promise;
  assert.equal((await api.list()).length,0);
  const remove=api.remove(id);
  gate.resolve();
  await Promise.all([save,remove]);
  assert.equal(records.size,0);
  await api.save({id});
  assert.equal(records.size,1);
});

test("install uses a real browser offer once, keeps it optional and hides after installation",async()=>{
  const {events,nodes}=client();
  assert.ok(nodes.installJam.hidden);
  let times=0;
  function offer(){
    events.beforeinstallprompt({preventDefault(){},prompt(){times++;},userChoice:Promise.resolve({outcome:"dismissed"})});
  }
  offer();
  assert.equal(nodes.installJam.hidden,false);
  await nodes.installJam.onclick();
  await nodes.installJam.onclick();
  assert.equal(times,1);
  assert.equal(nodes.installJam.hidden,true);
  assert.equal(nodes.installHelp.textContent,"Browser menu");
  offer();
  events.appinstalled();
  assert.equal(nodes.installJam.hidden,true);
  assert.equal(nodes.installHelp.textContent,"");
  const apple=client({navigator:{userAgent:"iPhone"}});
  assert.match(apple.nodes.installHelp.textContent,/Home Screen/);
  assert.ok(apple.nodes.installJam.hidden);
  const installed=client({installed:true,navigator:{userAgent:"iPhone"}});
  assert.ok(installed.nodes.installJam.hidden);
  assert.ok(!installed.nodes.installHelp.textContent);
});

test("manifest, launch icons and offline shortcut point to real assets",()=>{
  const manifest=JSON.parse(read("manifest.json"));
  assert.equal(manifest.id,"/");
  assert.equal(manifest.start_url,"/");
  assert.equal(manifest.scope,"/");
  assert.equal(manifest.display,"standalone");
  assert.equal(manifest.shortcuts[0].url,"/downloads.html");
  for(const icon of manifest.icons){
    const data=fs.readFileSync("public"+icon.src);
    assert.equal(data.subarray(1,4).toString(),"PNG");
    assert.equal(data.readUInt32BE(16)+"x"+data.readUInt32BE(20),icon.sizes);
  }
  for(const n of [192,512])assert.ok(manifest.icons.some(i=>i.sizes===n+"x"+n && i.purpose.includes("any")));
  assert.match(read("index.html"), /rel="manifest" href="\/manifest.json"/);
  assert.match(read("index.html"), /rel="apple-touch-icon" href="\/icon-192.png"/);
});

test("a blocked database cannot perform a late removal after reporting failure", async () => {
  const open = {};
  let transactions = 0, closed = 0;
  const browser = {
    indexedDB:{open:()=>open}, navigator:{}, addEventListener(){},
    document:{getElementById:()=>null},
  };
  vm.runInNewContext(read("downloads.js"), browser);
  const result = browser.jamDownloads.remove(id);
  await new Promise(setImmediate);
  open.onblocked();
  await assert.rejects(result, /Close other/);
  open.result = {transaction(){ transactions++; }, close(){ closed++; }};
  open.onsuccess();
  assert.equal(transactions, 0);
  assert.equal(closed, 1);
});

test("a failing subscriber cannot undo a committed save or prevent other notifications", async () => {
  const {api,seen} = client();
  const calls = [];
  api.subscribe(()=>{ throw Error("subscriber failed"); });
  api.subscribe(()=>calls.push("updated"));
  await api.save({id});
  await api.remove(id);
  assert.deepEqual(calls, ["updated","updated"]);
  assert.deepEqual(seen,[1,0]);
});

test("a disabled optional Web Locks API cannot prevent opening the local library",async()=>{
  const browser = {
    document:{getElementById:()=>null}, addEventListener(){},
    navigator:{get locks(){ throw new DOMException("disabled","SecurityError"); }},
  };
  vm.runInNewContext(read("downloads.js"), browser);
  assert.equal(typeof browser.jamDownloads.list, "function");
});
