// A living wreath seen from the sea: vines and grasses carry individual flowers; behind its opening is a little meadow and a walking lamp.
import {HER} from "./night-her.js"
const mix=(a,b,k)=>a+(b-a)*k, TAU=Math.PI*2, C=[0,10.5,40]
export const GATE=[0,4,43.5], SHUT=[-23,-17,25,23,35,47], WIDE=[-20,-14,27,20,33,47]
const VERT=`attribute vec3 aTint;attribute vec4 aMeta;uniform float uTime,uWreath;varying vec3 vP,vW,vTint;varying vec2 vQ;varying vec4 vK;
void main(){vP=position;vec3 p=position;float sway=aMeta.z*sin(uTime*.45+aMeta.y*6.28+position.y*.13);p.x+=sway*.16;p.z+=sway*.12;if(aMeta.x>7.5)p.z+=.18*sin(uTime*2.8+aMeta.y*6.283)*(1.-smoothstep(.08,.52,p.y));
if(aMeta.w>.5)p=mix(vec3(0.,10.5,40.),p,uWreath);vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vTint=aTint;vK=aMeta;vQ=uv;gl_Position=projectionMatrix*viewMatrix*w;}`
const FRAG=HER+`uniform float uTime,uOpacity;uniform sampler2D uPicture;varying vec3 vP,vW,vTint;varying vec2 vQ;varying vec4 vK;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
void main(){float kind=vK.x;if(uOpacity<.002)discard;vec3 n=normalize(cross(dFdx(vW),dFdy(vW))),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;
float light=max(0.,dot(n,normalize(vec3(-.62,.46,.64)))),rim=pow(1.-abs(dot(n,v)),2.6);
vec3 at=vW-vec3(0.,1.5,35.);float warm=exp(-dot(at*vec3(.065,.075,.16),at*vec3(.065,.075,.16)));
float mid=.52+.48*sin(vQ.x*8.3+vQ.y*4.+vK.y*7.+2.*sin(vQ.y*7.1+vK.y*5.4));
float phase=vQ.x*104.+vQ.y*17.+7.*sin(vQ.y*11.+vK.y*8.);float fibre=mix(.5+.5*cos(phase),.5,smoothstep(.65,2.0,fwidth(phase)));
vec3 c=vTint*(.12+.74*light+.22*rim)*(.66+.34*mid)*(.82+.18*fibre)+vTint*vec3(1.12,.65,.32)*warm*.42+her(vW,n)*vTint*.6;
float a=1.;if(kind>4.5&&kind<5.5){vec2 q=vQ*2.-1.;float edge=1.-smoothstep(.82,1.,length(q));vec4 pic=texture2D(uPicture,vQ);vec2 cell=vQ*vec2(94.,96.);vec2 f=fract(cell)-.5;float r=length(f),ang=atan(f.y,f.x+1e-4);float petal=1.-smoothstep(.31+.075*cos(ang*5.+hash(floor(cell))*6.3),.40,r);float core=1.-smoothstep(.045,.125,r);vec3 grass=vec3(.018,.076,.052);vec3 flower=pic.rgb*pic.rgb*(.7+.46*hash(floor(cell)));flower=mix(flower,vec3(.52,.25,.068),core*.4);c=mix(grass,flower,petal*(.42+.58*pic.a))*(.55+.48*light)+vec3(.044,.028,.009)*warm+her(vW,n)*.16;a=edge*smoothstep(.02,.35,pic.a+.12*petal);}
if(kind>5.5&&kind<6.5)c+=vTint*4.0;if(kind>6.5&&kind<7.5){float g=1.-smoothstep(.0,1.,length(vQ*2.-1.));gl_FragColor=vec4(vTint*g*g*g*uOpacity*(.64+.36*sin(uTime*.76+vK.y*18.)),0.);return;}
if(a<.002)discard;gl_FragColor=vec4(c*a*uOpacity,a*uOpacity);}`
const empty=()=>({p:[],uv:[],col:[],meta:[],ix:[]})
const patch=(S,nu,nv,fn,tint,kind,seed,sway=0,wreath=1)=>{const base=S.p.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;S.p.push(...fn(u,v));S.uv.push(u,v);S.col.push(...tint);S.meta.push(kind,seed,sway,wreath);if(i&&j){const a=base+j*(nu+1)+i,b=a-nu-1;S.ix.push(b-1,b,a,b-1,a,a-1)}}}
const color=h=>[h>>16&255,h>>8&255,h&255].map(x=>Math.pow(x/255,2.2))
const GREEN=color(0x557746),OLD=color(0x526243),GOLD=color(0xe1b56a),WARM=[0xd83924,0xf07652,0xf7dfb9,0xd9b656,0x787be4,0x496acc,0xb19bda]
const sphere=(S,at,scale,tint,kind,seed,sway=0,wreath=1,ny=8,nx=12)=>patch(S,nx,ny,(u,v)=>{const th=TAU*u,ph=Math.PI*v;return [at[0]+scale[0]*Math.sin(ph)*Math.cos(th),at[1]+scale[1]*Math.cos(ph),at[2]+scale[2]*Math.sin(ph)*Math.sin(th)]},tint,kind,seed,sway,wreath)
const tube=(S,a,b,r0,r1,tint,seed,wreath=1,kind=0)=>{const d=b.map((x,i)=>x-a[i]),l=Math.hypot(...d)||1,n=d.map(x=>x/l),q=Math.abs(n[1])>.92?[1,0,0]:[0,1,0],ux=n[1]*q[2]-n[2]*q[1],uy=n[2]*q[0]-n[0]*q[2],uz=n[0]*q[1]-n[1]*q[0],len=Math.hypot(ux,uy,uz)||1,u=[ux/len,uy/len,uz/len],v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
patch(S,7,4,(s,t)=>{const th=s*TAU,r=mix(r0,r1,t);return a.map((x,i)=>x+d[i]*t+r*(u[i]*Math.cos(th)+v[i]*Math.sin(th)))},tint,kind,seed,.2,wreath)}
const blossom=(S,at,r,kind,seed,tint,tilt=0,back=1,wreath=1,small=false)=>{
 const n=kind===0?5:kind===1?12:9, cup=kind===0?.44:kind===1?.09:.21, wide=kind===0?.47:kind===1?.15:.21;
 const xBasis=[Math.cos(tilt),0,-Math.sin(tilt)*back],yBasis=[0,1,0],zBasis=[Math.sin(tilt),0,Math.cos(tilt)*back];
 for(let i=0;i<n;i++){const a=i/n*TAU+seed*2.1,c=Math.cos(a),s=Math.sin(a),rag=.10*Math.sin(i*6.12+seed*24);patch(S,small?3:4,small?3:4,(u,t)=>{const q=u*2-1,along=r*(.11+.89*t)*(1+rag),side=q*r*wide*(Math.sin(Math.PI*t*.88)**.65),x=c*along-s*side,y=s*along+c*side,z=r*(cup*t*t+.055*Math.sin(u*TAU+seed*4)*t+.065*q*q);return at.map((v,j)=>v+x*xBasis[j]+y*yBasis[j]+z*zBasis[j])},tint,1,seed+(i/n)*.03,.8,wreath)}
 sphere(S,at.map((v,j)=>v+zBasis[j]*r*.11),[r*.22,r*.22,r*.12],kind===0?color(0x402337):kind===1?color(0xd4a84a):color(0x57539c),2,seed,.8,wreath,small?3:5,small?6:9)
}
function leaf(S,a,b,width,seed,tint=GREEN,wreath=1){const dx=b[0]-a[0],dy=b[1]-a[1],m=Math.hypot(dx,dy)||1;patch(S,3,7,(u,t)=>{const q=(u*2-1)*width*Math.sin(Math.PI*t)**.85;return [mix(a[0],b[0],t)-dy/m*q,mix(a[1],b[1],t)+dx/m*q,mix(a[2],b[2],t)+.20*Math.sin(t*3.14)*(1-u*u)]},tint,0,seed,.65,wreath)}
export function* wreath(THREE,u,random,scene){
 const own=[],mat=(alpha)=>{const m=new THREE.ShaderMaterial({uniforms:{...u,uOpacity:alpha},vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,toneMapped:false});own.push(m);return m}
 const mesh=function*(S,alpha,order){let g=new THREE.BufferGeometry();for(const [key,vals,n] of [["position",S.p,3],["uv",S.uv,2],["aTint",S.col,3],["aMeta",S.meta,4]]){const a=new Float32Array(vals.length);for(let i=0;i<vals.length;i+=6144){a.set(vals.slice(i,i+6144),i);yield "wreath lists"}g.setAttribute(key,new THREE.BufferAttribute(a,n))}const ix=new Uint32Array(S.ix.length);for(let i=0;i<S.ix.length;i+=6144){ix.set(S.ix.slice(i,i+6144),i);yield "wreath indices"}g.setIndex(new THREE.BufferAttribute(ix,1));const m=new THREE.Mesh(g,mat(alpha));m.frustumCulled=false;m.renderOrder=order;scene.add(m);own.push(g);return m}
 const ring=empty(),outer={value:1},glimpse={value:1},faces={value:0},lamp={value:1}
 // Three braided rings: the blossoms and leaves have roots on these vines, so the rear and side are never open.
 for(let i=0;i<3;i++){const r=16.2+(i-1)*.88,z=39+(i-1)*2.1;patch(ring,90,7,(u,v)=>{const a=u*TAU,w=v*TAU,k=.36+.16*Math.sin(a*9+i),R=r+.51*Math.sin(a*12+i*2.1)+k*Math.cos(w);return [Math.cos(a)*R,C[1]+Math.sin(a)*R,z+k*Math.sin(w)+.46*Math.cos(a*10+i)]},i===1?GREEN:OLD,0,i*.27,.17);yield "braided vine"}
 for(let i=0;i<74;i++){const a=(i+.37*random())/74*TAU,r=15.5+2.55*random(),z=36.5+6.0*random(),seed=random(),k=i%5<2?0:i%5===2?1:2,sz=(i%3===0?1.75:1.08)+.40*random(),at=[Math.cos(a)*r,C[1]+Math.sin(a)*r,z],root=[Math.cos(a)*16.2,C[1]+Math.sin(a)*16.2,39];
   tube(ring,root,at,.10,.05,GREEN,seed);blossom(ring,at,sz,k,seed,color(WARM[(i+Math.floor(seed*3))%WARM.length]),Math.cos(a)*.54,i%4===0?-1:1);yield "one blossom"
   for(const sign of [-1,1]){const b=a+sign*.16;leaf(ring,root,[Math.cos(b)*(r+1.6),C[1]+Math.sin(b)*(r+1.6),z+(seed-.5)*2],.52,seed+sign*.2)}yield "leaves"
 }
 for(let i=0;i<13;i++){const a=3.58+i*.18,root=[Math.cos(a)*16.5,C[1]+Math.sin(a)*16.5,39],tip=[root[0]+Math.sin(i*1.7)*.9,Math.max(-15.2,root[1]-3.4-i%4*.8),38+Math.sin(i*2.2)*2.2];leaf(ring,root,tip,.24+.07*(i%3),i*.073,OLD);sphere(ring,tip,[.20,.51,.18],GOLD,2,i*.073,.65,1,5,6);yield "grass ribbon"}
 const rim=yield* mesh(ring,outer,8);yield "wreath";const sparks=empty();for(let i=0;i<16;i++){const a=i*2.399963,x=17.2*Math.cos(a),y=C[1]+17.2*Math.sin(a),z=41+.9*Math.sin(i*1.7),r=.22+.13*(i%4);patch(sparks,1,1,(u,v)=>[x+(u-.5)*r*2,y+(v-.5)*r*2,z],color(0xffcb69),7,i*.082,.35,1)}const flies=yield* mesh(sparks,outer,9);flies.material.depthWrite=false;yield "fireflies"
 // A little raised meadow behind the gate, lit by the moving lantern; actual plants, not light pasted over a hole.
 const field=empty();sphere(field,[0,-.64,33.5],[9.3,1.12,6.6],color(0x42604b),0,.3,0,0,12,26);yield "little land"
 for(let i=0;i<72;i++){const a=i*2.399963,r=Math.sqrt((i+.5)/72),x=8.2*r*Math.cos(a),z=33.5+5.6*r*Math.sin(a),p=[x,.05,z],top=[x+.14*Math.sin(i),.28+.82*(i%7)/7,z+.12*Math.cos(i)];tube(field,p,top,.024,.012,GREEN,i*.031,0);blossom(field,top,.13+.28*(i%5)/5,i%3,i*.031,color(WARM[i%WARM.length]),.16*Math.sin(i),1,0,true);if(i%2===1)yield "little meadow"}
 const little=yield* mesh(field,glimpse,-3);yield "little meadow mesh"
 const human=empty(),cloth=color(0x2b3040),straw=color(0xc6a36a);sphere(human,[0,.87,0],[.26,.50,.18],cloth,0,.41,0,0,7,9);sphere(human,[0,1.50,0],[.13,.16,.13],color(0xb58b6e),0,.41,0,0,6,8);tube(human,[0,1.31,0],[0,1.40,0],.06,.065,cloth,.2,0);
 sphere(human,[0,1.64,0],[.29,.04,.25],straw,0,.5,0,0,4,12);sphere(human,[0,1.70,0],[.14,.11,.14],straw,0,.5,0,0,5,9);for(const s of [-1,1]){tube(human,[s*.10,.50,0],[s*.14,.06,s*.08],.068,.065,cloth,s>0?0:.5,0,8);tube(human,[s*.19,1.19,0],[s*.39,.96,.06],.075,.050,cloth,.2,0)}
 sphere(human,[.43,.96,.08],[.11,.15,.11],color(0xffb83f),6,.12,0,0,6,8);yield "walker";const person=yield* mesh(human,glimpse,-2.5);yield "walker mesh"
 const light=empty();patch(light,1,1,(u,v)=>[(u-.5)*2.2,(v-.5)*2.2,0],color(0xffb13e),7,.4,0,0);const glow=yield* mesh(light,lamp,-1);glow.material.depthWrite=false;yield "lantern glow"
 // At the end, the small night meadow itself becomes the two familiar faces: the very same planted drawing on an arched bed, with irregular flower heads in its skin.
 const mosaic=empty();patch(mosaic,44,40,(u,v)=>{let x=(u-.5)*20.4,y=10.1+(v-.5)*23.5,r=(x/10.2)**2+((y-10.1)/11.75)**2;return [x,y,35.7+2.25*Math.max(0,1-r)]},GREEN,5,.7,0,0);const sleepers=yield* mesh(mosaic,faces,7.8);yield "sleeping faces"
 const set=(k,a,peek,time)=>{outer.value=a;glimpse.value=peek;faces.value=a*k;lamp.value=peek;u.uWreath.value=mix(1,.86,k);rim.visible=flies.visible=a>.002;sleepers.visible=faces.value>.002;little.visible=person.visible=glow.visible=peek>.002;rim.material.depthWrite=a>.985;sleepers.material.depthWrite=faces.value>.985;little.material.depthWrite=person.material.depthWrite=peek>.985;person.position.set(.4*Math.sin(time*.18),0,35.4-2.8*(.5+.5*Math.sin(time*.09)));glow.position.copy(person.position).add(new THREE.Vector3(.43,.96,.19))}
 return {set,meshes:[rim,little,person,glow,sleepers,flies],dispose(){for(const x of own)x.dispose()}}
}
