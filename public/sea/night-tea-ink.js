// The painting hand of the tea world. Each depth of the land is painted once, into its own sheet, and then only moved:
// first a height field of rock pillars, then ink laid on it (washes by its light, strokes that run down its slopes,
// dots of moss), then crooked pines. r: ink, g: where there is rock or tree, b: falling water, a: clear of the mist.
import {built} from "./night-pieces.js"
const SQUARE = "varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}"
const VALUE = `
float ha(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);}
float no(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return .53*no(p)+.27*no(p*2.03+7.1)+.13*no(p*4.1+3.7)+.07*no(p*8.3+1.9);}`

// A cloud that repeats: rg two slow fields, b paper fibre, a ridges
const CLOUD = `varying vec2 v;
float ha(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);}
float no(vec2 p,vec2 m,float s){vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,m)+s,b=mod(i+1.,m)+s; return mix(mix(ha(a),ha(vec2(b.x,a.y)),f.x),mix(ha(vec2(a.x,b.y)),ha(b),f.x),f.y);}
float fb(float m,float s){float a=.5,r=0.; for(int i=0;i<5;i++){r+=a*no(v*m,vec2(m),s+float(i)*17.); m*=2.; a*=.5;} return r/.97;}
void main(){float fib=.5*no(v*vec2(24.,160.),vec2(24.,160.),5.)+.5*no(v*vec2(150.,40.),vec2(150.,40.),9.); gl_FragColor=vec4(fb(4.,11.),fb(4.,71.),fib,1.-abs(2.*fb(5.,131.)-1.));}`

const ROCK = VALUE + `varying vec2 v; uniform vec4 uBox,uP[16],uQ[16]; uniform float uPx;
void main(){vec2 p=mix(uBox.xy,uBox.zw,v); vec4 o=vec4(0.); float edge=0.,seam=0.;
for(int i=0;i<16;i++){vec4 P=uP[i],Q=uQ[i]; if(P.z<=0.) continue; float w=P.z,sd=Q.y,free=Q.z*2.,dy=P.y-p.y+free*w*.35*(no(vec2(p.x/w*2.3,sd))-.5)+w*.14*(no(vec2(p.x/w*8.,sd+3.))-.5); if(dy<=0.) continue;
float c=P.x+Q.x*dy+w*.5*mix(smoothstep(0.,1.5,dy/w),1.,min(1.,free))*(no(vec2(p.y/w*.6+sd,sd))-.5), s=p.x>c?1.:0.;
float ledge=no(vec2(p.y/w*1.5+sd*3.,sd+s*9.)), chip=no(vec2(p.y/w*6.+sd,sd+s*5.)), tiny=no(vec2(p.y/w*19.,sd+s*3.));
float H=w*(.42+.58*smoothstep(0.,2.2,dy/w))*min(1.,sqrt(dy/(w*.34)))*(.78+.42*ledge+.16*chip+.06*tiny)+Q.w*dy;
float e=H-abs(p.x-c); if(e<=-uPx) continue; float u=clamp((p.x-c)/H,-1.,1.);
vec2 q=vec2((p.x-c)/w*1.7+sd,p.y/w*.42+sd); q.x+=.55*(no(q*vec2(1.,2.6)+4.)-.5); float r1=1.-abs(2.*fb(q*1.15)-1.), r2=1.-abs(2.*fb(q*vec2(2.9,2.2)+9.)-1.), step1=fb(vec2(q.x*1.2,q.y*5.5));
float h=w*(.95*sqrt(max(0.,1.-u*u))+.62*r1*r1+.26*r2+.34*step1), k=smoothstep(-uPx*.5,uPx*1.2,e);
float foot=smoothstep(P.w-.08,P.w+.42,p.y+.22*(fb(p*vec2(3.1,5.)+sd)-.5)); o=mix(o,vec4(h+float(i)*.05,1.,foot,Q.z),k); edge=edge*(1.-k)+k; seam=max(seam*(1.-k),(1.-smoothstep(0.,uPx*5.,e))*k);}
gl_FragColor=vec4(o.r,edge,o.b,seam);}`

const INK = VALUE + `varying vec2 v; uniform sampler2D tRock; uniform vec2 uTexel; uniform vec4 uBox,uFall; uniform float uPx,uSeed;
vec2 slope(vec2 q){return vec2(texture2D(tRock,q+vec2(uTexel.x,0.)).r-texture2D(tRock,q-vec2(uTexel.x,0.)).r,texture2D(tRock,q+vec2(0.,uTexel.y)).r-texture2D(tRock,q-vec2(0.,uTexel.y)).r)/(2.*uPx);}
void main(){vec4 k=texture2D(tRock,v); vec2 p=mix(uBox.xy,uBox.zw,v), g=clamp(slope(v),-4.,4.); vec3 n=normalize(vec3(-g,1.));
float lit=clamp(dot(n,normalize(vec3(-.62,.5,.6))),0.,1.), shade=1.-lit;
// strokes run down the slope, as the brush did: the grain of the paper, drawn out along the way water would take
float s1=0.,s2=0.,wt=0.; for(int d=0;d<2;d++){vec2 q=v; float sg=d==0?1.:-1.; for(int i=0;i<11;i++){vec2 f=clamp(slope(q),-3.,3.), way=normalize(vec2(-f.x*.55,-f.y*.35-.95))*sg; float a=1.-float(i)/12.; vec2 c=q/uTexel; s1+=a*ha(floor(c/1.7)+uSeed); s2+=a*ha(floor(c/4.1)+uSeed+40.); wt+=a; q+=way*uTexel*2.1;}}
s1/=wt; s2/=wt; float hemp=smoothstep(.50,.62,s1), broad=smoothstep(.50,.66,s2);
// axe cuts: short wedges, slanting, in the shade
vec2 a=mat2(.80,.60,-.60,.80)*p*vec2(1.)/uPx; float cut=no(vec2(a.x/22.,a.y/4.6)+uSeed)*.65+no(vec2(a.x/9.,a.y/2.6)+uSeed+8.)*.35; cut=smoothstep(.54,.70,cut)*smoothstep(.34,.7,shade);
float patchy=fb(p*vec2(6.,4.)+uSeed), wash=.10+.72*pow(max(shade,0.),1.35)*(.6+.7*patchy)+.20*smoothstep(.5,1.,k.b)*patchy, ink=wash;
ink+=hemp*(.10+.30*shade)*smoothstep(.25,.6,patchy+.3*shade)+broad*.20*smoothstep(.3,.8,shade)+cut*.34;
// the outline: wet and wide on the side away from the light, dry and broken on the other
float right=1.-texture2D(tRock,v+vec2(4.,1.)*uTexel).g, left=1.-texture2D(tRock,v+vec2(-2.,1.)*uTexel).g, top=1.-texture2D(tRock,v+vec2(0.,2.5)*uTexel).g, wide=1.-texture2D(tRock,v+vec2(11.,2.)*uTexel).g;
ink+=.45*right+.22*wide+.55*k.a*smoothstep(.30,.60,no(p/uPx/vec2(4.,22.)+5.))+(.5*left+.5*top)*smoothstep(.38,.56,no(p/uPx/vec2(3.,16.)));
// moss: dots that gather on the crests
vec2 cell=p/uPx/5.2; vec2 id=floor(cell); float dots=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){vec2 i=id+vec2(x,y), c=i+.5+.7*(vec2(ha(i+3.),ha(i+9.))-.5); vec2 tc=(c*5.2*uPx-uBox.xy)/(uBox.zw-uBox.xy); float up=texture2D(tRock,tc).g*(1.-texture2D(tRock,tc+vec2(0.,13.)*uTexel).g), crest=clamp(slope(tc).y*-.35+.1,0.,1.); float want=max(up*.85,crest*.5*step(.55,fb(c*.09+uSeed))); dots=max(dots,step(ha(i+21.),want)*(1.-smoothstep(.22,.46,length((cell-c)*vec2(.8,1.1)))));}
ink=max(ink,dots*.92);
// bare paper, where water falls
float fx=uFall.x+.010*sin(p.y*17.)+.006*sin(p.y*41.), wd=uFall.w*(1.+.8*smoothstep(uFall.y,uFall.z,p.y)), fall=(1.-smoothstep(wd*.6,wd,abs(p.x-fx)))*(1.-smoothstep(uFall.y-.01,uFall.y+.01,p.y))*smoothstep(uFall.z,uFall.z+.05,p.y)*step(.0001,uFall.w);
float bank=(1.-smoothstep(wd,wd*3.4,abs(p.x-fx)))*(1.-smoothstep(uFall.y-.02,uFall.y+.03,p.y))*smoothstep(uFall.z,uFall.z+.1,p.y)*step(.0001,uFall.w); ink=mix(ink+bank*.3,0.,fall);
gl_FragColor=vec4(clamp(ink,0.,1.),k.g,fall,k.b);}`

const PINE_V = "attribute vec3 kind; attribute vec2 at; varying vec3 vK; varying vec2 vA; uniform vec4 uBox; void main(){vK=kind; vA=at; gl_Position=vec4((position.xy-uBox.xy)/(uBox.zw-uBox.xy)*2.-1.,0.,1.);}"
const PINE = VALUE + `varying vec3 vK; varying vec2 vA;
void main(){float a,ink; if(vK.x<.5){a=1.-smoothstep(.55,1.,abs(vA.x)); ink=.78+.22*smoothstep(-.4,.9,vA.x)-.25*step(.62,no(vec2(vA.x*3.,vA.y*9.)+vK.y));}
else {vec2 q=vA; q.y=q.y<0.?q.y*2.7:q.y*1.15; float an=atan(vA.y+.55,vA.x), r=length(q)+.34*(no(vec2(an*7.,vK.y))-.5)+.20*(no(vec2(an*26.,vK.y+4.))-.5), nd=no(vec2(an*34.,length(vA)*2.2+vK.y)); a=(1.-smoothstep(.70,.98,r))*(.62+.5*smoothstep(.25,.6,nd)); ink=.62+.38*smoothstep(.3,.75,nd)*(1.-.4*smoothstep(-.1,.8,vA.y));}
a=clamp(a,0.,1.); gl_FragColor=vec4(a*clamp(ink,0.,1.),a,0.,a*vK.z);}`

/** A crooked pine that grows out of the rock at (x, y): a trunk with two bends, and flat clouds of needles on its arms. */
function pine(out, rnd, x, y, size, side) {
  const way = [[x, y]]; let a = Math.PI / 2 - side * (.55 + rnd() * .35), px = x, py = y; const parts = 7
  for (let i = 0; i < parts; i++) { a += side * (i < 3 ? .26 : -.20) + (rnd() - .5) * .75; a = Math.min(2.5, Math.max(.65, a)); px += Math.cos(a) * size / parts * 1.05; py += Math.sin(a) * size / parts; way.push([px, py]) }
  const quad = (p, kind) => out.push({p, kind}), bar = (A, B, w0, w1, s) => { const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; quad([[A[0] - nx * w0, A[1] - ny * w0, 1, 0], [A[0] + nx * w0, A[1] + ny * w0, -1, 0], [B[0] + nx * w1, B[1] + ny * w1, -1, 1], [B[0] - nx * w1, B[1] - ny * w1, 1, 1]], [0, s, 1]) }
  const cloud = (cx, cy, r, s) => { const t = (rnd() - .5) * .16; quad([[-1, -.45], [1, -.45], [1, 1], [-1, 1]].map(([u, v]) => [cx + r * u, cy + r * .62 * v + r * u * t, u, v]), [1, s, 1]) }
  for (let i = 0; i < parts; i++) bar(way[i], way[i + 1], size * .040 * (1 - i / parts * .75), size * .040 * (1 - (i + 1) / parts * .75), rnd() * 50)
  for (let i = 3; i < parts; i++) { const w = way[i], s = (i % 2 ? 1 : -1) * side, l = size * (.46 - .045 * i) * (.7 + rnd() * .6), end = [w[0] + s * l, w[1] + size * (.02 + rnd() * .07)]; bar(w, end, size * .014, size * .006, rnd() * 50); cloud(end[0], end[1], size * (.25 + rnd() * .10), rnd() * 90); if (rnd() < .6) cloud(w[0] + s * l * .4, w[1] + size * .05, size * .17, rnd() * 90) }
  cloud(px, py, size * .27, rnd() * 90); cloud(px - side * size * .12, py + size * .06, size * .17, rnd() * 90)
}

/** sheets: [{box: [x0, y0, x1, y1], rocks: [[x, top, half width, foot, lean, how free its top is, widening]], fall, pines: [[x, y, size, side]]}]. next() paints one sheet and says if there are more. */
export function* createInk(THREE, renderer, {rnd, detail, sheets, kept = []}) {
  const owned = [], keep = o => (owned.push(o), kept.push(o), o), scene = new THREE.Scene(), lens = new THREE.Camera(), flat = keep(new THREE.PlaneGeometry(2, 2)), face = new THREE.Mesh(flat); face.frustumCulled = false; scene.add(face)
  const make = (f, uniforms) => keep(new THREE.ShaderMaterial({vertexShader: SQUARE, fragmentShader: f, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending}))
  const soft = {minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false}
  const cloud = keep(new THREE.WebGLRenderTarget(256, 256, {...soft, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping})), cloudMat = make(CLOUD, {})
  const rock = make(ROCK, {uBox: {value: new THREE.Vector4()}, uP: {value: Array.from({length: 16}, () => new THREE.Vector4())}, uQ: {value: Array.from({length: 16}, () => new THREE.Vector4())}, uPx: {value: 1}})
  const ink = make(INK, {tRock: {value: null}, uTexel: {value: new THREE.Vector2()}, uBox: rock.uniforms.uBox, uFall: {value: new THREE.Vector4()}, uPx: rock.uniforms.uPx, uSeed: {value: 0}})
  const tree = keep(new THREE.ShaderMaterial({vertexShader: PINE_V, fragmentShader: PINE, uniforms: {uBox: rock.uniforms.uBox}, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}))
  const per = Math.round(300 + 230 * detail) // points to a unit; the picture is two units high
  for (const s of sheets) { const [x0, y0, x1, y1] = s.box; s.target = keep(new THREE.WebGLRenderTarget(Math.round((x1 - x0) * per), Math.round((y1 - y0) * per), {...soft, wrapS: THREE.MirroredRepeatWrapping, anisotropy: 1})); yield "sheets"
    const quads = []; for (const [x, y, size, side] of s.pines ?? []) { pine(quads, rnd, x, y, size, side); yield "pines" }
    const pos = [], kind = [], at = [], idx = []; let nq = 0; for (const {p, kind: k} of quads) { const n = pos.length / 3; for (const c of p) { pos.push(c[0], c[1], 0); at.push(c[2], c[3]); kind.push(...k) } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); if (++nq % 32 === 0) yield "pines" }
    const g = s.trees = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("kind", new THREE.Float32BufferAttribute(kind, 3)); g.setAttribute("at", new THREE.Float32BufferAttribute(at, 2)); g.setIndex(idx); yield "sheets" }
  face.geometry = flat; face.material = cloudMat; yield* built(renderer, scene, lens, cloud)
  const show = (to, geometry, material) => { face.geometry = geometry; face.material = material; renderer.setRenderTarget(to); renderer.render(scene, lens) }
  let done = -1
  return {cloud: cloud.texture, sheets, get ready() { return done >= sheets.length },
    next() {
      if (done >= sheets.length) return false
      const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false
      if (done < 0) show(cloud, flat, cloudMat)
      else { const s = sheets[done], t = s.target, high = new THREE.WebGLRenderTarget(t.width, t.height, {type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter})
        rock.uniforms.uBox.value.set(...s.box); rock.uniforms.uPx.value = 1 / per; for (let i = 0; i < 16; i++) { const r = s.rocks[i]; rock.uniforms.uP.value[i].set(r?.[0] ?? 0, r?.[1] ?? 0, r?.[2] ?? 0, r?.[3] ?? 0); rock.uniforms.uQ.value[i].set(r?.[4] ?? 0, 3 + i * 7.3 + done * 31.7 + s.seed, r?.[5] ?? .5, r?.[6] ?? .03) }
        show(high, flat, rock); ink.uniforms.tRock.value = high.texture; ink.uniforms.uTexel.value.set(1 / t.width, 1 / t.height); ink.uniforms.uFall.value.set(...(s.fall ?? [0, 0, 0, 0])); ink.uniforms.uSeed.value = done * 13 + s.seed
        show(t, flat, ink); if (s.trees.index.count) show(t, s.trees, tree); high.dispose() }
      done++; renderer.setRenderTarget(was); renderer.autoClear = auto; return done < sheets.length
    },
    dispose() { for (const o of owned) o.dispose() }}
}
