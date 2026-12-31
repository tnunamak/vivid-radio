// Where things touch or fold, less light arrives. Read from the finished depth at half size, cleaned without crossing edges,
// then lifted to a full-size picture of multipliers that post.js lays over the scene. Never black: shade keeps the colour of
// the medium around it, fades with the haze, and leaves alone what glows.
import {blurPass} from "./bench.js"

const VERT = "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}"

export function createContact({THREE, renderer, camera, water, post, quality, aside, early}, keys) {
  const strong = quality.name === "strong", phone = quality.name === "phone", STEP = strong ? 2 : 3; let w = 1, h = 1
  // A phone needs only light and distance. Only the strong setting shades the air along the ray.
  const format = phone && renderer.extensions.has("EXT_color_buffer_float") ? THREE.RGFormat : THREE.RGBAFormat
  const target = () => new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, format, depthBuffer: false})
  const half = target(), warm = strong ? target() : null, warm2 = strong ? target() : null, full = phone ? null : target()
  const depth = {uDepth: {value: post.scene.depthTexture}, uLens: {value: new THREE.Vector4()}, uSize: {value: new THREE.Vector2()}}
  post.fit((W, H) => { w = phone ? Math.max(1, Math.floor(W / STEP)) : Math.floor(W / STEP); h = phone ? Math.max(1, Math.floor(H / STEP)) : Math.floor(H / STEP); depth.uSize.value.set(W, H); full?.setSize(W, H); for (const t of [half, warm, warm2]) t?.setSize(w, h) })
  const LIN = "uniform highp sampler2D uDepth; uniform vec4 uLens; uniform vec2 uSize; float zOf(ivec2 p){float z=texelFetch(uDepth,p,0).r; return uLens.z*uLens.w/(uLens.w-z*(uLens.w-uLens.z));}\n"
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false})
  // The third number of the half-size picture is how much of the hazy air along this line of sight stands in shade: a colossal
  // thing then darkens the medium behind it, not only the surfaces.
  const own = {uCam: {value: new THREE.Matrix4()}, uAir: {value: 1}}
  const AIR = strong ? water.glsl + `uniform mat4 uCam; float air(vec2 v,float z,float j){vec3 e=(uCam*vec4((v*2.-1.)*uLens.xy,-1.,0.)).xyz; float end=min(z,70.),sum=0.,n=0.;
  for(int i=0;i<6;i++){float s=(float(i)+j)/6.,t=end*s,w=exp(-t*.022); sum+=(1.-seaShadeAir(cameraPosition+e*t))*w; n+=w;} return sum/n*(1.-exp(-end*.03));}\n` : "float air(vec2 v,float z,float j){return 0.;}\n"
  const look = pass(LIN + AIR + /* glsl */`
uniform vec2 uAt; // where this picture begins in the target it shares
uniform vec4 uLampAt; // the lead as the lens sees it, x y and metres away; and how strong its shadows are
vec3 at(ivec2 p){p=clamp(p,ivec2(0),ivec2(uSize)-1); float z=zOf(p); return vec3(((vec2(p)+.5)/uSize*2.-1.)*uLens.xy*z,z);}
vec3 slope(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
void main(){
  ivec2 o=ivec2(gl_FragCoord.xy-uAt),p=o*STEP+STEP/2; vec3 c=at(p); ivec2 q=o&3; float turn=float((q.x*5+q.y*3+((q.x^q.y)&1)*7)&15)/16.,shut=air((vec2(p)+.5)/uSize,c.z,turn); if(c.z>90.){gl_FragColor=vec4(1.,c.z,shut,1.);return;}
  vec3 dx=slope(at(p+ivec2(STEP,0))-c,c-at(p-ivec2(STEP,0))),dy=slope(at(p+ivec2(0,STEP))-c,c-at(p-ivec2(0,STEP))),n=normalize(cross(dy,dx)); // toward the eye
  float R=.4+.11*c.z,px=min(R/(c.z*uLens.y)*uSize.y*.5,uSize.y*.16),R2=R*R,sum=0.;
  for(int i=0;i<TAPS;i++){
    float a=(float(i)+turn)/float(TAPS),t=6.2831853*(a*TURNS+turn); vec3 d=at(p+ivec2(vec2(cos(t),sin(t))*px*(.03+a*a*.97)))-c;
    float vv=dot(d,d),vn=dot(d,n)-.012*c.z*.3-.004,f=max(1.-vv/R2,0.); sum+=f*f*max(vn,0.)/sqrt(vv+1e-4)*(1.+a);}
  // The lead is a lamp: walk from here toward it. What stands in the way throws its shadow outward from the lead, and it turns as the lead swims by.
  vec3 to=uLampAt.xyz-c; float far=length(to),hid=0.; to/=far; float walk=min(far-2.,.6+.28*c.z),side=length(to.xy)*far*8./max(uLampAt.z,1.); // how far off in the picture
  if(walk>0.&&uLampAt.w>0.) for(int i=0;i<LOOKS;i++){ float t=walk*(float(i)+.3+turn)/float(LOOKS); t*=.25+.75*t/walk; vec3 s=c+to*t; float gap=s.z-zOf(clamp(ivec2((s.xy/(s.z*uLens.xy)*.5+.5)*uSize),ivec2(0),ivec2(uSize)-1));
    hid=max(hid,smoothstep(.02+.006*c.z,.05+.02*c.z,gap)*smoothstep(.5+.2*c.z,.3+.1*c.z,gap)*(1.-t/walk*.6)); }
  hid*=uLampAt.w*max(dot(n,to)*.8+.4,0.)/(1.+side*side*.02);
  gl_FragColor=vec4(clamp(1.-sum/float(TAPS)*8.,0.,1.)*(1.-min(hid,1.)),c.z,shut,1.);
}`.replaceAll("STEP", STEP).replaceAll("TAPS", strong ? "12" : "6").replaceAll("TURNS", strong ? "5." : "3.").replaceAll("LOOKS", strong ? "10" : "5"), {...(strong ? {...water.uniforms, ...own} : {}), ...depth, uAt: {value: new THREE.Vector2()}, uLampAt: {value: new THREE.Vector4()}})
  // Bounce: a surface takes some colour from the bright thing beside it. Eight looks round each point at the finished picture.
  const gather = strong && pass(LIN + /* glsl */`uniform sampler2D uScene;
vec3 at(ivec2 p){p=clamp(p,ivec2(0),ivec2(uSize)-1); float z=zOf(p); return vec3(((vec2(p)+.5)/uSize*2.-1.)*uLens.xy*z,z);}
vec3 slope(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy)*2+1; vec3 c=at(p),sum=vec3(0.); if(c.z>70.){gl_FragColor=vec4(0.,0.,0.,c.z);return;}
  vec3 n=normalize(cross(slope(at(p+ivec2(0,2))-c,c-at(p-ivec2(0,2))),slope(at(p+ivec2(2,0))-c,c-at(p-ivec2(2,0)))));
  float R=1.1+.15*c.z,px=min(R/(c.z*uLens.y)*uSize.y*.5,uSize.y*.22); ivec2 q=ivec2(gl_FragCoord.xy)&3; float turn=float((q.x*5+q.y*3+((q.x^q.y)&1)*7)&15)/16.;
  for(int i=0;i<8;i++){ float a=(float(i)+turn)/8.,t=6.2831853*(a*3.+turn); ivec2 o=clamp(p+ivec2(vec2(cos(t),sin(t))*px*(.08+a*.92)),ivec2(0),ivec2(uSize)-1);
    vec3 d=at(o)-c,l=texelFetch(uScene,o,0).rgb; float r2=dot(d,d); l/=1.+max(l.r,max(l.g,l.b))*.35; sum+=l*max(dot(d,n)/sqrt(r2+1e-4)-.05,0.)*max(1.-r2/(R*R),0.); }
  gl_FragColor=vec4(sum/8.,c.z);
}`, {...depth, uScene: {value: post.scene.texture}})
  const spread = strong && pass(/* glsl */`varying vec2 v; uniform sampler2D a; uniform vec2 px;
void main(){ vec4 c=texture2D(a,v),s=vec4(c.rgb,1.); for(int i=-4;i<=4;i++){ if(i==0)continue; vec4 t=texture2D(a,v+px*float(i)*1.5); s+=vec4(t.rgb,1.)*exp(-float(i*i)*.07-abs(t.a-c.a)/(c.a*.03+.05)); } gl_FragColor=vec4(s.rgb/s.a,c.a); }`, {a: {value: null}, px: {value: new THREE.Vector2()}})
  const blur = blurPass(THREE, /* glsl */`
void main(){ vec3 k=beside(0).rgb; vec2 c=k.rg,b0=beside(1).rg,b1=beside(-1).rg; float s=abs(b0.y-c.y)<abs(c.y-b1.y)?b0.y-c.y:c.y-b1.y,sum=c.x,n=1.,far=k.b,m=1.; // follow the slope of the surface
  for(int i=-3;i<=3;i++){ if(i==0)continue; vec3 t=beside(i).rgb; ${strong ? "float u=exp(-abs(t.y-c.y)/(c.y*.12+.1)); far+=t.b*u; m+=u;" : ""} float w=exp(-float(i*i)*.12-abs(t.y-c.y-s*float(i))/(c.y*.008+.01)); sum+=t.x*w; n+=w; }
  gl_FragColor=vec4(sum/n,c.y,far/m,1.); }`)
  const lift = pass(LIN + (keys?.screen ?? "uniform vec3 uEye; vec3 seaHour(vec3 ray,float z){return vec3(1.);}\n") + /* glsl */`varying vec2 v; uniform mat4 uCam; uniform vec3 uHeroPos; uniform sampler2D a,uScene${strong ? ",uWarm" : ""}; uniform float uBounce; uniform vec3 uTint; uniform float uHaze,uAmount,uRaw,uAir;
void main(){
  float z=zOf(ivec2(gl_FragCoord.xy)),sum=0.,n=0.,shut=0.; vec3 near=vec3(0.); vec2 size=floor(uSize/${STEP}.),p=gl_FragCoord.xy/${STEP}.-.5,f=fract(p); ivec2 b=ivec2(floor(p));
  for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1); vec3 t=texelFetch(a,clamp(b+o,ivec2(0),ivec2(size)-1),0).rgb; float w=(o.x==0?1.-f.x:f.x)*(o.y==0?1.-f.y:f.y)*(1./(1.+pow(abs(t.y-z)/(z*.012+.01),2.))+1e-4); sum+=t.x*w; shut+=t.b*w; n+=w; ${strong ? "near+=texelFetch(uWarm,clamp(b+o,ivec2(0),ivec2(size)-1),0).rgb*w;" : ""} }
  vec3 c=texture2D(uScene,v).rgb; float glow=smoothstep(1.1,3.,max(c.r,max(c.g,c.b))),k=(1.-sum/n)*uAmount*exp(-uHaze*z*.9)*(1.-glow);
  gl_FragColor=vec4(uRaw>.5?vec3(.6*sum/n)/max(c,1e-3):mix(vec3(1.),uTint,k)*mix(vec3(1.),vec3(.34,.36,.50)+uTint*.5,min(shut/n,1.)*uAir*(1.-glow))*mix(seaHour((uCam*vec4((v*2.-1.)*uLens.xy,-1.,0.)).xyz,z),vec3(1.),glow*.7)*(1.+min(near/n*uBounce*(1.-glow)/(dot(c,vec3(.33))+.12),vec3(.8))*exp(-uHaze*z*.6)*smoothstep(2.2,4.5,distance(uEye+(uCam*vec4((v*2.-1.)*uLens.xy*z,-z,0.)).xyz,uHeroPos))),1.);
}`, {...depth, a: {value: half.texture}, uScene: {value: post.scene.texture}, uTint: {value: new THREE.Vector3()}, uHaze: water.uniforms.uHaze, uAmount: {value: 1}, uRaw: {value: 0}, uAir: own.uAir, uBounce: {value: 2}, uCam: own.uCam, uSun: water.uniforms.uSun, uHeroPos: water.uniforms.uHeroPos, uEye: {value: camera.position}, ...keys?.own, uWarm: {value: warm?.texture ?? null}})
  if (phone) post.contactLift((keys?.screen ?? "uniform vec3 uEye; vec3 seaHour(vec3 ray,float z){return vec3(1.);}\n") + /* glsl */`
uniform vec4 uContactLens; uniform vec2 uContactSize; uniform mat4 uCam; uniform vec3 uTint; uniform float uHaze,uAmount,uRaw,uContactOn;
vec3 contactAt(vec2 v,float z,vec3 c){
 if(uContactOn<.5)return vec3(1.);
 float sum=0.,n=0.; vec2 size=vec2(textureSize(shade,0)),p=v*uContactSize/${STEP}.-.5,f=fract(p); ivec2 b=ivec2(floor(p));
 for(int i=0;i<4;i++){ivec2 o=ivec2(i&1,i>>1); vec2 t=texelFetch(shade,clamp(b+o,ivec2(0),ivec2(size)-1),0).rg; float w=(o.x==0?1.-f.x:f.x)*(o.y==0?1.-f.y:f.y)*(1./(1.+pow(abs(t.y-z)/(z*.012+.01),2.))+1e-4); sum+=t.x*w; n+=w;}
 float glow=smoothstep(1.1,3.,max(c.r,max(c.g,c.b))),k=(1.-sum/n)*uAmount*exp(-uHaze*z*.9)*(1.-glow);
 return uRaw>.5?vec3(.6*sum/n)/max(c,1e-3):mix(vec3(1.),uTint,k)*mix(seaHour((uCam*vec4((v*2.-1.)*uContactLens.xy,-1.,0.)).xyz,z),vec3(1.),glow*.7);
}`, {uContactLens: depth.uLens, uContactSize: depth.uSize, uCam: own.uCam, uTint: lift.uniforms.uTint, uHaze: lift.uniforms.uHaze, uAmount: lift.uniforms.uAmount, uRaw: lift.uniforms.uRaw, uContactOn: {value: 0}, uSun: water.uniforms.uSun, uEye: lift.uniforms.uEye, ...keys?.own})
  aside?.(early, full ?? half, [look, blur, full && lift, gather, spread])
  const cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false
  const run = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(quad, cam) }
  return {
    bounce: lift.uniforms.uBounce, air: own.uAir, raw: lift.uniforms.uRaw, // inspection: show the darkening alone
    draw() {
      const e = camera.projectionMatrix.elements, c = water.uniforms.uMid.value, m = Math.max(c.r, c.g, c.b, 1e-4), pale = water.uniforms.uPale.value
      depth.uLens.value.set(1 / e[0], 1 / e[5], camera.near, camera.far)
      lift.uniforms.uTint.value.set(c.r, c.g, c.b).multiplyScalar(.22 / m).addScalar(.08 + .14 * pale)
      own.uCam.value.copy(camera.matrixWorld)
      const l = look.uniforms.uLampAt.value.set(water.uniforms.uHeroPos.value.x, water.uniforms.uHeroPos.value.y, water.uniforms.uHeroPos.value.z, 1).applyMatrix4(camera.matrixWorldInverse); l.z = -l.z; l.w = .8
      post.smooth({out: half, make: look, blur, then: full && (() => {
        if (strong) { run(gather, warm); spread.uniforms.a.value = warm.texture; spread.uniforms.px.value.set(1 / w, 0); run(spread, warm2)
          spread.uniforms.a.value = warm2.texture; spread.uniforms.px.value.set(0, 1 / h); run(spread, warm) }
        run(lift, full) })})
      post.shade = (full ?? half).texture
    },
    dispose() { for (const t of [half, full, warm, warm2]) t?.dispose(); for (const m of [look, blur, lift, gather, spread]) if (m) m.dispose(); quad.geometry.dispose(); post.shade = null },
  }
}
