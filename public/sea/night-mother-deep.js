// Round her: clear dark air, warm motes, and her kind. Hundreds of lights going up, each beating in its own time.
import {SUMS} from "./night-mother-shape.js"
export const AIR_FRAG = SUMS + /* glsl */`varying vec2 v; uniform vec2 uAt; uniform float uAspect,uAlive,uGlow,uOpen;
void main(){ vec2 p=(v-uAt)*vec2(uAspect,1.); float d=length(p*vec2(1.,.8)),h=v.y;
  vec3 c=mix(vec3(.0025,.0035,.014),vec3(.005,.010,.038),ss(.0,.75,h)); c+=vec3(.004,.020,.045)*ss(.45,1.1,h);
  c+=(vec3(.15,.040,.10)*exp(-d*5.)+vec3(.014,.011,.055)*exp(-d*2.4))*uAlive*uGlow; gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)*.0012,1.)*uOpen; }`

// what: sideways, where on its way up, how far, seed
export const KIN_VERT = SUMS + /* glsl */`attribute vec4 what; uniform mat4 uFrame; uniform vec2 uSee; uniform float uTime,uCall,uCallGlow,uAlive,uOpen,uMetre; varying vec2 vQ; varying float vBeat,vSeed,vDim,vFar; 
void main(){ float stray=what.z,sd=what.w,own=3.2+2.6*fract(sd*7.3),ph=fract(uTime/own+sd),beat=ss(0.,.18,ph)*(1.-ss(.26,.85,ph));
  float way=fract(what.y+uTime*(.0055+.003*fract(sd*3.7))+.0016*beat),d=mix(mix(100.,15.,pow(max(way,0.),1.9)),stray,step(1.,stray)),y=mix(-.95,1.45,way)+.24*sin(sd*50.),x=stray>=1.?what.x*1.3:.10+(.24+.72*way)*sin(way*5.6-2.2)+what.x*(.62+.5*way);
  if(stray<1.)d*=mix(.62,2.6,sq(fract(sd*23.1)));
  vec3 p=(uFrame*vec4(x*uSee.x*d,y*uSee.y*d,-d,1.)).xyz; float size=(1.05+.75*fract(sd*11.7)),lean=.5*sin(sd*40.)+.10*sin(uTime*.2+sd*9.);
  vec2 q=position.xy*vec2(.62,1.); vQ=q; q=vec2(q.x*cos(lean)-q.y*sin(lean),q.x*sin(lean)+q.y*cos(lean))*size*1.9;
  vec4 e=modelViewMatrix*vec4(p,1.); e.xy+=q*uMetre; gl_Position=projectionMatrix*e; vBeat=beat; vSeed=sd; vFar=ss(9.,85.,d);
  float answer=uCallGlow*exp(-sq((d-uCall)/7.)); vDim=uOpen*uAlive*mix(.62,1.,ss(-.5,.4,y))*ss(0.,.10,way)*ss(1.,.90,way)*mix(.34,.62,vFar)*(.55+.45*beat+1.4*answer); }`
export const KIN_FRAG = SUMS + /* glsl */`uniform float uTime; varying vec2 vQ; varying float vBeat,vSeed,vDim,vFar;
void main(){ vec2 p=vQ-vec2(0.,.34); float w=.40*(1.-.26*vBeat),h=.33*(1.+.22*vBeat),soft1=.02+.04*vFar;
  float y=max(p.y,0.)/h,x=p.x/(w*sqrt(max(.02,1.-min(y*y,.98)))),top=ss(1.+soft1*3.,1.-soft1*3.,length(vec2(p.x/w,p.y/(p.y>0.?h:w*.30))));
  float ang=asin(clamp(x,-1.,1.)),mouth=ss(1.1,.8,length(vec2(p.x/w,p.y/(w*.30)))),stripe=.5+.5*cos(ang*8.+vSeed*6.),rim=exp(-sq((length(vec2(p.x/w,p.y/(w*.30)))-1.)/.16))*step(p.y,.03);
  float core=exp(-dot(p-vec2(0.,.10),p-vec2(0.,.10))*26.),edge=pow(abs(clamp(x,-1.,1.)),4.);
  vec3 warm=mix(vec3(1.,.26,.22),vec3(.50,.14,.95),fract(vSeed*5.1)),cool=vec3(.20,.42,1.); warm=mix(warm,cool,.25+.5*vFar);
  vec3 c=warm*top*(.06+.55*stripe*stripe*(1.-.4*vFar)+.28*core+.40*edge)+cool*rim*.55+vec3(1.,.50,.20)*core*.30;
  float down=-p.y+.02; if(down>0.&&down<1.3){ float s=0.; for(int i=0;i<4;i++){ float k=float(i)-1.5,at=k*w*.42*(1.+.5*down)+.055*sin(down*7.-uTime*.9+k*2.+vSeed*30.)*ss(0.,.5,down); s+=exp(-sq((p.x-at)/(.018+.05*down*(.4+.6*fract(k*.37+vSeed)))))*(.6+.4*sin(k*9.)); }
    c+=mix(warm,cool,down)*s*.42*ss(1.25,.1,down)*ss(0.,.05,down); }
  c+=warm*exp(-dot(p,p)*7.)*.035*ss(1.,.7,length(vQ)); gl_FragColor=vec4(c*vDim,top*.55*min(1.,vDim*4.)); }`

export const MOTE_VERT = SUMS + /* glsl */`attribute vec4 what; uniform float uTime,uTall,uOpen,uMetre; uniform vec3 uEye; varying float vGlow;
void main(){ vec3 p=what.xyz; float s=what.w; p.y=mod(p.y+uTime*(.008+.012*s)+1.,2.)-1.; p.x+=.05*sin(uTime*.2+s*40.); p.z+=.05*cos(uTime*.17+s*60.);
  vec4 e=modelViewMatrix*vec4(uEye+vec3(p.x*1.1,p.y*1.2,p.z*1.1-.55),1.); gl_Position=projectionMatrix*e; float d=max(.05,-e.z/uMetre); gl_PointSize=clamp(uTall*.0032*(.5+s)/d,1.5,uTall*.012);
  vGlow=uOpen*ss(.10,.3,d)*(.35+.65*sq(sin(uTime*(.3+.4*s)+s*50.)))*ss(1.,.8,abs(p.y)); }`
export const MOTE_FRAG = SUMS + /* glsl */`varying float vGlow; uniform float uAlive; void main(){ vec2 p=gl_PointCoord*2.-1.; gl_FragColor=vec4(mix(vec3(1.,.55,.22),vec3(.9,.6,.8),uAlive)*exp(-dot(p,p)*3.5)*ss(1.,.7,length(p))*vGlow*.55,0.); }`
