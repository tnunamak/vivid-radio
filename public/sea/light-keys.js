// The cinematographer: four hours in one world, and a soft key that finds whoever the picture is about.
//
//   Each medium has its own light: where it stands, what colour it throws, what colour its shade is, how soft its edges are.
//   A song's mixture of media mixes these, so the light travels as slowly as the medium turns.
//   water.stage names the subject. Light gathers round it and falls away gently over tens of metres. It never moves as a spot:
//   the old subject dims while the new one brightens, and the two always add up to one, so the picture does not pump.
//
//   seaSet(sun, sky, lit, p)      used by seaLight: the medium's own key and shade, and the stage
//   seaRim(N, V, p, thin, lit)    used by seaLight: light from behind along the lit edge, and through what is thin
//   seaStage(p)                   0..1, how much this place belongs to the subject. For parts that light themselves
export const KEYS = { // at = toward the light. tint works on the medium's own light. shade = what is left of the fill where the light is hidden
  night: {at: [.58, .78, .22], tint: [.74, .96, 1.22], shade: [.26, .36, .78], soft: .9, rim: [.62, 1.05, 1.35]}, // high and silver, ultramarine shade
  white: {at: [.12, .96, .24], tint: [1.10, 1.02, .90], shade: [.56, .54, .84], soft: 2.6, rim: [.25, .22, .20]},  // a bright overcast room, edges a hand wide
  gold: {at: [.82, .44, .36], tint: [1.22, .98, .62], shade: [.50, .24, .52], soft: .7, rim: [1.35, .80, .34]},     // the last hour: low, long shadows, plum shade
  violet: {at: [-.50, .72, .48], tint: [1.06, .80, 1.10], shade: [.22, .30, .86], soft: 1.3, rim: [.95, .42, 1.10]}, // from the other side: magenta light, electric blue shade
}
// Looking toward the light, and looking away from it: what the whole picture leans to
const SIDES = {night: [[.94, 1.03, 1.16], [.74, .78, 1.06]], white: [[1.04, 1.02, .97], [.95, .95, 1.03]], gold: [[1.18, 1.16, .74], [.95, .90, 1.10]], violet: [[1.12, .95, 1.06], [.76, .96, 1.18]]}
// A dark medium need not be blue. water.medium.dark holds the shares of the four darks a song may have, and night's numbers follow
const DARKS = [
  {tint: KEYS.night.tint, shade: KEYS.night.shade, rim: KEYS.night.rim, lit: SIDES.night[0], far: SIDES.night[1]},                                       // blue and jade
  {tint: [1.18, .90, .90], shade: [.52, .24, .48], rim: [1.38, .70, .40], lit: [1.17, .98, .90], far: [.93, .74, .97]},   // plum and ember
  {tint: [1.08, .90, 1.06], shade: [.34, .28, .60], rim: [1.32, .66, .84], lit: [1.13, .95, 1.01], far: [.84, .78, 1.03]}, // ink and rose
  {tint: [1.05, 1.07, .80], shade: [.28, .40, .38], rim: [1.18, 1.05, .44], lit: [1.08, 1.07, .82], far: [.82, .95, .88]}, // moss and gold
]
const NIGHT = {...KEYS.night, tint: [0, 0, 0], shade: [0, 0, 0], rim: [0, 0, 0]}, NIGHT_SIDES = [[0, 0, 0], [0, 0, 0]]
function mixNight(dark) { const w = dark ?? [1, 0, 0, 0]; for (const [to, name] of [[NIGHT.tint, "tint"], [NIGHT.shade, "shade"], [NIGHT.rim, "rim"], [NIGHT_SIDES[0], "lit"], [NIGHT_SIDES[1], "far"]]) for (let c = 0; c < 3; c++) { to[c] = 0; for (let i = 0; i < 4; i++) to[c] += DARKS[i][name][c] * w[i] } }
const NAMES = Object.keys(KEYS), SLOTS = 3, DEPTH = .62 // how much of its shade colour a shadow keeps: with all of it, one arch over another hardly showed
export const STUB = `void seaSet(inout mediump vec3 sun,inout mediump vec3 sky,mediump float lit,vec3 p){sky*=mix(mix(vec3(.36,.38,.60),vec3(.46,.44,.70),uPale),vec3(1.),lit);}
struct Lit{vec3 plain,rich,wet,glow; float ink,sung;}; // see seaLit
Lit seaRim(vec3 N,vec3 V,vec3 p,float thin,float lit){return Lit(vec3(0.),vec3(0.),vec3(0.),vec3(0.),0.,0.);}
float seaStage(vec3 p){return 1.;}
`
export function createKeys({THREE, water}) {
  const V = () => new THREE.Vector3(), slots = Array.from({length: SLOTS}, () => new THREE.Vector4(0, 0, 0, 1)), weight = new THREE.Vector3(1, 0, 0)
  const own = {uKeyTint: {value: V().set(1, 1, 1)}, uKeyShade: {value: V()}, uKeyRim: {value: V()}, uKeySoft: {value: 1}, uKeyOn: {value: 1}, uSideLit: {value: V()}, uSideDark: {value: V()}, uKeyPale: {value: 0}, uKeyPlace: {value: slots}, uKeyShare: {value: weight}, uFireAt: {value: new THREE.Vector4(0, 60, -60, 12)}, uFireCol: {value: V()}, uFireHue: {value: V().set(1, 1, 1)}, uFireWave: {value: 0}}
  Object.assign(water.uniforms, own)
  const plain = water.uniforms.uSun.value.clone(), at = V(), state = {on: true, now: 0, key: null}
  const glsl = /* glsl */`
uniform vec3 uKeyTint,uKeyShade,uKeyRim,uKeyShare,uFireCol; uniform vec4 uFireAt; uniform float uKeyOn,uFireWave; uniform vec4 uKeyPlace[${SLOTS}];
mediump float seaStage(vec3 p){ // whole inside the subject, then a long slope: a pool of day, not a lamp
  mediump float k=0.; for(int i=0;i<${SLOTS};i++){float r=uKeyPlace[i].w,d=distance(p,uKeyPlace[i].xyz); k+=uKeyShare[i]*smoothstep(r*2.4+34.,r*1.05+3.,d);} return k;}
mediump float staged=1.; // seaSet asks where the stage is, and seaRim, right after it, takes the same answer
void seaSet(inout mediump vec3 sun,inout mediump vec3 sky,mediump float lit,vec3 p){
  if(uKeyOn<.5){sky*=mix(mix(vec3(.36,.38,.60),vec3(.46,.44,.70),uPale),vec3(1.),lit);return;}
  mediump float k=staged=seaStage(p),rest=mix(1.,.86,uPale); sun*=uKeyTint*mix(.88*rest,1.14,k); sky*=mix(uKeyShade,vec3(1.),lit)*mix(mix(.88,.97,uPale),1.02,k);
}
struct Lit{mediump vec3 plain,rich,wet,glow; mediump float ink,sung;}; // see seaLit in water.js
Lit seaRim(vec3 N,vec3 V,vec3 p,mediump float thin,mediump float lit){ // from behind, on the side the light already stands, so it belongs to the same source
  if(uKeyOn<.5) return Lit(vec3(0.),vec3(0.),vec3(0.),vec3(0.),0.,0.);
  vec3 l=uFireAt.xyz-p; float d=length(l); l/=max(d,.01); float n=clamp(1.-abs(dot(N,V)),0.,1.),f=dot(N,l),through=max(-dot(V,l)*.5+.5,0.),reach=1./(1.+pow(d/(uFireAt.w*6.),2.)); // the burning body: rims, front and glow through
  reach*=1.+2.1*smoothstep(uFireWave,uFireWave*.45-1.,d); // the burst runs outward from it
  mediump vec3 fire=uFireCol*reach*mix(.55,1.,lit); mediump float skirt=pow(n,2.4)*smoothstep(-.35,.45,f)*(.5+2.2*through),body=smoothstep(-.25,1.,f)*.55+.75*skirt+thin*through*through*.45;
  float k=staged; vec3 b=uSun-V*1.15; b/=max(length(b),.2);
  float edge=n*n*smoothstep(.05,.85,dot(N,b)),toward=max(-dot(V,uSun)*.5+.5,0.);
  mediump vec3 rim=uKeyRim*(.25+.75*k)*mix(.45,1.,lit);
  return Lit(fire*body+rim*edge*.92,rim*thin*(.02+.20*toward*toward),fire*.10*(1.-uPale)*skirt+rim*edge*.069,vec3(0.),0.,0.);
}
`
  // The same hour laid over the whole finished picture, so what paints its own light, and the far, stand in it too.
  const screen = /* glsl */`uniform vec3 uSun,uEye,uKeyRim,uKeyShare,uSideLit,uSideDark,uFireHue; uniform vec4 uFireAt; uniform float uKeyOn,uKeyPale,uFireWave; uniform vec4 uKeyPlace[${SLOTS}];
vec3 seaHour(vec3 ray,float z){
  if(uKeyOn<.5) return vec3(1.); vec3 p=uEye+ray*min(z,140.); float k=0.;
  for(int i=0;i<${SLOTS};i++){float r=uKeyPlace[i].w,d=distance(p,uKeyPlace[i].xyz); k+=uKeyShare[i]*smoothstep(r*2.6+38.,r*1.1+4.,d);}
  vec3 e=normalize(ray),l=uFireAt.xyz-uEye; float side=smoothstep(-.75,.85,dot(e,uSun)),a=max(dot(e,normalize(l)),0.),g=a*a*a*smoothstep(25.,110.,z); // the far takes the fire's colour round it
  float w=smoothstep(uFireWave,uFireWave*.4-1.,distance(p,uFireAt.xyz)); // and the burst carries it on
  return mix(vec3(1.),uFireHue,min(g*g*.75+g*.25+w*.32,1.))*mix(uSideDark,uSideLit,side)*mix(mix(.91,.98,uKeyPale),1.08,k);
}
`
  const toward = V(), aim = V().set(0, 1, 0); let lit = 0, begun = false, beyond = 0
  const ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }, spot = V(), to = V()
  return {
    own, glsl, state, screen,
    /** How bright seaHour makes what stands so far off in this direction (ray: its part along the eye is 1), without what does not depend on how far. For whoever shows a thing at another distance than its own. */
    hour(eye, ray, z) {
      if (own.uKeyOn.value < .5) return 1; spot.copy(ray).multiplyScalar(Math.min(z, 140)).add(eye); let k = 0; for (let i = 0; i < SLOTS; i++) { const r = slots[i].w; k += weight.getComponent(i) * ramp(r * 2.6 + 38, r * 1.1 + 4, spot.distanceTo(slots[i])) }
      const at = own.uFireAt.value, hue = own.uFireHue.value, wave = own.uFireWave.value, a = Math.max(0, to.set(at.x, at.y, at.z).sub(eye).normalize().dot(ray) / ray.length()), g = a * a * a * ramp(25, 110, z), w = ramp(wave, wave * .4 - 1, spot.distanceTo(at)), m = Math.min(1, g * g * .75 + g * .25 + w * .32)
      return (1 + (.2126 * hue.x + .7152 * hue.y + .0722 * hue.z - 1) * m) * (.91 + .07 * own.uKeyPale.value + (.17 - .07 * own.uKeyPale.value) * k)
    },
    fire(dt) { // the main light leans toward the body, slowly; its colour goes on everything near it
      const s = water.sun; if (!s) return; const u = water.uniforms, level = state.on ? s.level ?? 0 : 0, pale = water.medium.pale, k = begun ? 1 - Math.exp(-dt / 2.5) : 1
      toward.set(s.x, s.y, s.z).sub(u.uHeroPos.value).normalize(); if (level > 0) begun = true
      aim.lerp(toward, k); lit += (level - lit) * k; beyond += ((s.seen === false ? 1 : 0) - beyond) * k // when it stands outside the picture its light must do all the telling
      const c = own.uFireCol.value.set(s.r, s.g, s.b), most = Math.max(s.r, s.g, s.b, .01); own.uFireHue.value.copy(c).multiplyScalar(1.35 / most).addScalar(.35).lerp(toward.set(1, 1, 1), 1 - Math.min(1, level * (.75 - .25 * pale) * (1 + .3 * beyond))); c.multiplyScalar(level * (.95 - .25 * pale) * (1 + .6 * beyond))
      own.uFireAt.value.set(s.x, s.y, s.z, Math.max(s.radius * .8, 11, u.uHeroPos.value.distanceTo(own.uFireAt.value) / 6.5)); own.uFireWave.value = Math.max(s.radius, 14) * 13 * (water.burst ?? 0)
      const sun = u.uSun.value; if (state.on) { sun.addScaledVector(aim, .85 * lit); sun.y = Math.max(sun.y, .25); sun.normalize() }
    },
    step(dt) {
      const m = water.medium, stage = water.stage, tint = own.uKeyTint.value.set(0, 0, 0), shade = own.uKeyShade.value.set(0, 0, 0), rim = own.uKeyRim.value.set(0, 0, 0), a = own.uSideLit.value.set(0, 0, 0), b = own.uSideDark.value.set(0, 0, 0)
      let soft = 0; at.set(0, 0, 0); mixNight(m.dark); const share = water.plane?.light ?? m // while one goes through a skin into other water, geometry-plane.js says how far the light has come along
      for (const n of NAMES) { const w = share[n], k = n === "night" ? NIGHT : KEYS[n]; at.x += k.at[0] * w; at.y += k.at[1] * w; at.z += k.at[2] * w; soft += k.soft * w
        tint.x += k.tint[0] * w; tint.y += k.tint[1] * w; tint.z += k.tint[2] * w; shade.x += k.shade[0] * w; shade.y += k.shade[1] * w; shade.z += k.shade[2] * w; rim.x += k.rim[0] * w; rim.y += k.rim[1] * w; rim.z += k.rim[2] * w }
      for (const n of NAMES) { const w = share[n], [lit, dark] = n === "night" ? NIGHT_SIDES : SIDES[n]; a.x += lit[0] * w; a.y += lit[1] * w; a.z += lit[2] * w; b.x += dark[0] * w; b.y += dark[1] * w; b.z += dark[2] * w }
      shade.multiplyScalar(DEPTH); own.uKeyPale.value = m.pale
      own.uKeySoft.value = state.on ? soft : 1; own.uKeyOn.value = +state.on
      water.uniforms.uSun.value.copy(state.on ? at.normalize() : plain)
      if (!stage) return
      const lead = stage.focus === "lead", s = lead ? water.uniforms.uHeroPos.value : stage, r = lead ? 7 : Math.max(stage.radius, 3), name = lead ? "lead" : stage.focus + stage.id, first = state.key === null
      if (name !== state.key) { // the place that shows least takes the new subject, once it has gone dark
        let least = -1; for (let i = 0; i < SLOTS; i++) if ((first || i !== state.now) && (least < 0 || weight.getComponent(i) < weight.getComponent(least))) least = i
        if (first || weight.getComponent(least) < .02) { state.key = name; state.now = least; slots[least].set(s.x, s.y, s.z, r); if (first) weight.set(0, 0, 0).setComponent(least, 1) } }
      if (name === state.key) slots[state.now].set(s.x, s.y, s.z, slots[state.now].w + (r - slots[state.now].w) * (1 - Math.exp(-dt / 1.5)))
      const turn = 1 - Math.exp(-dt / 1.4); for (let i = 0; i < SLOTS; i++) weight.setComponent(i, weight.getComponent(i) + ((i === state.now ? 1 : 0) - weight.getComponent(i)) * turn)
    },
  }
}
