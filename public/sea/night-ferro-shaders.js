// The picture of the black liquid: one sky, one pool that mirrors it, one skin that is pulled up into spires.
// Everything that shines is the same function sky(direction), so the fire on the horizon, in the pool and round every spire is one light.
export const COUNT = 89 // a Fibonacci number: the spirals of a sunflower close evenly
export const SKY = `
uniform float uSun,uGlow,uT;
vec3 sky(vec3 d,float soft,float line){ // soft: how much of the sky one pixel sees, so a thin line on a curved mirror thins out and never glitters
 float y=abs(d.y),toward=-d.z/max(length(d.xz),1e-4),face=.5+.5*toward,az=.24+.76*face*face*face;
 vec3 c=mix(vec3(.0035,.0085,.034),vec3(.017,.052,.150),exp(-y*3.1));
 c=mix(c,vec3(.066,.052,.120),exp(-y*9.5)*(.25+.75*az)*.8);
 c+=vec3(.30,.095,.052)*exp(-y*21.)*az*uGlow;
 float w=line,wide=w+soft*.8;
 c+=vec3(1.75,.60,.155)*exp(-y/wide)*(w/wide)*az*uGlow;
 if(toward>0.){
  vec2 p=vec2(d.x/max(.2,-d.z),abs(d.y)); p.y+=.0115+.026*(1.-uSun); float r=length(p),e=.0016+soft;
  c+=vec3(16.,10.5,5.2)*(1.-smoothstep(.0215-e,.0235+e,r))*min(1.,uSun*3.)*min(1.,.03/(.03+soft));
  c+=(vec3(3.4,1.45,.42)*exp(-r*34.)+vec3(.13,.050,.030)*exp(-r*6.5))*uSun;
 }
 return c;
}`
export const RINGS = `
uniform vec4 uRing[5]; // radius, strength
vec2 ringSlope(vec2 p){ float r=length(p)+1e-4,s=0.; for(int i=0;i<5;i++){ float x=r-uRing[i].x; if(uRing[i].y<.0005||abs(x)>7.) continue; s+=uRing[i].y*exp(-x*x*.16)*sin(x*1.9); } return p/r*s; }`
const PROFILE = `
// One spire: a wide hollow cone with a small round tip. It ends without an edge, so neighbours meet in a smooth saddle. Gives height and slope by distance.
vec2 spire(float d,float reach){ float s=d/reach,t=sqrt(s*s+.0011),k=max(0.,1.033-t); float a=pow(max(k,0.),.85); return vec2(a*k,-1.85*a*s/t/reach); }
uniform float uDome;
vec3 mound(vec2 p){ float k=max(0.,1.-dot(p,p)/196.); return vec3(uDome*k*k*k,-uDome*6.*k*k*p/196.); }
const float SPLAY=.021; // the spires follow the lines of force and lean outward`
// The skin. Every spire brings its own patch, cut at the half way to its neighbours; all patches lie on the same formula and so make one surface.
export const SKIN_VS = flip => `
#define FLIP ${flip ? 1 : 0}
uniform vec4 uSpire[${COUNT}];
attribute float aId; attribute vec4 aNearA,aNearB;
varying vec2 vOff,vP; varying vec3 vRest,vW,vEye; varying vec2 vOwn;
${PROFILE}
${RINGS}
void main(){
 vec2 e=position.xy; vec4 S=vec4(0.); float lim=14.; vec3 rest; vec2 p;
#ifdef SKIRT
 vOff=vec2(0.); vOwn=vec2(0.,1.); p=e*position.z*14.; rest=mound(p);
 float h=rest.x-.03;
#else
 S=uSpire[int(aId)]; lim=S.w; int id[8];
 id[0]=int(aNearA.x);id[1]=int(aNearA.y);id[2]=int(aNearA.z);id[3]=int(aNearA.w);id[4]=int(aNearB.x);id[5]=int(aNearB.y);id[6]=int(aNearB.z);id[7]=int(aNearB.w);
 for(int i=0;i<8;i++){ vec2 n=uSpire[id[i]].xy-S.xy; float k=dot(e,n); if(k>.01) lim=min(lim,dot(n,n)/(2.*k)); }
 vOff=e*position.z*lim*1.012; p=S.xy+vOff; rest=mound(p); vOwn=S.zw;
 for(int i=0;i<8;i++){ vec4 N=uSpire[id[i]]; vec2 o=p-N.xy; float d=length(o)+1e-5; vec2 g=spire(d,N.w)*N.z; rest+=vec3(g.x,g.y*o/d); }
 float h=rest.x+spire(length(vOff),S.w).x*S.z;
#endif
 vRest=rest; vP=p;
 vec3 w=vec3(p.x*(1.+SPLAY*h),h,p.y*(1.+SPLAY*h)); vW=w; vEye=cameraPosition;
#if FLIP
 vEye.y=-vEye.y; // the pool shows what an eye under the surface would see
 vec3 m=vec3(w.x,-w.y,w.z); float k=cameraPosition.y/(cameraPosition.y+max(0.,w.y)+.001); vec2 at=mix(cameraPosition.xz,m.xz,k),s=ringSlope(at)*.4; float far=(1.-k)*length(m-cameraPosition);
 m.y-=2.*s.y*far; m.x+=.5*s.x*far; w=m;
#endif
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const SKIN_FS = flip => `
#define FLIP ${flip ? 1 : 0}
varying vec2 vOff,vP; varying vec3 vRest,vW,vEye; varying vec2 vOwn;
${PROFILE}
${SKY}
void main(){
 float d=length(vOff)+1e-5; vec2 own=spire(d,vOwn.y)*vOwn.x; float h=vRest.x+own.x; vec2 g=vRest.yz+own.y*vOff/d;
 float q=1.+SPLAY*h;
 vec3 a=vec3(q+SPLAY*vP.x*g.x,g.x,SPLAY*vP.y*g.x),b=vec3(SPLAY*vP.x*g.y,g.y,q+SPLAY*vP.y*g.y),N=normalize(cross(b,a));
 vec3 V=normalize(vEye-vW); float side=dot(N,V),nv=max(side,0.); vec3 R=reflect(-V,N);
 float soft=min(.5,fwidth(R.y)),fres=.56+.44*pow(abs(1.-nv),3.);
 float open=smoothstep(.0,.62,(own.x+.02)/(vOwn.x+.02)); // deep between the spires the sky is hidden by the neighbours
 float deep=mix(1.,.16+.84*open,min(1.,vOwn.x*.25));
 soft+=.045*pow(abs(1.-nv),4.); vec3 c=sky(R,soft,.022);
 c*=mix(1.,mix(.85,.34,min(1.,vOwn.x*.3)),smoothstep(.10,.55,R.y)); c+=vec3(.026,.067,.136)*smoothstep(.09-soft,.19+soft,R.y)*exp(-max(0.,R.y-.17)*8.)*(.14+.86*smoothstep(-.6,.8,R.x)); // the last cold light of the sky behind the eye
 c*=mix(.34,1.,smoothstep(-.05-soft,.0,R.y)); // it sees the dark pool there
 c=c*fres*deep+vec3(.0012,.0020,.0052);
 c+=vec3(1.25,.47,.16)*pow(abs(1.-nv),4.5)*(.42+.58*uSun)*(1.-smoothstep(.80,.985,N.y))*deep*max(0.,-R.z)*exp(-abs(vW.y-5.)*.13)*.8;
 float alpha=smoothstep(.03,.33,h); if(alpha<.03) discard; // what lies flat is the pool itself
#if FLIP
 c=mix(vec3(.004,.004,.011),c,smoothstep(-.02,.05,side)); vec3 D=normalize(vW-vEye); c*=.30+.70*pow(max(1.-min(1.,abs(D.y)),0.),5.);
#endif
 gl_FragColor=vec4(c,alpha);
}`
export const POOL_VS = `varying vec3 vD; void main(){ vec2 q=(position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]); vD=transpose(mat3(viewMatrix))*vec3(q,-1.); gl_Position=vec4(position.xy,1.,1.); }`
export const POOL_FS = `
varying vec3 vD; uniform float uSeed;
${SKY}
${RINGS}
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453); }
void main(){
 vec3 d=normalize(vD),c; float px=fwidth(d.y);
 if(d.y>=0.){
  c=sky(d,px*.5,.0078);
  if(d.y>.16){ vec2 g=vec2(atan(d.x,-d.z),asin(d.y))*46.,i=floor(g),f=fract(g),k=vec2(hash(i),hash(i+9.7));
  c+=vec3(.30,.36,.46)*(1.-smoothstep(.02,.07,length(f-mix(vec2(.2),vec2(.8),k))))*step(.94,k.x)*k.y*smoothstep(.16,.5,d.y); }
 } else {
  float t=cameraPosition.y/max(1e-4,-d.y); vec2 p=cameraPosition.xz+d.xz*t; float near=1./(1.+t*.012);
  vec2 s=ringSlope(p)*near+vec2(0.,.0011*sin(p.y*.33+uT*.5+.8*sin(p.x*.11+uT*.17)))*near;
  vec3 R=normalize(vec3(d.x-.6*s.x,max(.0004,-d.y+2.*dot(s,normalize(d.xz+1e-5))),d.z));
  R.y*=mix(1.,.45,uSun*exp(-abs(R.x)*12.)); c=sky(R,px*.5+.002,.0078)*(.30+.70*pow(max(1.-min(1.,-d.y),0.),5.))*.92;
 }
 // the far shore: a low dark line that gives the fire something to stand on
 if(abs(d.y)<.02){ float a=atan(d.x,-d.z),land=.0032+.0024*sin(a*7.+1.)+.0016*sin(a*19.+uSeed)+.0008*sin(a*53.); c=mix(min(c*.05,vec3(.045,.018,.014)),c,smoothstep(land-px,land+px,abs(d.y))); }
 gl_FragColor=vec4(c,1.);
}`
// The post on the far shore with its lamp, and both again in the pool, on one small card.
export const LAMP_VS = `varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`
export const LAMP_FS = `varying vec2 v; uniform float uT;
void main(){ float y=abs(v.y),down=step(v.y,0.),px=fwidth(v.x),w=.16; float post=(1.-smoothstep(w,w+px*1.4,abs(v.x)))*(1.-step(5.2,y));
 vec2 q=vec2(v.x,(y-5.6)*(1.-.45*down)); float r=length(q),lamp=exp(-r*r*3.2)*4.2+exp(-r*1.5)*.20*(1.-smoothstep(3.,5.,r));
 gl_FragColor=vec4(vec3(1.,.66,.30)*lamp*(1.-.45*down),post*(1.-.35*down)); }`
