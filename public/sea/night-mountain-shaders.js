// Stone, air, lanterns and the small person. All colours are linear light: amber from the lanterns, one cool rim from a moon that stands behind.
import {NOISE} from "./night-silk-petals.js"
const WARM = "vec3(1.,.47,.13)", COOL = "vec3(.30,.50,1.)"

// bake: how open a place is, and how much of the left valley, the right valley and the moon it can see
const LIVE = /* glsl */`uniform float uBow,uBreath,uLift; uniform vec3 uPivot;
void bow(inout vec3 p,inout vec3 n){ float w=uBow*smoothstep(5.5,7.3,p.y),c=cos(w),s=sin(w); p-=uPivot; p=vec3(p.x,p.y*c-p.z*s,p.z*c+p.y*s)+uPivot; n=vec3(n.x,n.y*c-n.z*s,n.z*c+n.y*s); p.y+=uBreath*.05; p.z+=uBreath*.02; }
void sigh(inout vec3 p){ float w=uLift*smoothstep(1.6,2.5,p.y)*smoothstep(.9,2.3,p.z); p.y+=w; p.z-=.2*w; p.y+=uBreath*.05*smoothstep(3.,6.,p.y); p.z+=uBreath*.07*exp(-(p.y-5.2)*(p.y-5.2)*.5)*smoothstep(-.2,.8,p.z); }
`
export const STONE_VERT = LIVE + /* glsl */`attribute vec4 bake; varying vec2 vS; varying vec3 vP,vN,vQ; varying vec4 vB;
void main(){ vec3 p=position,n=normal; vQ=p; vB=bake;
#ifdef HEAD
 bow(p,n);
#else
 sigh(p);
#endif
 vP=p; vN=n; vec4 q=projectionMatrix*modelViewMatrix*vec4(p,1.); vS=q.xy/max(q.w,.01)*.5+.5; gl_Position=q; }`
export const AIR = /* glsl */`uniform float uMoon,uLit; uniform vec2 uGlowAt; uniform float uAspect;
vec3 night(vec2 v){ vec2 p=(v-uGlowAt)*vec2(uAspect,1.); float r=length(p*vec2(1.,.8)); vec3 c=mix(vec3(.004,.007,.020),vec3(.010,.018,.046),exp(-r*1.5)); c+=vec3(.045,.085,.19)*exp(-r*r*7.)*uMoon; c+=vec3(.060,.022,.010)*uLit*exp(-sq((v.y-.44)*3.6)); return c*mix(.45,1.,ss(.02,.5,v.y)); }`
export const STONE_FRAG = NOISE + AIR + /* glsl */`uniform float uClimb,uWarm,uLamp,uTime,uPalm,uNear,uOpen; uniform vec4 uHerAt,uHerLight; uniform vec3 uEye,uLampAt,uPalmAt,uPool[3]; varying vec2 vS; uniform float uPoolLight[3]; varying vec3 vP,vN,vQ; varying vec4 vB;
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP);
vec3 Q=vQ;float a=vn(vec2(Q.x*.9+Q.z*.7,Q.y*2.2+Q.z*.5)),b=vn(vec2((Q.x+Q.z)*4.3,Q.y*6.5-Q.z*2.)),c0=vn(vec2(Q.x*15.-Q.z*9.,Q.y*13.+Q.z*8.));float h=a*.085+b*.018+c0*.004+.016*vn(vec2(Q.y*9.+a*3.,Q.x*.6+Q.z*.6));
 vec3 dx=dFdx(vP),dy=dFdy(vP);float det=dot(dx,cross(dy,N));N=normalize(abs(det)*N-sign(det)*(dFdx(h)*cross(dy,N)+dFdy(h)*cross(N,dx))*.55+N*1e-9);
 vec3 stone=mix(vec3(.30,.33,.42),vec3(.56,.56,.60),.55*a+.35*b+.1*c0);
 vec3 c=stone*max(vB.x,(1.-uOpen)*.35)*vec3(.020,.034,.080)*(.55+.45*N.y)*(.6+.8*uMoon);
 float m=sat(dot(N,vec3(-.56,.62,-.55)))*vB.w,edge=pow(sat(1.-dot(N,V)),3.);c+=stone*${COOL}*uMoon*(m*.50+edge*.10*vB.x*ss(-.3,.6,N.y-.5*N.x));
 float climb=1.-ss(uClimb-1.9,uClimb+.1,vP.y+.9*(a-.5)+.105*abs(vP.x));
 float l=sat(dot(N,vec3(-.56,-.16,.81))*.85+.15)*vB.y,r=sat(dot(N,vec3(.78,-.24,.58))*.85+.15)*vB.z;
 c+=stone*mix(vec3(1.,.30,.06),vec3(1.,.51,.17),r)*uWarm*climb*vB.x*(r*r*.95+l*l*.07+.014)*mix(.05,1.,ss(-.2,3.4,vP.y))*(.70+.45*exp(-sq(vP.y-7.6)*.49));
 vec3 d;float q;for(int i=0;i<3;i++){ d=uPool[i]-vP;q=dot(d,d);c+=stone*${WARM}*uPoolLight[i]*vB.x*sat(dot(N,d)/sqrt(q+.01)*.8+.2)/(1.+q*.55);}
 d=uLampAt-vP;q=dot(d,d);c+=stone*vec3(1.,.50,.16)*uLamp*(.3+.7*vB.x)*sat(dot(N,d)/sqrt(q+.001)*.85+.15)/(.10+q*1.1);
 d=uPalmAt-vP;q=dot(d,d);c+=stone*vec3(1.,.52,.17)*vB.x*sat(dot(N,d)/sqrt(q+.001)*.8+.2)*(uPalm/(.22+q*.9)+uNear*ss(1.5,9.,q)/(1.+q*.09));
 d=uHerAt.xyz-vP;q=dot(d,d);c+=stone*uHerLight.rgb*sat(dot(N,d)/sqrt(q+.01))/(1.+q*uHerLight.w);
 c=mix(c,night(vS),(1.-ss(.1,2.7,vP.y+.5*(a-.5)))*uOpen);gl_FragColor=vec4(c,1.);}`

export const PINE_VERT = LIVE + /* glsl */`attribute vec4 root; varying vec3 vP; varying float vH,vX; uniform float uTime;
void main(){ vec3 b=root.xyz,n=vec3(0.,1.,0.); float s=abs(root.w); if(root.w<0.)bow(b,n); else sigh(b); vec3 up=normalize(mix(n,vec3(0.,1.,0.),.6)); vec3 q=position; q.x+=q.y*q.y*.05*sin(uTime*.7+b.x*3.+b.y); vec3 p=b+s*(vec3(q.x,0.,q.z)+up*q.y); vP=p; vH=q.y; vX=position.x*3.; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`
export const PINE_FRAG = NOISE + /* glsl */`uniform float uMoon,uWarm,uClimb,uLamp; uniform vec3 uLampAt; uniform vec4 uHerAt,uHerLight; varying vec3 vP; varying float vH,vX; void main(){ float climb=1.-ss(uClimb-1.9,uClimb+.1,vP.y); vec3 c=vec3(.004,.008,.016)+vec3(.05,.085,.15)*uMoon*sat(-vX*.6+.25)*vH+vec3(.15,.062,.012)*uWarm*climb*sat(vX*.7+.35)*(.3+.7*vH)*ss(0.,3.,vP.y); vec3 d=uLampAt-vP; c+=vec3(.22,.12,.035)*uLamp/(.12+dot(d,d)*1.2); d=uHerAt.xyz-vP; c+=vec3(.16,.20,.14)*uHerLight.rgb/(1.+dot(d,d)*uHerLight.w); gl_FragColor=vec4(c,1.); }`

export const SKY_VERT = "varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,.9999,1.); }"
export const SKY_FRAG = NOISE + AIR + /* glsl */`uniform float uTime,uOpen; varying vec2 v; void main(){ vec3 c=night(v); float m=vn(v*vec2(3.,7.)+vec2(uTime*.012,0.))*.6+vn(v*vec2(7.,17.)-vec2(uTime*.02,0.))*.4; c*=mix(1.,.55+.9*m,ss(.34,.52,v.y));
 vec2 s=v*vec2(uAspect,1.)*46.,i=floor(s); float k=hash(i); vec2 o=fract(s)-.5-.6*(vec2(hash(i+7.),hash(i+19.))-.5); c+=vec3(.55,.68,1.)*step(.90,k)*exp(-dot(o,o)*260.)*(.25+.5*hash(i+3.))*ss(.45,.8,v.y); gl_FragColor=vec4(c*uOpen,uOpen); }`

// The many: a: place round the figure, how far out, how late it rises (units of way), a number of its own. One paper lantern is a small lit shape that always faces us.
const FLY = /* glsl */`uniform float uWay,uTime,uGone,uSize,uBroad; uniform vec3 uEye;
vec3 fly(vec4 a,out float near){ float way=uWay-a.z,top=19.,y=way<0.?way:mod(way,top),own=a.w,z=a.y; y-=1.8; float wide=(21.-z)*.40*uBroad; vec3 p=vec3((a.x+.20*sin(y*.34+z*.35+uTime*.03)+.05*sin(y*.9-z))*wide,y+.12*sin(uTime*.5+own*60.),z+.3*sin(uTime*.2+own*40.)); float keep=ss(0.,3.,p.z)*exp(-sq((p.y-6.6)/3.2)); p.x+=(p.x<0.?-1.:1.)*2.6*keep*exp(-sq(p.x/2.4)); near=ss(-1.1,.3,y)*(1.-ss(top-4.5,top-1.5,y))*ss(5.5,9.,length(uEye-p))*(1.-ss(own*.7,own*.7+.3,uGone)); return p; }`
export const MANY_VERT = NOISE + FLY + /* glsl */`attribute vec4 a; varying vec2 v; varying float vOwn,vBig; uniform float uPixel;
void main(){ float k; vec3 p=fly(a,k); vec4 q=modelViewMatrix*vec4(p,1.); float s=uSize*(.75+.5*fract(a.w*7.))*k,px=uPixel*-q.z; vBig=s/px; s=max(s,px*1.1*k); q.xy+=position.xy*s*3.; v=position.xy*3.; vOwn=a.w; gl_Position=projectionMatrix*q; }`
const PAPER = /* glsl */`vec4 paper(vec2 p,float e){ float w=mix(.52,.80,ss(-1.,.55,p.y))*sqrt(sat((1.02-p.y)/.45)),d=max(abs(p.x)-w,abs(p.y)-1.); float body=1.-ss(-e,e,d),f=ss(1.1,-1.,p.y); vec3 c=mix(vec3(.85,.24,.035),vec3(2.6,1.45,.50),f*f)*(.75+.25*(1.-sq(p.x/max(w,.1)))); c+=vec3(2.5,1.9,1.)*exp(-dot(p-vec2(0.,-.75),p-vec2(0.,-.75))*9.); return vec4(c*body,body); }`
export const MANY_FRAG = NOISE + PAPER + /* glsl */`uniform float uGlow,uTime; varying vec2 v; varying float vOwn,vBig; void main(){ float e=clamp(1.2/max(vBig,.5),.04,.9); vec4 c=paper(v,e); float r=dot(v,v); c.rgb*=.85+.15*sin(uTime*2.+vOwn*50.); c.rgb+=vec3(1.,.40,.09)*exp(-r*.75)*.20*(1.-ss(6.,9.,r)); gl_FragColor=vec4(c.rgb*uGlow,c.a*.9); }`

export const LAMP_VERT = /* glsl */`uniform vec3 uLampAt; uniform float uLampSize; varying vec2 v; void main(){ v=position.xy*9.; vec4 q=modelViewMatrix*vec4(uLampAt,1.); q.xy+=position.xy*9.*uLampSize; gl_Position=projectionMatrix*q; }`
export const LAMP_FRAG = NOISE + PAPER + /* glsl */`uniform float uLampGlow; varying vec2 v; void main(){ float r=length(v); vec4 c=paper(v,max(fwidth(v.x)*1.2,.03)); c.rgb+=vec3(1.,.42,.11)*(exp(-r*r*.35)*.34+exp(-r*.62)*.13)*(1.-ss(6.,9.,r)); gl_FragColor=vec4(c.rgb*uLampGlow,c.a*min(uLampGlow,1.)); }`

// Somebody kneels, seen from behind and a little from the side; the arms go up with the lantern
// Banks of cloud, lit by the moon: in the quiet picture they hide the breast's shadow and what lies under the terrace, and go when the light comes
export const CLOUD_VERT = /* glsl */`attribute vec4 at; attribute vec3 kind; uniform float uBroad,uCloud; uniform vec3 uLampAt; varying vec2 v; varying vec3 vK; varying vec2 vL; varying float vD,vY; void main(){ v=position.xy; vK=kind; vec4 q=modelViewMatrix*vec4(at.xyz,1.),l=modelViewMatrix*vec4(uLampAt,1.); q.xy+=position.xy*at.w*vec2(mix(1.,uBroad,.6*step(1.2,at.w)),kind.x); vL=q.xy/-q.z*3.-l.xy/-l.z*3.; vD=q.z-l.z; gl_Position=projectionMatrix*q; vY=gl_Position.y/max(gl_Position.w,.01); if(kind.y>=0.&&uCloud<.004)gl_Position=vec4(2.,2.,2.,1.); }`
export const CLOUD_FRAG = NOISE + /* glsl */`uniform float uCloud,uLit,uTime,uMoon,uLamp,uOpen; varying vec2 v; varying vec3 vK; varying vec2 vL; varying float vD,vY; void main(){ if(dot(v,v)>.98)discard; vec2 p=v*vec2(2.2,1.5)+vec2(vK.y*9.+uTime*.022,vK.y*5.); float n=vn(p)*.55+vn(p*2.3+uTime*.03)*.30+vn(p*5.1)*.15; float live=mix(uCloud,.62+.38*uCloud,vK.y<0.?1.:0.),gone=1.-live; float a=min(ss(.30+gone*.6,.72+gone*.6,n+.30*(1.-length(v*vec2(1.,1.05))*1.35)+(vK.z-1.)*1.2)*(1.-ss(.55,1.,length(v)))*live,1.)*min(vK.z,1.); vec3 c=mix(vec3(.008,.016,.042),vec3(.050,.088,.19),sat(.45+.9*v.y+.9*(n-.5)))*(.3+.7*uMoon); c=mix(c,mix(vec3(.010,.010,.022),vec3(.16,.066,.022),sat(.35+.8*v.y+.9*(n-.5))),uLit*.85); c*=mix(.30,1.,ss(-.75,.02,vY)); c+=vec3(1.,.42,.12)*uLamp*.55*(.35+n)/(.16+dot(vL,vL)*3.+vD*vD*.5); a*=uOpen; gl_FragColor=vec4(c*a,a); }`

export const MAN_VERT = /* glsl */`uniform vec3 uManAt; uniform float uManSize; varying vec2 v; void main(){ v=position.xy; vec4 q=modelViewMatrix*vec4(uManAt,1.); q.xy+=vec2(position.x,position.y+.96)*uManSize*.5; gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = NOISE + /* glsl */`uniform float uArms,uManLight; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
void main(){ vec2 p=v; float d=seg(p,vec2(.0,.02),vec2(-.05,-.50),.14,.27); float foot=seg(p,vec2(-.50,-.90),vec2(.30,-.86),.10,.13),q0=sat(.5+.5*(d-foot)/.30); d=mix(d,foot,q0)-.30*q0*(1.-q0); d=min(d,length((p-vec2(.04,.33))*vec2(1.06,.94))-.150); d=min(d,length(p-vec2(-.08,.47))-.085);
 vec2 hand=mix(vec2(.50,.16),vec2(.42,.70),uArms),elbow=mix(vec2(.26,-.10),vec2(.32,.18),uArms); float arm=min(seg(p,vec2(.05,.05),elbow,.09,.075),seg(p,elbow,hand,.070,.035)); d=min(d,arm); d=max(d,-.95-p.y);
 float e=max(fwidth(p.y),.01),body=1.-ss(-e,e,d),rim=ss(-.13,0.,d); vec3 c=vec3(.03,.018,.014)+vec3(1.,.46,.14)*uManLight*(.20+.8*rim*ss(-.9,.9,p.y+p.x*.6)); gl_FragColor=vec4(c*body,body); }`
