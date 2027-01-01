// The ink itself: a small stable-fluids simulation (after Jos Stam, 1999; no foreign code). Water moves on a coarse grid, ink is carried on a fine one.
// The ink does not blur into smoke: a slight reaction keeps every spot either paper or ink, so that its edges stay edges.
export const SQUARE = "varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }"
const MOVE = `varying vec2 v; uniform sampler2D tV,tGrain; uniform vec2 uCell,uSize; uniform vec4 uPush[6],uPull; uniform float uReach[6],uDt,uCurl,uWander,uClock;
void main(){ vec2 q=texture2D(tV,v).xy; q=texture2D(tV,v-uDt*q/uSize).xy; vec2 p=v*uSize; float c=texture2D(tV,v).z;
 vec2 g=vec2(abs(texture2D(tV,v+vec2(uCell.x,0.)).z)-abs(texture2D(tV,v-vec2(uCell.x,0.)).z),abs(texture2D(tV,v+vec2(0.,uCell.y)).z)-abs(texture2D(tV,v-vec2(0.,uCell.y)).z));
 g/=length(g)+.02; q+=uDt*uCurl*uCell.x*uSize.x*c*vec2(g.y,-g.x);
 for(int i=0;i<6;i++){ vec2 d=p-uPush[i].xy; q+=uDt*uPush[i].zw*exp(-dot(d,d)/uReach[i]); }
 float a=6.2832*(texture2D(tGrain,p*.21+vec2(uClock*.011,-uClock*.007)).g*2.6+uClock*.03); q+=uDt*uWander*vec2(cos(a),sin(a));
 vec2 d=uPull.xy-p; float r=length(d)+.05; q+=uDt*(uPull.z*d/r*min(1.,r*3.)+uPull.w*vec2(-d.y,d.x)/r*exp(-r*r*2.));
 vec2 e=min(v,1.-v); q*=(1.-.35*uDt)*smoothstep(0.,.05,min(e.x,e.y)); gl_FragColor=vec4(clamp(q,-4.,4.),0.,1.); }`
const GAP = `varying vec2 v; uniform sampler2D tV; uniform vec2 uCell,uSize;
void main(){ vec2 h=uCell*uSize; gl_FragColor=vec4((texture2D(tV,v+vec2(uCell.x,0.)).x-texture2D(tV,v-vec2(uCell.x,0.)).x)*.5/h.x+(texture2D(tV,v+vec2(0.,uCell.y)).y-texture2D(tV,v-vec2(0.,uCell.y)).y)*.5/h.y,0.,0.,1.); }`
const PRESS = `varying vec2 v; uniform sampler2D tP,tGap; uniform vec2 uCell,uSize;
void main(){ vec2 h=uCell*uSize; float k=h.x*h.x; gl_FragColor=vec4((texture2D(tP,v+vec2(uCell.x,0.)).x+texture2D(tP,v-vec2(uCell.x,0.)).x+texture2D(tP,v+vec2(0.,uCell.y)).x+texture2D(tP,v-vec2(0.,uCell.y)).x-k*texture2D(tGap,v).x)*.25,0.,0.,1.); }`
const FREE = `varying vec2 v; uniform sampler2D tV,tP; uniform vec2 uCell,uSize;
void main(){ vec2 h=uCell*uSize,x=vec2(uCell.x,0.),y=vec2(0.,uCell.y); vec2 a=texture2D(tV,v+x).xy,b=texture2D(tV,v-x).xy,c=texture2D(tV,v+y).xy,d=texture2D(tV,v-y).xy;
 vec2 q=texture2D(tV,v).xy-vec2(texture2D(tP,v+x).x-texture2D(tP,v-x).x,texture2D(tP,v+y).x-texture2D(tP,v-y).x)*.5/h; gl_FragColor=vec4(q,(a.y-b.y)*.5/h.x-(c.x-d.x)*.5/h.y,1.); }`
// r: black ink, g: the pale water that has been ink, b: vermilion
const CARRY = `varying vec2 v; uniform sampler2D tI,tV,tDrawn,tGrain; uniform vec2 uSize,uLow; uniform vec4 uDrop[4],uSun,uShy; uniform float uDt,uHold,uDry,uClean,uSet,uMid;
void main(){ vec2 q=texture2D(tV,v).xy; vec4 i=texture2D(tI,v-uDt*q/uSize), d=texture2D(tDrawn,v), n=texture2D(tGrain,v*uSize*.9); vec2 p=uLow+v*uSize;
 i.r+=uDt*uSet*i.r*(1.-i.r)*(i.r-uMid); i.b+=uDt*7.*i.b*(1.-i.b)*(i.b-.45);
 i.r+=max(0.,d.r-i.r)*(1.-exp(-uDt*uHold)); i.r*=exp(-uDt*(uDry+uClean*(1.-d.r)));
 for(int k=0;k<4;k++){ float r=uDrop[k].z*(.75+.6*n.g); vec2 e=p-uDrop[k].xy; i.r=max(i.r,uDrop[k].w*(1.-smoothstep(r*.6,r*1.3,length(e)))); }
 vec2 o=p-uShy.xy; i.rg*=1.-min(.9,uDt*(7.*uShy.w*exp(-dot(o,o)/uShy.z)+2.5*(1.-smoothstep(-.42,-.12,p.y)))); // none on the person, none where our jellyfish swims
 i.g=max(i.g*exp(-uDt*.55),i.r*.92);
 float a=atan(p.y-uSun.y,p.x-uSun.x+1e-5), want=1.-smoothstep(-.03,.03,length(p-uSun.xy)-uSun.z*(1.+.020*(n.g-.5)+.035*(texture2D(tGrain,vec2(a*.159155*2.,uSun.w)).g-.5)));
 i.b+=(want-i.b)*(1.-exp(-uDt*(want>i.b?9.:5.)));
 vec2 e=min(v,1.-v); i*=smoothstep(0.,.03,min(e.x,e.y)); gl_FragColor=clamp(i,0.,1.2); }`

export function flow(THREE, renderer, shared) {
  const ok = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float"), quad = new THREE.BufferGeometry(), cam = new THREE.Camera(), scene = new THREE.Scene(), none = new THREE.Texture()
  quad.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  const target = () => new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false}), pair = () => [target(), target()]
  const u = {tV: {value: none}, tP: {value: none}, tGap: {value: none}, tI: {value: none}, uCell: {value: new THREE.Vector2(1, 1)}, uDt: {value: .033}, uCurl: {value: 1.2}, uWander: {value: .2}, uClock: {value: 0}, uHold: {value: 0}, uDry: {value: .3}, uClean: {value: 0}, uSet: {value: 8}, uMid: {value: .5},
    uPush: {value: Array.from({length: 6}, () => new THREE.Vector4())}, uReach: {value: [1, 1, 1, 1, 1, 1]}, uPull: {value: new THREE.Vector4()}, uDrop: {value: Array.from({length: 4}, () => new THREE.Vector4(0, 0, .01, 0))}, uShy: {value: new THREE.Vector4(-.65, .12, .030, 1)}, uSun: {value: new THREE.Vector4(0, 1, .01, 0)}, ...shared}
  const make = fragmentShader => { const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({vertexShader: SQUARE, fragmentShader, uniforms: u, depthTest: false, depthWrite: false})); m.frustumCulled = false; m.visible = false; return m }
  const pass = {move: make(MOVE), gap: make(GAP), press: make(PRESS), free: make(FREE), carry: make(CARRY)}, V = pair(), P = pair(), I = pair(), G = target(), all = [...V, ...P, ...I, G]
  const run = (mesh, to) => { mesh.visible = true; scene.children[0] = mesh; renderer.setRenderTarget(to); renderer.render(scene, cam); mesh.visible = false }
  const swap = a => { const t = a[0]; a[0] = a[1]; a[1] = t }
  return {ok, u, meshes: Object.values(pass), run, quad, cam, none,
    size(vw, vh, iw, ih) { for (const t of [...V, ...P, G]) t.setSize(vw, vh); for (const t of I) t.setSize(iw, ih); u.uCell.value.set(1 / vw, 1 / vh); this.clear() },
    clear() { if (!ok) return; renderer.setClearColor(0, 0); for (const t of all) { renderer.setRenderTarget(t); renderer.clear(true, false, false) } },
    step() {
      u.tV.value = V[0].texture; run(pass.move, V[1]); swap(V); u.tV.value = V[0].texture; run(pass.gap, G); u.tGap.value = G.texture
      for (let i = 0; i < 8; i++) { u.tP.value = P[0].texture; run(pass.press, P[1]); swap(P) }
      u.tP.value = P[0].texture; run(pass.free, V[1]); swap(V); u.tV.value = V[0].texture; u.tI.value = I[0].texture; run(pass.carry, I[1]); swap(I); u.tI.value = I[0].texture },
    get ink() { return ok ? I[0].texture : none }, get water() { return ok ? V[0].texture : none },
    dispose() { for (const t of all) t.dispose(); for (const m of Object.values(pass)) m.material.dispose(); quad.dispose(); none.dispose() }}
}
