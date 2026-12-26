// Behind the animal, a calf keeps close to its mother. They pass
// through the blue gap between two shelves. A seed sets the relief,
// the cut of each shelf and the colonies that take root in its light.
import { random, mix } from "../../kit/run.mjs";
import { view } from "./skin.mjs";
import { humpback } from "./whale.mjs";
const { sin,cos,PI,abs }=Math;
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 point;
layout(location=1) in vec4 colour;
out vec3 pigment;
out vec3 where;
`+view+`
void main(){
  float layer=point.w, breeze=colour.w;
  float x,y, z=layer*.5;
  float w=camera.w/camera.z;
  if(layer<0.) {
    float phase=point.z, calf=step(layer,-1.5);
    float heading=phase>.5 ? 1. : -1.;
    float size=mix(.84+.19*phase,.348,calf);
    float at=mod(1.07+time*.023+phase*.16-heading*camera.x*.007,2.67)-1.335;
    float tilt=.069*sin(1.91*at-.56)-.053+.044*calf;
    float beat=time*(.76+.37*calf)+phase*9.+calf*4.17;
    float dx=point.x;
    float tail=pow(max(0.,.27-point.x*1.32),2.);
    float dy=point.y+tail*.087*sin(beat+point.x*2.8);
    dy+=.083*breeze*sin(beat*.71-.11);
    dx+=.029*breeze*cos(beat*.71);
    float shelter=.035*sin(at*4.2+phase*2.6);
    float deep=.664+.035*phase+.023*sin(beat*.69)+shelter;
    float crest=calf*(-.118+.012*cos(beat*.96));
    x=heading*(at+size*(dx-tilt*dy)+calf*.082);
    y=deep+size*(dy+tilt*dx)+crest-.034*sin(camera.y*.18);
    z=-1.-calf;
  } else {
    float center=mod(point.z-camera.x*mix(.007,.026,z)+.9,1.8)-.9;
    float appear=clamp(sqrt(camera.z*3.55),.73,1.17);
    x=center+point.x;
    y=point.y-.022*sin(camera.y*.197+3.7*point.z)-.016*z*camera.y/(1.+abs(camera.y)*.27);
    float turn=time*.84+point.z*26.+point.y*2.2+point.x*7.;
    x+=breeze*.088*(sin(turn)+.19*sin(2.36*turn+.27));
    y+=breeze*.02*cos(turn*1.43);
    float scale=mix(1.,appear,.31*z+.06);
    x*=scale;
    y=.57+(y-.57)*scale+.108*exp(-25.*x*x);
  }
  gl_Position=vec4(x*2./w,1.-2.*y,.981,1.);
  pigment=colour.rgb;
  where=vec3(x,y-.5,z);
}
`;
const fragment=`#version 300 es
precision highp float;
in vec3 pigment;
in vec3 where;
uniform sampler2D waves;
out vec4 color;
`+view+`
void main(){
  vec2 lamp=pose(sun.xy-camera.xy)*(.5*camera.w)/(1.-sun.z*.052);
  vec2 d=lamp-where.xy;
  float halo=.006/(.021+dot(d,d));
  vec2 st=where.xy*vec2(.47,.18)+camera.xy*.003;
  float vein=texture(waves,st+time*vec2(.003,-.006)).r;
  float slit=(where.x+.21)/(where.y+.77);
  float veil=texture(waves,vec2(.237*slit+vein*.04,time*.005+.27)).r;
  if(where.z<0.) {
    float calf=-1.-where.z;
    vec3 blue=mix(vec3(.033,.44,.51),vec3(.054,.22,.338),smoothstep(-.04,.4,where.y));
    float film=.38+.21*calf+.14*veil;
    vec3 c=mix(pigment,blue,film)+vec3(.039,.067,.042)*veil;
    c+=halo*vec3(.37,.317,.12);
    color=vec4(c*.61,.61);
    return;
  }
  vec3 abyss=mix(vec3(.041,.368,.45),vec3(.015,.086,.184),smoothstep(.11,.63,where.y));
  float haze=clamp(.74-.48*where.z-.44*where.y,.105,.81);
  float shallow=clamp((.54-where.y)*2.6,0.,1.);
  vec3 c=mix(pigment,abyss,haze)*(.79+.22*vein+.19*veil);
  c+=vec3(.073,.102,.099)*(shallow*.36+.64*shallow*veil*veil);
  c+=vec3(1.,.75,.45)*halo*(.25+.71*where.z);
  color=vec4(c,1.);
}
`;
const blend=(a,b,u)=>a.map((q,i)=>mix(q,b[i],u));
const scale=(a,u)=>a.map(q=>q*u);
const ink=[.018,.047,.128], marine=[.039,.176,.282], leaf=[.102,.621,.595];
const sienna=[.469,.103,.25], rose=[.987,.378,.329], bright=[1.,.725,.311];
const lichen=[.366,.76,.569], moss=[.119,.417,.491], aubergine=[.226,.115,.292];

export function garden(seed) {
  const r=random(seed ^ 0x7b1000), points=[], cells=[];
  let center,layer;
  function at([x,y,bend=0],rgb) {points.push(x,y,center,layer,...rgb,bend);}
  function tri(a,b,c,ca,cb=ca,cc=cb) {at(a,ca);at(b,cb);at(c,cc);}
  function stem(a,b,wa,wb,angle,ca,cb) {
    const x=cos(angle),y=sin(angle);
    const l=[a[0]-wa*x,a[1]-wa*y,a[2]], q=[a[0]+wa*x,a[1]+wa*y,a[2]];
    const u=[b[0]-wb*x,b[1]-wb*y,b[2]], v=[b[0]+wb*x,b[1]+wb*y,b[2]];
    tri(l,q,v,ca,ca,cb);tri(l,v,u,ca,cb,cb);
  }
  function fan(a,size,dir,width,level,tone,top) {
    const l=size*r.in(.79,1.13), turn=dir+r.in(-.29,.29);
    const b=[a[0]+l*sin(turn),a[1]-l*cos(turn),a[2]+l*.65];
    const tint=blend(tone,top,.21);
    stem(a,b,width,width*.72,turn,tone,tint);
    if(level>0) {
      const fork=r.in(.18,.55);
      fan(b,size*r.in(.56,.87),turn+fork,width*.67,level-1,tint,top);
      fan(b,size*r.in(.6,.91),turn-fork,width*.72,level-1,tint,top);
    } else {
      stem(b,[b[0]+l*.23*sin(turn),b[1]-l*.4*cos(turn),b[2]],width*.84,.00033,turn,top,top);
    }
  }
  function kelp(x,y,length,lean,colour) {
    let p=[x,y,0],w=.0015;
    const twist=r.in(-.66,.68),phase=r.in(0,6.28);
    for(let j=1;j<=10;j++) {
      const u=j/10, k=lean+twist*sin(phase+u*6);
      const q=[p[0]+length*sin(k)*.1,p[1]-length*cos(k)*.1,u*u*length*1.47];
      const width=length*.063*sin(PI*u)*(.96+.41*sin(u*11+phase));
      stem(p,q,w,width,k,blend(ink,colour,.81*u),blend(ink,colour,.89*u));
      p=q;w=width;
    }
  }
  function plate(x,y,size,tone) {
    const lean=r.in(-.18,.13), st=[x,y+.57*size], offset=r.in(-.13,.14), top=[x,y-.23*size];
    let q=[x-size,y+lean*size];
    for(let i=1;i<=9;i++) {
      const u=PI*i/9;
      const pt=[x-size*cos(u),y-size*(lean*cos(u)+sin(u)*(.11+offset+.076*sin(4*u)))];
      const shade=.57+.58*sin(u)+r.in(-.11,.1);
      const rim=scale(tone,shade);
      tri(st,q,pt,scale(tone,.18),rim,rim);
      tri(top,q,pt,scale(tone,1.38),rim,rim);
      q=pt;
    }
  }

  center=r();
  for(layer=-1;layer>=-2;layer--) {
    const first=points.length/8;
    humpback(tri,layer===-2);
    cells.push({center,layer,first,count:points.length/8-first});
  }
  for(layer=0;layer<3;layer++) {
    const total=[8,7,6][layer], spacing=1.8/total;
    for(let i=0;i<total;i++) {
      center=i*spacing-.9+r.in(-.048,.048);
      const first=points.length/8;
      const base=.704+.099*layer+r.in(-.036,.084)+(abs(center)<.095 ? .075 : 0);
      const width=spacing*r.in(.68,.99), phase=r.in(0,6);
      const rock=blend(marine,ink,layer*.45), low=blend(ink,marine,.14*(2-layer));
      const top=blend(moss,leaf,r.in(.13,.75)), lean=r.in(-.067,.07);
      const foot=[lean*.62,1.56], belly=[lean+r.in(-.02,.03),base+r.in(.07,.14)];
      const crest=[];
      let last;
      for(let j=0;j<=22;j++) {
        const u=j/11-1;
        const y=base+.119*u*u+lean*u+.026*sin(4*u+phase)+.011*sin(11*u+3*phase)+r.in(-.006,.006);
        const q=[u*width,y];
        const tone=blend(rock,top,r.in(.23,.64));
        const ridge=[q[0]+lean*.19+r.in(-.01,.01),q[1]+r.in(.011,.033)];
        const stone=blend(rock,low,r.in(.14,.76));
        if(last) {
          tri(last.ridge,ridge,belly,last.stone,stone,low);
          tri(last.q,q,ridge,last.tone,tone,stone);
          tri(last.q,ridge,last.ridge,last.tone,stone,last.stone);
        } else tri(q,belly,foot,rock,low,ink);
        if(j===22)tri(q,belly,foot,rock,low,ink);
        last={q,ridge,tone,stone}; crest.push(q);
      }
      // Different colonies take the ledge. Group their colours and
      // root their tallest members together, away from the open water.
      const [trunk,tip]=r.pick([[sienna,rose],[aubergine,rose],[marine,leaf],[moss,lichen],[sienna,bright]]);
      const start=r.int(11)+3;
      for(let j=0;j<3+layer;j++) {
        const [x,y]=crest[r.int(6)+start];
        const size=r.in(.013,.034)*(1+layer*.26);
        if(r()<.64) {
          const sign=r()<.5?1:-1;
          fan([x,y+.005,0],size,.32*sign,.0027,layer+2,trunk,tip);
        } else {
          const colour=r.pick([leaf,moss,lichen]);
          for(let k=0;k<5;k++)kelp(x+k*.004,y+.012,r.in(1.36,3.93)*size,r.in(-.59,.58),colour);
        }
      }
      for(let n=0;n<4;n++) {
        const [x,y]=crest[r.int(17)+3], size=r.in(.014,.039),tone=r.pick([top,rock,trunk,tip]);
        for(let k=0;k<4;k++)plate(x+r.in(-.027,.026),y+.013-size*k*.24,size*(1-k*.14),tone);
      }
      cells.push({center,layer,width,first,count:points.length/8-first});
    }
  }
  return {points:new Float32Array(points),cells};
}

export function reef(gl,program) {
  const draw=program(gl,vertex,fragment);
  const vao=gl.createVertexArray(), buffer=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(let k=0;k<2;k++){
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k,4,gl.FLOAT,false,32,16*k);
  }
  gl.bindVertexArray(null);
  let seed,cells;
  return (m,s,model)=>{
    if(seed!==s.seed) {
      seed=s.seed;
      model ??= garden(seed);
      cells=model.cells;
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,model.points,gl.STATIC_DRAW);
    }
    draw.use(m,s);
    gl.bindVertexArray(vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    for(const cell of cells) {
      if(cell.layer<0) {
        gl.drawArrays(gl.TRIANGLES,cell.first,cell.count);
        continue;
      }
      if(m.tier>=2 && cell.layer===0)continue;
      if(m.tier>=3 && cell.layer===1)continue;
      const x=cell.center-m.x*(.007+.0095*cell.layer);
      const wrapped=x-1.8*Math.floor((x+.9)/1.8);
      if(abs(wrapped)<m.width/m.height*.69+cell.width+.13)gl.drawArrays(gl.TRIANGLES,cell.first,cell.count);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  };
}
