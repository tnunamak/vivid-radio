// Integration-only: run with the staged Tideglass modules, no renderer.
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createTideGlass} from "../../public/tide-glass.mjs";
import {createTideFriends} from "../../public/tide-friends.mjs";
import {poolFor} from "../../public/tide-log.mjs";

const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
function pearl(node){
  const named=node.getObjectByName("swimming pearl");
  if(named?.isMesh)return named;
  const matches=[];
  node.traverse(o=>{
    if(o.isMesh&&o.material?.uniforms?.water?.value?.isColor&&o.geometry?.index)matches.push(o);
  });
  assert.equal(matches.length,1,"must identify exactly one pearl per friend");
  return matches[0];
}
function identity(mesh){
  assert.ok(mesh.isMesh&&mesh.geometry?.index,"pearl must be an indexed mesh");
  const color=mesh.material?.uniforms?.water?.value;
  assert.ok(color?.isColor,"pearl glass material must expose its water tint");
  return {
    position:Buffer.from(bytes(mesh.geometry.attributes.position.array)),
    indices:Buffer.from(bytes(mesh.geometry.index.array)),
    water:color.toArray(),
  };
}
function watch(seen,node){
  node.traverse(o=>{
    if(!o.isMesh)return;
    for(const entry of [o.geometry,...(Array.isArray(o.material)?o.material:[o.material])]){
      if(!entry||seen.has(entry))continue;
      seen.set(entry,0);
      entry.addEventListener("dispose",()=>seen.set(entry,seen.get(entry)+1));
    }
  });
}
function captives(indices){
  return indices.map(index=>{
    const glass=createTideGlass(THREE,poolFor(index).seed);
    return {glass,body:identity(pearl(glass.root))};
  });
}

test("each other pool's released pearl matches its captive in position/index bytes and water colour",()=>{
  const indices=[0,1,2,3,7,12,19,27], reference=captives(indices);
  const host=createTideGlass(THREE,poolFor(31).seed);
  const owned=new Map();
  watch(owned,host.root);
  try{
    for(let i=0;i<indices.length;i++){
      const mesh=host.companion(poolFor(indices[i]).seed);
      watch(owned,mesh);
      mesh.position.set(20,-13,18);
      mesh.scale.set(.7,1.8,.35);
      assert.deepEqual(identity(mesh),reference[i].body,"counterpart has wrong pool identity: "+indices[i]);
    }
    assert.ok(new Set(reference.map(r=>r.body.position.toString("base64"))).size>=3,
      "oracle needs genuinely distinct captive geometry, not a constant template");
    assert.ok(reference.some((r,i)=>i>0&&r.body.water.some((channel,j)=>channel!==reference[0].body.water[j])),
      "test pool selection should witness more than one water tint");
    assert.ok([...owned.values()].every(n=>n===0),"nothing owned should dispose while captives are live");
  }finally{
    host.dispose();
    host.dispose();
    for(const r of reference)r.glass.dispose();
  }
  assert.ok(owned.size>0&&[...owned.values()].every(n=>n===1),"glass disposes each reachable owned resource once");
});

test("sync keeps the latest three real animals oldest-first without re-awarding or releasing borrowed assets",()=>{
  const scene=new THREE.Scene(), host=createTideGlass(THREE,poolFor(12).seed);
  const references=captives([0,1,2,3]), owned=new Map(), calls=[];
  watch(owned,host.root);
  const friends=createTideFriends(THREE,scene,pearl(host.root),index=>{
    assert.ok(Number.isSafeInteger(index)&&index>=0&&index<4,"callback receives a zero-based pool index");
    calls.push(index);
    const mesh=host.companion(poolFor(index).seed);
    watch(owned,mesh);
    return mesh;
  });
  const root=scene.getObjectByName("tide-friends");
  assert.ok(root?.isObject3D);
  const check=indices=>{
    assert.equal(root.children.length,3);
    for(let i=0;i<indices.length;i++){
      const o=root.children[i];
      o.position.set(i*7,4-i,9);
      o.rotation.set(.4,1+i,-.22);
      o.scale.set(.44,2,1.2);
      assert.deepEqual(identity(pearl(o)),references[indices[i]].body,"wrong pearl/order at slot "+i);
    }
  };
  try{
    friends.sync(3);
    assert.deepEqual(calls,[0,1,2]);
    check([0,1,2]);
    friends.sync(4,new THREE.Vector3(3,2,-1));
    assert.ok(calls.includes(3),"the fourth cleared pool never supplied a companion");
    check([1,2,3]);
    const seenCalls=calls.slice(), seenNodes=root.children.slice();
    friends.sync(4,new THREE.Vector3(-20,3,6));
    check([1,2,3]);
    assert.deepEqual(calls,seenCalls,"repeated count re-awarded an animal");
    assert.deepEqual(root.children.map(o=>o.uuid),seenNodes.map(o=>o.uuid),"repeated count respawned the group");
    assert.ok([...owned.values()].every(n=>n===0),"rolling the newest three released a borrowed asset early");
    friends.dispose();
    assert.ok(!scene.getObjectByName("tide-friends"),"disposal must detach the friends");
    assert.ok([...owned.values()].every(n=>n===0),"friends disposed resources borrowed from glass");
  }finally{
    friends.dispose();
    host.dispose();
    host.dispose();
    for(const r of references)r.glass.dispose();
  }
  assert.ok([...owned.values()].every(n=>n===1),"glass owns disposal after friends detach");
});
