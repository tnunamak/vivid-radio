import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createTideGlass as make} from "../../public/tide-glass.mjs";
const point = new THREE.Vector3();
function mesh(root, name) {
  const o = root.getObjectByName(name);
  assert.ok(o?.isMesh, name);
  return o;
}
function eachVertex(o, fn) {
  const pos = o.geometry.attributes.position;
  for (let i=0;i<pos.count;i++) fn(point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld));
}
function pose(x, t, f, pulse, progress) {
  x.update(t, f, pulse, progress);
  x.root.updateMatrixWorld(true);
}
function viewSpan(o, camera) {
  let l=Infinity, r=-Infinity, b=Infinity, t=-Infinity;
  eachVertex(o, p => {
    p.project(camera);
    l=Math.min(l,p.x); r=Math.max(r,p.x); b=Math.min(b,p.y); t=Math.max(t,p.y);
  });
  return [r-l,t-b];
}
test("glass has one seeded silhouette, a contained heart, and a bounded render budget", () => {
  const shapes = new Set();
  for (let seed=0;seed<24;seed++) {
    const x=make(THREE,seed);
    assert.ok(x.root.isObject3D);
    const front=mesh(x.root,"front membrane");
    assert.equal(front.geometry,mesh(x.root,"back membrane").geometry);
    const shell=front.geometry.attributes.position;
    const box=front.geometry.computeBoundingBox() ?? front.geometry.boundingBox;
    assert.ok(box.max.z-box.min.z > .49, "the glass is a volume");
    const silhouette=[];
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      let support=-Infinity;
      for(let j=0;j<shell.count;j++) support=Math.max(support,shell.getX(j)*Math.cos(a)+shell.getY(j)*Math.sin(a));
      silhouette.push(Math.round(support*100));
    }
    shapes.add(silhouette.join());
    let draws=0, triangles=0;
    x.root.traverse(o => {
      if(!o.isMesh) return;
      draws += o.material.transparent && o.material.side === THREE.DoubleSide && !o.material.forceSinglePass ? 2 : 1;
      triangles += o.geometry.index.count/3;
      assert.equal(o.material.depthWrite,false);
    });
    assert.ok(draws<=5 && triangles<3700);
    for(const t of [0,.19,3.2,39.7,59,1800]) for(const v of [0,1]){
      pose(x,t,v,1-v,v);
      x.root.traverse(o => {
        if(o.isMesh) eachVertex(o,p => {
          assert.ok(Number.isFinite(p.lengthSq()) && p.lengthSq()<=1, o.name);
          if(o.name==="swimming pearl") assert.ok(Math.hypot(p.x,p.y)<.46,"pearl stays inside the frontal shell");
        });
      });
    }
    x.dispose();
  }
  assert.ok(shapes.size>=18,"shape variety is geometric, not just palette");
});

test("a frontal pass reads a pearl at distance and has depth up close", () => {
  const camera = new THREE.PerspectiveCamera(42,390/844,.05,100);
  for (const seed of [2,7,11,22]) {
    const x=make(THREE,seed);
    pose(x,2,0,0,0);
    const glass=mesh(x.root,"front membrane"), pearl=mesh(x.root,"swimming pearl");
    camera.position.set(0,0,24);
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    const [width]=viewSpan(glass,camera), [heart]=viewSpan(pearl,camera);
    assert.ok(width*195>20 && heart*195>6,"distinct frontal shapes at a narrow distant scale");
    camera.position.set(.58,.20,2.6);
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    const [close]=viewSpan(glass,camera);
    assert.ok(close>width*6);
    x.dispose();
  }
});

test("pose is seekable; focus, pulse and earned growth affect different details", () => {
  const a=make(THREE,16), b=make(THREE,16);
  const describe = obj => {
    const parts=[];
    obj.root.traverse(o => { if(o.isMesh) parts.push(o.matrixWorld.toArray()); });
    return parts;
  };
  const shell = x => mesh(x.root,"front membrane");
  assert.deepEqual(Array.from(shell(a).geometry.attributes.position.array),Array.from(shell(b).geometry.attributes.position.array));
  pose(a,6,.4,.8,.6);
  pose(b,95,1,0,1);
  pose(b,6,.4,.8,.6);
  assert.deepEqual(describe(a),describe(b));
  pose(a,11,0,0,0);
  const jelly=mesh(a.root,"swimming pearl"), motes=mesh(a.root,"current of lights");
  const first = jelly.position.clone(), squeeze = jelly.scale.x, current = motes.scale.x;
  pose(a,11,1,0,0);
  assert.notDeepEqual(jelly.position.toArray(),first.toArray());
  assert.equal(jelly.scale.x,squeeze);
  pose(a,11,1,1,1);
  assert.ok(jelly.scale.x<squeeze);
  assert.ok(motes.scale.x>current);
  assert.equal(shell(a).material.uniforms.bloom.value,1);
  const pos=shell(a).geometry.attributes.position;
  pose(a,Infinity,NaN,-4,500);
  assert.ok(describe(a).flat().every(Number.isFinite));
  assert.equal(shell(a).material.uniforms.focus.value,0);
  assert.equal(shell(a).material.uniforms.pulse.value,0);
  assert.equal(shell(a).material.uniforms.bloom.value,1);
  assert.equal(shell(a).geometry.attributes.position,pos);
  a.dispose();
  b.dispose();
});

test("dispose detaches the root and releases each owned resource once", () => {
  const room=new THREE.Group();
  const a=make(THREE,3), b=make(THREE,3);
  room.add(a.root,b.root);
  const resources=new Map();
  a.root.traverse(o => {
    if(o.isMesh) for(const r of [o.geometry,o.material]){
      if(resources.has(r)) continue;
      resources.set(r,0);
      r.addEventListener("dispose",()=>resources.set(r,resources.get(r)+1));
    }
  });
  assert.equal(resources.size,9,"four geometries and five materials");
  a.dispose();
  a.dispose();
  a.update(1,1,1,1);
  assert.deepEqual(room.children,[b.root]);
  assert.equal(a.root.children.length,0);
  assert.ok([...resources.values()].every(n=>n===1));
  b.dispose();
});
