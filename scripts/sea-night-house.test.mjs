import assert from "node:assert/strict"
import test from "node:test"
import {HERE,THREE,paper,make,worldOf} from "./night/made.mjs"
import {shadersOf} from "./night/shaders.mjs"

test("house makes a sparse upright procession and returns as one complete house",async()=>{
 const {world:w}=make(await worldOf(HERE,"house"),paper(),{quality:{detail:1},width:412,height:892})
 const town=w.scene.children.find(o=>o.geometry?.attributes.aKind&&o.geometry.attributes.aKind.count>100),u=town.material.uniforms,tab=u.tRoom.value.image.data,N=u.tRoom.value.image.height-2,hero=7*22+10
 const she=new THREE.Vector3(), music=t=>({release:t>=0&&t<.6?1:0,after:t>=0&&t<17?1:0,low:.4,build:t<0?.55:0,gather:t<0?.3:0,hitKick:0,level:.55})
 const ext=new THREE.PerspectiveCamera(58,412/892,.3,900),ts=[-24,-14,-7,-3,0,1,2,5,8,12,17,17.5,18,19,24],rows=[]
 let peak=0
 for(let n=-24*60;n<=24*60;n++){
   const t=n/60;w.step({dt:1/60,music:music(t)});let e=w.eye
   if(t< -7){ext.position.set(3,18,t< -18?130:82);ext.lookAt(1.56,18,1);ext.updateMatrixWorld();e=ext;w.place.see(e,0,0,she)}
   else {const age=Math.min(1,Math.max(0,(t-17)/7)),own=1-age*age*(3-2*age);w.place.see(e,own,own===1?1:1-own,she)}
   let tri=0;w.scene.traverseVisible(o=>{if(o.isMesh){const g=o.geometry;tri+=(g.index?.count??g.attributes.position.count)/3*(g.isInstancedBufferGeometry?g.instanceCount:o.isInstancedMesh?o.count:1)}});peak=Math.max(peak,tri)
   if(!ts.includes(t))continue
   let rooms=0;for(let i=0;i<N;i++)if(tab[i*28+3]>.025)rooms++
   const h=new THREE.Vector3(tab[hero*28],tab[hero*28+1]+.8,tab[hero*28+2]).project(e), door=new THREE.Vector3(1.56,1.56,8.84).add(u.uTownShift.value).project(e),bounds=[Infinity,Infinity,-Infinity,-Infinity]
   if(town.visible){const a=town.geometry.attributes.position;for(let i=0;i<a.count;i+=8){const p=new THREE.Vector3().fromBufferAttribute(a,i).add(u.uTownShift.value).project(e);if(p.z>=-1&&p.z<=1){bounds[0]=Math.min(bounds[0],p.x);bounds[1]=Math.min(bounds[1],p.y);bounds[2]=Math.max(bounds[2],p.x);bounds[3]=Math.max(bounds[3],p.y)}}}
   assert.ok(h.toArray().every(Number.isFinite)&&door.toArray().every(Number.isFinite))
   rows.push({t,rooms,tri,town:town.visible,shift:u.uTownShift.value.toArray().map(x=>+x.toFixed(2)),hero:h.toArray().map(x=>+x.toFixed(2)),door:door.toArray().map(x=>+x.toFixed(2)),bounds:town.visible?bounds.map(x=>+x.toFixed(2)):null})
   if(t===5||t===8||t===12){
     assert.equal(rooms,28);assert.ok(tab[hero*28+8]>.9);assert.ok(Math.abs(h.x)<.6&&Math.abs(h.y)<.75);assert.ok(tri>0)
     const spans=[Infinity,Infinity,-Infinity,-Infinity], origin=new THREE.Vector3(), rot=new THREE.Quaternion(), c=new THREE.Vector3()
     let minDepth=Infinity,heroDepth=0,hMin=Infinity,hMax=-Infinity
     for(let i=0;i<N;i++){
       const off=i*28,scale=tab[off+3];if(scale<=.025)continue
       origin.fromArray(tab,off);rot.fromArray(tab,off+4)
       const depth=-c.copy(origin).applyMatrix4(e.matrixWorldInverse).z
       if(i===hero)heroDepth=depth;else minDepth=Math.min(minDepth,depth)
       for(const x of [-tab[off+16],tab[off+16]])for(const y of [0,tab[off+17]]){
         c.set(x*scale,y*scale,0).applyQuaternion(rot).add(origin).project(e)
         if(i===hero){hMin=Math.min(hMin,c.x);hMax=Math.max(hMax,c.x)} spans[0]=Math.min(spans[0],c.x);spans[1]=Math.min(spans[1],c.y);spans[2]=Math.max(spans[2],c.x);spans[3]=Math.max(spans[3],c.y)
       }
     }
     rows.at(-1).heroWidth=+( (hMax-hMin)/2 ).toFixed(3);if(t===12){assert.ok((hMax-hMin)/2>.68&&(hMax-hMin)/2<.82);assert.ok(Math.abs(h.y)<.45)} rows.at(-1).roomBounds=spans.map(x=>+x.toFixed(2));rows.at(-1).minDepth=+minDepth.toFixed(2);rows.at(-1).heroDepth=+heroDepth.toFixed(2);assert.ok(spans.every(x=>Math.abs(x)<1),JSON.stringify({t,spans,minDepth,heroDepth}));assert.ok(minDepth<heroDepth)
   }
   if(t===17){assert.equal(town.visible,false);assert.equal(u.uTown.value,0)} if(t===17.5)assert.ok(u.uTown.value>.20&&u.uTown.value<.30);if(t===18)assert.ok(u.uTown.value>.70&&u.uTown.value<.80);if(t===17.5||t===18||t===19||t===24){assert.ok(town.visible);assert.ok(bounds.every(x=>Number.isFinite(x)&&Math.abs(x)<=1.01))}
 }
 assert.equal(rows.at(-1).rooms,0);assert.ok(peak<=120000,String(peak))
 console.log(JSON.stringify({peak,N,rows}))
 w.dispose()
 assert.ok((await shadersOf("house")).stops<=8)
})
