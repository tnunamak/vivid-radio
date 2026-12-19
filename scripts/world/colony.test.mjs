import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import * as T from "three"
import {reader} from "../../runtime/world/core/reading.mjs"
import {cast} from "../../runtime/world/core/cast.mjs"
import {blank,play,DEFAULT} from "../../runtime/world/core/patch.mjs"

const sea={}
sea.window=sea
for(const name of ["bloom","anemone","flock"])runInNewContext(readFileSync("public/"+name+".js","utf8"),sea)
const V=T.Vector3, zero=new V(), away=new V(110,220,310), still=()=>0
const quiet={playing:true,drives:{}}
const pilot={contactId:0,velocity:new V(0,0,-9),radius:1,exploring:true}
const home=field=>field.sites.find(s=>s.visible&&!s.x&&!s.y&&!s.z)
function garden(seed=17){
  const field=sea.createBloomField(T,seed)
  field.update(zero,away,away,quiet,0,still)
  return field
}

// Follow the same physical line with two different arrangements of the song.
// The measured attacks and the prepared patch supply the event, not the test.
function crossing({seed=17,hz=60,side=1,miss=false,shift=0,who=pilot}={}){
  const field=garden(seed), site=home(field), center=site.position.clone()
  const beats=Array.from({length:24},(_,i)=>i*500)
  const sheet={version:1,recording:shift?"b":"a",durationMs:12000,lifts:[],
    pulse:{beats,bars:[0,4,8,12,16,20].map(i=>i+shift)},
    hits:{low:{at:beats,strength:beats.map(()=>255)},mid:{at:[],strength:[]}}}
  const read=reader(sheet), at=cast(sheet), step=play(DEFAULT), drives=blank()
  const bell=new V(.5,.6,-.1), origin=new V()
  const offset=side*(site.radius*.56+pilot.radius+(miss ? .12 : -.12))
  let brushed=0, splitAt=null
  for(let i=0;i<=hz*3.5;i++){
    const time=i/hz, t=time*1000, r=read(t)
    const live={playing:true,time,reset:i===0,beat:false,count:0,kick:0,pulse:0,energy:.3,mid:.3,bass:.3,air:.3}
    step(r,live,1/hz,drives,null,null,at(t,r))
    origin.copy(center).sub(bell)
    origin.x+=offset
    origin.z+=9*(2-time)
    field.update(origin,bell,away,{...live,drives},1/hz,still,who)
    if(time<2)brushed=Math.max(brushed,site.bud.length())
    if(site.bond&&splitAt===null)splitAt=time
  }
  return {field,site,center,brushed,splitAt}
}

test("the swimmer brushes a real crown, the played bar divides it on that side, a miss or a different bar does not",()=>{
  for(const hz of [15,30,60,120]){
    const hit=crossing({hz})
    assert.ok(hit.brushed>0,"an immediate bend before the bar")
    assert.equal(hit.splitAt,2)
    assert.ok(hit.site.bud.x>1.45)
    assert.ok(crossing({hz,side:-1,seed:28}).site.bud.x< -1.45)
    assert.equal(crossing({hz,miss:true}).splitAt,null)
    assert.equal(crossing({hz,shift:2}).splitAt,null)
  }
  for(const who of [{...pilot,exploring:false},{...pilot,contactId:null}])
    assert.equal(crossing({who}).splitAt,null)
})

test("a reachable flower fans out before contact without claiming a stroke",()=>{
  const scene=new T.Scene(), draw=sea.makeAnemones(T,scene,{value:1})
  const fan=scene.getObjectByName("windflowers").geometry.attributes.approach
  const stroke={playing:true,drives:{front:{fresh:true,strength:1}}}
  function approach(who,x){
    const field=garden(), site=home(field), origin=site.position.clone().add(new V(x,0,12))
    for(let i=0;i<36;i++){
      origin.addScaledVector(who.velocity,1/60)
      field.update(origin,zero,away,stroke,1/60,still,who)
    }
    assert.equal(site.brush,0)
    assert.equal(site.bond,null)
    draw(.6,stroke,0,field.sites)
    const index=field.sites.filter(s=>s.visible&&s.size>=.035).indexOf(site)
    const opening=fan.getX(index)
    field.update(away,zero,away,{playing:false},1/60,still,who)
    assert.ok(field.sites.every(s=>!s.visible||!s.approach),"no fan left on a recycled slot")
    return opening
  }
  assert.ok(approach(pilot,2)>.95)
  assert.equal(approach(pilot,5),0)
  assert.equal(approach({...pilot,exploring:false},2),0)
  assert.equal(approach({...pilot,velocity:new V(0,0,9)},2),0)
  assert.ok(approach({...pilot,radius:1.52},4)>.85)
  assert.ok(approach({...pilot,radius:.4},4)<.1)
})

test("the same bell draws its daughter closer after a long absence, a new song and a recycled slot",()=>{
  const {field,center}=crossing()
  const scene=new T.Scene(), focus={value:0}, draw=sea.makeAnemones(T,scene,focus)
  const mesh=scene.getObjectByName("windflowers"), crown=mesh.geometry.attributes.crown
  const dt=1/60, origin=center.clone().add(new V(0,0,6))
  field.update(away,zero,away,quiet,dt,still,pilot)
  assert.ok(!home(field))
  assert.ok(field.sites.every(s=>!s.visible || (!s.bond && !s.bud.length())))
  field.update(origin,zero,away,{...quiet,reset:true},dt,still,pilot)
  const site=home(field)
  assert.equal(site.bond?.swimmer,0,"the colony remembered the first swimmer after unloading")
  assert.ok(site.bud.x>1.5)
  const visitor=id=>{
    const player={...pilot,exploring:false,contactId:id}
    for(let i=0;i<90;i++)field.update(origin,zero,away,quiet,dt,still,player)
    draw(2,quiet,0,field.sites)
    const index=field.sites.filter(s=>s.visible&&s.size>=.035).indexOf(site)
    assert.equal(crown.getW(index),site.petals)
    assert.equal(crown.getX(index),Math.fround(site.bud.x))
    const place=mesh.geometry.attributes.place
    return place.getZ(index)+crown.getZ(index)*place.getW(index)
  }
  const other=visitor(1)
  assert.ok(visitor(0)>other+1.5,"the tip moves in world space toward the returning swimmer")
  assert.ok(Math.abs(visitor(2)-other)<.05)
  const probe=new T.Vector4()
  const beside=site.position.clone().addScaledVector(site.bud,site.size)
  beside.x+=7
  assert.ok(beside.distanceTo(site.position)>site.size+9)
  field.illuminate(beside,probe)
  assert.ok(probe.x<-.01,"outside the parent's reach the smaller crown still lights the bell")
  assert.equal(mesh.material.uniforms.schoolFocus,focus)
  assert.equal(crown.meshPerAttribute,24)
  assert.equal(mesh.geometry.attributes.crown,crown)
  assert.equal(scene.children.length,1)
})

test("a scored catch must physically reach the crown, and an unheard or skipped stroke cannot take root",()=>{
  const dt=1/60, caught={...pilot,contactId:3,exploring:false,catch:true}
  const active={...quiet,drives:{front:{fresh:true,strength:1}}}
  const field=garden(), site=home(field), center=site.position.clone()
  const at=(m,who=pilot,d=dt)=>field.update(center,zero,away,m,d,still,who)
  field.update(zero,zero,away,active,dt,still,caught)
  assert.equal(site.bond,null)
  for(const frame of [{playing:false},{reduced:true},{reset:true}])at({...active,...frame},caught)
  at(active,caught,0)
  assert.equal(site.bond,null)
  at(quiet)
  assert.ok(site.bud.length()>0)
  at(active,{...pilot,contactId:1,exploring:false})
  assert.equal(site.bond,null,"a new rider cannot finish the last rider's touch")
  at(quiet)
  at({...active,reset:true})
  field.update(zero,away,away,active,dt,still,pilot)
  assert.equal(site.bond,null,"a seek clears the unfinished encounter")
  at(quiet,caught)
  assert.equal(site.bond?.swimmer,3)
  const scene=new T.Scene(), draw=sea.makeAnemones(T,scene)
  draw(2,quiet,2,field.sites)
  const before=site.bud.clone()
  for(const frame of [{...active,playing:false},{...active,reduced:true}]){
    for(let i=0;i<60;i++)at(frame,caught)
    draw(4,frame,1,field.sites)
    assert.deepEqual(site.bud,before)
    assert.equal(scene.children[0].material.uniforms.clock.value,2)
  }
  draw(4+dt,quiet,1,field.sites)
  assert.ok(Math.abs(scene.children[0].material.uniforms.clock.value-2-dt)<1e-10)
})

test("a rise can finish a fresh brush, never an old one",()=>{
  for(const hz of [15,60,120]){
    for(const delay of [.4,.8]){
      const g=garden(), site=home(g), center=site.position.clone()
      g.update(center,zero,away,quiet,1/hz,still,pilot)
      const rise={playing:true,drives:{"company.rise":{fresh:true,strength:.4}}}
      for(let i=1;i<=hz*delay;i++)g.update(zero,zero,away,i===hz*delay?rise:quiet,1/hz,still,pilot)
      assert.equal(Boolean(site.bond),delay===.4)
    }
  }
})

test("the second mouth feeds a real passing school differently on the return trip",()=>{
  const {field}=crossing(), original=garden(), origin=new V(-5,3,-2)
  const a=sea.createFlockMotion(), b=sea.createFlockMotion(), dt=1/60
  const music={playing:true,drives:{"bloom.vocalIntake":{value:.45},"bloom.lowIntake":{value:.31}}}
  for(const g of [field,original])g.update(away,zero,away,music,dt,still)
  let path=0,pollen=0
  for(let i=0;i<180;i++){
    for(const [g,f] of [[field,a],[original,b]]){
      g.update(origin,away,away,music,dt,still)
      f.step(i*dt,i*dt,dt,origin,away,zero,away,.25,g.sites)
    }
    for(let j=0;j<a.pollen.length;j++){
      pollen=Math.max(pollen,Math.abs(a.pollen[j]-b.pollen[j]))
      const k=4*j
      path=Math.max(path,Math.hypot(a.centers[k]-b.centers[k],a.centers[k+1]-b.centers[k+1],a.centers[k+2]-b.centers[k+2]))
    }
  }
  assert.ok(path>.2,"a different course, measured in world units: "+path)
  assert.ok(pollen>.05,"different pollen uptake: "+pollen)
})

test("a seed fixes both geography and the number of petals in the two crowns",()=>{
  const forms=new Set(), positions=new Set(), scene=new T.Scene()
  const draw=sea.makeAnemones(T,scene), mesh=scene.getObjectByName("windflowers")
  for(let seed=0;seed<96;seed++){
    const field=garden(seed), site=home(field)
    const p=site.position.clone(), n=site.petals
    positions.add(p.toArray().join())
    assert.ok(n>=5 && 16-n>=5)
    field.update(away,zero,away,quiet,0,still)
    field.update(zero,away,away,quiet,0,still)
    assert.deepEqual(home(field).position,p)
    assert.equal(home(field).petals,n)
    draw(1,quiet,seed%3,field.sites)
    const i=field.sites.filter(s=>s.visible&&s.size>=.035).indexOf(home(field))
    forms.add(mesh.geometry.attributes.crown.getW(i))
    assert.ok(mesh.geometry.instanceCount<=8*24)
  }
  assert.ok(forms.size>=5)
  assert.equal(positions.size,96)
})

test("the field retains only its last 64 divided colonies, without leaking into unseen districts",()=>{
  const field=garden(), dt=1/60, caught={...pilot,catch:true}
  const zeroSite=home(field).position.clone()
  field.update(zeroSite,zero,away,quiet,dt,still,caught)
  assert.ok(home(field).bond)
  const origins=[]
  for(let i=1;i<=96;i++){
    const origin=new V(i*110,0,0)
    field.update(origin,zero,away,quiet,dt,still)
    const site=field.sites.find(s=>s.visible && s.size>1)
    const point=site.position.clone().add(origin)
    assert.ok(!site.bond)
    field.update(point,zero,away,quiet,dt,still,caught)
    assert.ok(site.bond)
    origins.push(point)
  }
  field.update(zeroSite,zero,away,quiet,dt,still)
  assert.equal(home(field).bond,null)
  let remembered=0
  for(const point of origins){
    field.update(point,zero,away,quiet,dt,still)
    if(field.sites.some(s=>s.visible&&s.bond))remembered++
  }
  assert.equal(remembered,64)
})
