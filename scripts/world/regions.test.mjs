import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {Vector3,Quaternion,Euler,MathUtils} from "three"

const create=runInNewContext(readFileSync("public/pilot.js","utf8")+";createPilot")
const math={Vector3,Quaternion,Euler,MathUtils}
const controls=()=>({axis:new Vector3(),aim:new Quaternion(),sprint:false,thrust:1,radius:1})
const fresh=()=>create(math)
const zero=n=>n+0
// Site 0 anchor (the orrery) is (3.6,10.4,-27); a cell step is (112,112,208).
const at=(f,[a,b,c],t=5)=>{
  f.origin.set(3.6+112*a,10.4+112*b,-27+208*c)
  f.step(t,0,0,controls(),false)
  return f
}
const view=f=>[...f.sites].filter(s=>s.active).map(s=>({i:s.i,p:s.position.toArray(),scale:s.scale,
  yaw:s.yaw,roll:s.roll,cell:[s.cellX,s.cellY,s.cellZ].map(zero),variation:s.variation}))
const home=[0,0,0]
const ring=[home,[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[1,1,-1]]

test("each active site reports its region and a variation in [0,1)",()=>{
  for(const cell of ring){
    const f=at(fresh(),cell)
    assert.ok(f.sites.some(s=>s.active))
    for(const s of f.sites.filter(s=>s.active)){
      const want=[Math.round((f.stagedOrigin.x-s.x)/112),Math.round((f.stagedOrigin.y-s.y)/112),
        Math.round((f.stagedOrigin.z-s.z)/208)].map(zero)
      assert.deepEqual([s.cellX,s.cellY,s.cellZ].map(zero),want,`site ${s.i} at ${cell}`)
      assert.ok(Number.isFinite(s.variation) && s.variation>=0 && s.variation<1,`site ${s.i} variation`)
    }
  }
})

test("cells revisited in any order give identical sites at the same time",()=>{
  const walker=fresh(), seen=new Map()
  for(const cell of [...ring,home])seen.set(cell.join(),view(at(walker,cell)))
  for(const cell of [...ring].reverse())
    assert.deepEqual(view(at(fresh(),cell)),seen.get(cell.join()),`cell ${cell}`)
  assert.deepEqual(view(at(walker,home)),view(at(fresh(),home)))
})

test("the orrery differs in every neighboring cell, including ones the old id aliased",()=>{
  const cells=[...ring,[0,59,-677]]
  const orrery=cell=>view(at(fresh(),cell)).find(s=>s.i===0)
  const found=cells.map(orrery)
  assert.ok(found.every(Boolean))
  assert.equal(new Set(found.map(s=>s.variation)).size,cells.length)
  // The old linear id gives both cells id 0; only the variation tells them apart.
  const [a,b]=[orrery(home),orrery([0,59,-677])]
  assert.notEqual(a.variation,b.variation)
})

test("landmarks other than the orrery keep their legacy placement",()=>{
  const round=v=>+v.toFixed(5)+0
  const pinned=[
    [home,[[0,0,0,0,1,.08134,0],[1,-6.3,-9.4,-40,1,.0929,0],[2,1.30163,-2.91935,-81,.33,.01904,.41434],
      [4,-1.55908,-1.74344,85.19773,1.03835,.16836,.24494]]],
    [[1,0,0],[[1,-9.20629,-10.96462,-43.25127,.93335,1.06282,0],[2,-1.60466,-4.48397,-84.25127,.308,-.07028,.41434],
      [4,-.63762,-2.24585,45.99241,1.22555,-.49969,.24494]]],
    [[1,1,-1],[[1,-6.68821,-7.65703,-80.46964,.75571,.49984,0],[2,.91342,-1.17638,-41.46964,.24938,.19255,.41434],
      [4,5.53562,-3.34197,85.73694,.95482,-.29048,.24494]]]]
  for(const [cell,want] of pinned){
    const got=view(at(fresh(),cell)).filter(s=>want.some(w=>w[0]===s.i))
      .map(s=>[s.i,...s.p.map(round),round(s.scale),round(s.roll),round(s.yaw)])
    assert.deepEqual(got,want,`cell ${cell}`)
  }
  // At home the orrery itself is the authored landmark.
  const o=view(at(fresh(),home)).find(s=>s.i===0)
  assert.deepEqual([...o.p.map(round),round(o.scale),round(o.roll)],[0,0,0,1,.08134])
})

test("the solid orrery turns a pilot away at home with nothing drawn",()=>{
  const f=fresh(), c=controls()
  c.axis.set(0,0,-1)
  f.origin.set(3.6,10.4,-9)
  let hit=-1
  for(let i=0;i<300 && hit<0;i++){
    f.step(i/60,1/60,0,c,false)
    if(f.collision===0)hit=i
  }
  assert.ok(hit>=0,"no contact")
  assert.ok(f.sites[0].active)
  assert.ok(f.impact>0)
  assert.ok(f.velocity.z>0,"velocity should turn away")
  assert.ok(f.origin.distanceTo(new Vector3(3.6,10.4,-27))>=4.99,"pushed outside the body")
  assert.ok(f.origin.z>-27+4)
})
