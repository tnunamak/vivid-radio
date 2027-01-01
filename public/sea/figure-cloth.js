import {follow, publish, under} from "./figure-parts.js"
// The ground that lies over the sleeper, and what all of the being is made of.
const HASH = "float hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z);}\n"
// In the corners' own order: r here, g one along x, b one along y, a both.
const COMPUTED = HASH + /* glsl */`float noise3(vec3 p){vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`
// The same numbers for the shading, which asks for noise some thirty times a point: read from a table, eight corners in two looks instead of eight sums.
const N = 64
export function cellTable(THREE) {
  const fract = x => x - Math.floor(x), one = new Uint8Array(N ** 3), four = new Uint8Array(N ** 3 * 4), wrap = x => x & N - 1
  for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, n++) { const a = fract((x - N / 2) * .1031), b = fract((y - N / 2) * .1030), c = fract((z - N / 2) * .0973), d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33); one[n] = Math.round(fract((a + b + 2 * d) * (c + d)) * 255) }
  for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) four[n++] = one[(z * N + wrap(y + j)) * N + wrap(x + i)]
  const t = new THREE.Data3DTexture(four, N, N, N); t.format = THREE.RGBAFormat; t.unpackAlignment = 1; t.needsUpdate = true; return t
}
const READ = HASH + /* glsl */`
precision highp sampler3D; uniform sampler3D uCells3;
void corners(vec3 i,out vec4 a,out vec4 b){ivec3 c=ivec3(i)+${N / 2}; a=texelFetch(uCells3,c&${N - 1},0); c.z++; b=texelFetch(uCells3,c&${N - 1},0);}
float noise3(vec3 p){vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec4 a,b; corners(i,a,b); a=mix(a,b,f.z); a.xy=mix(a.xy,a.zw,f.y); return mix(a.x,a.y,f.x);}
`
const NOISE = /* glsl */`
uniform float uLift,uFade,uAside; uniform float uSize,uBreath,uHeart1,uOpen1,uGiftGlow,uRun; uniform vec2 uBloom; uniform vec3 uGift; uniform mat3 uTo,uOwn,uRotOwn; uniform mat4 uRootI;
const vec3 HEART=vec3(-1.55,-1.95,-1.05),KEY=vec3(.757,.547,.357),PALM=vec3(1.35,-1.05,.55); // where its own light comes from, low over the brow
float relief(vec3 d){float a=noise3(d*2.3+4.),b=noise3(d*5.1),c=noise3(d*12.); return .055*smoothstep(.40,.62,a)+.035*b*b+.008*c;}
`
export const CLOTH = COMPUTED + NOISE + /* glsl */`
vec2 where; // threads run by this: units around and along the sheet
float crease(float x){float s=sin(x); return sqrt(s*s+.07)*.98;} // round ridges with tight valleys between them
vec2 clothXY(vec2 uv){vec2 p=(uv-.5)*2.; p*=.80+.30*dot(p,p); return p*3.45+vec2(.10,-1.20);}
// c: how far to the rent, how far out, fold depth. In its own space the face looks along +z, and that is nearly up.
vec3 sheet(float u,float v,int part,float t,out vec4 c){
  vec2 p=clothXY(vec2(u,v)),o=(p-vec2(.10,-1.20))/3.45; float far=length(o);
  if(part==1){ float n=noise3(vec3(p*1.1,2.)),m=noise3(vec3(p*2.9,7.)); where=p; c=vec4(1.,far,.5+n*.5,0.); return vec3(p*(.97-.10*far),-1.95+1.55*far*far*far+.35*(n-.5)+.12*(m-.5)); }
  float s1=noise3(vec3(p*.75,1.+t*.004))-.5,s2=noise3(vec3(p*1.7,5.))-.5;
  // round the face it lies like a hood of hills, deeper over the cheek it sleeps on
  vec2 q=(p-vec2(.06,-.13))/vec2(.545,.86); float E=length(q)+.20*s2*smoothstep(-.3,.9,-q.x)+.06*sin(atan(q.x,q.y)*5.+1.),ring=.15+.34*smoothstep(-.1,.75,p.y)+.12*smoothstep(-.6,-1.1,p.y)-.05*q.x;
  // long ridges lie across the sleeper like dunes; they gather nowhere, or the ground would turn into a garment
  vec2 w=p-vec2(.25,-.75); float r=length(w),g=p.x*.88-p.y*.47,x=(p.y*.88+p.x*.47)*1.75+3.4*s1+.75*sin(g*1.15+.6);
  float f1=crease(x*1.55+1.2*s2),f2=crease(x*2.9+g*.6+2.6*s2),f3=crease(x*7.1-g*1.1+4.*s2),calm=smoothstep(1.02,1.7,E),f=.60*f1+mix(.24,.27*f2*(.5+f1*.6)+.13*f3,calm);
  float hill=.34*exp(-dot((p-vec2(-.1,-2.5))*vec2(.62,.50),(p-vec2(-.1,-2.5))*vec2(.62,.50)))+.20*exp(-dot((p-vec2(1.3,-1.35))*1.5,(p-vec2(1.3,-1.35))*1.5))-.085*r*r+.55*s1*smoothstep(.8,2.2,r);
  float z=mix(ring,.02+hill,smoothstep(1.,2.3,E))+(f-.55)*mix(.13,.62,smoothstep(.9,2.6,r))*(1.-.45*smoothstep(1.5,1.,E));
  vec2 b=p-vec2(1.62,-1.72); float sink=exp(-dot(b,b)*2.2); z=mix(z,min(z,.10),sink*.9);                // the hand has pressed a hollow for itself
  vec2 k=p-vec2(-1.55,-2.0); k=vec2(k.x*.88+k.y*.47,k.y*.88-k.x*.47)/vec2(.40,.84); float R=length(k)-.34*s2-.10*sin(atan(k.x,k.y)*7.),hole=(R-1.)*.42; z+=.09*exp(-max(hole,0.)*7.); // a long rent, its lips turned up
  z=mix(-.75,z,smoothstep(.84,1.04,E));
  where=p; c=vec4(hole,far,mix(f,1.,.35*smoothstep(1.4,1.,E))*smoothstep(.84,1.02,E),0.); return vec3(p,z);
}
vec3 sheetNormal(float u,float v,int part,float t){
  vec4 q; const float e=.0046;
  vec3 a=sheet(u+e,v,part,t,q)-sheet(u-e,v,part,t,q),b=sheet(u,min(v+e,1.),part,t,q)-sheet(u,max(v-e,0.),part,t,q);
  vec3 n=cross(b,a); return dot(n,n)>1e-16?normalize(n):vec3(0.,1.,0.);
}
`
// The breath and the heart are not kept in the corners: they move with the song, in every picture (figure-place.js).
export const CLOTH_CORNERS = /* glsl */`
float swell(vec2 p){p-=vec2(0.,-2.3); return uBreath*exp(-dot(p,p)*.35);}
vec3 leaning(vec3 n,vec2 p){n.xy+=n.z*.7*(p-vec2(0.,-2.3))*swell(p); return normalize(n);} // the surface leans as the ground rises
#ifdef CLOTH_CACHED
uniform highp sampler2D uClothShape,uClothNormal,uClothShapeNext,uClothNormalNext;
uniform float uClothMix;
ivec2 clothCorner(){int w=textureSize(uClothShape,0).x; return ivec2(gl_VertexID%w,gl_VertexID/w);}
vec3 drawSheet(float u,float v,int part,out vec4 c){
  ivec2 at=clothCorner(); vec4 s=texelFetch(uClothShape,at,0);
  if(part==0)s=mix(s,texelFetch(uClothShapeNext,at,0),uClothMix);
  c=vec4(s.yzw,0.); where=clothXY(vec2(u,v));
  return part==1?vec3(where*(.97-.10*c.y),s.x):vec3(where,s.x+swell(where));
}
vec3 drawSheetNormal(float u,float v,int part){
  ivec2 at=clothCorner(); vec3 n=texelFetch(uClothNormal,at,0).xyz;
  return part==1?n:leaning(mix(n,texelFetch(uClothNormalNext,at,0).xyz,uClothMix),clothXY(vec2(u,v)));
}
#else
vec3 drawSheet(float u,float v,int part,out vec4 c){vec3 p=sheet(u,v,part,uTime,c); if(part==0)p.z+=swell(p.xy); return p;}
vec3 drawSheetNormal(float u,float v,int part){vec3 n=sheetNormal(u,v,part,uTime); return part==0?leaning(n,clothXY(vec2(u,v))):n;}
#endif
`

// One texel per corner of the grid actually drawn. The depth, whole surface and translucent edge
// must read exactly the same height, or a seam opens where two folds cross.
const CLOTH_TICKS = 8 // the folds drift in minutes
export function clothCorners({THREE, renderer, camera, early}) {
  if (!renderer.extensions.has("EXT_color_buffer_float")) return null
  const targets = new Map(), uniforms = {uClothTime: {value: 0}, uGrid: {value: new THREE.Vector2()}, uClothPart: {value: 0}}
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms,
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: "uniform float uClothTime;\n" + CLOTH + /* glsl */`
uniform vec2 uGrid; uniform int uClothPart;
layout(location=0) out vec4 shape; layout(location=1) out vec4 normal;
void main(){
  vec2 uv=floor(gl_FragCoord.xy)/uGrid; uv.y=1.-uv.y;
  vec4 c; vec3 p=sheet(uv.x,uv.y,uClothPart,uClothTime,c);
  shape=vec4(p.z,c.xyz); normal=vec4(sheetNormal(uv.x,uv.y,uClothPart,uClothTime),0.);
}`})
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const make = (w, h) => new THREE.WebGLMultipleRenderTargets(w, h, 2, {type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter})
  const warm = make(1, 1)
  early?.push([quad, camera, warm])
  const reset = () => { for (const pair of targets.values()) for (const sample of pair) sample.tick = -Infinity }
  renderer.domElement.addEventListener("webglcontextrestored", reset)
  const fill = (sample, tick, part, w, h) => {
    if (sample.tick === tick) return
    const t = tick / 60
    uniforms.uClothTime.value = t
    uniforms.uGrid.value.set(w, h); uniforms.uClothPart.value = part
    const before = renderer.getRenderTarget()
    renderer.setRenderTarget(sample.target); renderer.render(quad, camera); renderer.setRenderTarget(before)
    sample.tick = tick
  }
  return {
    use(mesh, part, n) {
      if (!mesh.visible) return
      const geo = mesh.geometry.userData.source ?? mesh.geometry, {widthSegments: w, heightSegments: h} = geo.parameters
      let pair = targets.get(geo)
      if (!pair) {
        pair = Array.from({length: part === 1 ? 1 : 2}, () => ({target: make(w + 1, h + 1), tick: -Infinity}))
        targets.set(geo, pair)
      }
      // Different grids refresh on different pictures when both sides of the sleeper are in sight.
      const phase = w % CLOTH_TICKS, span = Math.floor((n + phase) / CLOTH_TICKS), tick = part === 1 ? 0 : span * CLOTH_TICKS - phase
      const a = pair[part === 1 ? 0 : span % 2], b = pair[1 - span % 2]
      fill(a, tick, part, w, h)
      if (part === 0) fill(b, tick + CLOTH_TICKS, part, w, h)
      const u = mesh.material.uniforms
      u.uClothShape.value = a.target.texture[0]; u.uClothNormal.value = a.target.texture[1]
      if (part === 0) {
        u.uClothShapeNext.value = b.target.texture[0]; u.uClothNormalNext.value = b.target.texture[1]
        u.uClothMix.value = (n - tick) / CLOTH_TICKS
      }
    },
    dispose() { renderer.domElement.removeEventListener("webglcontextrestored", reset); for (const pair of targets.values()) for (const {target} of pair) target.dispose(); warm.dispose(); quad.geometry.dispose(); material.dispose() },
  }
}
export const LOOK = READ + NOISE + /* glsl */`
// Something this large is seen from far, so its own light carries: haze takes it at a quarter of the usual rate.
vec3 farFog(vec3 col,vec3 p){vec3 d=p-cameraPosition; float L=length(d); return max(col,0.)*exp(-(uAbsorb*.11+uHaze*.10)*L)*(1.+.004*L)+seaScatter(d/max(L,1e-4))*(1.-exp(-uHaze*L*mix(.10,.055,uPale)));}
// Stars in families, of every size, at three depths, so the night slides behind its own nearer stars as one moves.
vec3 starsAt(vec3 d,float n,float px,float crowd){vec3 p=d*n,i=floor(p),o=vec3(0.);
  for(int x=0;x<8;x++){vec3 c=i+vec3(x&1,(x>>1)&1,(x>>2)&1)-step(fract(p),vec3(.5)); float k=hash3(c+31.7); if(k<crowd)continue; k=(k-crowd)/(1.-crowd);
    vec3 at=normalize(c+.05+.9*vec3(hash3(c+1.3),hash3(c+5.1),hash3(c+9.7))); float big=k*k*k*k*k,own=.0008+.0017*big,s=max(own,px),r=length(d-at)/s; if(r>7.)continue;
    o+=mix(vec3(1.,.72,.42),vec3(.62,.80,1.),hash3(c+2.9))*(exp(-r*r)*(.5+5.*big)+big*.10/(1.+r*r))*min(1.,own*own*2./(s*s));}
  return o;}
vec3 night(vec3 d,vec3 h){
  float px=length(fwidth(d))*.7; vec3 a=normalize(d+h*.10),b=normalize(d+h*.22);
  float lane=exp(-pow(abs(dot(d,normalize(vec3(.55,.62,.2)))+.22*(noise3(d*2.6)-.5))*3.4,2.)),knot=noise3(d*5.+3.),dust=noise3(d*11.+7.)*.6+noise3(d*23.)*.4,crowd=lane*.7+.6*knot*knot;
  vec3 c=vec3(.006,.010,.045)+mix(vec3(.05,.10,.42),vec3(.62,.26,.30),smoothstep(.35,.95,lane*knot*1.6))*lane*smoothstep(.75,.25,dust)*(.25+knot)*.75;
  return c+starsAt(d,46.,px,mix(.995,.45,clamp(crowd,0.,1.)))+starsAt(a,21.,px,mix(.99,.72,clamp(crowd*.9,0.,1.)))*1.4+starsAt(b,8.,px,.86)*1.6;}
// Light from the world in the palm, and from the one inside the garment. h and n in the being's own space.
vec3 gifts(vec3 h,vec3 n,float wrap){vec3 a=uGift-h; float r=dot(a,a); vec3 c=vec3(2.5,1.30,.55)*uGiftGlow*max((dot(n,a)/sqrt(r)+wrap)/(1.+wrap),0.)/(.55+r*.62);
  vec3 b=HEART-h; r=dot(b,b); return c+vec3(2.8,.75,.5)*uHeart1*(.35+uLife)*max((dot(n,b)/sqrt(r)+wrap)/(1.+wrap),0.)/(.4+r*.75);}
vec4 slope3(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f); // noise and its slope for the price of one
  vec4 A,B; corners(i,A,B); float a=A.x,b=A.y,c=A.z,d=A.w,e=B.x,g=B.y,h=B.z,k=B.w;
  float k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+h,k6=a-b-e+g,k7=-a+b+c-d+e-g-h+k;
  return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y));}
vec3 hash33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx);}
vec4 cells(vec3 p,out vec3 way){vec3 i=floor(p),f=p-i,a=vec3(0.),b=vec3(0.),ia=vec3(0.); float da=9.,db=9.; // how far to the border between two cells, the way there, the cell's own number
  for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 g=vec3(x,y,z),r=g+.1+.8*hash33(i+g)-f; float d=dot(r,r); if(d<da){db=da; b=a; da=d; a=r; ia=i+g;}else if(d<db){db=d; b=r;}}
  way=normalize(b-a); return vec4(dot(.5*(a+b),way),hash3(ia+4.4),da,db);}
vec4 cells2(vec2 p,out vec2 way){vec2 i=floor(p),f=p-i,a=vec2(0.),b=vec2(0.),ia=vec2(0.); float da=9.,db=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),r=g+.12+.76*hash33(vec3(i+g,3.)).xy-f; float d=dot(r,r); if(d<da){db=da; b=a; da=d; a=r; ia=i+g;}else if(d<db){db=d; b=r;}}
  way=normalize(b-a); return vec4(dot(.5*(a+b),way),hash3(vec3(ia,4.4)),da,db);}
vec3 bump(vec3 N,vec3 p,float s,float k){return normalize(N-k*slope3(p*s).yzw);}
// Gardens settle on whatever faces the light: woods the size of moss. x how much, yzw their colour.
vec4 growth(vec3 q,vec3 N,float L,out vec3 Ng){
  Ng=N; float up=dot(N,uSun); if(up<-.05)return vec4(0.);
  vec4 b=slope3(q*.40),c=slope3(q*1.5); float m=smoothstep(.60,.74,.40*smoothstep(.0,.9,up)+.36*noise3(q*.13+9.)+.18*b.x+.14*c.x); if(m<.01)return vec4(0.);
  float fine=smoothstep(60.,20.,L); vec3 g=c.yzw*.55; float leaf=.5; if(fine>0.){vec4 d=slope3(q*5.); g+=d.yzw*.40*fine; leaf=mix(.5,d.x,fine);}
  Ng=normalize(N-(g-N*dot(g,N))); float crown=smoothstep(.35,.75,c.x*.7+leaf*.3);
  vec3 col=mix(vec3(.012,.07,.13),mix(vec3(.03,.20,.27),vec3(.06,.34,.34),smoothstep(.3,.8,b.x)),crown);
  return vec4(m,col);}
// Small lights that grow in families over everything the being is made of. From afar a bloom, close by single lamps.
vec3 lamps(vec3 p,float L,float amount,vec3 tint){
  float near=smoothstep(60.,12.,L); vec3 o=vec3(0.); 
  float field=smoothstep(.52,.78,noise3(p*.21+3.)*.65+noise3(p*.55)*.35)*amount; if(field<.01)return o;
  vec3 q=p*1.35,i=floor(q),f=fract(q); float b=0.; for(int x=0;x<8;x++){vec3 c=vec3(x&1,(x>>1)&1,(x>>2)&1)-step(f,vec3(.5)); vec3 k=i+c; float h=hash3(k); vec3 at=c+.25+.5*vec3(h,hash3(k+3.1),hash3(k+7.7)); float r=length(f-at)/(.05+.13*h); b+=exp(-r*r*2.)*(.4+h);}
  return tint*field*mix(.10,b*1.5+.03,near)*(.25+1.1*uLife);
}
// The shared light, with the rippling net held back: on something this large it would look like a picture thrown on it.
#define SHADOW(x) mix(.30,1.,x)
vec3 mass=vec3(0.); // which way this part of the whole body faces, under its folds. Zero = as the surface does
mediump vec3 lit(mediump vec3 alb,vec3 N,vec3 V,vec3 p,mediump float thin,mediump float ao){
  mediump vec3 lamp=seaLamp(p,N)*mix(.4,1.,ao); // the lead's light, as on everything else
  mediump float day=smoothstep(0.,.9,uLife),nl=dot(N,uSun),far=smoothstep(18.,75.,distance(p,cameraPosition)),toward=max(.5-.5*dot(V,uSun),0.); mediump vec3 sun=mix(uMoonColor,uSunColor,day)*exp(-uSunAbsorb*16.)*mix(1.,caustic(p*.35),.22)*.63*SHADOW(seaShade(p,N));
  // One side of it is lit and the other is given to the dark. Without that a thing this large is only a pale shape in haze.
  vec3 nl3=N*uTo; if(dot(mass,mass)>0.)nl3=normalize(nl3*.55+mass); mediump float side=dot(nl3,KEY),given=mix(1.,mix(.07,1.,smoothstep(-.50,.55,side)),.55+.45*far),edge=pow(1.-abs(dot(N,V)),2.2)*smoothstep(-.05,.6,side);
  mediump float front=max((nl+.3)/1.3,0.); front*=front*1.25; mediump vec3 sky=.46*mix(mix(uNightMid*1.6,uNightShallow*1.5,nl*.5+.5),mix(vec3(.06,.07,.22),vec3(.16,.40,.58),nl*.5+.5),day);
  
  return alb*(sun*front*mix(1.,ao,.6)*mix(.45,1.,given)*(1.+.35*far)+sky*ao*given)+(alb+.18)*lamp+(alb*.75+.05)*sun*edge*(.6+1.3*far)*mix(.4,1.,ao)+alb*sun*max(side,0.)*max(side,0.)*(.25+.65*far)*ao+alb*sqrt(max(alb,0.))*thin*sun*(max(-nl,0.)*.8+.12)*(.35+1.4*toward*toward)*mix(.35,1.,given);}
// It is a thin land wrapped round a night. Face, hand and folds are all the same ground.
// How much of the being is there at all: the rest is weather. l is the part's own space, h the whole being's.
float along=0.; // how far out toward its edges
float there(vec3 l,vec3 h,float L){
#if PART<2
  if(along<.42)return 1.; float n=noise3(h*1.1+vec3(uTime*.013,0.,uTime*.02)),m=noise3(h*2.7-vec3(0.,uTime*.02,0.)),w=(n*.65+m*.35-.5)*2.;
#endif
#if PART==8
  float k=smoothstep(-.42,-.12,l.z+.35*smoothstep(-.2,-.6,l.y))*smoothstep(-.18,.02,h.z);
#elif PART==9
  float k=smoothstep(-1.05,-.45,l.y)*smoothstep(.0,.16,h.z);
#else
#if PART==1
  float k=smoothstep(.80,.50,along+w*.12)*smoothstep(2.0,1.35,length(h.xy-vec2(-1.55,-1.95))+w*.15); // there is night only under the rent
#else
  float k=smoothstep(.90,.79,along+w*.30)*smoothstep(1.04,.94,along); // a torn edge, not a slow fade: whole cloth never lets the far wall through
#endif
#endif
  return k; }
// Lights of those who live in its creases. From afar a faint river, close by single windows.
vec3 windows(vec3 q,vec3 n,float amount,float L){
  if(amount<.02)return vec3(0.); vec3 o=vec3(0.); float px=L*.0008;
  for(int s=0;s<2;s++){ float size=s==0?.85:2.3; vec3 p=q/size+float(s)*7.,i=floor(p),f=p-i; float r0=max((s==0?.030:.060),px),dim=min(1.,(s==0?.030:.060)/r0*1.7);
    for(int x=0;x<8;x++){vec3 g=vec3(x&1,(x>>1)&1,(x>>2)&1)-step(f,vec3(.5)),k=hash33(i+g+3.); if(k.z>amount)continue; vec3 e=g+.2+.6*hash33(i+g+11.)-f; float off=dot(e,n); if(abs(off)>.5)continue; float d=length(e-n*off)*size/r0; o+=mix(vec3(1.,.50,.16),vec3(1.,.82,.52),k.x)*(exp(-d*d)*2.6+.10/(1.+d*d*.35))*dim*(.6+.4*sin(uTime*(.3+k.y)+k.x*40.)); } }
  return o; }
vec4 land(vec3 P,vec3 l,vec3 h,vec3 N,vec3 V,float L,float ao,float thin){
#if PART>7
  vec3 NL=N*uOwn;
#else
  vec3 NL=N*uTo;
#endif
  vec3 nh=normalize(N*uTo),q=l*uSize; float near=smoothstep(75.,18.,L),close=smoothstep(22.,5.,L),keep=there(l,h,L); if(keep*uFade<.004)discard; vec3 N0=N;
  // hills, gullies between them, and grain
  vec4 a=slope3(l*2.3+7.),b=slope3(q*.42+a.yzw*.25),c=slope3(q*vec3(1.3,1.0,1.3)+b.yzw*.5); float ridge=1.-abs(2.*b.x-1.),gully=1.-abs(2.*c.x-1.);
  vec3 g=a.yzw*.05-b.yzw*sign(b.x-.5)*.10-c.yzw*sign(c.x-.5)*.13*near; float fine=.5;
#ifndef PHONE
  if(close>0.){vec4 d=slope3(q*4.7+c.yzw*.4),e=slope3(q.zxy*13.+d.yzw*.5); g+=(-d.yzw*sign(d.x-.5)*.13+e.yzw*.10*smoothstep(14.,4.,L))*close; fine=mix(.5,d.x*.6+e.x*.4,close);}
#endif
  N=normalize(N-(g-N*dot(g,N)));
  float hollow=1.-ao,river=smoothstep(.13,.0,abs(noise3(l*2.7+a.yzw*.12+3.)-.5))*smoothstep(.35,.65,a.x);
  vec3 skin=mix(vec3(.40,.13,.20),vec3(.82,.38,.24),smoothstep(.25,.75,a.x*.5+b.x*.5)); skin=mix(skin,vec3(.95,.66,.46),.55*smoothstep(.30,.02,hollow)*smoothstep(.35,.7,a.x)); skin=mix(skin,vec3(.10,.08,.36),(PART==8?.55:.9)*smoothstep(.12,.60,hollow)+.25*smoothstep(.55,.8,noise3(l*3.3+31.))); skin*=.70+.35*mix(.5,1.-gully,near)+.35*fine;
  // woods in the lee
  vec3 Ng; vec4 wood=growth(q*.9,N0,L,Ng); float hair=0.;
#if PART==8
  hair=smoothstep(.20,.62,l.y+.22*l.x*l.x*4.+.9*(a.x-.5)+.35*(b.x-.5)); wood.x*=hair*.92; // where the brow ends the land begins: its woods come down over the hairline
#else
  wood.x*=(PART>7?.0:.8)*smoothstep(.05,.30,hollow+.25*(c.x-.5))*smoothstep(.40,.62,b.x+.3*(fine-.5));
#endif
  // Its years are written on it: fine rings follow the form as they do in a petal or a shell, every fifth one stronger. They are drawn
  // to the width of the picture's own points, so the skin holds a clean line however near one comes, and thin out before they crowd.
  float age=dot(l,vec3(.35,1.05,.62))*13.+a.x*7.+b.x*1.6,wide=max(fwidth(age),1e-4),ring=abs(fract(age)-.5)/wide,year=abs(fract(age*.2)-.5)*5./wide,room=smoothstep(.42,.10,wide),line=max(smoothstep(1.25,.35,.5/wide-ring)*.62*room,smoothstep(1.9,.6,2.5/wide-year)*smoothstep(1.6,.4,wide));
  line*=(1.-hair*.7)*(1.-.6*wood.x); float pulse=pow(.5+.5*sin(age*.42-uRun),6.); // it runs on with every kick
  float ahead=(distance(h,PALM)-uBloom.x)*1.5,bloom=uBloom.y*exp(-ahead*ahead); // the light that the opening hand sends out over all of it
  // It feels the lead go by: behind it and under it the skin deepens to night and the rings there wake, so a red bell never swims on red skin.
  vec3 toLead=uHeroPos-cameraPosition; float reach=length(toLead),aside=acos(clamp(dot(-V,toLead/reach),-1.,1.)),feel=max(exp(-pow(aside*reach/2.6,2.))*smoothstep(-.3,1.2,L-reach),exp(-dot(P-uHeroPos,P-uHeroPos)/7.));
  skin=mix(skin,vec3(.05,.07,.34)+skin*vec3(.10,.10,.30),feel*.86);
  skin*=mix(vec3(1.),vec3(.50,.16,.44),line*.80*(1.-feel));
  N=normalize(mix(N,Ng,wood.x*.75)); skin=mix(skin,vec3(.16,.12,.42),hair*.6); skin=mix(skin,wood.yzw*1.35,wood.x);
#if PART==0
  mass=vec3(0.);
#elif PART==8
  mass=normalize(vec3(l.x*1.5,l.y*.35+.1,l.z*.8));
#endif
#ifdef GREY
  return vec4(farFog(vec3(.5)*(max(dot(N0,uSun),0.)*1.4+.25*ao),P),keep*uFade);
#endif
  vec3 col=lit(skin,N,V,P,.25+.7*thin,ao);
  float wake=.30+.70*smoothstep(-.35,.35,sin(h.y*1.3+h.x*.7-uTime*.22))*uLife+.5*uOpen1+1.6*bloom,town=clamp(smoothstep(.10,.42,hollow)*.85*smoothstep(.25,.6,noise3(l*4.1+19.)+.12)+river*.60+hair*.22*smoothstep(.45,.6,b.x),0.,.85)*(1.-wood.x*.5);
  vec3 way=windows(q,normalize(NL),town,L); col+=way*wake*(.30+.75*uLife)*(.8+1.4*smoothstep(30.,90.,L));
  col+=skin*vec3(1.,.45,.18)*town*wake*.16*(.3+uLife);                                             // and their warmth on the walls
  col+=skin*mix(vec3(.10,.10,.30),vec3(.24,.30,.52),uLife)*pow(1.-max(dot(N,V),0.),2.5)*ao*smoothstep(-.5,.5,dot(nh,KEY));
  col+=vec3(1.,.55,.30)*line*(pulse*(.25+1.1*uLow+.9*uOpen1)+.35*smoothstep(.1,.5,hollow)+.8*feel+1.5*bloom)*(.35+.65*uLife); // the song runs along them as light
  col=farFog(col,P); vec3 air=seaScatter(-V)*1.25+uSunColor*.05*uLife;
  // cloud lies in the valleys and wanders over the slopes
  float bank=noise3(h*2.1+vec3(uTime*.02,-uTime*.012,uTime*.015))*.62+noise3(h*5.3-vec3(uTime*.03,0.,uTime*.02))*.38,mist=clamp(smoothstep(.50,.80,bank+.42*smoothstep(.15,.7,hollow))*(PART<2?.42:.12),0.,1.)*smoothstep(5.,30.,L)+(1.-exp(-L*.0035)); mist=mix(mist,1.,uAside*.72); way*=1.-.85*uAside; // while we look at another wonder it goes back into the weather
  return vec4(mix(col,air+way*.25,clamp(max(mist,1.-keep*1.2),0.,1.)),smoothstep(0.,.75,keep)*uFade);
}
float seen(float size,float f){return smoothstep(.6,.18,f/size);} // is a thread of this size wide enough on the screen to draw
// Tissue: veins that part into cells, cords along the fall, a weft across them, hairs on the cords. Returns its slope in metres, h its height 0..1.
vec2 tissue(vec2 m,vec2 f,vec4 k,vec2 way,float big,out float h){
  vec2 g=vec2(0.); h=.5; float fw=max(f.x,f.y);
  float v=exp(-k.x*k.x*90.)*seen(.5,fw)*smoothstep(.13,.03,fw); g+=way*(-180.*k.x)*v*.075/big*-1.; h+=.5*v;                          // veins
  float a=m.x/.24+2.6*noise3(vec3(m.x*.22,m.y*.13,2.))+.5*noise3(vec3(m.x*1.1,m.y*.5,5.)),p=fract(a)-.5,own=hash3(vec3(floor(a),3.,8.)),s=seen(.24,f.x)*(.35+.9*own); g.x+=-8.*p*.022/.24*s; h+=(.22-p*p*1.8)*s; // cords
  float b=m.y/.055+.5*mod(floor(a),2.)+own*3.+.7*noise3(vec3(m*1.7,9.)),r=fract(b)-.5; s=seen(.055,f.y)*smoothstep(.25,.6,noise3(vec3(m*.8,4.))); g.y+=-8.*r*.0032/.055*s; h+=(.10-r*r*.8)*s; // weft, over and under
  s=seen(.03,f.x); if(s>0.){vec4 n=slope3(vec3(m.x*34.,m.y*3.,1.)); g+=n.yz*vec2(34.,3.)*.0045*s; h+=(n.x-.5)*.35*s;}
  s=seen(.35,fw); {vec4 n=slope3(vec3(m*vec2(2.6,1.7),6.)); g+=n.yz*vec2(2.6,1.7)*.045*s; h+=(n.x-.5)*.3*s;} // hairs
  return g;}
vec4 silk(vec3 P,vec3 h,vec3 N,vec3 V,float L,vec4 c,vec2 at){
  float side=sign(dot(N,V)+1e-5); vec3 nh=normalize(N*uTo); bool inside=FACING; vec3 Nf=N*side; nh*=side;
  vec3 q=h*uSize; vec2 m=at*uSize,f=fwidth(m); float fold=clamp(c.z,0.,1.2),near=smoothstep(60.,15.,L),keep=there(h,h,L); if(smoothstep(0.,.75,keep)*uFade<.012)discard; // it ends unseen below: then nothing of it is worked out
  // ink blue into sea green, paler where it is thin, warm only where the light of the worlds comes through
  vec4 slow=slope3(h*vec3(1.1,.6,1.1)+5.); float y=c.y+.12*(slow.x-.5),pool=.5+.30*slow.y; // one noise and its slope serve as three
  vec3 dye=mix(mix(vec3(.030,.10,.30),vec3(.055,.085,.34),smoothstep(.10,.45,y)),vec3(.05,.25,.40),smoothstep(.45,.98,y)); dye=mix(dye,vec3(.05,.30,.38),.55*smoothstep(.45,.8,pool)); dye*=.7+.6*noise3(h*vec3(7.,1.2,7.));
  float ao=mix(.10,1.,smoothstep(.22,.95,fold)); float given=1.;
  // cells of the tissue open into holes toward every edge
  const float BIG=1.9; vec2 way; vec4 k=cells2(m/BIG+.09*slope3(vec3(m*.6,1.)).yz,way); float edge=smoothstep(.62,.10,c.x+.35*.35*slow.w);
  float lace=clamp(edge,0.,1.)*step(.2,k.y+edge*.35),open=mix(.75,.085,lace),fw=max(f.x,f.y)/BIG,rnd=.50-sqrt(k.z)*.86,hk=max(.16-abs(k.x-rnd),0.)/.16,kx=min(k.x,rnd)-hk*hk*.04,hole=smoothstep(open-fw,open+fw,kx)*smoothstep(150.,60.,L); if(c.x<.035&&PART!=2)hole*=smoothstep(.02,.035,c.x);
  float t; vec2 g=tissue(m,f,k,way,BIG,t); g*=side*(inside?-1.:-1.); float brim=smoothstep(.07,0.,open-kx)*step(.05,lace)*(1.-hole)*near; g-=way*brim*.9*-side;
  vec3 d1=dFdx(P),d2=dFdy(P),a1=cross(d2,Nf),a2=cross(Nf,d1); vec2 u1=dFdx(m),u2=dFdy(m); float det=dot(d1,a1); vec3 G=((a1*u1.x+a2*u2.x)*g.x+(a1*u1.y+a2*u2.y)*g.y)/(abs(det)>1e-12?det:1e-12); G*=min(1.,1.6/(length(G)+1e-4)); 
  Nf=bump(Nf,q*vec3(1.,.25,1.),1.6,.08); vec3 Ns=normalize(Nf-G*.8); 
  dye*=mix(1.,.45+1.0*t,near); dye=mix(dye,dye*1.5+vec3(.02,.05,.06),exp(-k.x*k.x*70.)*mix(.12,.6,smoothstep(75.,25.,L)));
  vec3 Ng; vec4 wood=vec4(0.); if(!inside&&PART==0){wood=growth(q,Nf,L,Ng); wood.x*=smoothstep(-4.6,-2.4,h.y+1.2*(noise3(h*.9)-.5)); Ns=normalize(mix(Ns,Ng,wood.x*.8)); dye=mix(dye,wood.yzw,wood.x*.85);}
  float slack=mix(.9,.35,exp(-k.x*k.x*40.)); // the cells let light through, the veins hold it
  vec3 col=lit(dye,Ns,V,P,slack,ao); vec3 ng=normalize(Ns*uTo);
  col+=(dye+.05)*gifts(h,ng,.4)*ao*1.5+vec3(.46,.26,.12)*slack*gifts(h,-nh,.7)*.10;
  float dark=0.; vec3 sky=vec3(0.); float gleam=pow(max(dot(Ns,normalize(uSun+V)),0.),28.); col+=vec3(.35,.50,.70)*gleam*ao*.35*(.2+.8*uLife)*(1.-wood.x);
#if PART<2
  if(inside){ float deep=1.,far=smoothstep(.02,.5,c.x); vec3 d=normalize((-V)*uTo);
    dark=deep*far*.96; if(dark>.01){sky=night(d,h*.12)*(.55+.6*uLife)+dye*gifts(h,nh,.3)*.25; col=mix(col*mix(1.,mix(.35,1.,1.-smoothstep(0.,.6,c.x)),smoothstep(0.,.4,dark)),sky,dark);} }
#endif
  float hem=smoothstep(.05,.0,c.x); col+=vec3(1.5,.72,.26)*hem*(.08+.22*uLife)+vec3(1.3,.62,.22)*brim*.10*(.2+uLife);
  col+=(dye*.9+vec3(.03,.07,.14))*pow(1.-abs(dot(Ns,V)),2.5)*ao*(.25+.75*uLife)*(inside?.3:1.)*mix(.12,1.,given); // the pile of the cloth catches what is behind it
  col=mix(farFog(col,P),sky,dark*.65); col=mix(col,seaScatter(-V)*1.25+uSunColor*.05*uLife,uAside*.72);
  return vec4(col,(PART==1?1.:1.-hole)*smoothstep(0.,.75,keep)); // whatever the medium is outside, it is night in there
}
// A world of another kind: rose land and violet glass seas under a turning cloud that throws its shadow, lamps on the night side.
// o and r: the eye and the ray in its own space, where the land lies at 1. Premultiplied.
float cloudAt(vec3 d){float a=uTime*.02+2.2*d.y*d.y; d=vec3(d.x*cos(a)-d.z*sin(a),d.y,d.x*sin(a)+d.z*cos(a)); vec3 w=d*vec3(2.6,4.4,2.6); w+=1.1*vec3(noise3(w*.9+3.),noise3(w*.9+11.),noise3(w*.9+19.)); return noise3(w)*.55+noise3(w*2.7)*.28+noise3(w*7.)*.17;}
vec4 smallWorld(vec3 P,vec3 o,vec3 r,vec3 sun,float L){
  float b=-dot(o,r),cc=dot(o,o),miss=sqrt(max(cc-b*b,0.)); const float AIR=1.17,TOP=1.075; if(miss>AIR)discard;
  float day=.25+.75*uLife,chord=sqrt(max(AIR*AIR-miss*miss,0.)); vec3 pa=o+r*(b-chord); vec4 out4=vec4(0.); float near=smoothstep(170.,30.,L);
  if(miss<1.055){ // land: walk down through its hills
    float t=b-sqrt(max(1.055*1.055-miss*miss,0.)),span=(miss<1.?b-sqrt(1.-miss*miss):b)-t,s=0.,hh=0.; vec3 p; for(int i=0;i<10;i++){s=float(i)/9.; p=o+r*(t+span*s); hh=relief(normalize(p)); if(length(p)<1.+hh*.62)break;}
    vec3 d=normalize(p); if(length(p)<1.012+hh*.62){ float e=.02,h1=relief(d); vec3 tt=normalize(cross(d,vec3(.3,1.,.2))),bb=cross(d,tt); vec3 n=normalize(d-(tt*(relief(normalize(d+tt*e))-h1)+bb*(relief(normalize(d+bb*e))-h1))/e*1.1);
    vec3 dw=d+.22*vec3(noise3(d*6.),noise3(d*6.+5.),noise3(d*6.+9.)); float land=smoothstep(.026,.034,h1); if(land<.5)n=d; float nl=dot(n,sun),lightd=smoothstep(-.12,.5,dot(d,sun))*max(nl*.8+.25,0.);
    vec3 a=mix(mix(vec3(.05,.03,.20),vec3(.05,.16,.34),smoothstep(.008,.026,h1)),mix(vec3(.52,.20,.17),vec3(.88,.62,.40),smoothstep(.035,.08,h1+.02*noise3(d*9.))),land);
    vec3 cs=normalize(d*1.02+sun*.075); float shade=smoothstep(.50,.66,cloudAt(cs)); vec3 c=a*(uSunColor*exp(-uSunAbsorb*16.)*1.5*lightd*(1.-.6*shade)*day+vec3(.05,.06,.14));
    c+=(1.-land)*vec3(1.,.7,.45)*pow(max(dot(reflect(r,d),sun),0.),40.)*day;
    float dark=smoothstep(.15,-.25,dot(d,sun)),town=smoothstep(.60,.80,noise3(dw*31.))*smoothstep(.42,.62,noise3(dw.yzx*4.+9.))+.5*smoothstep(.05,.0,abs(noise3(d*8.+2.)-.5))*smoothstep(.5,.7,noise3(d*40.)); c+=vec3(2.6,1.25,.40)*town*land*(dark*1.5+.10)*near*(.35+.9*uGiftGlow)+vec3(1.4,.6,.2)*land*dark*.05;
    out4=vec4(c,1.);} }
  if(miss<TOP){vec3 d=normalize(o+r*(b-sqrt(TOP*TOP-miss*miss))); float k=smoothstep(.47,.70,cloudAt(d)),l=smoothstep(-.2,.7,dot(d,sun)+.5*(cloudAt(normalize(d+sun*.04))-cloudAt(d))*-3.); vec3 c=vec3(.95,.80,.78)*(uSunColor*exp(-uSunAbsorb*16.)*1.4*l*day+vec3(.05,.05,.12)); k*=.88; out4=out4*(1.-k)+vec4(c*k,k);}
  float depth=(miss<1.?chord-sqrt(1.-miss*miss):chord*2.)/1.2; vec3 mid=normalize(o+r*(b-(miss<1.?sqrt(1.-miss*miss):0.))); float al=depth*depth*.85*smoothstep(-.45,.6,dot(mid,sun)); out4.rgb+=vec3(.95,.50,.42)*al*day*.9+vec3(.10,.16,.40)*depth*depth*.35; out4.a=min(1.,out4.a+al*.25);
  out4*=uFade*(1.-.38*uAside); float haze=exp(-uHaze*.13*L)*(1.-.62*uAside); return vec4(farFog(out4.rgb/max(out4.a,1e-3),P)*out4.a*haze+out4.rgb*(1.-haze)*.5,out4.a);
}
`

// Bounds for patches of the two sheets. The height envelopes cover every pose and both cached breaths.
const PATCHES = 8
const squares = (lo, hi) => [lo <= 0 && hi >= 0 ? 0 : Math.min(lo * lo, hi * hi), Math.max(lo * lo, hi * hi)]
const product = (lo, hi, a, b) => [Math.min(lo * a, lo * b, hi * a, hi * b), Math.max(lo * a, lo * b, hi * a, hi * b)]

function patchBounds(fromX, toX, fromY, toY, bowl) {
  const x0 = fromX * 2 - 1, x1 = toX * 2 - 1, y0 = fromY * 2 - 1, y1 = toY * 2 - 1
  const [xx0, xx1] = squares(x0, x1), [yy0, yy1] = squares(y0, y1)
  const a = .8 + .3 * (xx0 + yy0), b = .8 + .3 * (xx1 + yy1)
  const [left, right] = product(x0, x1, a, b).map(x => x * 3.45 + .1)
  const [bottom, top] = product(y0, y1, a, b).map(y => y * 3.45 - 1.2)
  if (bowl) {
    const [u, v] = squares((left - .1) / 3.45, (right - .1) / 3.45), [s, t] = squares((bottom + 1.2) / 3.45, (top + 1.2) / 3.45)
    const near = Math.sqrt(u + s), far = Math.sqrt(v + t), slim = .97 - .10 * far, wide = .97 - .10 * near
    return [...product(left, right, slim, wide), ...product(bottom, top, slim, wide), -2.185 + 1.55 * near ** 3, -1.715 + 1.55 * far ** 3]
  }
  const [u, v] = squares(left - .25, right - .25), [s, t] = squares(bottom + .75, top + .75)
  const hoodMin = .15 - .05 * (right - .06) / .545, hoodMax = .61 - .05 * (left - .06) / .545
  const hillMin = .02 - .085 * (v + t) - .275, hillMax = .56 - .085 * (u + s) + .275
  // The fold, breath, heart and rent together can move the rest of the surface down by .81 or up by .535.
  return [left, right, bottom, top, Math.min(-.75, Math.min(hoodMin, hillMin) - .81), Math.max(-.75, Math.max(hoodMax, hillMax) + .535)]
}

// What a square of a sheet can ever show, by there() and by the rent: 1 whole cloth, 2 soft edge, 0 nothing at all, for beyond its edge the
// cloth goes over into weather, and in the rent there is none. The noise of the edge moves, and is taken at its widest.
export const WHOLE = 1, SOFT = 2
export function squareShows(u0, u1, v0, v1, bowl) {
  let near = 9, far = 0, inner = 9, outer = 0
  for (const u of [u0, u1]) for (const v of [v0, v1]) {
    let x = u * 2 - 1, y = v * 2 - 1; const k = .8 + .3 * (x * x + y * y), along = Math.hypot(x, y) * k; near = Math.min(near, along); far = Math.max(far, along)
    x = x * k * 3.45 + .1; y = y * k * 3.45 - 1.2; let d
    if (bowl) { const s = .97 - .1 * along; d = Math.hypot(x * s + 1.55, y * s + 1.95) } else { x += 1.55; y += 2; d = Math.hypot((x * .88 + y * .47) / .4, (y * .88 - x * .47) / .84) }
    inner = Math.min(inner, d); outer = Math.max(outer, d)
  }
  if (bowl) {
    if (near > .925 || near > .42 && inner > 2.16) return 0
    return (near < .725 && inner < 1.73 || near < .42 ? WHOLE : 0) | (far > .42 && (far > .475 || outer > 1.41) ? SOFT : 0)
  }
  if (near > 1.042 || outer < .72) return 0
  return (near < .976 ? WHOLE : 0) | (far > .52 || inner < 1.96 ? SOFT : 0)
}

export function clothVisibility(THREE) {
  const view = new THREE.Frustum(), transform = new THREE.Matrix4(), grids = new WeakMap()
  return {
    begin(camera, root) { view.setFromProjectionMatrix(transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(root.matrixWorld)) },
    /** The two forms of one sheet as the lens sees it: {whole, soft}. split: false while one drawing does it all. */
    use(geometry, part, split = false) {
      let grid = grids.get(geometry)
      const {widthSegments, heightSegments} = geometry.parameters
      if (!grid) {
        const by = Array.from({length: PATCHES + 1}, (_, i) => Math.floor(heightSegments * i / PATCHES))
        const bx = Array.from({length: PATCHES + 1}, (_, i) => Math.floor(widthSegments * i / PATCHES)), boxes = [], shows = new Uint8Array(widthSegments * heightSegments)
        for (let j = 0; j < PATCHES; j++) for (let i = 0; i < PATCHES; i++) boxes.push(patchBounds(bx[i] / widthSegments, bx[i + 1] / widthSegments, 1 - by[j + 1] / heightSegments, 1 - by[j] / heightSegments, part === 1))
        for (let y = 0; y < heightSegments; y++) for (let x = 0; x < widthSegments; x++) shows[y * widthSegments + x] = squareShows(x / widthSegments, (x + 1) / widthSegments, 1 - (y + 1) / heightSegments, 1 - y / heightSegments, part === 1)
        // The far robe is also the far lining, which is drawn once: each way has its own.
        const view = () => ({whole: under(THREE, geometry), soft: under(THREE, geometry), shown: new Uint8Array(boxes.length).fill(2)})
        grid = {bx, by, boxes, shows, views: [view(), view()]}
        grids.set(geometry, grid)
      }
      const {bx, by, boxes, shows} = grid, v = grid.views[+split], {shown, whole, soft} = v
      let changed = false; follow(whole); follow(soft)
      for (let i = 0; i < boxes.length; i++) {
        const [x0, x1, y0, y1, z0, z1] = boxes[i]; let show = 1
        // The portal may change the near plane. The camera's side planes still bound both pictures.
        for (let k = 0; k < 4; k++) {
          const {normal: n, constant} = view.planes[k]
          if (constant + n.x * (n.x >= 0 ? x1 : x0) + n.y * (n.y >= 0 ? y1 : y0) + n.z * (n.z >= 0 ? z1 : z0) < -.005) { show = 0; break }
        }
        changed ||= shown[i] !== show; shown[i] = show
      }
      if (!changed) return v
      const all = geometry.index.array, a = whole.index.array, b = soft.index.array; let end = 0, edge = 0
      // Keep the grid's vertex IDs, and keep triangle order for the translucent layers.
      for (let j = 0; j < PATCHES; j++) for (let row = by[j]; row < by[j + 1]; row++) for (let i = 0; i < PATCHES; i++) if (shown[j * PATCHES + i]) {
        for (let x = bx[i], q = row * widthSegments + x; x < bx[i + 1]; x++, q++) {
          const k = shows[q]; if (!k) continue
          if (!split || k & WHOLE) for (let c = 0; c < 6; c++) a[end++] = all[q * 6 + c]
          if (split && k & SOFT) for (let c = 0; c < 6; c++) b[edge++] = all[q * 6 + c]
        }
      }
      publish(whole, end); publish(soft, edge); return v
    },
  }
}
