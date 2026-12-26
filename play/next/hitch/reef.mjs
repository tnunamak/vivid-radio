// A reef is a ridge with colonies growing on its lit edge. Only the
// branches sway. The shelf, the root and the first fork stay together.
import { random, mix } from "../../kit/run.mjs";
import { view } from "./skin.mjs";
const { sin,cos,PI,max }=Math;
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 point;
layout(location=1) in vec4 colour;
out vec3 pigment;
out vec3 where;
`+view+`
void main(){
  float layer=point.w, breeze=colour.w;
  float z=layer*.5;
  // The ledges are far below the duel. The nearer ones move farther
  // past the lens and catch more of the sun.
  float center=mod(point.z-camera.x*mix(.007,.025,z)+.9,1.8)-.9;
  float appear=clamp(sqrt(camera.z*3.55),.71,1.14);
  float x=center+point.x;
  float y=point.y-.045*sin(camera.y*.173+3.7*point.z)-.018*z*camera.y/(1.+abs(camera.y)*.26);
  float turn=time*.89+point.z*27.+point.y*4.;
  x+=breeze*.036*(sin(turn)+.16*sin(3.1*turn+.27));
  y+=breeze*.01*cos(turn*1.43);
  float scale=mix(1.,appear,.48*z+.11);
  x*=scale;
  y=.57+(y-.57)*scale;
  float w=camera.w/camera.z;
  gl_Position=vec4(x*2./w,1.-2.*y,.981,1.);
  pigment=colour.rgb;
  where=vec3(x,y-.5,z);
}
`;
const fragment=`#version 300 es
precision highp float;
in vec3 pigment;
in vec3 where;
out vec4 color;
`+view+`
void main(){
  vec2 lamp=pose(sun.xy-camera.xy)*(.5*camera.w)/(1.-sun.z*.052);
  vec2 d=lamp-where.xy;
  float halo=.006/(.021+dot(d,d));
  float glaze=.052+.074*sin(where.x*11.+where.y*7.+time*.45);
  vec3 glass=vec3(.043,.47,.53)+vec3(.018,.16,.10)*glaze;
  float haze=clamp(.59-.51*where.z-.71*where.y,.025,.73);
  vec3 c=mix(pigment,glass,haze);
  c+=vec3(1.,.75,.37)*halo*(.27+.59*where.z);
  color=vec4(c,1.);
}
`;
const blend=(a,b,u)=>a.map((q,i)=>mix(q,b[i],u));
const scale=(a,u)=>a.map(q=>q*u);
const ink=[.027,.044,.146], marine=[.044,.206,.312], leaf=[.101,.644,.645];
const sienna=[.72,.204,.344], rose=[.959,.463,.427], bright=[1.,.788,.397];
const lichen=[.333,.73,.548], moss=[.138,.424,.517];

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
    const l=size*r.in(.79,1.14), turn=dir+r.in(-.24,.24);
    const b=[a[0]+l*sin(turn),a[1]-l*cos(turn),a[2]+l*1.32];
    const tint=blend(tone,top,.22);
    stem(a,b,width,width*.69,turn,tone,tint);
    if(level>0) {
      const fork=r.in(.18,.62);
      fan(b,size*r.in(.55,.9),turn+fork,width*.63,level-1,tint,top);
      fan(b,size*r.in(.61,.97),turn-fork,width*.68,level-1,tint,top);
    } else {
      stem(b,[b[0]+l*.23*sin(turn),b[1]-l*.31*cos(turn),b[2]],width*.88,.00036,turn,top,top);
    }
  }
  function kelp(x,y,length,lean,colour) {
    let p=[x,y,0],w=.002;
    const twist=r.in(-.6,.6),phase=r.in(0,6.28);
    for(let j=1;j<=8;j++) {
      const u=j/8, k=lean+twist*sin(phase+u*6);
      const q=[p[0]+length*sin(k)/8,p[1]-length*cos(k)/8,u*length*2.8];
      const width=length*.083*sin(PI*u)*(.68+.27*sin(u*11+phase));
      stem(p,q,w,width,k,blend(ink,colour,u*.89),blend(ink,colour,u));
      p=q;w=width;
    }
  }
  function shelf(x,y,size,tone) {
    const lean=r.in(-.16,.1), st=[x,y+.31*size], offset=r.in(-.18,.18);
    let q=[x-size,y-lean*size];
    for(let i=1;i<=10;i++) {
      const u=PI*i/10;
      const pt=[x-size*cos(u),y-size*(lean*cos(u)+sin(u)*(.24+offset+.036*sin(4*u)))];
      const shade=.62+.42*sin(u)+r.in(-.13,.12);
      tri(st,q,pt,scale(tone,.22),scale(tone,shade),scale(tone,shade));
      q=pt;
    }
  }
  // The seed changes the type of colony and the bend of every shelf.
  // Keep a wide clear channel at the first opening.
  for(layer=0;layer<3;layer++) {
    const spacing=[.266,.302,.36][layer], n=Math.round(1.8/spacing);
    for(let i=0;i<n;i++) {
      center=i*1.8/n-.9+r.in(-.048,.048);
      const first=points.length/8;
      const base=.69+.104*layer+r.in(-.06,.092)+(Math.abs(center)<.095 ? .14 : 0);
      const width=spacing*r.in(.75,1.18), phase=r.in(0,6);
      const rock=blend(marine,ink,layer*.46);
      const top=blend(moss,leaf,r.in(.12,.73));
      let last;
      const crest=[];
      for(let j=0;j<=32;j++) {
        const u=j/16-1;
        const y=base+.18*u*u+.037*sin(4*u+phase)+.011*sin(15*u+3*phase)+r.in(-.007,.007);
        const q=[u*width,y],low=[u*width,1.45];
        const tint=blend(top,rock,r.in(.27,.75));
        const ridge=[q[0]+.007,q[1]+r.in(.011,.041)];
        if(last) {
          tri(last.ridge,ridge,low,last.dull,rock,ink);
          tri(last.ridge,low,last.low,last.dull,ink,ink);
          tri(last.q,q,ridge,last.tint,tint,rock);
          tri(last.q,ridge,last.ridge,last.tint,rock,last.dull);
        }
        last={q,ridge,low,tint,dull:scale(rock,r.in(.71,1.4))};
        crest.push(q);
      }
      const palette=r.pick([[sienna,rose],[sienna,bright],[marine,leaf],[moss,lichen]]);
      for(let j=0;j<(layer===0?4:7);j++) {
        const [x,y]=crest[r.int(27)+3];
        const size=r.in(.014,.042)*(1+.22*layer);
        if(r()<.57) {
          const sign=r()<.5?1:-1;
          fan([x,y+.005,0],size,.44*sign,.0037,layer+1,palette[0],palette[1]);
        } else {
          for(let k=0;k<5;k++) kelp(x+k*.005,y+.013,r.in(1.1,3.7)*size,r.in(-.55,.55),r.pick([leaf,moss,lichen]));
        }
      }
      for(let j=0;j<18;j++) {
        const [x,y]=crest[r.int(27)+3];
        const size=r.in(.008,.027);
        shelf(x,y+r.in(-.006,.024),size,r.pick([top,rock,palette[0],palette[1]]));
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
  return (m,s)=>{
    if(seed!==s.seed) {
      seed=s.seed;
      const model=garden(seed);
      cells=model.cells;
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,model.points,gl.STATIC_DRAW);
    }
    draw.use(m,s);
    gl.bindVertexArray(vao);
    for(const cell of cells) {
      const x=cell.center-m.x*(.007+.009*cell.layer);
      const wrapped=x-1.8*Math.floor((x+.9)/1.8);
      if(Math.abs(wrapped)<m.width/m.height*.64+cell.width+.13) gl.drawArrays(gl.TRIANGLES,cell.first,cell.count);
    }
    gl.bindVertexArray(null);
  };
}
