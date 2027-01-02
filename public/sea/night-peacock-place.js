// The peacock's body and the heavy train in the sea. The train has a real split, with shorter feathers behind it; all is built in metres.
import {HER} from "./night-her.js"
const mix=(a,b,k)=>a+(b-a)*k, sat=x=>Math.max(0,Math.min(1,x))
export const SHUT=[-20,-3,-16,20,47,12], WIDE=[-17,-3,-16,17,46,12], GATE=[0,4.5,9.5]
const BODY_V=`varying vec3 vN,vW,vP; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vP=position;gl_Position=projectionMatrix*viewMatrix*w;}`
const BODY_F=HER+`uniform float uOuter,uT,uWake;uniform vec3 uTint;varying vec3 vN,vW,vP;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float side=max(.0,dot(N,normalize(vec3(-.48,.55,.67)))),rim=pow(1.-abs(dot(N,V)),2.5);float fibres=.56+.44*cos(vP.y*19.+vP.z*6.+sin(vP.x*11.)*2.5);
vec3 c=uTint*(.12+.56*side+.35*rim)*(.72+.28*fibres)+vec3(.035,.16,.22)*rim+her(vW,N)*uTint*.48;
float gate=exp(-dot((vW-vec3(0.,4.,1.))*vec3(.13,.10,.10),(vW-vec3(0.,4.,1.))*vec3(.13,.10,.10)));c+=vec3(.24,.12,.035)*gate*(.2+.8*max(.0,-N.y));
c+=uWake*vec3(.05,.21,.16)*(.4+.6*side);if(uOuter<.002)discard;gl_FragColor=vec4(c*uOuter,uOuter);}`
const FEATHER_V=`attribute vec4 aFold,aFan,aMore;uniform float uT,uWake,uOuter;varying vec3 vW;varying vec2 vUv;varying vec4 vMore;
void main(){float s=position.y,side=sign(aFold.x),k=uWake,wiggle=.12*sin(uT*.49+aMore.x*17.+s*4.);vec3 start=vec3(aFold.x*.30,32.+aMore.y*1.6,aFold.y),end=vec3(aFold.x,aFold.z,aFold.y+2.6);
vec3 bend=vec3(aFold.x*.72,14.+aMore.y*3.,aFold.y-3.2);
vec3 from=vec3(0.,10.8,-4.2+aMore.y*1.1),tip=vec3(sin(aFan.x)*aFan.y,10.8+cos(aFan.x)*aFan.z,aFan.w),mid=mix(from,tip,.5)+vec3(side*.65,1.,-2.4);
vec3 p=mix(mix(mix(start,bend,s),mix(bend,end,s),s),mix(mix(from,mid,s),mix(mid,tip,s),s),k);vec3 d=mix(mix(bend-start,end-bend,s),mix(mid-from,tip-mid,s),k);vec3 across=normalize(vec3(d.y,-d.x,.18));float w=mix(aMore.z,aMore.w,k)*(.28+.72*sin(3.14159*min(.99,s)*.94));p+=across*position.x*w;p.z+=.45*(1.-position.x*position.x)+wiggle*s;vW=p;vUv=vec2(position.x,s);vMore=aMore;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const FEATHER_F=HER+`uniform float uOuter,uWake,uT;varying vec3 vW;varying vec2 vUv;varying vec4 vMore;
float band(float a,float b,float x){return smoothstep(a-.035,a+.035,x)*(1.-smoothstep(b-.035,b+.035,x));}
void main(){float x=vUv.x,s=vUv.y,ax=abs(x);float end=1.-smoothstep(.86,1.,s),tip=1.-smoothstep(.77+.17*end,1.,ax);float fine=.5+.5*cos(310.*(s-.064*ax)+vMore.x*80.);float cover=tip*smoothstep(0.,.04,s)*(1.-smoothstep(.985,1.,s));if(cover<.04||uOuter<.002)discard;
vec3 n=normalize(cross(dFdx(vW),dFdy(vW))),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;float shine=.14+.9*pow(max(0.,dot(n,normalize(vec3(-.46,.64,.69)))),2.)+.35*pow(1.-abs(dot(n,v)),2.);
vec3 c=mix(vec3(.006,.045,.075),vec3(.013,.24,.17),.45+.45*cos(vMore.x*20.+ax*3.))*shine*(.55+.45*fine);
float r=length(vec2(x*1.16,(s-.81)*8.));vec3 eye=vec3(.57,.25,.045)*band(.77,.98,r)+vec3(.052,.43,.26)*band(.61,.79,r)+vec3(.63,.19,.04)*band(.38,.61,r)+vec3(.015,.18,.52)*band(.15,.39,r)+vec3(.009,.014,.055)*(1.-smoothstep(.13,.22,r));
float show=mix(.32+.25*step(.7,vMore.x),1.,uWake);c=mix(c,eye*(.35+1.3*shine)*(.64+.36*fine),show*(1.-smoothstep(.97,1.05,r)));
float shaft=1.-smoothstep(.015,.065,ax);c+=vec3(.22,.09,.025)*shaft*(.4+.6*shine);vec3 d=(vW-vec3(0.,5.,-.5))*vec3(.13,.12,.14);float lamp=exp(-dot(d,d));c+=vec3(.47,.19,.045)*lamp*(.18+.82*shine)*(.35+.65*fine)+her(vW,n)*vec3(.15,.25,.20);
float a=cover*uOuter;gl_FragColor=vec4(c*a,a);}`
export function* exterior(THREE,uniforms,random,scene){
  const all=[],meshes=[],body=new THREE.Group(),neck=new THREE.Group();scene.add(body);body.add(neck);neck.position.set(0,32,0)
  const blend={transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,side:THREE.DoubleSide,toneMapped:false}
  const material=(vs,fs,more={})=>{const m=new THREE.ShaderMaterial({...blend,uniforms:{...uniforms,...more},vertexShader:vs,fragmentShader:fs});all.push(m);return m}
  const unit=new THREE.SphereGeometry(1,18,12),paints=new Map();all.push(unit);yield "body geometry"
  const ellipsoid=(target,p,s,tint,turn=0)=>{const key=tint.join(',');if(!paints.has(key))paints.set(key,material(BODY_V,BODY_F,{uTint:{value:new THREE.Vector3(...tint)}}));const m=new THREE.Mesh(unit,paints.get(key));m.position.set(...p);m.scale.set(...s);m.rotation.z=turn;m.renderOrder=-3;target.add(m);meshes.push(m);return m}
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
  // Feather roots and folds on both sides; the central gap is at least 6m wide up to 10m above ground. Farther rows in the dark behind it give the opening depth.
  const pos=[],ix=[],n=18;for(let i=0;i<=n;i++)for(const x of [-1,1])pos.push(x,i/n,0);for(let i=0;i<n;i++){let p=i*2;ix.push(p,p+1,p+2,p+1,p+3,p+2)}
  const fold=[],fan=[],more=[];for(let layer=0;layer<4;layer++){for(let i=0;i<22;i++){const q=(i%11)/10,side=i<11?-1:1,x=side*mix(4.9,17.6,q),z=mix(5.5,-9.5,layer/3)+random()*.32,theta=side*(.07+q*1.42),r=1-layer*.16;
    fold.push(x,z,layer===3?mix(2.,5.,q):mix(-.5,2.5,q)+random()*.7,0);fan.push(theta,mix(14.5,15.1,r),mix(18,33,r),mix(1.7,-10.,layer/3));more.push(random(),layer/3,mix(.78,1.22,q),mix(.64,1.20,r));}yield "feather row"}
  const geo=new THREE.InstancedBufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.setIndex(ix);for(const [name,a] of [["aFold",fold],["aFan",fan],["aMore",more]])geo.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(a),4));geo.instanceCount=fold.length/4
  const feathers=new THREE.Mesh(geo,material(FEATHER_V,FEATHER_F));feathers.frustumCulled=false;feathers.renderOrder=-2;scene.add(feathers);meshes.push(feathers);all.push(geo);yield "train"
  const set=(k,alpha)=>{body.visible=feathers.visible=alpha>.002;body.position.y=-21*k;neck.rotation.z=.58*k;for(const m of meshes)m.material.depthWrite=alpha>.985}
  return {body,neck,feathers,meshes,set,dispose(){for(const x of all)x.dispose()}}
}
