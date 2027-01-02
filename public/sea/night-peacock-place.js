// The peacock's body and the heavy train in the sea. The train has a real split, with shorter feathers behind it; all is built in metres.
import {HER} from "./night-her.js"
const mix=(a,b,k)=>a+(b-a)*k, sat=x=>Math.max(0,Math.min(1,x))
export const SHUT=[-20,-3,-16,20,47,12], WIDE=[-17,-3,-16,17,46,12], GATE=[0,4.5,9.5]
const BODY_V=`varying vec3 vN,vW,vP; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vP=position;gl_Position=projectionMatrix*viewMatrix*w;}`
const BODY_F=HER+`uniform float uOuter,uT,uWake,uAwakeAlpha;uniform vec3 uTint;varying vec3 vN,vW,vP;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float side=max(.0,dot(N,normalize(vec3(-.48,.55,.67)))),rim=pow(1.-abs(dot(N,V)),2.5);float fibres=.56+.44*cos(vP.y*19.+vP.z*6.+sin(vP.x*11.)*2.5);
vec3 c=uTint*(.12+.56*side+.35*rim)*(.72+.28*fibres)+vec3(.035,.16,.22)*rim+her(vW,N)*uTint*.48;
float gate=exp(-dot((vW-vec3(0.,4.,1.))*vec3(.13,.10,.10),(vW-vec3(0.,4.,1.))*vec3(.13,.10,.10)));c+=vec3(.24,.12,.035)*gate*(.2+.8*max(.0,-N.y));
c+=uWake*vec3(.05,.21,.16)*(.4+.6*side);float a=uOuter*uAwakeAlpha;if(a<.002)discard;gl_FragColor=vec4(c*a,a);}`
const FEATHER_V=`attribute vec4 aFold,aFan,aMore,aDrape;uniform float uT,uWake,uOuter,uCorridor;varying vec3 vW;varying vec2 vUv;varying vec4 vMore,vDrape;
void main(){float s=position.y,side=sign(aFold.x),k=uWake,wiggle=.12*sin(uT*.49+aMore.x*17.+s*4.);vec3 start=vec3(aFold.x*.30,32.+aMore.y*1.6,aFold.y),end=vec3(aFold.x,aFold.z,aFold.y+2.6);
vec3 bend=vec3(aFold.x*.72,14.+aMore.y*3.,aFold.y-3.2);
// In the hanging mantle every feather has its own length, curve, width and slow phase. The old fan stays exact at k=1.
float phase=uT*(.26+.13*aMore.x)+aDrape.w*7.4+s*2.8, sway=sin(phase)*s*s;end.y+=aDrape.y;end.x=side*min(18.1,abs(end.x)+aDrape.x*.42)+sway*.24;end.z+=aDrape.x*.48; bend.x+=side*aDrape.x*1.9; bend.y+=aDrape.y*.25; bend.z+=aDrape.x*1.6;
if(uCorridor>.5){start=vec3(aFold.x*.82,19.+3.5*aMore.x,aFold.y-.9);end=vec3(aFold.x,aFold.z,aFold.y+.3);bend=vec3(aFold.x+side*.56,10.+aMore.y*3.,aFold.y-1.3);end.y+=aDrape.y*.22;end.x+=sway*.16;}
vec3 from=vec3(0.,10.8,-4.2+aMore.y*1.1),tip=vec3(sin(aFan.x)*aFan.y,10.8+cos(aFan.x)*aFan.z,aFan.w),mid=mix(from,tip,.5)+vec3(side*.65,1.,-2.4);
vec3 p=mix(mix(mix(start,bend,s),mix(bend,end,s),s),mix(mix(from,mid,s),mix(mid,tip,s),s),k);vec3 d=mix(mix(bend-start,end-bend,s),mix(mid-from,tip-mid,s),k);vec3 across=normalize(vec3(d.y,-d.x,.18));float drapeW=aMore.z*(.41+.73*sin(3.14159*min(.995,s)*.87))*(.85+.25*aDrape.z);float w=mix(drapeW,aMore.w*(.28+.72*sin(3.14159*min(.99,s)*.94)),k);p+=across*position.x*w;p.z+=.45*(1.-position.x*position.x)+wiggle*s+(.21*sin(phase+.8)*s*s)*(1.-k);vW=p;vUv=vec2(position.x,s);vMore=aMore;vDrape=aDrape;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const FEATHER_F=HER+`uniform float uOuter,uWake,uT,uCorridor,uCorridorMix;varying vec3 vW;varying vec2 vUv;varying vec4 vMore,vDrape;
float band(float a,float b,float x){return smoothstep(a-.035,a+.035,x)*(1.-smoothstep(b-.035,b+.035,x));}
void main(){float x=vUv.x,s=vUv.y,ax=abs(x);float end=1.-smoothstep(.86,1.,s),tip=1.-smoothstep(.77+.17*end,1.,ax);float fine=.5+.5*cos(310.*(s-.064*ax)+vMore.x*80.);float cover=tip*smoothstep(0.,.04,s)*(1.-smoothstep(.985,1.,s));float alpha=uCorridor>.5?uCorridorMix:uOuter;float count=(s-.09*ax*(1.+.4*sin(s*6.+vMore.x*5.)))*(77.+24.*vDrape.z)+2.8*sin(s*11.+vDrape.w*11.);float aa=fwidth(count),strand=mix(.5+.5*cos(count*6.283),.5,smoothstep(.25,.60,aa)),tuft=.5+.5*sin(count*.58+vMore.x*40.);float shag=(.030+.08*tuft)*mix(1.,.30,smoothstep(.2,.6,aa));float vane=1.-smoothstep(.90-shag,.995,ax+.085*sin(s*13.+vDrape.w*5.));float split=mix(.24+.76*smoothstep(.24,.72,strand),1.,1.-smoothstep(.76,.96,ax));float drapeCover=vane*split*smoothstep(0.,.035,s)*(1.-smoothstep(.96,1.,s));cover=mix(drapeCover,cover,uWake);if(cover<.04||alpha<.002)discard;
vec3 n=normalize(cross(dFdx(vW),dFdy(vW))),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;float shine=.14+.9*pow(max(0.,dot(n,normalize(vec3(-.46,.64,.69)))),2.)+.35*pow(1.-abs(dot(n,v)),2.);
vec3 c=mix(vec3(.006,.045,.075),vec3(.013,.24,.17),.45+.45*cos(vMore.x*20.+ax*3.))*shine*(.55+.45*fine);
float r=length(vec2(x*1.16,(s-.81)*8.));vec3 eye=vec3(.57,.25,.045)*band(.77,.98,r)+vec3(.052,.43,.26)*band(.61,.79,r)+vec3(.63,.19,.04)*band(.38,.61,r)+vec3(.015,.18,.52)*band(.15,.39,r)+vec3(.009,.014,.055)*(1.-smoothstep(.13,.22,r));
float show=mix(.32+.25*step(.7,vMore.x),1.,uWake);c=mix(c,eye*(.35+1.3*shine)*(.64+.36*fine),show*(1.-smoothstep(.97,1.05,r)));
float shaft=1.-smoothstep(.015,.065,ax);c+=vec3(.22,.09,.025)*shaft*(.4+.6*shine);vec3 d=(vW-vec3(0.,5.,-.5))*vec3(.13,.12,.14);float lamp=exp(-dot(d,d));c+=vec3(.47,.19,.045)*lamp*(.18+.82*shine)*(.35+.65*fine)+her(vW,n)*vec3(.15,.25,.20);
// Folded feathers: not flat bands; broad side light, curved barbs, irregular eye heights, warm light down the way. At wake=1 the first picture's colour is unchanged.
float shade=.12+.64*max(dot(n,normalize(vec3(-.57,.58,.54))),0.)+.24*pow(1.-abs(dot(n,v)),2.8);float broad=.52+.48*sin(s*2.8+vDrape.w*3.4);vec3 folded=mix(vec3(.006,.025,.065),vec3(.012,.18,.115),broad)*shade*(.55+.45*strand)+vec3(.038,.17,.14)*pow(1.-abs(dot(n,v)),3.5);
float eR=length(vec2(x*(1.15+.12*vDrape.z),(s-mix(.66,.86,vDrape.w))*(7.+3.*vDrape.z)));vec3 eC=vec3(.62,.31,.065)*band(.82,.97,eR)+vec3(.015,.45,.29)*band(.60,.83,eR)+vec3(.17,.29,.09)*band(.45,.61,eR)+vec3(.021,.19,.61)*band(.15,.45,eR)+vec3(.007,.024,.12)*(1.-smoothstep(.13,.20,eR));folded=mix(folded,eC*(.40+.80*shade)*(.68+.32*strand),(.60+.27*vDrape.z)*(1.-smoothstep(.95,1.01,eR)));
float shaft2=(1.-smoothstep(.014,.05+fwidth(x),ax))*(.38+.62*pow(.5+.5*sin(s*8.+vDrape.w*7.),2.));folded+=vec3(.42,.21,.045)*shaft2*shade;vec3 to=(vW-vec3(0.,5.6,-11.8))*vec3(.105,.10,.105);float amber=exp(-dot(to,to));folded+=vec3(.72,.32,.071)*amber*(.27+.73*shade)*(.55+.45*strand)*(uCorridor>.5?1.4:.62);folded+=her(vW,n)*vec3(.24,.31,.22);
c=mix(folded,c,uWake);float a=cover*alpha;gl_FragColor=vec4(c*a,a);}`
const SLEEP_F=HER+`uniform float uOuter,uSleepAlpha;uniform vec3 uTint;varying vec3 vN,vW,vP;
void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW))),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;float direct=max(0.,dot(n,normalize(vec3(-.58,.68,.43)))),rim=pow(1.-abs(dot(n,v)),3.3);
float fold=.5+.5*sin(vP.y*10.+vP.x*5.7+2.4*sin(vP.z*6.+vP.x*2.1)),crease=smoothstep(.18,.8,fold);float phase=(vP.y+.17*sin(vP.x*11.))*82.+17.*sin(vP.z*6.),fine=mix(.5+.5*cos(phase),.5,smoothstep(.85,2.2,fwidth(phase)));
vec3 col=uTint*(.10+.70*direct)*(.62+.38*crease)*(.82+.18*fine)+vec3(.015,.19,.128)*rim*(.6+.4*crease)+vec3(.009,.035,.072)*pow(direct,4.);
col+=her(vW,n)*uTint*.6;float a=uOuter*uSleepAlpha;if(a<.002)discard;gl_FragColor=vec4(col*a,a);}`
export function* exterior(THREE,uniforms,random,scene){
  const all=[],meshes=[],body=new THREE.Group(),neck=new THREE.Group(),sleep=new THREE.Group(),awakeAlpha={value:0},sleepAlpha={value:1},corridorMix={value:1};scene.add(body,sleep);body.add(neck);neck.position.set(0,32,0)
  const blend={transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,side:THREE.DoubleSide,toneMapped:false}
  const material=(vs,fs,more={})=>{const m=new THREE.ShaderMaterial({...blend,uniforms:{...uniforms,...more},vertexShader:vs,fragmentShader:fs});all.push(m);return m}
  const unit=new THREE.SphereGeometry(1,18,12),paints=new Map();all.push(unit);yield "body geometry"
  const ellipsoid=(target,p,s,tint,turn=0)=>{const key=tint.join(',');if(!paints.has(key))paints.set(key,material(BODY_V,BODY_F,{uTint:{value:new THREE.Vector3(...tint)},uAwakeAlpha:awakeAlpha}));const m=new THREE.Mesh(unit,paints.get(key));m.position.set(...p);m.scale.set(...s);m.rotation.z=turn;m.renderOrder=-3;target.add(m);meshes.push(m);return m}
  const blue=[.037,.15,.29],teal=[.035,.32,.25],gold=[.44,.25,.07]
  ellipsoid(body,[0,31.2,-1],[6.4,8.2,5.2],blue);yield "body"
  for(const side of [-1,1]){
    ellipsoid(body,[side*4.9,31.4,1],[4.9,6.4,3.8],teal,side*.32);yield "wing"
    ellipsoid(body,[side*5.4,28.5,2.0],[2.7,5.0,2.3],blue,side*.49);yield "wing edge"
  }
  // Tucked neck: a curved string of joined ovals, ending in the downturned head. Raised after the dream.
  const points=[[0,0,0],[.6,3.3,1.0],[2.9,5.7,1.8],[5.5,5.9,2.5],[7.2,4.2,2.9]]
  for(let i=0;i<points.length-1;i++){const a=new THREE.Vector3(...points[i]),b=new THREE.Vector3(...points[i+1]),d=b.clone().sub(a),mid=a.clone().lerp(b,.5),r=mix(2.5,1.35,i/4),m=ellipsoid(neck,mid.toArray(),[r,d.length()*.75,r*.89],blue);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());yield "neck"}
  ellipsoid(neck,[7.3,4.0,3.1],[1.9,1.64,1.7],teal);yield "head"
  ellipsoid(neck,[8.7,3.5,3.5],[1.5,.49,.68],gold,-.5);yield "beak"
  ellipsoid(neck,[7.9,4.32,4.65],[.31,.28,.14],[.04,.09,.11]);yield "eye"
  for(let i=0;i<3;i++){const q=(i-1)*.62;ellipsoid(neck,[6.6+q,6.45,2.6],[.12,1.18,.12],gold,q*.6);ellipsoid(neck,[6.6+q*1.65,7.43,2.6],[.38,.32,.22],teal);yield "crest"}
  // Asleep, the bird lies low across the mantle, with smooth curved neck passing across its breast under one blue-green folded wing.
  const shades=new Map(),sleepMat=tint=>{const key=tint.join(',');if(!shades.has(key))shades.set(key,material(BODY_V,SLEEP_F,{uTint:{value:new THREE.Vector3(...tint)},uSleepAlpha:sleepAlpha}));return shades.get(key)}
  const sleepShape=(g,p,scale,tint,rot=0)=>{const m=new THREE.Mesh(g,sleepMat(tint));m.position.set(...p);m.scale.set(...scale);m.rotation.z=rot;m.renderOrder=-3;sleep.add(m);meshes.push(m);return m}
  const deepBlue=[.021,.065,.205],wing=[.017,.11,.13],cerulean=[.026,.19,.25]
  sleepShape(unit,[-1.6,33.6,-1],[8.4,5.2,4.65],deepBlue,.18);yield "breast"
  sleepShape(unit,[-4.4,34.1,2.1],[6.3,3.6,3.1],wing,.38);yield "far wing"
  sleepShape(unit,[2.6,34.4,2.4],[7.0,3.5,3.3],wing,-.42);yield "folded wing"
  sleepShape(unit,[4.9,32.6,3.2],[4.3,2.4,2.0],cerulean,-.63);yield "wing fold"
  const path=new THREE.CatmullRomCurve3([[-6.1,32.8,.2],[-7.4,36.2,1.9],[-5.3,40.1,3.4],[-1.7,41.3,4.1],[1.4,39.5,4.4],[2.6,37,5.3]].map(p=>new THREE.Vector3(...p)))
  const neckPos=[],neckIx=[],neckNor=[],N=24,R=12;for(let j=0;j<=N;j++){const p=path.getPoint(j/N),d=path.getTangent(j/N).normalize(),a=new THREE.Vector3(0,0,1).cross(d).normalize(),b=d.clone().cross(a).normalize(),r=mix(2.05,.72,Math.pow(j/N,.83));for(let i=0;i<=R;i++){const q=i/R*2*Math.PI,n=a.clone().multiplyScalar(Math.cos(q)).addScaledVector(b,Math.sin(q));neckPos.push(...p.clone().addScaledVector(n,r).toArray());neckNor.push(...n.toArray());if(i&&j){let c=j*(R+1)+i,prev=c-R-1;neckIx.push(prev-1,c,prev,prev-1,c-1,c)}}if(j%4===3)yield "neck rings"}
  const neckG=new THREE.BufferGeometry();neckG.setAttribute("position",new THREE.Float32BufferAttribute(neckPos,3));neckG.setAttribute("normal",new THREE.Float32BufferAttribute(neckNor,3));neckG.setIndex(neckIx);all.push(neckG);sleepShape(neckG,[0,0,0],[1,1,1],deepBlue);yield "curved neck"
  sleepShape(unit,[2.8,36.7,5.1],[1.4,1.06,1.05],cerulean,-.7);yield "tucked head"
  sleepShape(unit,[3.8,36.15,5.5],[1.05,.24,.35],[.28,.17,.045],-.75);yield "tucked beak"
  sleepShape(unit,[2.3,36.92,6.06],[.18,.09,.06],[.012,.025,.04],-.3);yield "closed eye"
  // Two fine crest prongs lean with the folded head; their little spatulate ends catch the rim light.
  for(const j of [-1,1]){sleepShape(unit,[1.9+j*.33,37.9,5],[.07,.67,.07],[.16,.23,.20],-.56+j*.2);sleepShape(unit,[1.6+j*.48,38.46,5],[.24,.20,.13],cerulean);yield "sleep crest"}
  // Feather roots and folds on both sides; the central gap is at least 6m wide up to 10m above ground. Farther rows in the dark behind it give the opening depth.
  const pos=[],ix=[],n=18;for(let i=0;i<=n;i++)for(const x of [-1,1])pos.push(x,i/n,0);for(let i=0;i<n;i++){let p=i*2;ix.push(p,p+1,p+2,p+1,p+3,p+2)}
  const fold=[],fan=[],more=[],drape=[];for(let layer=0;layer<4;layer++){for(let i=0;i<22;i++){const q=(i%11)/10,side=i<11?-1:1,x=side*mix(4.9,17.6,q),z=mix(5.5,-9.5,layer/3)+random()*.32,theta=side*(.07+q*1.42),r=1-layer*.16;
    fold.push(x,z,layer===3?mix(2.,5.,q):mix(-.5,2.5,q)+random()*.7,0);fan.push(theta,mix(14.5,15.1,r),mix(18,33,r),mix(1.7,-10.,layer/3));const roll=random();more.push(roll,layer/3,mix(.78,1.22,q),mix(.64,1.20,r));const a=(roll*19.71)%1,b=(roll*47.13)%1,c=(roll*81.9)%1;drape.push((a-.5)*1.8,.3+7.1*b*b,.65+.35*c,b);}yield "feather row"}
  const geo=new THREE.InstancedBufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.setIndex(ix);for(const [name,a] of [["aFold",fold],["aFan",fan],["aMore",more],["aDrape",drape]])geo.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(a),4));geo.instanceCount=fold.length/4
  const feathers=new THREE.Mesh(geo,material(FEATHER_V,FEATHER_F,{uCorridor:{value:0},uCorridorMix:corridorMix}));feathers.frustumCulled=false;feathers.renderOrder=-2;scene.add(feathers);meshes.push(feathers);all.push(geo);yield "train"
  // Three more curtains inside the parted hem, progressively wider and warmer. At the far end the glow is on actual feather surfaces, not a plate.
  const folds=[],fans=[],mores=[],drapes=[];for(let layer=0;layer<3;layer++){for(let i=0;i<14;i++){const n=layer*14+i,r=more[n*4],q=(i%7)/6,side=i<7?-1:1,x=side*mix(4.1+layer*.53,10.2+layer*.35,q),z=mix(1.6,-12.4,layer/2)+(r-.5)*.55;
    folds.push(x,z,.9+(r*37%1)*4.1,0);fans.push(0,0,0,0);mores.push(r,layer/2,.92+.45*q,1);drapes.push((r*18%1-.5)*.8,1.2+2*(r*31%1),.8,r)}yield "inside curtain"}
  for(let i=0;i<7;i++){const r=more[(i+30)*4],x=(i-3)*.72+.12;folds.push(x,-13.4+(r-.5)*.35,2.4+2.4*(r*26%1),0);fans.push(0,0,0,0);mores.push(r,1,.76+.13*(i%3),1);drapes.push(.4,1.3,.94,r)}yield "golden depth"
  const passageGeo=new THREE.InstancedBufferGeometry();passageGeo.index=geo.index;passageGeo.setAttribute("position",geo.attributes.position);for(const [name,a] of [["aFold",folds],["aFan",fans],["aMore",mores],["aDrape",drapes]])passageGeo.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(a),4));passageGeo.instanceCount=folds.length/4
  const passage=new THREE.Mesh(passageGeo,material(FEATHER_V,FEATHER_F,{uCorridor:{value:1},uCorridorMix:corridorMix}));passage.frustumCulled=false;passage.renderOrder=-2.5;scene.add(passage);meshes.push(passage);all.push(passageGeo);yield "passage"
  const set=(k,alpha,hall=0)=>{awakeAlpha.value=k;sleepAlpha.value=1-k;corridorMix.value=hall;body.visible=alpha*k>.002;sleep.visible=alpha*(1-k)>.002;feathers.visible=alpha>.002;passage.visible=hall>.002;body.position.y=-21*k;sleep.position.y=-21*k;neck.rotation.z=.58*k;for(const m of meshes)m.material.depthWrite=alpha>.985;if(passage.visible)passage.material.depthWrite=hall>.985}
  return {body,neck,sleep,feathers,passage,meshes,set,dispose(){for(const x of all)x.dispose()}}
}
