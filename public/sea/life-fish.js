// Fish bodies and the skin all fish share.
// A body is a loft: ring after ring from nose to tail root, closed and solid. Fins are thin sheets grown from it, eyes are domes.
// Model space: nose at +x, back at +y, right side at +z, length about 1.
//   aA = (s along the body 0 nose..1 tail root and beyond, v round it -1 belly..1 back, edge 0 fin root..1 tip, u across the fin rays)
//   aPart 0 body, 1 back or belly fin, 2 tail, 3 side fin (sign of z tells the side), 4 eye (aA.xy = place on the eye), 5 thin cloth (aA = s, across -1..1, edge, threads)
import * as THREE from "/vendor/three-160.module.js"

const lerp = (a, b, t) => a + (b - a) * t
// Smooth curve through [[x, a, b, ...]] rows, without overshoot at the ends.
export function curve(rows, x) {
  let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++
  const p0 = rows[Math.max(0, i - 1)], p1 = rows[i], p2 = rows[i + 1], p3 = rows[Math.min(rows.length - 1, i + 2)]
  const h = p2[0] - p1[0], t = Math.min(1, Math.max(0, (x - p1[0]) / h)), t2 = t * t, t3 = t2 * t
  return p1.slice(1).map((v, k) => { k++
    const m1 = p0 === p1 ? (p2[k] - v) / h : (p2[k] - p0[k]) / (p2[0] - p0[0]), m2 = p3 === p2 ? (p2[k] - v) / h : (p3[k] - v) / (p3[0] - p1[0])
    return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * h * m2 })
}

export function shell() { // collects parts into one geometry
  const pos = [], nor = [], a = [], part = [], index = []
  return {
    add(points, info, tris, id) {
      const g = new THREE.BufferGeometry(), base = pos.length / 3
      g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3)); g.setIndex(tris); g.computeVertexNormals()
      for (const x of points) pos.push(x); for (const x of g.attributes.normal.array) nor.push(x); for (const x of info) a.push(x)
      for (let i = 0; i < points.length / 3; i++) part.push(id); for (const i of tris) index.push(i + base)
      g.dispose()
    },
    // f(i/nu, j/nv) -> [x,y,z, a0,a1,a2,a3]
    sheet(nu, nv, f, id, flip) {
      const p = [], q = [], t = []
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const r = f(i / nu, j / nv); p.push(r[0], r[1], r[2]); q.push(r[3], r[4], r[5], r[6]) }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = i * (nv + 1) + j, m = k + nv + 1; flip ? t.push(k, k + 1, m, m, k + 1, m + 1) : t.push(k, m, k + 1, m, m + 1, k + 1) }
      this.add(p, q, t, id)
    },
    done() {
      const g = new THREE.InstancedBufferGeometry(); g.instanceCount = 1
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
      g.setAttribute("aA", new THREE.Float32BufferAttribute(a, 4)); g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1)); g.setIndex(index)
      return g
    },
  }
}

// spec: body [[s, top, bottom, halfWidth]], long (body length), square (cross-section), tail {base, len(w -1..1), high(w)}, top/bottom [{from,to,h(u),sweep}],
//       side [{s, v, long, wide, droop, back}], eye {s, v, r}
export function fishGeometry(spec, seg, round) {
  if (spec.cloth) { const out = shell(); spec.cloth(out, seg); return out.done() }
  const out = shell(), L = spec.long ?? .8, X = s => .5 - s * L, sq = spec.square ?? 1
  const at = (s, ang) => { const [t, b, w] = curve(spec.body, s), c = Math.cos(ang), n = Math.sin(ang)
    return [X(s), n > 0 ? t * n : b * n, w * Math.sign(c) * Math.abs(c) ** sq] }
  const p = [], q = [], t = []
  for (let i = 0; i <= seg; i++) for (let j = 0; j < round; j++) {
    const s = (i / seg) ** 1.35, ang = j / round * Math.PI * 2, r = at(s, ang); p.push(...r); q.push(s, Math.sin(ang), 0, 0)
    if (i < seg) { const k = i * round + j, k2 = i * round + (j + 1) % round; t.push(k, k2, k + round, k2, k2 + round, k + round) }
  }
  out.add(p, q, t, 0)
  const fine = seg > 14, mid = seg < 8, far = seg < 6 // far: a body and a tail, for a fish of a few pixels
  for (const [list, dir] of [[spec.top, 1], [spec.bottom, -1]]) for (const f of list ?? [])
    out.sheet(fine ? 28 : far ? 2 : mid ? 4 : 5, fine ? 6 : 1, (u, w) => { const s = lerp(f.from, f.to, u), [top, bot] = curve(spec.body, s), h = f.h(u), root = (dir > 0 ? top : bot) * .86
      return [X(s) - f.sweep * h * w, dir * (root + h * w), 0, s, dir, w, u * (f.rays ?? 14)] }, 1)
  const T = spec.tail
  if (T) out.sheet(fine ? 24 : far ? 2 : 6, fine ? 8 : mid ? 1 : 2, (u, w) => { const k = u * 2 - 1, len = T.len(k)
    return [X(.985) - len * w, k * lerp(T.base, T.high, w ** .8), 0, 1 + len * w, k, w, u * (T.rays ?? 16)] }, 2)
  if (!far) for (const f of spec.side ?? []) for (const z of [1, -1]) { const [top, bot, wid] = curve(spec.body, f.s), y0 = (f.v > 0 ? top : bot) * f.v, z0 = wid * Math.sqrt(1 - f.v * f.v) * .9
    out.sheet(fine ? 14 : 3, fine ? 6 : 1, (u, w) => { const fan = (u - .5) * f.wide, l = f.long * w * (f.shape ? f.shape(u) : 1 - .55 * (2 * u - 1) ** 2)
      return [X(f.s) - f.back * l - fan * (.25 + .75 * w) * .35, y0 + fan * (.25 + .75 * w) - f.droop * l, z * (z0 + l * Math.sqrt(Math.max(0, 1 - f.back * f.back))), f.s, f.v, w, u * (f.rays ?? 10)] }, 3) }
  const E = spec.eye
  if (E && !far) for (const z of [1, -1]) { const [top, , wid] = curve(spec.body, E.s), y0 = top * E.v, z0 = wid * Math.sqrt(1 - E.v * E.v), n = fine ? 18 : mid ? 5 : 7, m = fine ? 7 : mid ? 1 : 2
    out.sheet(n, m, (u, w) => { const g = u * Math.PI * 2, r = Math.sin(w * Math.PI * .5), h = Math.cos(w * Math.PI * .5)
      return [X(E.s) + Math.cos(g) * r * E.r, y0 + Math.sin(g) * r * E.r, z * (z0 - E.r * .25 + h * E.r * .62), Math.cos(g) * r, Math.sin(g) * r, w, 0] }, 4, z < 0) }
  spec.sail?.(out, seg)
  return out.done()
}

// The swimming body. SCHOOL reads place and heading from a small picture with one column per fish, others from instance attributes.
const VERT = /* glsl */`
attribute vec4 aA; attribute float aPart;
#ifdef SCHOOL
uniform sampler2D uState; uniform vec3 uBase; uniform float uSize; attribute float iId;
float hash(float n){return fract(sin(n*12.9898)*43758.5453);}
#else
attribute vec4 iPos,iDir,iMove;
#endif
uniform float uFold; uniform vec4 uGait; // side sway, waves along the body, how far forward it bends, reach of the side fins' stroke
varying vec3 vP,vN,vO; varying vec4 vA; varying float vPart,vSeed;
void main(){
#ifdef SCHOOL
  vec4 st=texelFetch(uState,ivec2(int(iId+.5),0),0),dr=texelFetch(uState,ivec2(int(iId+.5),1),0);
  float seed=hash(iId+.5),speed=st.w; vec3 at=st.xyz+uBase;
  float az=dr.x; vec3 F=vec3(cos(az)*cos(dr.y),sin(dr.y),sin(az)*cos(dr.y)); float bank=dr.z,turn=dr.w,size=uSize*(.8+.45*hash(seed*91.));
  float phase=uTime*(15.+5.*seed)+seed*60.,amp=clamp(.35+speed*.28+abs(turn)*.4,.4,1.5); BEAT
#else
  float seed=iMove.w,bank=iDir.w,turn=iMove.z,size=iPos.w,phase=iMove.x,amp=iMove.y; vec3 at=iPos.xyz,F=iDir.xyz;
#endif
  vec3 q=position,n=normal; float s=clamp(.5-q.x,0.,1.6),fin=aA.z;
  if(aPart>2.5&&aPart<3.5){float side=sign(q.z),f=sin(phase*.5+side*.4-fin*1.1); q.y+=f*fin*uGait.w; q.x-=(.5+.5*cos(phase*.5+side*.4-fin))*fin*uGait.w*.6;}
  if(aPart>4.5&&uFold>0.){ float g=aA.y*uFold*(.25+.75*s)*(1.-smoothstep(.6,.9,s))*sin(phase*.42-s*2.4)*amp,cg=cos(g),sg=sin(g); q.yz=vec2(q.y*cg-q.z*sg,q.y*sg+q.z*cg); n.yz=vec2(n.y*cg-n.z*sg,n.y*sg+n.z*cg); } // cloth opens and closes round its middle
  if(aPart>.5&&aPart<1.5) q.z+=sin(phase*.8-aA.w*.9)*fin*fin*.018;
  // a wave runs down the spine; the body follows it and the skin turns with it
  float reach=mix(uGait.z,1.,smoothstep(0.,1.,s)); reach*=reach;
  float w=phase-s*uGait.y*6.2831853,A=uGait.x*amp;
  float off=A*reach*sin(w)+turn*(s-.35)*(s-.35)*.45;
  float slope=-A*reach*uGait.y*6.2831853*cos(w)+A*2.*s*sin(w)+turn*(s-.35)*.9; // change of sideways place per step toward the tail
  if(aPart>1.5&&aPart<2.5) off+=A*.5*fin*sin(w-1.1-abs(aA.y)*.5);
  float c=1./sqrt(1.+slope*slope),sn=slope*c; vec3 turned=vec3(n.x*c+n.z*sn,n.y,n.z*c-n.x*sn);
  q.x-=q.z*-sn; q.z=q.z*c+off;
  vec3 R=normalize(cross(F,vec3(0.,1.,0.))+vec3(1e-5,0.,0.)),U=cross(R,F); float cb=cos(bank),sb=sin(bank); vec3 U2=U*cb+R*sb,R2=R*cb-U*sb;
  vec3 world=at+(F*q.x+U2*q.y+R2*q.z)*size;
  vP=world; vN=F*turned.x+U2*turned.y+R2*turned.z; vA=aA; vPart=aPart; vSeed=seed; vO=q;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

// skin: vec3 skin(float s,float v,float seed,inout float shine)      body colour, v -1 belly..1 back
//       vec3 finskin(float part,float s,float u,float edge,float seed) fin colour
const FRAG = /* glsl */`
varying vec3 vP,vN,vO; varying vec4 vA; varying float vPart,vSeed;
uniform float uScales,uSilver,uFar;
vec3 hue(float x){return .5+.5*cos(6.2831853*(x+vec3(0.,.33,.67)));}
float n1(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
SKIN
void main(){
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN+V*1e-3); if(dot(N,V)<0.) N=-N;
  float s=vA.x,v=vA.y,wake=wakeAt(vP),thin=.9,ao=.9; vec3 a,col=vec3(0.); // each part says what it is made of, and the light falls on it once, below: a phone copies the light for each place that asks
  vec3 sunHere=uSunColor*exp(-uAbsorb*16.*.55)*(.35+.9*uLife);
  if(vPart>4.5){ // silk or leaf: thin, threaded, lit through, with a sheen that slides as it turns
    float px=fwidth(vA.w),th=mix(.5,smoothstep(.3,1.,abs(fract(vA.w)-.5)*2.),1.-smoothstep(.2,.6,px)),cloud=n1(vec2(s*4.+vSeed*30.,v*2.)); a=finskin(5.,s,v,vA.z,vSeed)*(.78+.3*cloud)*(1.-.28*th);
    thin=.95; ao=.75+.25*vA.z; vec3 r=reflect(-V,N); float up=max(dot(r,uSun),0.),face=1.-abs(dot(N,V)); vec3 film=mix(vec3(1.),hue(face*.8+s*.3+vSeed*.3+.4)*1.4,.5);
    col+=uSilver*film*(.7+.5*cloud)*(seaScatter(r)*.9+sunHere*caustic(vP)*(pow(up,8.)*.4+pow(up,46.)*1.5)); col+=a*seaScatter(-N)*(.25+.35*vA.z);
  }else if(vPart<.5){
    float shine=uSilver; ao=.62+.38*smoothstep(-1.,.4,v); a=skin(s,v,vSeed,shine);
    // scales: rows of overlapping arcs. They fade out before they become smaller than a pixel.
    vec2 g=vec2(s*uScales,vO.y*uScales*1.15); g.x+=mod(floor(g.y),2.)*.5; vec2 f=fract(g)-.5; float px=max(fwidth(s),fwidth(vO.y))*uScales,near=PLAIN*(1.-smoothstep(.16,.5,px))*smoothstep(.16,.3,s);
    float d=length(vec2(f.x*.9+.32,f.y)); float lip=smoothstep(.5,.72,d); a*=1.-near*lip*.32;
    N=normalize(N+near*vec3(0.,1.,0.)*f.y*.45);
    // gill cover and mouth
    float gill=length(vec2((s-.13)*1.5,vO.y*.9)); a*=1.-PLAIN*.35*smoothstep(.012,.0,abs(gill-.17))*step(.13,s); 
    thin=.12;
    // flanks are mirrors laid in scales: they show the water, then the sun as the body turns
    vec3 r=reflect(-V,N); float up=max(dot(r,uSun),0.),face=1.-max(dot(N,V),0.); vec3 film=mix(vec3(1.),hue(face*.9+s*.35+vSeed*.25+.45)*1.5,.45);
    float glint=.7+.6*near*n1(g*3.1)+.3*n1(vec2(s*9.,v*5.+vSeed*40.));
    col+=shine*film*glint*(seaScatter(r)*1.1+sunHere*caustic(vP)*(pow(up,7.)*.35+pow(up,60.)*1.6));
    col+=a*uAir*shine*.12*pow(n1(vec2(s*22.+uTime*3.,vSeed*70.+v*8.)),4.);
  }else if(vPart>3.5){
    float r=length(vA.xy); vec3 iris=eyeskin(vSeed); a=mix(vec3(.006),iris,smoothstep(.5,.58,r)); a=mix(a,vec3(.01),smoothstep(.86,.98,r));
    vec3 h=normalize(V+uSun); thin=0.; ao=1.; col+=sunHere*pow(max(dot(N,h),0.),180.)*2.2+seaScatter(reflect(-V,N))*.22;
  }else{
    float px=fwidth(vA.w),ray=abs(fract(vA.w)-.5)*2.; ray=mix(.5,smoothstep(.55,.95,ray),1.-smoothstep(.2,.6,px));
    a=finskin(vPart,s,vA.w,vA.z,vSeed)*(1.-.4*ray*(1.-vA.z*.5));
    vec3 r=reflect(-V,N); col+=sunHere*pow(max(dot(r,uSun),0.),20.)*.12;
  }
  col+=seaLight(a,N,V,vP,thin,ao); col=seaFog(col,vP); float L=distance(vP,cameraPosition); col=mix(col,seaScatter((vP-cameraPosition)/L),smoothstep(uFar*.68,uFar,L));
  gl_FragColor=vec4(clamp(col,0.,60.),1.);
}`

export function fishMaterial(water, {skin, gait, scales = 40, silver = .2, far = 48, fold = 0, plain = false, school = false, own = {}}) {
  return new THREE.ShaderMaterial({side: THREE.DoubleSide, defines: school ? {SCHOOL: 1} : {},
    uniforms: {...water.uniforms, uGait: {value: new THREE.Vector4(...gait)}, uScales: {value: scales}, uSilver: {value: silver}, uFar: {value: far}, uFold: {value: fold}, ...own},
    vertexShader: water.glsl + VERT.replace("BEAT", /vec4 songAt\(/.test(water.glsl) ? "amp*=1.+.6*songAt(lateAt(at)).x;" : ""), fragmentShader: water.glsl + FRAG.replace("SKIN", skin).replaceAll("PLAIN", plain ? "0." : "1.")})
}
