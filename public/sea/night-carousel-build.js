// The round house of night-carousel.js: a top that stands on its point, a floor, posts, a scalloped edge, a roof of twelve striped cloths that unfold one after another, rows of bulbs, and a child with a lantern.
// The house itself stands still, and so does its gate, the gap between two posts at +z. What turns is the floor, with the poles and the animals on it.
// All is measured in carousel metres; BIG of ours are one of them, and a shader says so where it goes over into the picture.
import {HER} from "./night-her.js"
export const BIG = 1.6, SEEN = p => `(viewMatrix*vec4((${p})*${BIG.toFixed(2)},1.))`, PLACES = 8, SMALL = 6
const TAU = Math.PI * 2, PETALS = 12, HUNG = 6.25, EAVE = 7.5, RIM = 6.1
// Where a point of the roof stands: a = place round the axis in petals, k = 0 at the edge .. 1 at the top, u = -1..1 across.
export const ROOF = `
uniform float uUnfold,uT;
float unfold(float petal){ float x=clamp(uUnfold*1.85-.85*fract(petal/${PETALS}.+.27),0.,1.); return x*x*(3.-2.*x); }
vec3 roof(float petal,float k,float u){
  float o=unfold(petal),q=1.-o,w=.26179939; float sway=.16*sin(uT*.8+petal*1.9)*o*k;
  vec2 shut=vec2(mix(${EAVE},.12,k),${RIM}+4.3*(.34*k+.66*k*k)),half_=vec2(${EAVE}+.3-2.2*k,${RIM}+9.0*k),wide=vec2(${EAVE}+4.6*pow(max(k,0.),1.15),${RIM}+3.3*sin(k*2.35));
  vec2 p=q*q*shut+2.*q*o*half_+o*o*wide; p+=vec2(.5,1.)*sway; float flat_=shut.x*tan(w);
  float leaf=${EAVE}*tan(w)*(1.+.22*sin(3.14159*k))*pow(max(0.,1.-pow(max(k,0.),2.1)),.85); float half2=mix(flat_,leaf,o);
  p.x-=(.55*u*u*o*sin(3.14159*min(1.,k*.9)))+(1.-cos(u*w))*shut.x*q; p.y-=.35*u*u*o*k*k;
  float a=petal*.52359878; vec2 out_=vec2(cos(a),sin(a)); return vec3(out_.x*p.x-out_.y*u*half2,p.y,out_.y*p.x+out_.x*u*half2);
}`
export function* buildCarousel(THREE, {material, scene, AIR}) {
  const own = [], group = new THREE.Group(), poles = []; scene.add(group)
  const geo = (attributes, index) => { const g = new THREE.BufferGeometry(); for (const [n, a, k] of attributes) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); if (index) g.setIndex(index); own.push(g); return g }
  const mesh = (g, m, parent = group) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; parent.add(x); return x }
  // ---- fixed parts in one draw: aC = colour and shine (shine 2 = mirror)
  const pos = [], nor = [], col = []
  const add = (g, c, place) => { const f = g.toNonIndexed(), p = f.attributes.position, n = f.attributes.normal; if (place) f.applyMatrix4(place); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); const q = typeof c === "function" ? c(p.getX(i), p.getY(i), p.getZ(i)) : c; col.push(...q) } g.dispose(); f.dispose() }
  const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)
  const wood = [.10, .045, .030, .2], gold = [.42, .24, .085, 1], red = [.20, .035, .030, .25]
  const lathe = (pts, c, n = 72) => add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), c)
  const paint = (x, y) => y > .60 ? [.064, .038, .036, .6] : y > .44 ? gold : y > .15 ? red : y > -.1 ? gold : y > -5 ? [.13, .026, .030, .35] : gold
  lathe([[0, -5.6], [.30, -5.5], [.42, -5.1], [.9, -4.5], [2.1, -3.6], [3.9, -2.6], [5.7, -1.7], [7.1, -.95], [7.9, -.35]], paint)
  yield "hull"; lathe([[7.9, -.35], [8.05, 0], [8.0, .10], [7.86, .16], [7.86, .40], [7.96, .46], [7.96, .56], [7.72, .62], [0, .62]], paint)
  yield "platform"; lathe([[0, 5.35], [.16, 5.42], [.22, 5.6], [.9, 5.78], [1.9, 5.95], [2.58, 6.25], [2.0, 6.35], [.12, 6.45], [.08, 10.2]], gold, 32) // a crown of lamps that hangs from the top
  // the frame under the roof, which carries the poles also when the roof stands open: a ring over the large animals, and twelve arms from the crown to the edge
  yield "crown"; add(new THREE.TorusGeometry(5.1, .06, 6, 64), gold, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 6.1, 0))
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU; add(new THREE.CylinderGeometry(.035, .045, 5.1, 6), gold, new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2 - .025)).setPosition(Math.cos(a) * 4.95, 6.17, Math.sin(a) * 4.95)) }
  for (let i = 0; i < 12; i++) { if (i % 3 === 0) yield "posts"; const a = i / 12 * TAU, b = a + TAU / 24; add(new THREE.CylinderGeometry(.065, .075, 5.5, 8), gold, at(Math.cos(b) * 7.3, 3.35, Math.sin(b) * 7.3)); add(new THREE.SphereGeometry(.15, 10, 8), gold, at(Math.cos(b) * 7.3, 5.2, Math.sin(b) * 7.3)) }
  yield "posts"; { // the edge: a band with two scallops to each petal
    const n = 288, g = new THREE.BufferGeometry(), p = [], id = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, sc = Math.abs(Math.sin(a * 12)), r = EAVE + .04; for (const y of [RIM + .14, RIM - .22, RIM - .38 - .46 * Math.sqrt(sc)]) p.push(Math.cos(a) * r, y, Math.sin(a) * r) }
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; id.push(a, a + 3, a + 1, a + 1, a + 3, a + 4) } g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals()
    add(g, (x, y, z) => y > RIM - .2 ? gold : Math.floor(Math.atan2(z, x) / TAU * 24 + 48) % 2 ? [.24, .165, .105, .1] : [.15, .024, .022, .1]) }
  const solid = material(`attribute vec3 normal2; attribute vec4 aC; varying vec3 vN,vW,vL; varying vec4 vC; void main(){ vL=position; vC=aC; vW=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal2); gl_Position=projectionMatrix*${SEEN("vW")}; }`, `${AIR}${HER}
    varying vec3 vN,vW,vL; varying vec4 vC; uniform vec3 uHand;
    void main(){ vec3 away=vW-uEye; float far=length(away); vec3 V=-away/far,N=normalize(vN); if(dot(N,V)<0.) N=-N;
      vec3 L=vec3(0.,4.6,0.)-vW; float d=length(L); L/=d; float in_=max(0.,dot(N,L)*.6+.4)*9./(d*d+9.); // the bulbs stand all round: soft light from within
      vec2 rim=normalize(vW.xz+1e-4); vec3 B=vec3(rim.x*7.5,5.6,rim.y*7.5)-vW; float e=dot(B,B); in_+=.55/(1.+e*1.4);
      vec3 warm=vec3(1.9,.92,.34)*uBulb,paint=vC.rgb; float under=step(vW.y,-.05);
      vec3 R=reflect(-V,N); float az=atan(R.z,R.x),shine=vC.a*.34*pow(max(.5+.5*cos(az*12.),0.),6.);
      if(vC.a>.55&&vC.a<.65&&N.y>.9){ // the floor: boards that turn, polished, with the lamps of the edge in them
        float r=length(vW.xz),a=atan(vW.z,vW.x)-uSpin*step(r,6.5),n=r<3.2?24.:48.,g=abs(fract(a/6.2832*n)-.5)*r/n*6.2832,cut=min(g,abs(r-3.2)); cut=min(cut,abs(r-6.5)); float id=floor(a/6.2832*n); float w=fwidth(r)+.012;
        paint*=(.72+.5*fract(sin(id*12.99)*437.5))*mix(.25,1.,smoothstep(0.,w*1.5,cut)); float t=(5.9-vW.y)/max(R.y,.05); vec2 H=vW.xz+R.xz*t; float ring=length(H)-7.5; shine=.14*exp(-ring*ring*1.6)*(.5+.5*cos(atan(H.y,H.x)*72.))+.13*exp(-dot(H,H)*.20); shine*=.35+.65*smoothstep(1.,7.,far); }
      vec3 c=paint*(vec3(.10,.17,.34)*(.5+.5*N.y)+warm*in_*(vC.a>.55&&vC.a<.65?.80:1.35)*(1.-.8*under))+warm*shine*vec3(1.,.8,.55)*mix(in_,.35,step(.55,vC.a)*step(vC.a,.65));
      if(under>.5) c+=paint*warm*.10*(.5+.5*N.y+.9*exp(vW.y*1.1))+warm*.05*pow(max(.5+.5*cos(atan(vW.z,vW.x)*12.),0.),24.)*exp(vW.y*.5);
      { vec3 K=uHand-vW; float q=dot(K,K); c+=(paint+.01)*vec3(2.1,1.05,.40)*(.55+.45*dot(N,K/sqrt(q+1e-4)))*.62/(.16+q*1.5); } // the lantern of the child
      c+=(paint*1.3+.012)*her(vW*${BIG.toFixed(2)},N);
      if(vC.a>.55&&vC.a<.65&&N.y>.9){ vec3 h=uHerAt.xyz*0.625; vec2 m=vW.xz+R.xz*max(h.y-vW.y,0.)/max(R.y,.06)-h.xz; c+=.030*her(vW*${BIG.toFixed(2)},N)+uHerLight.rgb*.10*exp(-dot(m,m)*.9); } // the boards are polished: her light runs over them, and she stands in them
      if(vC.a>2.5) c=vec3(4.2,2.2,.8);
      gl_FragColor=vec4(mist(c,far,away/far),1.); }`, {side: THREE.DoubleSide})
  yield "platform"; mesh(geo([["position", pos, 3], ["normal2", nor, 3], ["aC", col, 4]]), solid)
  { const g = new THREE.CylinderGeometry(.045, .045, 5.5, 7).toNonIndexed(), n = g.attributes.position.count, c = []; for (let i = 0; i < n; i++) c.push(...gold); const q = geo([["position", Array.from(g.attributes.position.array), 3], ["normal2", Array.from(g.attributes.normal.array), 3], ["aC", c, 4]]); g.dispose(); for (let i = 0; i < PLACES; i++) { const m = mesh(q, solid); m.position.y = 3.35; poles.push(m) }
    for (let i = 0; i < SMALL; i++) { const m = mesh(q, solid); m.scale.set(.7, .405, .7); m.position.y = HUNG - 2.75 * .405; poles.push(m) } } // the small ones hang from the crown and end in the bodies of their animals
  // ---- the roof
  yield "platform"; { const p = [], id = [], rows = 18, cols = 8; for (let i = 0; i < PETALS; i++) { const first = p.length / 3; for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) p.push(i, r / rows, c / cols * 2 - 1); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = first + r * (cols + 1) + c, b = a + cols + 1; id.push(a, b, a + 1, b, b + 1, a + 1) } }
    mesh(geo([["position", p, 3]], id), material(`${ROOF} varying vec3 vW,vP,vI; varying float vO; void main(){ vP=position; vO=unfold(position.x); vec3 q=roof(position.x,position.y,position.z); float a=position.x*.52359878; vI=vec3(-cos(a),0.,-sin(a)); vW=q; gl_Position=projectionMatrix*${SEEN("vW")}; }`, `${AIR}
      varying vec3 vW,vP,vI; varying float vO; uniform float uShaft;
      void main(){ vec3 away=vW-uEye; float far=length(away); vec3 V=-away/far,N=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(N,V)<0.) N=-N;
        float k=vP.y,x=abs(vP.z),aa=fwidth(vP.z)+.02,light=1.-smoothstep(.5-aa,.5+aa,x); vec3 cloth=mix(vec3(.24,.028,.026),vec3(.42,.255,.15),light);
        vec3 L=normalize(vec3(0.,7.,0.)-vW); float inside=smoothstep(-.25,.35,dot(N,L)); // the side that looks at the light
        float fall=mix(.07+.35*exp(-k*7.),(1.15*exp(-k*2.0)+.16)*mix(.48,1.,inside),vO), fold=.82+.18*cos(vP.z*9.4)*vO;
        vec3 c=cloth*(vec3(.10,.17,.34)*(.45+.55*max(N.y,0.))+vec3(2.0,.95,.34)*uBulb*fall*fold);
        float hem=smoothstep(.90,1.,x)*(.4+.6*vO); c=mix(c,vec3(.9,.46,.15)*uBulb*fall*1.4,hem*.6);
        gl_FragColor=vec4(mist(c,far,away/far),1.); }`, {side: THREE.DoubleSide})) }
  // ---- bulbs: small discs that look at us, never smaller than a dot of light. aB = place, or (petal, k, edge) on the cloth
  yield "roof"; { const p = [], q = [], id = [], bulb = (x, y, z, kind, size, phase) => { const f = p.length / 3; for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); q.push(c[0], c[1], kind, size + phase * 10) } id.push(f, f + 1, f + 2, f, f + 2, f + 3) }
    const ring = (n, r, y, size) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; bulb(Math.cos(a) * r, y, Math.sin(a) * r, 0, size, i % 8) } }
    ring(72, EAVE + .1, RIM + .02, 1); ring(48, 7.98, .5, .7); ring(20, 2.36, 6.08, .8); ring(24, EAVE + .07, RIM - .78, .7); 
    for (let i = 0; i < 12; i++) for (let j = 1; j < 11; j++) bulb(i, j / 11.4, -1, 1, .62, j % 8); bulb(0, 10.75, 0, 2, 3.2, 0); bulb(0, 0, 0, 3, .8, 2)
    const m = mesh(geo([["position", p, 3], ["aB", q, 4]], id), material(`${ROOF} attribute vec4 aB; uniform float uBulb,uRest,uShaft; uniform vec3 uHand; varying vec2 vC; varying float vI;
      void main(){ vC=aB.xy; float phase=floor(aB.w/10.),size=aB.w-phase*10.; vec3 p=position; if(aB.z>.5&&aB.z<1.5) p=roof(position.x,position.y,position.z); if(aB.z>1.5&&aB.z<2.5) p.y+=uUnfold*uUnfold*2.; if(aB.z>2.5) p=uHand;
        vI=(.72+.28*sin(phase*.785-uT*1.3))*mix(1.,.30+.5*step(5.5,phase),uRest)*(aB.z>2.5?1.2:aB.z>1.5?1.5*(1.-uUnfold):1.); vec4 v=${SEEN("p")}; float s=max(.44*size,-v.z*.0046*sqrt(size)); v.xyz+=normalize(-v.xyz)*.5; v.xy+=aB.xy*s; gl_Position=projectionMatrix*v; }`,
      `varying vec2 vC; varying float vI; uniform float uBulb; void main(){ float r=dot(vC,vC); if(r>1.) discard; float core=(1.-smoothstep(.03,.16,r)),glow=pow(max(1.-r,0.),3.)*.20; vec3 c=mix(vec3(1.2,.34,.07),vec3(4.4,2.5,1.05),min(1.,uBulb))*core+vec3(1.5,.62,.18)*glow; gl_FragColor=vec4(c*vI*(.10+uBulb*.9),1.); }`, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); m.renderOrder = 4 }
  // ---- the child: a dark coat, a red hood, a lantern in its hand
  yield "bulbs"; let child; { const p = [], n = [], k = [], put = (g, c, m) => { const f = g.toNonIndexed(); if (m) f.applyMatrix4(m); const a = f.attributes; for (let i = 0; i < a.position.count; i++) { p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); k.push(...c) } g.dispose(); f.dispose() }, v = (x, y) => new THREE.Vector2(x, y), coat = [.050, .058, .125, .1], hood = [.30, .070, .050, .1]
    put(new THREE.LatheGeometry([v(.225, .30), v(.20, .45), v(.15, .68), v(.125, .84), v(.06, .92), v(0, .93)], 14), coat); for (const x of [-.07, .07]) put(new THREE.CylinderGeometry(.042, .045, .34, 7), coat, at(x, .16, 0)); put(new THREE.SphereGeometry(.118, 14, 11), hood, at(0, 1.03, 0)); put(new THREE.ConeGeometry(.13, .22, 12), hood, at(0, 1.16, .02))
    put(new THREE.CylinderGeometry(.032, .036, .36, 7), coat, new THREE.Matrix4().makeRotationZ(-1.15).setPosition(.24, .70, 0)); put(new THREE.SphereGeometry(.065, 10, 8), [1, .6, .2, 3], at(.42, .50, 0))
    child = mesh(geo([["position", p, 3], ["normal2", n, 3], ["aC", k, 4]]), solid, scene) }
  return {group, child, poles,
    /** k 1: the small poles hang down through their animals, 0: they are drawn up into the crown. */
    hang(k) { for (let i = PLACES; i < poles.length; i++) { const m = poles[i]; m.visible = k > .01; m.scale.y = .405 * Math.max(.01, k); m.position.y = HUNG - 2.75 * m.scale.y } },
    dispose() { for (const g of own) g.dispose() }}
}
