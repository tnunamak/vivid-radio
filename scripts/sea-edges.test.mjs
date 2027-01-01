import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import * as THREE from "three"
import {squareShows} from "../public/sea/figure-cloth.js"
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
