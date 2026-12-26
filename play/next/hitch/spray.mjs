import { view } from "./skin.mjs";
import { random, TAU } from "../../kit/run.mjs";
const { sin, cos, min, max, atan2, hypot } = Math;
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 pos;
layout(location=1) in vec4 shape;
layout(location=2) in vec4 ink;
flat out int kind;
out vec2 uv;
out vec4 tint;
out float alpha;
`+view+`
void main() {
  uv=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;
  vec2 size=uv*vec2(pos.w,shape.x);
  float c=cos(shape.y),s=sin(shape.y);
  vec2 xy=pos.xy+mat2(c,s,-s,c)*size;
  kind=int(shape.z);
  gl_Position=project(vec3(xy,pos.z));
  if(kind==5||kind==6) gl_Position.z=-.75*gl_Position.w;
  alpha=shape.w;
  tint=ink;
}
`;
const fragment=`#version 300 es
precision highp float;
precision highp int;
flat in int kind;
in vec2 uv;
in vec4 tint;
in float alpha;
out vec4 color;
float soft(float d,float r,float blur) { return 1.-smoothstep(r-blur,r+blur,d); }
void main(){
  float d=length(uv), r=dot(uv,uv), a=0., light=0.;
  vec3 rgb=tint.rgb;
  if (kind==0) {
    a=soft(d,.49,.49);
    light=a*.42;
  } else if (kind==1) {
    float rim=soft(abs(d-.79),.067,.075);
    float point=soft(length(uv+vec2(.31,.48)),.21,.09);
    rgb=mix(rgb,vec3(1.),point);
    a=rim*.56+point*.94+.09*soft(d,.67,.1);
  } else if (kind==2||kind==5) {
    rgb=mix(tint.rgb,vec3(1.,1.,.97),1.-smoothstep(.035,.177,d));
    float core=soft(d,.095,.013);
    a=core;
    light=.059/(.063+r)*soft(d,.76,.24);
    light+=pow(max(0.,1.-abs(uv.x*uv.y)*220.),2.)*soft(d,.51,.47)*.75;
  } else if(kind==3||kind==6) {
    a=soft(abs(d-.9),.012,.029);
    a*=.53+.47*cos(atan(uv.y,uv.x)*4.+tint.a);
    light=a*.87;
  } else if(kind==4) {
    vec2 q=uv;
    q.y+=tint.a*pow(max(0.,-q.x),2.);
    float body=length((q-vec2(.14,.0))*vec2(1.38,2.85));
    a=soft(body,.95,.16);
    float tail=max(abs(q.y)+.84*(q.x+.33),-q.x-.88);
    a=max(a,.92*soft(tail,.042,.057));
    rgb=mix(rgb,vec3(.96,1.,.75),.42*soft(q.y,-.08,.13));
  }
  color=vec4(rgb*alpha*(a+light),a*alpha);
}
`;

export function spray(gl,program) {
  const pass=program(gl,vertex,fragment), points=new Float32Array(1200*12);
  const array=gl.createVertexArray(), strokes=gl.createBuffer();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER,strokes);
  gl.bufferData(gl.ARRAY_BUFFER,points.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<3;i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);
  let n;
  function spot(x,y,z,w,h,angle,kind,alpha,r,g,b,phase=0) {
    if(n>=points.length||alpha<.004)return;
    points[n++]=x;points[n++]=y;points[n++]=z;points[n++]=w;
    points[n++]=h;points[n++]=angle;points[n++]=kind;points[n++]=alpha;
    points[n++]=r;points[n++]=g;points[n++]=b;points[n++]=phase;
  }
  const r=random(783), dust=Array.from({length:390},()=>[r(),r(),r(),r(),r()]);
  const wrap=(x,d)=>x-d*Math.floor(.5+x/d);
  return (m,s)=>{
    n=0;
    const t=m.time, a=s.sun, p=s.animal.p[0], float=m.size*m.height/m.width;
    const w=max(11,m.size*1.42), h=max(15,float*1.42);
    for (const [u,v,f,k,g] of dust) {
      const depth=10*f-7, speed=.97-.063*depth;
      const x=m.x+wrap(u*w+t*.056+.23*sin(4*g+t*.6)-m.x/speed,w);
      const y=m.y+wrap(v*h-(.13+k*.21)*t+.12*cos(t*.68+f)-m.y/speed,h);
      const size=.009+.038*k*k+max(0.,f-.86)*.53;
      const light=.27+.27*sin(k*74+t*(.6+g*1.31));
      spot(x,y,depth,size,size*1.35,k*TAU,0,light,.79,1.,.95);
    }
    for(let j=0;j<3;j++) for (let i=0;i<23;i++) {
      const [u,v,f,k,g]=dust[i+j*23];
      const d=j===1 ? -1 : 1;
      const x=m.x+wrap((t*.52+5.5*j+u*3.62)*d-m.x*.41,w);
      const y=m.y+wrap((j-1)*4.6-.86+1.6*sin(x*.46+.18*t+j)+v*1.05-m.y*.48,h);
      const size=.058+.117*k;
      const slope=.6*cos(x*.46+.18*t+j);
      spot(x,y,-4.97-f*2,size,size*.62,atan2(slope*d,d),4,.42+.25*g,.18,.59,.67,sin(t*13+u*99)*.37);
    }
    for(const q of m.bursts) {
      const u=t-q.at, burst=q.kind==="slip"||q.kind==="knot";
      const v=1-u/(burst ? 1.61 : .69);
      if(v<=0)continue;
      const radius=.13+(1-v*v)*(burst ? 2.4 : 1.18);
      spot(q.x,q.y,q.z,radius,radius*(q.kind==="dive" ? .64 : .88),-.25,3,.64*v,1,.87,.53,t);
      for(let i=0;i<(burst ? 48 : 19);i++) {
        const [k,l,f,j]=dust[i+73], angle=k*TAU;
        const x=q.x+.81*radius*(l+.22)*cos(angle), y=q.y+.81*radius*(l+.22)*sin(angle)-.61*u*u;
        const size=(.025+.057*j)*(.38+.62*v);
        spot(x,y,q.z+(f-.5)*u*2,size,size,angle,burst ? 0 : 1,v,.98,.95,.71);
      }
    }
    for(let i=1;i<m.trail.length;i++) {
      const q=m.trail[i], b=m.trail[i-1], dx=q.x-b.x,dy=q.y-b.y;
      const age=(t-q.at)/.65, v=1-age, length=hypot(dx,dy);
      if(length<.006)continue;
      spot((q.x+b.x)*.5,(q.y+b.y)*.5,q.z,.077+length,.037+.059*v,atan2(dy,dx),0,v*.9,1,.67+.24*v,.24+.39*v);
      if(i%2===0) {
        const w=.052*(.2+v), curl=sin(q.at*31)*age*.19;
        spot(q.x+curl,q.y-age*.28+curl,q.z,w,w,0,1,v*.83,.98,.94,.62);
      }
    }
    const lit=s.phase==="hunt" ? 1 : s.last ? max(0,1-s.rest/52) : .84;
    const r=(.84+.061*sin(t*4.)+.27*a.lift)*max(.83,m.size/8.4);
    spot(a.x,a.y,a.z,r,r,.13*sin(t*3.),2,lit,1,.71,.23);
    // A small four-point glint still shines through the nearest coil.
    spot(a.x,a.y,a.z,r*.51,r*.51,.48,5,lit*.53,1,.77,.25);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    pass.use(m,s);
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER,strokes);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,points.subarray(0,n));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n/12);
    gl.bindVertexArray(null);
    gl.depthMask(true); gl.disable(gl.BLEND);
  };
}
