import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import vm from "node:vm"
import * as T from "three"

const w=vm.createContext({})
w.window=w
for(const file of ["shoal","swimmers","jellyfish"]) vm.runInContext(readFileSync("public/"+file+".js","utf8"),w)
const sun=new T.Vector3(.6,.8,0)
const make=w.createJellyfish(T,new T.Scene(),sun,w.createTrail)
const turn=2*Math.PI, landing=.28
function pose(j,part,{amp=1,seed=0,reduced=false,level=0,vx=0}={}){
  const swim=Object.freeze({phase:.45+turn*part,amp,seed,vx,vy:0,vz:0,age:5,glow:0})
  j.animate(0,1/60,swim,{drives:{"jellyfish.slowLevel":{value:level}}},{pressure:0,ripple:0,reduced})
  j.group.updateMatrixWorld(true)
  return Array.from({length:j.bell.geometry.attributes.position.count},(_,i)=>
    j.bell.getVertexPosition(i,new T.Vector3()))
}

// Orient every triangle outwards. On a closed mesh the signed tetrahedra
// sum to the volume of gel, excluding the open chamber underneath it.
function tissue(geometry,points){
  const edges=new Map(), index=geometry.index.array, tmp=new T.Vector3()
  let volume=0
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    volume+=points[a].dot(tmp.crossVectors(points[b],points[c]))/6
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const key=Math.min(u,v)*points.length+Math.max(u,v)
      edges.set(key,(edges.get(key)??0)+Math.sign(u-v))
    }
  }
  assert.ok(edges.size*2===index.length&&[...edges.values()].every(n=>n===0),
    "each edge joins exactly two faces with opposite winding")
  assert.ok(Number.isFinite(volume)&&volume>0,"outward winding and finite thickness")
  return volume
}
const radius=p=>Math.hypot(p.x,p.z)
const meanRadius=(points,indices)=>indices.reduce((total,i)=>total+radius(points[i]),0)/indices.length
const band=(points,accept)=>points.flatMap((p,i)=>accept(p)?[i]:[])
for(const [name,scale,strands,hero] of [["lead",1.52,31,true],["escort",.72,9,false],["small pilot",.36,3,false]]){
  test(name+" expels water through a delayed lip while keeping its tissue",()=>{
    const j=make(scale,0xffb079,0xff7055,strands,hero)
    const open=pose(j,0), drive=pose(j,landing), closed=pose(j,.37), coast=pose(j,.65)
    const g=j.bell.geometry, volume=tissue(g,open)
    const shoulder=band(open,p=>p.y>.12&&p.y<.38&&radius(p)>.89)
    const lip=band(open,p=>p.y<-.34)
    assert.ok(shoulder.length>0&&lip.length>0)
    const width=(vs,band)=>meanRadius(vs,band)/meanRadius(open,band)
    assert.ok(width(drive,shoulder)<.89,"the shoulder contracts on the music")
    assert.ok(width(closed,shoulder)>width(drive,shoulder),"the shoulder starts to refill")
    assert.ok(width(closed,lip)<width(drive,lip)-.02,"the lip is still closing")
    assert.ok(width(closed,lip)<.77&&width(coast,lip)>width(closed,lip)+.08)
    assert.ok(Math.max(...drive.map(p=>p.y))>Math.max(...open.map(p=>p.y))+.09,"gel rises into the crown")
    for(const frame of [drive,closed,coast,pose(j,.18),pose(j,.52,{amp:.35})])
      assert.ok(Math.abs(tissue(g,frame)/volume-1)<.05,"the bell moves water without shrinking away")
    assert.ok(g.index.count/3<=(hero?8064:4032))
    let draws=0
    j.group.traverse(o=>{
      if(!o.isMesh&&!o.isLineSegments)return
      const m=o.material
      draws+=m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass ? 2 : 1
    })
    assert.equal(draws,hero?9:scale>=.55?6:3)
  })
}

function normalAgreement(mesh,points){
  const g=mesh.geometry, bent=new T.BufferGeometry()
  bent.setIndex(g.index)
  bent.setAttribute("position",new T.Float32BufferAttribute(points.flatMap(p=>p.toArray()),3))
  bent.computeVertexNormals()
  let worst=1
  const n=new T.Vector3(),tmp=new T.Vector3()
  for(let i=0;i<points.length;i++){
    n.fromBufferAttribute(g.attributes.normal,i)
    g.morphAttributes.normal.forEach((attr,k)=>
      n.addScaledVector(tmp.fromBufferAttribute(attr,i),mesh.morphTargetInfluences[k]))
    worst=Math.min(worst,n.normalize().dot(tmp.fromBufferAttribute(bent.attributes.normal,i)))
  }
  return worst
}

test("the light follows the folded surface, even between poses",()=>{
  for(const hero of [true,false]){
    const j=make(1,0xffb079,0xff7055,9,hero)
    for(const part of [.18,.28,.37,.56]){
      const points=pose(j,part)
      assert.ok(normalAgreement(j.bell,points)>.98)
    }
    // A dry run of the old failure. Keep the deformed positions and
    // substitute the resting normals without touching the shared geometry.
    const points=pose(j,.37)
    const frozen=new T.Mesh(j.bell.geometry.clone(),j.bell.material)
    frozen.morphTargetInfluences.fill(0)
    assert.ok(normalAgreement(frozen,points)<.94)
  }
})

test("different swimmers have different folds, with the same colour and clock",()=>{
  const school=w.createSwimmers(4)
  const seeds=Array.from({length:4},(_,i)=>school.body(i).seed)
  for(const hero of [false,true]){
    const j=make(1,0x44c6e8,0xff7055,7,hero)
    const counts=seeds.map(seed=>{
      const open=pose(j,0,{seed})
      const {around,attachment}=j.bell.geometry.parameters
      const ring=open.slice(attachment,attachment+around).map(radius)
      return ring.filter((r,i)=>r>ring[(i+1)%around]&&r>=ring[(i+around-1)%around]).length
    })
    assert.ok(new Set(counts).size>=3,"a colour or rotation cannot add a lobe")
  }
})

test("the pilot can be picked from inside the cup, and the roof thickens on the note",()=>{
  const j=make(1,0x44c6e8,0xff7055,31,true)
  const thickness=part=>{
    pose(j,part)
    const hit=side=>new T.Raycaster(new T.Vector3(.07,3*side,0),new T.Vector3(0,-side,0))
      .intersectObject(j.bell,false)[0].point.y
    return hit(1)-hit(-1)
  }
  const open=thickness(0)
  assert.ok(open>.2&&thickness(landing)>open+.16)
})

test("a stroke goes on down the arms after the shoulder releases, then settles on a held note",()=>{
  const j=make(1,0xffb079,0xff7055,31,true)
  const arm=j.group.children.find(o=>o.isMesh&&o.material.uniforms?.uTrail)
  const lines=j.group.children.find(o=>o.isLineSegments)
  const wave=arm.material.uniforms.uStroke
  assert.equal(wave,lines.material.uniforms.uStroke)
  const trace=Array.from({length:41},(_,i)=>{
    pose(j,i/40)
    return wave.value.toArray()
  })
  const peaks=[0,1,2,3].map(k=>{
    const col=trace.map(v=>v[k])
    return col.indexOf(Math.max(...col))
  })
  assert.ok(peaks.every((p,i)=>!i||p>=peaks[i-1]+2))
  assert.ok(trace.at(-1).every(v=>Math.abs(v)<1e-9))
  const open=pose(j,0)
  pose(j,.3,{vx:3})
  const still=pose(j,.35,{reduced:true,level:1})
  assert.deepEqual(still,open)
  const surfaces=[arm.material.uniforms,lines.material.uniforms]
  const loud=surfaces.map(u=>u.energy.value)
  for(const u of surfaces){
    assert.equal(u.uDrag.value.length(),0)
    assert.deepEqual(u.uStroke.value.toArray(),[0,0,0,0])
  }
  pose(j,.7,{reduced:true,level:0})
  assert.deepEqual(surfaces.map(u=>u.energy.value),loud)
})

test("filaments grow from the moving inner skirt on a new body and after reuse",()=>{
  const j=make(1,0xffb079,0xff7055,9,false)
  const lines=j.group.children.find(o=>o.isLineSegments)
  for(const [seed,part] of [[0,0],[2.4,.28],[2.4,.37],[0,.75]]){
    const points=pose(j,part,{seed})
    const attr=lines.geometry.attributes, {x,y}=lines.material.uniforms.uStroke.value
    for(let i=0;i<attr.position.count;i++){
      if(attr.position.getX(i)!==0)continue
      const root=new T.Vector3().fromBufferAttribute(attr.anchor,i)
      root.addScaledVector(new T.Vector3().fromBufferAttribute(attr.bodyDelta,i),x)
      root.addScaledVector(new T.Vector3().fromBufferAttribute(attr.rimDelta,i),y)
      assert.ok(points.some(p=>p.distanceToSquared(root)<1e-10),"a line detached from the bell")
    }
  }
})

test("the near gel filters the far lining when looking through a transparent bell",()=>{
  const j=make(1,0xffb079,0xff7055,31,true)
  for(const seed of [0,1,2,3])for(const part of [0,.32]){
    pose(j,part,{seed})
    const ray=new T.Raycaster(new T.Vector3(.12,.03,3),new T.Vector3(0,0,-1))
    const [front,back]=ray.intersectObject(j.bell,false)
    assert.ok(front&&back&&back.distance-front.distance>1,"the sightline crosses both walls")
    assert.ok(front.faceIndex>back.faceIndex,"the near wall must be drawn last")
  }
})
