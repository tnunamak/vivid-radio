// A little moon held in a gilt bird cage. On the release the bars remember the tree they came from.
import {createHer, HER, ALONE} from "./night-her.js"
import {createFolk, folkBones, BONES} from "./night-folk.js"
import {createLookBack} from "./night-leave.js"
export const about = {name:"cage", says:"a moon is let out of its golden cage, and the bars become the branches of a willow"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)), mix=(a,b,k)=>a+(b-a)*k, ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)},soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(10+k*(-15+6*k))}
const TAU=2*Math.PI, SHUT=[-17,-5.2,-17,17,42,23], WIDE=[-20,-5.2,-20,20,44,23]
const VERT=`
attribute vec3 aTo,aNor; uniform float uMorph,uSway,uT; varying vec3 vP,vN,vC;
void main(){
 vec3 p=position,n=normal;
 #ifdef MORPH
 p=mix(p,aTo,uMorph); n=normalize(mix(n,aNor,uMorph)+vec3(.00001)); p.x+=uSway*sin(uT*.31+p.y*.12+p.z*.075)*(1.-smoothstep(5.,31.,p.y));
 #endif
 vec4 q=vec4(p,1.);
 #ifdef USE_INSTANCING
 q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
 #endif
 q=modelMatrix*q; vP=q.xyz;vN=normalize(mat3(modelMatrix)*n);vC=color;
 gl_Position=projectionMatrix*viewMatrix*q;
}`
// One light: the moon. Near, in the cage, it is a warm lamp; afterwards it is far and pale, and what stands before it gets a bright edge.
const SOLID=HER+`
uniform vec3 uMoon,uBark; uniform float uBloom; varying vec3 vP,vN,vC;
void main(){vec3 n=normalize(vN),d=uMoon-vP;float r=dot(d,d); vec3 l=d*inversesqrt(r+.01);
 vec3 e=normalize(cameraPosition-vP),h=normalize(l+e+vec3(.0001)),m=reflect(-e,n);
 float lit=max(dot(n,l),0.), rim=1.-max(dot(n,e),0.); rim*=rim;
 float near=mix(1./(1.+r*.0035),.52,uBloom); vec3 moon=mix(vec3(1.,.73,.36),vec3(.80,.84,.92),uBloom);
 vec3 fill=vec3(.17,.24,.40)*(.30+.45*max(dot(n,vec3(-.49,.78,.39)),0.));
 vec3 c=vC*(fill+moon*(lit*.98+.15)*near+her(vP,n));
 // old gold: what it mirrors is the moon's side of the sky and the dark of the other
 c+=vC*moon*smoothstep(.05,.95,dot(m,l))*near*.62+vec3(.95,.74,.38)*pow(max(dot(n,h),0.),28.)*near*.6;
 c+=mix(vC*.10,vec3(.30,.37,.50),uBloom)*rim*(1.-.9*max(n.y,0.))*(.35+.65*max(0.,-dot(e,l)))*.8;
 gl_FragColor=vec4(c+uBark*(vC+.14),1.);
}`
// The moon's face: seas with uneven shores, one bright crater with its rays, a warm rim. n: where on the ball.
const FACE=`float sea(vec3 n,vec3 d,float r){return smoothstep(r-.085,r+.10,dot(n,d));}
vec3 lunar(vec3 n){vec3 q=normalize(n+.085*sin(n.yzx*6.3+vec3(1.3,.4,2.1))+.040*sin(n.zxy*15.+vec3(.2,1.9,.7))+.016*sin(n.yxz*34.));
 float a=max(sea(q,vec3(-.409,.409,.816),.84),sea(q,vec3(.10,.60,.79),.90)),b=max(sea(q,vec3(.52,.28,.807),.90),sea(q,vec3(.60,-.06,.798),.935)),c=max(sea(q,vec3(-.60,-.02,.80),.86),sea(q,vec3(-.30,-.36,.883),.92));
 float seas=max(a*.95,max(b*.88,c*.80)),t=dot(n,vec3(.10,-.74,.665)),ray=.5+.5*sin(atan(n.x-.10,n.y+.74)*9.);
 return mix(vec3(1.,.95,.84),vec3(.22,.26,.35),seas*.86)+vec3(.20,.19,.17)*(smoothstep(.985,.998,t)+.35*ray*smoothstep(.62,.99,t)*(1.-seas));}
`;
const MOON=FACE+`uniform float uMoonLit;varying vec3 vP,vN,vC;void main(){vec3 n=normalize(vN);float face=max(dot(n,normalize(cameraPosition-vP)),0.);
 vec3 c=lunar(n)*mix(vec3(1.,.66,.34),vec3(1.),smoothstep(0.,.62,face))*(.27+.22*face+.06*face*face);gl_FragColor=vec4(c*uMoonLit,1.);}`;
// The sky in the direction r, seen from o: dusk low down, thin bands of cloud, and the moon's light in the air round it. The water mirrors the same sky.
const HEAVEN=`uniform vec3 uMoon;uniform float uBloom,uMoonR,uMoonLit,uT;
vec3 heaven(vec3 r,vec3 o){float h=max(r.y,0.);vec3 d=uMoon-o;float len=inversesqrt(dot(d,d)+.01),x=max(0.,1.-dot(r,d*len)),s=uMoonR*len;s=max(.0006,s*s*.5);
 vec3 c=mix(mix(vec3(.030,.048,.072),vec3(.072,.115,.175),uBloom),vec3(.008,.014,.032),smoothstep(0.,.62,h));
 float w=r.x*3.1+.5*sin(r.y*11.+r.x*4.),band=sin(r.y*21.+sin(w*1.7+uT*.02)*1.5)+.6*sin(r.y*37.-w*2.3);band=smoothstep(.35,1.5,band)*smoothstep(.02,.16,h)*(1.-smoothstep(.34,.62,h));
 float halo=1./(1.+x/s*.55);halo*=halo;
 return c+uMoonLit*(vec3(.085,.10,.135)*halo*mix(.7,1.,uBloom)+vec3(.085,.060,.035)*exp(-x/s*.35))+band*uBloom*(vec3(.020,.028,.042)+uMoonLit*vec3(.10,.095,.095)*halo);}
`
const GROUND=HER+FACE+HEAVEN+`uniform float uOpen,uPond,uMeadow,uDay;uniform vec4 uTrunk,uWho; varying vec3 vP,vN,vC;
// how much of a round post at p.xy, p.z thick and p.w high, stands in the way of the mirrored ray
float post(vec4 p,vec3 r){vec2 d=p.xy-vP.xz;float l=inversesqrt(dot(r.xz,r.xz)+1e-5),go=dot(d,r.xz)*l,off=abs(d.x*r.z-d.y*r.x)*l,w=p.z*.25+.012*go;return step(.0,go)*(1.-smoothstep(p.z-w,p.z+w,off))*(1.-smoothstep(p.w*.8,p.w,go*l*r.y))*step(.001,p.z);}
void main(){if(uOpen<.002) discard;vec2 q=vP.xz;float d=length(q);float a=uOpen;if(uPond<.5) a*=step(d,109.);if(a<.002)discard;
 vec3 ray=normalize(vP-cameraPosition),c=vec3(0.);float water=max(uPond,uBloom);
 if(water>.004){ // ripples lie across the line of sight and grow calm far away, where they would be finer than a dot
  float calm=1./(1.+fwidth(q.y)*3.2),t=uT*.55;vec2 g=vec2(sin(q.x*1.9+q.y*.8+t)+.5*sin(q.x*4.3-q.y*2.1-t*1.3),sin(q.y*3.1+.8*sin(q.x*.7+t*.4)+t)+.7*sin(q.y*6.7+1.2*sin(q.x*1.1-t*.3)-t*1.4)+.4*sin(q.y*12.3+q.x*1.7+t*1.9));
  vec3 m=reflect(ray,normalize(vec3(.006*g.x*calm,1.,.021*g.y*calm*mix(.8,1.25,uBloom))));m.y=abs(m.y);
  vec3 to=uMoon-vP;float along=dot(m,to),r2=max(0.,dot(to,to)-along*along),rr=max(.001,uMoonR*uMoonR),disc=(1.-smoothstep(rr*.86,rr*1.10,r2))*step(0.,along);
  vec3 n=normalize(m*max(0.,along-sqrt(max(0.,rr-r2)))-to+vec3(.0001));
  float way=max(post(uTrunk,m),post(uWho,m)*.9);
  vec3 w=mix(heaven(m,vP)+disc*uMoonLit*lunar(n)*vec3(.95,.86,.72)*.46,vec3(.010,.013,.019),way)*.80+vec3(.004,.010,.016);
  c=w*(1.+.25*her(vP,vec3(0.,1.,0.)))+.05*her(vP,vec3(0.,1.,0.));
 }
 if(water<.996){float k=1./(1.+dot(uMoon-vP,uMoon-vP)*.0025);vec2 f=abs(fract(q/1.7)-.5);float seam=smoothstep(.44,.49,max(f.x,f.y)),wear=.90+.10*sin(q.x*1.3+sin(q.y*1.7));
  vec3 stone=mix(vec3(.19,.15,.105)*wear,vec3(.037,.033,.032),seam)*mix(1.,.25,uMeadow*smoothstep(11.,18.,d))*(.30+.70*k);stone+=stone*her(vP,vec3(0.,1.,0.));
  c=mix(stone,c,smoothstep(0.,1.,water));}
 // far off the water and the sky are one
 c=mix(c,heaven(normalize(vec3(ray.x,.012,ray.z)),vP),max(uBloom,uMeadow)*smoothstep(mix(14.,26.,uBloom),mix(60.,88.,uBloom),d));
 c=mix(vec3(.010,.014,.026),c,uDay);gl_FragColor=vec4(c*a,a);}
`
const SKY=HEAVEN+`uniform float uOpen,uDay; varying vec3 vP,vN,vC;
void main(){float a=uOpen;if(a<.002)discard;vec3 r=normalize(vP-cameraPosition),c=heaven(r,cameraPosition);
 vec2 p=r.xy/max(.12,-r.z)*26.,i=floor(p),f=p-i-.5;vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,71.9))))*43758.5);
 vec2 o=f-(h.xy-.5)*.7;float star=step(.62,h.z)*(1.-smoothstep(.02,.055+.05*(h.z-.62),length(o)))*(.35+.65*h.x)*(.8+.2*sin(uT*.9+h.y*30.))*smoothstep(.03,.22,r.y)*step(.12,-r.z);
 c+=star*vec3(.62,.68,.80)*mix(.5,1.,uBloom);c=mix(vec3(.010,.014,.026),c,uDay);gl_FragColor=vec4(c*a,a);}`
// A hanging branch is a band that always turns to the lens; stem and leaves are drawn on it. Further off, where a leaf is finer than a dot, it is the mean of them: no dots, no shimmer.
// aGo: side -1 or 1, how far down 0..1, leaves on it, a number of its own. aTan: its direction, and half its width.
const THREAD=`
attribute vec3 aTo;attribute vec4 aGo,aTan;uniform float uMorph,uSway,uT,uDot;varying vec3 vP,vC;varying vec4 vL;varying float vW;
void main(){vec3 p=mix(position,aTo,uMorph);float s=aGo.y,hang=s*s;p.x+=uSway*hang*(1.1*sin(uT*.42+aGo.w*6.+s*1.4)+.5*sin(uT*.67+aTo.z*.2));p.z+=uSway*hang*.5*sin(uT*.35+aGo.w*9.);
 vec3 e=cameraPosition-p;float d=length(e),w=aTan.w*smoothstep(.03,.6,uMorph),W=max(w,uDot*d*1.3);vW=w/W;p+=normalize(cross(aTan.xyz,e)+vec3(1e-5))*W*aGo.x;
 vP=p;vC=color;vL=vec4(aGo.x,s,aGo.z,aGo.w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const LEAVES=HER+`uniform vec3 uMoon;uniform float uBloom,uFar,uMoonLit;varying vec3 vP,vC;varying vec4 vL;varying float vW;
void main(){float x=vL.x,y=abs(x),u=vL.y*vL.z,du=fwidth(u),dx=fwidth(x),v=u+step(0.,x)*.47+vL.w*7.,i=floor(v),f=v-i;
 float h=fract(sin(i*12.99+step(0.,x)*4.1+vL.w*78.2)*43758.5),g=abs(f-.10-.58*y*(.7+.5*h)),half_=.95*y*(1.-y)*(.75+.4*h)+.015;
 float leaf=1.-smoothstep(half_-du,half_+du,g),far=smoothstep(.22,.62,du);leaf=mix(leaf,half_*1.7,far);
 float stem=1.-smoothstep(.05,.07+dx,y),a=max(leaf,stem*.9)*vW*smoothstep(0.,.04,vL.y)*(1.-smoothstep(.88,1.,vL.y))*uFar;if(a<.004)discard;
 vec3 e=normalize(cameraPosition-vP),l=normalize(uMoon-vP);float before=max(0.,-dot(e,l)),b2=before*before;b2*=b2;b2*=b2;
 float turn=mix(h,.45,far),glint=turn*turn;glint*=glint;
 // moonlight on the leaves that lie right, moonlight through those before the moon
 vec3 c=vC*(vec3(.20,.27,.40)+vec3(.85,.88,.92)*(.10+1.25*glint)*uMoonLit)+vec3(.85,.72,.34)*vC*b2*b2*(.30+.9*turn)*uMoonLit*1.25+vC*her(vP,e);
 gl_FragColor=vec4(c*a,a);}`

// A solid bent wire; every section has a consistent frame. The two shapes share the same rings.
function* wires(THREE,list,steps=12,sides=7){
 const pos=[],nor=[],to=[],nn=[],colors=[],ix=[],V=(x,y,z)=>new THREE.Vector3(x,y,z),up=V(0,1,0),across=V(1,0,0);
 for(let i=0;i<list.length;i++){const [closed,opened,r,c,r2=r,thin=.5]=list[i],o=pos.length/3;
  for(let j=0;j<=steps;j++){const s=j/steps,p=closed(s),q=opened(s),tan=closed(Math.min(1,s+.001)).sub(closed(Math.max(0,s-.001))).normalize(),t2=opened(Math.min(1,s+.001)).sub(opened(Math.max(0,s-.001))).normalize();
   const x=V(0,0,0).crossVectors(Math.abs(tan.y)>.95?across:up,tan).normalize(),z=V(0,0,0).crossVectors(tan,x),x2=V(0,0,0).crossVectors(Math.abs(t2.y)>.95?across:up,t2).normalize(),z2=V(0,0,0).crossVectors(t2,x2);
   for(let k=0;k<sides;k++){const a=TAU*k/sides,cs=Math.cos(a),sn=Math.sin(a),nx=x.x*cs+z.x*sn,ny=x.y*cs+z.y*sn,nz=x.z*cs+z.z*sn,mx=x2.x*cs+z2.x*sn,my=x2.y*cs+z2.y*sn,mz=x2.z*cs+z2.z*sn,w=r2*(1-thin*s);pos.push(p.x+nx*r,p.y+ny*r,p.z+nz*r);nor.push(nx,ny,nz);to.push(q.x+mx*w,q.y+my*w,q.z+mz*w);nn.push(mx,my,mz);colors.push(c[0],c[1],c[2]);}
  }for(let j=0;j<steps;j++)for(let k=0;k<sides;k++){const a=o+j*sides+k,b=o+j*sides+(k+1)%sides;ix.push(a,b,a+sides,b,b+sides,a+sides);}
  // Flat caps, hidden at most junctions but essential for the ends of branches.
  for(let k=1;k<sides-1;k++){ix.push(o,o+k+1,o+k);const e=o+steps*sides;ix.push(e,e+k,e+k+1);}
  if(i%4===3)yield "willow wire";
 }
 const g=new THREE.BufferGeometry();for(const [n,a] of [["position",pos],["normal",nor],["aTo",to],["aNor",nn],["color",colors]]){g.setAttribute(n,new THREE.Float32BufferAttribute(a,3));yield "wire attribute";}g.setIndex(ix);yield "wire index";return g;
}
// Bands for the hanging branches. list: [folded, opened, half width, colour, leaves, own number, colour lower down]
function* threads(THREE,list,steps=16){
 const n=list.length*(steps+1)*2,at=new Float32Array(n*3),to=new Float32Array(n*3),tan=new Float32Array(n*4),go=new Float32Array(n*4),col=new Float32Array(n*3),ix=[];let o=0;
 for(let i=0;i<list.length;i++){const [folded,f,w,c,leaves,own,c2=c]=list[i],o0=o;
  for(let j=0;j<=steps;j++){const s=j/steps,a=folded(s),b=f(s),t=f(Math.min(1,s+.01)).sub(f(Math.max(0,s-.01))).normalize();
   for(const side of [-1,1]){at.set([a.x,a.y,a.z],o*3);to.set([b.x,b.y,b.z],o*3);tan.set([t.x,t.y,t.z,w],o*4);go.set([side,s,leaves,own],o*4);col.set([mix(c[0],c2[0],s),mix(c[1],c2[1],s),mix(c[2],c2[2],s)],o*3);o++;}
   if(j<steps){const q=o0+j*2;ix.push(q,q+1,q+2,q+1,q+3,q+2);}}
  if(i%10===9)yield "hanging branches";}
 const g=new THREE.BufferGeometry();for(const [k,a,m] of [["position",at,3],["aTo",to,3],["aTan",tan,4],["aGo",go,4],["color",col,3]])g.setAttribute(k,new THREE.BufferAttribute(a,m));g.setIndex(ix);yield "bands";return g;
}
// An old willow's trunk: ridges of bark that wander and meet, roots that grip, a slow bend. The bark is a real form with its own light and shade, not a pattern, so it stays calm far away.
// It has a second shape for the way out: thicker, and bent round the moon that has come home, so that from afar it is a tree in the cage and not a post.
const bend2=y=>{const t=sat((y+2.1)/36.1);return [-1.3-6.3*Math.pow(Math.sin(Math.PI*t),1.3)+.35*Math.sin(y*.5),-1+.5*Math.sin(y*.21)]};
function* bark(THREE,sides=60,rings=34){
 const n=sides*(rings+1),at=new Float32Array(n*3),to=new Float32Array(n*3),col=new Float32Array(n*3),ix=[];
 for(let j=0;j<=rings;j++){const s=j/rings,y=-2.1+36.1*Math.pow(s,1.35),root=Math.exp(-(y+2.1)*.85),r0=mix(.80,.36,ease(0,1,(y+2)/36))+1.0*root,bx=.55*Math.sin(y*.14+.3)-.16,bz=.3*Math.sin(y*.19),[hx,hz]=bend2(y),h0=mix(1.55,.75,ease(0,1,(y+2)/30))+2.1*Math.exp(-(y+2.1)*.5);
  for(let k=0;k<sides;k++){const a=TAU*k/sides,w=a+.20*Math.sin(y*.55+Math.sin(a)*2)+.10*Math.sin(y*1.3+2*a),r1=1-Math.abs(Math.sin(4.5*w)),r2=1-Math.abs(Math.sin(7.5*w+1.1*Math.sin(y*.4))),ridge=.62*r1*r1+.38*r2,toe=1+.55*root*Math.cos(5*a+.7),r=r0*toe*(.86+.24*ridge),i=(j*sides+k)*3;
   at[i]=bx+r*Math.sin(a);at[i+1]=y;at[i+2]=bz+r*Math.cos(a);const h=h0*toe*(.84+.26*ridge);to[i]=hx+h*Math.sin(a);to[i+1]=y;to[i+2]=hz+h*Math.cos(a);const b=.16+.84*ridge;col[i]=.50*b;col[i+1]=.42*b;col[i+2]=.34*b+.02;
   if(j<rings){const p=j*sides+k,q=j*sides+(k+1)%sides;ix.push(p,q,p+sides,q,q+sides,p+sides);}}
  if(j%8===7)yield "bark";}
 const shape=p=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g},g=shape(at);yield "trunk";
 g.setAttribute("aTo",new THREE.BufferAttribute(to,3));g.setAttribute("aNor",shape(to).attributes.normal);g.setAttribute("color",new THREE.BufferAttribute(col,3));yield "trunk";return g;
}
export function* create({THREE, random, seed=1, width, height}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(50,width/Math.max(1,height),.2,600),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),owned=[],v=value=>({value});
 const her=createHer(THREE,{tall:1.4,reach:7}),u={...her.u,uMoon:v(V(0,8,-2)),uMoonR:v(2.7),uMoonLit:v(1),uBark:v(V(0,0,0)),uDot:v(.001),uFar:v(1),uTrunk:v(new THREE.Vector4(-1.6,-.7,0,34)),uWho:v(new THREE.Vector4(0,0,0,1.9)),uT:v(0),uMorph:v(0),uSway:v(0),uBloom:v(0),uOpen:v(1),uDay:v(1),uPond:v(0),uMeadow:v(0)};
 const gold=[.78,.45,.12],pale=[.92,.68,.27],dark=[.25,.13,.052],coat=[.085,.11,.14],skin=[.53,.36,.25];
 const mat=(fragment=SOLID,uniforms=u,more={})=>{const m=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:fragment,uniforms,vertexColors:true,toneMapped:false,side:THREE.FrontSide,...more});owned.push(m);return m};
 const farLight=v(0),farMoonLight=v(0),solid=mat(),bend=mat(SOLID,u,{defines:{MORPH:1}}),home=v(0),barkLight=v(V(0,0,0)),barkMat=mat(SOLID,{...u,uMorph:home,uSway:v(0),uBark:barkLight},{defines:{MORPH:1}}),moonMat=mat(MOON),farMoonMat=mat(MOON,{...u,uMoonLit:farMoonLight}),over={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
 const thread=(uniforms)=>{const m=mat(LEAVES,uniforms,{...over,side:THREE.DoubleSide});m.vertexShader=THREAD;return m},hang=v(0),threadMat=thread({...u,uMorph:hang}),boughMat=thread(u),farThread=thread({...u,uMorph:v(1),uFar:farLight}),groundOver={...over,depthWrite:true},floorDay=v(1),groundMat=mat(GROUND,{...u,uDay:floorDay},groundOver),meadowMat=mat(GROUND,{...u,uMeadow:v(1)},groundOver),pondMat=mat(GROUND,{...u,uDay:floorDay,uPond:v(1)},groundOver),skyMat=mat(SKY,u,{...over,side:THREE.BackSide});
 const mesh=(g,c,m=solid,parent=scene)=>{if(!g.attributes.color){const a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i++)a[i]=c[i%3];g.setAttribute("color",new THREE.BufferAttribute(a,3));}const o=new THREE.Mesh(g,m);o.frustumCulled=false;parent.add(o);owned.push(g);return o};
 const lathe=(rows,c,parent=scene)=>mesh(new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),Math.max(...rows.map(a=>a[0]))>=3?96:32),c,solid,parent);
 const torus=(r,t,y,c,parent=scene)=>{const a=mesh(new THREE.TorusGeometry(r,t,8,96),c,solid,parent);a.rotation.x=Math.PI/2;a.position.y=y;return a};
 const sphere=(r,x,y,z,c,m=solid,parent=scene)=>{const a=mesh(new THREE.SphereGeometry(r,m===moonMat?72:10,m===moonMat?40:7),c,m,parent);a.position.set(x,y,z);return a};
 const polar=(r,y,a)=>V(r*Math.sin(a),y,r*Math.cos(a)),cleft=a=>{const k=Math.round(a/Math.PI)*Math.PI,d=a-k;return k+Math.sign(d||1)*mix(.33,Math.PI*.5,Math.abs(d)/(Math.PI*.5));};
 yield "materials";const plinth=lathe([[.01,-3.8],[9,-3.8],[13.4,-3.3],[14,-2.65],[13.7,-2.15],[13,-1.9],[.01,-1.9]],dark);
 yield "plinth";const hoops=[];for(const [r,t,y,c] of [[13.2,.38,-1.8,gold],[13.15,.24,9.1,gold],[13.1,.22,20,pale]]){hoops.push(torus(r,t,y,c));yield "hoop";}
 const top=torus(2.15,.34,37.6,pale);top.rotation.x=0; const cap=lathe([[.04,33],[2.1,33],[2.7,34],[1.2,35.8],[.1,36.1]],pale);
 const bars=[];for(let i=0;i<38;i++){const a=i*TAU/38;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.29)continue;
  const closed=s=>{const y=34-35.9*s,r=s<.40?13.1*Math.sin(Math.PI*.5*s/.40):13.1;return polar(r,y,a)};
  const open=s=>polar(2+15.1*Math.sin(s*1.60),34-34.5*s+4*Math.sin(s*Math.PI),cleft(a)+.10*Math.sin(s*Math.PI));
  bars.push([closed,open,.18,i%3?pale:gold,.25]);}
 const barMesh=mesh(yield* wires(THREE,bars),gold,bend);barMesh.name="bars";yield "bars";
 // Real hinged door: frame and bars go sideways; its opening is part of the cage, not an arch.
 const door=new THREE.Group();door.position.set(3.55,-1.8,12.8);door.rotation.y=1.85;scene.add(door);
 const doorPieces=[],dv=(x,y,z=0)=>V(x,y,z);
 for(const [a,b] of [[[0,0],[-7.1,0]],[[-7.1,0],[-7.1,10]],[[-7.1,10],[0,10]],[[0,10],[0,0]]]){const f=s=>dv(mix(a[0],b[0],s),mix(a[1],b[1],s));doorPieces.push([f,f,.20,pale,.28]);}
 for(let i=1;i<6;i++){const f=s=>dv(-7.1*i/6,s*10);doorPieces.push([f,f,.17,gold,.2]);}
 mesh(yield* wires(THREE,doorPieces,4,7),gold,solid,door);
 // The cross rail at the door is divided: its front arc above the gate remains the lintel.
 const lint=[];for(let i=0;i<2;i++){const f=s=>polar(13.14,10.7, mix(i? .29:-.29,i?Math.PI:-Math.PI,s));lint.push([f,f,.23,pale,.23]);}
 const lintel=mesh(yield* wires(THREE,lint,32,7),pale,solid);yield "door";
 const perch=lathe([[.02,-1.8],[1.5,-1.8],[1.1,-1.45],[.33,-.8],[.29,5],[.9,5.5],[.01,5.7]],gold);perch.position.z=-2;
 const trunk=mesh(yield* bark(THREE),gold,barkMat);trunk.name="trunk";trunk.position.set(-1.6,0,-.7);trunk.scale.setScalar(.001);trunk.visible=false;yield "perch";
 // Its boughs, for the way out only: one over the moon, one under it, the others out to the bars. They grow out of the trunk while it bends.
 const limbs=[];for(const [y,x1,y1,z1,x2,y2,z2,r] of [[24,1,33,1,10,21,2,.62],[3.5,6,1.5,-1,10.5,12.5,1,.6],[11,-9,15,2,-13,14,3,.52],[18,-10,25,0,-12,19,-2,.5],[21,-5,29,5,-2.5,22,10,.45],[22,-2,31,-6,3,23,-10,.45],[27,-3,32,0,-9,25.5,2,.4]]){
  const [x,z]=bend2(y),f=s=>{const a=(1-s)*(1-s),b=2*s*(1-s),c=s*s;return V(a*x+b*x1+c*x2,a*y+b*y1+c*y2,a*z+b*z1+c*z2)};limbs.push([s=>V(.55*Math.sin(y*.14+.3)-.16,y+.5*s,.3*Math.sin(y*.19)),f,.05,[.25,.21,.18],r,.86]);}
 const boughs=mesh(yield* wires(THREE,limbs,12,7),gold,barkMat,trunk);boughs.name="boughs";boughs.visible=false;
 const moon=sphere(2.7,0,8,-2,[1,1,1],moonMat);moon.name="moon";yield "moon";
 const bowl=lathe([[.01,-1.8],[4.8,-1.8],[5,-1.6],[4.7,-1.25],[4.3,-1.2],[4.3,-1.55],[.01,-1.55]],gold);bowl.name="bowl";bowl.position.z=-4.6;
 const pond=mesh(new THREE.CircleGeometry(4.35,96),gold,pondMat);pond.name="pond";pond.rotation.x=-Math.PI/2;pond.position.set(0,-1.42,-4.6);pond.renderOrder=4;
 const tiles=mesh(new THREE.CircleGeometry(13,96),dark,groundMat);tiles.name="tiles";tiles.rotation.x=-Math.PI/2;tiles.position.y=-1.86;tiles.renderOrder=3;
 const meadow=mesh(new THREE.CircleGeometry(110,96),dark,meadowMat);meadow.name="meadow";meadow.rotation.x=-Math.PI/2;meadow.position.y=-1.95;meadow.renderOrder=2;
 const sky=mesh(new THREE.SphereGeometry(220,24,12),[1,1,1],skyMat);sky.name="sky";sky.renderOrder=9;yield "bowl and meadow";
 // The common folk, standing on the actual floor. Its own light uniforms share the sea companion.
 const folk=yield* createFolk(THREE,{count:1,seed,kinds:[0],glow:false,order:5});scene.add(folk.group);folk.group.name="person";folk.uniforms.uHerAt.value=her.u.uHerAt.value;folk.uniforms.uHerLight.value=her.u.uHerLight.value;folk.uniforms.uSide.value.set(.15,.8,-.6);folk.uniforms.uColour.value.set(.75,.68,.49);folk.uniforms.uSky.value.set(.13,.20,.27);folk.uniforms.uRim.value.set(.40,.49,.64);folk.high.value=height*.5;
 const gesture=new Float32Array(folk.people[0].pose.length),bones={bones:new Float32Array(BONES*12),lamp:new Float32Array(3)},bodyRoot={x:0,y:0,z:0,turn:0,tall:1.94,lamp:0,props:null,away:null,whirl:0,time:0};const where=V(-2.7,-1.85,2.5),stool=lathe([[.02,-1.86],[.48,-1.86],[.37,-1.76],[.25,-1.47],[.48,-1.39],[.5,-1.30],[.01,-1.30]],dark);stool.position.set(-2.7,0,2.5);yield "person";
 // Join rigid metal pieces for a single instanced bird.
 const join=parent=>{const pos=[],nor=[],col=[],idx=[],p=V(),n=V(),nm=new THREE.Matrix3();for(const o of [...parent.children]){if(!o.isMesh)continue;o.updateMatrix();nm.getNormalMatrix(o.matrix);const g=o.geometry,o1=pos.length/3,a=g.attributes.position,b=g.attributes.normal,c=g.attributes.color;for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(o.matrix);n.fromBufferAttribute(b,i).applyMatrix3(nm).normalize();pos.push(...p.toArray());nor.push(...n.toArray());col.push(c.getX(i),c.getY(i),c.getZ(i));}for(let i=0;i<g.index.count;i++)idx.push(o1+g.index.getX(i));parent.remove(o);}if(!idx.length)return;const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);mesh(g,coat,solid,parent);};
 // Leaves and birds, little pieces of metal at the crossing points; one batch per kind.
 const icon=new THREE.SphereGeometry(1,8,5),icons=[],birds=[];for(let i=0;i<130;i++){const a=TAU*i/130,y=i%2?9.65:20.1;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.34&&y<11)continue;(i%11===0?birds:icons).push([13.1*Math.sin(a),y,13.1*Math.cos(a),a]);}
 const leaf=mesh(icon,pale);scene.remove(leaf);const foliage=new THREE.InstancedMesh(icon,solid,icons.length);scene.add(foliage);foliage.frustumCulled=false;const dummy=new THREE.Object3D();
 for(let i=0;i<icons.length;i++){const [x,y,z,a]=icons[i];dummy.position.set(x,y,z);dummy.rotation.set(.5*Math.sin(a*9),a,.62);dummy.scale.set(.3,.73,.1);dummy.updateMatrix();foliage.setMatrixAt(i,dummy.matrix);}yield "metal leaves";
 const bird=new THREE.Group();const bb=sphere(.36,0,0,0,pale,solid,bird);bb.scale.set(.62,.8,1.35);sphere(.19,0,.22,.34,pale,solid,bird);const beak=mesh(new THREE.ConeGeometry(.09,.23,5),gold,solid,bird);beak.rotation.x=Math.PI/2;beak.position.set(0,.19,.56);for(const sign of [-1,1]){const wing=sphere(.44,sign*.32,.08,-.07,gold,solid,bird);wing.scale.set(1.6,.11,.55);wing.rotation.z=sign*.42;}
 const tail=sphere(.39,0,.03,-.43,gold,solid,bird);tail.scale.set(.42,.14,1.25);join(bird);const littleBirds=new THREE.InstancedMesh(bird.children[0].geometry,solid,birds.length);scene.add(littleBirds);littleBirds.frustumCulled=false;for(let i=0;i<birds.length;i++){const [x,y,z,a]=birds[i];dummy.position.set(x,y,z);dummy.rotation.set(0,a+.7,0);dummy.scale.setScalar(1);dummy.updateMatrix();littleBirds.setMatrixAt(i,dummy.matrix);}yield "metal birds";
 // The willow: three curtains, one behind the other, that hang in an arch round the moon. In the folded cage they lie in its crown.
 const canopy=[],LEAF=[[[.17,.18,.11],[.30,.31,.20]],[[.19,.24,.17],[.33,.39,.27]],[[.20,.29,.36],[.34,.46,.54]]];
 for(let layer=0;layer<3;layer++){const list=[],count=[30,40,46][layer];for(let i=0;i<count;i++){
  const own=random(),X=(i+.2+.6*random())/count,off=Math.abs(2*X-1.08),z=[-7,-19,-36][layer]-[6,9,12][layer]*random(),dist=18.3-z;
  const Y=sat(.05+.60*Math.pow(off,1.5)+(random()<.2?.20:.11)*random()+[.02,0,-.02][layer]),sx=(X*2-1)*1.12,tan=Math.tan(25*Math.PI/180),tipX=sx*dist*tan*(412/892),tipY=Math.max(-.9,.5+dist*(.062+(1-Y*2)*tan));
  const f=s=>{const out=1-Math.pow(1-sat(s/.62),2.2),fall=ease(.10,1,s);return V(mix(-2.9,tipX,out)+.35*Math.sin(s*5+own*6)*s,mix(33,tipY,fall)+4.5*Math.sin(Math.PI*sat(s*1.5))*(1-s),mix(-.7,z,out))};
  const folded=s=>V(-1.6*.2+.18*Math.sin(i),33-.7*s,-.7+.2*Math.cos(i)),[c,c2]=LEAF[layer];list.push([folded,f,[.20,.22,.26][layer]*(.85+.3*own),c,Math.round([62,58,50][layer]*(1.1-.35*Y)),own,c2]);}
  const m=mesh(yield* threads(THREE,list,16),gold,threadMat);m.name="canopy";m.visible=false;m.renderOrder=13-layer;canopy.push(m);yield "curtain";}
 // And some from the boughs themselves: with them the cage is a tree from outside, too.
 {const list=[];for(let i=0;i<40;i++){const a=TAU*(i+.5*random())/40;if(Math.cos(a)>.30)continue;const own=random(),s0=.42+.30*random(),b=cleft(a)+.10*Math.sin(s0*Math.PI),r=2+15.1*Math.sin(s0*1.6),y=34-34.5*s0+4*Math.sin(s0*Math.PI),low=y-5-9*random(),f=s=>polar(r+.6*Math.sin(s*1.5),mix(y,Math.max(0,low),s),b+.02*Math.sin(s*3)),folded=s=>polar(13.1*Math.sin(s0*1.2),mix(y,y-.5,s),a);list.push([folded,f,.34,LEAF[0][0],15,own,LEAF[0][1]]);}
  const m=mesh(yield* threads(THREE,list,8),gold,boughMat);m.name="bough leaves";m.visible=false;m.renderOrder=14;canopy.push(m);yield "bough leaves";}
 // Far willows, each with a moon of its own: the nearer large and clear, the further small and pale in the haze.
 const distant=new THREE.Group();scene.add(distant);distant.name="far trees";const farWires=[],farMoons=[];for(const [X,dist,size] of [[-.66,64,.92],[.93,74,.95],[-.24,112,.86],[.52,128,.9],[-.98,104,1],[.20,150,.85]]){
  const x=X*dist*.466*.462*1.02,z=18.3-dist,haze=sat((dist-45)/110),hue=(c,k)=>c.map((b,i)=>mix(b,[.10,.15,.22][i]*1.5,k)),top=15.5*size,my=top*.62-1.9;farMoons.push([x,my,z,size*.8]);
  for(let j=0;j<30;j++){const th=TAU*(j+.5*random())/30,spread=(4.4+2.6*random())*size,tip=(.2+4.5*random())*size-1.6,own=random(),f=s=>polar(.1+spread*(1-Math.pow(1-sat(s/.6),2)),mix(top,tip,ease(.12,1,s))+2.6*size*Math.sin(Math.PI*sat(s*1.5))*(1-s),th).add(V(x,0,z));farWires.push([f,f,.30*size,hue([.11,.17,.19],haze),34,own,hue([.22,.30,.31],haze)]);}
  const t=s=>V(x+.5*Math.sin(s*3),-1.95+(top+2)*s,z);farWires.push([t,t,.30*size,hue([.10,.12,.14],haze),.001,.5]);}
 {const m=mesh(yield* threads(THREE,farWires,9),gold,farThread,distant);m.renderOrder=10;}
 const fmGeo=new THREE.SphereGeometry(1.9,20,12),fm0=mesh(fmGeo,[1,1,1],farMoonMat);scene.remove(fm0);const fm=new THREE.InstancedMesh(fmGeo,farMoonMat,farMoons.length);distant.add(fm);for(let i=0;i<farMoons.length;i++){const [x,y,z,k]=farMoons[i];dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(k);dummy.updateMatrix();fm.setMatrixAt(i,dummy.matrix);}distant.visible=false;yield "distant willows";
 // Fallen leaves round the basin; they float when the water has risen.
 const featherGeo=new THREE.SphereGeometry(1,10,6);const f0=mesh(featherGeo,[.62,.50,.20]);scene.remove(f0);const feathers=new THREE.InstancedMesh(featherGeo,solid,36);scene.add(feathers);
 for(let i=0;i<36;i++){const a=TAU*random(),r=5.4+4*random();dummy.position.set(Math.sin(a)*r,-1.72,-2+Math.cos(a)*r);dummy.rotation.set(0,a,0);dummy.scale.set(.075,.02,.34);dummy.updateMatrix();feathers.setMatrixAt(i,dummy.matrix);}yield "feathers";
 let T=0,release=-1,gone=-1,seenOwn=0,bloom=0,pulse=0,close=0,frameHer=ALONE,interior=1;const target=V(0,18,0),before=V(),originalQ=new THREE.Quaternion(),delta=V(),corner=V(),inv=new THREE.Quaternion();
 const lookBack=createLookBack(THREE);
 const site={gate:[0,3.2,13.15],box:SHUT.slice(),stay:false,glow:.2,see(e,own,open,she){
  if(release>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own;
  // In: first an even dark closes before the sea, then the light rises in it. Out: the willow goes home while the night still stands whole behind it, then the night grows dark, and only then it goes.
  const out=gone>=0,inside=out?ease(0,.30,open)*(1-ease(2.3,4.4,gone)):ease(0,.36,open);u.uOpen.value=inside;u.uDay.value=out?1:ease(.34,1,open);/* out: the night thins into the water as it is */floorDay.value=out?u.uDay.value:1;hang.value=bloom*(1-ease(.1,1.5,gone));tiles.visible=pond.visible=inside>.002;sky.visible=inside>.002;meadow.visible=inside>.002;canopy.forEach((m,i)=>m.visible=bloom>.03&&(i===3||inside>.01&&hang.value>.02));farLight.value=ease(.6,3.7,release)*(1-ease(.15,1.1,gone));farMoonLight.value=.85;{const k=Math.max(.001,farLight.value);for(let i=0;i<farMoons.length;i++){const [x,y,z,r]=farMoons[i];dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(r*k);dummy.updateMatrix();fm.setMatrixAt(i,dummy.matrix);}fm.instanceMatrix.needsUpdate=true;};distant.visible=inside>.01&&farLight.value>.002;
  if(own<1&&gone>=0){lookBack.from(e,gone);before.copy(e.position);originalQ.copy(e.quaternion);const fly=.75*soft(0,3.6,gone)+.25*soft(0,5.6,gone),hold=ease(0,3,gone);e.position.z+=98*fly;e.position.y+=7*fly;e.position.x*=1-hold;const saved=e.quaternion.clone();e.lookAt(target);e.quaternion.slerp(saved,1-hold);lookBack.to(e,before,originalQ);
   // Compensate the sea's pre-draw crop in its unmodified reference frame, including the re-aim.
   inv.copy(e.quaternion).invert();const box=site.box;for(let i=0;i<3;i++){box[i]=Infinity;box[i+3]=-Infinity;}
   for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(inv).applyQuaternion(originalQ).add(before);for(let j=0;j<3;j++){const x=corner.getComponent(j);box[j]=Math.min(box[j],x);box[j+3]=Math.max(box[j+3],x);}}
  }else if(gone<0){for(let i=0;i<6;i++)site.box[i]=mix(SHUT[i],WIDE[i],bloom);}
  interior=own;composition(own);her.step(frameHer,e,0);
 }};
 function pose(){bloom=ease(.15,5.3,release);close=ease(.3,3.8,gone);u.uBloom.value=bloom;u.uMorph.value=bloom;u.uSway.value=(.34+.04*pulse)*bloom;u.uT.value=T;
  u.uMoonLit.value=1;
  cap.position.y=-1.2*bloom;
  top.position.y=37.6-2*bloom;
  for(let i=0;i<hoops.length;i++){const o=hoops[i];if(i){const k=ease(0,.72,bloom);o.visible=k<.995;o.scale.setScalar(mix(1,.14,k));o.position.y=mix([0,9.1,20][i],33.3,k);}else o.position.y=-1.8-.75*bloom*(1-close);}
  {const k=ease(0,.72,bloom);lintel.visible=foliage.visible=littleBirds.visible=k<.995;lintel.scale.setScalar(mix(1,.14,k));foliage.scale.setScalar(mix(1,.14,k));littleBirds.scale.copy(foliage.scale);lintel.position.y=foliage.position.y=littleBirds.position.y=33.3*k*.86;}door.scale.setScalar(Math.max(.001,1-bloom));door.visible=bloom<.995;
  trunk.scale.setScalar(Math.max(.001,bloom));trunk.position.x=-2.95*bloom*(1-close);trunk.visible=bloom>.002;home.value=ease(.1,2.4,gone);boughs.visible=home.value>.002;barkLight.value.set(.50,.36,.62).multiplyScalar(home.value);perch.visible=bloom<.995;perch.scale.setScalar(Math.max(.001,1-bloom));
  const wide=bloom*(1-close),drift=wide*.22*Math.sin(T*.20);eye.position.set(drift,mix(-.15,.5,bloom),mix(11.85,18.3,bloom));const my=mix(4.55,28,bloom)-wide*6,mz=mix(-10.5,-2,bloom)-bloom*wide*55;const pitch=Math.atan2(my-eye.position.y,eye.position.z-mz)-Math.atan(.48*Math.tan(25*Math.PI/180));eye.lookAt(0,eye.position.y+Math.tan(pitch)*50,eye.position.z-50);eye.updateMatrixWorld();
 }
 function composition(own){
  const inside=ease(0,.98,own),wide=bloom*(1-close),leaving=gone>=0;
  const home=ease(.15,2.7,gone),down=ease(.15,1.15,gone); // the moon itself flies home into the cage, lit all the way
  const q=bloom*(1-home),scale=leaving?mix(3.25,2.1,home):mix(1,.74,inside)*(1-bloom)+bloom*3.25;
  moon.position.set(q*3.4,mix(mix(8,4.55,inside),leaving?mix(28,16,home):28,bloom)-q*6,mix(-2,-10.5,inside)*(1-bloom)-bloom*(2+q*55));moon.scale.setScalar(Math.max(.001,scale));moon.visible=scale>.004;u.uMoonLit.value=1;u.uMoonR.value=2.7*scale;u.uMoon.value.copy(moon.position);u.uTrunk.value.set(trunk.position.x,-.7,.72*bloom*(1-down),34);u.uWho.value.set(where.x,where.z,.34*(1-down),1.9);
  const pondZ=mix(-4.6,6.9,inside*(1-bloom));bowl.position.z=pond.position.z=pondZ;bowl.position.y=-1.25*bloom;pond.position.y=-1.42-.46*bloom;pond.scale.setScalar(1+.25*bloom);bowl.visible=bloom<.78&&(!leaving||gone<2.8);perch.position.z=mix(-2,-10.5,inside*(1-bloom));
  // The quiet perch is shorter with the lowered moon; the outer model retains its photographed height.
  perch.scale.y=Math.max(.001,(1-bloom)*mix(1,.61,inside));perch.position.y=-1.8*(1-perch.scale.y);where.set(mix(-2.7,-1.52,inside),-1.85,mix(2.5,1.30,inside));stool.position.set(where.x,0,where.z);
  folk.group.visible=!(leaving&&gone>3.8);{const a=folk.people[0].now;folk.group.position.set(where.x-a.x,0,where.z-a.z);}stool.visible=bloom<.995;
 }

 // Compose the folk engine’s sit and wave poses, using its analytic bone solver; only the head pitch and the second hand/elbow targets change.
 function gestureOf(){const f=folk.people[0],a=f.now,p=gesture;p.set(f.pose);const k=ease(.5,2.8,release);p[9]=mix(-.34,-.19,k);p[15]=mix(p[15],-p[12],k);p[16]=mix(p[16],p[13],k);p[17]=mix(p[17],p[14],k);p[21]=mix(p[21],-p[18],k);p[22]=mix(p[22],p[19],k);p[23]=mix(p[23],p[20],k);Object.assign(bodyRoot,{x:a.x,y:a.y,z:a.z,turn:f.turn,tall:a.tall,lamp:0,props:f.props,away:f.away,whirl:f.whirl,time:T});folkBones(p,f.kind,bodyRoot,bones);folk.data.set(bones.bones,0);}
 u.uDot.value=2*Math.tan(25*Math.PI/180)/Math.max(1,height);pose();site.see(eye,1,1);folk.set(0,{at:where.toArray(),turn:Math.PI+.35,tall:1.94,act:"sit",coat:[.13,.16,.23],pixels:100,lamp:0,show:1});folk.step(0);gestureOf();yield "ready";
 return {scene,eye,place:site,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;pulse+=(sat(m.hitKick)-pulse)*Math.min(1,dt*3);if(release<0&&(m.release>.15||m.after>.5))release=0;if(release>=0)release+=dt;if(gone>=0)gone+=dt;frameHer=h??ALONE;pose();site.see(eye,1,1);her.step(h,eye,dt);folk.set(0,{at:where.toArray(),turn:Math.PI+.35,tall:1.94,act:release>.22?"wave":"sit",pixels:100,show:1});folk.step(T);gestureOf();},resize(w,h){u.uDot.value=2*Math.tan(25*Math.PI/180)/h;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();folk.high.value=h*.5;},dispose(){folk.dispose();for(const x of owned)x.dispose();}};
}
