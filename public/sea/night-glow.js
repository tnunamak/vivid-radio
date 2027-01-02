// A light can add to the dark, but on a pale sea it has to be painted in its own colour.
// Linear RGB, all inputs 0..1. The output goes over the water with ONE, ONE_MINUS_SRC_ALPHA.
// These are little fragments of a world's own shader, not programs of their own.
export const GLOW_GLSL = /* glsl */`
vec4 nightLight(vec3 colour,float amount,vec4 water,float hold){
  vec3 e=amount*colour;
  return mix(vec4(min(e,1.-water.rgb),0.),hold*vec4(e*.68,amount),water.a);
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
  const k = water.length === 4 ? water[3] : pale(water)
  for(let i=0;i<3;i++)out[i]=(1-k)*Math.min(amount*colour[i],1-water[i])+k*hold*amount*colour[i]*.68
  out[3]=amount*k*hold
  return out
}
export const glow = (colour, amount, water = GLOW_WATER, out = [0,0,0,0]) => light(colour,amount,water,1,out)
export const veil = (colour, amount, water = GLOW_WATER, out = [0,0,0,0]) => light(colour,amount,water,.65,out)
