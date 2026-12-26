// THE TEMPLE. For a stretch of a song an upright mirror stands through the eye, and the sea falls into order: hanging trees become a hall, a feather a roof.
// A mirror that goes through the eye shows nothing the picture does not have already, so the finished sea is read a second time, with its true distances.
// The jellyfish, what it holds and the small lives (userData.lead, userData.once) are left out of that sea and drawn once, over it: single bodies in an
// ordered world. Its picture is the one the portal keeps (portal-pass.js); the two never run together.
//
// The music does it. On a phrase a front starts at the jellyfish, each beat pushes it further, and the fourth pushes it home: inside it stands the temple, outside the free
// sea, and of the two the nearer thing is seen. It goes the same way, back into the jellyfish. Whoever steers has the free sea at once.
// Nobody moves the camera. The mirror follows the look, softly near the middle and quicker the further off it is, and never leaves the middle third.
export const BEATS = 4, FAR = 260, STANDS = 3, OPENS = .35 // beats that push the front, metres it goes, phrases it stays, seconds in which it opens for whoever steers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))

export function create(ctx) {
  const {THREE, water, renderer, post, camera} = ctx, V = THREE.Vector3, shared = water.portal?.picture, own = shared ? null : post.scene.clone(), bare = shared ?? own
  if (own) post.fit((w, h) => own.setSize(w, h))
  const u = {a: {value: bare.texture}, z: {value: bare.depthTexture}, uView: {value: new THREE.Vector2()}, uClip: {value: new THREE.Vector2()}, uN: {value: new V(1, 0, 0)}, uFront: {value: new THREE.Vector4()}, uEyeM: {value: new THREE.Matrix3()}, uEyeAt: {value: new V()}, uSunColor: water.uniforms.uSunColor}
  const material = new THREE.ShaderMaterial({uniforms: u, depthFunc: THREE.AlwaysDepth, blending: THREE.NoBlending, vertexShader: "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: /* glsl */`
varying vec2 v; uniform sampler2D a; uniform highp sampler2D z; uniform vec2 uView,uClip; uniform vec3 uN,uEyeAt,uSunColor; uniform vec4 uFront; uniform mat3 uEyeM; // uN = away from the mirror, into the half that is kept, as the eye sees it; uFront = the jellyfish as the eye sees it, and how far the front has come (metres, below 0 it has arrived)
float ih(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z);}
float in3(vec3 p){vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(ih(i),ih(i+vec3(1,0,0)),f.x),mix(ih(i+vec3(0,1,0)),ih(i+vec3(1,1,0)),f.x),f.y),mix(mix(ih(i+vec3(0,0,1)),ih(i+vec3(1,0,1)),f.x),mix(ih(i+vec3(0,1,1)),ih(i+vec3(1,1,1)),f.x),f.y),f.z);}
float metres(float d){return uClip.x*uClip.y/(uClip.y-d*(uClip.y-uClip.x));}
// The far is a painting without distances (surface.js): there the front is a ring that spreads round the jellyfish.
float within(vec3 P){float m=-P.z; P*=mix(1.,(4.+190.*length(cross(normalize(P),normalize(uFront.xyz))))/m,smoothstep(120.,200.,m)); return uFront.w*(.78+.44*in3((uEyeAt+uEyeM*P)*.12))-distance(P,uFront.xyz);} // metres inside the front
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy); vec3 r=vec3((v*2.-1.)*uView,-1.); float s=dot(r,uN),z0=texelFetch(z,at,0).r,edge=1e4; vec3 c=texelFetch(a,at,0).rgb; gl_FragDepth=z0; bool runs=uFront.w>0.;
  if(runs)edge=within(r*metres(z0));
  if(s<0.){
    vec3 q=r-2.*s*uN; q/=max(-q.z,.05); vec2 w=q.xy/uView*.5+.5; w=1.-abs(1.-mod(w,2.)); // past the edge of the picture there is one more mirror
    vec3 P=vec3((w*2.-1.)*uView,-1.)*metres(texture2D(z,w).r); P-=2.*dot(P,uN)*uN; float m=clamp(-P.z,uClip.x*1.01,uClip.y*.999),e=runs?within(P):1.; bool here=e>0.,free=runs&&edge<0.;
    if(here?!free||m<metres(z0):!free){c=texture2D(a,w).rgb; edge=e; gl_FragDepth=(uClip.y-uClip.x*uClip.y/m)/(uClip.y-uClip.x);}
  }
  if(runs){float k=exp(-abs(edge)/(.25+uFront.w*.035)); c=c*(1.+2.2*k)+uSunColor*.03*k*k;} // it is light that finds the lines
  gl_FragColor=vec4(c,1.);
}`})
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), stage = new THREE.Group(), apart = [], object = new THREE.Group()
  quad.frustumCulled = false; quad.renderOrder = -1e6; stage.matrixWorldAutoUpdate = false
  ctx.aside?.(ctx.late, bare, [material]) // the shader and the picture are there before the first temple
  const right = new V(), at = new V(), look = new V(), tmp = new V()
  let phrase = null, beats = 0, last = 0, left = 0, reach = 0, side = 1, turn = 0, quick = false
  const temple = water.temple = {
    on: false, state: "away", k: 0, normal: new V(1, 0, 0), stands: 0, // on: the picture is mirrored. k: how far the front has come, 0..1. normal: level, into the half that is kept. stands: phrases since it came
    asked: 0, call() { temple.asked = 90 }, // on the next phrase that is free; the portal lets it go first, for so many seconds
    draw(scene, forget) { // stands in for the drawing of the sea
      apart.length = 0; for (const o of scene.children) if (o.visible && (o.userData.lead || o.userData.once)) { apart.push(o); o.visible = false }
      const to = renderer.getRenderTarget(); try { bare.scissorTest = false; bare.scissor.set(0, 0, bare.width, bare.height); renderer.setRenderTarget(bare); renderer.clear(); renderer.render(scene, camera); forget?.(bare) } finally { for (const o of apart) o.visible = true; renderer.setRenderTarget(to) }
      const e = camera.projectionMatrix.elements; u.uView.value.set(1 / e[0], 1 / e[5]); u.uClip.value.set(camera.near, camera.far); u.uN.value.copy(temple.normal).transformDirection(camera.matrixWorldInverse); u.uEyeM.value.setFromMatrix4(camera.matrixWorld); u.uEyeAt.value.setFromMatrixPosition(camera.matrixWorld)
      tmp.copy(water.uniforms.uHeroPos.value).applyMatrix4(camera.matrixWorldInverse); u.uFront.value.set(tmp.x, tmp.y, tmp.z, temple.k < 1 ? reach : -1)
      stage.children = [quad, ...apart]; try { renderer.render(stage, camera) } finally { stage.children = []; apart.length = 0 }
    },
  }
  // One great change at a time: not in a dive, not with a frame, a drawing, a room or a game, and not while somebody steers or looks about.
  const free = t => !(water.free > .02 || water.looks || water.dive?.active || water.dive?.k > 0 || water.dive?.next > t && water.dive.next - t < 5 || water.portal && (water.portal.state !== "away" || water.portal.active || water.portal.drawing?.on) || water.plane?.active || water.door?.stage)
  const level = out => { camera.updateMatrixWorld(); const e = camera.matrixWorld.elements; return out.set(e[0], 0, e[2]).normalize() } // to the right, level
  const half = () => Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect)
  // The half that is kept is the one with more in it: where solid things are nearer.
  const fuller = P => { const e = camera.matrixWorld.elements, full = s => { let sum = 0; for (const far of [8, 16, 28, 44]) for (const up of [-.3, .1, .5]) { tmp.set(e[0], e[1], e[2]).multiplyScalar(s * far * .22).addScaledVector(at.set(e[4], e[5], e[6]), up * far * .5).addScaledVector(look.set(-e[8], -e[9], -e[10]), far).add(P); sum += 1 / (1 + Math.max(0, water.clear?.(tmp.x, tmp.y, tmp.z) ?? 60)) } return sum }; return full(1) >= full(-1) ? 1 : -1 }
  const go = state => { temple.state = state; left = BEATS; quick = false }
  return {
    object,
    step({t, dt, music, lead}) {
      const beat = music.beat || t - last > 1.6; if (beat) { last = t; beats++; if (left > 0) left-- } // where a song has no beat, a slow one is thought
      const now = water.song?.phrase ?? Math.floor(beats / 8), turned = phrase !== null && now !== phrase; phrase = now
      const may = free(t)
      if (temple.state === "away") {
        temple.asked = Math.max(0, temple.asked - dt); if (temple.asked && turned && may) { temple.asked = 0; temple.on = true; temple.k = temple.stands = 0; level(right); side = fuller(camera.position); turn = 0; go("comes") } else return
      } else if (!may && !quick) { temple.state = "goes"; quick = true } // the way is free at once
      else if (turned && temple.state === "stands" && ++temple.stands >= STANDS) go("goes")
      // No beat can be foretold, so none is: each one pushes, and between them the front creeps on, so that it never stands.
      const pushed = Math.min(1, .28 + .72 * (1 - left / BEATS) + (left ? Math.min(.14, (t - last) * .09) : 0)), to = temple.state === "goes" ? 1 - pushed : temple.state === "comes" ? pushed : 1
      if (quick) temple.k = Math.max(0, temple.k - dt / OPENS); else { const by = (to - temple.k) * (1 - Math.exp(-dt / (left ? .22 : .13))); temple.k += Math.abs(to - temple.k) < .01 ? to - temple.k : by }
      if (temple.state === "comes" && temple.k === 1) temple.state = "stands"
      if (temple.state === "goes" && temple.k === 0) { temple.state = "away"; temple.on = false; temple.k = 0; return }
      reach = 2 * Math.pow(FAR / 2, temple.k)
      // The mirror follows the look. A little more than half is kept, so that the mirrored half finds all it needs in the picture.
      const b = half() * .12, third = half() / 3 - b; level(tmp); const off = Math.atan2(right.x * tmp.z - right.z * tmp.x, right.x * tmp.x + right.z * tmp.z); let lo = 0, hi = 1; for (let n = 0; n < 24; n++) { const x = (lo + hi) / 2; if (third * x * (1 + dt * (1.2 + 6 * x * x) / (1 - x * x)) < Math.abs(off)) lo = x; else hi = x } const by = off - Math.sign(off) * third * lo // solved for where it ends, so it never oversteps
      const c = Math.cos(by), s = Math.sin(by); right.set(right.x * c - right.z * s, 0, right.x * s + right.z * c); const C = side * Math.cos(b), S = Math.sin(b); temple.normal.set(right.x * C + right.z * S, 0, right.z * C - right.x * S)
    },
    dispose() { own?.depthTexture.dispose(); own?.dispose(); material.dispose(); quad.geometry.dispose(); if (water.temple === temple) delete water.temple },
  }
}
