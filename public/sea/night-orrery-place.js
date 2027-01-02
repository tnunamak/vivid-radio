// The returning camera is borrowed from the stage. Its own pose is restored by the stage
// after the draw; the compensated box must survive that restoration.
import {createLookBack} from "./night-leave.js"
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>{const k=sat(x);return k*k*(3-2*k)},soft=x=>{const k=sat(x);return k*k*k*(k*(k*6-15)+10)};
export const SHUT=[-30,-13,-46,30,25,12],WIDE=[-39,-13,-49,39,40,12];
export function makeReturn(THREE){
 const oldP=new THREE.Vector3(),oldQ=new THREE.Quaternion(),q=new THREE.Quaternion(),back=new THREE.Quaternion(),aim=new THREE.Vector3(),corner=new THREE.Vector3(),bound=new Float64Array(6);
 const lookBack=createLookBack(THREE);let gone=-1,seenOwn=0;
 return {get gone(){return gone},tick(dt){if(gone>=0)gone+=dt},see(e,own,she,box,released){
   const mine=own<1;if(mine&&gone<0){if(released&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
   const k=mine&&gone>=0?ease((gone-.3)/3.5):0,scale=1-.35*k;
   if(mine&&gone>=0){lookBack.from(e,gone);oldP.copy(e.position);oldQ.copy(e.quaternion);const fly=soft(gone/5.6),hold=ease(gone/3),face=hold;
     e.position.x-=e.position.x*hold;e.position.y+=5*fly;e.position.z+=84*fly;
     const tan=1/Math.abs(e.projectionMatrix.elements[0]),fit=WIDE[5]*scale+(WIDE[3]*scale+Math.abs(e.position.x)*.2)/(Math.max(.06,tan)*.93);e.position.z+=Math.max(0,fit-e.position.z)*k*face;
     q.copy(e.quaternion);aim.set(0,(WIDE[1]+WIDE[4])*.5*scale,(WIDE[2]+WIDE[5])*.5*scale);const point=()=>{e.lookAt(aim);e.quaternion.slerp(q,1-face);e.updateMatrixWorld()};point();
     // How far back all of it is in the picture is known from the first moment; the lens goes there little by little.
     if(gone>.3){const from=e.position.z,cut=()=>{for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0]*scale,WIDE[i&2?4:1]*scale,WIDE[i&4?5:2]*scale).applyMatrix4(e.matrixWorldInverse);if(corner.z>-.5)return true;corner.applyMatrix4(e.projectionMatrix);if(Math.max(Math.abs(corner.x),Math.abs(corner.y))>.97)return true}return false};
      if(cut()){let lo=from,hi=from+180;for(let n=0;n<14;n++){e.position.z=(lo+hi)*.5;point();if(cut())lo=e.position.z;else hi=e.position.z}e.position.z=from+(hi-from)*face*ease((gone-.3)/3.7);point()}}
     lookBack.to(e,oldP,oldQ);back.copy(e.quaternion).invert();bound.set([Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0]*scale,WIDE[i&2?4:1]*scale,WIDE[i&4?5:2]*scale).sub(e.position).applyQuaternion(back).applyQuaternion(oldQ).add(oldP);for(let j=0;j<3;j++){const x=corner.getComponent(j);bound[j]=Math.min(bound[j],x);bound[j+3]=Math.max(bound[j+3],x)}}for(let i=0;i<6;i++)box[i]=bound[i];
     if(she)she.sub(oldP).applyQuaternion(q.copy(oldQ).invert()).applyQuaternion(e.quaternion).add(e.position)
   }
   return {k,scale,own:own*(1-k)}
 }};
}
