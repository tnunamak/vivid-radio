import assert from "node:assert/strict"
import test from "node:test"
import {HERE, THREE, make, paper, worldOf} from "./night/made.mjs"
import {shadersOf} from "./night/shaders.mjs"

const music = t => ({release:t>=0&&t<.6?1:0,after:t>=0&&t<17?1:0,low:.4,build:t<0?.55:0,gather:t<0?.3:0,hitKick:t>=0&&t<.2?1:0,level:.55})
test("cello keeps one body and a lasting measured nave through the three dust changes and departure",async()=>{
  const {world:w}=make(await worldOf(HERE,"cello"),paper(),{quality:{detail:1},width:412,height:892})
  let tri=0,points=0,arches=0
  w.scene.traverse(o=>{
    if(o.isMesh){tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);assert.equal(!!o.isInstancedMesh,false)}
    if(o.isPoints)points+=o.geometry.attributes.position.count
    const a=o.geometry?.attributes.aUv
    if(a&&a.count&&a.getZ(0)===3)arches++
  })
  assert.ok(tri<120000);assert.equal(points,32000);assert.equal(arches,1)
  const dust=w.scene.children.find(o=>o.isPoints),u=dust.material.uniforms, shell=w.scene.children.find(o=>o.isGroup&&o.position.z===17.6)
  assert.ok(shell)
  const rows=[], times=[-24,-14,-7,-3,0,1,2,5,8,12,17,17.5,18,19,24]
  for(let n=-24*60;n<=24*60;n++){
    const t=n/60
    w.step({dt:1/60,music:music(t)})
    let projectionEye=w.eye
    if(t< -7){
      const eye=new THREE.PerspectiveCamera(72,412/892,.5,1500)
      eye.position.set(0,9, t < -18 ? 120 : 65);eye.lookAt(0,16,17.6);eye.updateMatrixWorld()
      w.place.see(eye,0,0);projectionEye=eye
    }
    if(t>=17){
      const own=Math.max(0,1-(t-17)/7)
      w.place.see(w.eye,own,1-own)
    }
    if(times.includes(t)){
      const eye=projectionEye
      assert.ok(eye.position.toArray().every(Number.isFinite)&&eye.quaternion.toArray().every(Number.isFinite))
      const star=u.uStar.value.clone().project(eye),door=new THREE.Vector3(0,9,17.6).project(eye)
      assert.ok(star.toArray().every(Number.isFinite)&&door.toArray().every(Number.isFinite))
      const bounds=[Infinity,Infinity,-Infinity,-Infinity]
      if(shell.visible){w.scene.updateMatrixWorld(true);shell.traverseVisible(o=>{
        if(!o.isMesh)return;const a=o.geometry.attributes.position
        for(let i=0;i<a.count;i+=8){const p=new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).project(eye)
          if(p.z>=-1&&p.z<=1){bounds[0]=Math.min(bounds[0],p.x);bounds[1]=Math.min(bounds[1],p.y);bounds[2]=Math.max(bounds[2],p.x);bounds[3]=Math.max(bounds[3],p.y)}}
      })}
      rows.push({outline:shell.visible?bounds.map(x=>+x.toFixed(2)):null,t,phase:u.uForm.value.x,lift:u.uLift.value.toFixed(2),size:u.uSize.value.toFixed(1),star:[star.x.toFixed(2),star.y.toFixed(2)],door:[door.x.toFixed(2),door.y.toFixed(2)],outer:shell.visible})
    }
  }
  assert.deepEqual(rows.filter(r=>[2,5,12,17].includes(r.t)).map(r=>r.phase),[0,1,2,3])
  assert.ok(+rows.find(r=>r.t===17).lift < +rows.find(r=>r.t===8).lift)
  assert.ok(rows.find(r=>r.t===24).outer)
  for(const t of [19,24]) assert.ok(rows.find(r=>r.t===t).outline.every(x=>Number.isFinite(x)&&Math.abs(x)<1), "whole shell sample after gate crossing")
  console.log(JSON.stringify({tri,points,rows}))
  w.dispose()
  const s=await shadersOf("cello");assert.ok(s.stops<=8)
})
