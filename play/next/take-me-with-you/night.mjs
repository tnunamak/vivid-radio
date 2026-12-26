import { program } from "./ink.mjs";

// One sheet of random ink for all the washes. It tiles, including between
// the last texel and the first. Interpolation takes place on the GPU.
export function paper(gl) {
  const pixels = new Uint8Array(256 * 256 * 2);
  let v = 7399577;
  for (let i = 0; i < pixels.length; i++) {
    v ^= v << 13; v ^= v >>> 17; v ^= v << 5;
    pixels[i] = v & 255;
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 256, 256, 0, gl.RG, gl.UNSIGNED_BYTE, pixels);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return texture;
}

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
  uv=vec2(p.x,1.-p.y);
}`;

// A warm slit above the far sea. Ground pigment follows long currents rather
// than the camera. Only the finest grain belongs to the glass.
const fragment = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 moon;
uniform vec4 place; // horizon, climb, longitude, altitude
uniform vec4 light; // clock, phase, splash, opening of the moon
uniform sampler2D paper;
in vec2 uv;
out vec4 colour;
vec2 grain(vec2 p) { return texture(paper,p/256.).rg; }
vec2 wash(vec2 p) {
  vec2 a=fract(p);
  return grain(floor(p)+a*a*(3.-2.*a)+.5);
}
vec3 lunar(vec2 z,float r,float edge,float grit) {
  // A fissured field beneath the soft white face of the moon.
  vec2 offset=wash(z*3.7+vec2(11.,93.))-.5;
  vec2 p=z*6.+offset*1.65;
  float maria=wash(p).r*.62+wash(p*2.45).g*.24+wash(p*6.4).r*.14;
  float broken=smoothstep(.50,.54,maria+grit*.02)*.3+smoothstep(.61,.63,maria)*.34+smoothstep(.75,.78,maria)*.17;
  float limb=smoothstep(.61,1.,r)*(.47+.32*z.y);
  float film=.5+.5*z.y+limb*.64;
  vec3 face=mix(vec3(1.,.989,.787),vec3(1.,.808,.327),film*.75);
  face-=vec3(.02,.065,.115)*broken*(.45+film);
  face+=vec3(.04,.095,.074)*(1.-smoothstep(.0,.016,abs(r-.981)));
  face+=vec3(.023,.04,.028)*smoothstep(.5,.52,fract(z.y*73.+.18*offset.x))*limb;
  return face+edge*vec3(.09,.16,.23);
}
void main() {
  vec2 x=uv*size, d=x-moon.xy;
  float t=light.x, sky=place.y, seed=light.y;
  float h=x.y/place.x, low=smoothstep(.03,1.,h);
  float r=length(d)/moon.z, rim=abs(length(d)-moon.z);
  vec2 fibre=grain(x*.95);
  float grit=grain(gl_FragCoord.xy*.5).r-.5;
  vec2 p=vec2(x.x+place.z*7.,x.y-place.w*1.2)/400.;
  p.x+=seed*17.+t*.004;
  vec2 drift=wash(p*vec2(2.3,3.6));
  vec2 arc=p*vec2(2.9,9.)+drift*.7;
  arc.y+=.9*sin(p.x*3.6+seed*3.)+.4*sin(p.x*2.1-p.y*1.7);
  vec2 broad=wash(arc);
  vec2 small=wash(arc*2.73+.46*broad);
  float cloud=.44*broad.x+.27*small.x+.21*drift.x+.08*wash(arc*9.1).x;
  float line=smoothstep(.45,.91,cloud);
  float lit=1.-smoothstep(.07,.77,abs(x.x-moon.x)/size.x);
  vec3 top=mix(vec3(.037,.052,.171),vec3(.021,.037,.119),sky);
  vec3 mid=mix(vec3(.124,.256,.522),vec3(.068,.154,.408),sky);
  vec3 air=mix(top,mid,low);
  air+=vec3(.045,.117,.148)*low*low*(.5+lit);
  air+=vec3(.078,.073,.138)*(cloud-.45)+vec3(.020,.034,.073)*line;
  air+=vec3(.216,.074,.082)*smoothstep(.68,1.07,h)*(.4+cloud)*lit;
  float mist=max(0.,1.-abs(h-1.)*3.4);
  air+=vec3(.25,.146,.093)*mist*mist*(.74+.26*lit);
  // A few long, pale fibres thread through the vapour.
  vec2 striation=wash(vec2(arc.x*.48,arc.y*6.)+vec2(.1*t,cloud));
  air+=vec3(.116,.089,.104)*smoothstep(.6,.87,striation.x)*line*smoothstep(.33,.92,h);
  float halo=max(0.,r-1.);
  air+=vec3(.15,.082,.026)/(1.+1.15*halo*halo);
  air+=vec3(.21,.18,.087)/(1.+12.*halo+85.*halo*halo);
  air+=vec3(.27,.144,.061)*(1.-smoothstep(.0,2.,rim));
  if(h>.995) {
    float depth=clamp((h-1.)*2.45,0.,1.);
    float f=1.-depth;
    vec2 point=vec2((x.x-place.z*2.)/(14.+depth*35.),(x.y-place.x)/(1.2+depth*3.6));
    vec2 sea=wash(point+vec2(t*.16,t*.49));
    vec2 sheen=wash(point*vec2(2.,2.25)+vec2(-t*.35,t*.61)+sea*.8);
    float path=abs((x.x-moon.x)/moon.z+(sea.y-.5)*(.29+depth*.72));
    float gloss=(1.-smoothstep(.093,.33+depth*.56,path))*smoothstep(.67,.87,sheen.x+.3*sea.y);
    vec3 water=mix(vec3(.165,.33,.61),vec3(.024,.048,.203),depth);
    water+=vec3(.05,.12,.22)*(sea.x+.4*sheen.x-.7);
    water+=vec3(.90,.57,.17)*gloss*(.21+.77*f*f);
    water+=vec3(.63,.64,.61)*smoothstep(.78,.98,sheen.y)*f*f;
    water+=vec3(.25,.166,.157)*pow(f,6.);
    air=mix(air,water,smoothstep(.997,1.014,h));
  }
  float sun=1.-smoothstep(-.62,.62,(r-1.)*moon.z+(fibre.y-.5)*.48);
  if(sun>0.) air=mix(air,lunar(d/moon.z,r,1.-smoothstep(.0,2.,rim),grit),sun);
  float open=light.w;
  air+=vec3(.122,.077,.026)*open/(1.+halo*halo);
  air+=vec3(.098,.118,.156)*light.z*smoothstep(.46,1.,h);
  air*=1.-.073*dot(uv-.5,uv-.5)*2.9;
  air+=(grit*.032+(fibre.r-.5)*.018)*(.70+.30*low);
  colour=vec4(air,1.);
}`;

export function night(gl, texture) {
  const p = program(gl, vertex, fragment), vao = gl.createVertexArray();
  const size = gl.getUniformLocation(p, "size"), moon = gl.getUniformLocation(p, "moon");
  const place = gl.getUniformLocation(p, "place"), light = gl.getUniformLocation(p, "light");
  return function draw(v, t, seed, pulse, pan) {
    gl.disable(gl.BLEND);
    gl.useProgram(p); gl.bindVertexArray(vao);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform2f(size, v.w, v.h);
    gl.uniform3f(moon, v.moon.x, v.moon.y, v.moon.r);
    gl.uniform4f(place, v.horizon, v.sky, pan, v.eyeY);
    gl.uniform4f(light, t, seed, pulse, v.bow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
