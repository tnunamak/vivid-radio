import { view } from "./skin.mjs";
import { random, mix } from "../../kit/run.mjs";

// Small, tileable fields shared by the surface, shafts, distant hills
// and light on the scales. The green channel traces refracted ridges.
export function currents() {
  const r=random(5102), seeds=Array.from({length:256},()=>[r(),r(),r()]);
  const data=new Uint8Array(256*256*4);
  const cell=(x,y)=>seeds[(x&15)+(y&15)*16];
  const s=t=>t*t*(3-2*t);
  for(let j=0;j<256;j++) for(let i=0;i<256;i++) {
    const x=i/16,y=j/16,u=i>>4,v=j>>4;
    let first=10,second=10;
    for(let a=u-1;a<=u+1;a++) for(let b=v-1;b<=v+1;b++) {
      const p=cell(a,b);
      const dd=(x-a-p[0])**2+(y-b-p[1])**2;
      if(dd<first){second=first;first=dd;} else if(dd<second) second=dd;
    }
    const dx=s(x-u),dy=s(y-v);
    const top=mix(cell(u,v)[2],cell(u+1,v)[2],dx);
    const low=mix(cell(u,v+1)[2],cell(u+1,v+1)[2],dx);
    const k=(j*256+i)*4;
    data[k]=mix(top,low,dy)*255;
    data[k+1]=255/(1+22*(second-first)**1.36);
    data[k+2]=255*Math.min(1,first);
    data[k+3]=255*r();
  }
  return data;
}

export const surface = `#version 300 es
out vec2 screen;
void main(){
  vec2 xy=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  screen=vec2(xy.x,1.-xy.y);
  gl_Position=vec4(xy*2.-1.,.999,1.);
}
`;

export const sea = `#version 300 es
precision highp float;
in vec2 screen;
uniform sampler2D waves;
uniform vec4 glint;
out vec4 color;
`+view+`
float cloud(vec2 p) {return texture(waves,p).r;}
float ridge(vec2 p) {
  return cloud(p)*.5+cloud(p*2.21)*.25+cloud(p*5.07)*.145+cloud(p*13.2)*.105;
}
void main(){
  vec2 uv=screen;
  vec2 nd=uv*2.-1.;
  vec2 xy=nd/camera.zw;
  float iso=camera.w/camera.z;
  vec2 plane=vec2(nd.x*iso,nd.y);
  float y=uv.y, t=time*.017;
  vec2 well=xy*.061+camera.xy*.017;
  float cloudiness=cloud(.24*well+vec2(t*.19,-.04));
  vec3 top=mix(vec3(.046,.595,.75),vec3(.113,.798,.754),cloudiness);
  vec3 deep=mix(vec3(.023,.112,.245),vec3(.014,.256,.368),cloud(well*.34));
  vec3 rgb=mix(top,deep,smoothstep(.02,.99,y));
  vec2 seaLight=plane-vec2(-.34,-1.19);
  float halo=dot(seaLight,seaLight);
  float angle=seaLight.x/(seaLight.y+.17);
  float smudge=cloud(well*.61+t*.3);
  vec2 st=vec2(angle*.34+smudge*.038,t*.16+uv.y*.011);
  float rays=cloud(st)*.67+cloud(st*3.27)*.24+cloud(st*6.6)*.09;
  float shaft=pow(rays,2.)*(1.-.86*y);
  rgb+=vec3(.41,.442,.297)*(shaft-.12);
  rgb+=vec3(.89,.666,.29)*(.206/(.311+halo));

  // Look up through the moving skin of the sea. Wave crests recede
  // towards the bright opening.
  vec2 cap=vec2(plane.x*.44/(.28+y),.104/(.092+y))+camera.xy*.011;
  vec2 curl=texture(waves,cap*.27+t*.71).rb;
  vec4 w=texture(waves,cap+curl*.087+vec2(-t,t*.42));
  float lip=texture(waves,(cap+curl*.093)*1.84+vec2(t*.43,.004)).g;
  float veil=1.-smoothstep(.0,.27+.093*w.r,y);
  rgb+=vec3(.65,.62,.41)*veil*(.45*w.g+.22*lip+.4*(w.r-.34));
  rgb=mix(rgb,vec3(.928,.99,.803),min(1.,veil*.4*max(0.,1.-halo*3.)));

  // Folds in the far reef. The player can leave the opening in any
  // direction. Each plane moves a different fraction of the distance.
  for(int i=0;i<3;i++) {
    float k=float(i);
    vec2 p=vec2(plane.x+camera.x*(.017+k*.012),plane.y+camera.y*(.012+k*.009));
    p*=.135+k*.039;
    float hill=ridge(vec2(p.x*.41,.21+.21*k+.034*p.y));
    float edge=.9-abs(nd.x+.23*sin(camera.x*.28+.9*k+1.5));
    float shelf=y+.36*(hill-.5)-.19*edge-(.38+.159*k);
    float rim=smoothstep(-.063,.0,shelf)*(1.-smoothstep(.01,.046,shelf));
    vec3 rock=mix(vec3(.062,.437,.532),vec3(.023,.095,.22),k*.5);
    rock=mix(rock,vec3(.053,.52,.54),.24*hill+.68*shaft);
    rock+=vec3(.12,.179,.10)*rim;
    rgb=mix(rgb,rock,smoothstep(-.052,.032,shelf)*(.23+k*.18));
  }
  vec2 delta=sun.xy-unpose(xy)*(1.-sun.z*.052)-camera.xy;
  float light=1./(1.4+dot(delta,delta));
  rgb+=vec3(.75,.48,.092)*light*(.43+.12*sun.z);
  rgb+=glint.w*vec3(.97,.53,.16)/(1.+dot(glint.xy-unpose(xy)-camera.xy,glint.xy-unpose(xy)-camera.xy));
  rgb*=1.-.14*smoothstep(.67,1.61,length(nd));
  rgb+=.013*(texture(waves,gl_FragCoord.xy/256.).a-.5);
  color=vec4(rgb,1.);
}
`;

// A small, soft image for the distant water. The ripples refract it,
// leaving the teeth, the light and the near side of a knot sharp.
export const lens = `#version 300 es
precision highp float;
in vec2 screen;
uniform sampler2D waves;
uniform sampler2D distanceMap;
uniform vec4 ripples[4];
out vec4 color;
`+view+`
void main(){
  vec2 uv=vec2(screen.x,1.-screen.y);
  vec2 p=vec2(uv.x*camera.w/camera.z,uv.y);
  vec2 bend=texture(waves,p*.31+time*vec2(.019,-.011)).rb;
  uv+=(bend-.37)*.0033;
  vec2 xy=unpose((screen*2.-1.)/camera.zw)+camera.xy;
  float flash=0.;
  for(int i=0;i<4;i++) {
    vec4 q=ripples[i];
    float t=q.z;
    if (t>=1.1) continue;
    vec2 d=xy-q.xy;
    float len=length(d), phase=len-t*5.8;
    float amp=(1.-t*.88)*q.w/(1.+3.2*phase*phase);
    uv+=pose(d)*vec2(.013,-.008)*amp*sin(phase*7.)/(len+.05);
    flash+=amp*.2;
  }
  vec3 col=texture(distanceMap,uv).rgb;
  col+=flash*vec3(.53,.96,1.);
  col+=.015*(texture(waves,gl_FragCoord.xy/256.).a-.5);
  color=vec4(col,1.);
}
`;
