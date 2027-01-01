import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {GONE, after, build, choose, clean, createAhead, BUDGET, FLAG, MISSES, MOST, SLOW} from "../public/sea/ahead.js"
import {createRequire} from "node:module"
const {pieceOk} = createRequire(import.meta.url)("../play-records.js")

const text = n => `#version 300 es\n// ${n}\nvoid main(){}`, names = new Map(), nameOf = (v, f) => { const k = v + f; if (!names.has(k)) names.set(k, (names.size + 1).toString(16).padStart(8, "0")); return names.get(k) }
const row = (n, ms = 300, at = n, missed = 0) => ({name: n.toString(16).padStart(8, "a"), v: text("v" + n), f: text("f" + n), ms, at, missed})
const program = n => ({vertexShader: text("v" + n), fragmentShader: text("f" + n)}), card = (parallel = false) => ({getShaderSource: s => s, getExtension: k => parallel && k === "KHR_parallel_shader_compile" ? {} : null})
const shelf = (list = []) => ({list, async read() { return this.list }, async write(x) { this.list = x }, async update(merge) { const next = merge(this.list); if (next !== undefined) this.list = next }}), flag = () => { const m = new Map(); return {m, setItem: (k, v) => m.set(k, v)} }
const page = (more = {}) => { let now = 1000; const waits = [], said = [], store = more.store ?? shelf(), flags = more.flags ?? flag(), a = createAhead({nameOf, clock: () => now, later: f => waits.push(f), say: (...x) => said.push(x), ...more, store, flags}); return {a, said, store, flags, go: ms => { now += ms }, waits, async flush() { for (const f of waits.splice(0)) await f() }} }

test("what the sea waited for after its first picture is remembered with its whole text; quick ones and the opening's are not", async () => {
  const p = page(); p.a.waited(900, [program(1)], card()); p.a.enough(); p.go(500)
  p.a.waited(SLOW - 1, [program(2)], card()); p.a.waited(300, [program(3)], card()); p.a.waited(400, [program(4), program(5)], card()); p.a.waited(900, [program(6), program(7), program(8)], card())
  p.a.rest(); assert.equal(p.store.list.length, 0, "nothing is written while the page still opens"); await p.flush()
  assert.deepEqual(p.store.list.map(x => [x.f,x.ms]).sort(), [[text("f3"),300],[text("f4"),200],[text("f5"),200]].sort()); assert.equal(p.store.list[0].at, 500); assert.equal(p.flags.m.get(FLAG), "1")
})
test("a card that builds beside the picture remembers nothing, and neither does a visit without slow ones", async () => {
  for (const [ms, parallel] of [[400, true], [60, false]]) { const p = page(); p.a.enough(); p.a.waited(ms, [program(1)], card(parallel)); p.a.rest(); await p.flush(); assert.deepEqual(p.store.list, []); assert.equal(p.flags.m.size, 0) }
})
test("a room met far into the visit is written down too, once for all that came together", async () => {
  const p = page(); p.a.enough(); p.a.rest(); await p.flush(); p.go(70000); p.a.waited(507, [program(1)], card()); p.a.waited(300, [program(2)], card()); assert.equal(p.waits.length, 1); await p.flush(); assert.equal(p.store.list.length, 2)
})
test("what was built ahead stays on the list although nobody waits for it now; what no visit wants leaves after some", async () => {
  const store = shelf([{...row(1), name: nameOf(text("v1"), text("f1"))}, row(2)])
  for (let i = 0; i < MISSES; i++) { const p = page({store}); p.a.enough(); p.a.waited(5, [program(1)], card()); p.a.rest(); await p.flush() }
  assert.deepEqual(store.list.map(x => x.f), [text("f1")])
})
test("the worker chooses costly waits, builds those chosen soonest first, and stays within the estimated budget", () => {
  const list = [row(1, 500, 70000), row(2, 335, 3), row(3, 255, 6), row(4, 314, 7), row(5, 700, 9)]; assert.deepEqual(choose(list).map(x => x.at), [6, 9, 70000])
  assert.ok(choose(list).reduce((s, x) => s + x.ms, 0) <= BUDGET); assert.equal(choose(Array.from({length: 20}, (_, i) => row(i, 10))).length, MOST)
})
test("a damaged list is no list", () => {
  assert.deepEqual(clean(null), []); assert.deepEqual(choose("x"), [])
  assert.deepEqual(clean([null, {}, {...row(1), name: "zz"}, {...row(1), v: 5}, {...row(1), ms: NaN}, {...row(1), f: "x".repeat(300000)}, row(2)]).length, 1)
  assert.deepEqual(after([row(1), row(2)], {used: new Set([row(1).name, row(2).name]), slow: [], bad: [row(1).name]}).map(x => x.name), [row(2).name])
})
test("a store that fails or a card that is gone never reaches the picture", async () => {
  const broken = {read: async () => { throw Error("no") }, write: async () => { throw Error("full") }}, p = page({store: broken}); p.a.enough(); p.a.waited(400, [program(1)], card()); p.a.waited(400, [{}], card()); p.a.waited(400, [program(1)], {getExtension: () => null, getShaderSource() { throw Error("gone") }}); p.a.rest(); await p.flush(); assert.equal(p.flags.m.size, 0)
})
test("the worker lets go of everything, stops when the picture is due, and names what would not build", async () => {
  const live = new Set(), gl = {VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, isContextLost: () => false, createProgram() { const p = {}; live.add(p); return p }, createShader() { const s = {}; live.add(s); return s }, shaderSource(s, t) { s.t = t }, compileShader() {}, attachShader(p, s) { p.t = (p.t ?? "") + s.t }, linkProgram() {}, getProgramParameter: p => !p.t.includes("f2"), deleteProgram: p => live.delete(p), deleteShader: s => live.delete(s)}
  const r = await build([row(1), row(2), row(3)], gl); assert.deepEqual(r.built.map(x => x[0]), [row(1).name, row(3).name]); assert.deepEqual(r.bad, [row(2).name]); assert.equal(live.size, 0)
  let n = 0; assert.equal((await build([row(1), row(3)], gl, {stop: () => n++ > 0})).built.length, 1)
})
test("the visit says what was built ahead, and the station takes that", async () => {
  const worker = {sent: [], postMessage(x) { this.sent.push(x) }, told: {asked: 2, built: [["a923a966", 310], ["853e5bdb", 240]], bad: [], ended: 1712.4}}, p = page({worker}); p.a.enough(); p.a.rest(); p.a.rest()
  assert.deepEqual(worker.sent, ["enough"]); assert.deepEqual(p.said, [["ahead", {asked: 2, built: [[0xa923a966, 310], [0x853e5bdb, 240]], ended: 1712, bad: 0}]])
  assert.ok(pieceOk({v: 1, n: 0, phone: "0".repeat(16), visit: "0".repeat(16), events: [[1, ...p.said[0]]]}))
})
test("early.js starts the worker only where something was remembered, and never without storage or for WebGPU", () => {
  const run = (kept, search = "?sea=new") => { const made = [], window = {}; runInNewContext(readFileSync("public/sea/early.js", "utf8"), {document: {head: {append() {}}, createElement: () => ({}), getElementById: () => null}, Object, URLSearchParams, location: {search}, window, performance, localStorage: kept === "none" ? undefined : {getItem: k => k === FLAG ? kept : null}, Worker: class { constructor(...x) { made.push(x) } }}); return made.length }
  assert.equal(run("1"), 1); assert.equal(run(null), 0); assert.equal(run("none"), 0); assert.equal(run("1", "?sea=new&gpu=1"), 0)
})

test("replayed visits retain the costly forms and shadows despite one return-from-background burst", async () => {
  const form = (name, ms, at, pair) => ({...row(parseInt(name, 16) % 100, ms, at), name, ...(pair ? {pair} : {})})
  const garden = ["aaaa0001", "aaaa0002"], plants = "aaaa0003", dust = "aaaa0004", portal = "0f0a7a10"
  const pair = [...garden].sort().join(":")
  const dear = [form(garden[0], 350, 10, pair), form(garden[1], 19, 10, pair), form(plants, 448, 20), form(dust, 452, 30), form(portal, 700, 40)]
  const late = Array.from({length: 10}, (_, i) => form((0xabc00000+i).toString(16), 150+i*8, 50+i))
  const first = after([], {used: new Set([...dear, ...late].map(x => x.name)), slow: [...dear, ...late]})
  // The recorded worker made these expensive page links cheap on visit two.
  const built = [[garden[0], 307], [garden[1], 13], [plants, 29], [dust, 26]]
  const cheap = ["c4bed470", "461c840c", "29be55a3", "2218e7c7"].map((n,i) => form(n, 150+i*5, i+1))
  const second = after(first, {used: new Set([...dear, ...cheap].map(x => x.name)), slow: [form(portal, 611, 40), ...cheap], built})
  const third = choose(second).map(x => x.name)
  for (const name of [...garden, plants, dust, portal]) assert.ok(third.includes(name), name)
  const next = after(second, {used: new Set(dear.map(x => x.name)), slow: [form(plants,233,20), form(dust,267,30), form(portal,450,40)]})
  for (const name of [...garden, plants, dust, portal]) assert.ok(choose(next).some(x => x.name === name), name)
  // Visit four started a worker but had no completion receipt by rest.
  const fourth = page({store:shelf(next), worker:{postMessage(){}}}); fourth.a.enough(); fourth.a.rest(); await fourth.flush()
  assert.equal(fourth.said[0][1].reason, "not_reported_at_rest")
})

test("bad text is dropped even when the page writes it back as slow", () => {
  const x = row(1)
  assert.equal(after([x], {used:new Set([x.name]), slow:[x], bad:[x.name]}).length, 0)
})

test("a failed read never overwrites the list and a thrown extension is harmless", async () => {
  let writes = 0
  const p = page({store: {read:async () => {throw Error("failed")}, write:async () => {writes++}}})
  p.a.enough()
  assert.doesNotThrow(() => p.a.waited(400, [program(9)], {getExtension(){throw Error("gone")}}))
  p.a.waited(400, [program(9)], card()); p.a.rest(); await p.flush()
  assert.equal(writes, 0)
})

test("worker started without a usable reply still emits exactly one ahead event", () => {
  for (const told of [undefined, {asked:2, built:null, ended:3, bad:null}]) {
    const p = page({worker:{told, postMessage(){}}})
    p.a.enough(); p.a.rest(); p.a.rest()
    assert.equal(p.said.length, 1)
    assert.equal(p.said[0][0], "ahead")
    assert.equal(typeof p.said[0][1].reason, "string"); assert.ok(pieceOk({v: 1, n: 0, phone: "0".repeat(16), visit: "0".repeat(16), events: [[1,...p.said[0]]]}))
  }
})

test("program text and name are read only once", () => {
  let reads = 0
  const a = page(), gl = {...card(), getShaderSource(s){reads++;return s}}, p = program(12)
  a.a.enough(); a.a.waited(400,[p],gl); a.a.waited(450,[p],gl)
  assert.equal(reads, 2)
})

test("the cap counts paired programs once, preserving each pair whole", () => {
  const list = Array.from({length:7}, (_,i) => [row(2*i+1,20,i), row(2*i+2,20,i)]).flatMap(rows => {
    const pair = rows.map(x=>x.name).sort().join(":")
    return rows.map(x=>({...x,pair}))
  })
  const chosen = choose(list)
  assert.equal(chosen.length, 2*MOST)
  for (const x of chosen) assert.equal(chosen.filter(y=>y.pair===x.pair).length, 2)
  assert.ok(choose([row(1,BUDGET/2+1)]).length===0)
})

test("elapsed time and a link's estimate prevent beginning another link", async () => {
  let now = 0, links = 0
  const gl = {VERTEX_SHADER:1, FRAGMENT_SHADER:2, LINK_STATUS:3, isContextLost:()=>false, createProgram:()=>({}), createShader:()=>({}), shaderSource(){}, compileShader(){}, attachShader(){}, linkProgram(){links++;now+=1000}, getProgramParameter:()=>true, deleteProgram(){}, deleteShader(){}}
  const result = await build([row(1,400),row(2,600)],gl,{clock:()=>now,breathe:async()=>{}})
  assert.equal(links, 1)
  assert.equal(result.built.length,1)
})

test("an empty finished worker reports its reason, and a later rest does not duplicate it", () => {
  const p = page({worker:{postMessage(){},told:{asked:0,built:[],bad:[],ended:12,reason:"nothing_chosen"}}})
  p.a.enough(); p.a.rest(); p.a.rest()
  assert.deepEqual(p.said,[["ahead",{asked:0,built:[],bad:0,ended:12,reason:"nothing_chosen"}]])
})

test("legacy rows learn their pair from a fast link without losing the expensive wait", async () => {
  const old = [row(8,300),row(9,200)].map((x,i)=>({...x,name:nameOf(text("v"+(i+8)),text("f"+(i+8)))}))
  const p=page({store:shelf(old)})
  p.a.enough();p.a.waited(5,[program(8),program(9)],card());p.a.rest();await p.flush()
  assert.equal(p.store.list.length,2)
  assert.equal(p.store.list[0].pair,p.store.list[1].pair)
  assert.equal(p.store.list.reduce((n,x)=>n+x.ms,0),500)
})

test("the actual worker posts one receipt for empty, stopped and missing-context visits", async () => {
  const source = readFileSync("public/sea/ahead.js","utf8").replace(/\bexport /g,"")
  const run = async (list, stop) => {
    const sent = []; let closed
    const done = new Promise(resolve => { closed = resolve })
    class Scope {}
    const db = {close(){}, transaction(){const t={objectStore:()=>({get:()=>({result:list})})};queueMicrotask(()=>t.oncomplete());return t}}
    const indexedDB = {open(){const q={result:db};queueMicrotask(()=>q.onsuccess());return q}}
    const ctx = {WorkerGlobalScope:Scope,self:new Scope(),onmessage:null,indexedDB,postMessage:x=>sent.push(x),close:closed,performance:{timeOrigin:1000,now:()=>0},OffscreenCanvas:class{getContext(){return null}}}
    runInNewContext(source,ctx); if(stop) ctx.onmessage(); await done
    assert.equal(sent.length,1)
    return sent[0]
  }
  for (const [list,stop,reason,asked] of [[[],false,"nothing_chosen",0],[[row(1)],true,"stopped_before_build",1],[[row(1)],false,"no_context",1]]) {
    const receipt=await run(list,stop)
    assert.equal(receipt.reason,reason);assert.equal(receipt.asked,asked);assert.equal(receipt.built.length,0)
  }
})

test("two tabs merge current hints and count each visit only once", async () => {
  const old = {...row(200), name:nameOf(text("v200"),text("f200"))}, store=shelf([old])
  const a=page({store}), b=page({store})
  a.a.enough(); a.a.waited(5,[program(200)],card()); a.a.rest(); await a.flush()
  b.a.enough(); b.a.waited(5,[program(200)],card()); b.a.waited(400,[program(201)],card()); b.a.rest(); await b.flush()
  a.a.waited(400,[program(202)],card()); await a.flush()
  assert.deepEqual(new Set(store.list.map(x=>x.f)),new Set([text("f200"),text("f201"),text("f202")]))
  assert.equal(store.list.find(x=>x.name===old.name).visits,3,"A's second save is not a new visit")
})

test("a late first use is counted once, and another save does not age an unused row twice", async () => {
  const old={...row(203),name:nameOf(text("v203"),text("f203"))}, never=row(204), store=shelf([old,never])
  const a=page({store}); a.a.enough(); a.a.rest(); await a.flush()
  assert.equal(store.list.find(x=>x.name===old.name).missed,1)
  a.a.waited(400,[program(203)],card()); await a.flush()
  assert.equal(store.list.find(x=>x.name===old.name).missed,0)
  assert.equal(store.list.find(x=>x.name===old.name).visits,2)
  a.a.waited(400,[program(205)],card()); await a.flush()
  assert.equal(store.list.find(x=>x.name===old.name).visits,2)
  assert.equal(store.list.find(x=>x.name===never.name).missed,1)
})

test("disk update writes synchronously in the same readwrite transaction; failed read never puts", async () => {
  const source=readFileSync("public/sea/ahead.js","utf8").replace(/\bexport /g,"")+"\ndisk"
  let current=[row(210)], puts=0, transactions=0, failed=false
  const db={close(){},transaction(_name,mode){
    assert.equal(mode,"readwrite"); transactions++
    let active=false
    const t={error:null,abort(){this.onabort?.()},objectStore(){return {
      get(){const q={result:current};queueMicrotask(()=>{
        if(failed){t.error=Error("read failed");t.onabort();return}
        active=true;q.onsuccess();active=false;queueMicrotask(()=>t.oncomplete())
      });return q},
      put(value){assert.ok(active,"put must run inside read success");puts++;current=value}
    }}}
    return t
  }}
  const indexedDB={open(){const q={result:db};queueMicrotask(()=>q.onsuccess());return q}}
  const disk=runInNewContext(source,{indexedDB})
  await disk.update(list=>[...list,row(211)])
  assert.equal(puts,1);assert.equal(transactions,1);assert.equal(current.length,2)
  failed=true;await assert.rejects(disk.update(()=>[]),/read failed/)
  assert.equal(puts,1);assert.equal(current.length,2)
})

test("other late hints do not modify an already counted visit at the visit cap", async () => {
  const prior={...row(212), name:nameOf(text("v212"),text("f212")), visits:3}, p=page({store:shelf([prior])})
  p.a.enough();p.a.waited(5,[program(212)],card());p.a.rest();await p.flush()
  assert.equal(p.store.list.find(x=>x.name===prior.name).visits,4)
  p.a.waited(400,[program(213)],card());await p.flush()
  assert.equal(p.store.list.find(x=>x.name===prior.name).visits,4)
})

test("a shader that the sea has given up takes no time from one that it needs", () => {
  const waits = {aaaa0001: 260, aaaa0002: 109, aaaa0003: 448, aaaa0004: 452, aaaa0005: 150, f66cfdf3: 700, "71c85901": 452}, list = Object.entries(waits).map(([name, ms], i) => ({...row(300 + i, ms, i), name})) // what a real phone had waited for by Dec 31. Invented names for what is needed: the real ones change with every release
  assert.deepEqual(new Set(choose(list).map(x => x.name)), new Set(["aaaa0001", "aaaa0002", "aaaa0003", "aaaa0004", "aaaa0005"]))
  const kept = readFileSync("scripts/sea-texts.json", "utf8"); for (const name of GONE) assert.ok(!kept.includes(name), name + " is in use")
})
