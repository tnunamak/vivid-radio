import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"

const create=runInNewContext(readFileSync("public/flock.js","utf8")+";createFlockMotion")
const zero={x:0,y:0,z:0}, far={x:0,y:0,z:100}
const tick=1/60
function run(m,{leader=far,visitor=far,origin=zero,dt=tick,speed=zero}={}){
  m.step(0,0,dt,origin,leader,speed,visitor,0)
}
function point(m,i){
  const [x,y,z]=m.centers.subarray(i*4,i*4+3)
  return {x,y,z}
}
function delta(a,b,i){
  const p=point(a,i), q=point(b,i)
  return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
}
const rest=create()
run(rest)

test("a pass banks the nearest group, travels beyond contact, then dies away",()=>{
  const m=create(), leader=point(rest,30)
  const centers=m.centers, headings=m.headings
  let peakBank=0
  for(let i=0;i<15;i++){
    run(m,{leader})
    peakBank=Math.max(peakBank,m.headings[30*4+3])
  }
  assert.ok(delta(m,rest,30)>1 && peakBank>.9)
  const outside=45
  assert.ok(delta(m,rest,outside)<.001)
  for(let i=0;i<15;i++)run(m)
  assert.ok(delta(m,rest,30)>.3)
  for(let i=0;i<30;i++)run(m)
  assert.ok(delta(m,rest,outside)>.05)
  assert.equal(delta(m,rest,90),0)
  for(let i=0;i<300;i++)run(m)
  assert.ok(delta(m,rest,30)<.001)
  assert.equal(m.centers,centers)
  assert.equal(m.headings,headings)
})

test("a passing whale has a wider reach and a return visit finds a fresh cell",()=>{
  const m=create(), p=point(rest,30), visitor={...p,y:p.y+6}
  for(let i=0;i<30;i++)run(m,{visitor})
  assert.ok(delta(m,rest,30)>.2)
  run(m,{origin:{...zero,x:54}})
  assert.deepEqual(m.centers,rest.centers)
  run(m)
  assert.deepEqual(m.headings,rest.headings)
})

test("translation within a cell preserves world positions and reduced motion clears the wake",()=>{
  const m=create(), n=create(), leader=point(rest,30)
  for(let i=0;i<30;i++){
    run(m,{leader})
    run(n,{leader:{...leader,x:leader.x-2},origin:{...zero,x:2}})
  }
  assert.ok(Math.abs(point(m,30).x-point(n,30).x-2)<1e-5)
  assert.deepEqual(m.headings,n.headings)
  run(m,{dt:0,leader})
  assert.deepEqual(m.centers,rest.centers)
  assert.deepEqual(m.headings,rest.headings)
})
