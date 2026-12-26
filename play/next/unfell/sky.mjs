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
// The two sides of the sea open onto a different patch of sky with
// every fall. Wind sets the lean of the curtains, swell the headlands.
uniform vec4 climate;
uniform vec4 coastline;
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
vec3 curtains(vec2 at,float mist) {
  float focus=coastline.x;
  float direction=climate.x;
  float slope=.48*direction;
  float x=at.x-slope*(at.y-279.)+.00076*direction*sq(at.y-279.);
  x+=.18*direction*(at.x-focus)*(at.y-220.)/180.;
  vec2 wave=noise2(key*11.+vec2(x*.009,.45));
  vec2 edge=noise2(key*7.+vec2(x*.026,.3));
  float h=climate.z+direction*(at.x-189.)*.33+119.*(wave.y-.5)+28.*(edge.x-.5);
  float y=(h-at.y)/103.;
  float fine=noise(vec2(x*.097,31.)+key);
  float silk=noise(vec2(x*.36,14.)+key);
  float column=.33+.38*edge.y+.49*sq(fine)+.21*silk;
  float span=soft((x-coastline.x)/159.);
  float veil=smoothstep(-.24,.22,y)*soft(y*1.36);
  float border=soft(y*14.)*(.28+.42*edge.y);
  float height=smoothstep(-.38,.61,y);
  vec3 base=mix(vec3(.048,.29,.206),vec3(.128,.081,.237),height);
  float light=climate.w*span*(.25+.75*wave.x)*column*(.64+.62*mist);
  return base*(veil+border*.53)*light+vec3(.052,.14,.062)*light*soft(y*4.);
}
float crag(float base,float high,float scale,float seed) {
  vec2 q=vec2(at.x/scale,seed)+key;
  float f=1.-abs(2.*noise(q)-1.);
  f+=.53*noise(2.8*q)+.25*noise(6.2*q)+.15*noise(16.*q)+.052*noise(49.*q);
  float channel=(at.x-coastline.x)/coastline.y;
  float edge=pow(sat(abs(channel)),1.38);
  float teeth=pow(sat(f-.23),1.39)*.56+sat(f-.42)*.38;
  float bend=.5+.5*sin(at.x*.026+seed+key.x);
  float islet=pow(sat(bend+.18*noise(q*2.7)-.18),3.);
  float coast=edge*mix(.39*f,teeth,coastline.z)+.19*islet;
  float spire=smoothstep(.12,.62,teeth)*sq(bend)*edge;
  coast+=spire*coastline.z*(.26+.28*noise(q*1.4));
  return smoothstep(-1.,1.,at.y-base+high*coast);
}
void main() {
  vec2 p=at+key*31.;
  float tilt=climate.x*.74;
  vec2 q=vec2(at.x-tilt*at.y,at.y+.6*tilt*at.x);
  vec2 wind=billow(q*vec2(.0087,.0046)+key);
  vec2 fog=billow((q+wind*156.)*vec2(.015,.006)-key);
  float cloud=wind.x*.62+fog.x*.38;
  float air=smoothstep(0.,650.,at.y);
  float depth=smoothstep(0.,1.,cloud);
  float beam=soft((at.x-coastline.x+(at.y-490.)*tilt+(wind.y-.5)*168.)/159.);
  float veil=pow(sat(.62*wind.y+.75*fog.y-.14),2.);
  float light=beam*(.26+.74*depth);
  vec3 c=mix(vec3(.006,.019,.048),vec3(.022,.142,.175),air);
  c+=vec3(.024,.131,.15)*light;
  c+=mix(vec3(.084,.045,.132),vec3(.033,.175,.171),air)*veil*(.38+beam);
  c*=.72+.54*depth;
  c+=vec3(.015,.04,.044)*noise(p*.04);
  c+=vec3(.013,.025,.03)*noise(p*.096);
  float horizon=soft((at.y-608.+(fog.x-.5)*32.)/(56.+climate.y*22.));
  if(climate.w>.025) c+=curtains(at,cloud);
  c+=vec3(.039,.087,.078)*soft((at.x-coastline.x)/81.)*horizon*(.78+.62*wind.x);
  c+=vec3(.107,.215,.183)*horizon*(.64+fog.y*.57);
  vec3 stars=flecks(p,19.,.24)+.63*flecks(p.yx+21.,9.,.14)+.34*flecks(p*1.35+77.,7.,.085);
  c+=stars*(1.-smoothstep(168.,535.,at.y))*(1.24-.74*depth);
  float far=crag(612.,coastline.w*1.26,42.+32.*coastline.z,7.);
  float near=crag(627.,coastline.w*.83,33.+17.*coastline.z,22.);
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
  const sky = target(gl), scenery = program(gl, screen, distance, "sky 1"), scatter = program(gl, screen, mist, "sky 2");
  let previous;
  return { texture: sky.texture, prepare(w, h, across, world, key) {
    const resized = sky.begin(w, h);
    if (!resized && previous === world) return;
    previous = world;
    const u = scenery.use();
    gl.uniform1f(u.across, across);
    gl.uniform2f(u.key, key[0], key[1]);
    const wind = world.wind / 223, swell = (1 + world.swell) / 2;
    gl.uniform4f(u.climate, wind, world.swell, 110 + key[0] * 2.7, Math.max(0, (key[1] - 33) / 47));
    gl.uniform4f(u.coastline, 72 + 2.6 * key[1], 113 + 1.35 * key[0], swell, 34 + 125 * swell);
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
