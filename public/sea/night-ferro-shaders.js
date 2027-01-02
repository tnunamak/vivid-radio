// The picture of the living metal: one sky, one pool that mirrors it, one skin that stands up into spires.
// Everything that shines is the same function sky(direction), so the fire on the horizon, in the pool and along every spire is one light; the lantern is the other, and hers the third.
// It was drawn larger than a person: SCALE turns its measure into the sea's metres, and every distance below is already in those. All of it hands out premultiplied colour.
import {HER} from "./night-her.js"
export const SCALE = .75
// The pool as it stands in the sea: a disc within the rim. The water past the rim comes and goes with `open` as the sky does, far and near alike: an edge that runs out to the horizon would cross the whole picture in a moment
const DISC = `float wide(float y){return smoothstep(0.,1.,uOpen)*mix(smoothstep(0.,2.5,y),1.,smoothstep(.6,1.,uOpen));}// what lies past the rim is gone before the lens sinks through it
float within(vec2 p,float w,float y){return max(1.-smoothstep(25.3,25.7,length(p)),w)*step(.02,y);}
float disc(vec2 p,float y){return within(p,wide(y),y);}
float mirror(vec2 p,float y){return within(p,wide(y)*smoothstep(.3,.6,uOpen),y);}// what the water past the rim mirrors is gone before the vessel's wall stands there`
export const SKY = `uniform float uSun,uGlow,uT,uLamp,uOpen;uniform vec3 uLampAt;
vec3 sky(vec3 d,float soft,float line){// soft: sky per pixel
 float y=abs(d.y),toward=-d.z/max(length(d.xz),1e-4),face=.5+.5*toward,az=.2+.8*face*face*face;
 vec3 c=mix(vec3(.0045,.01,.04),vec3(.02,.05,.15),exp(-y*2.8));
 c=mix(c,vec3(.12,.058,.15),exp(-y*6.5)*(.25+.75*az)*.85);c+=vec3(.42,.135,.075)*exp(-y*15.)*az*uGlow;
 float wide=line+soft*.8;c+=vec3(1.45,.52,.15)*exp(-y/wide)*(line/wide)*az*uGlow;
 if(toward>0.){vec2 p=vec2(d.x/max(.2,-d.z),abs(d.y));p.y-=.035*uSun-.05*(1.-uSun);float r=length(p),e=.002+soft;
  c+=vec3(7.,3.9,1.7)*(1.-smoothstep(.033-e,.036+e,r))*min(1.,uSun*2.)*uOpen*uOpen*uOpen*min(1.,.04/(.04+soft));// as she leaves, the sun goes before its sky
  c+=(vec3(1.5,.58,.19)*exp(-r*11.)+vec3(.24,.075,.06)*exp(-r*4.2))*uSun;}
 return c;}`
export const RINGS = `uniform vec4 uRing[5];
vec2 ringSlope(vec2 p){float r=length(p)+1e-4,s=0.;for(int i=0;i<5;i++){float x=r-uRing[i].x;if(uRing[i].y<.0005||abs(x)>7.)continue;s+=uRing[i].y*exp(-x*x*.16)*sin(x*1.9);}return p/r*s;}`
// The skin: each spire is a tower of its own that grows out of the pool, leans with the others over the lantern, and opens again.
export const SKIN_VS = flip => `
#define FLIP ${flip ? 1 : 0}
uniform float uLean,uFlare,uT;attribute vec4 aAt;attribute vec3 aHow;attribute vec2 aGrow;// angle,way out,height,thickness;seed,side,ring;how far it stands,the low note that runs through it
varying vec3 vW,vN,vEye;varying float vS,vWave,vRound;
${RINGS}
void main(){
 vec3 P[3];float g=aGrow.x;float tall=aAt.z*g;vec2 C[2];float turn=0.,lean=uLean*min(1.,aAt.z/(aAt.y*1.45)),flare=uFlare*min(1.,aAt.z/(aAt.y*1.2));// the middle line: way out and height,here and a little higher
 for(int i=0;i<2;i++){float s=position.y+(i==1?.02:0.),q=s*min(1.,g),q2=q*q;if(i==0) turn=aAt.x+aHow.y*q2*(.08+.3*lean)+.03*sin(uT*.5+aHow.x*9.)*q2;
  C[i]=vec2(aAt.y*(1.+.24*lean*sin(3.1416*min(q,1.))-.88*lean*q2*(1.4-.4*q))+flare*q2*q*(8.+aAt.y*.75)+aGrow.y*1.5*q2,tall*s*(1.+.07*aGrow.y)*(1.-flare*.24*q2));}
 vec2 up=C[1]-C[0];up/=max(length(up),1e-4);vec3 o=vec3(sin(turn),0.,cos(turn)),e=vec3(o.z,0.,-o.x),b=o*up.y-vec3(0.,up.x,0.);b=normalize(mix(o,b,min(1.,C[0].y*.25)));
 for(int i=0;i<3;i++){float s=position.y+(i==1?.012:0.),f=position.x+(i==2?.05:0.),k=clamp(1.-s,0.,1.),y=C[0].y+(i==1?tall*.012:0.),rad=aAt.w*(.3+.7*sqrt(clamp(g,0.,1.)))*(pow(abs(k),mix(.95,.7,min(1.,g*2.)))*(.66+.3*k)+1.*exp(-y*.45)*min(1.,g*6.)*k)*(1.+.16*aGrow.y*sin(s*9.-uT*2.));
  rad*=min(1.,tall/(aAt.w*2.2))*mix(.74,1.,smoothstep(.35,.95,g));// a kept-down cone is narrow, not a flat umbrella
  P[i]=o*C[0].x+vec3(0.,C[0].y,0.)+(i==1?(o*up.x+vec3(0.,up.y,0.))*tall*.012:vec3(0.))+(e*sin(f)*(1.18+1.15*lean*sin(3.1416*min(1.,s*1.1)))+b*cos(f)*.8)*rad;}
 vec3 n=cross(P[2]-P[0],P[1]-P[0]);if(position.y>.985) n=vec3(0.,1.,0.)*(n.y<0.?-1.:1.)+n;vec3 w=P[0]*${SCALE};n/=max(length(n),1e-6);vS=position.y;vWave=aGrow.y;
 vRound=position.x+aHow.x*6.;vN=n;vW=w;vEye=cameraPosition;
#if FLIP
 vEye.y=-vEye.y;// the pool shows what an eye under the surface would see
 vec3 m=vec3(w.x,-w.y,w.z);float k=cameraPosition.y/(cameraPosition.y+max(0.,w.y)+.001);vec2 at=mix(cameraPosition.xz,m.xz,k),s=ringSlope(at/${SCALE})*.4;float far=(1.-k)*length(m-cameraPosition);
 m.y-=2.*s.y*far;m.x+=.5*s.x*far+.1*sin(w.y*1.3+uT)*min(1.,w.y*.2);w=m;
#endif
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const SKIN_FS = flip => `
#define FLIP ${flip ? 1 : 0}
varying vec3 vW,vN,vEye;varying float vS,vWave,vRound;uniform float uRun,uOwn;
${SKY}${HER}${DISC}
void main(){
 vec3 V=normalize(vEye-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 float q=vRound*13.+vS*5.,rib=cos(q)*(1.-smoothstep(.5,1.6,fwidth(q)))*(1.-vS)*smoothstep(.04,.24,vS);N=normalize(N+normalize(vec3(N.z,1e-4,-N.x))*rib*mix(.26,.16,uSun));// fine ribs, as if it were drawn up by a hand
 float nv=abs(dot(N,V));vec3 R=reflect(-V,N);
 float soft=min(.5,fwidth(R.y))+.02,edge=1.-nv,e2=edge*edge,line=smoothstep(.40,.88,edge);line*=line*mix(.62,.16,smoothstep(.15,.6,fwidth(edge)));/* thinner than a pixel it would break into dots */vec3 c=sky(R,soft,.03)*(.5+.5*e2*edge);
 c*=mix(.3,1.,smoothstep(-.1-soft,.02,R.y));
 c+=vec3(.95,.31,.14)*(1.-smoothstep(.93,.985,vS))*line*(.48+.52*uSun+.10*(1.-uOwn))*max(0.,.25+V.z*.75)*(.35+.65*vS);
 float run=vS-uRun;c+=vec3(1.4,.55,.24)*exp(-run*run*40.)*(.1+e2)*(.25+vWave)*uSun;
 vec3 to=uLampAt-vW;float l=length(to);to/=max(l,.01);float face=max(dot(N,to),0.),spark=max(dot(R,to),0.);spark*=spark;spark*=spark;spark*=spark;
 c+=vec3(1.,.46,.14)*uLamp*(face*.24+spark*spark*2.4+spark*.85)*9./(7.+l*l*.28)+her(vW,N)*vec3(.62,.6,.62);
 float d=length(vW-vEye);c=mix(c,vec3(.085,.04,.085)*(.35+.65*uSun),(1.-exp(-d*.0032))*(1.-.6*vS)*mix(.12,1.,uOwn));
 float alpha=smoothstep(.015,.225,vW.y);
#if FLIP
 float ey=-vEye.y;alpha*=mirror(mix(vEye.xz,vW.xz,ey/max(ey+vW.y,.001)),ey)*mix(1.,exp(-vW.y*.18),1.-uOpen)*mix(1.,.16,smoothstep(.24,.50,(ey+vW.y)/max(length(vec3(vW.x-vEye.x,ey+vW.y,vW.z-vEye.z)),.1)));/* seen from high above, dark water mirrors little */c*=.52*exp(-vW.y*.029);
#endif
 if(alpha<.03)discard;gl_FragColor=vec4(c*alpha,alpha);
}`
export const POOL_VS = `varying vec3 vD;void main(){vec2 q=(position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);vD=transpose(mat3(viewMatrix))*vec3(q,-1.);gl_Position=vec4(position.xy,1.,1.);}`
export const POOL_FS = `
varying vec3 vD;uniform float uSeed,uDusk;
${SKY}${RINGS}${DISC}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
void main(){
 vec3 d=normalize(vD),r=d;float px=fwidth(d.y),dim=1.,al=smoothstep(0.,1.,uOpen);
 if(d.y<0.){
  float t=cameraPosition.y/max(1e-4,-d.y);vec2 p=cameraPosition.xz+d.xz*t;float near=1./(1.+t*.016);
  vec2 s=ringSlope(p/${SCALE})*near+vec2(0.,.0026*sin(p.y*.44+uT*.5+.8*sin(p.x*.147+uT*.17)))*near;
  r=normalize(vec3(d.x-.6*s.x,max(.0004,-d.y+2.*dot(s,normalize(d.xz+1e-5))),d.z));dim=(.34+.66*pow(max(1.+d.y,0.),5.))*.9;
  al=disc(p,cameraPosition.y);// its own disc first, the rest of the water with the sky;none from under it
}
 if(al<.004)discard;vec3 c=sky(r,px*.5+(d.y<0.?.004:0.),.012);float a=atan(d.x,-d.z),y=abs(r.y);
 float bank=vn(vec2(a*3.+uT*.006,y*26.))*.6+vn(vec2(a*8.-uT*.01,y*60.))*.4;c*=.8+.55*smoothstep(.35,.75,bank)*exp(-y*3.);
 if(d.y>.16){vec2 g=vec2(a,asin(d.y))*46.,i=floor(g),f=fract(g),k=vec2(hash(i),hash(i+9.7));c+=vec3(.3,.36,.46)*(1.-smoothstep(.02,.07,length(f-mix(vec2(.2),vec2(.8),k))))*step(.94,k.x)*k.y*smoothstep(.16,.5,d.y);}
 if(y<.03){float land=.006+.004*sin(a*7.+1.)+.0024*sin(a*19.+uSeed)+.001*sin(a*53.);c=mix(c*.25+vec3(.03,.014,.026),c,smoothstep(land-px,land+px,y));}
 gl_FragColor=vec4(c*dim*al*uDusk,al);
}`
// The jetty, and who stands at its end; drawn once more upside down for the pool.
export const SOLID_VS = `attribute vec2 aKind;varying vec3 vW,vN;varying vec2 vK;uniform float uT,uOpen;void main(){vec3 p=position;bool wood=abs(aKind.x)<.5;if(modelMatrix[1][1]<0.&&wood)p.x=clamp(p.x,-.8,.8);p.x+=aKind.y*.16*sin(uT*.9+p.y*1.4);p.z+=aKind.y*.1*sin(uT*.7);vec4 w=modelMatrix*vec4(p,1.);if(aKind.x>2.5)w.y-=1.5*smoothstep(0.,.3,uOpen)*mix(smoothstep(0.,2.5,cameraPosition.y),1.,smoothstep(.6,1.,uOpen));if(w.y<0.&&aKind.x<2.5){float d=-w.y;w.x+=.10*d*sin(w.z*.9+uT*1.1);}// the pool holds the jetty as one dark shape that wavers
vW=w.xyz;vN=mat3(modelMatrix)*normal;vK=aKind;gl_Position=projectionMatrix*viewMatrix*w;if(aKind.x>2.5&&uOpen>.3)gl_Position.z=mix(gl_Position.w,gl_Position.z,.01);}// while the water lies over the vessel, the vessel is behind all that the water mirrors`
export const SOLID_FS = `varying vec3 vW,vN;varying vec2 vK;
${SKY}${HER}${DISC}
void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vW);bool under=vW.y<0.&&vK.x<2.5;if(under)n.y=-n.y;vec3 w=vec3(vW.x,abs(vW.y),vW.z),to=uLampAt-w;float l=length(to);to/=max(l,.01);
 vec3 base=vK.x>1.5?vec3(.17,.020,.022):vK.x>.5?vec3(.3,.16,.1):vec3(.04,.03,.034);float rim=1.-abs(dot(n,V));rim*=rim;
 vec3 c=base*(vec3(.05,.07,.15)*(.6+.4*n.y)+vec3(2.6,1.25,.42)*uLamp*max(.34+.66*dot(n,to),0.)/(1.+l*l*.53))+her(w,n)*(abs(vK.x)<.5?vec3(.13,.115,.12):vec3(.40,.36,.34))+vec3(.55,.19,.13)*rim*max(n.y*.5+.5,0.)*.3*exp(-l*.147);
 bool wood=abs(vK.x)<.5;if(under&&wood)c=vec3(.006,.005,.014);
 float al=1.,ey=cameraPosition.y;
 if(vK.x>2.5){if(vW.y<0.&&ey>.02)al-=disc(mix(cameraPosition.xz,vW.xz,ey/(ey-vW.y)),ey);if(al<.004)discard;// under the pool nobody sees it
  vec3 nn=dot(n,V)<0.?-n:n,R=reflect(-V,nn);float edge=1.-max(dot(nn,V),0.),e4=edge*edge;e4*=e4;c=sky(R,.03+min(.3,fwidth(R.y)),.02)*(.30+.70*e4)*mix(.07,1.,smoothstep(-.25,.08,R.y))+vec3(1.,.40,.14)*(e4*.34+exp(-abs(R.y-.05)*30.)*.20)*smoothstep(-6.,.2,vW.y)+vec3(.003,.004,.011)+her(vW,nn)*vec3(.16,.15,.18);}// the vessel: dark liquid, a thin line of gold where it turns over
 if(under)al=mirror(mix(cameraPosition.xz,w.xz,ey/max(ey+w.y,.001)),ey)*mix(.9,.55,smoothstep(.2,1.8,w.y));
 if(vK.x<-.5)c=vec3(4.2,2.3,.85)*uLamp;if(al<.004)discard;gl_FragColor=vec4(c*(under?.5:1.)*al,al);}`
export const LAMP_VS = `attribute float aUp;varying vec2 v;varying float vUp;uniform vec3 uLampAt;void main(){v=position.xy;vUp=aUp;vec3 p=uLampAt;p.y*=aUp;vec4 q=viewMatrix*vec4(p,1.);float far=max(1.,-q.z/34.5);q.xyz*=1.+.45/max(length(q.xyz),.5);q.xy+=position.xy*vec2(aUp>0.?3.15:1.65,aUp>0.?3.15:6.)*mix(1.,far,.72);gl_Position=projectionMatrix*q;}`
export const LAMP_FS = `varying vec2 v;varying float vUp;uniform float uLamp,uOpen,uOwn;
void main(){float r=length(v),k=max(1.-r,0.);vec3 c=vec3(1.,.52,.18)*(k*k*k*.17*uOwn*uOwn+exp(-r*r*mix(420.,90.,uOwn))*1.1);gl_FragColor=vec4(c*uLamp*(vUp>0.?1.:.2*uOpen),0.);}`
