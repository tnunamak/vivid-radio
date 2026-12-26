// The next second of current, spun out from the lip. A bank takes the
// far end away from the hole. A ready exchange draws the strands together
// and sends a tight knot of bubbles up their length.
import { program, space } from "./gl.mjs";

const segments = 31;
const vertex = `#version 300 es
${space}
uniform vec4 points[25];
uniform vec4 curl;  // knots, side, pressure, passing
uniform vec4 twist; // spin, time scale, contact, chamber
out vec4 ink;
out vec3 sheet;

vec3 route(float v, float lane) {
  float at = clamp(v,0.,1.);
  float cell = min(23.999,at*curl.x*twist.y);
  int i = int(cell);
  vec4 w=mix(points[i],points[i+1],fract(cell));
  float turn = lane + twist.x*.13 - at*2.4;
  float ring = .92*sq(1.-at) + .041+.041*sin(at*3.);
  float wobble = sin(at*13.+2.*lane-2.7*life.x)*.026;
  return vec3(w.xy,0.) + spoke(w.w,turn) * (ring*w.z+wobble);
}
void main(){
  float k = float(gl_InstanceID);
  float side = float(gl_VertexID % 2)*2.-1.;
  float v = float(gl_VertexID / 2)/${segments}.;
  float t = life.x;
  float lane = k*2.39996 + curl.y*1.4;
  vec4 a=project(route(v,lane));
  vec4 b=project(route(v+.014,lane));
  vec4 c=project(route(v-.014,lane));
  vec2 along=(b.xy*c.w-c.xy*b.w)*screen.xy;
  vec2 right=vec2(-along.y,along.x)/max(.001,length(along));
  float run=fract(.19*k+t*(.87+.27*curl.w+.22*twist.w));
  float knot=1.-smoothstep(.008,.21,abs(run-v));
  float roll=.52+.48*sin(14.*v+lane*2.-t*3.);
  float ebb=sin(3.14159*v);
  float width=(.004+.013*curl.w+.008*knot)*(.42+.79*ebb)*(.75+.31*roll);
  width*=(1.-.39*v);
  a.xy+=side*2.*width*screen.z*camera.w*right/screen.xy;
  gl_Position=a;
  vec3 foam=mix(vec3(.35,.8,.89),vec3(.88,1.,.96),knot);
  vec3 redFoam=mix(vec3(1.,.102,.043),vec3(1.,.51,.14),knot);
  vec3 c0=mix(foam,redFoam,curl.y);
  float alpha=curl.z*(.055+.28*knot+.11*roll)*(1.14-.58*v)*smoothstep(.0,.19,1.-v);
  ink=vec4(c0,alpha*smoothstep(.16,1.1,a.w));
  sheet=vec3(side,v,k);
}`;

const fragment=`#version 300 es
${space}
in vec4 ink;
in vec3 sheet;
out vec4 outColor;
void main() {
  float run=sheet.y*1.41-life.x*.91;
  vec3 motes=texture(ripples,vec2(run,.1*sheet.z+sheet.x*.021)).rgb;
  float thread=1.-smoothstep(.03,.87,abs(sheet.x+.26*(motes.b-.5)));
  float flecks=smoothstep(.59,.79,motes.x);
  float shine=.58+.85*flecks+.62*motes.z;
  outColor=vec4(ink.rgb,ink.w*thread*shine);
}`;

export function jet(gl) {
  const shader=program(gl,vertex,fragment, "throat 1"), points=new Float32Array(25*4);
  return f => {
    if(f.end || f.calm) return;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    shader.use(f);
    for(let i=0;i<2;i++){
      const ring=f.rings[i], line=f.forecast.line[i];
      const pass=f.coming===i ? f.promise : 0;
      const milk=i ? 0 : f.forecast.wake;
      const pressure=milk?Math.max(0,1-milk.time*.59):0;
      const twist=Math.min(1,Math.abs(ring.open)*3+Math.abs(ring.bank)*.6);
      const drive=Math.max(pass,pressure*.8,i?0:twist*.46);
      if(drive < .018 || line.length<2 || ring.far) continue;
      const depth = pass ? .84 + .12 * pass : .43 + .24 * pressure;
      for(let k=0;k<line.length;k++){
        const p=line[k];
        points[4*k]=p.x;points[4*k+1]=p.h;points[4*k+2]=p.r;points[4*k+3]=p.a;
      }
      gl.uniform4fv(shader.address("points[0]"),points);
      shader.four("curl",line.length-1,i,drive,Math.max(pass,pressure*.61));
      shader.four("twist",f.spin[i],depth,f.touchAge,twist);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(segments+1),9);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  };
}
