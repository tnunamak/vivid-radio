// A quiet garden in the mist, somebody hanging out the washing. Then the mist sinks: the garden is one of many islands on a mobile as large as a sky.
import {HOME, TREE, Kit, brink, garden, seasons, sheets, somebody} from "./night-mobile-land.js"
import {BANK_F, BANK_V, FALL_F, FALL_V, LAND_F, LAND_V, LINEN_F, LINEN_V, LINE_F, LINE_V, MOTE_F, MOTE_V, SKY_F, SKY_V} from "./night-mobile-shaders.js"
import {createHer} from "./night-her.js"

export const about = {name: "mobile", says: "a garden in the mist is one of many islands that hang in balance on one mobile"}
const approach=(a,b,s,dt)=>a+(b-a)*(1-Math.exp(-dt/s));const sat = x => x > 0 ? x < 1 ? x : 1 : 0, ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
// The stem everything hangs on, from the light down; heights are above the garden.
const WHO = [1.9, -1.2] // where the somebody stands, before the gap in the linen
const STEM={x:10,z:-9}, ROOT_Y=72, APEX=88, KNOT=17, HOME_DROP=5, LINES=90, FALLS=8, PY=-.50, RY=1.01, PA=22.8, RA=41.4, RX=STEM.x+PA*Math.cos(PY)-RA*Math.cos(RY), RZ=STEM.z+PA*Math.sin(PY)-RA*Math.sin(RY) /* every island could have one, and the garden's own comes last */

export function* create({THREE, quality, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), .5, 1200), gone = [], kept = [], keep = x => (gone.push(x), x)
  const u = {uT: {value: 0}, uEve: {value: 0}, uLevel: {value: 200}, uNear: {value: 34}, uTip: {value: 0}, uSignal:{value:0}, uAir: {value: 0}, uGleam: {value: 0}, uHalf: {value: .001}, uOpen: {value: 1}, uOut: {value: 0}, uGateK: {value: 0}, uMist: {value: 1}, uAwayA: {value: 0}, uSince: {value: 0}, uShow: {value: 0}, uThread: {value: 0}, uHome: {value: new THREE.Vector3()}, uApex: {value: new THREE.Vector3(RX,APEX,RZ)}}, by = new THREE.Vector3(), her = createHer(THREE, {by, reach: 4.5}); Object.assign(u, her.u)
  const paint = (vertexShader, fragmentShader, more = {}, own = {}) => keep(new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader, toneMapped: false, ...more}))
  const show = (g, m, parent = scene) => { const o = new THREE.Mesh(keep(g), m); o.frustumCulled = false; parent.add(o); return o }
  const light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} // bounded premultiplied lamp and petal colour
  const sky = show(new THREE.SphereGeometry(900, 24, 16), paint(SKY_V, SKY_F, {side: THREE.BackSide, depthWrite: false})); sky.renderOrder = .2 // after all that is solid, so that only what is left open is painted

  // One upside-down tree: the near pair is the left child of the middle rod; the right child
  // carries two small seasons. The root's far child balances two further pairs in haze.
  let islands=1;const perKind=[0,0,0,0,0,0,0]
  const leaf=(size,drop,kind,tier,fall=false)=>{perKind[kind]++;islands++;return {size,drop,kind,tier,turn:.13+(kind%3)*.18,fall,seed:.11+kind*.173}}
  const rod=(left,right,a,b,drop,yaw,tier)=>({left,right,a,b,drop,yaw,tier,amp:tier===1?.13:.045,homeBar:tier===1})
  const homeLeaf={home:true}, other=leaf(1.85,KNOT+HOME_DROP-6*1.85*1.1,0,1,true);other.counter=true
  const homeRod=rod(homeLeaf,other,13.5,21,13.3,.22,1)
  const midRod=rod(homeRod,rod(leaf(.86,5,4,2),leaf(.9,5,2,2),8,9,13,.00,2),PA,23,22,PY,2)
  const farRod=rod(rod(leaf(.76,5,3,3),leaf(.73,6,1,3),7.3,8.4,13,-.04,3),rod(leaf(.8,6,5,3),leaf(.70,5,6,3),8,8,12,.05,3),19,20,18,-.10,3)
  const root=rod(farRod,midRod,45,RA,0,RY,3)
  const landPaint = paint(LAND_V, LAND_F), kinds = (yield* seasons(THREE)).map((g, i) => { const m = new THREE.InstancedMesh(keep(g), landPaint, Math.max(1, perKind[i])); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aOn", new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, perKind[i])), 1).setUsage(THREE.DynamicDrawUsage)); scene.add(m); return m })
  const land = (g, parent) => { if (!g.attributes.aOn) g.setAttribute("aOn", new THREE.InstancedBufferAttribute(new Float32Array([-1]), 1)); const o = new THREE.InstancedMesh(keep(g), landPaint, 1); o.setMatrixAt(0, new THREE.Matrix4()); o.frustumCulled = false; kept.push(o); parent.add(o); return o } // one of a kind, drawn as the many are, so that one shader does for all
  const home = new THREE.Group(); scene.add(home);
  // Keep the identical triangle stream and material, but give the guest's four-dot
  // warm-up three separately uploadable pages. Each has at most 48000 * 24 bytes.
  // The complete, original sphere is used for sorting every page, so equal-depth
  // opaque triangles stay in their former order (by consecutive object ids).
  const gardenGeometry = yield* garden(THREE, random), position = gardenGeometry.attributes.position
  const bounds = new THREE.Box3(), point = new THREE.Vector3(), sphere = new THREE.Sphere()
  for (let i = 0; i < position.count; i++) {
    bounds.expandByPoint(point.fromBufferAttribute(position, i))
    if (i % 8192 === 8191) yield "garden bounds"
  }
  bounds.getCenter(sphere.center); let r2 = 0
  for (let i = 0; i < position.count; i++) {
    r2 = Math.max(r2, sphere.center.distanceToSquared(point.fromBufferAttribute(position, i)))
    if (i % 8192 === 8191) yield "garden bounds"
  }
  sphere.radius = Math.sqrt(r2)
  for (let start = 0; start < position.count; start += 48000) {
    const end = Math.min(start + 48000, position.count), page = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(gardenGeometry.attributes))
      page.setAttribute(name, new THREE.BufferAttribute(a.array.subarray(start * a.itemSize, end * a.itemSize), a.itemSize, a.normalized).setUsage(a.usage))
    page.boundingSphere = sphere.clone()
    land(page, home)
  }
  gardenGeometry.dispose()
  show(sheets(THREE), paint(LINEN_V, LINEN_F, {side: THREE.DoubleSide}), home)
  const made = yield* somebody(THREE), who = new THREE.Group(); home.add(who); who.position.set(WHO[0], 1.05, WHO[1]); land(made.body, who)
  const armSet=parent=>[-1,1].map(q=>{const up=land(made.arm,parent),low=land(made.fore,up);up.position.set(q*.205,1.50,0);low.position.y=.34;return {up,low,q}})
  const arms=armSet(who);land(made.basket,home).position.set(WHO[0]+1.15,1.05,WHO[1]+.5)
  const counterpart=new THREE.Group();scene.add(counterpart);land(made.body,counterpart);const counterArms=armSet(counterpart);counterpart.visible=false
  const lanternKit=new Kit(THREE);lanternKit.post([0,.24,0],.025,.36,[.12,.078,.045]);lanternKit.box([0,.42,0],[.22,.26,.22],[1,.64,.25],{glow:2.6});lanternKit.box([0,.57,0],[.26,.045,.26],[.23,.12,.08]);lanternKit.box([0,.27,0],[.26,.045,.26],[.23,.12,.08]);const lanternShape=yield* lanternKit.build(), ownLamp=land(lanternShape,arms[1].low),otherLamp=land(lanternShape,counterArms[1].low);ownLamp.position.y=.36;otherLamp.position.y=.36


  yield // lines and falls: two instanced strips
  const strip = (rows, count, names) => { const g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= rows; i++) p.push(-1, i / rows, 0, 1, i / rows, 0); for (let i = 0; i < rows; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const out = {g}; for (const [n, k] of names) { out[n] = new THREE.InstancedBufferAttribute(new Float32Array(count * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, out[n]) } g.instanceCount = 0; return out }
  const lines = strip(6, LINES, [["aA", 3], ["aB", 3], ["aS", 4]]), falls = strip(12, FALLS, [["aA", 3], ["aS", 4]])
  show(lines.g, paint(LINE_V,LINE_F,{side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})); show(falls.g, paint(FALL_V, FALL_F, {side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})).renderOrder = 2
  const moved = [lines.aA, lines.aB, lines.aS, falls.aA, falls.aS]; let nLine = 0, nFall = 0
  const line = (ax, ay, az, bx, by, bz, r, bow, gold, seed) => { if(nLine>=LINES||r<=0||Math.hypot(bx-ax,by-ay,bz-az)<.0001)return; const i = nLine++, A = lines.aA.array, B = lines.aB.array, S = lines.aS.array; A[i * 3] = ax; A[i * 3 + 1] = ay; A[i * 3 + 2] = az; B[i * 3] = bx; B[i * 3 + 1] = by; B[i * 3 + 2] = bz; S[i * 4] = r; S[i * 4 + 1] = bow; S[i * 4 + 2] = gold; S[i * 4 + 3] = seed }
  const fall = (x, y, z, long, wide, lean, seed) => { if (nFall >= FALLS) return; const i = nFall++, A = falls.aA.array, S = falls.aS.array; A[i * 3] = x; A[i * 3 + 1] = y; A[i * 3 + 2] = z; S[i * 4] = long; S[i * 4 + 1] = wide; S[i * 4 + 2] = lean; S[i * 4 + 3] = seed }
  // Keep petals in the praised garden, but distant lights are now twenty-four fixed, ordered
  // points on the two far branches, and the same point shader paints the one apex.
  const petalCount=Math.round(56*(quality?.detail??1)),count=petalCount+25,mg=new THREE.BufferGeometry(),mp=new Float32Array(count*3),mm=new Float32Array(count*4)
  for(let i=0;i<petalCount;i++){for(let k=0;k<3;k++)mp[i*3+k]=0;mm[i*4]=random();mm[i*4+1]=random();mm[i*4+2]=random();mm[i*4+3]=.1}
  for(let j=0;j<24;j++){const i=petalCount+j,side=j<12?-1:1,at=j%12,branch=Math.floor(at/4),leaf=at%4;mp[i*3]=RX+side*(14+branch*15+leaf*2.2);mp[i*3+1]=52-branch*10-leaf*1.2;mp[i*3+2]=RZ-65-branch*32-leaf*4;mm[i*4]=.4+leaf*.13;mm[i*4+1]=branch*.3;mm[i*4+2]=at*.03;mm[i*4+3]=1}
  mp.set([RX,APEX,RZ],(count-1)*3);mm.set([1,1,1,2],(count-1)*4)
  mg.setAttribute("position",new THREE.BufferAttribute(mp,3));mg.setAttribute("aM",new THREE.BufferAttribute(mm,4));const px={value:height*.5},over=Math.atan2(13.6,-7.5),edge=brink(over)-.5;const motes=new THREE.Points(keep(mg),paint(MOTE_V,MOTE_F,light,{uPx:px}));motes.frustumCulled=false;motes.renderOrder=3;scene.add(motes)


  const banks = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(2, 2, 14, 2); banks.index = q.index; banks.setAttribute("position", q.attributes.position); const b = [[-11.9, 4.4, 4.6, .95], [-5.9, 4.5, 4.0, .98], [-1.9, 2.5, 1.5, .55], [2.6, 2.1, 1.3, .36], [7.5, 1.6, .9, .22]]; banks.setAttribute("aB", new THREE.InstancedBufferAttribute(new Float32Array(b.flat()), 4)); banks.instanceCount = b.length }
  const bank = show(banks, paint(BANK_V, BANK_F, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})); bank.renderOrder = .5

  yield // one step of the balance
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), look = new THREE.Vector3(), from = new THREE.Vector3()
  let open1 = 0, clock = 0, turn = 0, open = 0, fired = false, since = 0, begun = 0, veil = 0, going = 0, rest = false, full = false, airS = 0, gatherS = 0, kickS = 0, beatS = 0, levelS = 0, slow = 0, hx = 0, hy = 0, hz = 0, tipS = 0
  // All rods share one slow twelve-second clock and come level for the lamp exchange.
  // The angles are zero before the release, keeping the gate where the stage expects it.
  const motion=t=>(1-ease((t-7)/1.4))*Math.sin(t*Math.PI/6)+ease((t-12.25)/1.3)*Math.sin((t-12.25)*Math.PI/6)
  const tilt=r=>r.amp*open*motion(since-begun)*(r.tier===1?1:r.tier===2?-.45:.23)
  let awayT=-1
  const reveal=tier=>tier===1?ease((since-begun-.4)/2.2):tier===2?ease((since-begun-3.4)/3.0):ease((since-begun-6.6)/3.6)
  const hangLeaf=(l,x,y,z,lean)=>{
    if(l.home){hx=x;hy=y-KNOT-HOME_DROP;hz=z;line(x,y,z,x,hy+KNOT,z,.035,0,1.6,.2);return}
    const vis=reveal(l.tier)*(awayT<0||l.tier===1?1:mix(1,.10,ease((awayT-.6)/3.1)));if(vis<.002){if(l.counter)counterpart.visible=false;return}
    const mesh=kinds[l.kind],i=mesh.count++,R=6*l.size,sc=l.size*vis,top=y-(l.drop+R*1.1),yaw=l.turn
    E.set(0,yaw,lean*.25,"ZYX");Q.setFromEuler(E);P.set(x,top,z);S.setScalar(sc);M.compose(P,Q,S);mesh.setMatrixAt(i,M);mesh.geometry.attributes.aOn.array[i]=l.seed*.84
    const knotY=top+R*.65*vis;line(x,y,z,x,knotY,z,.020*vis,0,.12,l.seed)
    // Each island's sling ends on its rim, not in empty air.
    for(let j=0;j<2;j++){const a=-yaw+j*Math.PI;line(x,knotY,z,x+Math.cos(a)*R*.94*vis,top+.10,z+Math.sin(a)*R*.94*vis,.017*vis,0,.10,l.seed)}
    if(l.fall)fall(x+R*.55*vis,top-.15,z+R*.74*vis,14*vis,R*.12*vis,lean*.15,l.seed)
    if(l.counter){counterpart.visible=vis>.05;counterpart.position.set(x,top+.45*vis,z+R*.25*vis);counterpart.rotation.y=Math.PI-.2;counterpart.scale.setScalar(1.4*vis)}
  }
  const hangRod=(r,x,y,z)=>{
    const t=tilt(r),yaw=r.yaw,c=Math.cos(yaw)*Math.cos(t),s=Math.sin(yaw)*Math.cos(t),up=Math.sin(t)
    const lx=x-c*r.a,ly=y-up*r.a,lz=z-s*r.a,rx=x+c*r.b,ry=y+up*r.b,rz=z+s*r.b
    const vis=reveal(r.tier)*(awayT<0||r.tier===1?1:mix(1,.14,ease((awayT-.6)/3.1))),hint=r.homeBar?Math.max(.20,vis,gatherS*.4):vis
    line(lx,ly,lz,rx,ry,rz,(r.homeBar?.042:.028)*hint,0,r.homeBar?2:.65,.24*r.tier)
    hang(r.left,lx,ly,lz,t);hang(r.right,rx,ry,rz,t)
  }
  const hang=(o,x,y,z,lean)=>{
    if(!o.a)return hangLeaf(o,x,y,z,lean)
    const vis=reveal(o.tier)*(awayT<0||o.tier===1?1:mix(1,.14,ease((awayT-.6)/3.1)))
    line(x,y,z,x,y-o.drop,z,.022*vis,0,.18,.2*o.tier);hangRod(o,x,y-o.drop,z)
  }
  const resize = (w, h) => { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); px.value = h * .55; u.uHalf.value = .95 / Math.max(400, h) }
  resize(width, height)
  // As a place in the sea: the garden island hangs there with light in its gate; the rest of the mobile is seen only from inside (uOpen in the shaders).
  // The garden hangs at about (-3.2, 14.7, -11.9) and sways a little round it; the gate is in its fence at the front rim. Scale 1, no turn.
  let lastShe=-9,gateK=0,left=false
  const entryFrom=new THREE.Vector3(-3.18,18.93,-1.27),entryLook=new THREE.Vector3(-3.18,17.03,-21.27)
  const raw=new THREE.Vector3(),delta=new THREE.Vector3(),fit=new THREE.Vector3(),target=new THREE.Vector3(),boxP=new THREE.Vector3(),minP=new THREE.Vector3(),maxP=new THREE.Vector3(),oldQ=new THREE.Quaternion(),newQ=new THREE.Quaternion(),invQ=new THREE.Quaternion(),oldInv=new THREE.Matrix4(),lookM=new THREE.Matrix4(),upY=new THREE.Vector3(0,1,0),HOME_BOX=[-19,-31,-19,19,20,19]
  const frameHome=e=>{const tan=Math.tan(e.fov*Math.PI/360),aspect=Math.max(.1,e.aspect),d=Math.max(19/(tan*aspect*.68),28/(tan*.78))+12;target.set(hx+d*tan*aspect*.13,hy-3,hz);return fit.set(target.x+Math.sin(.09+.10*Math.sin(awayT*.22))*d, target.y+9,hz+d)}
  const correctedBox=e=>{minP.set(Infinity,Infinity,Infinity);maxP.set(-Infinity,-Infinity,-Infinity);for(let i=0;i<8;i++){boxP.set(hx+HOME_BOX[i&1?3:0],hy+HOME_BOX[i&2?4:1],hz+HOME_BOX[i&4?5:2]).applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix).applyMatrix4(oldInv).applyQuaternion(oldQ).add(raw);minP.min(boxP);maxP.max(boxP)}for(let i=0;i<6;i++)site.box[i]=i<3?minP.getComponent(i)-3:maxP.getComponent(i-3)+3}
  const site={gate:[-3.18,18.23,2.73],box:[-22,-20,-31,17,37,8],glow:.35,stay:false,
    see(e,own,open,she){
      if(she&&own<.999&&fired&&since-begun>2){left=true;if(awayT<0)awayT=0}
      if(left&&own<1){const hold=ease(awayT/.8)*(1-ease((awayT-10.6)/4.8));raw.copy(e.position);oldQ.copy(e.quaternion);oldInv.copy(e.projectionMatrixInverse);e.position.lerp(frameHome(e),hold);newQ.setFromRotationMatrix(lookM.lookAt(e.position,target,upY));e.quaternion.slerp(newQ,hold);e.updateMatrixWorld();correctedBox(e);if(she){invQ.copy(oldQ).invert();she.sub(raw).applyQuaternion(invQ).applyQuaternion(e.quaternion).add(e.position)}}
      u.uOpen.value=open;sky.visible=open>0;motes.visible=open>0||left;bank.visible=open>0&&u.uEve.value<.999;u.uOut.value=1-own
      if(she){const d=Math.hypot(she.x-site.gate[0],she.y-site.gate[1],she.z-site.gate[2]);gateK=ease((28-d)/18);u.uGateK.value=gateK*(1-open1);u.uMist.value=Math.max(ease((20-d)/20),own);lastShe=clock;const c=u.uHerAt.value;c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.15,her.radius,own));u.uHerLight.value.w=1/(Math.max(.05,c.w)*her.reach)**2}
      else{u.uHerAt.value.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);u.uHerLight.value.w=1/(her.radius*her.reach)**2}
    }}
  return {scene, eye, islands, place: site,
    step({dt, music: m, her: h}) {
      dt = Math.min(.05, Math.max(0, dt || 0)); clock += dt;
      airS = approach(airS,sat(m.air),1,dt); gatherS = approach(gatherS,Math.max(sat(m.gather),.82*sat(m.build)),.5,dt); kickS = approach(kickS,sat(m.hitKick),.12,dt); beatS = approach(beatS,sat(m.hitSwell)+.4*sat(m.hitKick),.25,dt); levelS = approach(levelS,sat(m.level),1.2,dt)
      turn += dt * (.55 + .9 * levelS) * (1 - .5 * gatherS) * (1 + .5 * open)
      if (m.release > .02 && (!fired || rest)) { fired = true; rest = full = false; begun = since; awayT = -1; left = false; u.uAwayA.value = 0 } // also after a seek back
      if (fired) since += dt; if (since - begun > 3 && m.after > .7) full = true; if(!site.stay&&(left&&awayT>11||since-begun>40))rest=true // while stay holds, the great picture is not given back
      going = sat(going + dt * (rest ? -1 / 7 : fired ? 1 / 2.7 : 0)); open = ease(going); if (open > .999) slow = site.stay ? Math.min(slow + dt, 15) : slow + dt // held: the eye stays before the whole mobile, and does not go round it
      if (awayT >= 0) { awayT += dt; u.uAwayA.value = sat(awayT / .5) }
      veil = sat(rest ? Math.min(veil, going * 1.15) : fired ? veil + dt / 2.1 : 0); const mistGone = ease(veil)
      open1 = open; u.uShow.value=fired?Math.min(1,u.uShow.value+dt/2.7):0; for (const k of kinds) k.visible = u.uShow.value > 0; u.uGateK.value = gateK * (1 - open); u.uSince.value = fired ? since - begun : 0; u.uThread.value=Math.max(open,gatherS*.32);u.uSignal.value=!fired?gatherS*Math.sin(clock*Math.PI/5):0; u.uT.value = clock; u.uAir.value = airS + .5 * beatS; u.uEve.value = mistGone; bank.visible = mistGone < .999; u.uLevel.value = mix(190, -230, mistGone); u.uNear.value = 29 + 5 * airS - 4 * gatherS + 260 * open; u.uGleam.value = .16 + 1.2 * gatherS + .45 * kickS * (1 - open) + .25 * beatS
      nLine=nFall=0;for(const k of kinds)k.count=0;const top=u.uApex.value
      line(top.x,top.y,top.z,RX,ROOT_Y,RZ,.022*reveal(3),0,.45,.1)
      hangRod(root,RX,ROOT_Y,RZ)
      // Three faint sling legs from the turf meet a single knot and a single vertical thread.
      const lean=tilt(homeRod),want=lean*.12+(1-open)*(.012*Math.sin(clock*.45)+gatherS*.018*Math.sin(clock*.63));tipS=approach(tipS,want,.4,dt);home.position.set(hx,hy,hz);u.uHome.value.set(hx,hy,hz);home.rotation.set(tipS*.5,0,tipS);u.uTip.value=-tipS
      for(let i=0;i<3;i++){const a=.6+i*2.094;P.set(Math.cos(a)*HOME*.94,0,Math.sin(a)*HOME*.94).applyEuler(home.rotation).add(home.position);line(hx,hy+KNOT,hz,P.x,P.y,P.z,.025,0,1.6,.2*i)}
      P.set(Math.cos(over) * edge, .22, Math.sin(over) * edge).applyEuler(home.rotation).add(home.position); fall(P.x, P.y, P.z, 46, 1.9, tipS * 2.2, 2.37) // it runs over the edge, also when the ground tips
      // one arm goes up to the line, smooths the cloth along it and comes down again; the other holds the hem. The whole body goes with it
      const w=clock%9.5,age=since-begun,meeting=fired?ease((age-7.1)/1.3)*(1-ease((age-12.1)/1.2)):0,hint=fired?1:gatherS,reach=ease((w-.6)/1.9)*(1-ease((w-5.4)/1.8))*(1-hint),along=Math.sin((w-2.5)*1.3)*reach,sigh=Math.sin(clock*.9)
      who.rotation.set(.05*reach-.12*hint,Math.PI+.30*Math.sin(clock*.23)*(1-hint)-.12*along,-tipS+.035*along);who.position.set(WHO[0]+.22*Math.sin(clock*.21)*(1-hint),1.05+.045*reach,WHO[1]);who.scale.setScalar(mix(1,1.18,open))
      for(const {up,low,q} of arms){const k=q>0?Math.max(reach,meeting):.32*reach;up.rotation.set(mix(2.62,.42,k)+.03*sigh*(1-hint),0,-q*mix(.20,.12,k)-(q>0?.30*along:0));low.rotation.set(mix(-.75,-.22,k),0,q*.10)}
      for(const {up,low,q} of counterArms){const k=q>0?meeting:0;up.rotation.set(mix(2.62,.42,k),0,-q*.18);low.rotation.set(mix(-.75,-.22,k),0,q*.10)}
      ownLamp.visible=otherLamp.visible=meeting>.002;ownLamp.scale.setScalar(Math.max(.001,meeting));otherLamp.scale.setScalar(Math.max(.001,meeting))
      for (const a of moved) a.needsUpdate = true; lines.g.instanceCount = nLine; falls.g.instanceCount = nFall; for (const k of kinds) { k.instanceMatrix.needsUpdate = k.geometry.attributes.aOn.needsUpdate = true; k.visible &&= k.count > 0 }
      // First reveal only the near pair. Then the camera lifts toward the two larger tiers;
      // by the exchange the gardens are level and the view is still.
      const age2=since-begun,more= fired?ease((age2-3.8)/4.4):0,settle=fired?ease((age2-16)/4):0
      const portrait=1-ease((eye.aspect-.55)/.95),far=Math.exp(mix(Math.log(20.5),Math.log(mix(102,162,portrait)),open))*mix(1,1.51,more)
      const round=.05*Math.sin(clock*.12)*(1-open)+.12*open*(1-.5*more),aimX=mix(hx+.5,6+11*more,open),aimY=mix(hy+1.3,mix(18,30,more),open),aimZ=mix(hz-5,-22,more)
      from.set(aimX+Math.sin(round)*far,aimY+mix(4.2,12,open),aimZ+Math.cos(round)*far);look.set(aimX,aimY,aimZ)
      const entry=sat(1-(clock-lastShe)/6)*(1-open);if(entry>0){from.lerp(entryFrom,entry);look.lerp(entryLook,entry)}
      if(settle>0){const d=mix(82,121,portrait);from.lerp(P.set(hx+5+d*.12,hy+13,hz+d),settle*.55);look.lerp(P.set(hx+6,hy+8,hz-3),settle*.55)}
      eye.position.copy(from); eye.fov = mix(60, 50, open); eye.updateProjectionMatrix(); eye.lookAt(look); eye.rotateZ(.006 * Math.sin(clock * .23)); sky.position.copy(from)
      by.set(mix(hx + 1, 2, open), mix(hy + 2.8, 10, open), mix(hz + 8, 30, open)); her.step(h, eye, dt) // low over the garden in the quiet picture; before the whole mobile, at a quarter of her strength, in the great one
      const hs = mix(1, .25, open); u.uHerLight.value.x *= hs; u.uHerLight.value.y *= hs; u.uHerLight.value.z *= hs
    }, resize, dispose() { for (const g of gone) g.dispose(); for (const k of [...kinds, ...kept]) k.dispose() }}
}
