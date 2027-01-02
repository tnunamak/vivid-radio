// A slow total eclipse over an endless plain of dark silk. The horizon responds
// slowly; the diamond and the bright strands occupy only a small part of the picture.
import {createLeave, leaving} from "./night-leave.js"
import {createGround} from "./night-eclipse-ground.js"
import {createHer} from "./night-her.js"
import {createExterior} from "./night-eclipse-place.js"
export const about = {name:"eclipse", says:"the last sunlight thins into a white crown above a plain of dark silk"}
const sat = x => Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const SKY = `
uniform float uT,uCover,uTotal,uFull,uSeed,uApproach,uShadow,uDiamond,uSun,uRise;
const vec3 SUN=vec3(-.069,.168,-.98337); // at its largest it stands a quarter of its width above the silk
const float R=.072;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float cloudNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float plume(float a,float r,float axis,float bend,float reach,float phase){
 float c=axis+bend*r/(1.+r)+.12*sin(uT*.22+r*.65+phase);float theta=a-c;theta-=6.2831853*floor(theta/6.2831853+.5);
 float w=.25/(1.+r*.20);float x=theta/w;float band=.68*exp(-x*x)+.32*exp(-x*x*8.0);
 return band*exp(-r/reach)*(1.-smoothstep(2.7,3.85,r));
}
// Below the horizon, where the silk does not lie yet: the light of the gate runs out over slow folds and is lost in the dark.
vec3 under(vec3 d,float q){
 vec2 f=d.xz/max(-d.y,.06);float s=d.x/max(.2,-d.z);
 float folds=.5+.30*sin(f.y*2.3+1.1*sin(f.x*.8+uT*.13)+f.x*.6)+.20*sin(f.x*2.9-f.y*1.1+uT*.09);
 return vec3(.010,.011,.027)+vec3(.135,.070,.115)*exp(-q*4.6-s*s*2.2)*(.35+.65*folds)+vec3(.016,.014,.034)*folds*exp(-q*2.);
}
vec3 sky(vec3 d){
 d=normalize(d);
 float q=max(0.,-d.y-.012),low=smoothstep(0.,.11,q);vec3 deep=low>0.?under(d,q):vec3(0.);
 if(low>=1.)return deep;
 float h=max(0.,d.y), belt=exp(-abs(d.y)*22.);
 float drain=smoothstep(.02,.88,uCover);
 vec3 ink=mix(vec3(.007,.014,.036),vec3(.002,.006,.020),smoothstep(0.,.65,h));
 vec3 horizon=mix(vec3(.12,.061,.033),vec3(.16,.079,.050),uTotal);
 vec3 day=mix(vec3(.105,.137,.173),vec3(.37,.235,.196),exp(-h*7.));
 vec3 dusk=ink+horizon*belt*(.75+.5*uTotal)+vec3(.024,.034,.064)*exp(-h*5.);
 vec3 col=mix(day,dusk,drain);
 vec3 right=normalize(cross(SUN,vec3(0.,1.,0.))),up=cross(right,SUN);
 vec2 p=vec2(dot(d,right),dot(d,up));
 // The sun basis is locally tangent. Behind it, only the ambient sky.
 if(uSun>.002&&dot(d,SUN)>0.){
   vec3 bare=col;
   float rad=R*mix(.61,1.17,uApproach);
   vec2 off=vec2(mix(rad*2.6,0.,uCover),.003*(1.-uCover));
   float r=length(p),a=atan(p.y,p.x+1e-8),rm=length(p-off);
   float disk=1.-smoothstep(rad-.0011,rad+.0011,r), moon=1.-smoothstep(rad*1.025-.0010,rad*1.025+.0010,rm);
   float outer=max(0.,r/rad-1.);
   float strandA=pow(max(.5+.5*cos(a*17.+outer*3.8*sin(a*3.+.6)+.38*sin(uT*.16+a)),0.),12.);
   float strandB=pow(max(.5+.5*cos(a*39.+outer*5.9*sin(a*5.-.9)),0.),8.);
   float strandC=pow(max(.5+.5*cos(a*73.-outer*9.3*sin(a*6.+.2)),0.),15.);
   float wing=(.26+.74*pow(max(.5+.5*cos(a*2.-.38),0.),1.35))*(.65+.35*sin(a*3.1+.8*sin(a*2.)));
   // Short filaments emerge from a smooth continuous glow, not a comb across the sky.
   float stream=plume(a,outer,.28,.48,1.65+.33*uFull,.5)*.13+plume(a,outer,2.12,-.54,1.35+.25*uFull,2.5)*.095+plume(a,outer,-1.44,.64,1.12,4.2)*.056;
   float corona=exp(-outer*2.25)*(strandA*.63+strandB*.27+strandC*.17+.17)*wing+exp(-outer*2.4)*.11+stream*.84;
   float inner=exp(-abs(r-rad)*70.)*.58;
   float mask=smoothstep(rad-.0008,rad+.0018,r);
   col+=vec3(.69,.79,.88)*corona*mask*(.025+2.75*uTotal);
   col+=vec3(.82,.89,1.)*inner*(.09+.73*uTotal)*mask;
   col+=vec3(5.9,5.6,4.8)*uRise*disk*(1.-moon);
   col+=vec3(.30,.21,.13)*exp(-r*13.)*(1.-drain);
   float rose=pow(max(.5+.5*cos(a*5.+.8),0.),24.)*exp(-pow(abs((r-rad*1.045)/(rad*.055)),2.));
   col+=vec3(1.25,.16,.09)*rose*uTotal;
   col+=vec3(.13,.079,.033)*exp(-r*7.)*(1.-uTotal)*.38;
   // The occulting disc is dark but does not blot out the corona outside its edge.
   col*=1.-moon*disk*.985;
   vec2 bead=vec2(-rad*.96,rad*.26),q=p-bead;
   float diamond=exp(-dot(q,q)*63000.);
   float star=exp(-abs(q.x)*105.-abs(q.y)*1250.)+exp(-abs(q.y)*105.-abs(q.x)*1250.);
   col+=vec3(5.5,4.3,2.55)*(diamond+.15*star)*uDiamond;
   col+=vec3(1.5,.98,.38)*diamond*(1.-smoothstep(.995,1.,uCover))*.24;
   col=mix(bare,col,uSun);
 }
 // Low banks of weather cross the same sky, not a card over the sun.
 float az=atan(d.x,-d.z);
 float n0=cloudNoise(vec2(az*12.+uT*.026,2.7));
 float n1=cloudNoise(vec2(az*37.-uT*.043,d.y*43.+6.));
 float n2=cloudNoise(vec2(az*24.+uT*(.061+.12*uTotal),d.y*94.+1.));
 float y0=.096+.012*(n0-.5),w0=.020+.012*n0;
 float q0=(d.y-y0+.009*(n1-.5))/w0, q1=(d.y-(.052+.013*(n1-.5)))/.025, q2=(d.y-(.151+.024*(n0-.5)+.015*uTotal*sin(uT*.20+az*8.)))/.018;
 float bank0=exp(-q0*q0)*(.65+.35*smoothstep(.13,.76,n2));
 float bank1=exp(-q1*q1)*(.36+.45*n2);
 float wisps=exp(-q2*q2)*(.09+.28*n2)+exp(-abs(d.y-.235-.018*uTotal*sin(uT*.17+az*7.))*14.)*(.11+.09*uTotal)*n1;
 float shadow=1.-smoothstep(.008,.065,d.y-uShadow*.19);
 vec3 bankColor=mix(vec3(.17,.125,.12),vec3(.025,.034,.054),max(drain,shadow*.7));
 // Dense lower-limb weather in daylight; thin drifting veils only through totality.
 float opacity=(1.-(1.-.96*bank0)*(1.-.78*bank1)*(1.-.68*wisps))*(1.-.73*uTotal);
 col=mix(col,bankColor,clamp(opacity,0.,.97));
 float sx=(az+.069)*6.;float lightBank=exp(-sx*sx);
 float edge=(exp(-abs(q0-.88)*5.)*(.45+.55*n1)+.30*exp(-abs(q1-.8)*4.)*n2)*(1.-drain);
 col+=vec3(.22,.14,.095)*edge*(.23+.47*lightBank);
 col*=1.-shadow*.23*(1.-uTotal);
 // Sparsely spaced fixed stars. They never pulse together.
 vec2 g=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))*83.;
 vec2 id=floor(g),f=fract(g), k=vec2(hash(id),hash(id+11.17));
 float star=1.-smoothstep(.018,.075,length(f-mix(vec2(.2),vec2(.8),k)));
 col+=vec3(.24,.35,.47)*star*step(.965,k.x)*uTotal*.7*smoothstep(.1,.25,d.y);
 return mix(col,deep,low);
}`
const ease=x=>{const k=sat(x);return k*k*(3-2*k)},soft=x=>{const k=sat(x);return k*k*k*(k*(k*6-15)+10)},mix=(a,b,k)=>a+(b-a)*k;
export function* create({THREE,seed,width,height,quality,random}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(52,width/Math.max(1,height),.1,4200),resources=[];
 const by=new THREE.Vector3(0,2,-13),her=createHer(THREE,{by}),lit=new THREE.Vector4();
 const u={uSun:{value:1},uRise:{value:1},uInside:{value:1},uSky:{value:1},uOutside:{value:0},uFinish:{value:0},uScale:{value:1},...her.u,uT:{value:0},uCover:{value:0},uTotal:{value:0},uFull:{value:0},uSeed:{value:((seed??0)%997)*.041},uLow:{value:0},uApproach:{value:0},uShadow:{value:0},uDiamond:{value:0}};
 const add=(g,vs,fs,opts={})=>{const m=new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,toneMapped:false,...opts});const x=new THREE.Mesh(g,m);scene.add(x);resources.push(g,m);return x};
 yield;const dome=add(new THREE.SphereGeometry(1900,40,24),`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,SKY+`varying vec3 vDir;uniform float uSky;void main(){if(uSky<.002)discard;gl_FragColor=vec4(sky(vDir)*uSky,uSky);}`,{side:THREE.BackSide,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
 dome.renderOrder=0;dome.frustumCulled=false;
 yield;const ground=yield* createGround({THREE,scene,u,sky:SKY.slice(0,SKY.indexOf("float hash")),detail:Math.max(.5,Math.min(1,quality?.detail??.7)),random});
 const sun=yield* createExterior({THREE,scene,u,resources});const leave=createLeave(THREE,scene,{outside:sun.children.slice(),solid:[]});yield;
 const EMPTY={};let elapsed=0,cover=0,total=0,full=0,low=0,hold=0,approach=0,shadow=0,diamond=0,travel=0,stand=0,returnAge=-1,fullSeen=false,last=false,released=-1,gone=-1,seenOwn=0;
 eye.position.set(0,2.15,8);eye.lookAt(-1.8,4.3,-64);
 const SHUT=[-29,-18,-29,29,41,29],WIDE=SHUT.slice(),AWAY=100,oldP=new THREE.Vector3(),oldQ=new THREE.Quaternion(),q=new THREE.Quaternion(),back=new THREE.Quaternion(),aim=new THREE.Vector3(),corner=new THREE.Vector3(),box=new Float64Array(6);
 const site={gate:[0,2.5,15.5],box:SHUT.slice(),stay:false,glow:.14,
   see(e,own,open,she){const mine=own<1;if(mine&&gone<0){if(released>=0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
     const k=mine&&gone>=0?ease((gone-.3)/3.5):0,scale=mix(1,.65,k);sun.scale.setScalar(scale);u.uScale.value=scale;
     if(mine&&gone>=0){oldP.copy(e.position);oldQ.copy(e.quaternion);const fly=soft(gone/5.6)*(1-soft((gone-9.3)/2.5)),from=e.position.z,hold=ease(gone/3)*(1-ease((gone-7.2)/3.2)),face=ease(gone/3)*(1-ease((gone-9)/2.2));
       e.position.x-=e.position.x*hold;e.position.y+=5*fly;e.position.z+=AWAY*fly;
       // Keep the whole crown in the portrait lens even when the sea follows her sideways.
       const tan=1/Math.abs(e.projectionMatrix.elements[0]),fit=WIDE[5]*.65+(WIDE[3]*.65+Math.abs(e.position.x)*.2)/(Math.max(.06,tan)*.74);
       // Back through the door at an even pace, so that one sees its frame come in from the edges; only then far off, till the whole crown is in the picture.
       const walk=24*(gone<.5?.5*((gone/.5)**3-.5*(gone/.5)**4):gone-.25),off=soft((gone-1.35)/2.2);e.position.z=off<1?mix(from+walk,fit,off):e.position.z+Math.max(0,fit-e.position.z)*face;
       q.copy(e.quaternion);{const z=e.position.z-60,w=Math.sqrt(z*z+400);aim.set(0,11.5*scale-4,(z-w)/2)} /* at first the sun in the sea stands behind the lens: till that has passed it, it looks straight on, or it would whip round */e.lookAt(aim);e.quaternion.slerp(q,1-face);e.updateMatrixWorld();
       back.copy(e.quaternion).invert();box.set([Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0]*scale,WIDE[i&2?4:1]*scale,WIDE[i&4?5:2]*scale).sub(e.position).applyQuaternion(back).applyQuaternion(oldQ).add(oldP);for(let j=0;j<3;j++){const x=corner.getComponent(j);box[j]=Math.min(box[j],x);box[j+3]=Math.max(box[j+3],x)}}for(let i=0;i<6;i++)site.box[i]=box[i]+(i<3?-2.5:2.5);
       if(she)she.add(e.position).sub(oldP);
     }
     // There is only one black sun: the one over the plain is gone before the one she leaves is there.
     const leaves=mine&&gone>=0;u.uSun.value=leaves?1-ease(gone/1.7):1;
     const go=leaving(leaves?gone:-1,.5),stays=go.room>.002?1:0;u.uOutside.value=leaves?go.out:mine?1-ease(own):0;u.uInside.value=leaves?stays:ease(own)*ease(open);u.uSky.value=leaves?stays:ease(open);
     // Let the frame thin in the first second of the borrowed lens, without taking the crown with it.
     // On the way out it comes in softly, as the lens draws back from the door.
     const frame=leaves?go.out*ease((e.position.z-13.5*scale-7)/16):mine?1-ease((own-.02)/.18):0;
     // The sun over the plain is six times as bright as white: a sixth of it would already be the whole disc. On the way in it begins low, so that it comes up in the same second as the plain.
     u.uRise.value=mine&&!leaves?mix(.06,1,ease((own-.1)/.3)):1;
     sun.visible=Math.max(frame,u.uOutside.value)>.002;sun.userData.frame(frame);sun.userData.crown(e.position,scale,leaves?30:9);u.uEdge.value=leaves?ease((gone-.4)/.8):0;if(leaves&&stays)leave.on(go.room,go.light);else leave.off();
     dome.visible=u.uSky.value>.002;ground.cloth.visible=ground.kin.visible=u.uInside.value>.002;
     // One ground, drawn over the sky. It cannot write an opaque near edge or come up through the borrowed lens.
     u.uFloorDrop.value=mine&&u.uInside.value>.002?Math.max(0,ground.height(e.position.x,e.position.z)+1.1-e.position.y):0;
     ground.cloth.material.depthWrite=u.uInside.value>=1;
     // The sky is the dearest thing here. Where the sun or the silk hides all of it, they come first and it is not painted there.
     dome.renderOrder=!leaves&&frame>=1?4:ground.cloth.visible&&u.uInside.value>=1?1.5:0;
     const c=u.uHerAt.value,l=u.uHerLight.value;if(she)c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.15,her.radius,own));else c.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);l.copy(lit);l.w=1/(Math.max(.05,c.w)*her.reach)**2;
   }}
 const world={scene,eye,place:site,step({dt,music,her:h}){dt=Math.min(.05,Math.max(0,Number.isFinite(dt)?dt:0));elapsed+=dt;
   const m=music||EMPTY,raw=sat(m.after),g=sat(m.gather),b=sat(m.build),on=sat(m.release)>.15;
   if(on&&!last&&(!site.stay||released<0)){hold=1;returnAge=-1;fullSeen=false;released=0;gone=-1;for(let i=0;i<6;i++)site.box[i]=SHUT[i]}last=on;hold*=Math.exp(-dt*.16);
   if(released<0&&raw>.5)released=0;if(released>=0)released+=dt;if(gone>=0)gone+=dt;
   const f=(site.stay||gone>=0)&&released>=0?Math.max(raw,ease((released-8)/4)):raw;u.uFinish.value=released<0?0:ease((released-.5)/3.5);
   if(f>.86)fullSeen=true;
   if(fullSeen&&f<.70&&returnAge<0){returnAge=0;fullSeen=false}
   if(returnAge>=0)returnAge+=dt;
   const returnHold=returnAge>=0&&returnAge<2.35;
   const dGoal=returnAge>=0&&returnAge<2.0?sat(returnAge/.32):0;diamond+=(dGoal-diamond)*(1-Math.exp(-dt*(dGoal>diamond?6:3)));
   full+=(f-full)*(1-Math.exp(-dt*.62));low+=(sat(m.low)-low)*(1-Math.exp(-dt*1.3));
   const goal=Math.max(b*.77+g*.21,Math.max(hold*.995,f*.995,returnHold ? .995 : 0));cover+=(goal-cover)*(1-Math.exp(-dt*1.1));
   const tGoal=Math.max(f,hold,returnHold ? .94 : 0)*sat((cover-.83)/.14);total+=(tGoal-total)*(1-Math.exp(-dt*.8));
   approach+=(Math.max(hold,f)-approach)*(1-Math.exp(-dt*.51));u.uApproach.value=approach;
   const wallGoal=Math.max(sat(g*1.22),sat((cover-.66)/.28),f,returnHold?1:0);shadow+=(wallGoal-shadow)*(1-Math.exp(-dt*2.0));
   travel=Math.min(9,travel+dt*(.10+.52*full));
   u.uT.value=elapsed;u.uCover.value=cover;u.uTotal.value=total;u.uFull.value=full;u.uLow.value=low;u.uShadow.value=shadow;u.uDiamond.value=diamond;
   ground.step(dt,low,total,full);
   // The cloth carries the camera: it rises with the fold that comes from the crown, and sinks again.
   const x=.5*Math.sin(elapsed*.07)+.9*approach*Math.sin(elapsed*.13),oldZ=7-4.5*approach-travel,z=mix(Math.max(8,oldZ),oldZ,released<0?0:ease(released/2.6)),want=ground.height(x,z-1.5);stand+=(want-stand)*(1-Math.exp(-dt*1.5));
   eye.position.set(x,Math.max(stand+2.5-.7*approach,ground.height(x,z)+1.1),z);eye.lookAt(x-2.2+1.1*approach*Math.cos(elapsed*.13),eye.position.y+2.5-.2*total,z-64);
   dome.position.copy(eye.position);eye.updateMatrixWorld();her.step(h,eye,dt);lit.copy(u.uHerLight.value);site.see(eye,1,1);
 },resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()},dispose(){leave.dispose();ground.dispose();for(const r of resources)r.dispose()}};world.step({dt:0,music:EMPTY});return world;
}
