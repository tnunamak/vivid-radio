// No far world may stop the picture while it is made (public/sea/night-stage-guest.js): it is made in pieces, and a picture waits for a few thousandths of a second at most.
import assert from "node:assert/strict"
import test from "node:test"
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {basename, join} from "node:path"
import {first} from "./night/first.mjs"
import {HERE, THREE, paper, pieces, worldOf} from "./night/made.mjs"
import {pows, worlds} from "./night/pows.mjs"
const {createUploads, UPLOAD_LIMIT} = await worldOf(HERE, "pieces"), {createGuest} = await worldOf(HERE, "stage-guest"), {WORLDS} = await worldOf(HERE, "stage"), PHONE = {name: "phone", detail: .55}, pause = () => new Promise(setImmediate)

const guestOf = async (t, create) => { let clock = 0; t.mock.method(performance, "now", () => clock); const guest = createGuest({THREE, renderer: paper(), post: {scene: null}, quality: {detail: .55}}, {name: "trial", load: async () => ({create})}, {seed: 1, release: 37.5, likeTarget: () => null, whole: {w: 412, h: 892}})
  await pause(); return {guest, work(ms) { clock += ms }} }
test("a picture makes pieces as long as another one still fits, and always one", async t => {
  for (const [ms, most] of [[.1, 30], [1, 2], [1.4, 2], [2, 1], [50, 1]]) {
    let n = 0; const it = await guestOf(t, function* () { for (;;) { it.work(ms); n++; yield } }); while (!n) it.guest.prepare(); n = 0
    it.guest.prepare(); assert.ok(n >= 1 && n <= most && n * ms <= Math.max(3, ms) + 1e-9, `${n} pieces of ${ms} ms in one picture`); it.guest.dispose(); t.mock.restoreAll()
  }
})
test("a world that waits for the card is asked once a picture", async t => {
  let n = 0; const it = await guestOf(t, function* () { for (;;) { n++; yield false } }); while (!n) it.guest.prepare(); n = 0; it.guest.prepare(); assert.equal(n, 1); it.guest.dispose()
})
test("what a world has drawn with is freed if it is stopped, and is its own once it is made", async t => {
  const freed = [], thing = name => ({dispose() { freed.push(name) }}), made = new Set(); let on = true
  const world = () => ({scene: new THREE.Scene(), eye: new THREE.PerspectiveCamera(), step() {}, dispose() { freed.push("world") }}), create = function* ({kept}) { kept.push(thing("target")); yield; while (on) yield false; made.add(1); return world() }
  let it = await guestOf(t, create); for (let i = 0; i < 20; i++) it.guest.prepare(); assert.equal(it.guest.state, "making"); it.guest.dispose(); assert.deepEqual(freed, ["target"]); t.mock.restoreAll()
  on = false; freed.length = 0; it = await guestOf(t, create); while (it.guest.state !== "building") it.guest.prepare(); it.guest.dispose(); assert.deepEqual(freed, ["world"])
})
test("a world that breaks in a later piece has failed, and its sea is not troubled", async t => {
  const {warn} = console; console.warn = () => {}; try { let freed = 0; const it = await guestOf(t, function* () { try { yield; throw Error("broken on purpose") } finally { freed++ } }); for (let i = 0; i < 40; i++) it.guest.prepare(); assert.equal(it.guest.failed, true); assert.equal(freed, 1); it.guest.dispose(); assert.equal(freed, 1) } finally { console.warn = warn }
})

// How long the longest piece of each world is, in calm thousandths of a second (made.mjs: the thread's own time, in units of a fixed piece of work, the least of several fresh processes).
// STILL: a world with a limit of its own. There is none any more, and a new world does not belong here: it is made in pieces.
const LIMIT = 4, STILL = {}
const pictures = (ms, slow) => { let all = 1, n = 0, spent = 0; for (const one of ms) { if (n && spent + spent / n >= 3) { all++; n = spent = 0 } n++; spent += one * slow } return all } // as the guest shares them out
test("no world is longer than four thousandths of a second in one piece", async () => {
  const names = WORLDS.map(w => w.name), left = [...names], wrong = [], lane = async () => { for (let name; (name = left.shift());) { const most = STILL[name] ?? LIMIT; let p = await pieces(name, PHONE); if (p.longest >= most && p.longest < most * 1.5) p = await pieces(name, PHONE, {times: 9}) /* was it the world or the neighbours? */
    if (pictures(p.ms, 8) > 450) wrong.push(`${name}: a phone eight times as slow needs ${pictures(p.ms, 8)} pictures to make it. Thirty a second are 15 s, and there are some twenty`)
    if (p.longest >= most) wrong.push(`${name}: piece ${p.at} of ${p.count}${p.label ? ` (${p.label})` : ""} takes ${p.longest.toFixed(1)} ms, ${most} is the most`); else if (name in STILL && p.longest < LIMIT * .8) wrong.push(`${name} is in pieces now: take it out of the list`) } }
  await Promise.all(Array.from({length: 6}, lane)); assert.deepEqual(wrong, []); assert.deepEqual(Object.keys(STILL).filter(n => !names.includes(n)), [])
})

// What the card is given in one picture while a world is made ready: counted, not timed (first.mjs), so it is the same on any PC. A shader that somebody waits for stops the picture as long as the card
// takes to build it: there is no right number of those but none (night-pieces.js, built). Bytes only take their time: the limits stand a little above what all but a few worlds need. These lists only get shorter too.
const KB = 1024, GIVEN = {waited: 0, points: 1200 * KB, pictures: 700 * KB}
const MORE = {waited: {}, points: {}, pictures: {}}
test("no world gives the card too much in one picture, and none waits for a shader", async () => {
  const wrong = []; for (const {name} of WORLDS) { const rows = await first(name); for (const k in GIVEN) { const most = Math.max(...rows.map(r => r[k])), may = MORE[k][name] ?? GIVEN[k]
    if (most > may) wrong.push(`${name}: ${most} ${k === "waited" ? "shaders waited for" : `bytes of ${k}`} in one picture, ${may} is the most`); else if (name in MORE[k] && most <= GIVEN[k]) wrong.push(`${name} needs no more than others now: take it out of the list (${k})`) } }
  assert.deepEqual(wrong, [])
})
test("the count sees a shader that is waited for, and points and pictures by the byte", async () => {
  const load = drawsAtOnce => async () => ({create({THREE, renderer}) { const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(), map = new THREE.DataTexture(new Uint8Array(64 * 64 * 4), 64, 64), g = new THREE.BufferGeometry(), own = new THREE.Scene(), target = new THREE.WebGLRenderTarget(8, 8); map.needsUpdate = true
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3000), 3)); const mesh = frag => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: {uMap: {value: map}}, fragmentShader: frag})); m.frustumCulled = false; return m }
    scene.add(mesh("uniform sampler2D uMap; void main(){ gl_FragColor=texture2D(uMap,vec2(.5)); }")); own.add(mesh("void main(){ gl_FragColor=vec4(1.); }")); if (drawsAtOnce) { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(own, eye); renderer.setRenderTarget(was) } return {scene, eye, step() {}} }})
  const all = (rows, k) => rows.reduce((s, r) => s + r[k], 0), good = await first("trial", load(false)), bad = await first("trial", load(true)); assert.equal(all(good, "waited"), 0); assert.equal(all(bad, "waited"), 1); assert.ok(all(good, "points") >= 12000 && all(good, "points") < 24000, `${all(good, "points")} bytes`); assert.equal(Math.max(...good.map(r => r.pictures)), 64 * 64 * 4)
})
test("the measure sees a long piece, and sees that the same work in pieces is short", async () => {
  const root = mkdtempSync(join(tmpdir(), "night-pieces-")), work = "let s = 0; const some = n => { for (let i = 0; i < n; i++) s += Math.sqrt(i + s) }"
  try { mkdirSync(join(root, "public/sea"), {recursive: true}); for (const [name, body] of [["long", "some(9e6)"], ["short", "for (let i = 0; i < 90; i++) { some(1e5); yield }"]]) writeFileSync(join(root, `public/sea/night-${name}.js`), `${work}\nexport function* create() { yield; ${body}; return {} }`)
    const long = await pieces("long", PHONE, {root}), short = await pieces("short", PHONE, {root}); assert.ok(long.longest > LIMIT, `${long.longest} ms`); assert.ok(short.longest < LIMIT / 2, `${short.longest} ms`) } finally { rmSync(root, {recursive: true}) }
})

test("no shader takes a power of something that may be below zero", () => { // undefined in GLSL: a phone may draw it black or white
  const found = text => pows(text).map(p => p.base)
  assert.deepEqual(found("a=pow((x-.94)/.085,2.); b=pow(.5+.5*sin(q),3.); c=pow(max(a.x,.2)-1.,2.); d=pow(clamp(x,-1.,1.),2.);"), ["(x-.94)/.085", ".5+.5*sin(q)", "max(a.x,.2)-1.", "clamp(x,-1.,1.)"])
  assert.deepEqual(found("a=pow(max(x,0.),2.); b=pow(abs(x)/2.2,2.); c=pow(.56,f); d=pow(clamp(x,0.,1.),.5); e=Math.pow(x,2);"), [])
  assert.deepEqual(worlds().flatMap(f => pows(readFileSync(f, "utf8")).map(p => `${basename(f)}:${p.line} pow(${p.base}`)), [], "node scripts/night/pows.mjs --write")
})

test("a large buffer or texture is allocated once and populated in exact bounded slices, with GL state restored", () => {
  const A = 1, E = 2, C = 3, T = 4, B = 5, EB = 6, CB = 7, TB = 8, AL = 9, FL = 10, PM = 11, CS = 12, PB = 13, PBB = 14, ROW = 15, SR = 16, SP = 17
  const a = {}, b = {}, texture = {}, sentinel = {}, memory = new Map(), tex = new Uint8Array(1024 * 512 * 4), state = new Map([[B,a],[EB,b],[CB,sentinel],[TB,texture],[AL,4],[FL,false],[PM,false],[CS,0],[PBB,null],[ROW,0],[SR,0],[SP,0]])
  let bytes = 0, writes = 0, mips = 0, lost = false, allocs = 0
  const key = k => ({[A]:B,[E]:EB,[C]:CB,[PB]:PBB})[k]
  const gl = {ARRAY_BUFFER:A,ELEMENT_ARRAY_BUFFER:E,COPY_WRITE_BUFFER:C,TEXTURE_2D:T,ARRAY_BUFFER_BINDING:B,ELEMENT_ARRAY_BUFFER_BINDING:EB,COPY_WRITE_BUFFER_BINDING:CB,TEXTURE_BINDING_2D:TB,UNPACK_ALIGNMENT:AL,UNPACK_FLIP_Y_WEBGL:FL,UNPACK_PREMULTIPLY_ALPHA_WEBGL:PM,UNPACK_COLORSPACE_CONVERSION_WEBGL:CS,PIXEL_UNPACK_BUFFER:PB,PIXEL_UNPACK_BUFFER_BINDING:PBB,UNPACK_ROW_LENGTH:ROW,UNPACK_SKIP_ROWS:SR,UNPACK_SKIP_PIXELS:SP,
    getParameter(k){return state.get(k)}, isContextLost(){return lost},bindBuffer(k,v){state.set(key(k),v)},bindTexture(k,v){state.set(TB,v)},pixelStorei(k,v){state.set(k,v)},
    bufferData(k,size){assert.equal(typeof size,"number");allocs++;memory.set(state.get(key(k)),new Uint8Array(size))},
    bufferSubData(k,at,data,from=0,count=data.length-from){const d=new Uint8Array(data.buffer,data.byteOffset+from*data.BYTES_PER_ELEMENT,count*data.BYTES_PER_ELEMENT);memory.get(state.get(key(k))).set(d,at);bytes+=d.length;writes++},
    texSubImage2D(k,level,x,y,w,h,fmt,type,data){assert.equal(state.get(TB),texture);assert.equal(state.get(AL),4);tex.set(data,4*w*y);bytes+=data.byteLength;writes++},
    generateMipmap(){assert.equal(state.get(TB),texture);mips++}}
  const upload = createUploads({getContext:()=>gl}), data = Uint8Array.from({length:UPLOAD_LIMIT*2+37},(_,i)=>i%251), index = Uint16Array.from({length:UPLOAD_LIMIT/2+21},(_,i)=>i%65535), pixels = Uint8Array.from({length:tex.length},(_,i)=>(i*7)%251), before=gl.bufferData
  upload.capture(()=>{gl.bufferData(A,data,0);gl.bufferData(E,index,0);gl.texSubImage2D(T,0,0,0,1024,512,0,0,pixels);gl.generateMipmap(T)})
  assert.equal(gl.bufferData,before);assert.equal(allocs,2);assert.equal(bytes,0);assert.equal(mips,0)
  state.set(TB,sentinel);state.set(AL,1)
  while(upload.pending){const n=bytes,c=writes;upload.next();assert.ok(bytes-n<=UPLOAD_LIMIT);assert.ok(writes-c<=1);assert.equal(state.get(CB),sentinel);assert.equal(state.get(TB),sentinel);assert.equal(state.get(AL),1)}
  assert.deepEqual(memory.get(a),data);assert.deepEqual(memory.get(b),new Uint8Array(index.buffer));assert.deepEqual(tex,pixels);assert.equal(bytes,data.byteLength+index.byteLength+pixels.byteLength);assert.equal(mips,1)
  upload.capture(()=>gl.bufferData(A,data,0));upload.next();const stopped=bytes;upload.dispose();assert.equal(upload.pending,false);assert.throws(()=>upload.next());assert.equal(bytes,stopped)
  const next=createUploads({getContext:()=>gl});next.capture(()=>gl.bufferData(A,data,0));lost=true;assert.throws(()=>next.next(),/context lost/);assert.equal(next.pending,false);assert.equal(bytes,stopped)
})
test("the first real picture does not send a warmed large static buffer or texture again", async () => {
  const geometryBytes=450000*4, textureBytes=1024*512*4
  const load=async()=>({create({THREE}){const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(),g=new THREE.BufferGeometry(),map=new THREE.DataTexture(new Uint8Array(textureBytes),1024,512);map.needsUpdate=true;g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(450000),3));const m=new THREE.ShaderMaterial({uniforms:{uMap:{value:map}},fragmentShader:"uniform sampler2D uMap; void main(){gl_FragColor=texture2D(uMap,vec2(.5));}"}),mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;scene.add(mesh);return {scene,eye,step(){},dispose(){g.dispose();m.dispose();map.dispose()}}}})
  const rows=await first("large",load),sum=k=>rows.reduce((s,r)=>s+r[k],0)
  assert.ok(rows.every(r=>r.points<=UPLOAD_LIMIT&&r.pictures<=UPLOAD_LIMIT))
  assert.ok(sum("points")>=geometryBytes&&sum("points")<geometryBytes+16384)
  assert.equal(sum("pictures"),textureBytes)
  assert.ok(rows.filter(r=>r.state==="trying").every(r=>r.points===0&&r.pictures===0),"the actual first draw uploaded data again")
})

test("canvas rows retain orientation and WebGL unpack state, including mipmap after the last strip", t => {
  const W=1024,H=400, data=Uint8Array.from({length:W*H*4},(_,i)=>(Math.floor(i/(W*4))*3+i%7)%251), rendered=new Uint8Array(data.length)
  const image={width:W,height:H,data,getContext(){return {getContextAttributes:()=>({colorSpace:"srgb"})}}}, texture={}, other={}, state=new Map([[1,texture],[2,true],[3,4],[4,false],[5,0]]), calls=[]
  const gl={ARRAY_BUFFER:99,TEXTURE_2D:77,TEXTURE_BINDING_2D:1,UNPACK_FLIP_Y_WEBGL:2,UNPACK_ALIGNMENT:3,UNPACK_PREMULTIPLY_ALPHA_WEBGL:4,UNPACK_COLORSPACE_CONVERSION_WEBGL:5,getParameter:k=>state.get(k),bindTexture:(k,v)=>state.set(1,v),pixelStorei:(k,v)=>state.set(k,v),
    bufferData(){}, bufferSubData(){},texSubImage2D(k,level,x,y,format,type,tile){assert.equal(state.get(1),texture);assert.equal(state.get(2),true);calls.push(tile.width*tile.height*4);for(let j=0;j<tile.height;j++){const from=(tile.height-1-j)*W*4;rendered.set(tile.data.subarray(from,from+W*4),(y+j)*W*4)}},generateMipmap(){calls.push("mip")}}
  t.mock.method(document,"createElement",()=>{const tile={width:0,height:0,data:null,getContext(){return {drawImage(source,x,y,w,h){tile.data=source.data.slice(y*w*4,(y+h)*w*4)}}}};return tile})
  const upload=createUploads({getContext:()=>gl});upload.capture(()=>{gl.texSubImage2D(77,0,0,0,0,0,image);gl.generateMipmap(77)})
  state.set(1,other);state.set(2,false);while(upload.pending){const n=calls.length;upload.next();assert.equal(calls.length,n+1);assert.equal(state.get(1),other);assert.equal(state.get(2),false)}
  assert.equal(calls.at(-1),"mip");assert.ok(calls.slice(0,-1).every(n=>n<=UPLOAD_LIMIT));assert.equal(calls.slice(0,-1).reduce((a,b)=>a+b,0),data.length)
  for(let j=0;j<H;j++)assert.deepEqual(rendered.subarray(j*W*4,(j+1)*W*4),data.subarray((H-1-j)*W*4,(H-j)*W*4))
})
test("a world which bakes a picture while making waits for its staged uploads", async () => {
  const {built}=await worldOf(HERE,"pieces"),size=1024*512*4
  const load=async()=>({*create({THREE,renderer,kept}){const scene=new THREE.Scene(),own=new THREE.Scene(),eye=new THREE.PerspectiveCamera(),g=new THREE.BufferGeometry(),tex=new THREE.DataTexture(new Uint8Array(size),1024,512),target=new THREE.WebGLRenderTarget(32,32);tex.needsUpdate=true;g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(450000),3));const mat=new THREE.ShaderMaterial({uniforms:{uMap:{value:tex}},fragmentShader:"uniform sampler2D uMap;void main(){gl_FragColor=texture2D(uMap,vec2(.5));}"}),o=new THREE.Mesh(g,mat);o.frustumCulled=false;own.add(o);kept.push(g,mat,tex,target);yield* built(renderer,own,eye,target);const was=renderer.getRenderTarget();renderer.setRenderTarget(target);renderer.render(own,eye);renderer.setRenderTarget(was);scene.add(o);return{scene,eye,step(){},dispose(){g.dispose();mat.dispose();tex.dispose();target.dispose()}}}})
  const rows=await first("bake",load);assert.ok(rows.every(r=>r.points<=UPLOAD_LIMIT&&r.pictures<=UPLOAD_LIMIT));assert.equal(rows.reduce((a,r)=>a+r.pictures,0),size);assert.equal(rows.reduce((a,r)=>a+r.waited,0),0)
})
