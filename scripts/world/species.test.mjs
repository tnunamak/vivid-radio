import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import * as THREE from "three"

const w={}
w.window=w
for(const file of ["flock","migration"])
  runInNewContext(readFileSync("public/"+file+".js","utf8"),w)
const zero=new THREE.Vector3(), far=new THREE.Vector3(300,300,300)
const dt=1/60

// Hold out whole districts from the opening route. Compare curves by their
// internal distances so translation, rotation and uniform size cannot help.
const districts=Array.from({length:36},(_,i)=>
  new THREE.Vector3(54*(37+13*i),54*(i%7-11),54*(83-29*i)))
function track(origin){
  const flight=w.createFlockMotion(), path=[]
  flight.step(0,0,dt,origin,far,zero,far,0)
  const period=2*Math.PI/flight.families[0].rate
  for(let i=0;i<32;i++){
    const t=period*i/32
    flight.step(t,t,dt,origin,far,zero,far,0)
    const {px,py,pz}=flight.families[0]
    path.push(new THREE.Vector3(px,py,pz))
  }
  return path
}
function signature(path){
  const distances=[]
  // Sorting the chords of each duration ignores where the loop starts.
  for(const lag of [2,4,8,12,16])
    distances.push(...path.map((p,i)=>p.distanceTo(path[(i+lag)%path.length])).sort((a,b)=>a-b))
  const width=Math.max(...distances)
  return distances.map(d=>d/width)
}
function distinct(samples,tolerance){
  const seen=[]
  for(const s of samples){
    if(seen.every(r=>Math.sqrt(r.reduce((v,a,i)=>v+(a-s[i])**2,0)/r.length)>tolerance))seen.push(s)
  }
  return seen.length
}
test("resident routes change with the district, even after removing orientation, size, offset and phase",t=>{
  const paths=districts.map(track)
  const variety=traces=>distinct(traces.map(signature),.045)
  const count=variety(paths)
  t.diagnostic(`${count} routes in ${paths.length} districts`)
  assert.ok(count>=6)
  const up=new THREE.Vector3(0,1,0)
  const shared=paths.map((_,i)=>paths[0].map((_,j)=>paths[0][(i+j)%32].clone()
    .multiplyScalar(i+1).applyAxisAngle(up,i).addScalar(i)))
  assert.equal(variety(shared),1)
})

function scene(){
  const stage=new THREE.Scene(), draws=stage.children
  const tide=new THREE.Vector4(0,0,0,-100), color=new THREE.Vector4(0,0,0,0)
  const field={tide:{value:tide},timbre:{value:color}}
  const update=w.createMigration(THREE,(grid,count)=>{
    const geometry=new THREE.InstancedBufferGeometry()
    geometry.attributes=grid.attributes
    geometry.index=grid.index
    geometry.instanceCount=count
    const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial())
    stage.add(mesh)
    return mesh
  },field)
  const [large,small]=draws
  return {tide,color,draws,large,small,dispose:update.dispose,step(origin=zero,t=0,tier=2,delta=dt,reset=false,density=0){
    update(t,t,delta,tier,origin,far,zero,far,0,undefined,0,0,density,reset)
    return large.geometry
  }}
}

// Recover geometry at the production draw boundary, without a second
// copy of the growth equations. A torso starts a new animal at v=0.
function animal(g,index=6){
  const attrs=g.attributes
  const heads=[]
  for(let i=0;i<g.instanceCount;i++)if(attrs.startRing.getW(i)===0)heads.push(i)
  const start=heads[index], end=heads[index+1]??g.instanceCount
  const vec=(attr,i)=>new THREE.Vector3().fromBufferAttribute(attr,i)
  const nose=vec(attrs.startRing,start)
  const right=vec(attrs.startWidth,start+1).normalize(), up=vec(attrs.startDepth,start+1).normalize()
  const back=right.clone().cross(up)
  const local=p=>[right.dot(p),up.dot(p),back.dot(p)]
  const rings=[]
  for(let i=start;i<end;i++){
    const v=attrs.startRing.getW(i)
    if(Number.isInteger(v))rings.push({part:v/2,sections:[]})
    const group=rings.at(-1)
    const record=which=>{
      const p=vec(attrs[which+"Ring"],i).sub(nose)
      const wide=vec(attrs[which+"Width"],i), deep=vec(attrs[which+"Depth"],i)
      group.sections.push({p:local(p),wide:local(wide),deep:local(deep)})
    }
    if(!group.sections.length)record("start")
    record("end")
  }
  return {nose,rings,ink:attrs.startWidth.getW(start)}
}

// Support distances of the actual cross sections, in side and plan views.
// Every animal faces the same way and has unit projected size. Neither
// pigment nor a uniform scale factor contributes to the comparison.
function silhouette({rings}){
  const result=[]
  for(const side of [0,1])for(let j=0;j<24;j++){
    const a=j*Math.PI/12
    const dot=v=>Math.sin(a)*v[side]+Math.cos(a)*v[2]
    let extent=-Infinity
    for(const {sections} of rings)for(const {p,wide,deep} of sections)
      extent=Math.max(extent,dot(p)+Math.hypot(dot(wide),dot(deep)))
    result.push(extent)
  }
  return result.map(v=>v/Math.max(...result))
}

test("silhouettes and attachments differ at matched scale with all pigment removed",t=>{
  const rig=scene()
  for(const tier of [0,2]){
    const group=districts.map(origin=>animal(rig.step(origin,0,tier)))
    const variety=animals=>distinct(animals.map(silhouette),.07)
    const kinds=new Set(group.map(({rings})=>rings.filter(r=>r.part===1).length))
    const count=variety(group)
    t.diagnostic(`tier ${tier}: ${count} outlines, ${kinds.size} fin arrangements in ${group.length} districts`)
    assert.ok(count>=9)
    assert.ok(kinds.size>=5)
    const clones=group.map(({ink},i)=>{
      const rings=structuredClone(group[0].rings)
      for(const r of rings)for(const section of r.sections)
        for(const vector of Object.values(section))for(let k=0;k<3;k++)vector[k]*=1+i/10
      return {ink,rings}
    })
    assert.equal(variety(clones),1)
  }
})

function separation(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])}
function joined({rings}){
  const body=rings[0].sections
  for(const appendage of rings.slice(1)){
    const root=appendage.sections[0].p
    const inside=body.some(({p,wide,deep},i)=>{
      if(!i)return false
      const prev=body[i-1].p
      if(root[2]<prev[2]||root[2]>p[2])return false
      const u=(root[2]-prev[2])/(p[2]-prev[2])
      const axis=prev.map((x,k)=>x+u*(p[k]-x))
      return separation(root,axis)<Math.min(Math.hypot(...wide),Math.hypot(...deep))
    })
    if(!inside)return false
  }
  return true
}
test("the young share their parent's markings before the last fins or fork have grown",()=>{
  const rig=scene()
  const organs=a=>a.rings.slice(1).map(r=>r.part)
  for(const origin of districts){
    const g=rig.step(origin,0,0)
    const adult=animal(g), child=animal(g,7)
    // Same detail, before any release. A shortened adult or a different
    // stroke still has exactly the same appendages and fails this check.
    assert.equal(child.ink,adult.ink)
    assert.ok(joined(child))
    const buds=organs(child)
    assert.ok(buds.length<organs(adult).length)
    assert.ok(buds.includes(1)&&buds.includes(2))
  }
})

test("a close pass finds the roots inside the body throughout the stroke",()=>{
  const rig=scene()
  for(const [i,origin] of districts.entries()){
    for(const time of [0,1.3,2.9]){
      const body=animal(rig.step(origin,time,i%2?2:0))
      assert.ok(joined(body),`detached at district ${i}, t=${time}`)
      body.rings[1].sections[0].p[0]+=100
      assert.equal(joined(body),false)
    }
  }
})

test("the wave opens a parent, then releases its young and lets them return",()=>{
  const rig=scene()
  const flight=w.createFlockMotion()
  function pose(distance,gather=0){
    const f=flight.families[0]
    rig.tide.set(f.px,f.py,f.pz,distance)
    rig.color.set(1,0,0,gather)
    const g=rig.step(zero)
    const parent=animal(g), young=animal(g,7)
    return {gap:parent.nose.distanceTo(young.nose),outline:silhouette(parent)}
  }
  flight.step(0,0,dt,zero,far,zero,far,0)
  const quiet=pose(-30), folded=pose(-8,1), opening=pose(1), split=pose(8), after=pose(42)
  assert.ok(folded.gap<quiet.gap)
  assert.ok(distinct([folded.outline,opening.outline],.02)===2)
  assert.ok(split.gap>opening.gap*1.35)
  assert.deepEqual(after,quiet)
})

test("the young shelter closer in a dense passage, then ease back out on the same course",()=>{
  // Hold the glide coordinate fixed so that the faster strokes under
  // dense music cannot masquerade as a change in family spacing.
  for(const tier of [0,2]){
    const rig=scene()
    const gap=(g,index)=>animal(g).nose.distanceTo(animal(g,index).nose)
    const normal=rig.step(zero,0,tier), hero=animal(normal)
    const young=tier?[7,8]:[7]
    const gaps=young.map(i=>gap(normal,i))
    for(const density of [1,0]){
      for(let frame=0;frame<45;frame++)rig.step(zero,0,tier,1/15,false,density)
      const g=rig.large.geometry
      assert.deepEqual(animal(g),hero)
      for(const [n,i] of young.entries()){
        const ratio=gap(g,i)/gaps[n]
        assert.ok(density?ratio<.89:ratio>.95,`tier ${tier} young ${i} density ${density} gap ${ratio}`)
      }
    }
  }
})

test("two reusable batches, an unchanged course and less detail on phones",t=>{
  const rig=scene()
  const g=rig.step(), strips=g.attributes.startRing.data
  const fry=rig.small.geometry
  const triangles=()=>g.instanceCount*g.index.count/3+fry.instanceCount*fry.index.count/3
  assert.equal(rig.draws.length,2)
  let high=0,low=0
  for(const [i,origin] of districts.entries()){
    rig.step(origin,0,2,0,true)
    const before=animal(g).nose
    const full=triangles()
    high+=full
    assert.ok(g.instanceCount<=strips.count)
    assert.ok(full<54000)
    rig.step(origin,0,0,0,true)
    low+=triangles()
    assert.ok(triangles()<.8*full)
    assert.deepEqual(animal(g).nose,before)
    assert.equal(g.attributes.startRing.data,strips)
    assert.equal(rig.draws.length,2)
    if(i%6===0)assert.ok(strips.array.every(Number.isFinite))
  }
  // Budget of the original two grids, averaged over the same districts.
  high/=districts.length
  low/=districts.length
  assert.ok(high<=36*16*9*2+2160*4*2*2)
  assert.ok(low<=18*16*9*2+1440*4*2*2)
  t.diagnostic(`mean triangles: ${Math.round(low)} at tier 0, ${Math.round(high)} at tier 2`)
  const still=animal(rig.step(zero,0,2,0))
  for(let i=0;i<10;i++)rig.step(zero,0,2,0)
  assert.deepEqual(animal(g),still)
})

test("catch-up ticks upload only the active joints once and the two batches retire together",()=>{
  const rig=scene(), g=rig.step()
  const strips=g.attributes.startRing.data
  const upload=strips.updateRanges[0]
  for(const tier of [2,0,2]){
    strips.clearUpdateRanges()
    for(const origin of districts.slice(0,3))rig.step(origin,1,tier)
    assert.equal(strips.updateRanges.length,1)
    assert.equal(strips.updateRanges[0],upload)
    assert.equal(upload.start,0)
    assert.equal(upload.count,g.instanceCount*strips.stride)
  }
  const retired=[]
  for(const mesh of rig.draws)for(const resource of [mesh.geometry,mesh.material])
    resource.addEventListener("dispose",()=>retired.push(resource))
  rig.dispose()
  rig.dispose()
  assert.equal(rig.draws.length,0)
  assert.equal(retired.length,4)
  assert.equal(new Set(retired).size,4)
})

test("a nursery fades before a slot changes hands and reappears on return",()=>{
  const flight=w.createFlockMotion(), f=flight.families[0]
  const visit=origin=>{
    flight.step(1,1,0,origin,far,zero,far,0)
    return {...f}
  }
  const home=visit(zero)
  for(const axis of ["x","y","z"]){
    const origin=new THREE.Vector3(f.x,f.y,f.z)
    origin[axis]+=27-.001
    const a=visit(origin)
    origin[axis]+=.002
    const b=visit(origin)
    assert.notEqual(a.seed,b.seed)
    assert.ok(a.fade<1e-6&&b.fade<1e-6)
    assert.deepEqual(visit(zero),home)
  }
})

test("the sail strokes, the long body undulates and the hood contracts",()=>{
  const rig=scene(), flight=w.createFlockMotion()
  const seen=new Set()
  for(const origin of districts){
    flight.step(0,0,dt,origin,far,zero,far,0)
    const kind=flight.families[0].kind
    if(seen.has(kind))continue
    seen.add(kind)
    const swing=[], flex=[], girth=[]
    for(let i=0;i<=40;i++){
      const [torso,fin]=animal(rig.step(origin,i*.17)).rings
      const tail=torso.sections.at(-1).p
      const tip=fin.sections.at(-1).p
      // In the animal's frame, in body lengths. Bank and travel cancel.
      swing.push(tip[1]/tail[2])
      flex.push(tail[0]/tail[2])
      girth.push(Math.max(...torso.sections.map(r=>Math.hypot(...r.wide)))/tail[2])
    }
    const change=a=>Math.max(...a)-Math.min(...a)
    const measured=change(girth)>.1?"pump":change(flex)>.23?"undulate":"stroke"
    assert.equal(measured,["stroke","undulate","pump"][kind])
    if(!kind)assert.ok(change(swing)>.64)
  }
  assert.equal(seen.size,3)
})
