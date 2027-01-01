// A slow total eclipse, with a real wave surface below the sky. The horizon responds
// slowly; the diamond and the bright strands occupy only a small part of the picture.
export const about = {name:"eclipse", says:"the last sunlight thins into a white crown above a dark sea"}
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
export function create({THREE,seed,width,height,quality}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(52,width/Math.max(1,height),.1,4200),resources=[];
 const u={uT:{value:0},uCover:{value:0},uTotal:{value:0},uFull:{value:0},uSeed:{value:(seed%997)*.041},uLow:{value:0},uApproach:{value:0}};
 const add=(g,vs,fs,opts={})=>{const m=new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,toneMapped:false,...opts});const x=new THREE.Mesh(g,m);scene.add(x);resources.push(g,m);return x};
 const dome=add(new THREE.SphereGeometry(1900,40,24),`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,SKY+`varying vec3 vDir;void main(){gl_FragColor=vec4(sky(vDir),1.);}`,{side:THREE.BackSide,depthWrite:false});
 dome.renderOrder=-1;dome.frustumCulled=false;
 // Ocean grid, quadratically spaced with a dense band near the viewpoint.
 const detail=Math.max(.4,Math.min(1,quality?.detail??.7)),nx=Math.round(100*detail),nz=Math.round(95*detail),v=[],ix=[];
 for(let j=0;j<=nz;j++){
   const q=j/nz,z=13-1450*q*q,xspan=18+z*z*.00048+Math.max(0,-z)*.52;
   for(let i=0;i<=nx;i++)v.push((i/nx*2-1)*xspan,0,z);
 }
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let a=j*(nx+1)+i,b=a+nx+1;ix.push(a,a+1,b,a+1,b+1,b)}
 const waterG=new THREE.BufferGeometry();waterG.setAttribute("position",new THREE.Float32BufferAttribute(v,3));waterG.setIndex(ix);
 const WV=`uniform float uT,uLow;varying vec3 vWorld,vNorm;
float wave(vec2 p){return .22*sin(p.x*.16+p.y*.047-uT*.33)+.13*sin(p.x*.39-p.y*.15+uT*.51)+.06*sin(p.y*.91+p.x*.55-uT*.71);}
void main(){vec3 p=position;float fade=.7+.3*uLow;p.y=wave(p.xz)*fade;float dx=(wave(p.xz+vec2(.14,0.))-wave(p.xz-vec2(.14,0.)))/.28, dz=(wave(p.xz+vec2(0.,.14))-wave(p.xz-vec2(0.,.14)))/.28;
vWorld=p;vNorm=normalize(vec3(-dx*fade,1.,-dz*fade));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
 const WF=SKY+`varying vec3 vWorld,vNorm;
void main(){vec3 N=normalize(vNorm),V=normalize(cameraPosition-vWorld);
 float dist=length(cameraPosition-vWorld);vec3 r=reflect(-V,N);
 float nearFade=exp(-dist*.008);
 vec2 p=vWorld.xz;
 vec2 ripple=vec2(.022*sin(dot(p,vec2(1.53,.47))-uT*.43)+.013*sin(dot(p,vec2(3.13,-1.19))+uT*.56),.024*sin(dot(p,vec2(.37,1.97))+uT*.72)+.008*sin(dot(p,vec2(-1.7,4.1))-uT*.29));
 N=normalize(N+vec3(ripple.x,0.,ripple.y)*(.3+.7*nearFade));r=reflect(-V,N);
 float fres=.18+.76*pow(clamp(1.-dot(N,V),0.,1.),3.);
 float angle=max(0.,dot(r,SUN));
 float rad=R*mix(.61,1.17,uApproach);
 vec3 reflectSky=sky(r);
 // Rough water samples the broad surrounding radiance, not an image of the occulting disk.
 float sunRegion=smoothstep(.96,.997,angle);
 vec3 broad=mix(vec3(.10,.18,.27),vec3(.018,.027,.052),smoothstep(.05,.91,uCover));
 reflectSky=mix(reflectSky,broad,sunRegion);
 vec3 col=mix(vec3(.002,.006,.013),reflectSky*vec3(.38,.48,.61),fres);
 float slope=clamp(dot(N,normalize(vec3(-.42,.38,-.58))),0.,1.);
 col+=vec3(.014,.022,.035)*slope*slope*(.28+.72*(1.-uTotal));
 float stripe=exp(-abs(vWorld.x)*2.0/(1.+dist*.046));
 float mult=.5+.24*sin(dot(p,vec2(2.3,.67))+uT*.38+.9*sin(p.y*.81))+.20*sin(dot(p,vec2(-.31,4.7))-uT*.41+sin(p.x*2.1))+.06*sin(dot(p,vec2(5.7,8.3)));
 float chop=.5+.5*sin(dot(p,vec2(13.7,-21.3))+2.1*sin(dot(p,vec2(3.7,4.7)))+uT*.53);
 float facets=pow(clamp(mult,0.,1.),mix(8.,5.,uTotal))*pow(chop,mix(5.,3.,uTotal))*smoothstep(2.,14.,dist);
 col+=mix(vec3(3.0,2.04,1.10),vec3(1.10,1.15,1.26),uTotal)*stripe*facets*(.32+.68*(1.-uTotal));
 float front=smoothstep(-15.,26.,vWorld.z-mix(-1050.,70.,uApproach));
 col*=mix(.56,1.,front);
 col=mix(col,vec3(.014,.025,.047),1.-exp(-dist*.0015));gl_FragColor=vec4(col,1.);}`;
 const water=add(waterG,WV,WF,{side:THREE.DoubleSide});water.frustumCulled=false;
 // A distant narrow vessel is only a reference for the magnitude of the horizon.
 const hull=new THREE.Group(),shape=new THREE.Shape();shape.moveTo(-.85,-.12);shape.quadraticCurveTo(0,-.40,.85,-.12);shape.lineTo(.73,.1);shape.quadraticCurveTo(0,.04,-.73,.1);shape.closePath();
 const hg=new THREE.ExtrudeGeometry(shape,{depth:.24,bevelEnabled:true,bevelSize:.06,bevelThickness:.06,bevelSegments:2,steps:1});
 const hm=new THREE.MeshBasicMaterial({color:new THREE.Color(.006,.014,.024),toneMapped:false});resources.push(hg,hm);
 const boat=new THREE.Mesh(hg,hm);hull.add(boat);scene.add(hull);hull.position.set(4.5,.25,-31);
 const mastG=new THREE.CylinderGeometry(.025,.035,1.25,7),mast=new THREE.Mesh(mastG,hm);mast.position.set(-.12,.65,.1);hull.add(mast);resources.push(mastG);
 const rigG=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.12,1.20,.1),new THREE.Vector3(-.75,.04,.1),new THREE.Vector3(-.12,1.20,.1),new THREE.Vector3(.73,.04,.1)]);const rigM=new THREE.LineBasicMaterial({color:0x101820});hull.add(new THREE.LineSegments(rigG,rigM));resources.push(rigG,rigM);
 const lanternG=new THREE.CylinderGeometry(.055,.078,.20,8,1),lanternM=new THREE.MeshBasicMaterial({color:new THREE.Color(2.7,1.25,.43),toneMapped:false});
 const lamp=new THREE.Mesh(lanternG,lanternM);lamp.position.set(.24,.23,0);hull.add(lamp);resources.push(lanternG,lanternM);
 let elapsed=0,cover=0,total=0,full=0,low=0,hold=0,approach=0,last=false;
 eye.position.set(0,2.45,7);eye.lookAt(0,4.8,-55);
 return {scene,eye,step({dt,music}){dt=Math.min(.05,Math.max(0,Number.isFinite(dt)?dt:0));elapsed+=dt;
   const m=music||{},f=sat(m.after),g=sat(m.gather),b=sat(m.build),on=sat(m.release)>.15;
   if(on&&!last)hold=1;last=on;hold*=Math.exp(-dt*.16);
   full+=(f-full)*(1-Math.exp(-dt*.62));low+=(sat(m.low)-low)*(1-Math.exp(-dt*1.3));
   const goal=Math.max(b*.77+g*.21,Math.max(hold*.995,f*.995));cover+=(goal-cover)*(1-Math.exp(-dt*1.1));
   const tGoal=Math.max(f,hold)*sat((cover-.83)/.14);total+=(tGoal-total)*(1-Math.exp(-dt*.8));
   approach+=(Math.max(hold,f)-approach)*(1-Math.exp(-dt*.51));u.uApproach.value=approach;
   u.uT.value=elapsed;u.uCover.value=cover;u.uTotal.value=total;u.uFull.value=full;u.uLow.value=low;
   eye.position.set(.24*Math.sin(elapsed*.095),2.45-1.3*approach+.05*Math.sin(elapsed*.22),7-4.1*approach);eye.lookAt(1.7,4.9-.45*total,-64);
   dome.position.copy(eye.position);hull.position.y=.30+(.22*Math.sin(4.5*.16-31*.047-elapsed*.33)+.13*Math.sin(4.5*.39+31*.15+elapsed*.51)+.06*Math.sin(-31*.91+4.5*.55-elapsed*.71))*(.7+.3*low);hull.rotation.z=.06*Math.sin(elapsed*.43);
 },resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()},dispose(){for(const r of resources)r.dispose()}}
}
