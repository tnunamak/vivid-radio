// Sun shafts: march the water at half size, smooth without crossing depth edges, then lift to full size. On a phone the last picture lifts them (post.js).
import {BEAM} from "./motes-light.js"

const VERT = "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}"

export function createShafts({THREE, renderer, camera, water, post, quality, aside, early}) {
  let w = 1, h = 1; const target = () => new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false})
  const phone = quality.name === "phone"
  const half = target(), soft = target(), full = phone ? null : target(), size = new THREE.Vector2()
  post.fit((W, H) => { w = W >> 1; h = H >> 1; size.set(w, h); full?.setSize(W, H); half.setSize(w, h); soft.setSize(w, h) })
  const depth = {uDepth: {value: post.scene.depthTexture}, uNear: {value: camera.near}, uFar: {value: camera.far}}
  const LIN = "uniform sampler2D uDepth; uniform float uNear,uFar; float viewZ(vec2 v){float z=texture2D(uDepth,v).r; return 2.*uNear*uFar/(uFar+uNear-(z*2.-1.)*(uFar-uNear));}\n"
  const pass = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false})
  const own = {uInvProj: {value: new THREE.Matrix4()}, uCam: {value: new THREE.Matrix4()}, uStrength: {value: 0}, uWarm: {value: 0}, uTint: {value: new THREE.Vector3()}}
  const march = pass(water.glsl + BEAM + LIN + /* glsl */`
varying vec2 v; uniform mat4 uInvProj,uCam; uniform float uStrength,uWarm; uniform vec3 uTint;
void main(){
  vec4 r=uInvProj*vec4(v*2.-1.,1.,1.); vec3 local=r.xyz/r.w; local/=-local.z; // per metre of view depth
  vec3 step3=mat3(uCam)*local; float len=length(step3); vec3 rd=step3/len;
  float z=viewZ(v), end=min(z*len,26.);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float c=max(dot(rd,uSun),0.), phase=.06+1.5*pow(c,3.);
  vec3 sum=vec3(0.), mean=vec3(0.); float prev=0.;
  for(int i=0;i<STEPS;i++){
    float s=(float(i)+1.)/float(STEPS), edge=end*s*sqrt(s), d=edge-prev; float t=prev+d*j; prev=edge;
    vec3 p=cameraPosition+rd*t;
    vec3 reach=d*.3*smoothstep(1.,7.,t)*exp(-(uAbsorb+uHaze*2.6)*t)*exp(-vec3(.022,.012,.010)*16.);
    sum+=beam(p)*reach*seaShadeAir(p); mean+=reach;
  }
  // moonlight asleep in the deep night, the medium's own colour awake
  vec3 tint=mix(vec3(.30,.55,1.10)*1.6,uTint,uWarm);
  vec3 shaft=max(sum-.11*mean,0.)*tint*phase*uStrength; shaft/=1.+max(shaft.g,shaft.b)*1.8; // never a white-out, even looking into the sun
  gl_FragColor=vec4(shaft,z);
}`, {...water.uniforms, ...depth, ...own}, {STEPS: quality.shaftSteps})
  // Depth-aware blur, run across then down.
  const blur = pass(/* glsl */`varying vec2 v; uniform sampler2D a; uniform vec2 px;
void main(){
  vec4 c=texture2D(a,v); vec3 sum=c.rgb; float total=1.;
  for(int i=1;i<=4;i++) for(int s=-1;s<=1;s+=2){
    vec4 t=texture2D(a,v+px*float(i*s)); float w=exp(-float(i*i)/9.)*exp(-abs(t.a-c.a)/(c.a*.06+.05));
    sum+=t.rgb*w; total+=w;}
  gl_FragColor=vec4(sum/total,c.a);
}`, {a: {value: null}, px: {value: new THREE.Vector2()}})
  const lift = pass(LIN + /* glsl */`varying vec2 v; uniform sampler2D a; uniform vec2 size;
void main(){
  float z=viewZ(v); vec2 at=v*size-.5, f=fract(at), base=(floor(at)+.5)/size;
  vec3 sum=vec3(0.); float total=0.;
  for(int x=0;x<2;x++) for(int y=0;y<2;y++){
    vec4 t=texture2D(a,base+vec2(x,y)/size);
    float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*(1./(abs(t.a-z)/(z*.04+.03)+1.)+1e-4);
    sum+=t.rgb*w; total+=w;}
  gl_FragColor=vec4(sum/total,1.);
}`, {a: {value: half.texture}, size: {value: size}, ...depth})
  aside?.(early, full ?? half, [march, blur, full && lift])
  const cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  const run = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(quad, cam) }
  const BEAMS = {night: [.30, 1.0, 1.15], white: [.10, .08, .05], gold: [1.1, .55, .22], violet: [.75, .30, 1.25]} // the shafts' colour in each medium
  let rare = 0, last = null
  return {
    draw(frame) {
      const m = water.medium, tint = own.uTint.value.set(0, 0, 0)
      for (const [name, c] of Object.entries(BEAMS)) { const k = m ? m[name] : name === "night" ? 1 : 0; tint.x += c[0] * k; tint.y += c[1] * k; tint.z += c[2] * k }
      // Shafts are a rare event: they open with a release in the music and close again within seconds.
      const music = frame.music ?? {}; rare += (Math.max(music.release ?? 0, music.hitSwell ?? 0) - rare) * (1 - .97 ** (last === null ? 1 : Math.max(0, frame.t - last) * 60)); last = frame.t // by the clock, not by the picture: a slow phone sees them open as fast
      const wake = THREE.MathUtils.smoothstep(frame.life, .1, .95)
      own.uInvProj.value.copy(camera.projectionMatrixInverse); own.uCam.value.copy(camera.matrixWorld)
      own.uStrength.value = (.06 + .94 * Math.min(1, rare * 1.4)) * (.38 + .62 * wake * wake + .1 * water.uniforms.uSwell.value * wake)
      own.uWarm.value = wake
      run(march, half)
      blur.uniforms.a.value = half.texture; blur.uniforms.px.value.set(1 / w, 0); run(blur, soft)
      blur.uniforms.a.value = soft.texture; blur.uniforms.px.value.set(0, 1 / h); run(blur, half)
      if (full) run(lift, full); post.layer = (full ?? half).texture
    },
    dispose() { for (const t of [half, soft, full]) t?.dispose(); for (const m of [march, blur, lift]) m.dispose(); quad.geometry.dispose(); post.layer = null },
  }
}
