// The nave: every shadow (including the swimmer's) is a real ray obstruction.
export const about = {name: "cathedral", says: "an immense shadow passes and the drowned nave fills with gold"}
const VERT = `varying vec2 vUV; void main(){vUV=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.);}`
const WORLD = `
varying vec2 vUV;
uniform vec3 uEye,uLook,uRight,uUp,uSwimmer;
uniform float uAspect,uOpen,uBreath,uTime,uSeed;
const float FAR=112.;
const vec3 SUN=vec3(.8,8.5,-76.);
vec3 ray(vec2 uv){vec2 q=(uv*2.-1.)*vec2(uAspect,1.)*.4663;return normalize(uLook+uRight*q.x+uUp*q.y);}
// Finite upright cylinders, exact ray entry including caps. All distances in tens of metres.
float column(vec3 o,vec3 d,vec2 c,float r){
 vec2 q=o.xz-c; float a=dot(d.xz,d.xz), b=dot(q,d.xz), h=b*b-a*(dot(q,q)-r*r), t=FAR;
 if(h>=0. && a>1e-7){float s=sqrt(max(h,0.)); float k=(-b-s)/a; float y=o.y+k*d.y;
 if(k>.012&&y>=-15.&&y<=31.)t=k;
 k=(-b+s)/a;y=o.y+k*d.y;if(k>.012&&y>=-15.&&y<=31.)t=min(t,k);}
 if(abs(d.y)>1e-6){float k=(-15.-o.y)/d.y;vec2 p=q+k*d.xz;if(k>.012&&dot(p,p)<=r*r)t=min(t,k);
 k=(31.-o.y)/d.y;p=q+k*d.xz;if(k>.012&&dot(p,p)<=r*r)t=min(t,k);}
 return t;
}
vec2 center(int i){float n=float(i/2);float side=mod(float(i),2.)<.5?-1.:1.;return vec2(side*(4.7+.35*sin(n*2.+uSeed)), -15.-n*13.);}
float radius(int i){return 1.45+.14*sin(float(i)*2.7+uSeed)+.055*uBreath*sin(float(i)+uTime*.70);}
// An elongated dark living body, passing behind the columns. Both the solid and shadow use this exact ellipsoid.
const vec3 BODY=vec3(10.,5.9,3.7);
float swimmer(vec3 o,vec3 d){vec3 q=(o-uSwimmer)/BODY, v=d/BODY;float a=dot(v,v),b=dot(q,v),h=b*b-a*(dot(q,q)-1.);if(h<0.)return FAR;float s=sqrt(max(h,0.));float k=(-b-s)/a;if(k<.012)k=(-b+s)/a;return k>.012?k:FAR;}
// Return the nearest obstruction and surface identity. The distant water is not a wall.
vec2 world(vec3 o,vec3 d){vec2 hit=vec2(FAR,-1.);for(int i=0;i<10;i++){float k=column(o,d,center(i),radius(i));if(k<hit.x)hit=vec2(k,float(i));}
 float k=swimmer(o,d);if(k<hit.x)hit=vec2(k,10.);
 if(d.y<-.00001){k=(-15.-o.y)/d.y;if(k>.012&&k<hit.x)hit=vec2(k,11.);}
 return hit;
}
// A ray from the sample to the only sun. Binary geometric occlusion, never a painted shaft.
float sunVisible(vec3 p){vec3 delta=SUN-p;float len=length(delta);vec3 d=delta/max(len,.0001);vec3 o=p+d*.022;
 if(swimmer(o,d)<len-.08)return 0.;for(int i=0;i<10;i++){if(column(o,d,center(i),radius(i))<len-.08)return 0.;}return 1.;}
vec3 sunLight(vec3 p){vec3 a=p-SUN;float axial=max(a.z,1.);float az=abs(a.x/axial+.020);float slit=1.-smoothstep(.012,.029,az);float fan=1.-smoothstep(.31,.53,az);
 float aperture=mix(slit,fan,uOpen);float r=length(a);float power=(.36+.64*uOpen)*aperture/(1.+r*r*.00019);
 return vec3(2.2,1.24,.42)*power;
}
vec3 normalAt(vec3 p,float id){if(id>10.5)return vec3(0.,1.,0.);if(id>9.5)return normalize((p-uSwimmer)/(BODY*BODY));vec2 q=p.xz-center(int(id));if(abs(p.y+15.)<.008)return vec3(0.,-1.,0.);if(abs(p.y-31.)<.008)return vec3(0.,1.,0.);return normalize(vec3(q.x,0.,q.y));}
vec3 surface(vec3 o,vec3 d,vec2 hit){vec3 abyss=vec3(.003,.009,.023);vec3 toSun=SUN-o;float ts=dot(toSun,d);float rim=length(toSun-ts*d);if(hit.y<-.5){float core=ts>0.?1.-smoothstep(.45,.68,rim):0.;float corona=ts>0.?exp(-rim*.68):0.;return abyss+vec3(4.1,2.5,1.08)*core*(.12+.88*uOpen)+vec3(.28,.14,.045)*corona*(.24+.76*uOpen);}
 vec3 p=o+d*hit.x,n=normalAt(p,hit.y);vec3 l=normalize(SUN-p);float light=sunVisible(p+n*.035)*max(0.,dot(n,l));float grain=.5, seam=0.;vec3 pigment=vec3(.065,.12,.17);
 if(hit.y<9.5){vec2 q=p.xz-center(int(hit.y));float theta=atan(q.y,q.x);float ribbon=theta*7.+.32*sin(p.y*.46+theta*3.)+.09*sin(p.y*1.9);grain=.50+.27*cos(ribbon)+.12*cos(theta*19.+p.y*.14);seam=pow(max(.5+.5*cos(ribbon),0.),9.)*(.5+.5*sin(p.y*.32-uTime*.18));pigment=mix(vec3(.06,.12,.15),vec3(.17,.19,.19),grain);}
 else if(hit.y<10.5){vec3 q=(p-uSwimmer)/BODY;grain=.55+.15*cos(q.x*29.+q.y*7.)+.1*cos(q.z*19.);pigment=vec3(.045,.075,.096)*grain;}
 else{grain=.6+.21*cos(p.x*.8+.2*sin(p.z*.2));pigment=vec3(.065,.11,.13)*grain;}
 float edge=pow(clamp(1.-abs(dot(n,d)),0.,1.),2.);return abyss+pigment*(vec3(.065)+.8*light*sunLight(p))+vec3(.018,.036,.054)*edge+vec3(.014,.037,.05)*seam;
}`
const FOG = `
uniform sampler2D uNoise;uniform vec2 uSize;
void main(){vec3 d=ray(vUV);float dist=world(uEye,d).x;float ds=dist/float(STEPS);float j=texture2D(uNoise,(mod(floor(vUV*uSize),16.)+.5)/16.).r;vec3 fog=vec3(0.);float tr=1.;
 for(int i=0;i<STEPS;i++){float at=ds*(float(i)+.15+.7*j);vec3 p=uEye+d*at;float density=.015*(.74+.26*exp(-abs(p.y+3.)*.075));float take=1.-exp(-density*ds);
 vec3 L=normalize(SUN-p);float phase=.28+.72*pow(clamp(.5+.5*dot(d,L),0.,1.),4.);vec3 beam=sunLight(p)*sunVisible(p)*phase;
 fog+=tr*take*(vec3(.011,.025,.054)+beam*(.31+.65*uOpen));tr*=1.-take;}
 gl_FragColor=vec4(fog,dist/FAR);
}`
const FINAL = `
uniform sampler2D uFog;uniform vec2 uSize;
vec3 fogAt(vec2 uv,float dist){vec2 q=uv*uSize-.5;vec2 a=floor(q), f=fract(q);vec3 c=vec3(0.);float total=0.;
 for(int i=0;i<4;i++){vec2 k=vec2(float(i-2*(i/2)),float(i/2));vec2 w=mix(1.-f,f,k);vec4 s=texture2D(uFog,(clamp(a+k,vec2(0.),uSize-1.)+.5)/uSize);float a0=w.x*w.y*exp(-abs(s.a-dist/FAR)*42.);c+=s.rgb*a0;total+=a0;}
 return total>1e-6?c/total: texture2D(uFog,uv).rgb;
}
void main(){vec3 d=ray(vUV);vec2 h=world(uEye,d);float tr=exp(-h.x*.012);gl_FragColor=vec4(surface(uEye,d,h)*tr+fogAt(vUV,h.x),1.);}
`
// Ranked, toroidal farthest-neighbour placement. Fixed in screen space, not temporal white noise.
function noiseTexture(THREE,seed){const N=16,A=N*N,dist=new Float32Array(A).fill(Infinity),used=new Uint8Array(A),out=new Uint8Array(A);let p=((seed|0)%A+A)%A;for(let i=0;i<A;i++){used[p]=1;out[p]=i;let next=0,best=-1;for(let k=0;k<A;k++){if(used[k])continue;let dx=Math.abs(k%N-p%N),dy=Math.abs((k/N|0)-(p/N|0));dx=Math.min(dx,N-dx);dy=Math.min(dy,N-dy);dist[k]=Math.min(dist[k],dx*dx+dy*dy);const v=dist[k]+.0001*((k*73+seed*19)&255);if(v>best){best=v;next=k}}p=next}const x=new THREE.DataTexture(out,N,N,THREE.RedFormat,THREE.UnsignedByteType);x.minFilter=x.magFilter=THREE.NearestFilter;x.generateMipmaps=false;x.needsUpdate=true;return x}
export function create({THREE,renderer,quality,seed,width,height}){
 const scene=new THREE.Scene(),fogScene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(50,width/height,.05,400),quad=new THREE.PlaneGeometry(2,2),noise=noiseTexture(THREE,seed);
 const u={uEye:{value:new THREE.Vector3(0,-2.6,24)},uLook:{value:new THREE.Vector3(0,.105,-1).normalize()},uRight:{value:new THREE.Vector3(1,0,0)},uUp:{value:new THREE.Vector3(0,1,.105).normalize()},uSwimmer:{value:new THREE.Vector3(18,8,-51)},uAspect:{value:width/height},uOpen:{value:0},uBreath:{value:0},uTime:{value:0},uSeed:{value:((seed%997)+997)%997*.037},uNoise:{value:noise},uSize:{value:new THREE.Vector2()},uFog:{value:null}};
 const detail=Number.isFinite(quality?.detail)?Math.max(.45,Math.min(1,quality.detail)):1,scale=.5*detail,steps=detail>.8?20:14;
 const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false});u.uFog.value=target.texture;
 const make=(world,frag,defs)=>new THREE.ShaderMaterial({uniforms:u,defines:defs,vertexShader:VERT,fragmentShader:world+frag,depthTest:false,depthWrite:false,toneMapped:false});
 const fog=make(WORLD,FOG,{STEPS:steps}),final=make(WORLD,FINAL,{}),fm=new THREE.Mesh(quad,fog),fm2=new THREE.Mesh(quad,final);fm.frustumCulled=fm2.frustumCulled=false;fogScene.add(fm);scene.add(fm2);
 const up=new THREE.Vector3(0,1,0);let open=0,gather=0,breath=0,travel=0,x=18,clock=0;
 const val=x=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0, ease=(x,y,h,k)=>x+(y-x)*(1-Math.exp(-h*k));
 function resize(w,h){w=Math.max(1,w);h=Math.max(1,h);u.uAspect.value=w/h;eye.aspect=w/h;eye.updateProjectionMatrix();const fw=Math.max(1,Math.ceil(w*scale)),fh=Math.max(1,Math.ceil(h*scale));target.setSize(fw,fh);u.uSize.value.set(fw,fh)}
 resize(width,height);
 return {scene,eye,resize,
  step({dt,music}){const h=Number.isFinite(dt)?Math.min(.1,Math.max(0,dt)):0,m=music||{};clock+=h;open=ease(open,val(m.after),h,.9);gather=ease(gather,Math.max(val(m.gather),val(m.build)*.76),h,.8);breath=ease(breath,Math.max(val(m.low)*.35,val(m.hitKick)*.7),h,2.2);
   x=ease(x,18-18*gather-45*open,h,.66);travel=Math.min(25,travel+h*(.38+.5*open));u.uEye.value.set(.6*Math.sin(clock*.055),-2.6+.7*Math.sin(clock*.06),24-travel);u.uLook.value.set(-u.uEye.value.x*.012,.105+.025*gather,-1).normalize();u.uRight.value.crossVectors(u.uLook.value,up).normalize();u.uUp.value.crossVectors(u.uRight.value,u.uLook.value).normalize();u.uSwimmer.value.set(x,8.3+.6*Math.sin(clock*.14),-52);u.uOpen.value=open;u.uBreath.value=breath;u.uTime.value=clock;
  },draw(){const old=renderer.getRenderTarget();try{renderer.setRenderTarget(target);renderer.render(fogScene,eye)}finally{renderer.setRenderTarget(old)}},dispose(){quad.dispose();fog.dispose();final.dispose();noise.dispose();target.dispose()}
 }
}
