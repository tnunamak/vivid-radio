// A slow total eclipse, above an endless plain of dark silk. The horizon responds
// slowly; the diamond and the bright strands occupy only a small part of the picture.
import {createGround} from "./night-eclipse-ground.js"
export const about = {name:"eclipse", says:"the last sunlight thins into a white crown above a plain of dark silk"}
const sat = x => Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const SKY = `
uniform float uT,uCover,uTotal,uFull,uSeed,uApproach;
const vec3 SUN=vec3(0.,.164,-.98646);
const float R=.050;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
vec3 sky(vec3 d){
 d=normalize(d);
 float h=max(0.,d.y), belt=exp(-abs(d.y)*22.);
 float drain=smoothstep(.02,.88,uCover);
 vec3 ink=mix(vec3(.007,.014,.036),vec3(.002,.006,.020),smoothstep(0.,.65,h));
 vec3 horizon=mix(vec3(.12,.061,.033),vec3(.16,.079,.050),uTotal);
 vec3 day=mix(vec3(.061,.115,.205),vec3(.27,.22,.19),exp(-h*7.));
 vec3 dusk=ink+horizon*belt*(.75+.5*uTotal)+vec3(.024,.034,.064)*exp(-h*5.);
 vec3 col=mix(day,dusk,drain);
 vec2 p=vec2(dot(d,vec3(1.,0.,0.)),dot(d,normalize(cross(vec3(1.,0.,0.),SUN))));
 // The sun basis is locally tangent. Behind it, only the ambient sky.
 if(dot(d,SUN)>0.){
   float rad=R*mix(.61,1.17,uApproach);
   vec2 off=vec2(mix(rad*2.6,0.,uCover),.003*(1.-uCover));
   float r=length(p),a=atan(p.y,p.x+1e-8),rm=length(p-off);
   float disk=1.-smoothstep(rad-.0011,rad+.0011,r), moon=1.-smoothstep(rad*1.025-.0010,rad*1.025+.0010,rm);
   float outer=max(0.,r/rad-1.);
   float strandA=pow(.5+.5*cos(a*17.+outer*3.8*sin(a*3.+.6)+.38*sin(uT*.16+a)),12.);
   float strandB=pow(.5+.5*cos(a*39.+outer*5.9*sin(a*5.-.9)),8.);
   float strandC=pow(.5+.5*cos(a*73.-outer*9.3*sin(a*6.+.2)),15.);
   float wing=(.26+.74*pow(.5+.5*cos(a*2.-.38),1.35))*(.65+.35*sin(a*3.1+.8*sin(a*2.)));
   float fine=pow(.5+.5*cos(a*137.+outer*7.*sin(a*5.+.9)),22.);
   float streamer=pow(.5+.5*cos(a*3.+.8+.14*outer),15.)*exp(-outer*.81);
   float corona=exp(-outer*1.75)*(strandA*.66+strandB*.28+strandC*.24+fine*.20+.10)*wing+streamer*(.025+.115*strandB);
   float inner=exp(-abs(r-rad)*86.)*.38;
   float mask=smoothstep(rad-.0008,rad+.0018,r);
   col+=vec3(.78,.74,.60)*corona*mask*(.025+2.75*uTotal);
   col+=vec3(.84,.65,.38)*inner*(.11+.58*uTotal)*mask;
   col+=vec3(5.9,5.6,4.8)*disk*(1.-moon);
   col+=vec3(.30,.21,.13)*exp(-r*13.)*(1.-drain);
   float rose=pow(.5+.5*cos(a*5.+.8),24.)*exp(-pow((r-rad*1.045)/(rad*.055),2.));
   col+=vec3(1.25,.16,.09)*rose*uTotal;
   col+=vec3(.13,.079,.033)*exp(-r*7.)*(1.-uTotal)*.38;
   // The occulting disc is dark but does not blot out the corona outside its edge.
   col*=1.-moon*disk*.985;
   vec2 bead=vec2(-rad*.99,0.);
   float diamond=exp(-dot(p-bead,p-bead)*68000.)*(.48+.24*pow(.5+.5*cos(a*3.),2.));
   col+=vec3(2.05,1.40,.62)*diamond*(1.-smoothstep(.995,1.,uCover))*.33;
 }
 // Sparsely spaced fixed stars. They never pulse together.
 vec2 g=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))*83.;
 vec2 id=floor(g),f=fract(g), k=vec2(hash(id),hash(id+11.17));
 float star=1.-smoothstep(.018,.075,length(f-mix(vec2(.2),vec2(.8),k)));
 col+=vec3(.24,.35,.47)*star*step(.965,k.x)*uTotal*.7*smoothstep(.1,.25,d.y);
 return col;
}`
export function create({THREE,seed,width,height,quality,random}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(52,width/Math.max(1,height),.1,4200),resources=[];
 const u={uT:{value:0},uCover:{value:0},uTotal:{value:0},uFull:{value:0},uSeed:{value:(seed%997)*.041},uLow:{value:0},uApproach:{value:0}};
 const add=(g,vs,fs,opts={})=>{const m=new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,toneMapped:false,...opts});const x=new THREE.Mesh(g,m);scene.add(x);resources.push(g,m);return x};
 const dome=add(new THREE.SphereGeometry(1900,40,24),`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,SKY+`varying vec3 vDir;void main(){gl_FragColor=vec4(sky(vDir),1.);}`,{side:THREE.BackSide,depthWrite:false});
 dome.renderOrder=-1;dome.frustumCulled=false;
 const ground=createGround({THREE,scene,u,sky:SKY,detail:Math.max(.5,Math.min(1,quality?.detail??.7)),random});
 let elapsed=0,cover=0,total=0,full=0,low=0,hold=0,approach=0,stand=0,last=false;
 eye.position.set(0,2.45,7);eye.lookAt(0,4.8,-55);
 return {scene,eye,step({dt,music}){dt=Math.min(.05,Math.max(0,Number.isFinite(dt)?dt:0));elapsed+=dt;
   const m=music||{},f=sat(m.after),g=sat(m.gather),b=sat(m.build),on=sat(m.release)>.15;
   if(on&&!last)hold=1;last=on;hold*=Math.exp(-dt*.16);
   full+=(f-full)*(1-Math.exp(-dt*.62));low+=(sat(m.low)-low)*(1-Math.exp(-dt*1.3));
   const goal=Math.max(b*.77+g*.21,Math.max(hold*.995,f*.995));cover+=(goal-cover)*(1-Math.exp(-dt*1.1));
   const tGoal=Math.max(f,hold)*sat((cover-.83)/.14);total+=(tGoal-total)*(1-Math.exp(-dt*.8));
   approach+=(Math.max(hold,f)-approach)*(1-Math.exp(-dt*.51));u.uApproach.value=approach;
   u.uT.value=elapsed;u.uCover.value=cover;u.uTotal.value=total;u.uFull.value=full;u.uLow.value=low;
   ground.step(dt,low,total,full);
   const x=.9*Math.sin(elapsed*.07),z=7-7.5*approach,want=ground.height(x,z-1.5);stand+=(want-stand)*(1-Math.exp(-dt*1.5));
   eye.position.set(x,Math.max(stand+2.5-.7*approach,ground.height(x,z)+1.1),z);eye.lookAt(.5*x,eye.position.y+2.5-.2*total,z-64);
   dome.position.copy(eye.position);
 },resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()},dispose(){ground.dispose();for(const r of resources)r.dispose()}}
}
