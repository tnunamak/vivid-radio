// The colossal being: a thin land wrapped round a night. It lies back asleep, and it is never seen whole:
// a brow that goes up into cloud, a hand like a coast, and slopes of folded ground with a night and one small world inside.
import {carving, FINGERS} from "./figure-form.js"
import {skinVisibility} from "./figure-parts.js"
import {cellTable, clothCorners, clothVisibility, CLOTH, CLOTH_CORNERS, LOOK} from "./figure-cloth.js"
import {body, dwell, sleep, swell} from "./figure-place.js"
import {geometryUpload} from "./gpu-upload.js"
import {createCarving} from "./helper.js"

export const SIZE = 14 // metres in one unit: the face is 28 m from chin to crown, and all of it would be near 200 m

export function create(ctx) {
  const {THREE, water, quality, camera} = ctx
  const strong = quality.name !== "phone", k = strong ? 1 : 1.5, root = new THREE.Group(); root.userData.figure = true; root.scale.setScalar(SIZE)
  const own = {uSize: {value: SIZE}, uBreath: {value: 0}, uHeart1: {value: .5}, uOpen1: {value: 0}, uGift: {value: new THREE.Vector3()}, uGiftGlow: {value: .6}, uTo: {value: new THREE.Matrix3()}, uLift: {value: 0}, uFade: {value: 1}, uAside: {value: 0}, uRootI: {value: new THREE.Matrix4()}, uGrey: {value: 0}, uRun: {value: 0}, uBloom: {value: new THREE.Vector2()}, uCells3: {value: cellTable(THREE)}}
  const material = (vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({uniforms: {...water.uniforms, ...own, uOwn: {value: null}, uRotOwn: {value: null}, uCut: {value: 0}}, vertexShader: water.glsl + CLOTH + vertexShader, fragmentShader: (strong ? "" : "#define PHONE\n") + water.glsl + LOOK + fragmentShader, ...more})
  const add = (g, m, parent = root) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; parent.add(o); return o }

  // ---- the head
  const FLESH_VERT = /* glsl */`
attribute vec4 info; varying vec3 vP,vN,vL,vH; varying vec4 vI;
#ifdef HAND
uniform vec4 uRootF[5],uDirF[5]; uniform float uCurl[5];
void turn(inout vec3 p,inout vec3 n,vec3 o,vec3 ax,float a){float c=cos(a),s=sin(a); p-=o; p=p*c+cross(ax,p)*s+ax*dot(ax,p)*(1.-c)+o; n=n*c+cross(ax,n)*s+ax*dot(ax,n)*(1.-c);}
#endif
void main(){
  vec3 p=position,n=normal; vI=info; vL=p;
#ifdef HAND
  int f=int(info.z+.5); vec3 o=uRootF[f].xyz,d=uDirF[f].xyz; float l=uRootF[f].w,a=uCurl[f]; vec3 ax=f==4?normalize(vec3(.35,.45,-1.)):vec3(1.,0.,0.); ax=normalize(ax-d*dot(ax,d));
  for(int j=2;j>=0;j--){float at=j==0?0.:j==1?.46:.77; turn(p,n,o+d*l*at,ax,a*(j==0?.8:1.)*smoothstep(at-.10,at+.10,info.w));}
#endif
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*n); vH=(uRootI*w).xyz; gl_Position=projectionMatrix*viewMatrix*w;
}`
  // uCut: 0 all of it, 1 only where it is whole, 2 only its soft edges
  const CUT = "uniform float uCut; void cut(float a){ if(uCut>1.5?a>=.999:uCut>.5&&a<.999)discard; }\n"
  const FLESH_FRAG = CUT + /* glsl */`
varying vec3 vP,vN,vL,vH; varying vec4 vI;
void main(){
  if(uCut>.5)cut(smoothstep(0.,.75,there(vL,vH,distance(vP,cameraPosition))));
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN); float L=distance(vP,cameraPosition),ao=clamp(vI.x,0.,1.),thin=clamp(vI.y,0.,1.);
  gl_FragColor=land(vP,vL,vH,N,V,L,ao,thin);
}`
  const headGroup = new THREE.Group(), handGroup = new THREE.Group(); root.add(headGroup, handGroup)
  const shape = a => { const g = new THREE.BufferGeometry(); for (const [name, size] of [["position", 3], ["normal", 3], ["info", 4]]) g.setAttribute(name, new THREE.BufferAttribute(a[name], size)); if (a.parts) g.userData.parts = a.parts; return g.setIndex(new THREE.BufferAttribute(a.index, 1)) }
  function* carve(name) { let g; const arrays = yield* carving(name, k, a => { g = shape(a); if (uploads && pictures) stage(g, false, false) }); if (g) g.userData.parts = arrays.parts; return g ?? shape(arrays) }
  const headWork = carve("headWork"), handWork = carve("handWork"), headRough = carve("headRough"), handRough = carve("handRough")
  const turned = () => ({uOwn: {value: new THREE.Matrix3()}, uRotOwn: {value: new THREE.Matrix3()}})
  const headMat = material(FLESH_VERT, FLESH_FRAG, {transparent: true, defines: {FACE: 1, PART: 8, FACING: "true"}})
  const handMat = material(FLESH_VERT, FLESH_FRAG, {transparent: true, defines: {HAND: 1, PART: 9, FACING: "true"}})
  Object.assign(headMat.uniforms, turned()); Object.assign(handMat.uniforms, turned())
  handMat.uniforms.uRootF = {value: FINGERS.map(f => new THREE.Vector4(...f.p, f.l))}; handMat.uniforms.uDirF = {value: FINGERS.map(f => new THREE.Vector4(...f.d, 0))}; handMat.uniforms.uCurl = {value: [0, 0, 0, 0, 0]}
  const empty = new THREE.BufferGeometry(), head = add(empty, headMat, headGroup), palm = add(empty, handMat, handGroup)
  const form = {head: [empty, empty], palm: [empty, empty]} // near, far
  const uploads = ctx.patient && ctx.pace ? new WeakMap() : null, preparing = []
  let pictures = 0
  const stage = (geometry, done, indices = true) => {
    const work = {geometry, upload: geometryUpload(ctx, geometry, indices), done}
    uploads.set(geometry, work); preparing.push(work)
  }
  const stands = geometry => !uploads?.has(geometry) || uploads.get(geometry).upload.ready
  let ready = false, shown = 0; const coarse = () => form.head[1] !== empty && form.palm[1] !== empty
  const sent = o => { if (!uploads || !pictures) return; const work = uploads.get(o); if (work) work.done = true; else stage(o, true, false) } // whole: it goes to the card a strip at a time
  // Carved beside the page where there is a worker: it is some 700 pieces, each a few thousandths of a second of a phone's
  // page. A song that opens on the giant has what is still missing carved here, for it is wanted in the first picture.
  let beside = null, asked = false, clock = 0
  const ask = atOnce => {
    if (atOnce) { asked = true; beside?.stop(); return }
    if (asked) return
    asked = true
    const jobs = [[form.head, 1, "headRough"], [form.palm, 1, "handRough"], [form.head, 0, "headWork"], [form.palm, 0, "handWork"]]
    beside = createCarving(ctx.patient, jobs.map(([, , name]) => ["figure", [name, k]]), (which, arrays) => {
      const [o, i] = jobs[which]; o[i] = shape(arrays)
      if (uploads) { stage(o[i], true, false); if (i) preparing.unshift(preparing.pop()) } // by strips, and the coarse shapes go first
      ready = form.head[0] !== empty && form.palm[0] !== empty
    })
  }
  const drawable = () => ready && [...form.head, ...form.palm].every(stands) // it comes into view only when all of it is there
  const sculptSome = () => { // a few thousandths of a second of carving in each step, until there is a face and a hand
    for (let i = 0; !beside?.working && i < (strong ? 4 : 2); i++) for (const [o, i, w] of [[form.head, 1, headRough], [form.palm, 1, handRough], [form.head, 0, headWork], [form.palm, 0, handWork]]) {
      if (o[i] !== empty) continue
      const r = w.next()
      if (r.done) {
        o[i] = r.value; sent(r.value)
      }
      break
    }
    ready = form.head[0] !== empty && form.palm[0] !== empty }
  // the left hand lies open beside it, palm to the light, and its fingers are the first coast one comes to
  const y = new THREE.Vector3(.80, -.52, .10).normalize(), z = new THREE.Vector3(.04, .10, 1); z.addScaledVector(y, -z.dot(y)).normalize()
  handGroup.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)); handGroup.position.set(1.02, -1.42, .36); handGroup.scale.setScalar(.92)

  // ---- the folds
  const corners = clothCorners(ctx), patches = strong ? null : clothVisibility(THREE), skin = skinVisibility(THREE)
  const sheet = (a, b) => {
    const g = new THREE.PlaneGeometry(1, 1, a, b); g.translate(.5, .5, 0)
    // The cloth shader makes the normal and surface coordinates from its grid position.
    g.deleteAttribute("normal"); g.deleteAttribute("uv")
    if (patches) g.index.setUsage(THREE.DynamicDrawUsage)
    return g
  }
  const robeGeo = sheet(Math.round(290 / k), Math.round(290 / k)), liningGeo = sheet(Math.round(190 / k), Math.round(190 / k)), robeFar = sheet(Math.round(230 / k), Math.round(230 / k)), robeLast = sheet(Math.round(130 / k), Math.round(130 / k)), bowlGeo = sheet(Math.round(90 / k), Math.round(90 / k))
  let robeResident = false
  const clothMat = (part, side, lined) => material(CLOTH_CORNERS + /* glsl */`
varying vec3 vP,vN,vH; varying vec4 vC; varying vec2 vU;
void main(){
  float u=position.x,v=position.y; vec4 c; vec3 p=drawSheet(u,v,PART,c); vU=where; vec3 n=drawSheetNormal(u,v,PART);
  vC=c; vec4 w=modelMatrix*vec4(p,1.); vH=(uRootI*w).xyz; vP=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w;
}`, CUT + /* glsl */`
varying vec3 vP,vN,vH; varying vec4 vC; varying vec2 vU;
void main(){
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN); float L=distance(vP,cameraPosition);
  
  along=vC.y; float torn=PART==1?1.:smoothstep(.0,.05,vC.x-.16*noise3(vH*3.1)-.07*noise3(vH*9.)); if(torn<.02)discard;
#ifndef LINING
  if(uCut>.5)cut(torn*smoothstep(0.,.75,there(vH,vH,L)));
#endif
#ifdef LINING
  gl_FragColor=silk(vP,vH,N,V,L,vC,vU)*vec4(1.,1.,1.,uFade*torn);
#else
  float f=clamp(vC.z,0.,1.2); if(dot(N,V)<0.)N=-N;
  gl_FragColor=land(vP,vH,vH,N,V,L,mix(.08,1.,smoothstep(.25,.95,f)),.35)*vec4(1.,1.,1.,torn);
#endif
  if(gl_FragColor.a<.012)discard;
}`, {side, transparent: true, defines: {PART: part, ...(corners && {CLOTH_CACHED: 1}), ...(lined && {LINING: 1}), FACING: side === THREE.DoubleSide ? "gl_FrontFacing" : side === THREE.FrontSide ? "true" : "false"}})
  const robeMat = clothMat(0, THREE.FrontSide, false), liningMat = clothMat(0, THREE.BackSide, true), bowlMat = clothMat(1, THREE.FrontSide, true), hullMat = clothMat(1, THREE.BackSide, false)
  for (const m of [robeMat, liningMat, bowlMat, hullMat]) Object.assign(m.uniforms, {uClothShape: {value: null}, uClothNormal: {value: null}, uClothShapeNext: {value: null}, uClothNormalNext: {value: null}, uClothMix: {value: 0}})
  const robe = add(robeGeo, robeMat), lining = add(liningGeo, liningMat), bowl = add(bowlGeo, bowlMat), hull = add(bowlGeo, hullMat); bowl.userData.form = hull.userData.form = bowlGeo; robe.userData.form = robeGeo; lining.userData.form = liningGeo; lining.userData.shadow = bowl.userData.shadow = false
  const skins = [headMat, handMat, robeMat, liningMat, bowlMat, hullMat]

  // Its skin and robe fill the picture, with fold behind fold, and each point of them is dear. So their nearest surface is laid
  // down first, as depth alone: what lies behind it, and the distance too, is then never worked out. Only where they are whole: their
  // soft edges come last, over all that is whole, so that the fold behind shows through them and not the far distance.
  const nearest = (mesh, vertexShader, whole) => {
    const mat = material(vertexShader, whole, {side: mesh.material.side, defines: mesh.material.defines, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1}); mat.uniforms = mesh.material.uniforms
    const o = add(mesh.geometry, mat, mesh.parent); o.renderOrder = -101; o.userData.shadow = false; o.visible = false
    const its = mesh.material.uniforms; mesh.material.uniforms = {}; const soft = mesh.material.clone(); mesh.material.uniforms = its; soft.uniforms = {...its, uCut: {value: 2}}
    const edge = add(mesh.geometry, soft, mesh.parent); edge.renderOrder = -49; edge.userData.shadow = false; edge.visible = false; return [o, mesh, edge]
  }
  const CLOTH_NEAREST = [CLOTH_CORNERS + "varying vec3 vP,vH; varying vec2 vTorn; void main(){ vec4 c; vec3 p=drawSheet(position.x,position.y,PART,c); vTorn=c.xy; vec4 w=modelMatrix*vec4(p,1.); vH=(uRootI*w).xyz; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",
    "varying vec3 vP,vH; varying vec2 vTorn; void main(){ along=vTorn.y; if(PART!=1&&vTorn.x-.16*noise3(vH*3.1)-.07*noise3(vH*9.)<.051)discard; if(there(vH,vH,distance(vP,cameraPosition))<.75)discard; gl_FragColor=vec4(0.); }"]
  const FLESH_NEAREST = "varying vec3 vP,vN,vL,vH; varying vec4 vI; void main(){ if(there(vL,vH,distance(vP,cameraPosition))<.75)discard; gl_FragColor=vec4(0.); }"
  const fronts = [nearest(robe, ...CLOTH_NEAREST), nearest(hull, ...CLOTH_NEAREST), nearest(head, FLESH_VERT, FLESH_NEAREST), nearest(palm, FLESH_VERT, FLESH_NEAREST)]
  const cloth = [[robe, 0, fronts[0]], [lining, 0, [lining]], [bowl, 1, [bowl]], [hull, 1, fronts[1]]]
  const cloths = new Map(cloth.map(([mesh, part]) => [mesh, part]))
  const inPicture = mesh => mesh.visible && mesh.layers.test(camera.layers)

  // ---- the small world where a heart would be
  const ballGeo = new THREE.SphereGeometry(1, 48, 28)
  const ballMat = material(/* glsl */`
varying vec3 vP,vO,vR,vS;
void main(){ vec3 p=position*1.19; vec4 w=modelMatrix*vec4(p,1.); mat4 back=inverse(modelMatrix); vP=w.xyz; vO=(back*vec4(cameraPosition,1.)).xyz; vR=p-vO; vS=normalize((back*vec4(uSun,0.)).xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
  /* glsl */`
varying vec3 vP,vO,vR,vS;
void main(){ gl_FragColor=smallWorld(vP,vO,normalize(vR),normalize(vS),distance(vP,cameraPosition)); }`, {defines: {PART: 9, FACING: "true"}, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})
  const heart = add(ballGeo, ballMat); heart.position.set(-1.55, -1.95, -1.05)
  const above = [palm, head, robe, lining, bowl, heart, hull], under = [lining, bowl, heart, robe, head, palm, hull] // what lies behind is laid down first

  // ---- where it dwells, and what it does
  const inside = body(THREE, {handGroup, root, SIZE})
  // The director does not hear of it until all of it can be drawn: nobody flies to a giant that is not in sight. In the first moment it may: choosing it then makes it at once.
  const home = dwell(THREE, water, {inside, root, SIZE, offered: () => clock < .4 || drawable()})
  // Three ways to come upon it, for whoever holds the lens. Each is a curve in its own space: eye(k, out) and look(k, out) in metres of the world, k from 0 to 1.
  const way = (id, seconds, eye, look) => { const at = ([a, b, c]) => (k, out) => { const j = 1 - k; return out.set(...a.map((q, i) => j * j * q + 2 * j * k * b[i] + k * k * c[i])).applyMatrix4(root.matrixWorld) }; return {id, seconds, eye: at(eye), look: at(look)} }
  // What tells anybody that this is somebody: the face and the open hand. at = where, to = the way it faces, in the world.
  const marks = () => { root.updateMatrixWorld(true); return [[headGroup, 0, -.35, .62], [handGroup, -.05, .3, .1]].map(([g, x, y, z]) => ({at: g.localToWorld(new THREE.Vector3(x, y, z)), to: new THREE.Vector3(0, 0, 1).transformDirection(g.matrixWorld)})) }
  water.figure = {middle: home.middle, marks, settle(at) { pose(0); home.settle(at, 0); pose(0) }, radius: 3.45 * SIZE, get ready() { return own.uFade.value > .9 }, get shapes() { return [...form.head, ...form.palm].filter(g => g !== empty).length }, ways: [
    way("coast", 24, [[4.1, -3.7, 1.35], [3.0, -2.9, 1.0], [1.75, -2.35, 1.15]], [[1.5, -1.7, .4], [1.0, -1.3, .45], [.1, -.35, .5]]), // low along the open hand, until what lies behind it is a cheek
    way("cliff", 22, [[1.05, -2.35, .85], [.85, -1.5, 1.05], [.75, -.35, 1.45]], [[.05, -.7, .45], [.08, -.3, .6], [.12, .15, .5]]), // from under the chin, up over the mouth, to the closed eyes
    way("out", 20, [[-.75, -2.7, -1.0], [-1.45, -2.4, -.45], [-1.0, -2.8, 1.35]], [[-1.55, -1.95, -.95], [-.8, -1.2, .4], [.1, -.4, .5]])]} // from the night inside, past the small world, up through the rent, to the face
  const sleeper = sleep({reduced: ctx.reduced}), state = {yaw: 0, nod: 0, glow: .4, aside: 0, asidePace: 0}, v = new THREE.Vector3(), m4 = new THREE.Matrix4(), to = new THREE.Vector3(), lens = new THREE.Frustum(), ball = new THREE.Sphere(), rest = handGroup.position.clone(), curls = handMat.uniforms.uCurl.value
  const pose = t => {
    const turn = state.yaw + sleeper.yaw; headGroup.rotation.set(Math.min(.12, Math.max(-.27, -.05 + sleeper.nod + state.nod)), .26 + turn, -.12 + turn * .15, "YXZ"); headGroup.position.set(0, -1.35, -.16 + .12 * sleeper.lift).add(v.set(0, 1.35, .2).applyEuler(headGroup.rotation))
    sleeper.curls.forEach((c, i) => { curls[i] = c })
    own.uLift.value = sleeper.hand; handGroup.position.copy(rest); handGroup.position.z += sleeper.hand + sleeper.lift * swell(rest.x, rest.y) // it lies on the ground and goes up and down with it
    heart.rotation.set(-.2, -t * .04, .1); heart.scale.setScalar(.40 + .015 * own.uHeart1.value)
    root.updateMatrixWorld(true); for (const [g, m] of [[headGroup, headMat], [handGroup, handMat]]) { const u = m.uniforms; u.uRotOwn.value.setFromMatrix4(m4.extractRotation(g.matrixWorld)); u.uOwn.value.copy(u.uRotOwn.value) }
    own.uRootI.value.copy(root.matrixWorld).invert(); own.uTo.value.setFromMatrix4(m4.extractRotation(root.matrixWorld))
    own.uOpen1.value = sleeper.open; own.uBreath.value = sleeper.lift; own.uRun.value = sleeper.run; own.uBloom.value.set(sleeper.wave, sleeper.glow)
  }
  const opensHere = t => t < .4 && (water.stage?.id === home.id || water.opens === home.id) // also where the song turns to it only after some seconds: it is there from the first, behind us
  let primed = false
  ctx.expect?.(root, () => ctx.arrival(home.middle, 143))
  for (const o of [bowl, heart]) ctx.expect?.(o, () => ctx.arrival(home.middle, 40)) // what it holds shows only close by
  // How far a place, in its own units, is above the sheet, outside the rent and above the bowl's foot. Below 0 it is under, in and below: what is drawn, and what is asked for, both go by this.
  const ground = (x, y) => inside.height(x, y) + sleeper.lift * swell(x, y), sides = p => { const near = Math.hypot(p.x + 1.55, p.y + 2, p.z) - 1.9; return {
    sheet: Math.min(p.z - ground(p.x, p.y), near), foot: p.z + 1.6 - 1.3 * Math.min(1.2, Math.hypot(p.x, p.y + 1.2) / 3.45) ** 3, near } }
  // Its other side is asked for by the lens, for only the lens sees it, and wherever it looks, for it can turn round at once: when it is some four
  // seconds from where that side shows, and no farther off than the figure can be seen. Most rides stay above.
  const eye = new THREE.Vector3(), shows = gap => {
    const far = (camera.position.distanceTo(home.middle) - 143) / 5; if (!home.settled || far > 12) return Infinity
    const s = gap(sides(root.worldToLocal(eye.copy(camera.position)))) * SIZE / 5; return s < 4 ? Math.max(1, far, s) : Infinity }
  ctx.expect?.(lining, () => shows(s => s.sheet))
  for (const o of [hull, fronts[1][0], fronts[1][2]]) ctx.expect?.(o, () => shows(s => Math.min(s.sheet, s.foot)))
  return {
    object: root,
    *prepare({t}) { if (opensHere(t)) { ask(true); while (!coarse()) { primed = true; sculptSome(); yield true } } },
    step({t, life, music: m, dt, lead}) {
      const opens = opensHere(t); clock = t; ask(opens)
      beside?.wait(!coarse() && (water.stage?.id === home.id || water.opens === home.id || camera.position.distanceTo(home.middle) < 143) ? 150 : 480) // chosen or in sight with nothing to draw yet: less patience
      if (primed) primed = false; else if (!ready) do sculptSome(); while (opens && !coarse()) // a song that opens on it has it at once: the coarse carving in one go, the fine one follows
      home.step(lead.position, t)
      const away = camera.position.distanceTo(home.middle), fade = root.userData.always ? 1 : 1 - THREE.MathUtils.smoothstep(away, 122, 143); shown += (((ready || shown > .9 && coarse()) && home.settled ? 1 : 0) - shown) * dt * .6; if (opens && home.settled) shown = 1
      own.uFade.value = fade * Math.min(1, shown * 1.02); root.visible = own.uFade.value > .004; 
      sleeper.step({t, dt, life, music: m, cues: water.cues}) // the breath, the heart, the fingers and the great gesture
      state.glow += (.35 + .55 * life + .25 * m.level - state.glow) * dt
      own.uGiftGlow.value = 0; const late = water.pulse?.late ? water.pulse.late(lead.position.distanceTo(home.middle)) : 0, beat = water.pulse?.at ? water.pulse.at(late).mass : water.heart?.pulse || 0; own.uHeart1.value += (.30 + .70 * beat - own.uHeart1.value) * .25
      // one subject at a time: when another wonder is looked at it goes back into the weather, and for a smaller world half as far
      const s = water.stage, mine = s && (s.id === home.id || Math.hypot(s.x - home.middle.x, s.y - home.middle.y, s.z - home.middle.z) < 20), aside = !s || mine ? 0 : s.focus === "wonder" ? 1 : s.focus === "world" ? .45 : 0
      state.asidePace += ((aside - state.aside) * 3.2 - state.asidePace * 3.6) * dt; state.aside += state.asidePace * dt; own.uAside.value = Math.min(1, Math.max(0, state.aside))
      if (!root.visible) return
      // it senses the lead behind its closed eyes: the head comes round, far slower than anything else alive
      to.copy(lead.position).applyMatrix4(own.uRootI.value); const d = to.length(), near = 1 - THREE.MathUtils.smoothstep(d, 5, 10), front = THREE.MathUtils.smoothstep(to.z / (d + .1), -.35, .35), k = near * front * (.35 + .65 * life)
      const yaw = k * THREE.MathUtils.clamp(Math.atan2(to.x, Math.max(to.z, .5)) * .7, -.30, .30), nod = k * THREE.MathUtils.clamp(-Math.atan2(to.y, Math.hypot(to.x, to.z) + .5) * .35 - .06, -.22, .12)
      state.yaw += (yaw - state.yaw) * dt * .12; state.nod += (nod - state.nod) * dt * .12
      pose(t)
    },
    // Once the lens is where it will be: hide what is behind it, and draw what is far with fewer pieces.
    draw({n}) {
      if (uploads) {
        // The largest sheet still edits its index as the view turns. Prepare just its vertices.
        if (pictures === 1 && !robeResident) stage(robeGeo, true, false)
        pictures++
        // Send the outline while the sculptor is still shading its surfaces.
        const work = preparing[0]
        if (work) { work.upload.draw(work.done ? undefined : 1); if (work.upload.ready) preparing.shift() }
      }
      if (!root.visible) return
      camera.updateMatrixWorld(); lens.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      const off = (x, y, z, r) => { ball.center.set(x, y, z).applyMatrix4(root.matrixWorld); ball.radius = r * SIZE; return lens.intersectsSphere(ball) ? Math.max(0, camera.position.distanceTo(ball.center) - ball.radius) : -1 }
      const put = (o, d, forms, steps) => {
        o.visible = d >= 0
        if (d < 0) return
        let i = 0
        while (i < steps.length && d > steps[i]) i++
        while ((forms[i] === empty || !stands(forms[i])) && i < forms.length - 1) i++
        if (stands(forms[i])) o.userData.form = forms[i]
        else o.visible = forms.includes(o.userData.form) && stands(o.userData.form)
      }
      // the sheet has two sides, and only in the rent can one see both
      v.copy(camera.position).applyMatrix4(own.uRootI.value); const at = sides(v), over = v.z > ground(v.x, v.y), near = at.near < 0, below = at.foot < 0
      ;(over ? above : under).forEach((o, i) => { o.renderOrder = -50 + .01 * i }) // before the lead, whose glass and threads show what lies behind them
      const h = handGroup.position, wide = off(-.015, -1.263, -.579, 4.30); put(head, off(0, -.4, 0, 1.5), form.head, [28]); put(palm, off(h.x + .6, h.y - .4, h.z, 1.7), form.palm, [24])
      put(robe, over || near ? wide : -1, [robeGeo, robeFar, robeLast], [4, 45]); put(lining, !over || near ? wide : -1, [liningGeo, robeLast], [30])
      bowl.visible = wide >= 0 && !below; hull.visible = wide >= 0 && (below || !over); heart.visible = off(-1.55, -1.95, -1.05, .6) >= 0
      const solid = own.uFade.value > .998; // stepped aside it pales into the haze, but stays whole
      // What the lens can see of each form, and of that only what its drawing can show.
      patches?.begin(camera, root)
      const seen = (mesh, split) => {
        const form = mesh.userData.form ?? mesh.geometry, cloth = cloths.get(mesh)
        return cloth === undefined ? skin.use(form, mesh === head ? "head" : "hand", camera, mesh.parent, own.uRootI.value, split) : patches ? patches.use(form, cloth, split) : {whole: form, soft: form}
      }
      // The three belong together. While one still waits for its shader (layers 0), the surface draws its soft edges itself; the others only stand by, in sight, so that their turn comes soon.
      for (const [o, mesh, edge] of fronts) {
        const shown = solid && mesh.visible, all = o.layers.mask && mesh.layers.mask && edge.layers.mask
        mesh.material.uniforms.uCut.value = shown && all ? 1 : 0
        for (const x of [o, edge]) x.visible = shown && (!!all || !x.layers.mask)
        if (!mesh.visible) continue
        const {whole, soft} = seen(mesh, !!(shown && all)); o.geometry = mesh.geometry = whole; edge.geometry = soft
      }
      for (const mesh of [lining, bowl]) if (mesh.visible) mesh.geometry = seen(mesh, false).whole
      // Of some forms nothing at all is left: then there is no call either. While its shader waits it stands by.
      for (const o of [...fronts.flat(), lining, bowl]) if (o.layers.mask && !o.geometry.drawRange.count) o.visible = false
      for (const [mesh, part, passes] of cloth) if (passes.some(inPicture) && passes.some(o => o.geometry.drawRange.count)) { corners?.use(mesh, part, n); if (mesh === robe && mesh.userData.form === robeGeo) robeResident = true }
    },
    dispose() { beside?.stop(); home.dispose(); corners?.dispose(); own.uCells3.value.dispose(); delete water.figure; for (const work of preparing) if (!work.done) work.geometry.dispose(); for (const x of [empty, ...form.head, ...form.palm, robeGeo, liningGeo, robeFar, robeLast, bowlGeo, ballGeo, ballMat, ...skins, ...fronts.flatMap(([o, , edge]) => [o.material, edge.material])]) x.dispose() },
  }
}
