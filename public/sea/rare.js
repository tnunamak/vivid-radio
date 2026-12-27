// What the rare worlds after the drawing share: the last-pass head (depth, the dive's lens, hashes) and the
// controller that wishes, floods, turns its page on the phrases and waits for its own program. ink.js keeps
// its own, older copy untouched; glass.js and woven.js are built from this, so a fourth world is rows, a
// shader body and one line in portal.js.
import {gateGLSL} from "./portal-gate.js"
import {PAGE, REST, ODDS} from "./ink.js"
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
// p = "Glass" | "Woven" (uniforms uGlassPx...), s = "glass" | "woven" (shader names), extra = its own uniforms.
export const rareHead = (p, s, extra) => `
#define cameraPosition uEyeAt
uniform mat3 uEyeM; uniform vec3 uEyeAt; ${extra} uniform vec2 u${p}Px,u${p}Tick; uniform vec4 u${p}From,u${p}Page; uniform float u${p}World,u${p}Gate,u${p}All,u${p}Beat,u${p}Loud; uniform vec4 uBall,uHole; uniform sampler2D uShown; uniform vec3 uFallAt; uniform mat3 uFallM; uniform vec2 uFall;
${gateGLSL}
// Some dots leave before these reads and their neighbours do not, so every read says its level itself.
float ${s}Deep(vec2 w){return uLens.x*uLens.y/(uLens.y-textureLod(depth,w,0.).r*(uLens.y-uLens.x));}
int ${s[0]}shows; int ${s[0]}showing(){return uBall.w>.5?int(texelFetch(uShown,ivec2(gl_FragCoord.xy),0).a+.5):1;}
vec2 ${s[0]}bent(vec2 w){ if(${s[0]}shows<2)return w; vec2 k=vec2(u${p}Px.y/u${p}Px.x,1.),q=(w*2.-1.-uBall.xy)*k; if(${s[0]}shows<3)return q/k*.5+.5; q-=uHole.xy*k; float h=uHole.z,M=h/pow(1.+h*h*h*h,.25),r=min(length(q)/h,1.); return q/M*(1.-.2*r*r*r*r)/k*.5+.5; }
vec3 ${s}At(vec2 w,float z){return vec3((${s[0]}bent(w)*2.-1.)*uView*z,-z);}
float ${s[0]}h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z);}
vec3 ${s[0]}h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx);}
float ${s[0]}n3(vec3 p){vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(${s[0]}h(i),${s[0]}h(i+vec3(1,0,0)),f.x),mix(${s[0]}h(i+vec3(0,1,0)),${s[0]}h(i+vec3(1,1,0)),f.x),f.y),mix(mix(${s[0]}h(i+vec3(0,0,1)),${s[0]}h(i+vec3(1,0,1)),f.x),mix(${s[0]}h(i+vec3(0,1,1)),${s[0]}h(i+vec3(1,1,1)),f.x),f.y),f.z);}
// How wide a thing looks depends on how it cuts the form: measured along the form, all are equally wide.
float ${s}along(vec3 lean,vec3 n){float k=dot(lean,n); return sqrt(max(1.-k*k,.16));}
`
export function createRare(ctx, gate, {p, glsl, call, rows, salt, notes, extra, choose}) {
  const {THREE, water, post, camera, renderer} = ctx, V = THREE.Vector3, calm = ctx.reduced ? .3 : 1
  const u = {uEyeM: {value: new THREE.Matrix3()}, uEyeAt: {value: new V()}, [`u${p}Px`]: {value: new THREE.Vector2()}, [`u${p}Tick`]: {value: new THREE.Vector2()}, [`u${p}From`]: {value: new THREE.Vector4()}, [`u${p}Page`]: {value: new THREE.Vector4()},
    [`u${p}World`]: {value: 0}, [`u${p}Gate`]: {value: 0}, [`u${p}All`]: {value: 1}, [`u${p}Beat`]: {value: 0}, [`u${p}Loud`]: {value: .5}, uBall: {value: new THREE.Vector4()}, uHole: {value: new THREE.Vector4()}, uFallAt: {value: new V()}, uFallM: {value: new THREE.Matrix3()}, uFall: {value: new THREE.Vector2(1, 1)}, uShown: {value: null}, ...extra(THREE)}
  const made = post.another?.({glsl, call, uniforms: {...gate.uniforms, ...u}}); if (made) { post.fit((w, h) => u[`u${p}Px`].value.set(1 / w, 1 / h)); ctx.aside?.(ctx.late, post.scene, [made]) }
  if (made) made.onBeforeRender = () => {
    const f = post.fall; u.uBall.value.w = f ? 1 : 0; u.uShown.value = f?.shown ?? null; if (!f) return
    u.uBall.value.set(f.x, f.y, f.h0, 1); u.uHole.value.set(f.wx, f.wy, f.h1, 0); u.uFallAt.value.setFromMatrixPosition(f.eye.matrixWorld); u.uFallM.value.setFromMatrix4(f.eye.matrixWorld); u.uFall.value.set(1.9 / f.reach, 1e3 * Math.exp(-f.Z)) }
  let beats = null, page = 0
  const ctrl = {
    uniforms: u, material: made, paper: rows[0], pane: rows[0], world: 0, age: 0, run: 0, pages: 0,
    get on() { return ctrl.world === 1 || ctrl.run > 0 },
    get ready() { const pr = made && renderer?.properties?.get(made).currentProgram; return !pr || pr.isReady() },
    // One gate for every rare world (shared odds/rest via "drawn"); portal.js asks each and picks longest-unseen.
    wish(into) { const a = water.almanac; if (!made || !a || ctrl.on || a.songs < 2 || a.ago("drawn") < REST || a.ago("temple") < 1 || a.chance("drawn") > ODDS || into < 14 + 50 * a.chance("drawn at")) return null; return a.pick(rows, salt) },
    choose(row) { ctrl.paper = ctrl.pane = row; choose(u, row) },
    flood(at) { if (ctrl.run) return; ctrl.run = 1; u[`u${p}From`].value.set(at.x, at.y, at.z, 1); if (!ctrl.world) { water.almanac?.note("drawn"); for (const n of notes(ctrl)) water.almanac?.note(n) } },
    leapt() { if (ctrl.run) ctrl.land(); u[`u${p}Page`].value.w = 0 },
    land() { ctrl.world ^= 1; ctrl.run = ctrl.age = page = 0; u[`u${p}From`].value.w = 0; if (!ctrl.world) u[`u${p}Page`].value.w = 0 },
    step({dt, music, lead}, turned) {
      const heart = water.heart, pulse = heart?.pulse ?? music.hitKick
      u[`u${p}Beat`].value += (Math.max(pulse * .8, music.hitKick) * calm - u[`u${p}Beat`].value) * Math.min(1, dt * 14)
      u[`u${p}Loud`].value += (smooth(.35, .95, music.level) * calm - u[`u${p}Loud`].value) * Math.min(1, dt * 1.6)
      if (ctrl.run) { ctrl.run += dt * (5 + ctrl.run * .95); u[`u${p}From`].value.w = ctrl.run; if (ctrl.run > 420) ctrl.land() }
      if (ctrl.world) ctrl.age += dt
      if (heart && heart.count !== beats) { beats = heart.count; page++; u[`u${p}Tick`].value.x = beats % 1024 }
      const P = u[`u${p}Page`].value; if (P.w > 0) { P.w += dt * (24 + P.w * .5); if (P.w > 330) P.w = 0 } else if (ctrl.world && !ctrl.run && ctrl.age > 4 && (page >= PAGE || turned && page > 8)) { page = 0; u[`u${p}Tick`].value.y = ++ctrl.pages; P.set(lead.position.x, lead.position.y, lead.position.z, .5) }
    },
    draw(gated) {
      u[`u${p}World`].value = ctrl.world; u[`u${p}Gate`].value = gated ? 1 : 0; u.uEyeM.value.setFromMatrix4(camera.matrixWorld); u.uEyeAt.value.setFromMatrixPosition(camera.matrixWorld)
      if (made) post.drawing = gated || ctrl.on ? made : null
    },
    dispose() { if (made) { if (post.drawing === made) post.drawing = null; made.dispose() } },
  }
  return ctrl
}
