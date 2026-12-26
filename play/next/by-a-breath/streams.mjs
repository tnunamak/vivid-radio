// Small particles reveal currents before and after a pass. Each strip is
// attached either to an earlier position or to a short drift under the
// present tilt. Nobody has to steer at a target drawn on the glass.
import { program, space } from "./gl.mjs";
import { clamp } from "../../kit/run.mjs";

const vertex = `#version 300 es
${space}
uniform vec4 points[25];  // centre, radius and tilt at previous or coming steps
uniform vec4 stream;      // length, side, strength, kind
uniform vec4 sweep;       // age, speed, spin, trigger
out vec4 ink;
out vec2 shape;
float hash(float x) {
  vec3 f=fract(vec3(x)*vec3(.1013,.11369,.13787));
  f+=dot(f,f.yzx+19.19);
  return fract((f.x+f.y)*f.z);
}
void main() {
  float t=life.x;
  float id=float(gl_VertexID);
  float a=hash(id+50.), b=hash(id+294.), c=hash(id+17.), d=hash(id+387.);
  float heat=stream.z;
  vec3 p;
  float size, opacity, flare=0.;
  bool redSide=stream.y>.5;
  vec3 pearl=vec3(.52,.935,1.);
  vec3 paint=redSide?vec3(1.,.18,.047):pearl;
  if(stream.w<1.5) {
    // Time runs from the centre of the current ring into either its own
    // old wake or the path of the small outgoing spray.
    bool future=stream.w>.5;
    float at=future?fract(a+t*(.72+.23*c)):a;
    float index=min(23.998,at*stream.x);
    int k=int(index);
    vec4 weir=mix(points[k],points[k+1],fract(index));
    vec3 hub=vec3(weir.xy,0.);
    float around=b*TAU+sweep.z*.059;
    if(future) {
      float lane=mod(id,3.);
      float radius=.042+(.47+.071*c)*sq(1.-at)+.019*sin(t*3.+b*4.);
      float phase=lane*2.09439+t*3.-at*5.+.28*b;
      float scatter=(d-.5)*(.11*at+.027);
      vec3 offset=spoke(weir.w,phase)*(radius*weir.z+scatter);
      p=hub+offset;
      opacity=heat*(.43+.57*b)*smoothstep(.0,.13,at)*(1.-smoothstep(.52,1.,at));
      size=.017+.047*pow(c,5.)+.005*d;
      paint=mix(paint,vec3(1.,.89,.55),.28*b);
      if(redSide) paint=vec3(1.,.097+.29*c,.064);
      flare=.29*heat;
    } else {
      float lane=floor(b*8.);
      float twist=lane*.785398+at*1.37+sweep.z*.079;
      around=mix(twist,around,.011+.078*at*at);
      if(c<.25) around=TAU*b;
      float radius=weir.z*(.95+at*(c-.45)*.27)+.061*sin(d*TAU+sweep.z*.58);
      p=hub+radius*spoke(weir.w,around)+axis(weir.w)*(.11+.27*a)*a;
      opacity=(.23+.57*pow(d,1.8))*(1.-smoothstep(.04,.91,at))*heat;
      size=(.005+.019*pow(c,4.))*(1.+a*1.55);
    }
  } else if(stream.w<2.5) {
    // The compressed wake folds out as an expanding sheet at contact.
    float age=sweep.x, speed=.55+.75*c;
    vec4 weir=points[0];
    float q=a*TAU+age*(.6+.8*d);
    float radius=weir.z+.08*(b-.5)+speed*age*(1.03+.18*sin(a*31.+9.*b));
    vec3 centre=vec3(weir.xy,0.);
    p=centre+radius*spoke(weir.w,q)+axis(weir.w)*(age*(d*1.5-.15)+.076*sin(13.*q));
    float brightness=1.-smoothstep(.03,.78,age);
    opacity=(.23+.75*b)*brightness*heat;
    size=(.005+.046*pow(d,4.3))*(1.-.4*age);
    paint=mix(paint,vec3(1.,.875,.48),.52*c);
    flare=brightness*.4;
  } else if(stream.w<3.5) {
    // Marine snow. Little parallax near the window, fast motes at the eye.
    float h = mod(19.*a-camera.y+.071*t,19.)-3.;
    float z = c*8.-5.5;
    p=vec3((b-.5)*13.+.15*sin(h*.5+t*.41),h+camera.y,z);
    size=.002+.026*pow(d,7.);
    opacity=(.13+.57*c)*smoothstep(-3.,-1.8,h)*(1.-smoothstep(7.,14.,h));
    opacity*=(1.-smoothstep(life.y-.9,life.y,h))*heat;
    paint=mix(vec3(.58,.91,1.),vec3(.91,.83,.48),a*.5);
    flare=pow(d,12.)*.86;
  } else {
    // Air squeezed out through the inner wall rolls under the rim.
    // Each strand runs backwards, opposite the forward feelers above.
    float fall=fract(a+life.x*(1.76+.35*c));
    float lane=floor(b*11.)*.5712;
    float q=lane+sweep.z*.19-2.1*fall+(d-.5)*(.34+.57*fall);
    vec4 rim=points[0];
    float r=rim.z*(.83+.41*fall)+.07*sin(lane+9.*fall)+fall*c*.42;
    float down=fall*(1.29+.96*c);
    p=vec3(rim.xy,0.)+r*spoke(rim.w,q)-axis(rim.w)*down;
    size=.008+.019*sq(c)+.032*pow(d,9.);
    opacity=heat*(.46+.48*c)*(1.-smoothstep(.04,.93,fall));
    paint=mix(vec3(.31,.86,1.),vec3(1.,1.,.86),sq(d));
    flare=.14+.46*sq(d);
  }
  vec4 place=project(p);
  float width=screen.z*camera.w*size/max(.18,place.w);
  opacity*=sat(width*.75)*smoothstep(.46,1.05,place.w);
  gl_Position=place;
  gl_PointSize=clamp(width*(1.+flare*3.),1.2,screen.z*.09);
  ink=vec4(paint,opacity);
  shape=vec2(flare,width);
}
`;
const fragment = `#version 300 es
precision highp float;
in vec4 ink;
in vec2 shape;
out vec4 outColor;
void main() {
  vec2 q=gl_PointCoord*2.-1.;
  float d=dot(q,q), f=shape.x;
  if(d>1.) discard;
  float disk=1.-smoothstep(.07,.94,d*(1.+3.5*f));
  float gleam=(1.-d)*(1.-d)*f*.24;
  vec3 c=ink.rgb;
  if(shape.y>3.8) {
    float specular=1.-smoothstep(.02,.17,dot(q+vec2(.21,.33),q+vec2(.21,.33)));
    c=c*(.56+.6*smoothstep(.17,.68,d))+vec3(specular);
  }
  outColor=vec4(c,ink.a*(disk+gleam));
}`;

export function streams(gl) {
  const shader = program(gl, vertex, fragment, "streams 1");
  const points = new Float32Array(25 * 4);
  let detail = 1;
  function strip(line, side, strength, kind, count, age, spin) {
    if (strength <= .003 || !line.length) return;
    const last = Math.min(line.length - 1, 24);
    for (let i = 0, k = 0; i <= last; i++) {
      const a = line[i];
      points[k++] = a.x; points[k++] = a.h; points[k++] = a.r; points[k++] = a.a;
    }
    gl.uniform4fv(shader.address("points[0]"), points);
    shader.four("stream", last, side, strength, kind);
    shader.four("sweep", age, 0, spin, 0);
    gl.drawArrays(gl.POINTS, 0, Math.round(count * (kind === 1 ? 1 : detail)));
  }
  return f => {
    detail = f.detail ?? 1;
    shader.use(f);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.enable(gl.DEPTH_TEST);
    const follow = Math.max(0, 1 - f.end * 1.47);
    strip(f.rings, 0, 1 - .68 * f.break, 3, 2180, 0, 0);
    if (!f.calm) strip(f.rings, 0, f.surge * follow, 4, 1130, 0, f.spin[0]);
    for (let id = 0; id < 2 && follow > 0; id++) {
      const body = f.rings[id], fired = +(f.who === id) * f.pass;
      const intensity = clamp((body.dh - .61) * .61, 0, 1) + .39 * fired;
      strip(f.past[id], id, intensity * .74 * follow, 0, 743, 0, f.spin[id]);
      const pull = f.coming === id ? f.promise : 0;
      const guide = id ? pull * .95 : Math.max(pull, .52 * Math.abs(body.bank));
      if (!f.end && !body.far) strip(f.forecast.line[id], id, guide, 1, 327, 0, f.spin[id]);
    }
    for (const burst of f.bursts) strip(burst.at, burst.side, burst.power * follow, 2, 930, burst.age, 0);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  };
}
