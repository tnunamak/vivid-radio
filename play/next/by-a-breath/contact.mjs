// Two pressure fronts leave the dent under a new touch. The air rolls
// right over the lip and follows it around the ring as it moves.
import { space, program } from "./gl.mjs";
import { bend } from "./grip.mjs";

const vertex = `#version 300 es
${space}
${bend}
uniform vec4 touch; // origin, age, strength, spin
uniform vec4 stringEnds; // lip and thumb, in screen pixels
out vec4 lightness;
float hash(float x){
  vec3 d=fract(vec3(x)*vec3(.1013,.11369,.13787));
  d+=dot(d,d.yzx+19.19);
  return fract((d.x+d.y)*d.z);
}
void main(){
  float k=float(gl_VertexID), age=touch.y;
  float a=hash(k+1.),b=hash(k+75.),c=hash(k+716.),d=hash(k+49.);
  if(k>=504.) {
    // A thin line of moving air joins the two even on a reach right
    // across the glass. Behind a finger the first bubbles are hidden.
    float at=fract((k-504.)/193.+age*(1.4+a*.29));
    vec2 gap=stringEnds.zw-stringEnds.xy;
    float run=length(gap);
    vec2 crosswise=vec2(-gap.y,gap.x)/max(1.,run);
    float phase=8.*at+touch.w*2.4;
    float curve=sin(TAU*.5*at)*min(run*.13,.041*screen.z);
    float braid=sin(phase+step(.5,b)*TAU*.5)*.42;
    vec2 pixel=mix(stringEnds.xy,stringEnds.zw,at);
    pixel+=crosswise*curve*(braid+.62+(.5-d)*.37);
    float circle=smoothstep(681.,683.,k);
    pixel=mix(pixel,stringEnds.zw+vec2(cos(a*TAU),sin(a*TAU))*(.054+.006*c)*screen.z,circle);
    gl_Position=vec4((pixel/screen.xy-.5)*vec2(2.,-2.),-.9,1.);
    gl_PointSize=(.005+.019*pow(c,5.)+.006*circle)*screen.z;
    float strength=(.46+.47*d)*tug.w*max(circle,smoothstep(.017,.34,run/screen.z));
    lightness=vec4(mix(vec3(.26,.87,1.),vec3(1.,1.,.83),b),strength);
    return;
  }
  float dir=k<252.?1.:-1.;
  float t=max(.0,age-.105*c);
  float flow=1.-exp(-1.87*t);
  float turn=touch.x+dir*(.46*(b-.5)+(3.65+.46*d)*flow);
  vec3 side=spoke(silver.w,turn), up=axis(silver.w);
  float spin=touch.w+6.28*b+4.5*t;
  float distance=.078+.086*d+.28*t*c;
  vec3 p=vec3(silver.xy,0.)+side*silver.z;
  float launch=1.-exp(-14.*t);
  p+=side*(cos(spin)*distance-.045*exp(-11.*age))+dent(arc(turn-touch.x));
  p+=up*(sin(spin)*distance+launch*(.03+.31*a*a)-.78*t*t);
  vec4 v=project(p);
  float size=(.008+.051*pow(c,5.)+.015*a)*(.41+.73*d);
  float w=camera.w*screen.z*size/max(.14,v.w);
  gl_Position=v;
  gl_PointSize=clamp(w*(1.61+1.3*d),1.15,.064*screen.z);
  float alpha=smoothstep(.0,.057,t)*(1.-smoothstep(.22,.77,age))*(1.-.35*a)*touch.z;
  vec3 colour=mix(vec3(.66,.97,1.),vec3(1.,.84,.54),.44*b);
  lightness=vec4(colour,alpha);
}
`;

const fragment = `#version 300 es
precision highp float;
in vec4 lightness;
out vec4 outColor;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float a=dot(q,q);
  if (a>1.) discard;
  float bead=1.-smoothstep(.087,.27,a);
  float wet=1.-smoothstep(.01,.058,abs(a-.17));
  float f=(1.-a)*(1.-a);
  float light=.14*f+.61*bead+.43*wet;
  outColor=vec4(lightness.rgb,lightness.a*light);
}`;

export function contact(gl) {
  const shader = program(gl, vertex, fragment, "contact 1");
  return f => {
    if (!f.grab || f.end) return;
    const { x, h, z, strength, target, at } = f.grab;
    shader.use(f);
    shader.four("touch", f.touchAngle, f.touchAge, f.calm ? .48 : 1, f.spin[0]);
    shader.four("tug", x, h, z, strength * (f.calm ? .6 : 1));
    shader.four("stringEnds", at.x, at.y, target.x, target.y);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const skip = f.touchAge > .79 ? 504 : 0;
    gl.drawArrays(gl.POINTS, skip, 737 - skip);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  };
}
