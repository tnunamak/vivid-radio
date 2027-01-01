// The merry-go-round of night-carousel.js: platform, mirrored middle, posts, scalloped edge, a roof of twelve
// striped cloths that unfold one after another, its rows of bulbs, two bare trees and a child with a lantern.
const TAU = Math.PI * 2, PETALS = 12, EAVE = 7.5, RIM = 6.1
// Where a point of the roof stands: a = place round the axis in petals, k = 0 at the edge .. 1 at the top, u = -1..1 across.
export const ROOF = `
uniform float uOpen,uT;
float unfold(float petal){ float x=clamp(uOpen*1.85-.85*fract(petal/${PETALS}.+.27),0.,1.); return x*x*(3.-2.*x); }
vec3 roof(float petal,float k,float u){
  float o=unfold(petal),q=1.-o,w=.26179939; float sway=.16*sin(uT*.8+petal*1.9)*o*k;
  vec2 shut=vec2(mix(${EAVE},.12,k),${RIM}+4.3*(.34*k+.66*k*k)),half_=vec2(${EAVE}+.3-2.2*k,${RIM}+9.0*k),wide=vec2(${EAVE}+6.2*pow(max(k,0.),1.15),${RIM}+3.3*sin(k*2.35));
  vec2 p=q*q*shut+2.*q*o*half_+o*o*wide; p+=vec2(.5,1.)*sway; float flat_=shut.x*tan(w);
  float leaf=${EAVE}*tan(w)*(1.+.22*sin(3.14159*k))*pow(max(0.,1.-pow(max(k,0.),2.1)),.85); float half2=mix(flat_,leaf,o);
  p.x-=(.55*u*u*o*sin(3.14159*min(1.,k*.9)))+(1.-cos(u*w))*shut.x*q; p.y-=.35*u*u*o*k*k;
  float a=petal*.52359878; vec2 out_=vec2(cos(a),sin(a)); return vec3(out_.x*p.x-out_.y*u*half2,p.y,out_.y*p.x+out_.x*u*half2);
}`
export function* buildCarousel(THREE, {u, material, scene, random, AIR}) {
  const own = [], group = new THREE.Group(); scene.add(group)
  const geo = (attributes, index) => { const g = new THREE.BufferGeometry(); for (const [n, a, k] of attributes) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); if (index) g.setIndex(index); own.push(g); return g }
  const mesh = (g, m, parent = group) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; parent.add(x); return x }
  // ---- fixed parts in one draw: aC = colour and shine (shine 2 = mirror)
  const pos = [], nor = [], col = []
  const add = (g, c, place) => { const f = g.toNonIndexed(), p = f.attributes.position, n = f.attributes.normal; if (place) f.applyMatrix4(place); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); const q = typeof c === "function" ? c(p.getX(i), p.getY(i), p.getZ(i)) : c; col.push(...q) } g.dispose(); f.dispose() }
  const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)
  const wood = [.10, .045, .030, .2], gold = [.42, .24, .085, 1], red = [.20, .035, .030, .25]
  const lathe = (pts, c, n = 72) => add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), c)
  lathe([[8.05, 0], [8.0, .10], [7.86, .16], [7.86, .40], [7.96, .46], [7.96, .56], [7.72, .62], [0, .62]], (x, y) => y > .60 ? wood : y > .44 ? gold : y > .15 ? red : gold)
  yield "platform"; lathe([[2.15, .62], [2.15, .95], [1.72, 1.05], [1.58, 1.15]], gold, 36); lathe([[1.5, 1.15], [1.5, 5.3]], [.10, .12, .17, 2], 48); lathe([[1.55, 5.25], [1.8, 5.45], [2.3, 5.9], [2.35, 6.25], [2.0, 6.35], [0, 6.35]], gold, 36)
  for (let i = 0; i < 12; i++) { if (i % 3 === 0) yield "posts"; const a = i / 12 * TAU, c = Math.cos(a), s = Math.sin(a); add(new THREE.CylinderGeometry(.055, .055, 4.1, 6), gold, at(c * 1.53, 3.2, s * 1.53)); const b = a + TAU / 24; add(new THREE.CylinderGeometry(.065, .075, 5.5, 8), gold, at(Math.cos(b) * 7.3, 3.35, Math.sin(b) * 7.3)); add(new THREE.SphereGeometry(.15, 10, 8), gold, at(Math.cos(b) * 7.3, 5.2, Math.sin(b) * 7.3)) }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(new THREE.CylinderGeometry(.045, .045, 5.5, 7), gold, at(Math.cos(a) * 5.1, 3.35, Math.sin(a) * 5.1)) }
  yield "posts"; { // the edge: a band with two scallops to each petal
    const n = 288, g = new THREE.BufferGeometry(), p = [], id = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, sc = Math.abs(Math.sin(a * 12)), r = EAVE + .04; for (const y of [RIM + .14, RIM - .22, RIM - .38 - .46 * Math.sqrt(sc)]) p.push(Math.cos(a) * r, y, Math.sin(a) * r) }
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; id.push(a, a + 3, a + 1, a + 1, a + 3, a + 4) } g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals()
    add(g, (x, y, z) => y > RIM - .2 ? gold : Math.floor(Math.atan2(z, x) / TAU * 24 + 48) % 2 ? [.24, .165, .105, .1] : [.15, .024, .022, .1]) }
  const solid = material(`attribute vec3 normal2; attribute vec4 aC; varying vec3 vN,vW,vL; varying vec4 vC; void main(){ vL=position; vC=aC; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal2; gl_Position=projectionMatrix*viewMatrix*w; }`, `${AIR}
    varying vec3 vN,vW,vL; varying vec4 vC;
    void main(){ vec3 away=vW-cameraPosition; float far=length(away); vec3 V=-away/far,N=normalize(vN); if(dot(N,V)<0.) N=-N;
      vec3 L=vec3(0.,4.6,0.)-vW; float d=length(L); L/=d; float in_=max(0.,dot(N,L)*.6+.4)*9./(d*d+9.); // the bulbs stand all round: soft light from within
      vec2 rim=normalize(vL.xz+1e-4); vec3 B=vec3(rim.x*7.5,5.6,rim.y*7.5)-vL; float e=dot(B,B); in_+=.55/(1.+e*1.4);
      vec3 warm=vec3(1.9,.92,.34)*uBulb,c=vC.rgb*(vec3(.10,.17,.34)*(.5+.5*N.y)+warm*in_*1.5);
      vec3 R=reflect(-V,N); float az=atan(R.z,R.x); if(vC.a>1.5){ float g=pow(max(.5+.5*cos(az*18.+uSpin*3.),0.),10.)*exp(-pow(abs(fract(R.y*2.2+vL.y*.33)-.5)*4.2,2.)); c+=warm*(.10+1.25*g)+vec3(.05,.07,.12); }
      else c+=warm*vC.a*.34*pow(max(.5+.5*cos(az*12.),0.),6.)*vec3(1.,.8,.55)*in_;
      gl_FragColor=vec4(mist(c,far,away/far),1.); }`, {side: THREE.DoubleSide})
  yield "platform"; mesh(geo([["position", pos, 3], ["normal2", nor, 3], ["aC", col, 4]]), solid)
  // ---- the roof
  yield "platform"; { const p = [], id = [], rows = 18, cols = 8; for (let i = 0; i < PETALS; i++) { const first = p.length / 3; for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) p.push(i, r / rows, c / cols * 2 - 1); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = first + r * (cols + 1) + c, b = a + cols + 1; id.push(a, b, a + 1, b, b + 1, a + 1) } }
    mesh(geo([["position", p, 3]], id), material(`${ROOF} varying vec3 vW,vP,vI; varying float vO; void main(){ vP=position; vO=unfold(position.x); vec3 q=roof(position.x,position.y,position.z); float a=position.x*.52359878; vI=mat3(modelMatrix)*vec3(-cos(a),0.,-sin(a)); vec4 w=modelMatrix*vec4(q,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, `${AIR}
      varying vec3 vW,vP,vI; varying float vO; uniform float uShaft;
      void main(){ vec3 away=vW-cameraPosition; float far=length(away); vec3 V=-away/far,N=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(N,V)<0.) N=-N;
        float k=vP.y,x=abs(vP.z),aa=fwidth(vP.z)+.02,light=1.-smoothstep(.5-aa,.5+aa,x); vec3 cloth=mix(vec3(.24,.028,.026),vec3(.42,.255,.15),light);
        vec3 L=normalize(vec3(0.,7.,0.)-vW); float inside=smoothstep(-.25,.35,dot(N,L)); // the side that looks at the light
        float fall=mix(.07+.35*exp(-k*7.),(1.15*exp(-k*2.0)+.16)*mix(.48,1.,inside),vO), fold=.82+.18*cos(vP.z*9.4)*vO;
        vec3 c=cloth*(vec3(.10,.17,.34)*(.45+.55*max(N.y,0.))+vec3(2.0,.95,.34)*uBulb*fall*fold);
        float hem=smoothstep(.90,1.,x)*(.4+.6*vO); c=mix(c,vec3(.9,.46,.15)*uBulb*fall*1.4,hem*.6);
        gl_FragColor=vec4(mist(c,far,away/far),1.); }`, {side: THREE.DoubleSide})) }
  // ---- bulbs: small discs that look at us, never smaller than a dot of light. aB = place, or (petal, k, edge) on the cloth
  yield "roof"; { const p = [], q = [], id = [], bulb = (x, y, z, kind, size, phase) => { const f = p.length / 3; for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); q.push(c[0], c[1], kind, size + phase * 10) } id.push(f, f + 1, f + 2, f, f + 2, f + 3) }
    const ring = (n, r, y, size) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; bulb(Math.cos(a) * r, y, Math.sin(a) * r, 0, size, i % 8) } }
    ring(72, EAVE + .1, RIM + .02, 1); ring(48, 7.98, .5, .7); ring(20, 2.36, 6.08, .8); ring(24, EAVE + .07, RIM - .78, .7); for (let i = 0; i < 12; i++) for (const y of [1.6, 2.4, 3.2, 4.0, 4.8]) { const a = i / 12 * TAU; bulb(Math.cos(a) * 1.6, y, Math.sin(a) * 1.6, 0, .55, i % 8) }
    for (let i = 0; i < 12; i++) for (let j = 1; j < 11; j++) bulb(i, j / 11.4, -1, 1, .62, j % 8); bulb(0, 10.75, 0, 2, 3.2, 0)
    const m = mesh(geo([["position", p, 3], ["aB", q, 4]], id), material(`${ROOF} attribute vec4 aB; uniform float uBulb,uRest,uShaft; varying vec2 vC; varying float vI;
      void main(){ vC=aB.xy; float phase=floor(aB.w/10.),size=aB.w-phase*10.; vec3 p=position; if(aB.z>.5&&aB.z<1.5) p=roof(position.x,position.y,position.z); if(aB.z>1.5) p.y+=uOpen*uOpen*2.;
        vI=(.72+.28*sin(phase*.785-uT*1.3))*mix(1.,.30+.5*step(5.5,phase),uRest)*(aB.z>1.5?1.5*(1.-uOpen):1.); vec4 w=modelMatrix*vec4(p,1.); vec4 v=viewMatrix*w; float s=max(.30*size,-v.z*.0052*sqrt(size)); v.xyz+=normalize(-v.xyz)*.35; v.xy+=aB.xy*s; gl_Position=projectionMatrix*v; }`,
      `varying vec2 vC; varying float vI; uniform float uBulb; void main(){ float r=dot(vC,vC); if(r>1.) discard; float core=(1.-smoothstep(.03,.16,r)),glow=pow(max(1.-r,0.),3.)*.20; vec3 c=mix(vec3(1.2,.34,.07),vec3(4.4,2.5,1.05),min(1.,uBulb))*core+vec3(1.5,.62,.18)*glow; gl_FragColor=vec4(c*vI*(.10+uBulb*.9),1.); }`, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); m.renderOrder = 4 }
  let child; // ---- two bare trees far behind, and the child before it
  yield "bulbs"; const tp = [], ti = [], limb = (a, b, r0, r1) => { const d = new THREE.Vector3().subVectors(b, a).normalize(), x = new THREE.Vector3(0, .1, 1).cross(d).normalize(), y = new THREE.Vector3().crossVectors(d, x), f = tp.length / 3; for (const [c, r] of [[a, r0], [b, r1]]) for (let i = 0; i < 5; i++) { const g = i / 5 * TAU, s = Math.sin(g) * r, k = Math.cos(g) * r; tp.push(c.x + x.x * k + y.x * s, c.y + x.y * k + y.y * s, c.z + x.z * k + y.z * s) } for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; ti.push(f + i, f + j, f + i + 5, f + j, f + j + 5, f + i + 5) } }
  let grown = 0; const grow = function* (a, dir, len, r, depth) { if (++grown % 12 === 0) yield "trees"; let p = a, d = dir.clone(); for (let i = 0; i < 3; i++) { d.x += (random() - .5) * .28; d.z += (random() - .5) * .28; d.y += .05; d.normalize(); const e = p.clone().addScaledVector(d, len / 3); limb(p, e, r * (1 - i * .12), r * (.88 - i * .12)); p = e; if (depth > 0 && i > 0) { const side = new THREE.Vector3(random() - .5, .25 + random() * .4, random() - .5).normalize(); yield* grow(p, d.clone().multiplyScalar(.55).addScaledVector(side, .85).normalize(), len * (.60 + random() * .16), r * .52, depth - 1) } } if (depth > 0) yield* grow(p, d, len * .66, r * .6, depth - 1) }
  for (const [x, z, h] of [[-15.5, -26, 7.6], [18, -34, 6.6], [-46, -60, 7], [52, -52, 7.4]]) yield* grow(new THREE.Vector3(x, -.2, z), new THREE.Vector3((random() - .5) * .2, 1, 0).normalize(), h, h * .045, 4)
  mesh(geo([["position", tp, 3]], ti), material(`varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, `${AIR} varying vec3 vW; void main(){ vec3 a=vW-cameraPosition; float d=length(a); gl_FragColor=vec4(mist(vec3(.003,.005,.014)+vec3(.05,.022,.007)*uBulb*exp(-length(vW-vec3(0.,5.,0.))*.06),d,a/d),1.); }`, {side: THREE.DoubleSide}), scene)
  yield "trees"; { const p = [], n = [], k = [], put = (g, kind, m) => { const f = g.toNonIndexed(); f.applyMatrix4(m); const a = f.attributes; for (let i = 0; i < a.position.count; i++) { p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); k.push(kind) } g.dispose(); f.dispose() }, v = (x, y) => new THREE.Vector2(x, y), I = at(0, 0, 0)
    put(new THREE.LatheGeometry([v(.225, .30), v(.20, .45), v(.15, .68), v(.125, .84), v(.06, .92), v(0, .93)], 14), 0, I); for (const x of [-.07, .07]) put(new THREE.CylinderGeometry(.042, .045, .34, 7), 0, at(x, .16, 0)); put(new THREE.SphereGeometry(.118, 14, 11), 1, at(0, 1.03, 0)); put(new THREE.ConeGeometry(.13, .22, 12), 1, at(0, 1.16, .02))
    put(new THREE.CylinderGeometry(.032, .036, .36, 7), 0, new THREE.Matrix4().makeRotationZ(-1.15).setPosition(.24, .70, 0)); put(new THREE.SphereGeometry(.065, 10, 8), 2, at(.42, .50, 0))
    child = mesh(geo([["position", p, 3], ["normal2", n, 3], ["aKind", k, 1]]), material(`attribute vec3 normal2; attribute float aKind; uniform float uLook; varying vec3 vN,vW; varying float vK; void main(){ vK=aKind; vec3 p=position; if(aKind>.5&&aKind<1.5){ float a=uLook*.85,c=cos(a),s=sin(a); p.yz=vec2(.95,0.)+mat2(c,-s,s,c)*(p.yz-vec2(.95,0.)); } vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=normal2; gl_Position=projectionMatrix*viewMatrix*w; }`,
      `${AIR} varying vec3 vN,vW; varying float vK; void main(){ vec3 a=vW-cameraPosition; float d=length(a); vec3 N=normalize(vN),V=-a/d; float rim=pow(abs(1.-abs(dot(N,V))),2.)*max(0.,dot(N,normalize(vec3(0.,5.,0.)-vW))*.7+.3); vec3 c=vec3(.006,.008,.018)+vec3(1.2,.55,.18)*rim*.5*uBulb; c+=vec3(.5,.22,.07)*max(0.,N.x)*.25; if(vK>1.5) c=vec3(4.2,2.2,.8); gl_FragColor=vec4(mist(c,d,a/d),1.); }`, {side: THREE.DoubleSide}), scene)
    child.position.set(-5.4, 0, 12); child.scale.setScalar(1.12) }
  return {group, child, dispose() { for (const g of own) g.dispose() }}
}
