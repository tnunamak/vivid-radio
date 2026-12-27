import { view } from "./skin.mjs";
import { random, TAU } from "../../kit/run.mjs";
import { out } from "./signals.mjs";
const { sin, cos, min, max, atan2, hypot, abs } = Math;
const clamp01=x=>max(0,min(x,1));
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
  if(kind>=5) gl_Position.z=-.75*gl_Position.w;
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
  } else if(kind==10) {
    a=soft(abs(d-.93),.022,.018);
    light=a*.3;
  } else if(kind==9) {
    // An arrow with a dark rim, so that it stands out from scales and light alike.
    float shaft=max(abs(uv.y)-.24,max(uv.x-.1,-.85-uv.x)), head=max(-uv.x,(abs(uv.y)+(uv.x-.88)*.95)*.72);
    float edge=min(shaft,head);
    a=soft(edge,.07,.03);
    rgb*=soft(edge,-.02,.03);
  } else if (kind==8) {
    // A fingertip pressed into the surface. The contact, nail and
    // two creases share one curve. It fades into the water at the base.
    vec2 p=vec2(uv.x,uv.y*1.8+.73);
    p.x-=.046*p.y*p.y;
    float width=.594-.047*smoothstep(.18,1.36,p.y)+.092*smoothstep(1.34,2.3,p.y);
    float body=length(vec2(p.x,min(0.,p.y)*.87))-width;
    float mask=1.-smoothstep(1.26,2.44,p.y);
    float edge=soft(abs(body),.04,.029)*mask;
    vec2 n=(p-vec2(-.035,-.073))*vec2(1.,.87);
    float nail=length(max(abs(n)-vec2(.127,.151),0.))-.219;
    float lip=soft(abs(nail),.023,.019);
    float crescent=soft(abs(length((n-vec2(.0,.49))*vec2(.69,1.))-.248),.021,.023)*soft(nail,0.,.01);
    vec2 crease=vec2(p.x,p.y-.16*p.x*p.x+.22*p.x);
    float fold=soft(abs(crease.y-1.09),.021,.021)*soft(abs(crease.x+.12),.25,.06);
    fold+=soft(abs(crease.y-.953),.019,.021)*soft(abs(crease.x-.03),.35,.062);
    float pearl=soft(body,-.023,.12)*(.095+.085*soft(p.x,-.13,.3));
    a=(pearl+edge+lip*.87+fold*.6+crescent*.66)*mask;
    light=(lip+edge)*.33*mask;
  } else if(kind==4||kind==7) {
    vec2 q=uv;
    q.y+=tint.a*pow(max(0.,-q.x),2.);
    float body=length((q-vec2(.14,.0))*vec2(1.38,2.85));
    a=soft(body,.95,.16);
    float tail=max(abs(q.y)+.84*(q.x+.33),-q.x-.88);
    a=max(a,.92*soft(tail,.042,.057));
    rgb=mix(rgb,vec3(.96,1.,.75),.56*soft(q.y,-.08,.13));
    if(kind==7) {
      rgb*=1.-.91*soft(length(q-vec2(.53,-.055)),.101,.044);
      light=a*.45;
    }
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
    const motes=m.quality?.dust ?? dust.length;
    for(let i=0;i<motes;i++) {
      const [u,v,f,k,g]=dust[i];
      const depth=10*f-7, speed=.97-.063*depth;
      const x=m.x+wrap(u*w+t*.056+.23*sin(4*g+t*.6)-m.x/speed,w);
      const y=m.y+wrap(v*h-(.13+k*.21)*t+.12*cos(t*.68+f)-m.y/speed,h);
      const size=.009+.038*k*k+max(0.,f-.86)*.53;
      const light=.27+.27*sin(k*74+t*(.6+g*1.31));
      spot(x,y,depth,size,size*1.35,k*TAU,0,light,.79,1.,.95);
    }
    const shoal=m.quality?.shoal ?? 23;
    for(let j=0;j<3;j++) for (let i=0;i<shoal;i++) {
      const [u,v,f,k,g]=dust[i+j*23];
      const d=j===1 ? -1 : 1;
      const x=m.x+wrap((t*.52+5.5*j+u*3.62)*d-m.x*.41,w);
      const y=m.y+wrap((j-1)*4.6-.86+1.6*sin(x*.46+.18*t+j)+v*1.05-m.y*.48,h);
      const size=.058+.117*k;
      const slope=.6*cos(x*.46+.18*t+j);
      spot(x,y,-4.97-f*2,size,size*.62,atan2(slope*d,d),4,.42+.25*g,.18,.59,.67,sin(t*13+u*99)*.37);
    }
    // The little fish leave by the opening on the far side. When
    // the bigger fish gets a mouthful they scatter out of its gills.
    const gate=m.gate, under=s.animal.under;
    if(gate && m.rim) {
      const {angle,reach}=m.rim;
      const idle=s.tick===0;
      const elapsed=idle ? (t+.82)%2.92 : s.hunt.strikes ? t-m.castAt : s.roundTick/120;
      for(let i=0;i<7;i++) {
        const age=elapsed-i*.112;
        if(age<0 || age>1.46)continue;
        const f=age/1.46, lead=i===0;
        const walk=reach*(.04+1.94*f-.37*f*f);
        const lift=clamp01((f-.42)*4.46);
        const rise=under ? 1-lift : lift;
        const z=-1.01+rise*2.38;
        const yaw=angle+.1*sin(i*53.)+.11*cos(t*4.+i*.54);
        const x=m.rim.ax+walk*cos(yaw), y=m.rim.ay+walk*sin(yaw);
        const size=(lead ? .213 : .108+.049*(i%3))*(.76+.5*rise);
        const fade=min(1,age*5.4,(1.46-age)*3.7);
        const alpha=fade*(lead ? .97 : .78);
        const red=.22+.78*rise, green=.94-.19*rise, blue=1.-.83*rise;
        spot(x,y,z,size*2.3,size*1.27,yaw,0,alpha*.29,red,green,blue);
        spot(x,y,z,size,size*.86,yaw,4,alpha,red,green,blue,.46*sin(i+t*25.));
      }
      if(m.signal>.04) {
        for(let i=0;i<7;i++) {
          const w=m.rim, f=(.14*i+2*t)%1, side=sin(i*4.)*.59;
          const x=w.x+f*.39*cos(angle)-side*sin(angle), y=w.y+f*.39*sin(angle)+side*cos(angle);
          const a=sin(Math.PI*f)*m.signal;
          const z=under ? w.z+1.8-1.5*f : w.z+.3+1.5*f;
          spot(x,y,z,.024+.047*f,.067+.081*f,angle+1.57,0,a,under ? .12 : 1,.82,under ? 1 : .21);
        }
      }
    }
    if(m.haven) {
      const h=m.haven,c=s.hunt.cast;
      const intensity=clamp01(h.begin*1.8)*clamp01(h.opening*1.56);
      const school=h.twin ? 16 : 14;
      // The fish wheel away along the next arc. Blue backs flash
      // first. The school turns gold ahead of an upward return.
      const cold=under ? 1 : h.twin || c.committed ? 0 : clamp01(c.low*1.43);
      for(let i=0;i<school;i++) {
        const bearing=h.turn+(h.twin ? c.sign : 1)*h.sign*(.45+.191*i+.067*sin(6.*t+i*.9));
        const height=h.twin ? 2+cos(bearing*2/3) : 1;
        const radius=h.r*(height+.073*sin(i*34.+t*4.));
        const yaw=h.twin ? c.last+(bearing-h.turn)*c.sign : bearing;
        const x=h.x+radius*cos(yaw), y=h.y+radius*sin(yaw);
        const slope=h.twin ? -.6667*sin(bearing*2/3) : 0;
        const angle=yaw+Math.atan2(h.sign*height,-slope);
        const z=h.twin ? sin(bearing*4/3)*(under ? -.9 : .9) : -.49+.31*sin(i*.49+t*3.);
        const alpha=intensity*(.55+.21*cos(1.9*i+t*6.));
        const size=(.114+.031*cos(i*3.84))*max(1,m.size/10.6);
        const r=.923-.71*cold,b=.44+.56*cold;
        spot(x,y,z,size*2.22,size,angle,0,alpha*.32,r,.91,b);
        spot(x,y,z,size,size*.92,angle,4,alpha,r,.95,b,.29*sin(i+t*23.));
      }
    }
    if ((s.grab || m.warning) && s.phase==="hunt") {
      const face=s.grab ? atan2(s.grab.y,s.grab.x) : atan2(p.y-s.animal.p[1].y,p.x-s.animal.p[1].x);
      const g=s.grab || {x:cos(face),y:sin(face),closed:m.closed,ticks:s.tick};
      const flare=s.grab ? 1 : m.warning*.76;
      const scale=min(1.78,max(1,m.size/5.62));
      for(const side of [-1,1]) {
        if(s.grab && side===-out(s).side && side*g.closed<=.34)continue; // One way is shown, not two.
        const blocked=side*g.closed>.34, theta=face+side*Math.PI*.5;
        if (blocked) {
          for(let i=0;i<3;i++) {
            const x=p.x+.48*cos(theta)-i*.125*g.x, y=p.y+.48*sin(theta)-i*.125*g.y;
            spot(x,y,p.z+.27,.072,.22,face-.35*side,0,.84*flare,1,.086,.013);
          }
          continue;
        }
        for(let i=0;i<6;i++) {
          const f=(g.ticks/94+i*.17)%1;
          const push=(.35+1.45*f)*scale;
          const alpha=.95*flare*sin(f*Math.PI)**.46;
          const bend=.17*sin(t*7.+i)*f;
          const yaw=theta+bend;
          const x=p.x+push*cos(yaw)-.12*g.x, y=p.y+push*sin(yaw)-.12*g.y;
          spot(x,y,p.z+.54,.27*scale,.18*scale,yaw,0,.48*alpha,1,.63,.12);
          spot(x,y,p.z+.57,.164*scale,.14*scale,yaw,7,alpha,1,.653,.145,sin(t*21.+i)*.4);
        }
      }
    }
    // How far the knot is tied: the wide ring closes on the small one, and they meet when it is a knot.
    if(m.hold) {
      const q=m.hold, k=max(1,m.size/10), r=.5*k, wide=r+(1-q.tied)*1.5*k;
      spot(q.x,q.y,q.z,r,r,0,10,.9,1,.76,.23);
      spot(q.x,q.y,q.z,wide,wide,0,10,.95,1,.93,.7);
    }
    // What does not count as a knot, for as long as it looks like one: a ring with a gap, that does not close.
    if(m.slack && t-m.slack.since>.2) {
      const q=m.slack, k=1.35*max(1,m.size/10), show=min(1,(t-m.slack.since-.2)*4);
      for(let i=0;i<30;i++) { const angle=-.6+i/29*5; spot(q.x+k*cos(angle),q.y+k*sin(angle),q.z,.15*k,.07*k,angle+1.57,0,show,1,.93,.7); }
    }
    // The way out of the jaws.
    const way=out(s);
    if(way && s.phase==="hunt") {
      // At the edge of the glass it is shorter, and still whole.
      const half=.48*m.size, high=half*m.height/m.width, room=min((way.x>0 ? half-(a.x-m.x) : half+(a.x-m.x))/max(.01,abs(way.x)),(way.y>0 ? high-(a.y-m.y) : high+(a.y-m.y))/max(.01,abs(way.y)));
      const full=max(1,m.size/7), k=min(full,max(.5*full,room/2.11)), go=1.15+.16*sin(t*9.);
      spot(a.x+way.x*go*k,a.y+way.y*go*k,a.z,.8*k,.52*k,atan2(way.y,way.x),9,1,1,.8,.25);
    }
    // A travelling glint joins the glass to the light. It runs
    // towards the light even when the press started far away.
    if(!m.lesson && a.down && s.phase==="hunt" && !s.grab && m.pressure>.06) {
      const scale=min(m.width/400,m.height/590), unit=m.size*(1-a.z*.052)/m.width;
      const x=m.x+(a.fx*scale-.5*m.width)*unit-a.x;
      const y=m.y+(a.fy*scale-.5*m.height)*unit-a.y;
      const length=hypot(x,y),angle=atan2(y,x);
      const count=min(37,Math.floor(length/unit*.09));
      for(let i=0;i<count;i++) {
        const u=(i+.5)/count, v=1-u;
        const glow=.5+.5*cos(i*.52+12*t);
        const w=unit*(1.14+glow*2.52);
        const lift=sin(u*Math.PI)*.054*sin(4.*u+5.8*t);
        const px=a.x+x*u+lift*sin(angle), py=a.y+y*u-lift*cos(angle);
        spot(px,py,a.z,length/count*.94,w,angle,0,m.pressure*(.29+.6*glow)*v,1.,.82,.4);
      }
    }
    for(const q of m.bursts) {
      const u=t-q.at, burst=["slip","knot","opened"].includes(q.kind);
      const v=1-u/(burst ? 1.61 : .69);
      if(v<=0)continue;
      const radius=.13+(1-v*v)*(burst ? 2.4 : 1.18);
      if(q.kind==="thread") {
        spot(q.x,q.y,q.z,.89*v,.89*v,.1,0,.63*v,1.,.54,.096);
        spot(q.x,q.y,q.z,radius,radius,.1,3,.85*v,1.,.796,.28,t);
        continue;
      }
      if(q.kind==="opened") {
        // The ring flies apart where the knot was.
        for(let i=0;i<12;i++) { const angle=i*TAU/12+.2, far=.6+(1-v*v)*2; spot(q.x+far*cos(angle),q.y+far*sin(angle),q.z,.24*v,.07,angle+1.57,0,v,1,.4,.3); }
        continue;
      }
      if(q.kind==="surface" || q.kind==="plunge") {
        const down=q.kind==="plunge";
        for(let i=0;i<3;i++) {
          const r=(down ? 1.4-radius : radius)*(.6+i*.34);
          const z=(-1+u*3+i*.24)*(down ? -1 : 1);
          spot(a.x,a.y,z,r,r*.78,.15,6,v*.76,down ? .15 : 1,.85,down ? 1 : .21,t+i);
        }
      }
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
      const age=(t-q.at)/.65, v=1-age, length=hypot(dx,dy), heat=.8;
      if(length<.006)continue;
      spot((q.x+b.x)*.5,(q.y+b.y)*.5,q.z,.077+length,.037+.059*v,atan2(dy,dx),0,v*.95,.15+heat*.85,.66+.29*v,1.-.57*heat);
      if(i%2===0) {
        const w=.052*(.2+v), curl=sin(q.at*31)*age*.19;
        spot(q.x+curl,q.y-age*.28+curl,q.z,w,w,0,1,v*.83,.98,.94,.62);
      }
    }
    const lit=s.phase==="hunt" ? (s.grab ? .72 : 1) : s.last ? max(0,1-s.rest/52) : .84;
    const high=clamp01((a.z+1.01)*.68);
    const r=(.66+.22*high+.058*sin(t*5.)+.24*a.lift+.31*m.signal)*max(.9,m.size/8.4);
    // The player's light has one colour, high and low, so that it stays one thing.
    const red=1, green=.76, blue=.23;
    spot(a.x,a.y,a.z,r,r,.13*sin(t*3.),2,lit,red,green,blue);
    // A small four-point glint still shines through the nearest coil.
    spot(a.x,a.y,a.z,r*.51,r*.51,.48,5,lit*.59,red,green,blue);
    if(m.signal>.04) {
      for(let i=0;i<6;i++) {
        const f=(t*1.5+i*.162)%1, angle=TAU*f+t*2;
        const wide=.22+(under ? 1-f : f)*.29;
        const z=a.z+f*(under ? -2.7 : 2.7);
        spot(a.x+wide*cos(angle),a.y+wide*sin(angle),z,
          .053,.107,angle,0,lit*m.signal*1.16,under ? .12 : 1,.93,under ? 1 : .41);
      }
    }
    // Show the release at the light itself. As the head goes
    // beneath the real rim the print rises towards the viewer.
    const spent=s.wave?.rise && !s.wave.spent;
    if(!m.taught && s.phase==="hunt" && !s.grab && !s.knot && (m.lesson || s.newcomer || m.signal>.05 || m.buoy>.04)) {
      const since=t-m.flare, after=t-m.liftAt;
      // One gesture per crossing. Taking a finger off mid-gesture
      // must not restart the lifted print back at the point of contact.
      const asking=since<.67;
      const off=!asking && after<.31 && !under && m.liftAt-m.flare>.66;
      const phase=asking ? clamp01(since/.45) : off ? clamp01(after/.31) : 0;
      const ease=phase*phase*(3-2*phase);
      const hover=!asking && under && m.buoy>.04;
      const lift=hover ? a.down ? clamp01(a.age/.35) : 1 : under && asking ? 1-ease : ease;
      const release=off || asking;
      const pressed=m.pressure*(m.lesson ? 1 : .53);
      const alpha=asking ? .95*clamp01((.67-since)*4.7) : .8*(1-phase);
      const opacity=hover ? m.buoy*(a.down ? .91 : .52) : release ? alpha : spent ? 0 : pressed;
      const unit=m.size*(1-a.z*.052)/m.width, size=unit*min(31,.071*m.width);
      const scale=.98+.32*lift;
      const cold=hover ? !a.down : release ? under : !under;
      const q=release ? 1 : .85;
      const angle=s.hunt.x>0 ? .43 : -.43;
      const shift=release || hover ? lift : 0;
      const wide=size*scale, reach=(.83+.06*shift)*wide;
      const x=a.x-reach*sin(angle)-shift*size*sin(angle)*1.42;
      const y=a.y+reach*cos(angle)-shift*size*2.13;
      spot(x,y,a.z,wide,wide*1.8,angle,8,opacity*q,
        cold ? .61 : 1,cold ? 1 : .93,cold ? 1 : .39);
      if(release)for(let j=0;j<2;j++) {
        const age=clamp01(phase*1.33-j*.33), r=(.46+(under ? 1-age : age)*1.71)*size;
        spot(a.x,a.y,a.z,r,r*(.52+age*.38),.07,6,(1-age)*.94,under ? .13 : 1,.89,under ? 1 : .29,t+j*.7);
      }
    }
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
