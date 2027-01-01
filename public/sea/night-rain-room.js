// What stands round the threads: the dark air, the floor and the small gold light at the far end, in one picture; and the dry bell with somebody in a long coat under it.
import {HALL, NOISE} from "./night-rain-threads.js"
const F = x => x.toFixed(2), {W, B, NEAR} = HALL
export const ROOM_VERT = /* glsl */`uniform mat4 uBack; uniform vec3 uEye; varying vec2 v; varying vec3 vRay; void main(){ v=position.xy; vec4 q=uBack*vec4(v,1.,1.); vRay=q.xyz/q.w-uEye; gl_Position=vec4(v,.9999,1.); }`
export const ROOM_FRAG = NOISE + /* glsl */`uniform float uOpen,uTime,uAspect,uFall,uHorizon,uZoom,uGoldK,uLampWide,uBroad; uniform vec3 uEye,uWho,uLampAt; uniform vec2 uLampSeen; varying vec2 v; varying vec3 vRay;
void main(){ vec2 p=vec2(v.x*uAspect,v.y-uHorizon)*uZoom; float air=step(0.,vRay.y),far=min(uEye.y/max(-vRay.y,1e-5),1.); vec3 P=uEye+vRay*far; float d=length(uEye-P);
  float n=mix(vn(mix(P.xz*vec2(1.6,.8),p*2.2+vec2(uTime*.02,-uTime*.03),air)),.5,(1.-air)*ss(30.,80.,d)); vec3 c;
  if(air>.5){ c=mix(vec3(.0025,.004,.012),vec3(.006,.010,.030),n); float up=.28+.72*ss(0.,.10,p.y),haze=exp(-sq(p.x*1.5)-sq(p.y*2.1))*up; c+=vec3(.024,.040,.092)*haze*(.45+.7*n)*(1.-.45*uOpen);
    // the farthest rain, too fine to stand there thread by thread
    float e=p.x*70.,i=floor(e),f=fract(e)-.5,h=fract(i*.381966+.17),y=fract(p.y*(.5+.6*h)+uFall*.12*(.7+.6*h)+h*31.),rain=exp(-f*f*(24.+40.*h))*(.25+.75*ss(0.,.7,y)*(1.-ss(.8,1.,y)))*ss(.15,.9,h);
    c+=vec3(.05,.075,.14)*rain*up*(.2+.95*exp(-dot(p,p)*1.2))*(1.-.75*uOpen)*(.5+.8*n); c+=vec3(.20,.085,.022)*exp(-dot(p,p)*mix(120.,18.,uOpen))*mix(.35,.75,uOpen)*(.35+.65*up); }
  else { float mist=exp(-d/40.); c=vec3(.0018,.003,.009)+vec3(.018,.028,.058)*(.2+n)*exp(-sq((P.x-uWho.x)/3.6/uBroad)-sq((P.z-uWho.z-2.)/7.))*(1.-.6*uOpen); c+=vec3(.022,.036,.085)*.30*(1.-mist)*exp(-sq(P.x/26.))*(1.-.45*uOpen);
    // splashes round the pillars
    float z=mod(P.z-${F(NEAR)}+${F(B / 2)},${F(B)})-${F(B / 2)},x=abs(P.x)-${F(W)}*uBroad; c+=vec3(.10,.16,.30)*uOpen*exp(-(x*x+z*z)*.35)*exp(-d/70.)*(.6+.6*n);
    // light falls in from the left between the pillars and lies in long slanting fields on the stone
    float q=mod(P.z+P.x*.62-3.,${F(B)})/${F(B)},field=ss(.05,.45,q)*(1.-ss(.55,.95,q))*exp(-sq((P.x+1.)/7.5/uBroad)); c+=vec3(.024,.038,.072)*field*(.5+.8*n)*uOpen*exp(-d/60.)*(.10+.90*ss(7.,20.,d));
    float g=length(uLampAt.xz-P.xz); c+=vec3(.50,.28,.10)*(.25+.75*uOpen)*exp(-sq(P.x/(1.2+.03*g)))*exp(-g/26.)*(.5+.7*n); }
  float r=length((v-uLampSeen)*vec2(uAspect,1.))/uLampWide; c+=vec3(1.,.60,.24)*(1.-ss(.6,1.,r))*uGoldK*(exp(-r*r*900.)*5.+exp(-r*r*60.)*.55+exp(-r*5.)*.22);
  gl_FragColor=vec4(c,1.); }`

// Two small pictures that turn to us, with one shader. uPart 0: the dry air under the lifted hand, a little darker than the rain behind it.
// 1: somebody in a long coat, seen from behind. uArms 0: one hand lifted .. 1: both arms open
export const WHO_VERT = /* glsl */`uniform vec3 uWho; uniform float uTall,uPart,uBell,uBellTall; varying vec2 v; void main(){ v=position.xy*mix(1.15,1.,uPart); vec4 q=viewMatrix*vec4(uWho,1.); q.xy+=mix(vec2(v.x*uBell,(v.y+1.)*.5*uBellTall),vec2(v.x,v.y+1.)*uTall*.72,uPart); gl_Position=projectionMatrix*q; }`
export const WHO_FRAG = NOISE + /* glsl */`uniform float uPart,uArms,uStride,uOpen,uWalk; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
float smin(float a,float b,float k){float h=sat(.5+.5*(b-a)/k);return mix(b,a,h)-k*h*(1.-h);}
float body(vec2 p){ float w=sin(uStride)*uWalk,sway=.03*sin(uStride*.5)*uWalk; vec2 hip=vec2(0.,-.28);
  float coat=seg(p,vec2(0.,.20),vec2(sway,-.72),.115,.235); coat=max(coat,-(p.y+.80+.03*sin(p.x*16.+w)));
  float d=smin(coat,seg(p,vec2(-.10,.19),vec2(.10,.19),.075,.075),.05); d=smin(d,length((p-vec2(.0,.43))*vec2(1.08,.92))-.098,.03);
  d=min(d,seg(p,vec2(-.075,-.7),vec2(-.085,-.93+.05*max(w,0.)),.05,.045)); d=min(d,seg(p,vec2(.075,-.7),vec2(.085,-.93+.05*max(-w,0.)),.05,.045));
  vec2 e1=mix(vec2(.24,.36),vec2(.33,.27),uArms),h1=mix(vec2(.25,.68),vec2(.62,.47),uArms),e2=mix(vec2(-.19,-.04),vec2(-.33,.27),uArms),h2=mix(vec2(-.21,-.27),vec2(-.62,.47),uArms);
  d=smin(d,min(seg(p,vec2(.11,.20),e1,.062,.055),seg(p,e1,h1,.055,.030)),.03); d=smin(d,min(seg(p,vec2(-.11,.20),e2,.062,.055),seg(p,e2,h2,.055,.030)),.03); return d; }
void main(){ vec2 p=v; if(uPart<.5){ float y=(p.y+1.)*.5,r=sqrt(p.x*p.x+y*y*step(0.,y)),foot=ss(-.05,.25,y),gone=1.-ss(0.,.12,uOpen),edge=exp(-sq((r-.97)/.035))*.35*ss(.2,1.,y),inside=(1.-ss(.90,1.,r))*foot*.72*gone; vec2 g=vec2(p.x,y-.34);
    gl_FragColor=vec4((vec3(.004,.008,.022)+vec3(.060,.096,.180)*exp(-dot(g,g)*3.2))*inside+vec3(.034,.049,.09)*edge*foot*gone,inside); return; }
  float d=body(p),e=max(fwidth(p.y),.006),a=1.-ss(-e,e,d),l=d-.045*dFdx(d)/max(dFdx(p.x),1e-5)+.035*dFdy(d)/max(abs(dFdy(p.y)),1e-5)*sign(dFdy(p.y)+1e-9); float rim=sq(sat((l-d)*18.))*ss(-.05,0.,d),fold=.5+.5*sin(p.x*34.+p.y*3.); 
  vec3 c=vec3(.004,.006,.014)+vec3(.55,.70,1.)*(rim*.50+.012*fold*(1.-ss(-.3,.1,p.y)))*ss(-.92,-.6,p.y); gl_FragColor=vec4(c*a,a); }`
