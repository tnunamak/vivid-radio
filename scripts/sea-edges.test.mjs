import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import * as THREE from "three"
import {squareShows} from "../public/sea/figure-cloth.js"
import {create} from "../public/sea/morph.js"
import {skinVisibility} from "../public/sea/figure-parts.js"
test("the cloth culling sphere contains the visible sheet envelopes and three percent room",()=>{
 const cloth=readFileSync("public/sea/figure-cloth.js","utf8"), bounds=Function(cloth.slice(cloth.indexOf("const PATCHES ="),cloth.indexOf("// What a square"))+";return patchBounds")(), source=readFileSync("public/sea/figure.js","utf8"), [x,y,z,r]=source.match(/wide = off\(([^)]+)\)/)[1].split(",").map(Number)
 let far=0;const N=120
 for(let p=0;p<2;p++)for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=i/N,b=(i+1)/N,c=j/N,d=(j+1)/N;if(!squareShows(a,b,c,d,!!p))continue;const q=bounds(a,b,c,d,!!p);for(const X of q.slice(0,2))for(const Y of q.slice(2,4))for(const Z of q.slice(4,6))far=Math.max(far,Math.hypot(X-x,Y-y,Z-z))}
 assert.ok(r>=far*1.03,`${r} must cover ${far} plus .03`);assert.ok(r<far*1.05,`${r} is unnecessarily wide`)
})
test("a part of the sleeping giant that is not carved yet is asked for without a fault, and draws nothing",()=>{
 const empty=new THREE.BufferGeometry(), camera=new THREE.PerspectiveCamera(), group=new THREE.Group()
 for(const split of [false,true]) assert.deepEqual(skinVisibility(THREE).use(empty,"head",camera,group,new THREE.Matrix4(),split),{whole:empty,soft:empty})
})
test("the changing form fades both ways against the actual background without an opaque zero",()=>{
 let s=7;const random=()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296
 const water={uniforms:{},glsl:"",morphTest:{place:[0,0,0],at:()=>0,chain:["shell","flower"]}},part=create({THREE,water,random,quality:{detail:.5}}), material=part.object.children[0].material,camera=new THREE.PerspectiveCamera(50,412/860,.1,400), lead={position:new THREE.Vector3(),velocity:new THREE.Vector3(0,0,-1),forward:new THREE.Vector3(0,0,-1)}
 const at=d=>{camera.position.set(0,0,d);camera.lookAt(0,0,0);part.step({t:0,dt:1/60,music:{},life:.6,lead,camera});part.draw({camera});return {show:material.uniforms.uShow.value,alpha:material.blendAlpha,colour:material.blendColor.toArray(),depth:material.depthWrite,visible:part.object.children.some(m=>m.visible)}}
 try{assert.equal(at(118).visible,false);let a=at(117.99);assert.ok(a.visible&&a.show<.00001);assert.equal(a.alpha,a.show);assert.deepEqual(a.colour,[a.show,a.show,a.show]);assert.equal(a.depth,false);assert.equal(material.blendSrc,THREE.ConstantColorFactor);assert.equal(material.blendDst,THREE.OneMinusConstantColorFactor);assert.equal(material.forceSinglePass,true);const mid=at(107);assert.ok(Math.abs(mid.show-.5)<1e-6);assert.equal(at(96).show,1);assert.deepEqual(at(107),mid);assert.equal(at(118).visible,false)}finally{part.dispose()}
})
