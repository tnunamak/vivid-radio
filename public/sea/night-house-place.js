// A narrow old winter townhouse, in sea metres. Real open door, steps, recessed windows and a stepped snow gable.
import {HER} from "./night-her.js"
export const X=1.56,GATE=[X,1.56,8.84],BOX=[X-12,-5,-10,X+12,45,13.8]
export const TOWN_V=`attribute float aKind,aId;uniform float uTownT;varying vec3 vP,vN;varying vec2 vG;varying float vKind,vId;
void main(){vec3 p=position;if(aKind>6.5){p.x+=.34*sin(uTownT*.37+aId*2.);p.z+=.21*sin(uTownT*.24+aId);}vP=p;vN=normal;vG=uv;vKind=aKind;vId=aId;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const TOWN_F=HER+`uniform float uTown,uTownReturn,uTownT;varying vec3 vP,vN;varying vec2 vG;varying float vKind,vId;
float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gr(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=max(length(dFdx(p)),length(dFdy(p)));return (mix(mix(hsh(i),hsh(i+vec2(1.,0.)),f.x),mix(hsh(i+vec2(0.,1.)),hsh(i+1.),f.x),f.y)-.5)*(1.-smoothstep(.25,.55,a));}
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),.001),0.,1.))-r;}
float human(vec2 p,float s,float k){float wave=sin(k),lean=.045*wave; p.x-=s*.16+.09*wave*(p.y+.45);vec2 head=vec2(lean,.33),neck=vec2(lean,.22),hip=vec2(0.,-.03);float d=length((p-head)*vec2(1.,.94))-.092;
 d=min(d,seg(p,neck,hip,.108));float coat=max(abs(p.x-lean*.3)-mix(.17,.09,smoothstep(-.27,.22,p.y)),max(p.y-.22,-.31-p.y));d=min(d,coat);
 d=min(d,seg(p,vec2(-.07,-.22),vec2(-.08+.065*wave,-.49),.038));d=min(d,seg(p,vec2(.07,-.22),vec2(.08-.065*wave,-.49),.038));d=min(d,seg(p,neck+vec2(-.07,0.),vec2(-.23,-.02+.10*wave),.040));d=min(d,seg(p,neck+vec2(.07,0.),vec2(.25,.03+.1*wave),.04));return 1.-smoothstep(-.01,.014,d);}
void main(){vec3 p=vP,n=normalize(vN),V=normalize(cameraPosition-p);float side=max(0.,dot(n,normalize(vec3(-.55,.65,.65)))),edge=pow(1.-max(0.,dot(n,V)),2.);vec3 d=vec3(1.56,2.7,5.)-p;float warm=max(.08,dot(n,normalize(d+.001)))/(1.+dot(d,d)*.055);vec3 c=vec3(.08,.061,.05);float a=uTown;
 if(vKind<.5){vec2 q=vec2(abs(n.x)>.5?p.z:p.x,p.y);vec2 b=q/vec2(.94,.50);b.x+=.5*mod(floor(b.y),2.);vec2 g=abs(fract(b)-.5);float mortar=smoothstep(.42,.49,max(g.x,g.y));float fine=gr(q*11.);vec3 brick=mix(vec3(.30,.147,.095),vec3(.42,.29,.19),hsh(floor(b))*.45);c=mix(brick*(1.+.17*fine),vec3(.16,.15,.145),mortar)*(.28+.75*side+1.75*warm);}
 else if(vKind<1.5){c=vec3(.43,.38,.31)*(.31+.65*side+1.2*warm)*(.90+.18*gr(p.xy*4.));c+=vec3(.09,.06,.035)*edge;}
 else if(vKind<2.5){c=vec3(.74,.80,.87)*(.32+.72*side+1.15*warm)*(.92+.10*gr(p.xz*6.));}
 else if(vKind<3.5){vec2 q=vG*2.-1.;float hue=fract(vId*.618),lit=.62+.36*hsh(vec2(vId,2.));lit=mix(lit,1.,uTownReturn);vec3 glow=mix(vec3(.95,.44,.14),vec3(1.08,.71,.38),hue)*lit;
   float pool=exp(-dot(q*vec2(.75,1.15),q*vec2(.75,1.15))*1.4);c=glow*(.50+.85*pool);
   float cloth=smoothstep(.56+.075*sin(q.y*4.+vId),.84,abs(q.x)),fold=.62+.38*sin(q.x*31.+q.y*2.+vId*4.);c=mix(c,mix(vec3(.20,.047,.03),vec3(.35,.21,.10),hue)*glow*(.5+.5*fold),cloth);
   float k=uTownT*.9+vId*2.1,one=human(q,0.,k*.25),pair=max(human(q,-1.,k),human(q,1.,k+3.14159));float people=mix(one,pair,uTownReturn);c=mix(c,vec3(.065,.024,.023)+glow*.12,people*.94);c+=glow*.19*exp(-dot(q-vec2(.42,.43),q-vec2(.42,.43))*25.);}
 else if(vKind<4.5){c=vec3(.17,.068,.026)*(.38+.62*side+1.7*warm)*(.76+.24*gr(vec2(p.x*2.,p.y*9.)));c+=vec3(.16,.065,.023)*edge;}
 else if(vKind<5.5){c=vec3(.045,.040,.038)*(.50+.72*side+1.1*warm)+vec3(.15,.10,.055)*edge;}
 else if(vKind<6.5){c=vec3(1.7,.68,.18)*(.68+.32*side);}
 else {vec2 q=vG*2.-1.;a*=.12*(1.-smoothstep(.1,1.,length(q)))*(1.-smoothstep(41.,44.5,p.y));c=vec3(.28,.31,.38);}
 c+=her(p,n)*vec3(.54,.37,.23);if(a<.002)discard;gl_FragColor=vec4(c*a,a);}`
export function* town(THREE){
 const at=[],nn=[],uv=[],kind=[],ids=[],ix=[],V=(x,y,z)=>new THREE.Vector3(x,y,z)
 const put=function*(g,k,x=0,y=0,z=0,id=0){const o=at.length/3,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){at.push(P.getX(i)+X+x,P.getY(i)+y,P.getZ(i)+z);nn.push(N.getX(i),N.getY(i),N.getZ(i));uv.push(U?U.getX(i):0,U?U.getY(i):0);kind.push(k);ids.push(id);if(i%160===159)yield "house corners"}if(g.index){for(const q of g.index.array)ix.push(q+o)}else for(let i=0;i<P.count;i++)ix.push(o+i);g.dispose()}
 const box=(x,y,z,w,h,d,k)=>put(new THREE.BoxGeometry(w,h,d),k,x,y,z),beam=(a,b,r,k)=>{const A=V(...a),B=V(...b),q=B.clone().sub(A),g=new THREE.CylinderGeometry(r,r,q.length(),8);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),q.normalize()));const p=A.add(B).multiplyScalar(.5);return put(g,k,p.x,p.y,p.z)}
 let win=0
 // One row at a time, masonry in real strips around each window; inside the cavity glass is replaced by a painted room.
 const row=function*(y0,y1,x0,x1,windows){let prev=x0;for(const [x,w,b,t] of windows){let L=x-w/2,R=x+w/2;if(L>prev)yield* box((L+prev)/2,(y0+y1)/2,8.3,L-prev,y1-y0,1,0);yield* box(x,(y0+b)/2,8.3,w,b-y0,1,0);yield* box(x,(t+y1)/2,8.3,w,y1-t,1,0);prev=R;
   // Side, top and sill stone moldings project beyond the face, and the painting is a metre back.
   yield* box(L-.13,(b+t)/2,8.67,.29,t-b+.34,.37,1);yield* box(R+.13,(b+t)/2,8.67,.29,t-b+.34,.37,1);yield* box(x,t+.13,8.7,w+.62,.26,.44,1);yield* box(x,b-.15,8.88,w+.66,.30,.82,1);yield* box(x,b+.03,9.07,w+.62,.12,.75,2)
   const pane=new THREE.PlaneGeometry(w,t-b);yield* put(pane,3,x,(b+t)/2,7.60,win++);
   yield* box(x,(b+t)/2,8.0,.095,t-b,.12,4);yield* box(x,b+(t-b)*.60,8.0,w,.10,.12,4);yield "deep window"}
   if(prev<x1)yield* box((prev+x1)/2,(y0+y1)/2,8.3,x1-prev,y1-y0,1,0)}
 yield* row(-3.2,8.2,-10,-3,[[-6.25,2.8,-.65,5.5]]);yield* row(-3.2,8.2,3,10,[[6.25,2.8,-.65,5.5]])
 // Round-topped door, width six and height nine. The stone above the semicircle is actually cut around it.
 for(let i=0;i<24;i++){const l=-3+6*i/24,r=-3+6*(i+1)/24,a=3+Math.sqrt(Math.max(0,9-l*l)),b=3+Math.sqrt(Math.max(0,9-r*r));const s=new THREE.Shape();s.moveTo(l,a);s.lineTo(r,b);s.lineTo(r,8.2);s.lineTo(l,8.2);const g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});yield* put(g,0,0,0,7.8);if(i%3===2)yield "door masonry"}
 for(let i=0;i<14;i++){const a=i/14*Math.PI,b=(i+1)/14*Math.PI,s=new THREE.Shape();s.moveTo(3*Math.cos(a),3+3*Math.sin(a));s.lineTo(3.42*Math.cos(a),3+3.42*Math.sin(a));s.lineTo(3.42*Math.cos(b),3+3.42*Math.sin(b));s.lineTo(3*Math.cos(b),3+3*Math.sin(b));yield* put(new THREE.ExtrudeGeometry(s,{depth:.5,bevelEnabled:false}),1,0,0,8.55);if(i%3===2)yield "arch stones"}
 for(let s of [-1,1]){yield* box(s*3.21,0,8.72,.42,6,.44,1)
   // The two heavy wooden leaves turn inward, from their hinges into the house, preserving clear central passage.
   const sh=new THREE.Shape();sh.moveTo(0,-3);sh.lineTo(3,-3);for(let i=12;i>=0;i--){const a=3*i/12;sh.lineTo(a,3+Math.sqrt(Math.max(0,9-(3-a)*(3-a))))}sh.lineTo(0,-3);
   const g=new THREE.ExtrudeGeometry(sh,{depth:.20,bevelEnabled:false});g.rotateY(s<0?1.47:Math.PI-1.47);yield* put(g,4,s*3,0,8.45);yield "open door wing"
   yield* beam([s*3.9,1.7,8.8],[s*3.9,1.7,9.55],.11,5);yield* box(s*3.9,2.1,9.55,.52,.82,.48,6);yield* box(s*3.9,2.59,9.55,.69,.14,.62,5);yield* box(s*3.9,1.62,9.55,.64,.13,.58,5);yield "door lantern"}
 // A stair inside the threshold, and worn snowy steps outside.
 for(let i=0;i<4;i++){yield* box(0,-4.22+i*.29,12.1-i*.74,7.1+i*.18,.36,.91,1);yield* box(0,-4.02+i*.29,12.1-i*.74,7.0+i*.18,.07,.90,2);yield "threshold step"}
 for(let i=0;i<9;i++){const y=-2.65+i*.57,z=5.5-i*.86;yield* box(0,y-.20,z,3.5,.48,1.05,4);if(i%2===0)for(const s of [-1,1])yield* beam([s*1.68,y,z],[s*1.68,y+1,z],.06,5);yield "stairs"}
 for(const s of [-1,1])yield* beam([s*1.68,-1.65,5.5],[s*1.68,2.91,-1.38],.075,4)
 yield* box(0,4.45,-1.2,.52,.64,.45,6);yield "stair lamp"
 for(let j=0;j<3;j++){const y=8.2+j*7.8;yield* row(y,y+7.8,-10,10,[[-6.2,2.9,y+1.1,y+6.4],[0,3.0,y+1.0,y+6.4],[6.2,2.9,y+1.2,y+6.5]]);yield* box(0,y+.12,8.72,20.2,.24,.46,1);yield "floor string"}
 // Forged balcony, on the middle first-floor window.
 yield* box(0,9.20,10.05,5.6,.27,2.4,1);for(let i=0;i<9;i++)yield* beam([-2.65+i*.66,9.3,11.11],[-2.65+i*.66,10.55,11.11],.052,5);yield* beam([-2.72,10.55,11.11],[2.72,10.55,11.11],.07,5);for(const s of [-1,1])yield* beam([s*2.72,10.55,11.11],[s*2.72,10.55,8.62],.07,5);yield "iron balcony"
 // Deep sides and back; stone quoins break the brick corners.
 for(let s of [-1,1]){yield* box(s*9.80,14.9,.5,.42,36.2,16.5,0);for(let i=0;i<12;i++){yield* box(s*(9.5-(i%2)*.18),-2+i*3.05,8.82,.95+(i%2)*.36,.62,.46,1);if(i%3===0)yield "stone corners"}}
 yield* box(0,14.9,-7.6,20,36.2,.6,0);yield* box(0,-3.24,.7,20.5,.52,17.5,1);yield "the solid house"
 // A stepped front and back gable, with a steep roof facing the snow.
 const levels=[[20,1.65],[15.0,1.55],[10.1,1.55],[5.2,1.45]];let y=31.6;for(const [w,h] of levels){for(const z of [8.1,-7.2]){yield* box(0,y+h/2,z,w,h,.9,0);yield* box(0,y+h+.09,z,w+.63,.18,1.3,2)}y+=h;yield "stepped snowy gable"}
 for(const s of [-1,1]){const r=new THREE.BoxGeometry(12,.54,17.0);r.rotateZ(s<0?.55:-.55);yield* put(r,2,s*5.1,34.7,.5);yield "snow roof"}
 yield* box(0,34.2,8.65,1.9,2.55,.40,1);yield* put(new THREE.PlaneGeometry(1.4,1.95),3,0,34.2,8.91,win++);yield "gable light"
 const chimney=new THREE.BoxGeometry(1.65,5.6,1.55);chimney.rotateZ(.12);yield* put(chimney,0,5.1,37.0,-.6);yield* box(4.76,39.76,-.6,2.05,.28,1.95,1);yield* box(4.76,39.96,-.6,2.0,.12,1.9,2);yield "crooked chimney"
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(at,3));yield "house positions";g.setAttribute("normal",new THREE.Float32BufferAttribute(nn,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("aKind",new THREE.Float32BufferAttribute(kind,1));g.setAttribute("aId",new THREE.Float32BufferAttribute(ids,1));yield "house surfaces";g.setIndex(ix);return g
}
export function smoke(THREE){const a=[],n=[],uv=[],k=[],id=[],ix=[];for(let i=0;i<4;i++){const x=X+4.8+i*.30,y=40.3+i*.92,z=-.55-i*.20,r=.5+i*.18,o=a.length/3;for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){a.push(x+u*r,y+v*r,z);n.push(0,0,1);uv.push((u+1)/2,(v+1)/2);k.push(7);id.push(i)}ix.push(o,o+1,o+2,o,o+2,o+3)}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(a,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(n,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("aKind",new THREE.Float32BufferAttribute(k,1));g.setAttribute("aId",new THREE.Float32BufferAttribute(id,1));g.setIndex(ix);return g}
