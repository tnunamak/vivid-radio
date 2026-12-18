import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import * as T from "three"

const w={}
w.window=w
for(const name of ["bloom","anemone","flock"])
  runInNewContext(readFileSync("public/"+name+".js","utf8"),w)
const zero=new T.Vector3(), far=new T.Vector3(200,200,200)
const music={drives:{'bloom.vocalIntake':{value:.48},'bloom.lowIntake':{value:.31},'anemone.voice':{value:.48}}},dt=1/60,quiet=()=>0
const field=()=>w.createBloomField(T)
function home(g,origin=zero){
  g.update(origin,far,far,music,dt,quiet)
  return Array.from(g.sites.filter(s=>s.visible),s=>[s.x,s.y,s.z,s.gene,s.size,...s.position]).sort()
}

test("all directions, reverse passes and large coordinate jumps keep local identity and bounded rendering",()=>{
  const g=field(),scene=new T.Scene(),draw=w.makeAnemones(T,scene)
  const first=home(g),mesh=scene.children[0],geometry=mesh.geometry
  for(let i=1;i<500;i++){
    const at=new T.Vector3(Math.sin(i)*i,Math.cos(i)*i,i%2?i:-i)
    const locations=home(g,at)
    assert.deepEqual(locations,home(field(),at))
    assert.ok(locations.length>0 && locations.length<=8)
    draw(i,music,i%3,g.sites)
    assert.ok(geometry.instanceCount<=8*24)
  }
  assert.deepEqual(home(g),first)
  assert.equal(mesh.geometry,geometry)
  assert.equal(scene.children.length,1)
})

test("approach opens a bud, lights the facing surface and leaves distant flowers alone",()=>{
  const a=field(),b=field()
  home(a);home(b)
  const s=a.sites.find(p=>p.visible)
  const visitor=s.position.clone().addScalar(1)
  for(let i=0;i<120;i++){
    a.update(zero,visitor,far,music,dt,quiet)
    b.update(zero,far,far,music,dt,quiet)
  }
  assert.ok(s.open>b.sites[a.sites.indexOf(s)].open+.25)
  for(let i=0;i<a.sites.length;i++)if(a.sites[i]!==s)assert.equal(a.sites[i].open,b.sites[i].open)
  const light=new T.Vector4()
  a.illuminate(visitor,light)
  assert.ok(light.x<0 && light.y<0 && light.z<0)
  a.illuminate(far,light)
  assert.equal(light.length(),0)
})

test("a school feeds, carries the colour, depletes the source, then clears on recycling",()=>{
  const g=field(),control=field(),a=w.createFlockMotion(),b=w.createFlockMotion()
  const origin=new T.Vector3(-5,3,-2)
  let peak=0
  for(let i=0;i<420;i++){
    for(const f of [g,control])f.update(origin,far,far,music,dt,quiet)
    for(const flock of [a,b])flock.step(i*dt,i*dt,dt,origin,far,zero,far,.25,flock===a?g.sites:[])
    for(const p of a.pollen)peak=Math.max(peak,p)
  }
  assert.ok(peak>.15)
  assert.ok(g.sites.some((s,i)=>s.nectar<control.sites[i].nectar-.05))
  assert.notDeepEqual(a.centers,b.centers)
  a.step(8,8,dt,far,zero,zero,far,.25,[])
  assert.ok(a.pollen.every(p=>p===0))
})
