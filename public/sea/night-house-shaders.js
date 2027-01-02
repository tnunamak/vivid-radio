// Everything in the house asks one table where its room is now, how it is turned, how far its window is open and how its lamp burns.
import {DEEP, FLOOR} from "./night-house-kit.js"
import {JOINTS} from "./night-house-people.js"
import {HER} from "./night-her.js"
const f = x => "" + x
export const WIDE = 7
const BASE = `
uniform highp sampler2D tRoom; uniform float uT,uWide;
vec4 room(float i,int k){ return texelFetch(tRoom,ivec2(k,int(i+.5)),0); }
vec3 turn(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec3 stand(float i,vec3 p){ vec4 a=room(i,0); return a.xyz+turn(room(i,1),p*a.w); }`
const LIGHT = `
float ss(float a,float b,float x){ return smoothstep(a,b,x); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),w=fract(p); w=w*w*(3.-2.*w); return mix(mix(hash(i),hash(i+vec2(1,0)),w.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),w.x),w.y); }
vec3 flame(float h){ return h<.5?vec3(1.,.56,.215):h<1.5?vec3(1.,.70,.36):h<2.5?vec3(1.,.47,.38):h<3.5?vec3(.70,.90,.50):vec3(1.,.63,.27); }
vec3 lamplight(vec3 p,vec3 n,vec4 lamp,vec4 st){ vec3 d=lamp.xyz-p; float r2=dot(d,d), c=dot(n,d)*inversesqrt(r2+.02); return flame(st.z)*st.x*(2.5*clamp(c*.8+.2,0.,1.)/(.60+r2)+.17); }
float calm(vec2 s){ return (1.-ss(-.36,.12,s.y))*(1.-.62*ss(.35,1.05,abs(s.x))); }
uniform float uWide,uOwn;
vec3 night(vec2 s){ return mix(mix(vec3(.0075,.0125,.036),vec3(.020,.028,.072),ss(-.9,.9,s.y)),mix(vec3(.010,.013,.042),vec3(.046,.044,.108),ss(-.5,.5,s.y)),uWide); }
vec3 finish(vec3 c,float d,vec2 s,float far){ c*=1.-.48*calm(s)*mix(.12,1.,uOwn); return mix(c,night(s),1.-exp(-d*d/(far*far))); }`
const TAIL = `vC=gl_Position.xy/max(.01,gl_Position.w); vD=gl_Position.w;`
// walls, window frames, snow: hung on the edges of room and window. Inside and outside are two programs, so her light fits in both; the court (night-house-kit.js) is outside stone that fades as the rooms fly
const SHELL_VERT = BASE + `attribute vec3 aHook; attribute float iR; varying vec3 vP,vN,vWP; varying vec2 vC,vU; varying float vK,vD,vH; varying vec4 vSt,vLamp,vEdge; varying vec3 vW; varying vec4 vSize;
void main(){ vec4 st=room(iR,2), e=room(iR,4), g=room(iR,5); float o=st.y, kind=aHook.z; vec3 off=position; if(kind>8.5) off=vec3(position.xy*e.z*e.w*(1.-o),0.);
 float ww=mix(e.z,e.x-.10,o), x=aHook.x*aHook.x>2.?sign(aHook.x)*e.x:aHook.x*ww, y=aHook.y<.5?0.:aHook.y<1.5?mix(g.x,${f(FLOOR - .02)},o):aHook.y<2.5?mix(g.y,e.y-.12,o):e.y; if(kind<2.5||kind>8.5) off.z*=1.; if(kind==1.&&abs(aHook.x)<1.5) off.xy*=1.-o*.45;
 vec3 p=vec3(x,y,0.)+off; vP=p; vH=aHook.x; vN=normal; vK=kind; vU=p.xy+g.zw; vSt=st; vLamp=room(iR,3); vEdge=vec4(ww,g.x,mix(g.y,e.y-.12,o),e.w*e.z*(1.-o)); vSize=vec4(e.xy,room(iR,6).xy); vW=turn(room(iR,1),normal); vWP=stand(iR,p); gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.); ${TAIL} }`
export const SHELL = [SHELL_VERT, HER + LIGHT + `
varying vec3 vP,vN,vW,vWP; varying vec2 vC,vU; varying float vK,vD,vH; varying vec4 vSt,vLamp,vEdge,vSize; uniform float uT,uFar;
void main(){ float k=floor(vK+.5); vec3 n=normalize(vN), c; vec3 warm=flame(vSt.z)*vSt.x; float px=max(fwidth(vU.x)+fwidth(vU.y),1e-4);
  if(k>2.5&&k<5.5){
  vec3 a; float w=abs(vN.x)>.5?vP.z:vP.x; if(k==3.){ float id=vSt.w*5., q; vec3 p0=id<1.?vec3(.60,.40,.26):id<2.?vec3(.52,.24,.19):id<3.?vec3(.40,.42,.30):id<4.?vec3(.55,.46,.34):vec3(.36,.34,.44); vec2 m=vec2(w,vP.y)*vec2(4.,4.); float fine=1.-ss(.12,.5,px*4.);
    if(id<2.) q=.5+.5*cos(w*25.); else { vec2 t=fract(m+vec2(.5*mod(floor(m.y),2.),0.))-.5; q=(1.-ss(.16,.34,length(t*vec2(1.25,1.))+.06*sin(atan(t.y,t.x+1e-4)*5.))); } a=p0*(1.-.30*q*fine); if(vP.y<1.0) a=mix(a,vec3(.34,.20,.12)*(1.-.35*ss(.45,.5,abs(fract(w*2.2)-.5))*fine),(1.-ss(.98,1.,vP.y))); a*=1.-.5*(1.-ss(0.,.03,abs(vP.y-1.))); }
  else if(k==4.) a=vec3(.34,.19,.10)*(.8+.35*hash(floor(vec2(vP.x*6.,1.)))); else a=vec3(.52,.47,.42);
  float corner=ss(0.,.55,vSize.x-.1-abs(vP.x)+(abs(vN.x)>.5?9.:0.))*ss(0.,.5,vP.z+${f(DEEP)}+(abs(vN.z)>.5?9.:0.))*ss(-.05,.5,vP.y-${f(FLOOR)}+(k==4.?9.:0.));
  c=a*(lamplight(vP,n,vLamp,vSt)*(.55+.45*corner)+vec3(.010,.016,.040)*(1.-vSt.x)*(1.+2.*ss(-2.,0.,vP.z))+her(vWP,normalize(vW))*.45);
 gl_FragColor=vec4(finish(c,vD,vC,uFar),1.); return; }
  vec3 stone=vec3(.205,.212,.262)*(.85+.3*hash(vSt.ww)); float h=noise(vU*3.1)*.6+noise(vU*11.)*.4, near=1.-ss(.02,.10,px); vec2 m=vec2(0.);
  if(k==0.||k==7.||k>8.5){ m=vec2(dFdx(h),dFdy(h))*.85*near; stone*=.72+.56*h; if(vSize.z>.5){ vec2 b=vec2(vU.x/.75,vU.y/.4); b.x+=.5*mod(floor(b.y),2.); vec2 g=abs(fract(b)-.5)*vec2(.75,.4); float j=(1.-ss(0.,.026,min(.375-g.x,.2-g.y))); stone*=(1.-.55*j*near)*(.84+.32*hash(floor(b))); m.y+=(fract(b.y)-.5)*.22*near; }
 }
  if(k==2.) stone=vec3(.78,.80,.90); if(k==1.) stone*=1.38; if(k==6.){ stone*=.55+.35*h; if(vN.y>.5) stone=vec3(.70,.72,.82); if(vN.z<-.5) stone*=.7; }
  vec3 w=normalize(vW+vec3(-m.x,-m.y,0.)); float raking=clamp(dot(w,vec3(-.52,.66,.54)),0.,1.); vec3 cold=vec3(.25,.285,.39)*(.17+.95*raking*raking)+vec3(.030,.036,.062)*(.5+.5*w.y);
  c=stone*cold*(k==2.?.66:1.15);
  // its own window throws light on what stands out: reveal, sill and the snow there
  vec2 d2=max(vec2(abs(vP.x)-vEdge.x,max(vEdge.y-vP.y,vP.y-vEdge.z)),0.); float d=length(d2); vec3 spill=vec3(0.);
  if(k==8.) spill=stone*(vec3(.30)+lamplight(vP,n,vLamp,vSt))*warm*1.5*max(ss(-.32,.05,-.05-vP.z),step(3.5,vH)*5.); else if(k==2.||k==1.) spill=mix(stone,vec3(.5),.3)*warm*.27*exp(-d*2.8)*(vP.y<vEdge.y+.3?1.35:.55)*(.6-.26*vN.y); else if(k==0.||k==7.||k>8.5) spill=stone*warm*.20*exp(-d*1.9)*(1.-uWide*.5);
  c+=spill*(1.-.25*uWide);
 c+=her(vWP,normalize(vW))*mix(stone,vec3(.5),.35)*1.2;
 float afar=1.-uOwn;c*=1.+afar*(vH>2.5?2.6:1.1);if(vH>2.5&&vP.z>10.)c+=stone*vec3(1.,.6,.28)*1.4*(exp(-.55*length(vP-vec3(-3.5,6.3,19.2)))+exp(-.55*length(vP-vec3(9.5,6.3,19.2)))); // moonlit stone outside, arch lanterns on the piers; own=1 unchanged
 float alpha=1.-step(2.5,vH)*ss(.04,.5,uWide); if(vH>4.5&&k==2.){vec2 p=vec2(vP.x-3.,vP.z);float edge=(1.-ss(19.,34.4,abs(p.x)))*(1.-ss(17.,32.4,p.y));float tread=floor(p.y* .82),x=p.x-(mod(tread,2.)>.5?.37:-.37),z=fract(p.y*.82)-.5;float print=1.-ss(.24,.68,length(vec2(x*.95,z*1.6)));float door=exp(-dot(vec2(p.x*.15,(p.y-2.)*.07),vec2(p.x*.15,(p.y-2.)*.07)));c=mix(vec3(.15,.23,.38),vec3(.72,.63,.46),door*.72)*(.90+.12*h)*(1.-.24*print)+her(vWP,normalize(vW))*.38;alpha*=edge;}if(alpha<.01)discard;
 gl_FragColor=vec4(finish(c,vD,vC,uFar)*alpha,alpha); }`]
export const SHELL_IN=SHELL,SHELL_OUT=SHELL
// wings of the windows, their glass with ice on it
const WING = BASE + `attribute vec3 aHook; attribute float iR; varying vec2 vC,vQ; varying float vD,vIce; varying vec4 vSt; varying vec3 vP;
void main(){ vec4 st=room(iR,2), e=room(iR,4), g=room(iR,5), m=room(iR,6); float o=st.y, a=m.w, s=aHook.x, ww=mix(e.z,e.x-.10,o), across=position.z*e.z+position.x, y=(aHook.y<1.5?g.x:g.y)+position.y; float arch=e.w*e.z*(1.-o);
 if(aHook.y>1.5&&aHook.z>.5) y+=0.; vec3 p=vec3(s*(ww-across*cos(a)),y+(mix(.0,.25,o)*0.),-.10+across*sin(a)+.02*aHook.z); vP=vec3(s*across,y,0.); vQ=vec2(position.z,(y-g.x)/(g.y-g.x)); vIce=m.z; vSt=st; gl_Position=projectionMatrix*viewMatrix*vec4(stand(iR,p),1.); ${TAIL} }`
export const WINGPANE = [WING, LIGHT + `varying vec2 vC,vQ; varying float vD,vIce; varying vec4 vSt; varying vec3 vP; uniform float uFar,uPane;
void main(){ if(uPane<.5){ vec3 c=vec3(.030,.030,.050)+flame(vSt.z)*vSt.x*.035; gl_FragColor=vec4(finish(c,vD,vC,uFar),1.); return; } vec2 q=vP.xy*vec2(1.,1.)+vIce*17.; vec2 e=min(vQ,1.-vQ); float edge=min(e.x*.9,e.y*1.5), n0=noise(q*5.),n1=noise(q*12.+n0*3.),n=n0*.5+n1*.35, fern=pow(max(abs(sin(q.x*23.+6.*n0+q.y*9.))*abs(sin(q.y*19.-7.*n1)),0.),3.), reach=.03+.15*max(0.,vIce-.45)/.55, ice=(1.-ss(0.,reach,max(0.,edge-reach*1.1*n)))*(.30+.55*fern+.3*n)*step(.45,vIce);
 float gl=(1.-ss(0.,.10,abs(vQ.x*.6+vQ.y-.9-.05*sin(vP.x*9.))-.10))*.030; vec3 cold=vec3(.25,.36,.66), c=cold*(ice*.16+gl+.006)+flame(vSt.z)*vSt.x*ice*.10; float a=ice*.40; gl_FragColor=vec4(finish(c,vD,vC,uFar)*1.,a); }`]
// curtains: thin cloth that the lamp shines through; when the window flies open they go out into the night
export const CLOTH = [BASE + `attribute float iR; varying vec2 vC,vQ; varying float vD,vFold; varying vec4 vSt; varying float vSeed;
void main(){ vec4 st=room(iR,2), e=room(iR,4), g=room(iR,5), l=room(iR,3); float o=st.y, fly=l.w, s=position.z, x=position.x, v=1.-position.y, seed=st.w, ww=mix(e.z,e.x-.12,o), top=mix(g.y,e.y-.16,o)+.02, len=mix(g.y-g.x+.04,(g.y-g.x)*.92,o), w=ww*mix(.30+.16*fract(seed*7.),.26,o);
 float gather=1.-.35*sin(v*2.6)*(1.-fly), fold=sin(x*19.+seed*40.+v*1.5+uT*.5*fly); vec3 p=vec3(s*(ww+.02-x*w*gather),top-v*len,-.34+.035*fold*(.3+.7*v)); float wave=sin(uT*2.3+v*4.2+seed*30.+x*1.5), q=v*v; p.z+=fly*(1.55*q+.20*v*wave); p.y+=fly*(len*.46*q+.13*v*sin(uT*1.9+v*3.+seed*20.)); p.x+=s*fly*(.32*q+.10*v*sin(uT*1.6+seed*50.+v*5.)); p.z+=.02*sin(uT*.7+seed*30.+v*3.)*v;
 vFold=fold; vQ=vec2(x,v); vSt=st; vSeed=seed; gl_Position=projectionMatrix*viewMatrix*vec4(stand(iR,p),1.); ${TAIL} }`, LIGHT + `varying vec2 vC,vQ; varying float vD,vFold,vSeed; varying vec4 vSt; uniform float uFar;
void main(){ float q=fract(vSeed*13.); vec3 t=q<.35?vec3(.95,.72,.48):q<.6?vec3(.85,.30,.20):q<.8?vec3(.55,.62,.45):vec3(.95,.85,.70); vec3 c=t*flame(vSt.z)*vSt.x*(.20+.085*vFold)*(1.-.35*vQ.y)+t*vec3(.016,.022,.045); gl_FragColor=vec4(finish(c,vD,vC,uFar)*.93,.93); }`]
// things that stand in a room. iL: [room, x, y, z] of a thing, or all noughts
export const THINGS = [BASE + `attribute vec4 aCol; attribute float iR; uniform float uHang; varying vec3 vP,vN,vCol; varying vec2 vC; varying float vD,vG; varying vec4 vSt,vLamp;
void main(){ vec4 st=room(iR,2), l=room(iR,3); vec3 p=position; p.y+=${f(FLOOR)}; if(uHang>.5){ float a=.05*sin(uT*.9+st.w*40.)*(1.+4.*st.y); p=position; p=vec3(p.x+(2.1-p.y)*a*.0,p.y,p.z)+l.xyz; p.x+=a*(p.y-3.)*.6; p.y=min(p.y,room(iR,4).y-.11); } else if(uHang<-.5){ vec4 e=room(iR,4), g=room(iR,5); p=position; if(uHang<-2.5) p=vec3(position.x+(fract(st.w*31.)-.5)*.9*e.z,position.y+mix(g.x,${f(FLOOR)},st.y)+.01,position.z+mix(.06,-.45,st.y)); else if(uHang<-1.5) p=vec3(position.x-e.x+.16,position.y,position.z); }
 vP=p; vN=normal; vCol=aCol.rgb; vG=aCol.a; vSt=st; vLamp=l; gl_Position=projectionMatrix*viewMatrix*vec4(stand(iR,p),1.); ${TAIL} }`, LIGHT + `varying vec3 vP,vN,vCol; varying vec2 vC; varying float vD,vG; varying vec4 vSt,vLamp; uniform float uFar,uT,uHang;
void main(){ vec3 c; vec3 n=normalize(vN); if(vG>.5&&vG<2.5){ c=vCol*flame(vSt.z)*vSt.x*(vG>1.5?.9+.1*sin(uT*7.+vSt.w*50.):.62)+vCol*vec3(.004,.006,.016); } else { vec3 a=uHang<-.5?vCol:mix(vCol*.42,vCol,vSt.y); c=a*(lamplight(vP,n,vLamp,vSt)*(uHang<-.5?.35:1.25)+vec3(.012,.018,.042)); if(uHang<-.5) c+=vCol*vec3(.16,.21,.38)*(.25+.75*clamp(dot(n,vec3(-.5,.66,.54)),0.,1.)); } gl_FragColor=vec4(finish(c,vD,vC,uFar),1.); }`]
// people: iF = [the table row of their room, row of their pose, what they wear, seed]
export const FOLK = [BASE + `attribute vec4 aJ,iF; attribute vec2 aPart; uniform highp sampler2D tPose; varying vec3 vP,vN,vCol,vWP,vWN; varying vec2 vC; varying float vD,vSkin; varying vec4 vSt,vLamp;
vec4 J(float k){ return texelFetch(tPose,ivec2(int(k+.5),int(iF.y+.5)),0); }
float has(float b){ return step(.5,mod(floor(iF.z/b+.001),2.)); }
vec3 pick(float h,vec3 a,vec3 b,vec3 c,vec3 d){ return h<.25?a:h<.5?b:h<.75?c:d; }
void main(){ float m=aPart.y, on=m==0.?1.:m>0.?has(m):1.-has(-m), size=J(0.).w, nx=aJ.w; vec4 A=J(aJ.x),B=J(aJ.y); vec3 p=mix(A.xyz,B.xyz,aJ.z), D, S, F, o=position*size;
 if(nx<-2.5&&nx>-3.5){ D=normalize(J(23.).xyz); F=normalize(J(20.).xyz); S=cross(D,F); o*=A.w; }
 else if(nx<-3.5){ D=vec3(0.,1.,0.); F=vec3(0.,0.,1.); S=vec3(1.,0.,0.); vec3 a=normalize(J(10.).xyz-J(9.).xyz); p+=a*.075*size; }
 else if(nx>20.5){ D=normalize(J(nx).xyz); S=normalize(cross(vec3(0.,1.,0.),D)); F=cross(D,S); }
 else { D=normalize(B.xyz-A.xyz+1e-5); if(nx>-.5) D=normalize(D+normalize(J(nx).xyz-B.xyz+1e-5)); vec3 r; if(aJ.x<3.5&&aJ.y<4.5) r=mix(J(18.).xyz,J(19.).xyz,clamp((aJ.x+aJ.z)*.5,0.,1.)); else if(nx<-1.5) r=J(18.).xyz; else r=vec3(.36,.48,.80); S=normalize(r-D*dot(r,D)); F=cross(S,D);
  if(nx<-1.5){ float w=aJ.z, q=atan(position.y,position.x), v=clamp((w-.32)/.68,0.,1.), r=mix(.128*size,J(17.).w*size,v*(.55+.45*v)); o.xy=vec2(cos(q),sin(q)*mix(.76,.92,v))*r*(1.+.11*v*sin(q*6.+iF.w*9.)); } }
 vec3 at=p+(S*o.x+F*o.y+D*o.z)*on; vN=S*normal.x+F*normal.y+D*normal.z; at.y+=${f(FLOOR)};
 float h=fract(iF.w*7.13), h2=fract(iF.w*3.77), h3=fract(iF.w*11.9), part=aPart.x; vSkin=part<.5?1.:0.;
 vCol=part<.5?pick(h3,vec3(.66,.40,.27),vec3(.52,.29,.17),vec3(.72,.47,.34),vec3(.26,.13,.075)):part<1.5?pick(iF.w>1.5?.9:h2,vec3(.05,.03,.02),vec3(.22,.09,.03),vec3(.50,.48,.46),vec3(.11,.06,.03)):part<2.5?(iF.w>1.5?vec3(.60,.030,.035):pick(h,vec3(.46,.06,.05),vec3(.78,.73,.64),vec3(.055,.21,.24),vec3(.09,.13,.36))):part<3.5?(has(1.)>.5?(iF.w>1.5?vec3(.56,.024,.032):pick(h,vec3(.60,.07,.07),vec3(.62,.30,.36),vec3(.05,.30,.36),vec3(.09,.13,.36))):pick(h2,vec3(.09,.09,.14),vec3(.20,.13,.08),vec3(.12,.14,.24),vec3(.24,.22,.19))):part<4.5?vec3(.07,.045,.035):vec3(.66,.62,.56);
 vP=at; vSt=room(iF.x,2); vLamp=room(iF.x,3); vWP=stand(iF.x,at); vWN=turn(room(iF.x,1),vN); gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.); ${TAIL} }`, HER + LIGHT + `varying vec3 vP,vN,vCol,vWP,vWN; varying vec2 vC; varying float vD,vSkin; varying vec4 vSt,vLamp; uniform float uFar;
void main(){ vec3 n=normalize(vN), l=normalize(vLamp.xyz-vP); float shown=ss(.15,.9,vSt.y), back=clamp(1.-abs(n.z),0.,1.); vec3 a=mix(vCol*.10,vCol,shown); float rim=back*back*clamp(dot(n,l)*.7+.3,0.,1.);
 vec3 c=a*(lamplight(vP,n,vLamp,vSt)*1.45+flame(vSt.z)*vSt.x*.24*shown*(.5+.5*n.z)*(.7+.3*n.y)+her(vWP,normalize(vWN))*.9)+mix(vCol,vec3(.6,.4,.25),.5)*flame(vSt.z)*vSt.x*rim*mix(.16,.34,shown)+a*vec3(.02,.03,.06); gl_FragColor=vec4(finish(c,vD,vC,uFar),1.); }`]
// snow round the lens and the far lanterns: one program of points, uKind chooses; both belong to the inside, so uOpen fades them and their alpha is nought (they only add light)
export const SNOWLANTERN = [`attribute vec4 aS; uniform vec3 uFall,uBox; uniform float uPx,uGlow,uT,uWide,uOpen,uKind; varying vec3 vCol; varying float vA; varying vec2 vTurn;
void main(){ vTurn=vec2(0.); if(uKind<.5){ vec3 o=cameraPosition-vec3(uBox.x*.5,uBox.y*.5,uBox.z), p=o+mod(aS.xyz*uBox+uFall*(.7+.6*aS.w)+vec3(.35*sin(uFall.y*1.1+aS.w*40.),0.,.3*cos(uFall.y*.9+aS.w*60.))-o,uBox); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); float d=gl_Position.w; vec2 s=gl_Position.xy/max(.01,d); gl_PointSize=clamp(uPx*(.020+.028*aS.w)/max(.5,d),1.,7.); float q=(1.-smoothstep(-.36,.12,s.y))*(1.-.62*smoothstep(.35,1.05,abs(s.x))); vA=smoothstep(1.2,3.,d)*(1.-smoothstep(uBox.z*.75,uBox.z,d))*min(1.,uPx*.045/max(.5,d))*(1.-.4*q); vCol=mix(vec3(.30,.38,.66),vec3(.80,.56,.34),uGlow*(.3+.5*fract(aS.w*9.))); } else { vec3 p=aS.xyz; p.y+=1.5*sin(uT*.13+aS.w*50.); p.x+=1.5*sin(uT*.11+aS.w*80.); p+=cameraPosition*.6; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); float d=gl_Position.w; gl_PointSize=clamp(uPx*3.9/max(1.,d),1.5,26.); vec2 s=gl_Position.xy/max(.01,d); float q=(1.-smoothstep(-.36,.12,s.y))*(1.-.62*smoothstep(.35,1.05,abs(s.x))); vA=uWide*exp(-d/190.)*(1.-.7*q)*step(0.,d); float h=fract(aS.w*17.); vCol=h<.45?vec3(1.,.50,.165):h<.85?vec3(1.,.63,.27):h<.95?vec3(1.,.40,.30):vec3(.66,.86,.42); float a=uT*.12*(h-.5)+aS.w*6.; vTurn=vec2(cos(a*.3),sin(a)*.35); } vA*=uOpen; }`, `varying vec3 vCol; varying float vA; varying vec2 vTurn; uniform float uKind;
void main(){ if(uKind<.5){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vCol*vA*(1.-smoothstep(.12,.5,r))*.8,0.); return; } vec2 q=gl_PointCoord-.5; q.y+=q.x*vTurn.y; q.x/=.55+.45*abs(vTurn.x); vec2 e=abs(q); float box=(1.-smoothstep(.13,.36,max(e.x,e.y))), dark=smoothstep(.02,.20,q.y)*.55+.25*step(abs(q.x+.08),.035)*step(-.05,q.y); gl_FragColor=vec4(vCol*mix(vCol,vec3(1.),.5)*vA*(box*(.66-.44*dark)+.14*(1.-smoothstep(.15,.5,length(q)))),0.); }`]
// behind the house: night, and hundreds of other rooms too far away to look into
export const SKY = [`varying vec2 vC; void main(){ vC=position.xy; gl_Position=vec4(position.xy,.99999,1.); }`, LIGHT + `varying vec2 vC; uniform float uT,uOpen; void main(){ float n=noise(vC*vec2(1.5,2.2)+vec2(uT*.02,0.))*.6+noise(vC*vec2(3.5,5.)-vec2(uT*.03,0.))*.4; vec3 c=night(vC)+vec3(.050,.030,.040)*exp(-dot(vC-vec2(.0,.32),vC-vec2(.0,.32))*1.6)*uWide; gl_FragColor=vec4(c*(.75+.5*n)*(1.-.35*calm(vC)),1.)*uOpen; }`]
export {JOINTS}
