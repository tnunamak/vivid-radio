import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"
const hooks=registerHooks({resolve:(name,from,next)=>next(name==="/vendor/three-160.module.js"?"three":name,from)})
const {createFar}=await import("../public/sea/surface.js"), {createWater}=await import("../public/sea/water.js"), {createFlights,createCrossing}=await import("../public/sea/garden-between.js"), drive=await import("../public/sea/far-beat.js");hooks.deregister()
const dt=1/60
function run(reduced=false,quiet=false){
 const water=createWater(), far=createFar(water,7,{name:"phone"},{compile(){}},false,undefined,reduced), play=drive.createDistanceStroke?.(reduced), flight=createFlights(THREE,{shared:{},glsl:"",skin:""}), cross=createCrossing(THREE,{shared:{},glsl:"",skin:""}), w={x:0,y:0,z:0,R:30,seed:7},rows=[]
 water.cues=[{t:3.8,size:1}]
 try{for(let n=1;n<=600;n++){const t=n*dt,m={beat:[36,91,163].includes(n),hitKick:[36,91,163].includes(n)?1:0,hitSnare:[57,124,191].includes(n)?1:0,level:quiet?.05:.9,release:0};if(n===80){m.hitKick=NaN;m.hitSnare=Infinity;m.level=NaN}
  far.step?.(t,dt,m);const a=play?.step(t,dt,m,water.cues)??[0,0,0];flight.step([w],dt,()=>[1,1,1],a);cross.step?.(a)
  for(const v of [far.uniforms.uFarStroke?.value,flight.mesh.material.uniforms.uFlightStroke?.value,cross.own.uCrossStroke?.value])assert.deepEqual([...v??[0,0,0]],[...a]);rows.push([...a])
 }
 assert.equal(flight.mesh.geometry.instanceCount*flight.mesh.geometry.index.count/3,1152);assert.equal(cross.object.children.reduce((sum,o)=>sum+o.geometry.instanceCount*o.geometry.index.count/3,0),19584);return rows
 }finally{flight.dispose();cross.dispose();far.dispose()}
}
test("each distinct drum moves the distant forms and the release opens them further",()=>{const rows=run(), quiet=run(false,true),reduced=run(true),peak=(r,n,i)=>Math.max(...r.slice(n-1,n+6).map(x=>x[i]))
 for(const n of [36,91,163])assert.ok(peak(rows,n,0)>.45);for(const n of [57,124,191])assert.ok(peak(rows,n,1)>.45)
 assert.equal(rows[34][0],0);assert.equal(rows[35][1],0);assert.ok(rows.slice(0,227).every(x=>x[2]===0));assert.ok(Math.max(...rows.slice(227,285).map(x=>x[2]))>.45)
 assert.ok(rows.every(r=>r.every(Number.isFinite)));assert.ok(rows.at(-1)[2]<.02);assert.ok(peak(quiet,36,0)<peak(rows,36,0)*.35);assert.ok(reduced.every(x=>x.every(v=>v===0)))
})
test("bad carrier samples never poison the far list",()=>{const f=drive.createFarBeat();f.listen((_,o)=>Object.assign(o,{mass:Infinity,sing:NaN}));assert.ok([...f.list].every(Number.isFinite));f.listen((late,o)=>Object.assign(o,{mass:late<.5?1:.1,sing:.2}));assert.ok([...f.list].every(Number.isFinite))})
