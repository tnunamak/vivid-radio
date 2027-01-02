// Peacock: a closed curtain of dark hanging feathers, so near and so wide that nobody can name it. Somebody small in a coat walks along one shaft with a
// lamp, and only what the lamp touches burns in colour. While the song draws its breath a tremor goes through all feathers. On the release they sweep
// apart and up and stand as a wheel as large as the sky, row over row of eyes. Low notes run outward through it as light. At rest it folds again.
// From the sea it is a sleeping peacock with a parted train. On leaving, its wheel stands half open behind its awakened head.
import {createPlumes,ROOM,RISE} from "./night-peacock-plumes.js"
import {createHer} from "./night-her.js"
import {exterior,SHUT,WIDE,GATE} from "./night-peacock-place.js"
import {createLookBack} from "./night-leave.js"

export const about = {name: "peacock", says: "a dark curtain of feathers sweeps open into a wheel of eyes as large as the sky"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ease = x => { x = sat(x); return x * x * (3 - 2 * x) }
const M=8, FLOOR=4, PLANE = 1.921 // at this distance half the picture's height is one

const BACK = ROOM + /* glsl */ `
uniform float uOpen, uAfter,uInside,uDusk,uExit,uOuter,uReveal; varying vec2 vPaint;varying vec3 vRay;
void main() {
  vec2 vPlane=vPaint;if(uExit>.5)vPlane=vRay.z<-.001?(cameraPosition.xy+vRay.xy*(-1.921*8.-cameraPosition.z)/vRay.z-vec2(0.,4.+12.*uOuter*uReveal))/(8.+7.2*uOuter*uReveal):vec2(20.);
  float d = length((vPlane - vec2(0., -.20)) * vec2(1., .9)), up = smoothstep(.50, .95, uOpen);
  vec3 col = vec3(.008, .070, .090) * (1. - up) * exp(-dot(vPlane - vec2(.1, .55), vPlane - vec2(.1, .55)) * 1.5) + up * (vec3(.55, .24, .05) * exp(-d * d * 7.) + vec3(.01, .07, .08) * exp(-d * d * 1.4));
  vec2 hush=(vPlane-vec2(-.22,.19))*vec2(2.2,1.5);col+=vec3(.018,.048,.058)*exp(-dot(hush,hush))*(1.-smoothstep(.07,.50,uOpen));
  // While she enters, a dark blue dusk stands behind the walls of feathers
  vec3 dusk=mix(vec3(.004,.016,.046),vec3(.010,.060,.105),exp(-pow(abs(vPlane.y+.15)*1.6,2.)));float rest=uDusk*(1.-uInside);col*=mix(1., smoothstep(-.75, .0, vPlane.y), up)*uInside;
  gl_FragColor = uExit>.5?vec4(room(col,vRay),1.)*uDusk:vec4(col+dusk*rest,uInside+rest); // she leaves: one sheet of blue-green, which thins as a whole
}`
const PLAIN = /* glsl */ `uniform float uExit;varying vec2 vPaint;varying vec3 vRay;void main(){vPaint=position.xy;vRay=vec3(0.);if(uExit>.5){vec2 p=position.xy/vec2(7.,4.);vRay=(vec4((p+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.,0.)*viewMatrix).xyz;gl_Position=vec4(p,.999,1.);}else{gl_Position=projectionMatrix*viewMatrix*vec4(vec3(position.xy,-1.921)*8.+vec3(0.,4.,0.),1.);gl_Position.z=.999*gl_Position.w;}}`

// Somebody in a long coat, lamp held out; the quad is 2 high, feet at the lower edge
const SOMEBODY = /* glsl */ `
uniform float uLampPow, uStep, uOpen,uInside; varying vec2 vUv2;
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, c = b - a; return length(q - c * clamp(dot(q, c) / dot(c, c), 0., 1.)); }
void main() {
  vec2 p = vUv2; float k = clamp((.50 - p.y) / 1.05, 0., 1.), s = sin(uStep);
  float coat = max(abs(p.x + .05 * k + .03 * s * k) - mix(.13, .33, k * k * .6 + .4 * k), abs(p.y - .0) - .52);
  float legs = min(seg(p, vec2(-.05, -.5), vec2(-.07 - .11 * s, -.97)), seg(p, vec2(.06, -.5), vec2(.07 + .11 * s, -.97))) - .055;
  float head = min(length(p - vec2(.02, .70)) - .145, max(abs(p.y - .80) - .03, abs(p.x - .02) - .24));
  float arm = seg(p, vec2(.05, .36), vec2(.52, .30)) - .055, neck=seg(p,vec2(.02,.48),vec2(.02,.64))-.065,d=min(min(coat,legs),min(min(head,arm),neck));
  float a = 1. - smoothstep(-.02, .03, d), edge = smoothstep(-.11, -.01, d) * smoothstep(-.15, .30, p.x);
  float l = length(p - vec2(.60, .10)), flame = exp(-l * l * 90.) * 5. + exp(-l * l * 9.) * .55 + exp(-l * 2.6) * .10;
  vec3 col = (vec3(.002, .002, .003) + vec3(.9, .42, .12) * edge * .8 * uLampPow) * a + vec3(1., .60, .24) * flame * uLampPow * (1.-smoothstep(.7,1.6, l));
  gl_FragColor = vec4(col*uInside,a*uInside);
}`

// Down and barbs in the air: hardly seen in the quiet, shaken loose by the opening, then sinking slowly in the gold light
const DOWN = RISE + /* glsl */ `
attribute vec4 aDown; uniform float uT, uOpen, uSpread, uSize, uFlow; varying float vGlow, vWarm;
void main() {
  float y = 1.3 - mod(1.3 - aDown.y + uFlow * (.05 + .07 * aDown.w), 2.6), x = aDown.x * uSpread + .05 * sin(uT * (.3 + .3 * aDown.w) + aDown.w * 50.), d = aDown.z;
  vec2 p = vec2(x, y); float n = length(p - vec2(0., .05)); vWarm = uOpen * exp(-n * n * 1.6);
  vGlow = (.05 + .30 * smoothstep(.3, .9, uOpen)) * (.55 + .45 * sin(uT * (.8 + aDown.w) + aDown.w * 80.)) * smoothstep(-.7, 0., y) * (1. - smoothstep(1., 1.3, y));
  gl_PointSize = uSize * (.9 + 2.4 * aDown.w * aDown.w) / d;
  gl_Position = projectionMatrix * viewMatrix * vec4(rise(vec3(p,-1.921)*d*8.+vec3(0.,4.,0.)),1.); gl_Position.z = (uExit*uOuter>.5 ? .9973 : -.96) * gl_Position.w;
}`, DOWN_LIGHT = /* glsl */ `uniform float uInside; varying float vGlow, vWarm; void main() { vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(mix(vec3(.10,.45,.50),vec3(1.,.55,.18),vWarm)*exp(-dot(q,q)*16.)*vGlow*uInside,0.);}`

export function* create({THREE, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55,width/Math.max(1,height),.16,650), v=value=>({value}),her=createHer(THREE,{tall:1.2,reach:7})
  const u = {uInside:v(1),uDusk:v(0),uExit:v(0),uRoom:v(0),uReveal:v(1),uOuter:v(0),uWake:v(0),uT:v(0), uOpen: v(0), uGather: v(0), uAfter: v(0), uTurn: v(0), uSpread: v(.8), uWide: v(1), uLamp: v(new THREE.Vector2()), uLampPow: v(1), uStep: v(0), uLook: v(new THREE.Vector2()),
    uSize: v(6), uFlow: v(0), uBough: v(new THREE.Vector4()), uBoughMore: v(new THREE.Vector3(2.6, .15, 0)), uRing: v(new THREE.Vector3(-9, -9, -9)), uRingPow: v(new THREE.Vector3())}
  Object.assign(u,her.u); const plumes=yield* createPlumes({THREE,uniforms:u,random}); scene.add(...plumes.meshes);yield "inner plumes"
  const outside=yield* exterior(THREE,u,random,scene);yield "outside"
  const plane = new THREE.PlaneGeometry(14, 8), backMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: PLAIN, fragmentShader: BACK, transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,depthWrite:false}), back = new THREE.Mesh(plane, backMat); back.frustumCulled = false; back.renderOrder = -5; scene.add(back);yield "back"
  const quad = new THREE.PlaneGeometry(4, 4), manMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: RISE + "varying vec2 vUv2; void main() { vUv2 = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(rise((modelMatrix * vec4(position, 1.)).xyz), 1.); gl_Position.z = (uExit*uOuter>.5 ? .9974 : -.95) * gl_Position.w; }", fragmentShader: SOMEBODY,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), man = new THREE.Mesh(quad, manMat); man.frustumCulled = false; man.renderOrder = 5; scene.add(man);yield "person"

  const DRIFT = 60, seeds = new Float32Array(DRIFT * 4); for (let i = 0; i < DRIFT; i++) seeds.set([random() * 2 - 1, random() * 2.6 - 1.3, .55 + random() * .7, random()], i * 4)
  const downGeo = new THREE.BufferGeometry(); downGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DRIFT * 3), 3)); downGeo.setAttribute("aDown", new THREE.BufferAttribute(seeds, 4))
  const downMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: DOWN, fragmentShader: DOWN_LIGHT, transparent: true, depthWrite: false, depthTest: false, blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}), down = new THREE.Points(downGeo, downMat); down.frustumCulled = false; down.renderOrder = 4; scene.add(down);yield "down"

  let t = 0, open = 0, fired = false, gather = 0, after = 0, near = 0, low = 0, walk = 0, since=9,next=0,turn=0,clock=-1,gone=-1,seenOwn=0,ready=false,revealAt=-1
  const shape = (w, h) => { const a = w / Math.max(1, h); eye.aspect = a; eye.updateProjectionMatrix(); u.uSpread.value = a * 1.5 + .12; u.uWide.value = 1 + .55 * Math.max(0, a - .46); u.uSize.value = Math.max(3, h / 130) }
  shape(width, height)
  const rings=[u.uRing.value,u.uRingPow.value],axis=["x","y","z"]
  const soft=x=>{x=sat(x);return x*x*x*(x*(x*6-15)+10)}, ramp=(a,b,x)=>ease((x-a)/(b-a)), AWAY=98
  const from=new THREE.Vector3(),centre=new THREE.Vector3(0,21.5,-2),beforeQ=new THREE.Quaternion(),aimQ=new THREE.Quaternion(),comp=new THREE.Quaternion(),corners=Array.from({length:8},(_,i)=>new THREE.Vector3(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2])),p=new THREE.Vector3(),lo=new THREE.Vector3(),hi=new THREE.Vector3(),herAt=new THREE.Vector4(),herLight=new THREE.Vector4()
  const lookBack=createLookBack(THREE);
  const site={gate:GATE.slice(),box:SHUT.slice(),stay:false,glow:.16,see(e,own,room,she){if(!ready)return; const mine=own<1
    if(mine&&gone<0){if(clock>=0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
    const left=gone>=0,k=left?ramp(.3,3.8,gone):0
    if(mine&&left)for(let i=0;i<8;i++)corners[i].set(mix(SHUT[i&1?3:0],WIDE[i&1?3:0],k),mix(SHUT[i&2?4:1],WIDE[i&2?4:1],k),mix(SHUT[i&4?5:2],WIDE[i&4?5:2],k))
    if(mine&&left){lookBack.from(e,gone);const fly=soft(gone/5.6),hold=ramp(0,3,gone),aimHold=hold;from.copy(e.position);beforeQ.copy(e.quaternion)
      e.position.x*=1-hold;e.position.y+=5*fly;e.position.z+=AWAY*fly
      {const need=WIDE[5]+(WIDE[3]+.6)*e.projectionMatrix.elements[0]/.82,z=Math.max(e.position.z,mix(e.position.z,need,ramp(.8,4,gone)));e.position.z=mix(Math.max(z,need),z,ramp(.3,1.7,gone));e.lookAt(centre);e.position.z=z /* she leaves from right beneath the bird: at first aim as from the place she flies to, or the lens would tip straight up */;aimQ.copy(e.quaternion);e.quaternion.copy(beforeQ).slerp(aimQ,aimHold);e.updateMatrixWorld()
        // Actual lens fit: the upright screen is narrow, and the sea can turn. Check all corners rather than assume a translation alone makes them visible.
        if(gone>=3.8)for(let hall=0;hall<3;hall++){let span=0;for(const q of corners){p.copy(q).project(e);span=Math.max(span,Math.abs(p.x),Math.abs(p.y))}if(span<.90)break;e.position.z+=Math.max(2,(span/.88-1)*e.position.distanceTo(centre));e.lookAt(centre);e.updateMatrixWorld()}}
      lookBack.to(e,from,beforeQ);comp.copy(e.quaternion).invert().premultiply(beforeQ);lo.set(Infinity,Infinity,Infinity);hi.set(-Infinity,-Infinity,-Infinity);for(const q of corners){p.copy(q).sub(e.position).applyQuaternion(comp).add(from);lo.min(p);hi.max(p)}site.box.splice(0,6,...lo.toArray(),...hi.toArray());if(she){she.sub(from).applyQuaternion(comp.clone().invert()).add(e.position)}
    }
    let a=ramp(.025,.80,own),outer=1-ramp(.32,.96,own),hall=1-ramp(.43,.97,own),dusk=ramp(.4,1,room),reveal=1
    // She leaves: the wheel stays lit while the bird, opaque and in its colours, rises out of its heart; only when it stands whole does
    // the wheel sink into the blue-green of the room, and that single sheet thins straight into the water. Never through black.
    // Each of these covers the whole picture, and so does the sea behind them: no more of them over each other, and for no longer, than it takes to be seen.
    const leaving=mine&&left,lift=leaving?ramp(.1,1.2,gone):0; if(leaving){if(revealAt<0&&gone>=.45&&e.position.z>=9)revealAt=gone;const s=revealAt<0?-1:gone-revealAt;a=1-ramp(.5,.9,s);outer=s<0?0:1;hall=0;reveal=s<0?1:Math.max(.02,ramp(-.05,.75,s));dusk=1-ramp(.88,1.58,s)}
    u.uExit.value=leaving?1:0;u.uRoom.value=lift;manMat.depthTest=downMat.depthTest=leaving&&outer>0;u.uReveal.value=reveal;u.uInside.value=a;u.uOuter.value=outer;u.uWake.value=k
    for(const q of plumes.meshes)q.visible=a>.003;
    u.uDusk.value=dusk;back.visible=Math.max(a*room,dusk)>.002;down.visible=man.visible=a>.003;outside.set(k,outer,hall,left?0:(1-ramp(.06,.72,open))*(1-ramp(.18,.66,own)),left)
    const c=u.uHerAt.value,l=u.uHerLight.value;if(she)c.set(mix(she.x,herAt.x,own),mix(she.y,herAt.y,own),mix(she.z,herAt.z,own),mix(1.15,herAt.w,own));else c.copy(herAt);l.copy(herLight);l.w=1/(Math.max(.05,c.w)*her.reach)**2
  }}
  return {scene,eye,place:site,
    step({dt,music:m,her:h}) {
      dt = Math.min(.05, Math.max(0, dt || 0)); t += dt
      const full = sat(m.after), breath = sat(m.gather)
      if(clock<0&&(full>.45||sat(m.release)>.3)){fired=true;clock=0}if(clock>=0)clock+=dt;if(gone>=0)gone+=dt
      if(fired&&open>.98&&full<.45&&!site.stay&&gone<0)fired=false
      open = sat(open + (fired ? dt / 2.7 : -dt / 4.5))
      gather += (breath - gather) * (1 - Math.exp(-dt * 3)); after += ((fired ? 1 : 0) - after) * (1 - Math.exp(-dt * 1.2)); low += (sat(m.low) - low) * (1 - Math.exp(-dt * 6))
      near += (sat(.7 * sat(m.build) + .3 * breath) - near) * (1 - Math.exp(-dt * .5)); walk += dt * (1 - ease(open * 3)) * (.5 + .7 * sat(m.level)) * (1 - .9 * gather)
      // A low note sends a ring of light outward, never two within a second
      since += dt; for (const k of axis) { rings[0][k] += dt * .78; rings[1][k] = Math.max(0, rings[1][k] - dt * .22) }
      if (open > .97 && since > 1.1 && (sat(m.hitKick) > .4 || sat(m.hitSwell) > .5 || since > 2.6)) { const k = axis[next++ % 3]; rings[0][k] = .1; rings[1][k] = .5 + .5 * low; since = 0 }
      // The shaft somebody walks on: across the picture before, drawn down to the left after
      const o = ease(open / .8), b = u.uBough.value, aspect = eye.aspect, long = 1 + Math.max(0, aspect - .6) * .45, /* in a wide picture its end must not be seen */ left = -aspect * 1.4 - .1
      b.set(mix(left, left + .02, o), mix(.02, -.06, o) + .008 * Math.sin(t * .5), mix(1.18, 1.50, o) + .012 * Math.sin(t * .43), mix(.42, 1.35, o) * long)
      const more = u.uBoughMore.value; more.set((1.45 + aspect * 1.2) * long, mix(.10, .06, o), 0)
      const walked = Math.min(1, walk * .024), way = mix(-left - aspect * (.46 - .44 * walked), -left - aspect * .64, o) / more.x, a = b.z + b.w * way
      const x = b.x + more.x / b.w * (Math.cos(b.z) - Math.cos(a)), y = b.y + more.x / b.w * (Math.sin(a) - Math.sin(b.z)), size = .088
      man.scale.setScalar(size*.9*M);man.position.set(x*.9*M,FLOOR+(y+size*.95)*.9*M,-PLANE*.9*M); u.uLamp.value.set(x + size * .6, y + size * 1.05)
      const cx = Math.sin(t * .11) * .05, cy = Math.sin(t * .083) * .03
      const z=Math.max(2,(.62*(1-ease(near))-.10*ease(near))*M)*(1-o)+(.66-.84*ease((turn-.6)/12))*o*M /* never nearer than 2 m while the tail is shut; opening, the lens leaves that place without a step */;eye.position.set(cx*M,FLOOR+cy*M,z);eye.updateMatrixWorld(); turn += dt * o; if (open === 0) turn = 0
      u.uTurn.value = Math.sin(turn * .16) * .16
      // All eyes look about together, slowly
      const wake = ease((turn - 1.5) / 2); u.uLook.value.set(Math.sin(turn * .55) * .13, -.05 + Math.sin(turn * .37 + 1) * .09).multiplyScalar(wake)
      u.uT.value = t; u.uOpen.value = open; u.uGather.value = gather; u.uFlow.value += dt * (.5 + 1.1 * o); u.uAfter.value = after; u.uStep.value = walked * 175
      u.uLampPow.value=(.9+.25*gather+.05*Math.sin(t*5.1)*Math.sin(t*2.3))*mix(1,.5,o);her.step(h,eye,dt);herAt.copy(u.uHerAt.value);herLight.copy(u.uHerLight.value);ready=true;site.see(eye,1,1)
    },
    resize: shape,
    dispose() { outside.dispose();plumes.dispose(); plane.dispose(); quad.dispose(); downGeo.dispose(); downMat.dispose(); backMat.dispose(); manMat.dispose() }}
}
