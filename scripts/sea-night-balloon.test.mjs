// CPU-only geometry and temporal contract for the silent balloon world.
// The stage's departure lens and the fragment raster are not modeled here.
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {create} from "../public/sea/night-balloon.js"
import {ALONE} from "../public/sea/night-her.js"

function made(width,height) {
  let seed = 123, r
  const gen = create({THREE, quality:{detail:1}, random:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}, seed:5,width,height})
  while (!(r=gen.next()).done) {}
  const world = r.value, mesh = world.scene.children.find(x => x.material?.uniforms?.uDepart)
  return {world,u:mesh.material.uniforms}
}

// Conservative envelope radius and complete basket sheet, with the real
// scene's computed projection matrices and hero translation/scale.
function silhouette(world,u) {
  const mat=u.uOut.value, scale=1-.08*u.uDepart.value, center=u.uLift.value
  let l=Infinity, r=-Infinity, b=Infinity, t=-Infinity
  const point = v => {
    const p = new THREE.Vector4(v.x,v.y,v.z,1).applyMatrix4(world.eye.projectionMatrix)
    assert.ok(p.w>0,"hero is in front of the lens")
    const x=p.x/p.w,y=p.y/p.w;l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y)
  }
  for(let j=0;j<=30;j++) for(let i=0;i<=80;i++) {
    const s=j/30,a=i/80*Math.PI*2,cone=.955,at=s*(cone+2.234),f=Math.max(at-cone,0)-.66323
    let radius=Math.cos(f),y=Math.sin(f)
    if(at<cone){radius=.2+.6157*at;y=-1.3678+.788*at}
    radius*=1.015 // greatest lobe multiplier in BALLOON_VERT
    point(new THREE.Vector3(radius*Math.sin(a),1.07*y,radius*Math.cos(a)).multiplyScalar(scale).add(center).applyMatrix4(mat))
  }
  const c=center.clone().applyMatrix4(mat)
  for(const x of [-.56,.56])for(const y of [-2.40,-1.28]) {
    point(new THREE.Vector3(c.x+x*1.45*scale,c.y+(-1.45+(y+1.45)*1.45)*scale,c.z))
  }
  return {l,r,b,t,height:(t-b)/2}
}

test("balloon: one hero, six middle balloons, forty far lights, bounded direct-lens silhouette",()=>{
  for(const [width,height] of [[412,892],[1280,720]]) {
    const {world,u}=made(width,height)
    try {
      let triangles=0;const programs=new Set(),instances=[]
      world.scene.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.geometry.instanceCount??1);programs.add(o.material.vertexShader+"\0"+o.material.fragmentShader);if(o.geometry.isInstancedBufferGeometry)instances.push(o.geometry.instanceCount)}})
      assert.ok(triangles<=120000,triangles)
      assert.ok(programs.size<=8,programs.size)
      assert.deepEqual(instances.sort((a,b)=>a-b),[1,6,7,47])
      world.place.stay=true
      for(let n=0;n<=56*60;n++){
        const time=n/60-30
        world.step({dt:1/60,music:{release:time>=0&&time<.5?1:0,after:time<0?0:1,build:time<0?Math.max(0,Math.min(1,(time+7)/7)):0,gather:0,low:.25,hitKick:0},her:ALONE})
        if(time>=17.5)world.place.see(world.eye,0,Math.max(0,1-(time-17.5)/3),new THREE.Vector3(0,0,0))
        else world.place.see(world.eye,1,1)
        if(time>=10&&time<12.95)assert.equal(u.uFlame.value,0)
        if(time>=19&&Number.isInteger(time)){
          const p=silhouette(world,u)
          assert.ok(p.l>=-1&&p.r<=1&&p.b>=-1&&p.t<=1,JSON.stringify(p))
          assert.ok(p.height>=1/3&&p.height<=.5,JSON.stringify(p))
        }
      }
    } finally {world.dispose()}
  }
})
