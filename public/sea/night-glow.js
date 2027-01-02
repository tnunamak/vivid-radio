// A light can add to the dark. On a pale sea it has to be painted: its own colour, deeper and richer, and in the middle a small core brighter than the water.
// Linear RGB, all inputs 0..1. The output goes over the water with ONE, ONE_MINUS_SRC_ALPHA.
// These are little fragments of a world's own shader, not programs of their own.
export const GLOW_GLSL = /* glsl */`
vec4 nightLight(vec3 colour,float amount,vec4 water,float hold){
  float a=hold*amount; // .85*a^4 is the core: a veil has hardly any
  return mix(vec4(min(amount*colour,1.-water.rgb),0.),a*vec4(mix(colour*(.33+.67*colour),vec3(1.),.85*a*a*a*a),1.),water.a);
}
vec4 nightGlow(vec3 colour,float amount,vec4 water){return nightLight(colour,amount,water,1.);}
vec4 nightVeil(vec3 colour,float amount,vec4 water){return nightLight(colour,amount,water,.65);}
vec4 nightWater(vec3 water){return vec4(water,smoothstep(.05,.65,max(water.r,max(water.g,water.b))));}
vec4 nightGlow(vec3 colour,float amount,vec3 water){return nightGlow(colour,amount,nightWater(water));}
vec4 nightVeil(vec3 colour,float amount,vec3 water){return nightVeil(colour,amount,nightWater(water));}
`

// When the world has no water colour, paint rather than add: safe over any water, though not as bright in the dark.
export const GLOW_WATER = Object.freeze([.65,.65,.65])
const pale = water => { const t = Math.min(1, Math.max(0, (Math.max(water[0],water[1],water[2])-.05)/.60)); return t*t*(3-2*t) }
// Fill a uniform once per step; its fourth channel saves the smoothstep at every dot.
export const glowWater = (water = GLOW_WATER, out = [0,0,0,0]) => {
  out[0]=water[0]; out[1]=water[1]; out[2]=water[2]; out[3]=pale(water); return out
}
const light = (colour, amount, water, hold, out) => {
  const k = water.length === 4 ? water[3] : pale(water), a = hold*amount, core = .85*a**4
  for(let i=0;i<3;i++){ const c=colour[i], ring=c*(.33+.67*c); out[i]=(1-k)*Math.min(amount*c,1-water[i])+k*a*(ring+(1-ring)*core) }
  out[3]=a*k
  return out
}
export const glow = (colour, amount, water = GLOW_WATER, out = [0,0,0,0]) => light(colour,amount,water,1,out)
export const veil = (colour, amount, water = GLOW_WATER, out = [0,0,0,0]) => light(colour,amount,water,.65,out)
