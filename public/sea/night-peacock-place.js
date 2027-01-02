// The bird perches across a bent branch. Its mantle falls toward us and hangs open like a curtain; its train flows out of the gate, laid eye over eye, and falls into the deep.
import {HER} from "./night-her.js"
import {normals} from "./night-pieces.js"
const mix=(a,b,k)=>a+(b-a)*k, sat=x=>Math.max(0,Math.min(1,x))
export const SHUT=[-22,-15,-17,22,47,20], WIDE=[-17,-3,-16,17,46,12], GATE=[0,4.5,9.5]
const BODY_V=`attribute vec3 aAwake,aTint;attribute vec2 aKind;uniform float uWake;attribute vec3 aSmooth;varying vec3 vW,vP,vCol,vN;varying vec2 vQ,vK;
void main(){vN=mat3(modelMatrix)*mix(normal,aSmooth,uWake);vec3 p=mix(position,aAwake,uWake);vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vP=position;vCol=aTint;vQ=uv;vK=aKind;gl_Position=projectionMatrix*viewMatrix*w;}`
const BODY_F=HER+`uniform float uBodyMix,uWake,uT;varying vec3 vW,vP,vCol,vN;varying vec2 vQ,vK;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;
float l=max(0.,dot(n,normalize(vec3(-.63,.44,.63)))),rim=pow(max(1.-abs(dot(n,v)),0.),3.8),glint=pow(max(0.,dot(n,normalize(v+vec3(-.45,.36,.12)))),4.);
float sweep=.5+.5*sin(vQ.x*10.+vQ.y*4.7+2.4*sin(vQ.y*9.+vK.y*7.)),stroke=smoothstep(.22,.8,sweep);
float q=vQ.x*92.+vQ.y*17.+7.*sin(vQ.y*11.+vK.y*16.);float grain=mix(.5+.5*cos(q),.5,smoothstep(.85,2.1,fwidth(q)));
// Breast and neck are laid with small round feathers, row over row
vec2 cell=vec2(vP.x*1.5,vP.y*2.1-.05*vP.z),in_=vec2(fract(cell.x+.5*mod(floor(cell.y),2.))-.5,fract(cell.y));float scale=vK.x<.5?mix(smoothstep(.0,.55,length(in_*vec2(1.,.8))),.6,smoothstep(.25,.7,fwidth(cell.y)+fwidth(cell.x))):.6;
vec3 c=vCol*(.55+.75*scale)*(.09+.67*l+.20*glint)*(.63+.37*stroke)*(.82+.18*grain);
if(vK.x<.5)c+=mix(vec3(.004,.052,.12),vec3(.019,.25,.155),glint)*rim*(.68+.32*stroke)+vec3(.003,.028,.083)*l*l;
else if(vK.x<1.5)c+=vec3(.09,.062,.028)*rim*stroke;
else if(vK.x>2.5)c+=vCol*1.15;
c+=her(vW,n)*(vCol*.7+vec3(.015,.020,.014));if(vK.y>.515&&vK.y<.525){vec3 far=(vW-vec3(0.,0.,-17.))*vec3(.25,0.,.085);c+=vec3(.62,.27,.060)*exp(-dot(far,far))*(.7+.3*stroke);} // the ground takes the golden light from the end of the way
if(uBodyMix<.002)discard;gl_FragColor=vec4(c*uBodyMix,uBodyMix);}`
const FEATHER_V=`attribute vec4 aFold,aFan,aMore,aDrape,aRoot,aTip,aCurve;uniform float uT,uWake,uOuter,uCorridor;varying vec3 vW,vAcross,vAxis;varying vec2 vForm;varying vec2 vUv;varying vec4 vMore,vDrape;
void main(){float s=position.y,side=sign(aFold.x),k=uCorridor>.5?0.:uWake,wiggle=.12*sin(uT*.49+aMore.x*17.+s*4.);
vec3 root=aRoot.xyz,tip0=aTip.xyz;vec3 b=aCurve.xyz,c=vec3(mix(root.x,tip0.x,.84)+aCurve.w,tip0.y+mix(.42,7.4,smoothstep(1.,13.,tip0.y)),tip0.z-mix(1.1,4.5,smoothstep(1.,13.,tip0.y)));
if(uCorridor>1.5)c=vec3(mix(root.x,tip0.x,.72),tip0.y+aCurve.w,mix(root.z,tip0.z,.68));
float h=1.-s,phase=uT*(.22+.15*aMore.x)+aDrape.w*8.0+s*2.3;tip0.x+=.19*sin(phase);tip0.z+=.12*cos(phase+.8);
vec3 closed=h*h*h*root+3.*h*h*s*b+3.*h*s*s*c+s*s*s*tip0,d0=3.*h*h*(b-root)+6.*h*s*(c-b)+3.*s*s*(tip0-c);
vec3 dAxis=normalize(d0+vec3(0.,0.,1e-5)),ac0=normalize(vec3(1.,0.,0.)-dAxis*dAxis.x+vec3(0.,.00001,0.));
vec3 from=vec3(0.,10.8,-4.2+aMore.y*1.1),tip=vec3(sin(aFan.x)*aFan.y,10.8+cos(aFan.x)*aFan.z,aFan.w),mid=mix(from,tip,.5)+vec3(side*.65,1.,-2.4);
vec3 opened=mix(mix(from,mid,s),mix(mid,tip,s),s),d1=mix(mid-from,tip-mid,s),ac1=normalize(vec3(d1.y,-d1.x,.18));
float Yv=1.70-length(closed-tip0)/aRoot.w,grow=mix(.45,1.27,smoothstep(0.,.22,s))*mix(.84,1.,smoothstep(-6.,-3.5,Yv)),wc=aRoot.w*grow,wo=aMore.w*(.28+.72*sin(3.14159*min(.99,s)*.94));
if(uCorridor<.5&&closed.y<11.)closed.x=side*max(abs(closed.x),3.6*(1.-smoothstep(5.,11.,closed.y))+wc+.10);vec3 p=mix(closed+ac0*position.x*wc,opened+ac1*position.x*wo,k);p.z+=.45*(1.-position.x*position.x)+wiggle*s;
vAcross=mix(ac0,ac1,k);vAxis=mix(dAxis,normalize(d1),k);vW=p;vUv=vec2(position.x,s);vMore=aMore;vDrape=aDrape;vForm=vec2(Yv,grow);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const FEATHER_F=HER+`uniform float uOuter,uWake,uT,uCorridor,uCorridorMix,uPathMix;varying vec3 vW,vAcross,vAxis;varying vec2 vForm;varying vec2 vUv;varying vec4 vMore,vDrape;
float hash(float n){return fract(sin(n*12.9898+vMore.x*78.233)*43758.5453);}
float band(float a,float b,float x){return smoothstep(a-.035,a+.035,x)*(1.-smoothstep(b-.035,b+.035,x));}
// The folded feather is grown like those of the wheel inside: X and Y from the middle of its eye, in half widths; barbs leave the shaft obliquely, and each has its own length.
// Each half of the vane is bowed, light runs over the barbs as over hair, and the colour turns with the angle.
vec4 foldedLook(float x,float s,vec3 n,vec3 v,float least){
float sd=x<0.?-1.:1.,X=x*vForm.y,aX=abs(X),Y=vForm.x,below=.02-Y,lean=below+.75*aX*smoothstep(.2,2.5,below),rt=sqrt(lean*lean+2.2*aX),d0=lean>0.?.5*(lean+rt):1.1*aX/max(rt-lean,1e-4);
float count=d0*23.+sd*3.7,aa=fwidth(d0)*23.,own=hash(floor(count)+sd*91.),tuft=hash(floor(count/6.)+sd*17.),strand=mix(1.-abs(fract(count)*2.-1.),.55,smoothstep(.35,.95,aa));
float reach=min(length(vec2(X*1.02,Y*.76))-1.24,max(aX-mix(1.02,.74,smoothstep(2.,13.,below)),Y))+.26*own*own+.20*tuft;
float cover=max(1.-smoothstep(-.26,-.12,reach),(1.-smoothstep(-.03,.03,reach))*smoothstep(.30,.62,strand+.25*(1.-smoothstep(-.3,0.,reach))))*smoothstep(0.,.035,s);
if(cover<least)return vec4(0.);
vec3 nf=normalize(n+vAcross*sd*(aX-.38)*.85),L=normalize(vec3(-.50,.62,.60)),t=normalize(vAcross*sd*mix(1.,.5,smoothstep(0.,2.5,below))+vAxis*.75);float th=dot(t,normalize(L+v)),sheen=pow(max(1.-th*th,0.),5.),lam=max(dot(nf,L),0.),ir=.5+.5*sin(4.2*dot(nf,v)+2.4*th+s*5.+vDrape.w*6.);
float shade=.24+.85*lam;vec3 folded=mix(vec3(.006,.040,.115),vec3(.010,.185,.135),ir)*shade*(.42+.58*strand)+mix(vec3(.030,.25,.30),vec3(.30,.19,.045),ir)*sheen*strand*.42;
float rag=(own-.5)*.085,eR=length(vec2(X*1.10,Y*.80))+rag,heart=length(vec2(X*1.10,(Y-.05)*.90))+.13*exp(-aX*aX*40.)*(1.-smoothstep(-.3,.1,Y))+rag*.5,soft=.038+fwidth(eR),glow=(.26+.42*lam+.62*sheen)*(.55+.6*strand);
vec3 eC=(vec3(.36,.21,.045)*band(.92,.99,eR)+vec3(.022,.20,.110)*band(.80,.92,eR)+mix(vec3(.34,.10,.025),vec3(.62,.30,.065),smoothstep(.62,.80,eR))*band(.62,.80,eR))*glow
 +mix(mix(vec3(.030,.07,.50),vec3(.008,.13,.46),ir),mix(vec3(.02,.50,.50),vec3(.05,.58,.30),ir),smoothstep(.36,.60,eR))*(.25+.95*glow)*(1.-smoothstep(.62-soft,.62+soft,eR))*smoothstep(.32-soft,.32+soft*2.,heart)+mix(vec3(.004,.005,.04),vec3(.012,.018,.17),smoothstep(.05,.32,heart))*(1.-smoothstep(.32-soft,.32+soft,heart));
folded=mix(folded,eC,1.-smoothstep(.99-soft,.99+soft,eR));
float shaft2=(1.-smoothstep(.012,.035+fwidth(X),aX))*(1.-smoothstep(-1.1,-.45,Y));folded=mix(folded,vec3(.40,.24,.085)*(.18+.62*shade+.5*sheen),shaft2*.62);vec3 to=(vW-vec3(0.,5.6,-11.8))*vec3(.105,.10,.105);float amber=exp(-dot(to,to));folded+=vec3(.48,.23,.052)*amber*(.18+.82*shade)*(.55+.45*strand)*(uCorridor>.5?.55:.32);vec3 hers=her(vW,uCorridor>1.5?vec3(0.,1.,0.):n);folded+=hers*(uCorridor>1.5?vec3(.03,.05,.06):vec3(.20,.30,.26));
if(uCorridor>1.5){cover*=smoothstep(3.,8.,length(cameraPosition-vW))*smoothstep(-14.,-5.,vW.y);folded*=(.50+1.1*amber)*(1.+.55*smoothstep(18.,45.,length(cameraPosition-vW)))+min(dot(hers,vec3(.7)),.95);}
else if(uCorridor>.5){float w=vMore.y;folded=mix(folded,folded*vec3(1.9,1.25,.75),w)+vec3(.50,.215,.045)*w*w*w*(.10+.90*strand)*(.30+.70*lam);}
else folded*=1.+.55*smoothstep(18.,45.,length(cameraPosition-vW)); // the water takes of its light on the way to us
return vec4(folded,cover);}
// The feather of the wheel that stands open when she leaves
vec4 openLook(float x,float s,float ax,vec3 n,vec3 v){
float end=1.-smoothstep(.86,1.,s),tip=1.-smoothstep(.77+.17*end,1.,ax),fine=.5+.5*cos(310.*(s-.064*ax)+vMore.x*80.),cover=tip*smoothstep(0.,.04,s)*(1.-smoothstep(.985,1.,s));if(cover<.04)return vec4(0.);
float shine=.14+.9*pow(max(0.,dot(n,normalize(vec3(-.46,.64,.69)))),2.)+.35*pow(max(1.-abs(dot(n,v)),0.),2.);
vec3 c=mix(vec3(.006,.045,.075),vec3(.013,.24,.17),.45+.45*cos(vMore.x*20.+ax*3.))*shine*(.55+.45*fine);
float r=length(vec2(x*1.16,(s-.81)*8.));vec3 eye=vec3(.57,.25,.045)*band(.77,.98,r)+vec3(.052,.43,.26)*band(.61,.79,r)+vec3(.63,.19,.04)*band(.38,.61,r)+vec3(.015,.18,.52)*band(.15,.39,r)+vec3(.009,.014,.055)*(1.-smoothstep(.13,.22,r));
c=mix(c,eye*(.35+1.3*shine)*(.64+.36*fine),(1.-smoothstep(.97,1.05,r)));
float shaft=1.-smoothstep(.015,.065,ax);c+=vec3(.22,.09,.025)*shaft*(.4+.6*shine);vec3 d=(vW-vec3(0.,5.,-.5))*vec3(.13,.12,.14);float lamp=exp(-dot(d,d));c+=vec3(.47,.19,.045)*lamp*(.18+.82*shine)*(.35+.65*fine)+her(vW,n)*vec3(.15,.25,.20);
return vec4(c,cover);}
void main(){float x=vUv.x,s=vUv.y,ax=abs(x);
if(vDrape.w>1.5){float y=(vW.y-5.5)*.145,g=exp(-x*x*9.-y*y*(y>0.?.9:3.)),e=(1.-ax)*s*(1.-s)*4.,f=g*.86*smoothstep(0.,.35,e)*uCorridorMix;f*=.90+.06*sin(uT*.6+x*5.)+.05*sin(x*46.+2.*sin(s*9.));if(f<.003)discard;gl_FragColor=vec4((vec3(.82,.36,.075)+vec3(.42,.36,.20)*g*g*g)*f,f);return;} // the light at the end of the way
float alpha=uCorridor>1.5?uPathMix:uCorridor>.5?uCorridorMix:uOuter,least=uCorridor>1.5?.02:mix(.42,.04,min(1.,uWake*8.));vec3 v=normalize(cameraPosition-vW),n=normalize(cross(vAcross,vAxis));if(dot(n,v)<0.)n=-n;
// Only the look that is seen is reckoned
vec4 a=vec4(0.),b=vec4(0.);if(uWake<.999)a=foldedLook(x,s,n,v,least);if(uWake>.001)b=openLook(x,s,ax,n,v);vec4 c=mix(a,b,uWake);if(c.a<least)discard;
float whole=(uCorridor>1.5?c.a:mix(1.,c.a,min(1.,uWake*8.)))*alpha;gl_FragColor=vec4(c.rgb*whole,whole);}`
const blank=()=>({p:[],awake:[],uv:[],tint:[],kind:[],ix:[]})
const surface=(S,nu,nv,A,B,col,kind,seed)=>{const o=S.p.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;S.p.push(...A(u,v));S.awake.push(...B(u,v));S.uv.push(u,v);S.tint.push(...col);S.kind.push(kind,seed);if(i&&j){const k=o+j*(nu+1)+i,l=k-nu-1;S.ix.push(l-1,k,l,l-1,k-1,k)}}}
const oval=(S,p,q,r,t,col,kind,seed)=>{const f=(u,v,at,scale)=>{const a=u*Math.PI*2,b=v*Math.PI;return [at[0]+scale[0]*Math.cos(a)*Math.sin(b),at[1]+scale[1]*Math.cos(b),at[2]+scale[2]*Math.sin(a)*Math.sin(b)]};surface(S,14,10,(u,v)=>f(u,v,p,r),(u,v)=>f(u,v,q,t),col,kind,seed)}
function* tubePair(S,THREE,asleep,awake,radii,col,kind,seed,n=24,R=12){
 const A=new THREE.CatmullRomCurve3(asleep.map(a=>new THREE.Vector3(...a))),B=new THREE.CatmullRomCurve3(awake.map(a=>new THREE.Vector3(...a))),base=S.p.length/3
 for(let j=0;j<=n;j++){const t=j/n,i=Math.min(radii.length-2,Math.floor(t*(radii.length-1))),k=t*(radii.length-1)-i,r=mix(radii[i][0],radii[i+1][0],k),ry=mix(radii[i][1],radii[i+1][1],k)
  const make=curve=>{const p=curve.getPoint(t),d=curve.getTangent(t).normalize(),z=Math.abs(d.z)>.92?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,1),a=z.cross(d).normalize(),b=d.clone().cross(a).normalize();return [p,a,b]}
  const [p,a,b]=make(A),[q,c,d]=make(B);for(let i=0;i<=R;i++){const w=i/R*Math.PI*2,x=Math.cos(w)*r,y=Math.sin(w)*ry;S.p.push(...p.clone().addScaledVector(a,x).addScaledVector(b,y).toArray());S.awake.push(...q.clone().addScaledVector(c,x).addScaledVector(d,y).toArray());S.uv.push(i/R,t);S.tint.push(...col);S.kind.push(kind,seed);if(i&&j){let o=base+j*(R+1)+i,prev=o-R-1;S.ix.push(prev-1,o,prev,prev-1,o-1,o)}}if(j%4===3)yield "sculpted rings"
 }
}
function* makeBird(THREE){
 const S=blank(),blue=[.014,.047,.18],breast=[.016,.101,.283],teal=[.015,.13,.12],edge=[.020,.09,.145],wood=[.085,.057,.043],gold=[.33,.21,.065],black=[.008,.017,.036]
 // One tapered trunk from back to rounded but narrow breast. This is the same sculpted bird in both poses.
 const trunk=[[-.7,-.8,-6.5],[-.6,.2,-4.4],[0,1.0,-.5],[.15,.5,3.4],[.2,.1,5.0],[.2,-.1,5.9]]
 yield* tubePair(S,THREE,trunk,trunk,[[.24,.24],[3.0,2.75],[4.7,4.45],[3.9,4.35],[2.5,2.9],[.02,.02]],breast,0,.12,30,30)
 // Layered coverts follow the contour, not a pair of round bulbs.
 for(const side of [-1,1])for(let i=0;i<5;i++){const q=i/4,start=[side*(1.9+.7*q),2.1-.7*q,2.8-.4*q],tip=[side*(3.4+.38*q),-1.4-1.6*q,-5.2+.38*q],tint=i%2?teal:edge
  const f=(u,t)=>{const w=(u*2-1)*1.32*Math.sin(Math.PI*t*.92)**.68;return [mix(start[0],tip[0],t)+side*(.85+1.15*Math.sin(Math.PI*t))*(1-.43*Math.abs(u*2-1)),mix(start[1],tip[1],t)+w*.65,mix(start[2],tip[2],t)+w*.48]}
  surface(S,6,12,f,f,tint,0,.22+i*.13+side*.03);yield "wing covert"
 }
 const asleep=[[3.0,-.55,3.2],[4.0,2.5,4.3],[3.6,5.8,4.8],[1.15,7.2,5.1],[-1.6,6.6,4.5],[-2.9,4.9,3.75]],awake=[[3.0,-.55,3.2],[3.4,2.9,4.2],[1.55,6.2,4.7],[.9,9.0,4.8],[1.6,11.7,5.3],[2.35,12.75,5.7]]
 yield* tubePair(S,THREE,asleep,awake,[[1.95,1.65],[1.68,1.45],[1.27,1.14],[.98,.94],[.78,.76],[.63,.62]],blue,0,.73,30,14)
 oval(S,[-3.08,4.75,3.85],[2.55,12.95,5.8],[1.35,1.03,1.05],[1.3,1.08,1.05],teal,0,.71);yield "head"
 oval(S,[-3.95,4.28,4.18],[2.88,12.68,6.95],[.76,.22,.38],[.34,.27,1.04],gold,1,.81);yield "beak"
 oval(S,[-3.23,4.91,4.84],[2.2,13.1,6.72],[.17,.07,.055],[.18,.18,.055],black,2,.81);yield "eye"
 for(let i=0;i<4;i++){const j=i-1.5,a=[-2.7+j*.3,5.66,3.95],b=[-2.22+j*.43,6.9,3.8],c=[2.45+j*.28,13.82,5.65],d=[2.5+j*.48,15.25,5.45];yield* tubePair(S,THREE,[a,b],[c,d],[[.055,.055],[.085,.07]],gold,1,.3+i*.11,5,5);oval(S,b,d,[.24,.19,.12],[.26,.18,.13],teal,0,.36+i*.1);yield "crest"}
 // Both feet grip the bent wood; branch remains compact beneath the bird when it wakes.
 for(const side of [-1,1]){const a=[side*1.25,-3.2,1.25],b=[side*1.6,-5.6,1.2];yield* tubePair(S,THREE,[a,b],[a,b],[[.20,.17],[.14,.10]],gold,1,.33,5,7);yield* tubePair(S,THREE,[[b[0],b[1],b[2]],[b[0]+side*.45,-5.75,1.7],[b[0]+side*.6,-6.0,2.0]],[[b[0],b[1],b[2]],[b[0]+side*.45,-5.75,1.7],[b[0]+side*.6,-6.0,2.0]],[[.11,.11],[.075,.055],[.025,.025]],gold,1,.36,7,6)}
 const branch=[[-10,-7.6,-2.1],[-6,-6.5,-.9],[0,-6.25,1.0],[5,-6.9,.4],[10,-8.2,-1.2]]
 yield* tubePair(S,THREE,branch,branch,[[.025,.025],[.58,.68],[.82,.72],[.57,.63],[.025,.025]],wood,1,.19,22,9)
 return S
}
export function* exterior(THREE,uniforms,random,scene){
 const all=[],meshes=[],bodyMix={value:1},groundMix={value:1},corridorMix={value:1},pathMix={value:1}
 const blend={transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,side:THREE.DoubleSide,toneMapped:false}
 const material=(vs,fs,more={})=>{const m=new THREE.ShaderMaterial({...blend,uniforms:{...uniforms,...more},vertexShader:vs,fragmentShader:fs});all.push(m);return m}
 const geoMesh=function*(S,m,order){const g=new THREE.BufferGeometry();for(const [key,v,n] of [["position",S.p,3],["aAwake",S.awake,3],["uv",S.uv,2],["aTint",S.tint,3],["aKind",S.kind,2]]){const a=new Float32Array(v.length);for(let i=0;i<v.length;i+=4096){a.set(v.slice(i,i+4096),i);yield "body lists"}g.setAttribute(key,new THREE.BufferAttribute(a,n))}g.setIndex(S.ix);for(const [from,to] of [["aAwake","aSmooth"],["position","normal"]]){const h=new THREE.BufferGeometry();h.setAttribute("position",g.attributes[from]);h.setIndex(g.index);yield* normals(THREE,h,600);g.setAttribute(to,h.attributes.normal)}const obj=new THREE.Mesh(g,m);obj.renderOrder=order;obj.frustumCulled=false;scene.add(obj);meshes.push(obj);all.push(g);return obj}
 const bird=yield* geoMesh(yield* makeBird(THREE),material(BODY_V,BODY_F,{uBodyMix:bodyMix}),-3);bird.rotation.y=-.19;yield "bird"
 const soil=blank();oval(soil,[0,-1.20,-5.0],[0,-1.20,-5.0],[10.,1.06,13.5],[10.,1.06,13.5],[.035,.047,.041],1,.52);const mound=yield* geoMesh(soil,material(BODY_V,BODY_F,{uBodyMix:groundMix}),-2.4);yield "dark ground"
 const pos=[],ix=[],n=24;for(let i=0;i<=n;i++)for(const x of [-1,1])pos.push(x,i/n,0);for(let i=0;i<n;i++){let p=i*2;ix.push(p,p+1,p+2,p+1,p+3,p+2)}
 const pack=()=>({aFold:[],aFan:[],aMore:[],aDrape:[],aRoot:[],aTip:[],aCurve:[]}),mantle=pack(),hall=pack(),trail=pack(),push=(list,F,A,B,D,R,T,C)=>{list.aFold.push(...F);list.aFan.push(...A);list.aMore.push(...B);list.aDrape.push(...D);list.aRoot.push(...R);list.aTip.push(...T);list.aCurve.push(...C)}
 // Exactly the old 88 fan instances in the same random order. New closed roots and tips spread in a royal drape from a small back, not a circular fringe.
 for(let layer=0;layer<4;layer++){for(let i=0;i<22;i++){const q=(i%11)/10,side=i<11?-1:1,x=side*mix(4.9,17.6,q),z=mix(5.5,-9.5,layer/3)+random()*.32,theta=side*(.07+q*1.42),r=1-layer*.16,y=layer===3?mix(2.,5.,q):mix(-.5,2.5,q)+random()*.7;
   // R2 consumed NO random for tip y on the last layer. Preserve precisely.
   const roll=random(),a=(roll*19.71)%1,b=(roll*47.13)%1,c=(roll*81.9)%1,d=(roll*63.27)%1,L=.13+.87*Math.pow(b,.76),ty=.45+29*(1-L)**1.13,tx=side*mix(4.7,18.0,q)*mix(.62,1,L),tz=mix(3.2,17.0,L)+(c-.5)*3.0;
   const root=[side*(.68+2.55*q)+(a-.5)*.45,31.2+1.6*layer/3,-4.9+layer*.68, mix(.61,1.55,L)*(.82+.26*d)],tip=[tx,ty,tz,.42+.45*d],curve=[side*(mix(1.0,4.2,q)+1.2*(a-.5)),27.1+2.2*(c-.5),1.2+4.1*b,side*(.3+1.8*(c-.5))];
   // The long inner edges lean away from her; the gap tapers into the cloth above. Near the floor it is over 7m wide.
   if(ty<11){tip[0]=side*Math.max(Math.abs(tip[0]),4.5+(11-ty)*.085);curve[0]=side*Math.max(Math.abs(curve[0]),3.5)}
   push(mantle,[x,z,y,0],[theta,mix(14.5,15.1,r),mix(18,33,r),mix(1.7,-10.,layer/3)],[roll,layer/3,mix(.78,1.22,q),mix(.64,1.20,r)],[(a-.5)*1.8,.3+7.1*b*b,.65+.35*c,b],root,tip,curve)
 }yield "draped feather row"}
 const inst=(P,mode,order)=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);for(const [name,a] of Object.entries(P))g.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(a),4));g.instanceCount=P.aFold.length/4;const m=new THREE.Mesh(g,material(FEATHER_V,FEATHER_F,{uCorridor:{value:mode},uCorridorMix:corridorMix,uPathMix:pathMix}));m.frustumCulled=false;m.renderOrder=order;scene.add(m);meshes.push(m);all.push(g);return m}
 // The near feathers are drawn first: what they hide costs nothing
 const near=pack(),line=Array.from({length:88},(_,i)=>i).sort((a,b)=>mantle.aTip[b*4+2]-mantle.aTip[a*4+2]);for(const i of line)for(const k in near)near[k].push(...mantle[k].slice(i*4,i*4+4));
 const feathers=inst(near,0,-2.6);yield "mantle"
 // The mantle is held apart like a curtain: seven pairs of feather walls one behind the other, each pair nearer together and warmer than the one before, so that they are seen from far off, and behind the last a soft golden light.
 const WALLS=7;for(let layer=0;layer<WALLS;layer++){const warm=layer/(WALLS-1),gap=mix(4.3,1.55,Math.pow(warm,.8)),z0=mix(4.6,-15.5,warm);for(let i=0;i<12;i++){const r=mantle.aMore[((layer*12+i)%88)*4],r2=r*37%1,q=(i%6)/5,side=i<6?-1:1,x=side*(gap+q*4.6+(r-.5)*.35),y=.35+1.5*r2+1.9*q*r,z=z0+q*1.1+(r2-.5)*.7;
    push(hall,[x,z,y,0],[0,0,0,0],[r,warm,.8,1],[.4,.5,mix(.5,1,r2),r],[x*.42,mix(21,17,warm)+2*r,z-1.2,mix(.95,.72,warm)*(.85+.3*r2)],[x,y,z+.5,.62+.26*r],[x*.66-side*.35,13.5+2*r,z-.5,side*.5])
 }yield "feather wall"}
 // Seen in a wide picture the walls go on to both sides.
 for(let i=0;i<14;i++){const r=mantle.aMore[(i*9+4)*4],r2=r*37%1,q=i>>1,side=i%2?1:-1,x=side*(8.9+1.75*q+.5*r),y=.3+1.8*r2+.25*q,z=2.2-.9*q-r2;push(hall,[x,z,y,0],[0,0,0,0],[r,.04,.8,1],[.4,.5,r2,r],[x*.45,21+2*r,z-1.2,1.25+.2*r2],[x,y,z+.5,.8],[x*.7,13.5+2*r,z-.5,side*.5])}
 // Over the gate the mantle is not parted: a fringe of eyes hangs there, highest in the middle.
 for(let i=0;i<13;i++){const row=i<4?0:i<9?1:2,q=row===0?(i-1.5)/1.5:row===1?(i-6)/2:(i-10.5)/1.5,r=mantle.aMore[(i*7+2)*4],x=q*[2.1,2.9,3.4][row]+.02,y=[16.2,20.4,24.6][row]-1.8*q*q+r,z=3.4+row*.5;push(hall,[x,z,y,0],[0,0,0,0],[r,.10,.8,1],[.4,.5,r,r],[x*.4,32.5,-3.,1.05+.2*r],[x,y,z,.8],[x*.8,30,4.6,0])}
 push(hall,[.01,-18.5,0,0],[0,0,0,0],[.5,1,1,1],[0,0,0,2],[0,34,-18.5,9.5],[0,-2,-18.5,.5],[0,20,-18.5,0]);yield "far light"
 const corridor=inst(hall,1,-2.5);yield "corridor"
 // The way in is the bird's own train: it flows out of the gate towards her and falls over the edge into the deep. The nearest row is drawn first, and each row farther in lies over it like scales.
 const fall=z=>.06-.085*Math.max(0,z-7.5)**2;
 for(let row=0;row<15;row++){const q=row/14,z=mix(19.2,-13,q**.92),big=mix(1.75,.52,q**.8),wide=mix(4.9,1.25,q**.8),lanes=row%2?4:5;for(let i=0;i<lanes;i++){const r=mantle.aMore[((row*5+i*3)%88)*4],r2=r*53%1,a=lanes===5?(i-2)/2:(i-1.5)/2,x=a*wide+(r-.5)*.5*big||.01,tz=z+(r2-.5)*1.1-a*a*mix(3.4,.8,Math.min(1,q*2.5)),len=2.9*big+1.7,z1=tz-len*.33,z0=tz-len;
    push(trail,[x,tz,0,0],[0,0,0,0],[r,q,.9,1],[.3,.5,.5+.4*r,r],[x*.72,fall(z0)+.05,z0,big*(.90+.2*r2)],[x,fall(tz)+.12,tz,.8],[x*.82,fall(mix(z0,tz,.36))+.35*big,mix(z0,tz,.36),fall(z1)-fall(tz)+.30*big])}}
 const path=inst(trail,2,-1);path.material.depthWrite=false;yield "feather path"
 const set=(k,alpha,hallAlpha=0,trailAlpha=0)=>{bodyMix.value=alpha;groundMix.value=Math.max(alpha*(1-k),trailAlpha*.68);corridorMix.value=hallAlpha;pathMix.value=trailAlpha;
 bird.visible=alpha>.002;bird.position.y=mix(32,10.8,k);mound.visible=groundMix.value>.002;
 feathers.renderOrder=alpha>.985?-2.6:-2; // while it fades, the walls behind it must be there already
 feathers.visible=alpha>.002;corridor.visible=hallAlpha>.002;path.visible=trailAlpha>.002}
 return {bird,mound,feathers,corridor,path,meshes,set,dispose(){for(const x of all)x.dispose()}}
}
