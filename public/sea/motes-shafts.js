// The light in the air: what the great light (light-place.js) lays into the haze, and what stands in it cuts out again.
// One pass at a quarter of the picture's size, without a march through the water. The shadows of the large worlds are worked out
// for the whole ray at once (air.js says which). Eight looks at the depth toward the light cut the finer edges: whatever stands
// before the open distance breaks the light into beams. Then it is smoothed and lifted without crossing depth edges. On a phone the last picture lifts it (post.js).
import {blurPass} from "./bench.js"
import {BALLS, createAir} from "./air.js"

const VERT = "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}"

export function createShafts({THREE, renderer, camera, water, post, quality, aside, early}) {
  const target = () => new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false}), phone = quality.name === "phone"
  const small = target(), full = phone ? null : target(), size = new THREE.Vector2(), air = createAir({THREE, camera, water})
  post.fit((W, H) => { size.set(Math.max(1, W >> 2), Math.max(1, H >> 2)); full?.setSize(W, H); small.setSize(size.x, size.y) })
  const depth = {uDepth: {value: post.scene.depthTexture}, uNear: {value: camera.near}, uFar: {value: camera.far}}
  const LIN = "uniform highp sampler2D uDepth; uniform float uNear,uFar; float viewZ(vec2 v){return uNear*uFar/(uFar-texture2D(uDepth,v).r*(uFar-uNear));}\n"
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false})
  const balls = Array.from({length: BALLS}, () => new THREE.Vector4(0, 0, 0, 1))
  const own = {uView: {value: new THREE.Vector2(1, 1)}, uLight: {value: new THREE.Vector3(0, 60, -60)}, uBall: {value: balls}, uOn: {value: new Float32Array(BALLS)}, uSpot: {value: new THREE.Vector4(.5, 1.5, 0, 0)}, uTint: {value: new THREE.Vector3()}, uStrength: {value: 0}, uAt: {value: new THREE.Vector2()}}
  const fill = pass(LIN + /* glsl */`
varying vec2 v; uniform vec3 uLight,uTint; uniform vec4 uBall[${BALLS}],uSpot; uniform float uOn[${BALLS}],uStrength; uniform vec2 uView,uAt;
void main(){ // all places are seen from the lens, in metres
  vec3 rd=vec3((v*2.-1.)*uView,-1.); float len=length(rd),z=viewZ(v),T=min(z*len,80.),D=length(uLight); rd/=len;
  mediump float c=clamp(dot(rd,uLight/D)*.5+.5,0.,1.),c4=c*c*c*c,phase=.01+.14*c4+.30*c4*c4+.40*c4*c4*c4+.25*c4*c4*c4*c4*c4*c4,lit=1.;
  for(int i=0;i<${BALLS};i++) if(uOn[i]>0.){ // the long shadow behind a ball, where this ray comes nearest to its middle line
    vec3 C=uBall[i].xyz,A=C-uLight; float far=length(A),r=uBall[i].w; A/=far;
    float b=dot(rd,A),d=-dot(rd,C),e=-dot(A,C),bent=max(1.-b*b,.02),u=clamp((e-b*d)/bent,0.,90.),s=clamp(u*b-d,0.,T); u=clamp(s*b+e,0.,90.);
    float off=distance(rd*s,C+A*u),soft_=r*.45+u*.10; r*=1.+u/far;
    mediump float shade=smoothstep(r+soft_,max(r-soft_,0.)*.7,off)*(1.-exp(-min(2.*r/sqrt(bent),T)*.22))*exp(-u*.016)*smoothstep(-.2*r,.8*r,u);
    lit*=1.-.95*shade*uOn[i]; }
  mediump float dark=.72*(1.-lit)*min(1.,uStrength*1.5)*(.6+.4*smoothstep(.3,.8,c));
  vec2 way=uSpot.xy-v; float aspect=uView.x/uView.y,reach=length(way*vec2(aspect,1.)); // across the picture, toward the light
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy-uAt,vec2(.06711056,.00583715)))); mediump float open=0.,all=0.;
  way*=min(1.,.62/max(reach,1e-3))/8.; vec2 wide=vec2(-way.y*uView.y,way.x*uView.x)/max(uView.x,uView.y)*.34; // the light is broad, so the further a form is from what it shades, the softer its edge
  for(int i=0;i<8;i++){ vec2 at=v+way*(float(i)+j)+wide*(float(i)+1.)*(fract(float(i)*.618+j*7.)-.5); mediump float w=1.-float(i)*.09; all+=w; open+=w*(at==clamp(at,0.,1.)?smoothstep(50.,95.,viewZ(at)):1.); }
  float a=atan(-way.y,-way.x*aspect); mediump float beams=sin(a*5.+uSpot.w*.06)+.8*sin(a*11.-uSpot.w*.09+1.7*sin(a*3.))+.26*sin(a*19.+uSpot.w*.05);
  beams=smoothstep(-1.9,2.1,beams); beams=mix(.85,.14+1.75*beams*beams,smoothstep(.10,.60,reach)); // a few broad ones and some fine, never a wheel round the light itself
  mediump float cut=mix(.15,1.,open/all)*beams,thick=1.-exp(-T*.028); lit*=mix(1.,cut,uSpot.z);
  // The painted distance glows round the light already. More light would not show there, so between two beams that glow sinks
  dark=1.-(1.-dark)*(1.-.60*uSpot.z*thick*min(1.,uStrength*1.5)*smoothstep(.62,.93,c)*max(1.-cut,0.));
  // Nothing bright right behind the lead: the light leaves it a quiet pool of its own
  vec3 L=uBall[${BALLS - 1}].xyz; float near=distance(rd,L/max(length(L),.1)),pool=atan(2.6,length(L))+.05; lit*=mix(.12,1.,smoothstep(pool*.5,pool*2.7,near));
  gl_FragColor=vec4(uTint*(phase*lit*thick*uStrength)-dark,z);
}`, {...depth, ...own})
  // Depth-aware blur, run across then down.
  const blur = blurPass(THREE, /* glsl */`
void main(){
  vec4 c=beside(0); vec3 sum=c.rgb; float total=1.;
  for(int i=1;i<=3;i++) for(int s=-1;s<=1;s+=2){
    vec4 t=beside(i*s); float w=exp(-float(i*i)/6.)*exp(-abs(t.a-c.a)/(c.a*.06+.05));
    sum+=t.rgb*w; total+=w;}
  gl_FragColor=vec4(sum/total,c.a);
}`)
  const lift = pass(LIN + /* glsl */`varying vec2 v; uniform sampler2D a; uniform vec2 size;
void main(){
  float z=viewZ(v); vec2 at=v*size-.5, f=fract(at), base=(floor(at)+.5)/size;
  vec3 sum=vec3(0.); float total=0.;
  for(int x=0;x<2;x++) for(int y=0;y<2;y++){
    vec4 t=texture2D(a,base+vec2(x,y)/size);
    float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*(1./(abs(t.a-z)/(z*.04+.03)+1.)+1e-4);
    sum+=t.rgb*w; total+=w;}
  gl_FragColor=vec4(sum/total,1.);
}`, {a: {value: small.texture}, size: {value: size}, ...depth})
  aside?.(early, full ?? small, [fill, blur, full && lift])
  const cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false
  const GOLD = new THREE.Vector3(1.25, .70, .30), run = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(quad, cam) }
  return {
    air, step: frame => air.step(frame),
    draw(frame) {
      const S = water.sun, far = air.strength; own.uStrength.value = far
      if (!S || !(far > .004)) { post.layer = null; return } // in a white world and in a room it costs nothing
      const tan = Math.tan(camera.fov * Math.PI / 360), L = own.uLight.value.copy(S).applyMatrix4(camera.matrixWorldInverse), ahead = -L.z / L.length(), t = Math.min(1, Math.max(0, (ahead - .05) / .3))
      own.uView.value.set(tan * camera.aspect, tan); const deep = Math.max(-L.z, 1); own.uSpot.value.set(L.x / deep / own.uView.value.x * .5 + .5, L.y / deep / tan * .5 + .5, t * t * (3 - 2 * t), frame.t)
      const spot = own.uSpot.value, beyond = Math.max(Math.abs(spot.x - .5), Math.abs(spot.y - .5)) * 2, out = Math.min(1, Math.max(0, (beyond - .7) / .6)); own.uStrength.value = far * (1 + .35 * out - .38 * t * (1 - out)) // from beyond the edge its beams must tell of it. In the picture it needs less help, and the picture stays calm
      air.slots.forEach((s, i) => { balls[i].set(s.x, s.y, s.z, 1).applyMatrix4(camera.matrixWorldInverse).w = Math.max(.1, s.r); own.uOn.value[i] = s.k })
      const most = Math.max(S.r, S.g, S.b, .01); own.uTint.value.set(S.r, S.g, S.b).multiplyScalar(1.15 / most).lerp(GOLD, .85 * (water.medium?.gold ?? 0)) // in the gold world a pale beam turns to khaki
      post.smooth({out: small, make: fill, blur, then: full && (() => run(lift, full))}); post.layer = (full ?? small).texture
    },
    dispose() { for (const t of [small, full]) t?.dispose(); for (const m of [fill, blur, lift]) m.dispose(); quad.geometry.dispose(); post.layer = null },
  }
}
