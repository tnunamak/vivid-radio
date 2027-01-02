// A winter coat whose lining is the sky over a warm little snow town.
import {createHer, HER} from "./night-her.js"
import {createFolk, WIDE as FW} from "./night-folk.js"
import {HAND, FRAME} from "./night-folk-pose.js"
export const about={name:"coat",says:"a coat hangs in the sea; its lining is the night above a town, and someone mends its stars"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)),mix=(a,b,k)=>a+(b-a)*k,ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)},soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(k*(k*6-15)+10)},TAU=2*Math.PI
const GATE=[0,5,0],BOX=[-18,-1,-17,18,50,3],MID=[0,22,-7]
const CV=`attribute vec3 aOpen,aTint;attribute vec2 aW; uniform float uSpread,uT;varying vec3 p,w,c,n;varying vec2 uvw;
void main(){p=mix(position,aOpen,uSpread);p.z+=.18*sin(aW.x*8.+uT*.6)*sin(aW.y*3.14159);vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;c=aTint;n=normalize(mat3(modelMatrix)*normal);uvw=aW;gl_Position=projectionMatrix*viewMatrix*q;}`
const CF=HER+`varying vec3 p,w,c,n;varying vec2 uvw;uniform float uGlow;uniform vec3 uLamp;
void main(){vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;vec3 L=normalize(vec3(-.5,.6,.65));float f=.035+.36*max(dot(N,L),0.);
float tooth=.94+.06*sin(uvw.x*450.+.4*sin(uvw.y*550.));float ribs=.58+.42*sin(uvw.x*45.+.3*sin(uvw.y*5.));float d=length(w-uLamp);float warm=2.7/(1.+d*d*.19);
vec3 fabric=(!gl_FrontFacing&&c.b<.31&&c.r<.10)?c*vec3(1.25,1.35,1.6):c;vec3 col=fabric*(f*tooth*ribs+vec3(.89,.49,.22)*warm+.045*uGlow)+c*her(w,N);
gl_FragColor=vec4(col,1.);}`
const SV=`#ifndef USE_INSTANCING_COLOR
attribute vec3 instanceColor;
#endif
varying vec3 w,n,c;void main(){vec4 p=instanceMatrix*vec4(position,1.);w=(modelMatrix*p).xyz;n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*p;}`
const SF=HER+`varying vec3 w,n,c;uniform float uGlow;uniform vec3 uLamp;void main(){vec3 N=normalize(n);float lam=.04+.58*max(dot(N,normalize(vec3(-.4,.8,.4))),0.);float d=length(w-uLamp);float lane=.20*max(-N.y,0.)/(1.+max(w.y-2.,0.)*.18);vec3 col=c*(lam*vec3(.66,.82,1.)+vec3(1.,.49,.17)*(2.4/(1.+d*d*.26)+lane)+.05*uGlow)+c*her(w,N)+max(c-vec3(.65),0.)*1.45;gl_FragColor=vec4(col,1.);}`
const PV=`attribute vec4 aLight;uniform float uT,uSpread,uSew;varying vec3 vC;varying float vK;void main(){vec3 p=position;if(aLight.w==-1.){p*=mix(.82,1.,uSpread);p.y+=-28.*(1.-uSpread)+.25*sin(uT*.38-position.x*.12)+.4*cos(uT*.22+position.z);}gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=aLight.x;vC=vec3(1.,.61,.27)*aLight.y;if(aLight.w==-1.)vC=vec3(.31,.39,.48)*aLight.y;vK=aLight.w>0.?smoothstep(aLight.z,aLight.z+.5,uSew)*uSpread:aLight.w==-2.?1.:aLight.w==-4.?1.:uSpread;}`
const PF=`varying vec3 vC;varying float vK;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>=1.)discard;float a=exp(-r*4.)*(1.-smoothstep(.54,1.,r));gl_FragColor=vec4(vC*a*vK,0.);}`
export function* create({THREE,random,seed=1,width,height}){
 let rnd=seed|0;random??=()=>((rnd=Math.imul(rnd,1664525)+1013904223|0)>>>0)/4294967296;
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(52,width/Math.max(1,height),.2,480),her=createHer(THREE,{tall:1.7,reach:5}),outer=new THREE.Group(),inside=new THREE.Group(),town=new THREE.Group(),station=new THREE.Group();scene.add(outer,inside);inside.add(town,station)
 const owned=[],u={...her.u,uSpread:{value:0},uT:{value:0},uGlow:{value:0},uSew:{value:0},uLamp:{value:V(4.05,.92,-13.2)}},paint=(vertexShader,fragmentShader,side)=>{const m=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,toneMapped:false,side});owned.push(m);return m},cloth=paint(CV,CF,THREE.DoubleSide),solid=paint(SV,SF,THREE.FrontSide),pointsMat=paint(PV,PF,THREE.FrontSide);pointsMat.transparent=true;pointsMat.depthWrite=false;pointsMat.blending=THREE.CustomBlending;pointsMat.blendSrc=THREE.OneFactor;pointsMat.blendDst=THREE.OneMinusSrcAlphaFactor;yield "materials"
 const color=(r,g,b)=>new THREE.Color().setRGB(r,g,b),blue=color(.08,.14,.29),lining=color(.065,.135,.34),hem=color(.13,.18,.31),gold=color(.86,.49,.16),lit=color(1.23,.91,.4),wood=color(.31,.16,.08),snow=color(.64,.72,.84),dark=color(.035,.05,.095),wall=color(.25,.31,.44),brick=color(.38,.23,.23)
 const objects=[];const mesh=(g,m,parent)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;parent.add(o);owned.push(g);return o}
 // Cloth patches are continuous sheets (one front opening, with a closed back). Sleeves and turned collar make the outline unmistakable.
 const grid=function*(parent,rows,cols,fn,tint){const p=[],q=[],c=[],uv=[],ind=[];for(let i=0;i<=rows;i++){for(let j=0;j<=cols;j++){const t=i/rows,s=j/cols,[a,b=a]=fn(t,s);p.push(...a);q.push(...b);const d=.82+.18*Math.cos(s*TAU*4);c.push(tint.r*d,tint.g*d,tint.b*d);uv.push(s,t)}if(i%2===1)yield "silk"}
 for(let i=0;i<rows;i++){for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;ind.push(a,a+1,b,a+1,b+1,b)}if(i%3===2)yield "cloth joins"}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("aOpen",new THREE.Float32BufferAttribute(q,3));g.setAttribute("aTint",new THREE.Float32BufferAttribute(c,3));g.setAttribute("aW",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();return mesh(g,cloth,parent)}
 const widthAt=t=>t<.52?mix(15.65,6.8,ease(0,.52,t)):t<.90?mix(6.8,8.45,ease(.52,.90,t)):mix(8.45,4.6,ease(.90,1,t))
 const shell=yield* grid(outer,36,64,(t,s)=>{const y=44*t,r=widthAt(t),gap=Math.asin(Math.min(.95,3.65/r)),a=gap+(TAU-2*gap)*s,d=(.65*Math.sin(a*14)+.18*Math.sin(a*31))*(1-.72*t),zR=6.6*(.85+.15*Math.sin(Math.PI*t));return [[(r+d)*Math.sin(a),y,-7+(zR+d)*Math.cos(a)]]},blue)
 // Turn back front edges, reveal gold lining on the lapels, and close the under-hem at its back.
 for(const sign of [-1,1]){yield* grid(outer,30,8,(t,s)=>{const y=44*t,r=widthAt(t),a=Math.asin(Math.min(.95,3.65/r))+.42*s,zR=6.6*(.85+.15*Math.sin(Math.PI*t)),d=(.65*Math.sin(a*14)+.18*Math.sin(a*31))*(1-.72*t),xx=(r+d)*Math.sin(a),z=-7+(zR+d)*Math.cos(a)+1.4*Math.sin(Math.PI*s)+.6*s;return [[sign*xx,y,z]]},lining)
 yield* grid(outer,14,18,(t,s)=>{const y=39-26*t,x=sign*(7.3+4.9*t+mix(2.45,1.8,t)*Math.cos(s*TAU)),z=-7+mix(2.65,2.0,t)*Math.sin(s*TAU);return [[x,y,z]]},blue)
 yield* grid(outer,5,10,(t,s)=>[[sign*mix(3.8,6.0,s),mix(42,48,t)-2*s,-5.1+1.65*t+.75*Math.sin(s*Math.PI)]],lining)
 yield* grid(outer,4,10,(t,s)=>[[sign*(12.2+1.93*Math.cos(s*TAU)),12.6+t*.85,-7+2.1*Math.sin(s*TAU)]],hem)
 yield* grid(outer,6,10,(t,s)=>[[sign*(11.4+1.0*Math.sin(Math.PI*s)),15.3+2.4*t,-4.9+.17*Math.sin(s*TAU)]],hem)
 }
 const batches=new Map(),D=V(),A=V(),B=V(),Q=new THREE.Quaternion(),M=new THREE.Matrix4(),UP=V(0,1,0),S=V(),idQ=new THREE.Quaternion();
 const roofGeo=new THREE.BufferGeometry();const rp=[-1,-.5,-1,1,-.5,-1,0,.5,-1,-1,-.5,1,1,-.5,1,0,.5,1];roofGeo.setAttribute('position',new THREE.Float32BufferAttribute(rp,3));roofGeo.setIndex([0,2,1,3,4,5,0,3,5,0,5,2,1,2,5,1,5,4,0,1,4,0,4,3]);roofGeo.computeVertexNormals();
 const geometries={box:new THREE.BoxGeometry(1,1,1),ball:new THREE.SphereGeometry(1,10,7),rod:new THREE.CylinderGeometry(1,1,1,8,1),roof:roofGeo};owned.push(...Object.values(geometries));yield "forms"
 const item=(parent,kind,p,s,c,q=idQ)=>{const key=parent.uuid+kind;let list=batches.get(key);if(!list)batches.set(key,list={parent,kind,items:[]});M.compose(V(...p),q,V(...s));list.items.push([M.clone(),c]);}
 const box=(parent,p,s,c)=>item(parent,"box",p,s,c),ball=(parent,p,s,c)=>item(parent,"ball",p,s,c),roof=(parent,p,s,c,turn=0)=>{Q.setFromAxisAngle(UP,turn);item(parent,"roof",p,s,c,Q)}
 const line=(parent,a,b,r,c)=>{A.set(...a);B.set(...b);D.subVectors(B,A);const l=D.length();if(l<.001)return;Q.setFromUnitVectors(UP,D.multiplyScalar(1/l));item(parent,"rod",A.add(B).multiplyScalar(.5).toArray(),[r,l,r],c,Q)}
 for(const side of [-1,1]){line(outer,[0,46,-7],[side*8.0,39,-7],.40,wood);line(outer,[side*8.0,39,-7],[side*7,38.4,-7],.36,wood);for(let i=0;i<26;i++){const y=1+i*1.65;line(outer,[side*3.67,y,-.28],[side*3.67,y+1.1,-.28],.044,gold)}for(let i=0;i<5;i++)ball(outer,[side*4.4,8+i*6.6,-.2],[.43,.43,.18],i%2?gold:lit);yield "stitches and buttons"}
 for(let i=0;i<17;i++){const a=i*Math.PI*1.55/16,b=(i+1)*Math.PI*1.55/16;line(outer,[1.8*Math.sin(a),47.5-1.8*Math.cos(a),-7],[1.8*Math.sin(b),47.5-1.8*Math.cos(b),-7],.32,gold)}yield "hook"
 // A deep interior glow through the open folded fronts; a real back curtain closes the coat even from below.
 // The double-sided shell carries brighter blue silk on its inward face; no flat curtain.
 for(let i=0;i<32;i++){const x=(random()-.5)*15,y=2+random()*33;ball(outer,[x,y,-12.55],[.12,.12,.08],lit);if(i%8===7)yield "lining stars"}
 box(outer,[0,.05,-7],[20,.32,12],hem);yield "visible entrance depth"
 // Real interior cloth, from near dark pillars to the sky's shoulder, moves in whole sheets.
 for(const sign of [-1,1]){yield* grid(inside,28,23,(t,s)=>{const z=mix(-3,-43,s),y=mix(-1,32,t),x=sign*(5.8+1.5*Math.cos(s*TAU*5+.24*Math.sin(t*TAU))+.28*Math.sin(t*TAU));return [[x,y,z],[sign*(18+7*Math.sin(t*Math.PI)),mix(0,65,t),mix(-16,-87,s)]]},lining)}
 yield* grid(inside,30,42,(t,s)=>{const x=mix(-18,18,s),y=mix(-1,33,t),z=-30+2*Math.cos(s*TAU*7);let a=(s-.5)*Math.PI*.9;return [[x,y,z],[55*Math.sin(a),8+62*t,-52-14*Math.cos(a)+25*t*t+1.7*Math.sin(s*TAU*4)]]},lining)
 const floorBox=[0,-.26,-22];box(inside,floorBox,[22,.4,49],dark)
 // Low sleeping-height silk rolls and the little lamp are the sole warm interior focus.
 const bed=(g)=>{box(g,[1.15,.88,-14.5],[5.0,3.0,3.8],blue);box(g,[1.15,2.47,-14.5],[4.8,.22,3.65],lining);
 for(let i=0;i<3;i++)line(g,[-1.0,2.62+i*.08,-15.9+i*.18],[3.3,2.62+i*.08,-15.9+i*.18],.13,hem);
 box(g,[4.05,.22,-13.2],[.65,.22,.64],wood);ball(g,[4.05,.43,-13.2],[.26,.19,.26],gold);line(g,[4.05,.52,-13.2],[4.05,.76,-13.2],.045,gold);ball(g,[4.05,.92,-13.2],[.092,.23,.086],lit);
 };bed(station);bed(outer);station.position.set(0,1.5,-7);yield* grid(station,6,10,(t,s)=>[[mix(.15,1.45,s),3.22-.46*t+.075*Math.sin(s*TAU*3),mix(-14.34,-12.85,t)]],lining);yield "sewing bed"
 const makePoints=(g,list)=>{const b=new THREE.BufferGeometry();b.setAttribute("position",new THREE.Float32BufferAttribute(list.flatMap(v=>v.slice(0,3)),3));b.setAttribute("aLight",new THREE.Float32BufferAttribute(list.flatMap(v=>v.slice(3)),4));const p=new THREE.Points(b,pointsMat);p.frustumCulled=false;g.add(p);owned.push(b);return p};const stars=new THREE.Group();inside.add(stars);const starPositions=[],starDots=[],smoke=[];for(let i=0;i<48;i++){const col=i%8,row=Math.floor(i/8),x=(col-3.5)*5.2+(random()-.5)*2.6,y=14+row*6.3+(random()-.5)*3.8,z=-53-2*Math.cos(col*.8);starPositions.push([x,y,z]);starDots.push([x,y,z,7+i%3*3,1.1,0,0]);if(i%8===7)yield "stars"}
 starDots.push([-.82,17.3,-38.2,8,1.4,0,-4]);let stitch=0;const join=(a,b)=>{const n=Math.ceil(V(...a).distanceTo(V(...b))*12),when=stitch++*.20;for(let i=0;i<n;i++){if(i%6>2)continue;const t=i/n;starDots.push([mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t),1.2,.86,when+t*.20,1])}};for(let i=0;i<starPositions.length;i++){if(i%8!==7)join(starPositions[i],starPositions[i+1]);if(i+8<starPositions.length&&i%3===0)join(starPositions[i],starPositions[i+8]);if(i%8===7)yield "constellation stitches"}yield "star dots"
 // A roofscape, not a row of facades: dark near lanes, blue distant slopes.
 box(town,[0,1,-36],[34,1.1,23],snow);
 for(let j=0;j<4;j++){for(let i=0;i<7;i++){if(j===2&&i===3)continue;
 const x=(i-3)*4.3+(j%2)*.65,z=-28-j*5.1,h=2.1+random()*3.7+(j===1&&i%3===0?1.2:0),w=2.5+random()*.65,depth=2.8+random()*.7,rh=2.4+random()*1.35,turn=(i+j)%3===0?Math.PI/2:0;
 const nearColour=j>=2?color(.08,.16,.29):i%3?color(.026,.045,.085):color(.10,.065,.074),roofColour=j>=2?color(.31,.42,.60):snow;
 box(town,[x,1.55+h/2,z],[w,h,depth],nearColour);roof(town,[x,1.55+h+rh*.5,z],[turn?depth*.59:w*.59,rh,turn?w*.57:depth*.57],roofColour,turn);
 for(let a=0;a<2;a++)for(let b=0;b<(h>4.1?2:1);b++)box(town,[x-.58+a*1.16,2.4+b*1.05,z+depth*.5+.027],[.30+.05*(i%2),.40,.04],j>=2?color(.70,.54,.30):lit);
 if((i+j)%2===0){const cx=x+w*.28,cy=1.55+h+rh*.62;box(town,[cx,cy,z-.35],[.42,1.20,.42],brick);for(let k=0;k<4;k++)smoke.push([cx+.20*k,cy+.7+k*.36,z-.35,3+k,.18-k*.03,0,-1])}
 if((i+2*j)%3===0){box(town,[x-.46,1.55+h+rh*.36,z+depth*.34],[.66,.62,.56],nearColour);roof(town,[x-.46,1.55+h+rh*.36+.47,z+depth*.34],[.42,.53,.33],roofColour);box(town,[x-.46,1.55+h+rh*.36,z+depth*.63],[.18,.24,.04],lit)}
 if(i<6&&j<3){box(town,[x+2.0,1.59,z+.2],[.55,.07,2.2],color(.95,.64,.34));}
 }yield "snow roofs"}yield "chimney smoke"
 // Highest ridge carries an actual ladder, warm windows kept small.
 box(town,[0,5.25,-38.2],[4.6,7.4,4.1],dark);roof(town,[0,10.4,-38.2],[2.6,2.9,2.25],snow);
 for(const x of [-1.35,0,1.35])for(let j=0;j<2;j++)box(town,[x,3.7+j*2.4,-36.12],[.31,.48,.06],lit);
 for(const x of [-.38,.38])line(town,[x,10.2,-36.4],[x,13.9,-37.6],.047,wood);
 for(let j=0;j<7;j++){let k=j/6;line(town,[-.38,10.2+3.7*k,-36.4-1.2*k],[.38,10.2+3.7*k,-36.4-1.2*k],.038,gold)}
 yield "mender roof"
 const baked=[];for(const b of batches.values()){const o=new THREE.InstancedMesh(geometries[b.kind],solid,b.items.length);o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(b.items.length*3).fill(1),3);o.frustumCulled=false;for(let i=0;i<b.items.length;i++){o.setMatrixAt(i,b.items[i][0]);o.setColorAt(i,b.items[i][1]);if(i%40===39)yield "small forms"}b.parent.add(o);baked.push(o);yield "batch"}
 const folk=yield* createFolk(THREE,{count:1,seed,kinds:[3],glow:false,order:2});scene.add(folk.group);folk.uniforms.uHerAt=her.u.uHerAt;folk.uniforms.uHerLight=her.u.uHerLight;folk.uniforms.uColour.value.set(.95,.47,.16);folk.uniforms.uSky.value.set(.12,.19,.31);folk.uniforms.uRim.value.set(.38,.55,.82)
 const needle=new THREE.InstancedMesh(geometries.rod,solid,1);needle.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array([1,.73,.31]),3);needle.frustumCulled=false;inside.add(needle);yield "needle"
 const threadStart=starDots.length+smoke.length, sewingThread=makePoints(stars,[...starDots,...smoke,...Array.from({length:54},()=>[0,0,0,1.8,1.6,0,-2])]);const hand=(i,side)=>{const n=(i*FW+3*(HAND+side))*4,d=folk.data,x=(side?1:-1)*FRAME[3].shx,y=FRAME[3].sh-FRAME[3].ua-FRAME[3].fa;return V(d[n]*x+d[n+1]*y+d[n+3],d[n+4]*x+d[n+5]*y+d[n+7],d[n+8]*x+d[n+9]*y+d[n+11])}
 let T=0,clock=-1,gone=-1,seenOwn=0,spread=0,view=0,approachOwn=0;
 const show=(own,open)=>{outer.visible=own<.97||gone>=0;inside.visible=own>.12&&open>.002&&gone<2.8;station.visible=spread<.995;town.visible=spread>.005;stars.visible=inside.visible;folk.group.visible=gone<2.8;needle.visible=inside.visible}
 const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.55,see(e,own,open,she){if(clock>=0&&gone<0&&seenOwn>.5&&own<seenOwn-1e-5)gone=0;if(own<1||gone<0)seenOwn=own;if(she||own<1)approachOwn=own;show(own,open);
 if(gone>=0&&own<1){const back=1-ease(9,12,gone),fly=soft(0,5.6,gone)*back,hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),orig=e.position.clone(),oq=e.quaternion.clone();e.position.x-=e.position.x*hold;e.position.y+=(22-e.position.y)*fly;e.position.z+=100*fly;const want=BOX[5]+(BOX[3]+1)*e.projectionMatrix.elements[0]*1.22;e.position.z=Math.max(e.position.z,mix(orig.z,want,ease(.2,3.5,gone)*back));e.lookAt(...MID);e.quaternion.copy(oq.clone().slerp(e.quaternion,ease(0,3.4,gone)*back));e.updateMatrixWorld();const iq=e.quaternion.clone().invert();for(let i=0;i<6;i++)site.box[i]=i<3?Infinity:-Infinity;for(let i=0;i<8;i++){const p=V(BOX[i&1?3:0],BOX[i&2?4:1],BOX[i&4?5:2]).sub(e.position).applyQuaternion(iq).applyQuaternion(oq).add(orig);for(let j=0;j<3;j++){const q=p.getComponent(j);site.box[j]=Math.min(site.box[j],q);site.box[j+3]=Math.max(site.box[j+3],q)}}for(let j=0;j<3;j++){site.box[j]-=2.5;site.box[j+3]+=2.5}}else if(gone<0)for(let i=0;i<6;i++)site.box[i]=BOX[i];
 if(she){her.u.uHerAt.value.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.1,mix(1.15,her.radius,own)));her.u.uHerLight.value.w=1/(her.u.uHerAt.value.w*her.reach)**2}}}
 const resize=(w,h)=>{eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();folk.high.value=h/2};resize(width,height);eye.position.set(0,5,-5);eye.lookAt(0,5.2,-21);eye.updateMatrixWorld();show(0,0)
 function step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;u.uT.value=T;if(clock<0&&(m.release>.15||m.after>.5))clock=0;if(clock>=0)clock+=dt;if(gone>=0)gone+=dt;view=ease(0,4,clock);spread=view*(1-ease(.2,2.8,gone));u.uSpread.value=spread;u.uSew.value=Math.max(0,clock);u.uGlow.value+=(.2+.6*view-u.uGlow.value)*Math.min(1,dt*2);
 // Give the approaching view its closed coat; the own camera is ready for the interior even when see is not called.
 eye.position.set(.12*Math.sin(T*.12),mix(5,7.4,view),mix(-5,-1.8,view));eye.lookAt(0,mix(5.2,13.2,view),mix(-21,-36,view));eye.updateMatrixWorld();her.step(h,eye,dt)
 town.position.y=mix(-19,0,spread);town.scale.setScalar(mix(.82,1,spread));station.position.y=1.5-14*spread;stars.position.y=9*(1-spread)
 const near=ease(.25,.9,approachOwn);u.uLamp.value.set(4.05,.92+1.5*near,-13.2-7*near);const tall=mix(2.7,2.77,view),x=mix(.75,0,view),y=mix(1.45+1.5*near,12.9,view),z=mix(-14.5-7*near,-37.25,view);folk.set(0,{at:[x,y,z],turn:.18,tall,act:view>.72?'wave':'sit',phase:T*.18,pixels:80,show:gone<0?1:1-ease(.2,2.8,gone),coat:[.21,.17,.20]});folk.step(T)
 const a=hand(0,0),b=a.clone().add(V(.75*Math.cos(T*.42),.30+.16*Math.sin(T*.4),.18));D.subVectors(b,a);Q.setFromUnitVectors(UP,D.clone().normalize());M.compose(a.clone().add(b).multiplyScalar(.5),Q,S.set(.025,D.length(),.025));needle.setMatrixAt(0,M);needle.instanceMatrix.needsUpdate=true;const thread=sewingThread.geometry.attributes.position,from=V(-.82,17.3+stars.position.y,-38.2),to=hand(0,1);for(let i=0;i<54;i++){const k=i/53,q=from.clone().lerp(k<.5?b:to,k<.5?k*2:(k-.5)*2);if(k>.5)q.copy(b).lerp(to,(k-.5)*2);q.y+=1.5*Math.sin(k*Math.PI)+.11*Math.sin(T*.6+k*TAU)*Math.sin(k*Math.PI);thread.setXYZ(threadStart+i,q.x,q.y-stars.position.y,q.z)}thread.needsUpdate=true
 if(gone<0&&seenOwn>.5)show(1,1);if(gone>=0)show(1-ease(.2,2.8,gone),1-ease(.2,2.8,gone))}
 yield "ready";return {scene,eye,place:site,resize,step,dispose(){folk.dispose();for(const o of owned)o.dispose()}}
}
