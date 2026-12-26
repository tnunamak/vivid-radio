import { SEA } from "./fall.mjs";
import { random } from "../../kit/run.mjs";
import { optics, program, sample, screen, target } from "./gl.mjs";

// A small periodic lattice feeds the clouds, the chop and the skin of
// the bells. Interpolate the values on the GPU, not in the rules.
export function lattice(gl) {
  const r = random(107);
  const pixels = new Uint8Array(256 * 256 * 2);
  for (let i = 0; i < pixels.length; i++) pixels[i] = r.int(256);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 256, 256, 0, gl.RG, gl.UNSIGNED_BYTE, pixels);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

export const weather = `
uniform sampler2D lattice;
vec2 noise2(vec2 p) {
  vec2 f=fract(p);
  return texture(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rg;
}
float noise(vec2 p) {return noise2(p).x;}
`;

const distance = optics + weather + `
in vec2 uv, at;
uniform vec2 key;
out vec4 pixel;
vec2 billow(vec2 p) {
  const mat2 stepUp=mat2(1.72,1.22,-1.22,1.72);
  vec2 f=noise2(p)*.52;
  p=stepUp*p+14.; f+=noise2(p)*.26;
  p=stepUp*p+5.; f+=noise2(p)*.13;
  p=stepUp*p; f+=noise2(p)*.06;
  p=stepUp*p; f+=noise2(p)*.03;
  return f;
}
vec3 flecks(vec2 p,float spacing,float density) {
  vec2 cell=floor(p/spacing);
  vec2 r=texture(lattice,(cell+.5)/256.).xy;
  vec2 q=(fract(p/spacing)-(.1+.8*r))*spacing;
  vec2 z=texture(lattice,(cell.yx+22.5)/256.).xy;
  float peak=step(z.r,density)*(.12+.86*z.g*z.g*z.g);
  float d2=dot(q,q);
  float dotLight=exp2(-d2*(4.-3.*z.g))+.08*exp2(-.103*d2);
  float rays=.24*soft(q.x*5.)*soft(q.y*.8)+.13*soft(q.y*6.)*soft(q.x*.7);
  return peak*(dotLight+z.g*rays)*mix(vec3(.38,.76,.93),vec3(1.,.8,.52),r.x);
}
float crag(float base,float high,float scale,float seed) {
  vec2 q=vec2(at.x/scale,seed)+key;
  float f=1.-abs(2.*noise(q)-1.);
  f+=.53*noise(2.8*q)+.25*noise(6.2*q)+.15*noise(16.*q)+.052*noise(49.*q);
  float edge=pow(sat(abs(at.x-200.)/216.),1.42);
  return smoothstep(-1.,1.,at.y-base+high*edge*(f-.33));
}
void main() {
  vec2 p=at+key*31.;
  vec2 q=vec2(at.x-.44*at.y,at.y+.32*at.x);
  vec2 wind=billow(q*vec2(.0087,.0046)+key);
  vec2 fog=billow((q+wind*156.)*vec2(.015,.006)-key);
  float cloud=wind.x*.62+fog.x*.38;
  float air=smoothstep(0.,650.,at.y);
  float depth=smoothstep(0.,1.,cloud);
  float beam=soft((at.x-272.+at.y*.41+(wind.y-.5)*140.)/143.);
  float veil=pow(sat(.62*wind.y+.75*fog.y-.14),2.);
  float light=beam*(.26+.74*depth);
  vec3 c=mix(vec3(.006,.019,.048),vec3(.022,.142,.175),air);
  c+=vec3(.024,.131,.15)*light;
  c+=mix(vec3(.084,.045,.132),vec3(.033,.175,.171),air)*veil*(.38+beam);
  c*=.72+.54*depth;
  c+=vec3(.015,.04,.044)*noise(p*.04);
  c+=vec3(.013,.025,.03)*noise(p*.096);
  float horizon=soft((at.y-608.+(fog.x-.5)*32.)/58.);
  c+=vec3(.107,.215,.183)*horizon*(.64+fog.y*.57);
  vec3 stars=flecks(p,19.,.24)+.63*flecks(p.yx+21.,9.,.14)+.34*flecks(p*1.35+77.,7.,.085);
  c+=stars*(1.-smoothstep(168.,535.,at.y))*(1.24-.74*depth);
  float far=crag(608.,76.,57.,7.);
  float near=crag(621.,63.,41.,22.);
  c=mix(c,vec3(.034,.123,.145)+.07*horizon+.042*cloud,far*.74);
  c=mix(c,vec3(.011,.066,.085)+.055*horizon+.023*cloud,near*.9);
  c+=vec3(.054,.09,.08)*soft((at.y-613.)/13.);
  c*=1.-.45*smoothstep(132.,333.,abs(at.x-200.));
  pixel=vec4(c+grain(gl_FragCoord.xy)*.011, .24+.75*depth);
}`;

const mist = optics + `
in vec2 uv, at;
uniform sampler2D sky, glow;
out vec4 pixel;
void main() {
  // Leave transparent water in the scene. Below the surface the
  // ribbon can now be read back through the waves in the same pass.
  if(at.y>=${SEA}.){pixel=vec4(0.);return;}
  vec4 base=texture(sky,uv);
  vec3 illumination=texture(glow,uv).rgb;
  vec3 c=base.rgb+illumination*(.27+.68*base.a);
  pixel=vec4(c,1.);
}`;

// The high-frequency sky is painted once per new moment. Only the light
// in the mist needs to be swept across the whole picture on each drag.
export function atmosphere(gl, noise) {
  const sky = target(gl), scenery = program(gl, screen, distance), scatter = program(gl, screen, mist);
  let previous;
  return { texture: sky.texture, prepare(w, h, across, world, key) {
    const resized = sky.begin(w, h);
    if (!resized && previous === world) return;
    previous = world;
    const u = scenery.use();
    gl.uniform1f(u.across, across);
    gl.uniform2f(u.key, key[0], key[1]);
    sample(gl, 0, noise, u.lattice);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }, draw(across, light) {
    const u = scatter.use();
    gl.uniform1f(u.across, across);
    sample(gl, 0, sky.texture, u.sky);
    sample(gl, 1, light, u.glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } };
}
