// Strokes of a brush: each is one curve with four points, a width at both ends, and the time at which the ink runs along it. `written` is how far the whole drawing has come.
// kind 0: a wet stroke with round ends, 1: a hair that ends in nothing, 2: the one broad dry stroke of the quiet picture, 3: paper left free within the ink
export const STROKE_VERT = `attribute vec4 ab,cd,how,when; uniform vec2 uLow,uSize; uniform float uWritten,uFirst; varying vec4 vAt; varying vec3 vHow; varying float vGo;
void main(){ float s=clamp(position.y,0.,1.), over=position.y<0.?-1.:position.y>1.?1.:0., k=1.-s; vec2 a=ab.xy,b=ab.zw,c=cd.xy,d=cd.zw;
 vec2 p=k*k*k*a+3.*k*k*s*b+3.*k*s*s*c+s*s*s*d, t=3.*k*k*(b-a)+6.*k*s*(c-b)+3.*s*s*(d-c); t/=length(t)+1e-5;
 float w=mix(how.x,how.y,s), kind=how.z; if(kind>.5&&kind<1.5){ w=mix(how.x,how.y,s)*pow(max(0.,1.-s),.55)*(.45+.55*smoothstep(0.,.18,s)); over=0.; }
 p+=t*over*w+vec2(-t.y,t.x)*position.x*w; vGo=((kind>1.5&&kind<2.5?uFirst:uWritten)-when.x)/max(.01,when.y-when.x);
 vAt=vec4(s,position.x,over,w); vHow=vec3(kind,how.w,when.z); vec2 q=(p-uLow)/uSize; gl_Position=vec4(q*2.-1.,0.,1.); }`
export const STROKE_FRAG = `varying vec4 vAt; varying vec3 vHow; varying float vGo; uniform sampler2D tGrain;
void main(){ float s=vAt.x,x=vAt.y,seed=vHow.y,dry=vHow.z; vec4 n=texture2D(tGrain,vec2(x*.13+seed*.37,s*.22+seed)), m=texture2D(tGrain,vec2(x*.34+seed*.7,s*.05+seed*.31));
 float r=length(vec2(vAt.z,x))+.10*(n.g-.5), e=max(fwidth(r),.002), a=1.-smoothstep(1.-e,1.+e,r); if(vHow.x>.5&&vHow.x<1.5) a=1.-smoothstep(1.-e,1.+e,abs(x));
 float go=vGo*1.25-.12; a*=1.-smoothstep(go-.04,go+.02,s+.16*(m.g-.5)); 
 float hair=smoothstep(.0,.10,m.a-mix(-.2,.62,clamp(dry*(.35+.9*s)+.25*dry*abs(x),0.,1.)));
 a*=mix(1.,hair,step(.01,dry)); float tone=vHow.x>2.5?0.:vHow.x>.5?1.:1.-.62*smoothstep(.42,.62,m.a+.10*(n.g-.5))*(1.-smoothstep(.25,.95,abs(x-.25)))*smoothstep(.02,.30,s)*(1.-smoothstep(.62,.95,s)); if(a<.004) discard; float free=step(2.5,vHow.x); gl_FragColor=vec4(tone,free,1.-free,a); }`

/** room for n strokes; put() writes one without making anything new */
export function strokes(THREE, n, uniforms) {
  const SEG = 14, at = [], ix = [], ys = [-1, ...Array.from({length: SEG + 1}, (_, i) => i / SEG), 2]; ys.forEach((y, j) => { at.push(-1, y, 0, 1, y, 0); if (j) { const p = j * 2; ix.push(p - 2, p - 1, p, p - 1, p + 1, p) } })
  const g = new THREE.InstancedBufferGeometry(), lists = ["ab", "cd", "how", "when"].map(name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); g.instanceCount = n
  const material = new THREE.ShaderMaterial({vertexShader: STROKE_VERT, fragmentShader: STROKE_FRAG, uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, extensions: {derivatives: true}, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.visible = false
  const [A, C, H, W] = lists.map(a => a.array); let i = 0
  const pen = {hoofX: 0, hoofY: 0, mesh, room: n, get used() { return i }, begin() { i = 0 }, end() { g.instanceCount = Math.min(i, n); for (const a of lists) a.needsUpdate = true },
    put(ax, ay, bx, by, cx, cy, dx, dy, w0, w1, kind, seed, t0, t1, dry) { if (i >= n) return; const k = i++ * 4; A[k] = ax; A[k + 1] = ay; A[k + 2] = bx; A[k + 3] = by; C[k] = cx; C[k + 1] = cy; C[k + 2] = dx; C[k + 3] = dy; H[k] = w0; H[k + 1] = w1; H[k + 2] = kind; H[k + 3] = seed; W[k] = t0; W[k + 1] = t1; W[k + 2] = dry },
    dispose() { g.dispose(); material.dispose() }}
  return pen
}
