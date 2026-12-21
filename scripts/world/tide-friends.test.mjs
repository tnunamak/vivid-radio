import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createTideFriends} from "../../public/tide-friends.mjs";

function setup(aspect=390/844){
  const scene=new THREE.Scene();
  const template=new THREE.Mesh(new THREE.SphereGeometry(.2,12,8),new THREE.MeshBasicMaterial());
  template.name="source-pearl";
  template.position.set(.2,-.1,.08);
  const api=createTideFriends(THREE,scene,template), root=scene.getObjectByName("tide-friends");
  const camera=new THREE.PerspectiveCamera(48,aspect,.05,80);
  camera.position.set(0,0,6);
  const center=new THREE.Vector3();
  return {api,root,camera,center,scene,template,
    frame:(t,options={})=>api.update(t,{center,camera,...options})};
}
const close=(p,q,e=1e-8)=>assert.ok(p.distanceTo(q)<e,p.toArray()+" vs "+q.toArray());
const poses=root=>root.children.map(o=>[
  o.visible,o.position.toArray(),o.quaternion.toArray(),o.children[0].scale.toArray(),
]);

test("restore reveals up to three distinct borrowed friends, not an origin flash or double award",()=>{
  const f=setup();
  f.api.sync(300);
  assert.equal(f.root.children.length,3);
  assert.ok(f.root.children.every(o=>!o.visible));
  f.frame(15);
  const friends=[...f.root.children];
  assert.ok(friends.every(o=>o.visible));
  const scale=friends.map(o=>o.children[0].scale.toArray());
  assert.equal(new Set(scale.map(x=>x.join())).size,3);
  assert.equal(friends[0].getObjectByName("source-pearl").geometry,f.template.geometry);
  assert.equal(friends[0].getObjectByName("source-pearl").material,f.template.material);
  assert.deepEqual(f.template.position.toArray(),[.2,-.1,.08]);
  f.api.sync(4,new THREE.Vector3(0,1,2));
  f.frame(15);
  assert.deepEqual(f.root.children,friends);
  f.api.sync(1);
  assert.deepEqual(f.root.children,[friends[0]]);
  assert.equal(friends[1].parent,null);
  f.api.dispose();
});

test("the new pearl starts at release, then joins company without disturbing the resident",()=>{
  const f=setup(), release=new THREE.Vector3(3,2,-1);
  f.center.set(1,2,3);
  f.api.sync(1);f.frame(21);
  const resident=poses(f.root)[0];
  f.api.sync(2,release);
  release.set(80,80,80);
  f.frame(21);
  assert.deepEqual(poses(f.root)[0],resident);
  const second=f.root.children[1];
  close(second.position,new THREE.Vector3(3,2,-1));
  const start=second.position.clone();
  f.frame(22);
  assert.ok(second.position.distanceTo(new THREE.Vector3(3,2,-1))>.2);
  f.frame(25);
  assert.ok(second.position.distanceTo(start)>1);
  assert.ok(second.position.distanceTo(f.center)>1);
  f.api.dispose();
});

test("a rebase translates poses without editing center, camera, or the template",()=>{
  const f=setup(), release=new THREE.Vector3(3,-2,1);
  f.api.sync(2,release);f.frame(20);f.frame(21);
  const before=f.root.children.map(o=>o.position.clone());
  const delta=new THREE.Vector3(511,-42,188);
  f.center.add(delta);f.camera.position.add(delta);
  f.frame(21);
  f.root.children.forEach((o,i)=>close(o.position,before[i].clone().add(delta)));
  close(f.center,delta);
  close(f.camera.position,delta.clone().add(new THREE.Vector3(0,0,6)));
  close(release,new THREE.Vector3(3,-2,1));
  assert.deepEqual(f.camera.quaternion.toArray(),[0,0,0,1]);
  f.api.dispose();
});

test("normal company stays off the centerline and reads as a group at portrait and landscape sizes",()=>{
  for(const aspect of [390/844,844/390]){
    const f=setup(aspect);
    f.api.sync(3);f.frame(3,{reduced:true});f.camera.updateMatrixWorld();
    const positions=f.root.children.map(o=>o.position);
    assert.ok(positions.every(p=>Math.abs(p.x)>.55));
    assert.ok(positions.slice(1).every((p,i)=>p.distanceTo(positions[i])>.85));
    assert.ok(positions.every(p=>{
      const ndc=p.clone().project(f.camera);
      return Math.abs(ndc.x)<.85&&Math.abs(ndc.y)<.85;
    }));
    f.api.dispose();
  }
});

test("poses depend on scene time, while reduced motion ignores time and pulse",()=>{
  const a=setup(),b=setup(),release=new THREE.Vector3(1,-1,0);
  for(const f of [a,b]){f.api.sync(3,release);f.frame(5);}
  for(const t of [5.1,5.5,6.0]) a.frame(t,{pulse:1});
  a.frame(6.4);b.frame(6.4);
  assert.deepEqual(poses(a.root),poses(b.root));
  assert.ok(a.root.children.every(o=>o.visible));
  a.frame(7,{reduced:true,pulse:1});
  const frozen=poses(a.root);
  a.frame(777,{reduced:true,pulse:0});
  assert.deepEqual(poses(a.root),frozen);
  a.api.dispose();b.api.dispose();
});

test("disposal is idempotent and never releases borrowed GPU resources",()=>{
  const f=setup();
  let released=0;
  for(const resource of [f.template.geometry,f.template.material]) resource.addEventListener("dispose",()=>released++);
  f.api.sync(3);f.frame(7);
  f.api.dispose();f.api.dispose();
  f.api.sync(3);f.frame(8);
  assert.equal(f.scene.children.length,0);
  assert.equal(f.root.children.length,0);
  assert.equal(released,0);
  f.template.geometry.dispose();f.template.material.dispose();
  assert.equal(released,2);
});

test("a freed swimmer reads at near and far camera distances, and never crosses the near plane",()=>{
  for(const [w,h] of [[390,844],[718,390],[1366,768]]) {
    for(const depth of [.5,6,12,25]){
      const f=setup(w/h), camera=f.camera;
      camera.fov=58; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      f.api.sync(1,new THREE.Vector3(0,0,6-depth));
      const width=()=>{
        const n=f.root.children[0];
        if(!n.visible)return 0;
        f.root.updateMatrixWorld(true);
        const mesh=n.getObjectByName("source-pearl");
        const edge=x=>new THREE.Vector3(x,0,0).applyMatrix4(mesh.matrixWorld).project(camera).x;
        return (edge(.208)-edge(-.208))*w/2;
      };
      f.frame(0,{width:w,height:h});
      const released=width();
      assert.ok(released>=18 && released<=32,JSON.stringify({w,h,depth,released}));
      f.frame(5,{width:w,height:h});
      const settled=width();
      assert.ok(settled>=13 && settled<=24,JSON.stringify({w,h,depth,settled}));
      f.api.dispose();
    }
  }
  const f=setup();
  f.api.sync(1,new THREE.Vector3(0,0,5.98));
  f.frame(1,{width:390,height:844});
  assert.equal(f.root.children[0].visible,false);
});
