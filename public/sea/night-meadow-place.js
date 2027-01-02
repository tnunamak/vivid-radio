// A living wreath seen from the sea: vines and grasses carry individual flowers; behind its opening is a little meadow and a walking lamp.
import {HER} from "./night-her.js"
const mix=(a,b,k)=>a+(b-a)*k, TAU=Math.PI*2, C=[0,10.5,40]
export const GATE=[0,4,43.5], SHUT=[-23,-17,25,23,35,47], WIDE=[-20,-14,27,20,33,47]
const VERT=HER+`attribute vec3 aTint;attribute vec4 aMeta;uniform float uTime,uWreath;varying vec3 vP,vW,vTint,vShade;varying vec2 vQ;varying vec4 vK;
void main(){vP=position;vec3 p=position;float sway=aMeta.z*sin(uTime*.45+aMeta.y*6.28+position.y*.13);p.x+=sway*.16;p.z+=sway*.12;if(aMeta.x>7.5&&aMeta.x<8.5)p.z+=.18*sin(uTime*2.8+aMeta.y*6.283)*(1.-smoothstep(.08,.52,p.y));
if(aMeta.w>.5)p=mix(vec3(0.,10.5,40.),p,uWreath);vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vTint=aTint;vK=aMeta;vQ=uv;vec3 n=normalize(normal+vec3(0.,0.,1e-5)),v=normalize(cameraPosition-w.xyz);if(dot(n,v)<0.)n=-n;
vec3 sun=normalize(vec3(-.62,.46,.64));float rim=1.-abs(dot(n,v));rim*=rim;vec3 at=w.xyz-vec3(0.,1.5,35.);float warm=exp(-dot(at*vec3(.065,.075,.16),at*vec3(.065,.075,.16)));
vShade=aTint*(.16+.68*max(0.,dot(n,sun))+.24*rim)+aTint*vec3(1.12,.65,.32)*warm*.42+her(w.xyz,n)*aTint*.6;
if(aMeta.x>.5&&aMeta.x<1.5)vShade+=aTint*.13*max(0.,-dot(n,sun));gl_Position=projectionMatrix*viewMatrix*w;}`
const FRAG=`uniform float uTime,uOpacity;uniform sampler2D uPicture;varying vec3 vP,vW,vTint,vShade;varying vec2 vQ;varying vec4 vK;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
void main(){float kind=vK.x;if(uOpacity<.002)discard;vec2 q=vQ*2.-1.;float fade=1.-smoothstep(.69,1.,length(q*vec2(1.,.66)));
 if(kind>8.5&&kind<9.5){float y=vQ.y;float a=fade*smoothstep(.0,.09,y)*(1.-smoothstep(.79,1.,y));vec3 c=mix(vec3(.17,.075,.057),vec3(.009,.028,.092),smoothstep(.08,.48,y));vec2 grid=vQ*vec2(54.,36.);float h=hash(floor(grid));vec2 d=fract(grid)-.5;c+=vec3(.33,.50,.86)*step(.975,h)*exp(-dot(d,d)*74.)*smoothstep(.20,.5,y);gl_FragColor=vec4(c*a*uOpacity,a*uOpacity);return;}
 if(kind>9.5){float a=fade*(1.-smoothstep(.62,1.,vQ.y))*smoothstep(0.,.08,vQ.y);float y=vQ.y;vec3 c=mix(vec3(.013,.040,.029),vec3(.065,.069,.050),y*y);c+=vec3(.025,.016,.005)*exp(-q.x*q.x*9.)*(.5+.5*y);gl_FragColor=vec4(c*a*uOpacity,a*uOpacity);return;}
 if(kind>6.5&&kind<7.5){float g=1.-smoothstep(0.,1.,length(q));gl_FragColor=vec4(vTint*g*g*g*uOpacity*(.64+.36*sin(uTime*.76+vK.y*18.)),0.);return;}
 if(kind>4.5&&kind<5.5){vec4 pic=texture2D(uPicture,vQ);vec2 cell=vQ*vec2(100.,106.), f=fract(cell)-.5;float r=length(f),ang=atan(f.y,f.x+1e-4),h=hash(floor(cell));float petal=1.-smoothstep(.30+.075*cos(ang*5.+h*6.3),.44,r),core=1.-smoothstep(.045,.105,r);float fine=1.-smoothstep(.28,.70,max(length(dFdx(cell)),length(dFdy(cell))));vec3 flower=pic.rgb*pic.rgb;flower=mix(flower,flower*.72+vec3(.18,.035,.013)*step(vQ.x,.5)+vec3(.006,.035,.18)*step(.5,vQ.x),.36);
  vec3 c=flower*(1.15+.50*h)*(1.+fine*(.40*(petal-.5)-.32*core));float a=smoothstep(.04,.35,pic.a)*smoothstep(0.,.035,vQ.x)*(1.-smoothstep(.965,1.,vQ.x))*smoothstep(0.,.025,vQ.y)*(1.-smoothstep(.975,1.,vQ.y));gl_FragColor=vec4(c*a*uOpacity,a*uOpacity);return;}
 float mid=.65+.35*sin(vQ.x*8.3+vQ.y*4.+vK.y*7.+2.*sin(vQ.y*7.1+vK.y*5.4));float phase=vQ.x*104.+vQ.y*17.+7.*sin(vQ.y*11.+vK.y*8.);float fibre=mix(.5+.5*cos(phase),.5,smoothstep(.65,2.,fwidth(phase)));
 vec3 c=vShade*(.70+.30*mid)*(.88+.12*fibre);
 if(kind>.5&&kind<1.5){float heart=smoothstep(.03,.42,vQ.y),edge=smoothstep(.56,1.,abs(q.x));c*=.38+.78*heart;c+=vTint*.32*edge*(.3+.7*heart);}
 if(kind>5.5&&kind<6.5)c+=vTint*4.;gl_FragColor=vec4(c*uOpacity,uOpacity);}`
const empty=()=>({p:[],uv:[],col:[],meta:[],ix:[]})
const patch=(S,nu,nv,fn,tint,kind,seed,sway=0,wreath=1)=>{const base=S.p.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;S.p.push(...fn(u,v));S.uv.push(u,v);S.col.push(...tint);S.meta.push(kind,seed,sway,wreath);if(i&&j){const a=base+j*(nu+1)+i,b=a-nu-1;S.ix.push(b-1,b,a,b-1,a,a-1)}}}
const color=h=>[h>>16&255,h>>8&255,h&255].map(x=>Math.pow(x/255,2.2))
const GREEN=color(0x557746),OLD=color(0x526243),GOLD=color(0xe1b56a),WARM=[0xd83924,0xf07652,0xf7dfb9,0xd9b656,0x787be4,0x496acc,0xb19bda]
const sphere=(S,at,scale,tint,kind,seed,sway=0,wreath=1,ny=8,nx=12)=>patch(S,nx,ny,(u,v)=>{const th=TAU*u,ph=Math.PI*v;return [at[0]+scale[0]*Math.sin(ph)*Math.cos(th),at[1]+scale[1]*Math.cos(ph),at[2]+scale[2]*Math.sin(ph)*Math.sin(th)]},tint,kind,seed,sway,wreath)
const tube=(S,a,b,r0,r1,tint,seed,wreath=1,kind=0)=>{const d=b.map((x,i)=>x-a[i]),l=Math.hypot(...d)||1,n=d.map(x=>x/l),q=Math.abs(n[1])>.92?[1,0,0]:[0,1,0],ux=n[1]*q[2]-n[2]*q[1],uy=n[2]*q[0]-n[0]*q[2],uz=n[0]*q[1]-n[1]*q[0],len=Math.hypot(ux,uy,uz)||1,u=[ux/len,uy/len,uz/len],v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
patch(S,5,2,(s,t)=>{const th=s*TAU,r=mix(r0,r1,t);return a.map((x,i)=>x+d[i]*t+r*(u[i]*Math.cos(th)+v[i]*Math.sin(th)))},tint,kind,seed,.2,wreath)}
const blossom=(S,at,r,kind,seed,tint,tilt=0,back=1,wreath=1,small=false)=>{
 const n=kind===0?5:kind===1?12:9, cup=kind===0?.44:kind===1?.09:.21, wide=kind===0?.47:kind===1?.15:.21;
 const xBasis=[Math.cos(tilt),0,-Math.sin(tilt)*back],yBasis=[0,1,0],zBasis=[Math.sin(tilt),0,Math.cos(tilt)*back];
 for(let i=0;i<n;i++){const a=i/n*TAU+seed*2.1,c=Math.cos(a),s=Math.sin(a),rag=.10*Math.sin(i*6.12+seed*24);patch(S,small?1:3,small?2:3,(u,t)=>{const q=u*2-1,along=r*(.11+.89*t)*(1+rag),side=q*r*wide*(Math.sin(Math.PI*t*.88)**.65),x=c*along-s*side,y=s*along+c*side,z=r*(cup*t*t+.055*Math.sin(u*TAU+seed*4)*t+.065*q*q);return at.map((v,j)=>v+x*xBasis[j]+y*yBasis[j]+z*zBasis[j])},tint,1,seed+(i/n)*.03,.8,wreath)}
 sphere(S,at.map((v,j)=>v+zBasis[j]*r*.11),[r*.22,r*.22,r*.12],kind===0?color(0x402337):kind===1?color(0xd4a84a):color(0x57539c),2,seed,.8,wreath,small?2:4,small?5:7)
}
function leaf(S,a,b,width,seed,tint=GREEN,wreath=1){const dx=b[0]-a[0],dy=b[1]-a[1],m=Math.hypot(dx,dy)||1;patch(S,2,5,(u,t)=>{const q=(u*2-1)*width*Math.sin(Math.PI*t)**.85;return [mix(a[0],b[0],t)-dy/m*q,mix(a[1],b[1],t)+dx/m*q,mix(a[2],b[2],t)+.20*Math.sin(t*3.14)*(1-u*u)]},tint,0,seed,.65,wreath)}
export function* wreath(THREE,u,random,scene){
 const own=[],mat=(alpha)=>{const m=new THREE.ShaderMaterial({uniforms:{...u,uOpacity:alpha},vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,toneMapped:false});own.push(m);return m}
 const mesh=function*(S,alpha,order){let g=new THREE.BufferGeometry();for(const [key,vals,n] of [["position",S.p,3],["uv",S.uv,2],["aTint",S.col,3],["aMeta",S.meta,4]]){const a=new Float32Array(vals.length);for(let i=0;i<vals.length;i+=6144){a.set(vals.slice(i,i+6144),i);yield "wreath lists"}g.setAttribute(key,new THREE.BufferAttribute(a,n))}const ix=new Uint32Array(S.ix.length);for(let i=0;i<S.ix.length;i+=6144){ix.set(S.ix.slice(i,i+6144),i);yield "wreath indices"}g.setIndex(new THREE.BufferAttribute(ix,1));const P=g.attributes.position.array,N=new Float32Array(P.length),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();for(let i=0;i<ix.length;i+=3){const x=ix[i]*3,y=ix[i+1]*3,z=ix[i+2]*3;a.fromArray(P,x);b.fromArray(P,y).sub(a);c.fromArray(P,z).sub(a);b.cross(c);for(const j of [x,y,z]){N[j]+=b.x;N[j+1]+=b.y;N[j+2]+=b.z}if(i%1536===1533)yield "petal normals"}for(let i=0;i<N.length;i+=3){a.fromArray(N,i).normalize().toArray(N,i);if(i%1536===1533)yield "normal lengths"}g.setAttribute("normal",new THREE.BufferAttribute(N,3));const m=new THREE.Mesh(g,mat(alpha));m.frustumCulled=false;m.renderOrder=order;scene.add(m);own.push(g);return m}
 const ring=empty(),outer={value:1},glimpse={value:1},faces={value:0},lamp={value:1}
 // Three braided rings: the blossoms and leaves have roots on these vines, so the rear and side are never open.
 for(let i=0;i<3;i++){const r=16.2+(i-1)*.88,z=39+(i-1)*2.1;patch(ring,90,7,(u,v)=>{const a=u*TAU,w=v*TAU,k=(.36+.12*Math.sin(a*9+i))*(1.0-.36*Math.sin(a)),R=r+.51*Math.sin(a*12+i*2.1)+k*Math.cos(w);return [Math.cos(a)*R,C[1]+Math.sin(a)*R,z+k*Math.sin(w)+.46*Math.cos(a*10+i)]},i===1?GREEN:OLD,0,i*.27,.17);yield "braided vine"}
 for(let i=0;i<74;i++){const a=(i+.37*random())/74*TAU,r=15.5+2.55*random(),z=36.5+6.0*random(),seed=random(),k=i%5<2?0:i%5===2?1:2,sz=([.90,1.28,1.75][i%3]+.25*random())*(1-.18*Math.sin(a)),at=[Math.cos(a)*r,C[1]+Math.sin(a)*r,z],root=[Math.cos(a)*16.2,C[1]+Math.sin(a)*16.2,39];
   tube(ring,root,at,.10,.05,GREEN,seed);blossom(ring,at,sz,k,seed,color(WARM[(i+Math.floor(seed*3))%WARM.length]),Math.cos(a)*.54,i%4===0?-1:1);yield "one blossom"
   for(const sign of [-1,1]){const b=a+sign*.16;leaf(ring,root,[Math.cos(b)*(r+1.6),C[1]+Math.sin(b)*(r+1.6),z+(seed-.5)*2],.52,seed+sign*.2)}if(i%4===0){const bud=[at[0]+.5*Math.cos(a+.7),at[1]+.7*Math.sin(a+.7),at[2]-.35];tube(ring,root,bud,.055,.025,GREEN,seed);sphere(ring,bud,[.19,.26,.19],color(WARM[i%WARM.length]),2,seed,.6,1,3,5)}yield "leaves"
 }
 for(let i=0;i<13;i++){const a=3.58+i*.18,root=[Math.cos(a)*16.5,C[1]+Math.sin(a)*16.5,39],tip=[root[0]+Math.sin(i*1.7)*.9,Math.max(-15.2,root[1]-3.4-i%4*.8),38+Math.sin(i*2.2)*2.2];leaf(ring,root,tip,.24+.07*(i%3),i*.073,OLD);sphere(ring,tip,[.20,.51,.18],GOLD,2,i*.073,.65,1,5,6);yield "grass ribbon"}
 const rim=yield* mesh(ring,outer,8);yield "wreath";const sparks=empty();for(let i=0;i<16;i++){const a=i*2.399963,x=17.2*Math.cos(a),y=C[1]+17.2*Math.sin(a),z=41+.9*Math.sin(i*1.7),r=.22+.13*(i%4);patch(sparks,1,1,(u,v)=>[x+(u-.5)*r*2,y+(v-.5)*r*2,z],color(0xffcb69),7,i*.082,.35,1)}const flies=yield* mesh(sparks,outer,9);flies.material.depthWrite=false;yield "fireflies"
 // A little raised meadow behind the gate, lit by the moving lantern; actual plants, not light pasted over a hole.
 const field=empty(),vista=empty();
 // A fading twilight far behind the wreath, low field rather than a floating slab.
 patch(vista,1,12,(x,y)=>[(x-.5)*26*Math.sqrt(Math.max(0,1-(2*y-1)**2)), -.4+y*21,27.35],GREEN,9,.1,0,0);
 patch(vista,1,1,(x,y)=>[(x-.5)*mix(23,30,y),.015+.10*Math.sin(x*Math.PI)*y,42-y*14.4],GREEN,10,.3,0,0);
 const dusk=yield* mesh(vista,glimpse,-4);dusk.material.depthWrite=false;yield "twilight"
 for(let i=0;i<100;i++){const row=Math.floor(i/10),side=i%2?1:-1,t=row/9,seed=random(),x=side*mix(3.1,12.3,random()),z=mix(41.5,28.6,t)+.20*(random()-.5),h=mix(3.3,.42,t)*(.65+.65*random()),p=[x,.03,z],top=[x+.18*Math.sin(i),h,z+.12*Math.cos(i)];
   tube(field,p,top,.025+.012*(1-t),.012,GREEN,seed,0);blossom(field,top,mix(.39,.095,t)*(.8+.5*random()),i%3,seed,color(WARM[i%WARM.length]),.20*Math.sin(i),1,0,true);if(i%3===0)leaf(field,p,[x+side*.25,h*.60,z+.1],.16,seed,GREEN,0);yield "portal stem"}
 const little=yield* mesh(field,glimpse,-3);yield "field mesh"
 const human=empty(),cloth=color(0x2b3040),straw=color(0xc6a36a);sphere(human,[0,.87,0],[.26,.50,.18],cloth,0,.41,0,0,7,9);sphere(human,[0,1.50,0],[.13,.16,.13],color(0xb58b6e),0,.41,0,0,6,8);tube(human,[0,1.31,0],[0,1.40,0],.06,.065,cloth,.2,0);
 sphere(human,[0,1.64,0],[.29,.04,.25],straw,0,.5,0,0,4,12);sphere(human,[0,1.70,0],[.14,.11,.14],straw,0,.5,0,0,5,9);for(const s of [-1,1]){tube(human,[s*.10,.50,0],[s*.14,.06,s*.08],.068,.065,cloth,s>0?0:.5,0,8);tube(human,[s*.19,1.19,0],[s*.39,.96,.06],.075,.050,cloth,.2,0)}
 sphere(human,[.43,.96,.08],[.11,.15,.11],color(0xffb83f),6,.12,0,0,6,8);yield "walker";const person=yield* mesh(human,glimpse,-2.5);const partner=new THREE.Mesh(person.geometry,person.material);partner.frustumCulled=false;partner.renderOrder=-2.4;partner.scale.setScalar(.88);scene.add(partner);yield "walker mesh"
 const light=empty();patch(light,1,1,(u,v)=>[(u-.5)*2.2,(v-.5)*2.2,0],color(0xffb13e),7,.4,0,0);const glow=yield* mesh(light,lamp,-1);glow.material.depthWrite=false;yield "lantern glow"
 // At the end, the small night meadow itself becomes the two familiar faces: the very same planted drawing on an arched bed, with irregular flower heads in its skin.
 const mosaic=empty();patch(mosaic,24,24,(u,v)=>{let x=(u-.5)*23.8,y=10.9+(v-.5)*24.4,r=(x/11.9)**2+((y-10.9)/12.2)**2;return [x,y,36.0+1.1*Math.max(0,1-r)]},GREEN,5,.7,0,0);const sleepers=yield* mesh(mosaic,faces,7.8);yield "sleeping faces"
 const set=(k,a,peek,time)=>{outer.value=a;glimpse.value=peek;faces.value=a*k;lamp.value=peek;u.uWreath.value=mix(1,.86,k);rim.visible=flies.visible=a>.002;sleepers.visible=faces.value>.002;dusk.visible=little.visible=person.visible=partner.visible=glow.visible=peek>.002;rim.material.depthWrite=a>.985;sleepers.material.depthWrite=faces.value>.985;little.material.depthWrite=person.material.depthWrite=peek>.985;person.position.set(-1.5+.50*Math.sin(time*.18),0,30.6+.5*Math.sin(time*.09));partner.position.set(1.6-.44*Math.sin(time*.18),0,30.4);partner.rotation.y=.55;person.rotation.y=-.55;glow.position.copy(person.position).add(new THREE.Vector3(.43,.96,.19))}
 return {set,meshes:[rim,dusk,little,person,partner,glow,sleepers,flies],dispose(){for(const x of own)x.dispose()}}
}
