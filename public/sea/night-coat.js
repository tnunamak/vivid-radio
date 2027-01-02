// A winter coat whose lining is the sky over a warm little snow town.
import {createHer, HER} from "./night-her.js"
import {createFolk, WIDE as FW} from "./night-folk.js"
import {HAND, FRAME} from "./night-folk-pose.js"
export const about={name:"coat",says:"a coat hangs in the sea; its lining is the night above a town, and someone mends its stars"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)),mix=(a,b,k)=>a+(b-a)*k,ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)},soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(k*(k*6-15)+10)},TAU=2*Math.PI
const GATE=[0,5,0],BOX=[-24,-1,-17,24,47,3],MID=[0,22,-7]
const CV=`attribute vec3 aOpen,aTint;attribute vec2 aW; uniform float uSpread,uT;varying vec3 p,w,c,n;varying vec2 uvw;
void main(){p=mix(position,aOpen,uSpread);p.z+=.18*sin(aW.x*8.+uT*.6)*sin(aW.y*3.14159);vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;c=aTint;n=normalize(mat3(modelMatrix)*normal);uvw=aW;gl_Position=projectionMatrix*viewMatrix*q;}`
const CF=HER+`varying vec3 p,w,c,n;varying vec2 uvw;uniform float uGlow;
void main(){vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;vec3 L=normalize(vec3(-.5,.6,.65));float f=.24+.66*max(dot(N,L),0.);
float tooth=.85+.15*sin(uvw.x*450.+.4*sin(uvw.y*550.));float ribs=.77+.23*sin(uvw.x*70.);float d=length(w-vec3(2.,7.,-14.));float warm=2./(1.+d*d*.08);
vec3 col=c*(f*tooth*ribs+vec3(.89,.49,.22)*warm+.12*uGlow)+c*her(w,N);
gl_FragColor=vec4(col,1.);}`
const SV=`#ifndef USE_INSTANCING_COLOR
attribute vec3 instanceColor;
#endif
varying vec3 w,n,c;void main(){vec4 p=instanceMatrix*vec4(position,1.);w=(modelMatrix*p).xyz;n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*p;}`
const SF=HER+`varying vec3 w,n,c;uniform float uGlow;void main(){vec3 N=normalize(n);float lam=.25+.65*max(dot(N,normalize(vec3(-.4,.8,.4))),0.);float d=length(w-vec3(2.,7.,-14.));vec3 col=c*(lam+vec3(1.,.45,.15)*2./(1.+d*d*.23)+.12*uGlow)+c*her(w,N)+max(c-vec3(.65),0.)*2.;gl_FragColor=vec4(col,1.);}`
export function* create({THREE,random,seed=1,width,height}){
 let rnd=seed|0;random??=()=>((rnd=Math.imul(rnd,1664525)+1013904223|0)>>>0)/4294967296;
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(52,width/Math.max(1,height),.2,480),her=createHer(THREE,{tall:1.7,reach:5}),outer=new THREE.Group(),inside=new THREE.Group(),town=new THREE.Group(),station=new THREE.Group();scene.add(outer,inside);inside.add(town,station)
 const owned=[],u={...her.u,uSpread:{value:0},uT:{value:0},uGlow:{value:0}},paint=(vertexShader,fragmentShader,side)=>{const m=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,toneMapped:false,side});owned.push(m);return m},cloth=paint(CV,CF,THREE.DoubleSide),solid=paint(SV,SF,THREE.FrontSide);yield "materials"
 const color=(r,g,b)=>new THREE.Color().setRGB(r,g,b),blue=color(.08,.14,.29),lining=color(.19,.28,.56),hem=color(.13,.18,.31),gold=color(.86,.49,.16),lit=color(1.23,.91,.4),wood=color(.31,.16,.08),snow=color(.64,.72,.84),dark=color(.035,.05,.095),wall=color(.25,.31,.44),brick=color(.38,.23,.23)
 const objects=[];const mesh=(g,m,parent)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;parent.add(o);owned.push(g);return o}
 // Cloth patches are continuous sheets (one front opening, with a closed back). Sleeves and turned collar make the outline unmistakable.
 const grid=function*(parent,rows,cols,fn,tint){const p=[],q=[],c=[],uv=[],ind=[];for(let i=0;i<=rows;i++){for(let j=0;j<=cols;j++){const t=i/rows,s=j/cols,[a,b=a]=fn(t,s);p.push(...a);q.push(...b);const d=.82+.18*Math.cos(s*TAU*4);c.push(tint.r*d,tint.g*d,tint.b*d);uv.push(s,t)}if(i%2===1)yield "silk"}
 for(let i=0;i<rows;i++){for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;ind.push(a,a+1,b,a+1,b+1,b)}if(i%3===2)yield "cloth joins"}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("aOpen",new THREE.Float32BufferAttribute(q,3));g.setAttribute("aTint",new THREE.Float32BufferAttribute(c,3));g.setAttribute("aW",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();return mesh(g,cloth,parent)}
 const widthAt=t=>t<.68?mix(12.8,10.6,Math.sin(t/.68*Math.PI*.75)):t<.88?mix(10.6,15.1,ease(.68,.88,t)):mix(15.1,5.1,ease(.88,1,t))
 const shell=yield* grid(outer,36,64,(t,s)=>{const y=39*t,r=widthAt(t),gap=Math.asin(Math.min(.95,3.65/r)),a=gap+(TAU-2*gap)*s,d=(.5*Math.sin(a*18)+.18*Math.sin(a*31))*Math.sin(Math.PI*t),zR=6.6*(.85+.15*Math.sin(Math.PI*t));return [[(r+d)*Math.sin(a),y,-7+(zR+d)*Math.cos(a)]]},blue)
 // Turn back front edges, reveal gold lining on the lapels, and close the under-hem at its back.
 for(const sign of [-1,1]){yield* grid(outer,30,8,(t,s)=>{const y=39*t,xx=3.65+2.0*s+2.1*ease(.69,.93,t)*s,z=-7+6.2*Math.sqrt(Math.max(0,1-(xx/Math.max(6,widthAt(t)))**2))+.8*Math.sin(Math.PI*s);return [[sign*xx,y,z]]},lining)
 yield* grid(outer,14,18,(t,s)=>{const y=34-18*t,x=sign*(11+7*t+2.4*Math.cos(s*TAU)),z=-7+2.75*Math.sin(s*TAU);return [[x,y,z]]},blue)
 yield* grid(outer,5,10,(t,s)=>[[sign*mix(3.8,8.9,s),mix(38,44,t)-2*s,-5.1+1.65*t+.75*Math.sin(s*Math.PI)]],lining)
 yield* grid(outer,4,10,(t,s)=>[[sign*(17.9+2.15*Math.cos(s*TAU)),15.7+t*.65,-7+2.75*Math.sin(s*TAU)]],hem)
 yield* grid(outer,6,10,(t,s)=>[[sign*(16.5+1.25*Math.sin(Math.PI*s)),20.7+2.9*t,-4.3+.17*Math.sin(s*TAU)]],hem)
 }
 const batches=new Map(),D=V(),A=V(),B=V(),Q=new THREE.Quaternion(),M=new THREE.Matrix4(),UP=V(0,1,0),S=V(),idQ=new THREE.Quaternion();
 const roofGeo=new THREE.BufferGeometry();const rp=[-1,-.5,-1,1,-.5,-1,0,.5,-1,-1,-.5,1,1,-.5,1,0,.5,1];roofGeo.setAttribute('position',new THREE.Float32BufferAttribute(rp,3));roofGeo.setIndex([0,2,1,3,4,5,0,3,5,0,5,2,1,2,5,1,5,4,0,1,4,0,4,3]);roofGeo.computeVertexNormals();
 const geometries={box:new THREE.BoxGeometry(1,1,1),ball:new THREE.SphereGeometry(1,10,7),rod:new THREE.CylinderGeometry(1,1,1,8,1),roof:roofGeo};owned.push(...Object.values(geometries));yield "forms"
 const item=(parent,kind,p,s,c,q=idQ)=>{const key=parent.uuid+kind;let list=batches.get(key);if(!list)batches.set(key,list={parent,kind,items:[]});M.compose(V(...p),q,V(...s));list.items.push([M.clone(),c]);}
 const box=(parent,p,s,c)=>item(parent,"box",p,s,c),ball=(parent,p,s,c)=>item(parent,"ball",p,s,c),roof=(parent,p,s,c)=>item(parent,"roof",p,s,c)
 const line=(parent,a,b,r,c)=>{A.set(...a);B.set(...b);D.subVectors(B,A);const l=D.length();if(l<.001)return;Q.setFromUnitVectors(UP,D.multiplyScalar(1/l));item(parent,"rod",A.add(B).multiplyScalar(.5).toArray(),[r,l,r],c,Q)}
 for(const side of [-1,1]){line(outer,[0,42,-7],[side*13.8,36.6,-7],.58,wood);line(outer,[side*13.8,36.6,-7],[side*11,35.8,-7],.45,wood);for(let i=0;i<26;i++){const y=1+i*1.42;line(outer,[side*3.67,y,-.28],[side*3.67,y+1.1,-.28],.044,gold)}for(let i=0;i<5;i++)ball(outer,[side*5.5,8+i*5.4,.3],[.43,.43,.18],i%2?gold:lit);yield "stitches and buttons"}
 for(let i=0;i<17;i++){const a=i*Math.PI*1.55/16,b=(i+1)*Math.PI*1.55/16;line(outer,[1.8*Math.sin(a),43.8-1.8*Math.cos(a),-7],[1.8*Math.sin(b),43.8-1.8*Math.cos(b),-7],.32,gold)}yield "hook"
 // A deep interior glow through the open folded fronts; a real back curtain closes the coat even from below.
 yield* grid(outer,14,18,(t,s)=>[[mix(-9.6,9.6,s),39*t,-13.0+.25*Math.sin(s*TAU*8)]],lining)
 for(let i=0;i<32;i++){const x=(random()-.5)*15,y=2+random()*33;ball(outer,[x,y,-12.55],[.12,.12,.08],lit);if(i%8===7)yield "lining stars"}
 box(outer,[0,.05,-7],[20,.32,12],hem);box(outer,[1.4,4.5,-12.1],[2.0,7.2,.3],wood);ball(outer,[1.4,8.5,-11.8],[.5,.5,.25],lit);yield "visible entrance depth"
 // Real interior cloth, from near dark pillars to the sky's shoulder, moves in whole sheets.
 for(const sign of [-1,1]){yield* grid(inside,28,23,(t,s)=>{const z=mix(-3,-43,s),y=mix(-1,32,t),x=sign*(5.8+1.1*Math.cos(s*TAU*5)+.5*Math.sin(t*TAU));return [[x,y,z],[sign*(18+7*Math.sin(t*Math.PI)),mix(0,65,t),mix(-16,-87,s)]]},lining)}
 yield* grid(inside,30,42,(t,s)=>{const x=mix(-18,18,s),y=mix(-1,33,t),z=-30+2*Math.cos(s*TAU*7);let a=(s-.5)*Math.PI*.9;return [[x,y,z],[55*Math.sin(a),8+62*t,-52-14*Math.cos(a)+25*t*t]]},lining)
 const floorBox=[0,-.26,-22];box(inside,floorBox,[22,.4,49],dark)
 const fore=new THREE.Group();inside.add(fore);yield* grid(fore,18,10,(t,s)=>[[mix(-2.7,-.85,s)+.17*Math.sin(s*TAU*2),mix(-1,25,t),-9.0+.6*Math.sin(s*Math.PI)]],dark)
 box(station,[1.7,2.0,-17],[7,4,5.5],wood);for(let i=0;i<5;i++)box(station,[-1.9,0.42+i*.39,-12.7-i*.67],[3,.82+i*.78,1.0],hem)
 box(station,[1.5,4.25,-16.9],[1,.45,1.0],wood);line(station,[1.5,4.15,-16.9],[1.5,4.65,-16.9],.18,wood)
 line(station,[3.3,4,-16],[3.3,9.0,-16],.12,wood);line(station,[3.3,9,-16],[2.2,9,-16],.12,wood);ball(station,[2.2,8.7,-16],[.43,.32,.4],lit)
 for(let i=0;i<8;i++){const a=i*TAU/8;ball(station,[.2+.53*Math.cos(a),4.4+.15*Math.sin(a*3),-16.8+.46*Math.sin(a)],[.22,.18,.22],lit)}box(station,[.2,4.1,-16.8],[1.5,.4,1.35],wood);yield "sewing platform"
 const stars=new THREE.Group();inside.add(stars);const starPositions=[];for(let i=0;i<48;i++){const col=i%8,row=Math.floor(i/8),x=(col-3.5)*5.2+(random()-.5)*2.6,y=14+row*6.3+(random()-.5)*3.8,z=-53-2*Math.cos(col*.8);starPositions.push([x,y,z]);ball(stars,[x,y,z],[.4,.4,.19],lit);if(i%8===7)yield "stars"}
 for(let i=0;i<starPositions.length;i++){if(i%8!==7)line(stars,starPositions[i],starPositions[i+1],.048,gold);if(i+8<starPositions.length&&i%3===0)line(stars,starPositions[i],starPositions[i+8],.045,gold);if(i%12===11)yield "constellation seams"}
 // The hem is a snow-covered town. Roofs and repeated stitch-like windows are modelled as actual lit forms.
 box(town,[0,1,-36],[34,1.1,23],snow);for(let j=0;j<4;j++){for(let i=0;i<7;i++){const x=(i-3)*4.3+(j%2)*.65,z=-28-j*5.1,h=3.8+random()*3.6+(j===2&&i===3?2.4:0),y=1.55+h/2;box(town,[x,y,z],[3.5,h,3.4],i%3?wall:brick);roof(town,[x,1.55+h+.95,z],[2.1,2.0,2.0],snow);for(let a=0;a<2;a++)for(let b=0;b<2;b++)box(town,[x-.72+a*1.44,2.8+b*1.25,z+1.73],[.68,.78,.08],lit);if(i%3===0){box(town,[x+1.0,1.55+h+1.6,z-.35],[.44,2.1,.45],brick)}}yield "snow roofs"}
 // The tall central roof is a distinct silhouette, with the mender still visible beside a lamp.
 box(town,[0,7.2,-33],[6.2,10.8,5.8],wall);roof(town,[0,13.5,-33],[3.6,2.0,3.2],snow);for(let j=0;j<3;j++)for(const x of [-1.75,0,1.75])box(town,[x,4.2+j*2.1,-30.06],[.86,1.08,.09],lit);box(town,[.55,14.53,-32],[.8,.18,.9],wood);ball(town,[1.1,15.05,-31.8],[.40,.40,.34],lit);yield "mender roof"
 const baked=[];for(const b of batches.values()){const o=new THREE.InstancedMesh(geometries[b.kind],solid,b.items.length);o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(b.items.length*3).fill(1),3);o.frustumCulled=false;for(let i=0;i<b.items.length;i++){o.setMatrixAt(i,b.items[i][0]);o.setColorAt(i,b.items[i][1]);if(i%40===39)yield "small forms"}b.parent.add(o);baked.push(o);yield "batch"}
 const folk=yield* createFolk(THREE,{count:1,seed,kinds:[3],glow:false});inside.add(folk.group);folk.uniforms.uHerAt=her.u.uHerAt;folk.uniforms.uHerLight=her.u.uHerLight;folk.uniforms.uColour.value.set(.95,.47,.16);folk.uniforms.uSky.value.set(.12,.19,.31);folk.uniforms.uRim.value.set(.38,.55,.82)
 const needle=new THREE.InstancedMesh(geometries.rod,solid,1);needle.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array([1,.73,.31]),3);needle.frustumCulled=false;inside.add(needle);yield "needle"
 const hand=(i,side)=>{const n=(i*FW+3*(HAND+side))*4,d=folk.data,x=(side?1:-1)*FRAME[3].shx,y=FRAME[3].sh-FRAME[3].ua-FRAME[3].fa;return V(d[n]*x+d[n+1]*y+d[n+3],d[n+4]*x+d[n+5]*y+d[n+7],d[n+8]*x+d[n+9]*y+d[n+11])}
 let T=0,clock=-1,gone=-1,seenOwn=0,spread=0,view=0;
 const show=(own,open)=>{outer.visible=own<.97||gone>=0;inside.visible=own>.12&&open>.002&&gone<2.8;station.visible=spread<.995;fore.visible=spread<.995;town.visible=spread>.005;stars.visible=spread>.005;folk.group.visible=inside.visible;needle.visible=inside.visible}
 const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.55,see(e,own,open,she){if(clock>=0&&gone<0&&seenOwn>.5&&own<seenOwn-1e-5)gone=0;if(own<1||gone<0)seenOwn=own;show(own,open);
 if(gone>=0&&own<1){const back=1-ease(9,12,gone),fly=soft(0,5.6,gone)*back,hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),orig=e.position.clone(),oq=e.quaternion.clone();e.position.x-=e.position.x*hold;e.position.y+=(22-e.position.y)*fly;e.position.z+=100*fly;const want=BOX[5]+(BOX[3]+1)*e.projectionMatrix.elements[0]*1.22;e.position.z=Math.max(e.position.z,mix(orig.z,want,ease(.2,3.5,gone)*back));e.lookAt(...MID);e.quaternion.copy(oq.clone().slerp(e.quaternion,ease(0,3.4,gone)*back));e.updateMatrixWorld();const iq=e.quaternion.clone().invert();for(let i=0;i<6;i++)site.box[i]=i<3?Infinity:-Infinity;for(let i=0;i<8;i++){const p=V(BOX[i&1?3:0],BOX[i&2?4:1],BOX[i&4?5:2]).sub(e.position).applyQuaternion(iq).applyQuaternion(oq).add(orig);for(let j=0;j<3;j++){const q=p.getComponent(j);site.box[j]=Math.min(site.box[j],q);site.box[j+3]=Math.max(site.box[j+3],q)}}}else if(gone<0)for(let i=0;i<6;i++)site.box[i]=BOX[i];
 if(she){her.u.uHerAt.value.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.1,mix(1.15,her.radius,own)));her.u.uHerLight.value.w=1/(her.u.uHerAt.value.w*her.reach)**2}}}
 const resize=(w,h)=>{eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();folk.high.value=h/2};resize(width,height);eye.position.set(0,5,-5);eye.lookAt(0,5.2,-21);eye.updateMatrixWorld();show(0,0)
 function step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;u.uT.value=T;if(clock<0&&(m.release>.15||m.after>.5))clock=0;if(clock>=0)clock+=dt;if(gone>=0)gone+=dt;view=ease(0,4,clock);spread=view*(1-ease(.2,2.8,gone));u.uSpread.value=spread;u.uGlow.value+=(.2+.6*view-u.uGlow.value)*Math.min(1,dt*2);
 // Give the approaching view its closed coat; the own camera is ready for the interior even when see is not called.
 eye.position.set(.12*Math.sin(T*.12),mix(5,7.4,view),mix(-5,-1.8,view));eye.lookAt(0,mix(5.2,13.2,view),mix(-21,-36,view));eye.updateMatrixWorld();her.step(h,eye,dt)
 town.position.y=mix(-19,0,spread);town.scale.setScalar(mix(.82,1,spread));station.position.y=-14*spread;fore.position.x=-5*spread;stars.position.y=9*(1-spread)
 const tall=mix(2.3,2.0,view),x=mix(1.3,.55,view),y=mix(4.65,14.5,view),z=mix(-16.9,-32,view);folk.set(0,{at:[x,y,z],turn:.18,tall,act:'sit',phase:T*.18,pixels:100,show:gone<0?1:1-ease(.2,2.8,gone),coat:[.21,.17,.20]});folk.step(T)
 const a=hand(0,0),b=a.clone().add(V(.75*Math.cos(T*.42),.30+.16*Math.sin(T*.4),.18));D.subVectors(b,a);Q.setFromUnitVectors(UP,D.clone().normalize());M.compose(a.clone().add(b).multiplyScalar(.5),Q,S.set(.025,D.length(),.025));needle.setMatrixAt(0,M);needle.instanceMatrix.needsUpdate=true
 if(gone<0&&seenOwn>.5)show(1,1);if(gone>=0)show(1-ease(.2,2.8,gone),1-ease(.2,2.8,gone))}
 yield "ready";return {scene,eye,place:site,resize,step,dispose(){folk.dispose();for(const o of owned)o.dispose()}}
}
