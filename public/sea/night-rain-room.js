// What stands round the threads: the dark air, the floor, the small gold light at the far end, and somebody in a long coat.
import {NOISE} from "./night-rain-threads.js"
export const AIR_VERT = "varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,.9999,1.); }"
export const AIR_FRAG = NOISE + /* glsl */`uniform float uOpen,uTime,uAspect,uFall,uHorizon,uZoom,uGather; varying vec2 v;
float sheet(vec2 p,float n,float sp,float id){ float c=p.x*n,i=floor(c),f=fract(c)-.5,h=hash(vec2(i,id)),y=p.y*(.5+.6*h)+uFall*sp*(.7+.6*h)+h*31.,a=fract(y); return exp(-f*f*(30.+50.*h))*(.25+.75*ss(0.,.7,a)*(1.-ss(.8,1.,a)))*ss(.15,.9,h); }
void main(){ vec2 p=vec2(v.x*uAspect,v.y-uHorizon)*uZoom; if(p.y<-.06){gl_FragColor=vec4(0.,0.,0.,1.);return;} float m=vn(p*2.2+vec2(uTime*.02,-uTime*.03))*.6+vn(p*5.-uTime*.02)*.4,up=ss(-.02,.05,p.y);
  vec3 c=mix(vec3(.0025,.004,.012),vec3(.006,.010,.030),m);
  float haze=exp(-sq(p.x*1.5)-sq(max(p.y,0.)*2.1))*up; c+=vec3(.024,.040,.092)*haze*(.45+.7*m)*(1.-.45*uOpen);
  float far=(sheet(p,90.,.10,1.)*.5+sheet(p,54.,.14,2.)*.8)*up; c+=vec3(.05,.075,.14)*far*(.15+.85*exp(-dot(p,p)*1.2))*(1.-.75*uOpen)*(.5+.8*m);
  c+=vec3(.20,.085,.022)*exp(-dot(p,p)*mix(120.,18.,uOpen))*mix(.35,.75,uOpen)*up;
  gl_FragColor=vec4(c,1.); }`

export const FLOOR_VERT = "varying vec3 vP; void main(){ vP=vec3(position.x*90.,0.,position.y*100.-50.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }"
export const FLOOR_FRAG = (W, B, NEAR) => NOISE + /* glsl */`uniform float uOpen,uTime; uniform vec3 uEye,uWho,uLampAt; varying vec3 vP;
void main(){ float d=length(uEye-vP),mist=exp(-d/40.); float n=vn(vP.xz*vec2(1.6,.8)); vec3 c=vec3(.0018,.003,.009)+vec3(.018,.028,.058)*(.2+n)*exp(-sq((vP.x-uWho.x)/3.6)-sq((vP.z-uWho.z-2.)/7.))*(1.-.6*uOpen);
  c+=vec3(.022,.036,.085)*.30*(1.-mist)*exp(-sq(vP.x/26.))*(1.-.45*uOpen);
  float z=(mod(vP.z-${NEAR.toFixed(2)}+${(B / 2).toFixed(2)},${B.toFixed(2)})-${(B / 2).toFixed(2)}),x=abs(vP.x)-${W.toFixed(2)}; c+=vec3(.10,.16,.30)*uOpen*exp(-(x*x+z*z)*.35)*exp(-d/70.)*(.6+.6*n);
  // light falls in from the left between the pillars and lies in long slanting fields on the stone
  float q=mod(vP.z+vP.x*.62-3.,${B.toFixed(2)})/${B.toFixed(2)},field=ss(.05,.45,q)*(1.-ss(.55,.95,q))*exp(-sq((vP.x+1.)/7.5)); c+=vec3(.024,.038,.072)*field*(.5+.8*n)*uOpen*exp(-d/60.)*(.10+.90*ss(7.,20.,d));
  float g=length(uLampAt.xz-vP.xz); c+=vec3(.50,.28,.10)*(.25+.75*uOpen)*exp(-sq(vP.x/(1.2+.03*g)))*exp(-g/26.)*(.5+.7*n);
  gl_FragColor=vec4(c,1.); }`

export const LAMP_VERT = /* glsl */`uniform vec3 uLampAt; uniform float uLampSize; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uLampAt,1.); q.xy+=position.xy*uLampSize; gl_Position=projectionMatrix*q; }`
export const LAMP_FRAG = NOISE + /* glsl */`uniform float uGoldK,uOpen; varying vec2 v; void main(){ float r=length(v),e=1.-ss(.6,1.,r); gl_FragColor=vec4(vec3(1.,.60,.24)*e*uGoldK*(exp(-r*r*900.)*5.+exp(-r*r*60.)*.55+exp(-r*5.)*.22),0.); }`

// Somebody in a long coat, seen from behind. uArms 0: one hand lifted .. 1: both arms open
export const WHO_VERT = /* glsl */`uniform vec3 uWho; uniform float uTall; varying vec2 v; void main(){ v=position.xy*vec2(1.,1.)+vec2(0.,.0); vec4 q=viewMatrix*vec4(uWho,1.); q.xy+=vec2(position.x,position.y+1.)*uTall*.72; gl_Position=projectionMatrix*q; }`
export const WHO_FRAG = NOISE + /* glsl */`uniform float uArms,uStride,uOpen,uWalk; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
float smin(float a,float b,float k){float h=sat(.5+.5*(b-a)/k);return mix(b,a,h)-k*h*(1.-h);}
float body(vec2 p){ float w=sin(uStride)*uWalk,sway=.03*sin(uStride*.5)*uWalk; vec2 hip=vec2(0.,-.28);
  float coat=seg(p,vec2(0.,.20),vec2(sway,-.72),.115,.235); coat=max(coat,-(p.y+.80+.03*sin(p.x*16.+w)));
  float d=smin(coat,seg(p,vec2(-.10,.19),vec2(.10,.19),.075,.075),.05); d=smin(d,length((p-vec2(.0,.43))*vec2(1.08,.92))-.098,.03);
  d=min(d,seg(p,vec2(-.075,-.7),vec2(-.085,-.93+.05*max(w,0.)),.05,.045)); d=min(d,seg(p,vec2(.075,-.7),vec2(.085,-.93+.05*max(-w,0.)),.05,.045));
  vec2 e1=mix(vec2(.24,.36),vec2(.33,.27),uArms),h1=mix(vec2(.25,.68),vec2(.62,.47),uArms),e2=mix(vec2(-.19,-.04),vec2(-.33,.27),uArms),h2=mix(vec2(-.21,-.27),vec2(-.62,.47),uArms);
  d=smin(d,min(seg(p,vec2(.11,.20),e1,.062,.055),seg(p,e1,h1,.055,.030)),.03); d=smin(d,min(seg(p,vec2(-.11,.20),e2,.062,.055),seg(p,e2,h2,.055,.030)),.03); return d; }
void main(){ vec2 p=v; float d=body(p),e=max(fwidth(p.y),.006),a=1.-ss(-e,e,d),l=body(p+vec2(-.045,.035)); float rim=sq(sat((l-d)*18.))*ss(-.05,0.,d),fold=.5+.5*sin(p.x*34.+p.y*3.); 
  vec3 c=vec3(.004,.006,.014)+vec3(.55,.70,1.)*(rim*.50+.012*fold*(1.-ss(-.3,.1,p.y)))*ss(-.92,-.6,p.y); gl_FragColor=vec4(c*a,a); }`

// The dry air under the lifted hand: a little darker than the rain behind it, with a thin edge where the water runs off
export const BELL_VERT = /* glsl */`uniform vec3 uWho; uniform float uBell,uBellTall; varying vec2 v; void main(){ v=position.xy*1.15; vec4 q=viewMatrix*vec4(uWho,1.); q.xy+=vec2(v.x*uBell,(v.y+1.)*.5*uBellTall); gl_Position=projectionMatrix*q; }`
export const BELL_FRAG = NOISE + /* glsl */`uniform float uOpen,uTime; varying vec2 v; void main(){ float y=(v.y+1.)*.5,r=sqrt(v.x*v.x+y*y*step(0.,y)),foot=ss(-.05,.25,y),inside=1.-ss(.90,1.,r),edge=exp(-sq((r-.97)/.035))*(.5+.5*vn(vec2(v.x*9.,y*6.-uTime*2.))),gone=1.-ss(0.,.12,uOpen);
  float a=inside*foot*.72*gone; vec2 g=vec2(v.x,y-.34); vec3 glow=vec3(.050,.080,.150)*exp(-dot(g,g)*3.2)*1.2; gl_FragColor=vec4((vec3(.004,.008,.022)+glow)*a+vec3(.045,.065,.12)*edge*foot*gone*.35*ss(.2,1.,y),a); }`
