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

/* ---------------------------------------------------- automatic rules */
// Values made inside the script's own context compare by content.
const same = (actual, expected, message) => assert.deepEqual(JSON.parse(JSON.stringify(actual)), expected, message);
const engine = () => {
  const context = { Blob, MessageChannel, Response, AbortSignal, AbortController, URL, setTimeout, clearTimeout, module:{exports:{}} };
  vm.runInNewContext(read("downloads.js"), context);
  return context.module.exports;
};
const key = n => n.toString(16).padStart(16, "0");
const row = (n, extra = {}) => ({ track:{ id:key(n), title:"S"+n, durationSec:60, bytes:10, downloadedAt:n }, audio:new Blob(["x".repeat(10)], {type:"audio/mpeg"}), ...extra });

test("the plan keeps lists before likes before the recent shelf, merges reasons and respects the limit", () => {
  const { plan } = engine();
  const wants = [
    { id:key(1), track:{ id:key(1), bytes:40 }, reasons:["list:a"] },
    { id:key(2), track:{ id:key(2), bytes:40 }, reasons:["list:a"] },
    { id:key(1), track:{ id:key(1), bytes:40 }, reasons:["liked"] },
    { id:key(3), track:{ id:key(3), bytes:40 }, reasons:["liked"] },
    { id:key(4), track:{ id:key(4), durationSec:10 }, reasons:["recent"] },
  ];
  const result = plan({ rows:[], wants, limitBytes:100, settled:true });
  same(result.save.map(w => w.id), [key(1), key(2)]);
  same(result.save[0].reasons, ["list:a", "liked"]);
  same(result.over, [key(3), key(4)]);
  const roomy = plan({ rows:[], wants, limitBytes:1e9, settled:true });
  assert.equal(roomy.unknown, 1, "a song without a known size is counted as approximate");
  assert.ok(roomy.pending > 120);
});

test("only an unprotected copy from the recent shelf rolls off, and only when every reason is known", () => {
  const { plan } = engine();
  const rows = [
    row(1, { keep:false, via:["recent"] }),            // rolled off the shelf
    row(2, { keep:false, via:["recent", "liked"] }),    // also saved for a like
    row(3, { keep:false, via:["liked"] }),              // unliked: waits for the listener
    row(4, { keep:true, via:["recent"] }),              // the listener pressed Keep
    row(5, { via:undefined }),                          // saved before rules existed
    row(6, { keep:false, via:["recent"] }),             // still on the shelf
  ];
  const wants = [{ id:key(6), track:{ id:key(6) }, reasons:["recent"] }];
  const settled = plan({ rows, wants, limitBytes:1e9, settled:true });
  same(settled.roll, [key(1)]);
  same(settled.loose, [key(2), key(3)]);
  const unsure = plan({ rows, wants, limitBytes:1e9, settled:false });
  same(unsure.roll, []);
  same(unsure.loose, [key(1), key(2), key(3)]);
  // Existing automatic copies already use their share of the limit.
  const full = plan({ rows, wants:[...wants, { id:key(9), track:{ id:key(9), bytes:5 }, reasons:["recent"] }], limitBytes:12, settled:true });
  same(full.over, [key(9)]);
});

test("automatic saving waits only for a connection the browser names as metered", () => {
  const { network } = engine();
  assert.equal(network({ onLine:false }).ok, false);
  same(network({ connection:{ type:"wifi" } }), { ok:true });
  same(network({ connection:{ type:"ethernet" } }), { ok:true });
  assert.match(network({ connection:{ type:"cellular" } }).reason, /Wi-Fi/);
  assert.equal(network({ connection:{ type:"cellular" } }, { mobile:true }).ok, true);
  // Keep offline is the listener's answer where the browser can't say.
  for (const nav of [{}, { connection:{} }, ...["unknown", "other", "none"].map(type => ({ connection:{ type } }))])
    same(network(nav), { ok:true, unsure:true });
  same(network({}, { mobile:true }), { ok:true }, "mobile data already chosen, nothing to warn about");
  for (const type of ["cellular", "bluetooth", "wimax"])
    assert.equal(network({ connection:{ type } }).override, true, type);
  assert.equal(network({ connection:{ type:"cellular" } }, {}, true).ok, true, "a one-off Download now");
  assert.match(network({ connection:{ saveData:true } }).reason, /Data Saver/);
  assert.match(network({ connection:{ type:"wifi", saveData:true } }).reason, /Data Saver/);
  assert.equal(network({ connection:{ type:"wifi", saveData:true } }, {}, true).ok, true);
});

function keeperFixture(options = {}) {
  const { createDownloads, createKeeper } = engine();
  const records = new Map(), calls = [];
  let pulls = 0;
  const tracks = new Map(Array.from({ length: 6 }, (_, n) => [key(n + 1), { ...track, id:key(n + 1), title:"Song " + (n + 1) }]));
  const store = async (op, value) => {
    if (op === "getAll") return [...records.values()];
    if (op === "get") return records.get(value);
    if (op === "put") records.set(value.track.id, value);
    if (op === "delete") records.delete(value);
  };
  const fetch = async (url, opts) => {
    calls.push([url, opts]);
    const id = /[a-f0-9]{16}/.exec(url)?.[0];
    if (url.startsWith("/api/library?ids=")) return Response.json({ tracks:[{ ...tracks.get(id), ...(options.cover ? { cover:"c.png" } : {}) }] });
    if (url.startsWith("/cover/")) return new Response("12345", { headers:{ "Content-Type":"image/png" } });
    if (options.fail?.has(id)) throw TypeError("network");
    if (options.counted) return new Response(new ReadableStream({ pull(c) { pulls++; c.enqueue(new TextEncoder().encode("12345678")); c.close(); } }, { highWaterMark:0 }),
      { headers:{ "Content-Type":"audio/mpeg", "Content-Length":"8" } });
    if (options.slow && url.startsWith("/audio/")) {
      let pull = 0;
      return new Response(new ReadableStream({
        async pull(c) {
          await new Promise(r => setTimeout(r, 5));
          if (pull++ < 4) c.enqueue(new TextEncoder().encode("12")); else c.close();
        },
      }), { headers:{ "Content-Type":"audio/mpeg", "Content-Length":"8" } });
    }
    return fakeAudio();
  };
  const downloads = createDownloads({ store, fetch, ready:async () => {}, check:async () => {} });
  const wanted = { items:[], active:true, limitBytes:1e9, settled:true };
  const net = { ok:true };
  const states = [];
  const keeper = createKeeper({ downloads, wants:async () => wanted, network:override => override ? { ok:true } : net,
    busy:() => !!options.busy?.(), reviveMs:options.reviveMs, retryMs:1e6 });
  keeper.subscribe(s => states.push({ status:s.status, current:s.current && { ...s.current } }));
  const want = (n, reasons = ["liked"]) => ({ id:key(n), track:tracks.get(key(n)), reasons });
  return { keeper, records, calls, wanted, net, states, want, downloads, pulls:() => pulls };
}

test("the keeper saves one song at a time in priority order, reports progress and records why", async () => {
  const f = keeperFixture({ slow:true });
  f.wanted.items = [f.want(2, ["list:x"]), f.want(1)];
  await f.keeper.run();
  same([...f.records.keys()], [key(2), key(1)]);
  same(f.records.get(key(2)).via, ["list:x"]);
  assert.equal(f.records.get(key(2)).keep, false);
  const progress = f.states.filter(s => s.status === "saving" && s.current?.total).map(s => s.current.received);
  assert.ok(progress.includes(8) && progress.some(n => n > 0 && n < 8), "partial progress is visible");
  for (const [url, opts] of f.calls) {
    assert.match(url, /^\/(api\/library\?ids=|audio\/[a-f0-9]{16}\?replay=1$|cover\/)/);
    assert.equal(opts.credentials, "omit");
  }
  assert.equal(f.keeper.state.status, "ready");
  // A song the listener already downloaded is not fetched again and stays theirs.
  await f.downloads.save(f.want(3).track);
  f.wanted.items.push(f.want(3));
  const before = f.calls.length;
  await f.keeper.run();
  assert.equal(f.calls.length, before);
  assert.equal(f.records.get(key(3)).keep, true);
});

test("Download now covers exactly the songs waiting when it was pressed, and ends with them or with Pause", async () => {
  const f = keeperFixture({ fail:new Set([key(2)]) });
  f.net.ok = false; f.net.reason = "Waiting for Wi-Fi"; f.net.override = true;
  f.wanted.items = [f.want(1), f.want(2)];
  await f.keeper.run();
  assert.equal(f.keeper.state.status, "waiting");
  assert.equal(f.keeper.state.canOverride, true);
  assert.equal(f.calls.length, 0);
  f.keeper.now();
  f.wanted.items.push(f.want(3)); // liked after the consent
  await f.keeper.run();
  same([...f.records.keys()], [key(1)]);
  assert.equal(f.keeper.failures()[0].id, key(2), "a consented song that fails does not pass its consent on");
  assert.equal(f.keeper.state.status, "waiting", "a later song never rides earlier consent");
  assert.equal(f.calls.some(([url]) => url.includes(key(3))), false);
  // Pause withdraws consent that was not used yet.
  f.keeper.now();
  f.keeper.pause();
  f.keeper.resume();
  await f.keeper.run();
  assert.equal(f.records.has(key(3)), false);
});

test("retained automatic copies count toward the limit, and real bytes are checked before commit", async () => {
  const { plan } = engine();
  const retained = { track:{ id:key(1), bytes:90 }, audio:{ size:90 }, keep:false, via:["liked"] };
  const result = plan({ rows:[retained], wants:[{ id:key(2), track:{ id:key(2), bytes:30 }, reasons:["liked"] }], limitBytes:100, settled:true });
  same(result.over, [key(2)]);
  same(result.loose, [key(1)]);
  assert.equal(result.automatic, 90);
});

test("a song that proves too big waits for space with its real size and is never fetched twice", async () => {
  // The catalog says 5 bytes. The audio is 8 and the cover 5, the limit 12.
  const f = keeperFixture({ cover:true });
  f.wanted.limitBytes = 12;
  f.wanted.items = [{ ...f.want(1), track:{ ...f.want(1).track, bytes:5 } }];
  const audio = () => f.calls.filter(([url]) => url.startsWith("/audio/")).length;
  await f.keeper.run();
  assert.equal(f.records.size, 0);
  assert.equal(audio(), 1);
  assert.equal(f.keeper.state.status, "limit");
  same(f.keeper.failures(), [], "not a failure: it is waiting for space");
  await f.keeper.run(); await f.keeper.run();
  assert.equal(audio(), 1, "the same cap never fetches it again");
  f.wanted.limitBytes = 15;
  await f.keeper.run();
  assert.equal(f.records.size, 1, "new space lets it in without Try again");
  assert.equal(audio(), 2);
  // A trustworthy length that can't fit stops before the body is read.
  const g = keeperFixture({ counted:true });
  g.wanted.limitBytes = 6;
  g.wanted.items = [{ ...g.want(1), track:{ ...g.want(1).track, bytes:2 } }];
  await g.keeper.run();
  assert.equal(g.pulls(), 0);
  assert.equal(g.records.size, 0);
  assert.equal(g.keeper.state.status, "limit");
});

test("the keeper reports why it can't check, and one tab at a time does automatic work", async () => {
  const f = keeperFixture();
  f.wanted.reason = "Waiting for a connection";
  f.wanted.items = [f.want(1)];
  await f.keeper.run();
  assert.equal(f.keeper.state.status, "waiting");
  assert.equal(f.keeper.state.reason, "Waiting for a connection");
  const { createKeeper } = engine();
  let asked = 0;
  const other = createKeeper({ downloads:f.downloads, wants:async () => { asked++; return { active:true, items:[f.want(1)], limitBytes:1e9 }; },
    network:() => ({ ok:true }), locks:{ request:async (name, options, fn) => { assert.equal(name, "jj-keeper"); assert.equal(options.ifAvailable, true); return fn(null); } } });
  await other.run();
  assert.equal(asked, 0);
  assert.match(other.state.reason, /another Jellyfish Jam tab/);
  assert.equal(f.records.size, 0);
});

test("a Keep pressed after a stale plan but before cleanup wins, in this or another tab", async () => {
  const f = keeperFixture();
  f.records.set(key(1), row(1, { keep:false, via:["recent"] }));
  const { createKeeper } = engine();
  const stale = { ...f.downloads, files:async () => {
    const rows = await f.downloads.files();
    await f.downloads.mark(key(1), true); // another tab presses Keep now
    return rows;
  } };
  const keeper = createKeeper({ downloads:stale, wants:async () => ({ active:true, items:[], limitBytes:1e9, settled:true }), network:() => ({ ok:true }) });
  await keeper.run();
  assert.equal(f.records.has(key(1)), true);
  assert.equal(f.records.get(key(1)).keep, true);
  assert.equal(await f.downloads.release(key(1)), false);
});

test("pause stops mid-transfer without a partial copy, and resume finishes it", async () => {
  const f = keeperFixture({ slow:true });
  f.wanted.items = [f.want(1)];
  const running = f.keeper.run();
  while (!f.keeper.state.current?.received) await new Promise(r => setTimeout(r, 2));
  f.keeper.pause();
  await running;
  assert.equal(f.records.size, 0);
  assert.equal(f.keeper.state.status, "paused");
  await f.keeper.run();
  assert.equal(f.records.size, 0, "a paused queue stays paused");
  f.keeper.state.paused = false;
  await f.keeper.run();
  assert.equal(f.records.size, 1);
  assert.equal(await f.records.get(key(1)).audio.text(), "12121212");
});

test("failures retry a bounded number of times, music loading holds the queue, and Try again resets", async () => {
  let busy = true;
  const fail = new Set([key(1)]);
  const f = keeperFixture({ fail, busy:() => busy });
  f.wanted.items = [f.want(1), f.want(2)];
  await f.keeper.run();
  assert.equal(f.keeper.state.status, "waiting");
  assert.match(f.keeper.state.reason, /music loads/);
  busy = false;
  await f.keeper.run();
  same([...f.records.keys()], [key(2)]);
  assert.equal(f.keeper.failures()[0].tries, 1);
  await f.keeper.run(); await f.keeper.run(); await f.keeper.run();
  assert.equal(f.keeper.failures()[0].tries, 3);
  assert.equal(f.keeper.state.status, "failed");
  const audio = f.calls.filter(([url]) => url === "/audio/" + key(1) + "?replay=1").length;
  assert.equal(audio, 3);
  fail.clear();
  f.keeper.retry();
  await f.keeper.run();
  assert.equal(f.records.size, 2);
});

test("the keeper releases only rolled-off recent copies and never a kept or older download", async () => {
  const f = keeperFixture();
  f.records.set(key(1), row(1, { keep:false, via:["recent"] }));
  f.records.set(key(2), row(2, { keep:true, via:["recent"] }));
  f.records.set(key(3), row(3));
  f.records.set(key(4), row(4, { keep:false, via:["liked"] }));
  await f.keeper.run();
  same([...f.records.keys()].sort(), [key(2), key(3), key(4)]);
  same(f.keeper.state.loose, [key(4)]);
  f.wanted.active = false;
  f.records.set(key(5), row(5, { keep:false, via:["recent"] }));
  await f.keeper.run();
  assert.equal(f.records.has(key(5)), true, "with every rule off nothing is released");
});

test("an explicit Download protects a copy a rule saved, and Keep can be undone without a transfer", async () => {
  const f = keeperFixture();
  f.wanted.items = [f.want(1)];
  await f.keeper.run();
  assert.equal(f.records.get(key(1)).keep, false);
  const calls = f.calls.length;
  await f.downloads.save(f.want(1).track);
  assert.equal(f.records.get(key(1)).keep, true);
  await f.downloads.mark(key(1), false);
  assert.equal(f.records.get(key(1)).keep, false);
  assert.equal(f.calls.length, calls);
  const [listed] = await f.downloads.list();
  assert.equal(listed.keep, false);
  same(listed.via, ["liked"]);
  f.records.set(key(9), { ...row(9), audio:new Blob(["short"], { type:"audio/mpeg" }) });
  const stock = await f.downloads.inventory();
  same(stock.damaged, [key(9)], "a copy whose bytes don't match is counted, never played");
  assert.equal(stock.files.length, 1);
});

test("a transfer that goes quiet is abandoned and tried again without being asked", async () => {
  const { createDownloads, createKeeper } = engine();
  const records = new Map();
  let transfers = 0;
  const downloads = createDownloads({
    store:async (op, value) => op === "getAll" ? [...records.values()] : op === "get" ? records.get(value) : records.set(value.track.id, value),
    fetch:async url => {
      if (url.startsWith("/api/library")) return Response.json({ tracks:[track] });
      if (transfers++ === 0) return new Response(new ReadableStream({ pull:() => new Promise(() => {}) }),
        { headers:{ "Content-Type":"audio/mpeg", "Content-Length":"8" } });
      return fakeAudio();
    },
    ready:async () => {}, check:async () => {}, quietMs:20,
  });
  const keeper = createKeeper({ downloads, retryMs:20, network:() => ({ ok:true }),
    wants:async () => ({ active:true, items:[{ id:track.id, track, reasons:["liked"] }], limitBytes:1e9, settled:true }) });
  await keeper.run();
  assert.equal(keeper.state.status, "failed");
  assert.equal(keeper.state.retrying, true);
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(records.size, 1);
  assert.equal(keeper.state.status, "ready");
});

test("full storage stops the queue after one song and waits for Try again or freed space", async () => {
  const { createDownloads, createKeeper } = engine();
  let room = false, transfers = 0;
  const records = new Map();
  const items = [1, 2, 3].map(n => ({ id:key(n), track:{ ...track, id:key(n) }, reasons:["liked"] }));
  const downloads = createDownloads({
    store:async (op, value) => {
      if (op === "getAll") return [...records.values()];
      if (op === "get") return records.get(value);
      if (!room) throw Object.assign(Error("full"), { name:"QuotaExceededError" });
      records.set(value.track.id, value);
    },
    fetch:async url => {
      const id = /[a-f0-9]{16}/.exec(url)[0];
      if (url.startsWith("/api/library")) return Response.json({ tracks:[{ ...track, id }] });
      transfers++;
      return fakeAudio();
    },
    ready:async () => {}, check:async () => {},
  });
  const keeper = createKeeper({ downloads, retryMs:5, network:() => ({ ok:true }),
    wants:async () => ({ active:true, items, limitBytes:1e9, settled:true }) });
  await keeper.run();
  await keeper.run(); // a later song change or return to the page
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(transfers, 1);
  assert.equal(keeper.state.status, "full");
  assert.match(keeper.state.reason, /storage is full/i);
  room = true;
  keeper.retry();
  await keeper.run();
  assert.equal(records.size, 3);
  assert.equal(keeper.state.status, "ready");
});

test("songs out of tries are tried again when the connection returns, at most once per interval", async () => {
  const fail = new Set([key(1)]);
  const f = keeperFixture({ fail, reviveMs:80 });
  f.wanted.items = [f.want(1)];
  const tries = () => f.calls.filter(([url]) => url.startsWith("/audio/")).length;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  for (let i = 0; i < 4; i++) await f.keeper.run();
  assert.equal(tries(), 3);
  f.keeper.revive();
  await pause(20);
  await f.keeper.run(); await f.keeper.run(); await f.keeper.run();
  assert.equal(tries(), 6);
  fail.clear();
  f.keeper.revive(); f.keeper.revive(); // a flapping connection
  await pause(20);
  assert.equal(tries(), 6, "not again inside the interval");
  await pause(100);
  assert.equal(tries(), 7, "the signal is held, not dropped");
  assert.equal(f.records.size, 1);
});

test("switching a collection on leaves a queue the listener paused, and says so", async () => {
  const f = keeperFixture();
  f.wanted.items = [f.want(1)];
  f.keeper.pause();
  f.keeper.start();
  await f.keeper.run();
  assert.equal(f.records.size, 0);
  assert.equal(f.keeper.state.status, "paused");
});

/* ---------------------------------------------- the cold offline player */
function offlinePage(rows, storage, extra = {}) {
  const nodes = new Map();
  class Node {
    constructor(tag) {
      this.tag = tag; this.children = []; this.attrs = {}; this.dataset = {}; this.style = { setProperty() {} };
      this.textContent = ""; this.hidden = false; this.value = ""; this.options = [];
      this.classList = { toggle() {} };
    }
    append(...n) { this.children.push(...n); }
    add(option) { this.options.push(option); }
    replaceChildren(...n) {
      this.children = [];
      this.options = [];
      for (const c of n) if (c.children && c.tag === "#fragment") this.children.push(...c.children); else if (c.tag === "option") this.options.push(c); else this.children.push(c);
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    removeAttribute(k) { delete this.attrs[k]; }
    toggleAttribute(k, on) { if (on) this.attrs[k] = ""; else delete this.attrs[k]; }
    getAttribute(k) { return this.attrs[k] ?? null; }
    querySelectorAll() { return this.children.flatMap(li => li.children.filter(c => c.className === "track")); }
    addEventListener() {}
    pause() { this.paused = true; } load() {} play() { this.paused = false; return Promise.resolve(); }
    showModal() {}
  }
  const get = id => { if (!nodes.has(id)) nodes.set(id, new Node(id)); return nodes.get(id); };
  const select = get("playlist");
  Object.defineProperty(select, "value", {
    get() { return this._value ?? ""; },
    set(v) { this._value = this.options.some(o => o.value === v) ? v : ""; },
  });
  const document = {
    hidden: false, getElementById: get, addEventListener() {},
    createElement: tag => new Node(tag), createDocumentFragment: () => new Node("#fragment"),
  };
  function Option(text, value) { const o = new Node("option"); o.textContent = text; o.value = value; return o; }
  const win = {
    document, Option, location: { pathname: "/downloads.html", search: "" }, navigator: extra.navigator || {}, URLSearchParams,
    URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} }, addEventListener() {},
    localStorage: storage,
    jamDownloads: { files: async () => rows, subscribe() {}, remove: extra.remove || (async () => {}) },
    BroadcastChannel: extra.Channel,
  };
  win.window = win;
  vm.runInNewContext(read("collection.js"), win);
  if (extra.playback) vm.runInNewContext(read("playback.js"), win);
  vm.runInNewContext(read("offline-player.js"), win);
  const titles = () => get("songs").children.map(li => li.children[0].textContent);
  return { get, select, titles, win };
}

test("a cold offline launch lists Liked music and Recently heard in their own order and can search", async () => {
  const listener = "offline-listener-001";
  const data = new Map([["jj.listener", JSON.stringify(listener)]]);
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const ids = [1, 2, 3, 4].map(n => n.toString(16).padStart(16, "0"));
  data.set("jj.liked.v1." + listener, JSON.stringify([ids[2], ids[0], "f".repeat(16)]));
  data.set("jj.heard.v1." + listener, JSON.stringify([{ id: ids[3], at: 2 }]));
  const rows = ids.map((key, n) => ({
    track: { id: key, title: ["Glass", "Tide", "Ember", "Moth"][n], durationSec: 60, bytes: 1, downloadedAt: n, tags: "dub" },
    audio: new Blob(["x"], { type: "audio/mpeg" }), keep: n !== 3 ? undefined : false,
  }));
  const page = offlinePage(rows, storage);
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.deepEqual(page.select.options.map(o => o.textContent), ["All downloads", "Liked music", "Recently heard"]);
  page.select.value = "liked";
  page.select.onchange();
  assert.deepEqual(page.titles(), ["Ember", "Glass"]);
  assert.equal(page.get("count").textContent, "2 of 3 on this device");
  page.select.value = "recent";
  page.select.onchange();
  assert.deepEqual(page.titles(), ["Moth"]);
  assert.match(page.get("songs").children[0].children[0].children[0].textContent, /Saved automatically/);
  page.select.value = "";
  page.select.onchange();
  page.get("find").value = "ti";
  page.get("find").oninput();
  assert.deepEqual(page.titles(), ["Tide"]);
  page.get("find").value = "zzz";
  page.get("find").oninput();
  assert.match(page.get("empty").textContent, /Nothing here matches/);
  assert.equal(page.get("playing").hidden, false, "a song is ready, nothing plays by itself");
});

test("removing a download offline remembers the choice first, only when a rule would fetch it again", async () => {
  const listener = "offline-listener-002";
  const data = new Map([["jj.listener", JSON.stringify(listener)]]);
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const ids = [1, 2].map(n => n.toString(16).padStart(16, "0"));
  data.set("jj.liked.v1." + listener, JSON.stringify([ids[0]]));
  data.set("jj.offline.v1." + listener, JSON.stringify({ liked: true }));
  const rows = ids.map((key, n) => ({
    track: { id: key, title: ["Glass", "Tide"][n], durationSec: 60, bytes: 1, downloadedAt: n },
    audio: new Blob(["x"], { type: "audio/mpeg" }), keep: false,
  }));
  const order = [];
  const skips = () => JSON.parse(data.get("jj.offline-skip.v1." + listener) || "[]");
  const page = offlinePage(rows, storage, { remove: async id => order.push(["remove", id, skips().slice()]) });
  await new Promise(resolve => setTimeout(resolve, 5));
  const removeButton = title => page.get("songs").children.find(li => li.children[0].dataset.title === title).children[1];
  const dialog = page.get("remove");
  removeButton("Glass").onclick();
  assert.match(page.get("removeNote").textContent, /won’t download again automatically.*Download on the song in the library/);
  dialog.returnValue = "remove";
  await dialog.onclose();
  assert.deepEqual(order, [["remove", ids[0], [ids[0]]]], "the choice is saved before the copy goes");
  removeButton("Tide").onclick();
  assert.doesNotMatch(page.get("removeNote").textContent, /won’t download again/);
  dialog.returnValue = "remove";
  await dialog.onclose();
  assert.deepEqual(skips(), [ids[0]], "a song no rule wants needs no exception");
  // Cancel removes nothing.
  removeButton("Glass").onclick();
  dialog.returnValue = "cancel";
  await dialog.onclose();
  assert.equal(order.length, 2);
});

test("offline playback uses the shared audio session and gives up sound to another tab", async () => {
  const listener = "offline-listener-003";
  const data = new Map([["jj.listener", JSON.stringify(listener)]]);
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const channels = [];
  class Channel { constructor(name) { this.name = name; channels.push(this); } postMessage(data) { this.sent = data; } close() {} }
  const rows = [{ track: { id: "1".padStart(16, "0"), title: "Glass", durationSec: 60, bytes: 1, downloadedAt: 1 },
    audio: new Blob(["x"], { type: "audio/mpeg" }) }];
  const navigator = { audioSession: { type: "auto" } };
  const page = offlinePage(rows, storage, { Channel, playback: true, navigator });
  assert.equal(navigator.audioSession.type, "playback");
  await new Promise(resolve => setTimeout(resolve, 5));
  const audio = page.get("song");
  assert.notEqual(audio.paused, false, "a reopened page never starts sound by itself");
  assert.equal(channels.length, 1);
  assert.equal(channels[0].name, "jj-playback", "the same channel as the radio page");
  page.get("play").onclick();
  audio.onplaying();
  assert.equal(channels[0].sent.type, "claim");
  channels[0].onmessage({ data: { type: "claim", id: "radio-tab" } });
  assert.equal(audio.paused, true);
  assert.match(page.get("notice").textContent, /another Jellyfish Jam tab/);
});
