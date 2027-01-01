// A fixed viewpoint in a stone-dry dream. The one distant gate is really
// the leading edge of a walking city. Everything is present from frame one.
export const about={name:"mirage",says:"The small ruin beyond the mirage walks overhead, and its ceiling turns out to be a city."}
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
const mix=(a,b,k)=>a+(b-a)*k
const SKY_VERT="varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}"
const SKY_FRAG=`
varying vec2 v;uniform float uAspect;
float sh(vec2 p){vec3 q=fract(vec3(p,p.x)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1.,0.)),f.x),mix(sh(i+vec2(0.,1.)),sh(i+1.),f.x),f.y);}
void main(){
 float y=v.y+.12;
 vec3 amber=vec3(.33,.274,.205),blue=vec3(.047,.086,.124);
 vec3 c=mix(amber,blue,1.-exp(-max(0.,y)*2.15));
 float glow=exp(-pow(abs(v.x*uAspect+.48)*1.4,2.)-pow(abs(y-.14)*2.7,2.));
 c+=vec3(.105,.065,.032)*glow;
 vec2 cloudP=vec2(v.x*uAspect*4.5,y*7.6);
 float cloud=.67*sn(cloudP)+.33*sn(cloudP*2.3+vec2(3.,9.));
 float veil=smoothstep(-.015,.15,y)*(1.-smoothstep(.49,.91,y));
 float cloudAlpha=smoothstep(.42,.78,cloud)*veil*.15;
 c=mix(c,c*vec3(.77,.79,.81)+vec3(.027,.023,.019),cloudAlpha);
 float crest=.017+.026*sn(vec2(v.x*7.,3.))+.012*sn(vec2(v.x*21.,4.));
 float ridge=(1.-smoothstep(crest,crest+.012,y))*smoothstep(-.01,.015,y);
 ridge*=.26+.45*smoothstep(.10,.70,abs(v.x));
 c=mix(c,vec3(.16,.173,.174),ridge*.22);
 gl_FragColor=vec4(c,1.);
}`
const FLOOR_VERT=`
varying vec3 vP;uniform float uDunes;
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 float edge=(1.-smoothstep(31.,42.,abs(position.x)))*(1.-smoothstep(56.,70.,abs(position.y)));
 float m=.5+.5*sin(w.z*.105+w.x*.043+.72*sin(w.x*.18-w.z*.04));
 float b=.5+.5*sin(w.x*.16-w.z*.074+.5*sin(w.z*.16));
 w.y+=uDunes*edge*(.02+.28*m*m+.20*b*b);
 vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}
`
const FLOOR_FRAG=`
varying vec3 vP;uniform float uTime,uDistance,uMirage,uTownZ;uniform vec4 uDust0,uDust1,uFoot[4];
float floorHash(vec2 p){vec3 q=fract(vec3(p,p.x)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float floorNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(floorHash(i),floorHash(i+vec2(1.,0.)),f.x),mix(floorHash(i+vec2(0.,1.)),floorHash(i+1.),f.x),f.y);}
float plume(vec4 p){vec2 q=vP.xz-p.xy-vec2(.42,-.58)*p.z;q.y*=.83;float r=length(q),a=atan(q.y,q.x+.00001),w=1.3+p.z*2.2;
 float front=exp(-pow(abs(r-p.z*9.-.85*sin(a*7.+r*.14))/w,2.));
 float wake=exp(-pow(abs(r-p.z*5.5)/(w*1.6),2.))*.24;
 return (front+wake)*p.w*exp(-p.z*.53)*(.68+.32*sin(a*3.+r*.4)*sin(a*6.-r*.2));}
void main(){
 vec2 p=vP.xz;float far=distance(vP,cameraPosition);
 float dune=floorNoise(p*.054)*.64+floorNoise(p*.142+3.)*.36;
 float warp=floorNoise(p*.13+vec2(4.,8.))-.5;
 float heading=floorNoise(p*.09+vec2(8.,5.))*2.5;
 vec2 direction=vec2(cos(heading),sin(heading));
 float q=dot(p,direction)*.46+2.3*warp;
 float q2=dot(p,vec2(-direction.y,direction.x))*.62+1.4*warp;
 float ridge=.5+.5*sin(q*6.28318),ridge2=.5+.5*cos(q2*6.28318);
 // Only some sand has recognizable ripples; keep the companion's lower
 // central ground as an uninterrupted soft shape.
 float ripplePatch=smoothstep(.41,.78,floorNoise(p*.18+vec2(5.,2.)));
 float calm=smoothstep(2.8,9.5,abs(p.x))*smoothstep(3.,12.,far);
 float corner=smoothstep(.075,.17,abs(p.x)/max(1.,far))*(1.-smoothstep(17.,33.,far));
 calm=max(calm,.70*corner);
 float visible=(1.-smoothstep(.10,.50,fwidth(q)))*max(ripplePatch,.58*corner)*calm;
 float visible2=(1.-smoothstep(.10,.50,fwidth(q2)))*ripplePatch*calm;
 float grain=floorNoise(p*5.3)*.62+floorNoise(p*12.7)*.38;
 float nearSand=1.-smoothstep(14.,45.,far);
 vec3 sand=mix(vec3(.052,.043,.038),vec3(.175,.139,.098),.22+dune*.48+ridge*visible*.09+ridge2*visible2*.05);
 sand+=vec3(.027,.021,.016)*(grain-.5)*nearSand*(.45+.55*calm);
 sand+=vec3(.041,.031,.022)*(ridge-.5)*corner*(1.-smoothstep(.1,.5,fwidth(q)));
 // Grazing side light responds both to the physical dune patch and its
 // fine ripples without ever raising the entire foreground on a beat.
 vec3 dx=dFdx(vP),dy=dFdy(vP),N=normalize(cross(dx,dy));if(N.y<0.)N=-N;
 float H=(.029*ridge*visible+.021*ridge2*visible2+.021*grain)*nearSand;
 vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);
 if(abs(det)>1e-7)N=normalize(abs(det)*N-sign(det)*(dFdx(H)*r1+dFdy(H)*r2));
 float side=max(0.,dot(N,normalize(vec3(-.75,.33,-.37))));
 sand*=.72+.80*side;
 // Soft contact pools are anchored to each planted foot; the huge deck
 // also carries a broad, deliberately slow shadow along the valley floor.
 float shadow=0.;
 for(int i=0;i<4;i++){
   vec4 f=uFoot[i];vec2 o=(p-f.xy)/vec2(2.3,3.1);
   shadow=max(shadow,exp(-dot(o,o))*exp(-max(0.,f.z)*.64)*f.w);
 }
 float under=(1.-smoothstep(12.,21.,abs(p.x)))*smoothstep(uTownZ-174.,uTownZ-156.,p.y)*(1.-smoothstep(uTownZ-4.,uTownZ+7.,p.y));
 sand*=1.-.30*shadow-.19*under;
 vec3 horizon=vec3(.33,.274,.205);
 float fog=exp(-far*.008);vec3 c=mix(horizon,sand,fog);
 // Mirage: trace the reflected virtual gate below the distant surface.
 vec3 ray=normalize(vP-cameraPosition);float scale=uDistance/max(.0001,-ray.z);
 float x=ray.x*scale+.8*sin(uTime*1.4+ray.y*710.),y=-(cameraPosition.y+ray.y*scale);
 float leg=1.-smoothstep(1.1,2.3,abs(abs(x)-12.5));
 leg*=smoothstep(-.2,.5,y)*(1.-smoothstep(24.,27.,y));
 float arch=(1.-smoothstep(1.2,2.1,abs(length(vec2(x,y-25.))-12.5)))*smoothstep(24.,26.,y);
 float reflection=(leg+arch)*uMirage*exp(-uDistance*.0031)*(1.-smoothstep(40.,64.,y));
 c=mix(c,vec3(.065,.049,.038),clamp(reflection*.31,0.,.23));
 float dust=plume(uDust0)+plume(uDust1);
 c=mix(c,vec3(.286,.22,.159),min(.47,dust*.40));
 gl_FragColor=vec4(c,1.);
}`
const STONE_VERT=`
varying vec3 vP,vN,vLocal;varying vec2 vUv;varying float vKey;uniform float uTime,uCloth;
void main(){
 vec3 p=position;
 if(uCloth>.5){
   p.x*=.72+.28*smoothstep(-.5,.45,p.y);
   p.y+=.10*sin(p.x*13.+3.)*(1.-smoothstep(-.5,.2,p.y));
   p.z+=.12*sin(p.y*5.+uTime*.65+p.x*3.)*(.5-p.y);
 }
 vec4 local=vec4(p,1.);vec3 n=normal;vKey=0.;
 #ifdef USE_INSTANCING
 local=instanceMatrix*local;n=mat3(instanceMatrix)*n;
 vKey=dot(instanceMatrix[3].xyz,vec3(.31,.53,.27));
 #endif
 vec4 w=modelMatrix*local;vP=w.xyz;vN=normalize(mat3(modelMatrix)*n);
 vLocal=p;vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;
}`
const STONE_FRAG=`
varying vec3 vP,vN,vLocal;varying vec2 vUv;varying float vKey;
uniform float uWindows,uLamp,uGarden,uCloth,uGlow;
float hash(vec2 p){vec3 q=fract(vec3(p,p.x)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){
 vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;
 vec3 L=normalize(vec3(-.66,.42,-.34));
 float lit=max(.0,dot(N,L)),d=distance(cameraPosition,vP);
 vec2 tile=vec2(vLocal.x+vLocal.z*.8,vLocal.y)*5.;
 float grain=.64*noise2(tile)+.36*noise2(tile*3.4+2.);
 float ridge=.5+.5*cos(vUv.x*50.265+sin(vUv.y*13.)*.52);
 float near=1.-smoothstep(28.,85.,d),edge=pow(1.-min(1.,abs(dot(N,V))),2.);
 float H=(.08*grain+.035*ridge)*near;
 vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx);
 float det=dot(dx,r1);
 if(abs(det)>1e-7)N=normalize(abs(det)*N-sign(det)*(dFdx(H)*r1+dFdy(H)*r2));
 lit=max(.0,dot(N,L));
 vec3 ash=mix(vec3(.035,.039,.043),vec3(.18,.135,.095),grain*.66+.34*ridge);
 vec3 c=ash*(.10+.87*lit)+vec3(.014,.020,.024)*max(0.,-N.y);
 c+=vec3(.12,.11,.088)*edge*(.13+.23*lit);
 c+=vec3(.13,.089,.047)*edge*lit*near*.19;
 // Window apertures, not panels: narrow arched recesses with a warm source.
 vec2 g=vec2(vUv.x*8.,vUv.y*4.),f=fract(g)-vec2(.5,.46);
 float dome=max(abs(f.x)-.17,abs(f.y)-.29);
 if(f.y>.12)dome=max(dome,length(vec2(f.x,f.y-.12))-.19);
 float win=1.-smoothstep(-.035,.03,dome);
 float on=step(.59,hash(floor(g)+floor(vKey)));
 float detail=(1.-smoothstep(55.,150.,d))*uWindows;
 c=mix(c,vec3(.012,.009,.008),win*detail*.8);
 c+=vec3(1.18,.69,.31)*win*on*detail*(.71+.07*uGlow);
 float groove=1.-smoothstep(.01,.07,abs(fract(vUv.x*10.)-.5));
 c*=1.-groove*(1.-smoothstep(30.,100.,d))*.11;
 if(uGarden>.5){
   float fade=.46+.54*grain;
   c=mix(vec3(.025,.045,.029),vec3(.10,.13,.065),ridge*lit)*fade;
   c+=vec3(.20,.29,.10)*pow(max(0.,dot(-N,L)),2.)*.15;
 }
 if(uCloth>.5){
   float weave=.65+.35*noise2(vUv*47.);
   float trim=smoothstep(.37,.48,abs(vUv.x-.5));
   c=mix(vec3(.024,.014,.010),vec3(.28,.145,.060),lit)*weave*(.62+.38*ridge);
   c+=vec3(.19,.102,.029)*trim*(.25+.38*lit);
 }
 if(uLamp>.5)c=vec3(1.25,.77,.34)*(.58+lit*.17+.07*uGlow);
 float fog=exp(-d*.0016-d*d*.000006-d*.0017*exp(-max(0.,vP.y)*.055));
 fog=max(fog,.072*smoothstep(340.,760.,d));
 vec3 haze=mix(vec3(.33,.274,.205),vec3(.11,.145,.17),smoothstep(10.,75.,vP.y)*.55);
 gl_FragColor=vec4(mix(haze,c,fog),1.);
}`
function arches(THREE,r,thick,depth){
 const shape=new THREE.Shape()
 shape.moveTo(r+thick,0);shape.absarc(0,0,r+thick,0,Math.PI,false)
 shape.lineTo(-r,0);shape.absarc(0,0,r,Math.PI,0,true);shape.closePath()
 const geo=new THREE.ExtrudeGeometry(shape,{depth,steps:1,curveSegments:40,bevelEnabled:true,bevelThickness:.15,bevelSize:.13,bevelSegments:2})
 geo.translate(0,0,-depth*.5);return geo
}
function deckShape(THREE){
 const shape=new THREE.Shape()
 shape.moveTo(-18,28);shape.lineTo(-16,26.8);shape.lineTo(16,26.8);shape.lineTo(18,28)
 shape.lineTo(17,30.8);shape.lineTo(-17,30.8);shape.closePath()
 const g=new THREE.ExtrudeGeometry(shape,{depth:170,bevelEnabled:true,bevelSize:.38,bevelThickness:.4,bevelSegments:2})
 g.translate(0,0,-170);return g
}
export function create({THREE,quality,random,width,height}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(48,width/height,.08,2500)
 eye.position.set(0,1.8,0);eye.lookAt(0,7,-100)
 const detail=Math.min(1,Math.max(.35,quality?.detail??1))
 const ownedGeo=new Set(),ownedMat=new Set(),town=new THREE.Group();scene.add(town)
 const own={uTime:{value:0},uGlow:{value:0},uDistance:{value:760},uMirage:{value:1},
   uAspect:{value:width/height},uTownZ:{value:-760},uFoot:{value:Array.from({length:4},()=>new THREE.Vector4())},uDust0:{value:new THREE.Vector4(0,0,99,0)},uDust1:{value:new THREE.Vector4(0,0,99,0)}}
 function material(extra={}){
   const m=new THREE.ShaderMaterial({uniforms:{...own,uWindows:{value:0},uLamp:{value:0},uGarden:{value:0},uCloth:{value:0},...extra},vertexShader:STONE_VERT,fragmentShader:STONE_FRAG,toneMapped:false,side:THREE.DoubleSide})
   ownedMat.add(m);return m
 }
 function mesh(g,m,parent=town){
   ownedGeo.add(g);ownedMat.add(m);const o=new THREE.Mesh(g,m);parent.add(o);return o
 }
 const sky=mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:own,vertexShader:SKY_VERT,fragmentShader:SKY_FRAG,depthTest:false,depthWrite:false,toneMapped:false}),scene)
 sky.frustumCulled=false;sky.renderOrder=-100
 const ground=mesh(new THREE.PlaneGeometry(4000,4000),new THREE.ShaderMaterial({uniforms:{...own,uDunes:{value:0}},vertexShader:FLOOR_VERT,fragmentShader:FLOOR_FRAG,toneMapped:false}),scene)
 ground.rotation.x=-Math.PI/2;ground.position.z=-900
 const dunes=mesh(new THREE.PlaneGeometry(84,140,Math.round(72*detail),Math.round(116*detail)),new THREE.ShaderMaterial({uniforms:{...own,uDunes:{value:1}},vertexShader:FLOOR_VERT,fragmentShader:FLOOR_FRAG,toneMapped:false}),scene)
 dunes.rotation.x=-Math.PI/2;dunes.position.set(0,.012,-58)
 const stone=material(),windowed=material({uWindows:{value:1}}),lamp=material({uLamp:{value:1}}),garden=material({uGarden:{value:1}}),cloth=material({uCloth:{value:1}})
 const gate=mesh(arches(THREE,10.8,2.1,4),stone);gate.position.set(0,25,0)
 const inset=mesh(arches(THREE,9.7,.46,4.4),stone);inset.position.set(0,25,.15)
 mesh(deckShape(THREE),stone)
 const tmp=new THREE.Object3D()
 function batch(g,m,items){
   ownedGeo.add(g);const o=new THREE.InstancedMesh(g,m,items.length);town.add(o)
   for(let i=0;i<items.length;i++){
     const a=items[i];tmp.position.set(a[0],a[1],a[2]);tmp.scale.set(a[3],a[4],a[5]);tmp.rotation.set(a[6]??0,a[7]??0,a[8]??0);tmp.updateMatrix();o.setMatrixAt(i,tmp.matrix)
   }
   o.instanceMatrix.needsUpdate=true;o.frustumCulled=false;return o
 }
 // The city is not spawned at release. Its vaulted roof, lit rooms and
 // gardens are always here, initially concealed by distance and silhouette.
 const ribItems=[],houses=[],houses2=[],houses3=[],lanterns=[],towers=[],vines=[],smallArches=[],domes=[]
 for(let j=0;j<12;j++){
   const z=-4-j*14
   if(j%3===0)for(const side of [-1,1])ribItems.push([side*12.6,27,z,.30,.46,.9,0,0,Math.PI])
   if(j%2===0){
     const h=3.1+4.3*random(),w=2.2+2.0*random()
     domes.push([(random()-.5)*5.5,25.5-h,z-3.2,w,h,w*.90,0,random()*2.])
     lanterns.push([(random()-.5)*4.,22-h*.45,z-4,.21,.32,.21])
   }
   for(const side of [-1,1]){
     const x=side*(6+7*random()),h=3.8+8.6*random(),w=1.4+2.5*random(),back=z+(random()-.5)*7
     const family=[houses,houses2,houses3][Math.floor(random()*3)]
     family.push([x,26-h,back,w,h,w*(.68+.57*random()),0,random()*1.8])
     if(random()>.19){
       const hh=2.8+4.3*random(),ww=1.1+1.6*random()
       houses2.push([x*.45,25.8-hh,back-2.7,ww,hh,ww,0,random()*2.2])
     }
     if(j%3===1&&side===-1||j%4===3&&side===1)lanterns.push([side*13.5,22.8,back,.28,.44,.28])
     if(random()>.39)for(let k=0;k<Math.round(3*detail);k++){
       const vx=x+(random()-.5)*3.9,vy=17+random()*5,vz=back+(random()-.5)*4
       vines.push([vx,vy,vz,.46+.65*random(),1.4+3.8*random(),.34+.55*random(),.18*(random()-.5),0,.2*(random()-.5)])
     }
     if(j%3!==0)smallArches.push([x*.70,23.7,back,1,1,1,0,Math.PI/2,Math.PI])
   }
 }
 const profile=[[.03,0],[.47,.04],[.78,.18],[.72,.22],[.84,.29],[.78,.35],[.77,.74],[.88,.80],[.84,.86],[1,.93],[.94,1]].map(p=>new THREE.Vector2(...p))
 batch(new THREE.LatheGeometry(profile,10),windowed,houses)
 const squareProfile=[[.08,0],[.77,.06],[.85,.16],[.80,.21],[.95,.26],[.93,.73],[1,.80],[.87,.88],[.90,1]].map(p=>new THREE.Vector2(...p))
 const spireProfile=[[.04,0],[.28,.1],[.52,.23],[.70,.36],[.67,.40],[.86,.45],[.86,.75],[.67,.84],[.95,.93],[.95,1]].map(p=>new THREE.Vector2(...p))
 batch(new THREE.LatheGeometry(squareProfile,4),windowed,houses2)
 batch(new THREE.LatheGeometry(spireProfile,8),windowed,houses3)
 const domeProfile=[[.08,0],[.27,.04],[.57,.12],[.85,.28],[.96,.46],[.82,.62],[.72,.71],[.87,.77],[.88,1]].map(p=>new THREE.Vector2(...p))
 batch(new THREE.LatheGeometry(domeProfile,18),windowed,domes)
 batch(arches(THREE,2.7,.25,.48),stone,smallArches)
 batch(arches(THREE,14.7,.37,.6),stone,ribItems)
 batch(new THREE.IcosahedronGeometry(1,1),lamp,lanterns)
 const plantProfile=[[.03,0],[.17,.09],[.59,.27],[.48,.41],[.88,.66],[.40,.82],[.03,1]].map(p=>new THREE.Vector2(...p))
 batch(new THREE.LatheGeometry(plantProfile,7),garden,vines)
 // Carved pinnacles up on the leading arch: scaled by perspective alone.
 for(const side of [-1,1]){
   towers.push([side*12.5,25,.2,2.1,13,2.1],[side*7,33,-1,1.1,7,1.1])
   const banner=mesh(new THREE.PlaneGeometry(1,1,10,18),cloth)
   banner.position.set(side*12,26,2.3);banner.scale.set(side<0?1.15:1.45,side<0?5.6:7.2,1.7)
 }
 batch(new THREE.LatheGeometry(profile,14),stone,towers)
 // Four articulated legs. Their feet are planted in world space during the
 // long stance; swing is deliberately soft, never synchronized to every hit.
 const shaft=new THREE.CylinderGeometry(1.1,.75,1,12),footGeo=new THREE.LatheGeometry([[.04,0],[1.7,0],[2.0,.18],[1.9,.45],[1.25,.75],[.03,.95]].map(p=>new THREE.Vector2(...p)),12)
 const jointGeo=new THREE.IcosahedronGeometry(1,2),legs=[]
 for(const z of [0,-155])for(const side of [-1,1]){
   const upper=mesh(shaft,stone),lower=mesh(shaft,stone),foot=mesh(footGeo,stone),joint=mesh(jointGeo,stone)
   upper.scale.x=upper.scale.z=1.25;lower.scale.x=lower.scale.z=1.02;joint.scale.set(1.6,1.8,1.6)
   legs.push({x:side*12.7,z,phase:(z===0?0:.5)+(side<0?.5:0),last:1,upper,lower,foot,joint,p:new THREE.Vector3(),q:new THREE.Vector3(),r:new THREE.Vector3()})
 }
 // Low soft dust volumes sit at the actual planted contact point, not on the moving city.
 const dustGeo=new THREE.SphereGeometry(1,20,14),dusts=[]
 for(let i=0;i<2;i++){
   const u={uFade:{value:0}}
   const mat=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,toneMapped:false,
     vertexShader:"varying vec3 vP,vN,vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vL=position;gl_Position=projectionMatrix*viewMatrix*w;}",
     fragmentShader:"varying vec3 vP,vN,vL;uniform float uFade;void main(){float f=pow(max(0.,dot(normalize(cameraPosition-vP),normalize(vN))),2.);float wisps=.62+.38*sin(vL.x*8.+sin(vL.z*5.)*2.)*sin(vL.y*6.+vL.z*3.);gl_FragColor=vec4(.235,.188,.136,f*wisps*uFade);}"})
   const o=mesh(dustGeo,mat,scene);o.visible=false;dusts.push(o)
 }
 const UP=new THREE.Vector3(0,1,0),dir=new THREE.Vector3()
 function link(o,a,b){dir.subVectors(b,a);o.scale.y=dir.length();o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(UP,dir.normalize())}
 let distance=760,z=-distance,speed=34,walk=0,drift=0,glow=0,release=false,passed=false,oldRelease=false,gather=0,phaseDust=0,bob=0
 town.position.z=z
 function legsAt(emit){
   for(let i=0;i<legs.length;i++){
     const l=legs[i],p=(walk/48+l.phase)%1,stance=p<.66
     const t=stance?p/.66:(p-.66)/.34
     const footZ=stance?15.84-31.68*t:mix(-15.84,15.84,smooth(0,1,t))
     const height=stance?0:4.6*Math.sin(Math.PI*t)
     const footX=l.x*.82
     l.p.set(l.x,26,l.z);l.q.set(mix(l.x,footX,.45),13+height*.35-bob*.5,l.z+footZ*.52-3.1);l.r.set(footX,height+.75-bob,l.z+footZ)
     link(l.upper,l.p,l.q);link(l.lower,l.q,l.r);l.foot.position.set(footX,height-bob,l.z+footZ);l.foot.scale.set(1.16,1,1.16);l.joint.position.copy(l.q)
     own.uFoot.value[i].set(footX,z+l.z+footZ,height,1)
     if(emit&&stance&&l.last>=.66&&Math.abs(z+l.z+footZ)<42){
       const u=phaseDust++%2?own.uDust1:own.uDust0;u.value.set(footX,z+l.z+footZ,0,1.0)
     }
     l.last=p
   }
 }
 legsAt(false)
 return {scene,eye,
   step({dt,music}){
     dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0))
     const rel=clamp(music?.release),after=clamp(music?.after),g=clamp(music?.gather),level=clamp(music?.level),edge=rel>.12
     if(edge&&!oldRelease&&!passed)release=true;oldRelease=edge
     gather+=(g-gather)*(1-Math.exp(-dt*2.8))
     glow+=(level-glow)*(1-Math.exp(-dt*1.3));drift+=dt
     let wanted=34*(1-.84*gather)
     if(!release&&z>-92)wanted*=1-smooth(-92,-69,z)
     if(release)wanted=Math.max(26+after*4,-z/4.5)
     speed+=(wanted-speed)*(1-Math.exp(-dt*.9))
     let run=speed*dt
     if(!release)run=Math.min(run,Math.max(0,-69-z))
     z+=run;walk+=run;town.position.z=z
     const weight=.42*(.5-.5*Math.cos(walk*4*Math.PI/48))*Math.min(1,speed/14)
     bob+=(weight-bob)*(1-Math.exp(-dt*3.0));town.position.y=bob
     if(z>204)passed=true
     if(passed&&z>320){z=320;town.position.z=z}
     own.uTime.value=drift;own.uGlow.value=glow;own.uDistance.value=Math.max(1,-z);own.uTownZ.value=z
     // The reflected stroke vanishes as the gate approaches, not on a beat.
     own.uMirage.value=smooth(105,220,-z)
     own.uDust0.value.z+=dt;own.uDust1.value.z+=dt;legsAt(!passed)
     for(let i=0;i<2;i++){
       const p=(i?own.uDust1:own.uDust0).value,o=dusts[i],age=p.z
       const fade=smooth(0,.42,age)*(1-smooth(1.4,4.9,age))*p.w*.37
       o.visible=fade>.001;o.material.uniforms.uFade.value=fade
       if(o.visible){o.position.set(p.x+age*.42,.55+age*.16,p.y-age*.58);o.scale.set(2.2+age*1.65,.75+age*.18,1.9+age*1.55)}
     }
   },
   resize(w,h){eye.aspect=Math.max(1,w)/Math.max(1,h);eye.updateProjectionMatrix();own.uAspect.value=eye.aspect},
   dispose(){for(const g of ownedGeo)g.dispose();for(const m of ownedMat)m.dispose();scene.remove(town);scene.remove(sky);scene.remove(ground);scene.remove(dunes);for(const o of dusts)scene.remove(o)}
 }
}
