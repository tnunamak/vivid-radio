// THE TEMPLE. For a stretch of a song an upright mirror stands through the eye, and the sea falls into order: hanging trees become a hall, a feather a roof.
// A mirror that goes through the eye shows nothing the picture does not have already, so the finished sea is read a second time, with its true distances.
// The jellyfish, what it holds and the small lives (userData.lead, userData.once) are left out of that sea and drawn once, over it: single bodies in an
// ordered world. Its picture is the one the portal keeps (portal-pass.js); the two never run together.
//
// The music does it. On a phrase a front starts at the jellyfish, each beat pushes it further, and the fourth pushes it home: inside it stands the temple, outside the free
// sea, and of the two the nearer thing is seen. It goes the same way, back into the jellyfish. Whoever steers has the free sea at once.
// One mirror, and no more: half of the picture stays the true sea, and so it stays a place. Three that meet in the middle, or one more like still water, left a
// sixth or a quarter of it, repeated: a toy.
// Nobody moves the camera. The mirror follows the look, softly near the middle and quicker the further off it is, and never leaves the middle third.
import {sizePicture} from "./gpu-upload.js"
export const BEATS = 4, FAR = 260, STANDS = 3, OPENS = .35, REST = 5, MOST = 1.2, LEAST = .6, NEAR = 60, PHRASE = 13, LONGEST = 30 // beats that push the front, metres it goes, phrases it stays, seconds in which it opens for whoever steers, songs from one to the next, how much must stand near early in a song and at its end, and within how many metres, seconds after which a phrase is over without the song saying so, and after which it goes whatever the music does
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))

export function create(ctx) {
  const {THREE, water, renderer, post, camera} = ctx, V = THREE.Vector3, shared = water.portal?.picture, own = shared ? null : post.scene.clone(), bare = shared ?? own
  if (own) { own.depthTexture.source = new THREE.Source({width: own.width, height: own.height}) /* a clone shares the size of the first one */; post.fit((w, h) => sizePicture(own, w, h)) }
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
  const right = new V(), tmp = new V()
  let phrase = null, turnedAt = 0, stood = 0, last = 0, left = 0, reach = 0, side = 1, quick = false, song = null, since = 0
  const temple = water.temple = {
    on: false, state: "away", k: 0, normal: new V(1, 0, 0), stands: 0, full: 0, // on: the picture is mirrored. k: how far the front has come, 0..1. normal: level, into the half that is kept. stands: phrases since it came. full: how much stood near when it came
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
  // A portal that is open but neither entered nor in sight has no picture yet: it steps back (portal.js).
  const lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere()
  const held = p => { if (!p || p.state === "away") return !!(p?.active || p?.drawing?.on); if (p.state !== "open" || p.lead || p.cam || p.ink || p.drawing?.on) return true
    ball.center.set(p.x, p.y, p.z); ball.radius = p.radius * 1.9 + 11; return ball.center.distanceTo(camera.position) < ball.radius + 14 || lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(ball) }
  const free = t => !(water.match?.on || water.free > .02 || water.looks || water.dive?.active || water.dive?.k > 0 || held(water.portal) || water.plane?.active || water.door?.stage)
  const soon = t => [water.dive?.next, water.plane?.at].some(at => at > t && at - t < 24) // the next great change would cut it short
  const level = out => { camera.updateMatrixWorld(); const e = camera.matrixWorld.elements; return out.set(e[0], 0, e[2]).normalize() } // to the right, level
  const half = () => Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect)
  // How much stands round the jellyfish: each large thing by the share of the sky it takes from there. What comes into the picture in the next seconds counts
  // as much as what is in it: of 14 temples in seven seas the four pale ones had .55 or less, the others .61 or more, while the share of the picture that was covered told nothing.
  const found = [], halves = [0, 0]
  const around = () => {
    const p = water.uniforms.uHeroPos.value, e = camera.matrixWorld.elements, c = camera.position; found.length = 0; let n = water.places?.(p.x, p.y, p.z, NEAR, found) ?? 0; if (typeof n !== "number") n = found.length
    let sum = halves[0] = halves[1] = 0; for (let k = 0; k < n; k++) { const q = found[k], far = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), a = Math.min(1, (q.radius / Math.max(far, 1)) ** 2), x = q.x - c.x, y = q.y - c.y, z = q.z - c.z; sum += a; if (x * e[8] + y * e[9] + z * e[10] < q.radius) halves[x * e[0] + y * e[1] + z * e[2] > 0 ? 0 : 1] += a }
    return sum
  }
  // The journal's own wish: in a song that is not quiet, five songs after the last at the earliest, and only where great things stand near. It waits for that to the end of the song, and asks for less and less.
  const eligible = a => a.songs > 1 && a.ago("temple") >= REST && a.ago("drawn") > 0 && (water.heard?.intimacy ?? 0) < .3
  let waiting = false
  const timeLeft = t => (water.ends ?? Infinity) - t >= 24
  const ready = ctx.prepare?.(object, t => waiting ? 0 : temple.asked || water.almanac && eligible(water.almanac) && timeLeft(t) ? 1 : Infinity)
  const wished = t => { const a = water.almanac; if (!a) return false; if (a.songs !== song) { song = a.songs; since = t } return eligible(a) && t - since > 12 && timeLeft(t) }
  const go = state => { temple.state = state; left = BEATS; quick = false }
  return {
    object,
    step({t, dt, music, lead}) {
      // Nothing here waits for the music for ever: beats may stop, and the song's phrases with them. Then a slow beat and a long phrase are thought.
      if (music.beat || t - last > 1.6) { last = t; if (left > 0) left-- }
      const now = water.song?.phrase ?? 0, turned = phrase !== null && (now !== phrase || t - turnedAt > PHRASE); if (turned || phrase === null) turnedAt = t; phrase = now
      const may = free(t)
      if (temple.state === "away") {
        temple.asked = Math.max(0, temple.asked - dt)
        if (waiting && (ready() || !may || soon(t) || !temple.asked && !wished(t))) waiting = false
        if (!turned || !may || soon(t)) return
        waiting = false
        if (!wished(t) && !temple.asked) return
        temple.full = around(); if (!temple.asked && temple.full < MOST + (LEAST - MOST) * clamp((t - since) / Math.max(30, (water.ends ?? since + 180) - 24 - since))) return
        if (ready?.() === false) { waiting = true; return } // this phrase lacked only the mirror
        temple.asked = 0; temple.on = true; temple.k = temple.stands = 0; level(right); side = halves[0] >= halves[1] ? 1 : -1; go("comes")
      } else if (!may && !quick) { temple.state = "goes"; quick = true } // the way is free at once
      else if (temple.state === "stands" && (turned && ++temple.stands >= STANDS || t - stood > LONGEST)) go("goes")
      // No beat can be foretold, so none is: each one pushes, and between them the front creeps on, so that it never stands.
      const pushed = Math.min(1, .28 + .72 * (1 - left / BEATS) + (left ? Math.min(.14, (t - last) * .09) : 0)), to = temple.state === "goes" ? 1 - pushed : temple.state === "comes" ? pushed : 1
      if (quick) temple.k = Math.max(0, temple.k - dt / OPENS); else { const by = (to - temple.k) * (1 - Math.exp(-dt / (left ? .22 : .13))); temple.k += Math.abs(to - temple.k) < .01 ? to - temple.k : by }
      if (temple.state === "comes" && temple.k === 1) { temple.state = "stands"; stood = t; water.almanac?.note("temple") }
      if (temple.state === "goes" && temple.k === 0) { temple.state = "away"; temple.on = false; temple.k = 0; return }
      reach = 2 * Math.pow(FAR / 2, temple.k)
      // The mirror follows the look. A little more than half is kept, so that the mirrored half finds all it needs in the picture.
      const b = half() * .12, third = half() / 3 - b; level(tmp); const off = Math.atan2(right.x * tmp.z - right.z * tmp.x, right.x * tmp.x + right.z * tmp.z); let lo = 0, hi = 1; for (let n = 0; n < 24; n++) { const x = (lo + hi) / 2; if (third * x * (1 + dt * (1.2 + 6 * x * x) / (1 - x * x)) < Math.abs(off)) lo = x; else hi = x } const by = off - Math.sign(off) * third * lo // solved for where it ends, so it never oversteps
      const c = Math.cos(by), s = Math.sin(by); right.set(right.x * c - right.z * s, 0, right.x * s + right.z * c); const C = side * Math.cos(b), S = Math.sin(b); temple.normal.set(right.x * C + right.z * S, 0, right.z * C - right.x * S)
    },
    dispose() { own?.depthTexture.dispose(); own?.dispose(); material.dispose(); quad.geometry.dispose(); if (water.temple === temple) delete water.temple },
  }
}
