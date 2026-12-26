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
uniform vec3 tide;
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
  vec2 well=xy*.056+camera.xy*.017+tide.xy*.19;
  float cloudiness=cloud(.24*well+vec2(t*.19,-.04));
  vec3 top=mix(vec3(.054,.539,.687),vec3(.153,.761,.715),cloudiness);
  vec3 deep=mix(vec3(.016,.089,.209),vec3(.012,.24,.36),cloud(well*.34));
  top+=tide.z*vec3(.024,.062,.008);
  deep+=tide.y*vec3(.002,.013,.034);
  vec3 rgb=mix(top,deep,smoothstep(.02,.99,y));
  vec2 seaLight=plane-vec2(-.285-.125*tide.x,-1.246);
  float halo=dot(seaLight,seaLight);
  float angle=seaLight.x/(seaLight.y+.17);
  float smudge=cloud(well*.61+t*.3);
  vec2 st=vec2(angle*.34+smudge*.038,t*.16+uv.y*.011);
  float rays=cloud(st)*.67+cloud(st*3.27)*.24+cloud(st*6.6)*.09;
  float shaft=pow(rays,2.26)*(1.-.86*y);
  rgb+=vec3(.36,.401,.267)*(shaft-.126);
  rgb+=vec3(.814,.591,.23)*(.221/(.395+halo));
  float veilRay=cloud(vec2(angle*.213+tide.x*.14,.05+t*.17));
  rgb+=vec3(.53,.379,.116)*smoothstep(.39,.91,veilRay)*(.143/(.37+halo));
  rgb+=vec3(.11,.25,.45)*.094*cloud(well*.09+vec2(t*.37,-.423));

  // Look up through the moving skin of the sea. Wave crests recede
  // towards the bright opening.
  vec2 cap=vec2(plane.x*.44/(.28+y),.104/(.092+y))+camera.xy*.011;
  vec2 curl=texture(waves,cap*.27+t*.71).rb;
  vec4 w=texture(waves,cap+curl*.087+vec2(-t,t*.42));
  float lip=texture(waves,(cap+curl*.093)*1.84+vec2(t*.43,.004)).g;
  float veil=1.-smoothstep(.0,.22+.093*w.r,y);
  rgb+=vec3(.77,.64,.39)*veil*(.36*w.g+.19*lip+.41*(w.r-.51));
  rgb=mix(rgb,vec3(1.,.946,.756),min(1.,veil*.6*max(0.,1.-halo*3.)));

  // Folds in the far reef. The player can leave the opening in any
  // direction. Each plane moves a different fraction of the distance.
  for(int i=0;i<3;i++) {
    if(tier>1.5 && i==1) continue;
    float k=float(i);
    vec2 p=vec2(plane.x+camera.x*(.019+k*.017),plane.y+camera.y*(.012+k*.009));
    p*=.153+k*.059;
    float hill=ridge(vec2(p.x*.51+tide.z*.13,.18+.245*k+.051*p.y));
    float edge=.94-abs(nd.x+.25*sin(camera.x*.28+.97*k+1.5+tide.y));
    float shelf=y+.275*(hill-.5)-.178*edge-(.436+.149*k);
    float rim=smoothstep(-.072,.0,shelf)*(1.-smoothstep(.01,.112,shelf));
    vec3 rock=mix(vec3(.029,.313,.438),vec3(.019,.096,.217),k*.5);
    rock=mix(rock,vec3(.053,.464,.516),.12*hill+.66*shaft);
    rock+=vec3(.069,.172,.127)*rim*(.32+.63*veilRay);
    rgb=mix(rgb,rock,smoothstep(-.076,.047,shelf)*(.216+k*.18));
  }
  vec2 delta=sun.xy-unpose(xy)*(1.-sun.z*.052)-camera.xy;
  float light=1./(1.4+dot(delta,delta));
  rgb+=vec3(.75,.48,.092)*light*(.43+.12*sun.z);
  rgb+=glint.w*vec3(.97,.53,.16)/(1.+dot(glint.xy-unpose(xy)-camera.xy,glint.xy-unpose(xy)-camera.xy));
  rgb*=1.-.125*smoothstep(.71,1.61,length(nd));
  rgb=rgb/(1.+max(vec3(.0),rgb-.85)*.66);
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
  if(tier>1.5) {
    color=vec4(texture(distanceMap,uv).rgb,1.);
    return;
  }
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
  if(screen.y>.652 && tier<.5) {
    vec2 stepUV=vec2(.89)/vec2(textureSize(distanceMap,0));
    vec3 blur=texture(distanceMap,uv+stepUV).rgb+texture(distanceMap,uv-stepUV).rgb
       +texture(distanceMap,uv+stepUV*vec2(-1.,1.)).rgb+texture(distanceMap,uv+stepUV*vec2(1.,-1.)).rgb;
    col=mix(col,blur*.25,.72*smoothstep(.66,.85,screen.y));
  }
  col+=flash*vec3(.53,.96,1.);
  col+=.015*(texture(waves,gl_FragCoord.xy/256.).a-.5);
  color=vec4(col,1.);
}
`;
