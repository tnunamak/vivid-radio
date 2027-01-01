// What the picture of the waking mountain is painted with. Light is linear; uFire is how much the fire lights the world, uSteam how much the summit glows before it.
const COMMON = `
uniform sampler2D uNoise; uniform float uT,uDusk,uGather,uFire,uSteam,uRest; uniform vec3 uTop;
vec3 duskAt(float e,float az){ float h=max(e,0.); vec3 c=mix(vec3(.034,.056,.165),vec3(.007,.016,.062),smoothstep(0.,.42,h));
 c+=vec3(.235,.085,.110)*exp(-h*17.)*(.40+.60*(1.-smoothstep(-.30,.30,az))); c+=vec3(.022,.016,.050)*exp(-h*4.6); return c*uDusk; }
vec3 fireAir(float e,float az){ vec2 q=vec2(az-uTop.x,(e-uTop.y)*1.25); float d=length(q); return (vec3(.95,.235,.060)*.46*exp(-d*12.)+vec3(.34,.056,.030)*(.44*exp(-d*6.4)+.22*exp(-max(e,0.)*10.)*exp(-abs(q.x)*2.2)))*uFire; }
vec3 veil(vec3 c,vec3 w,float k){ vec3 d=w-cameraPosition; float l=length(d); return mix(c,duskAt(.035,atan(d.x,-d.z))*.62+fireAir(.05,atan(d.x,-d.z))*.50,1.-exp(-l*k)); }
`
export const SKY = [`varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=vec4(p.xy,p.w*.999999,p.w); }`, COMMON + `
varying vec3 vDir; uniform float uSpread,uSeed; uniform vec3 uSwell;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453); }
float thick(vec2 q,float ell){ vec2 k=q*vec2(.80,1.15); float a=texture2D(uNoise,k*.55+vec2(-uT*.0016,-uT*.0011)).r,b=texture2D(uNoise,k*1.45+(a-.5)*.34+vec2(uT*.0021,-uT*.0035)).g,c=texture2D(uNoise,k*3.6+(b-.5)*.30+vec2(0.,-uT*.006)).b;
 return smoothstep(.0,.52,a*.55+b*.48+c*.16-.47+(1.-ell)*.62); }
void main(){ vec3 d=normalize(vDir); float e=asin(clamp(d.y,-1.,1.)),az=atan(d.x,-d.z); vec3 c=duskAt(e,az);
 vec2 g=vec2(az,e)*86.,id=floor(g),f=fract(g)-.5; float r=hash(id); vec2 o=vec2(hash(id+7.1),hash(id+3.3))-.5; float star=step(.955,r)*exp(-dot(f-o*.7,f-o*.7)*190.)*(.35+.65*hash(id+1.7));
 c+=vec3(.55,.68,1.)*star*smoothstep(.06,.30,e)*(.55+.9*uGather)*(1.-.8*uFire);
 // long quiet bars of evening cloud, low over the land
 float bar=texture2D(uNoise,vec2(az*.55+uT*.0007,e*3.4)).r*.6+texture2D(uNoise,vec2(az*1.3-uT*.001,e*8.)).g*.4; bar=smoothstep(.50,.74,bar)*smoothstep(.02,.07,e)*(1.-smoothstep(.12,.42,e));
 c=mix(c,c*.62+vec3(.110,.040,.080)*uDusk*exp(-e*6.),bar*.75);
 { vec2 q=vec2(az-uTop.x,(e-uTop.y)*1.2); c*=1.-uFire*(.02+.74*exp(-length(q)*4.6)); } c+=fireAir(e,az);
 // the cloud the mountain makes: it grows out of the column, leans with the wind, and hangs over the upper half with fire on its underside
 if(uSpread>.001&&e>.05){ vec2 q=vec2(az-uTop.x,e); q.y-=q.x*.16*uSpread;  vec2 mid=vec2(.045+.15*uSpread,uTop.y+.165+.120*uSpread),s=vec2(.035+.80*uSpread,.05+.125*uSpread),p=(q-mid)/s; p.x-=p.y*.35; float ell=length(p)*mix(1.,.86,uSpread);
  float D=thick(q,ell)*(1.-smoothstep(.55,1.55,ell))*smoothstep(.03,.34,uSpread);
  if(D>.012){ vec2 to=vec2(0.,uTop.y+.05)-q; float l=length(to); to/=max(l,.001); float T=thick(q+to*.040,length((q+to*.040-mid)/s)*mix(1.,.86,uSpread));
   float face=clamp(.34+(D-T)*2.1,0.,1.4),wave=.66+.34*sin(l*24.-uT*.95+4.*texture2D(uNoise,q*.5).r)*smoothstep(.03,.2,l),low=exp(-max(0.,q.y-uTop.y-.05)*3.6);
   vec3 body=mix(vec3(.020,.017,.055)*(.5+.5*uDusk),vec3(.030,.016,.040),uFire); vec3 lit=mix(vec3(1.75,.56,.085),vec3(.62,.072,.030),smoothstep(.03,.30,l))*exp(-l*3.5)*face*wave*low*(.9+uSwell.x*.25);
   lit+=vec3(.17,.028,.030)*face*face*exp(-l*1.5)*(.6+.4*wave); c=mix(c,body+lit*(uFire*1.25+uRest*.22),D*.94); } }
 gl_FragColor=vec4(c,1.); }`]

// The mountain
export const ROCK = [`attribute vec2 at; varying vec3 vW; varying vec2 vAt; void main(){ vAt=at; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, COMMON + `
varying vec3 vW; varying vec2 vAt; uniform sampler2D uShape,uLava; uniform float uFlow,uHigh,uBeat; uniform vec3 uVent;
void main(){ vec4 S=texture2D(uShape,vAt); vec3 N; N.xz=S.rg*2.-1.; N.y=sqrt(max(.04,1.-dot(N.xz,N.xz))); vec2 o=vW.xz-uVent.xz; float h=vW.y/uHigh,r=length(o),a=atan(o.x,o.y);
 float n1=texture2D(uNoise,vAt*vec2(6.,3.4)).g,n2=texture2D(uNoise,vAt*vec2(17.,9.5)).b,fall=texture2D(uNoise,vec2(a*2.6,r*.0016)).b,n3=texture2D(uNoise,vAt*vec2(41.,23.)).g;
 vec2 dn=vec2(n2-texture2D(uNoise,vAt*vec2(17.,9.5)+vec2(.012,0.)).b,n2-texture2D(uNoise,vAt*vec2(17.,9.5)+vec2(0.,.012)).b); N=normalize(N+vec3(dn.x,0.,dn.y)*1.1);
 float hollow=(.5-S.b)*2.,wet=S.a; // snow lies high, in the hollows, and not where it is too steep to hold
 float line=.50-.34*clamp(hollow*1.5+wet*.22,-.4,1.)+.20*(n1-.5)+.17*(fall-.5); float snow=smoothstep(line-.05,line+.17,h)*smoothstep(.10,.56,N.y+.34*hollow+.18*(n3-.5)+.13+h*.20);
 snow*=1.-.55*smoothstep(.66,.84,fall)*(1.-smoothstep(.6,1.,h));
 float west=clamp(dot(N,normalize(vec3(-.86,.30,.30))),0.,1.),sky=.5+.5*N.y,deep=clamp(.55+S.b*.9-.25*wet,.35,1.2);
 vec3 rock=mix(vec3(.050,.052,.082),vec3(.085,.072,.090),n1)*(.7+.6*n3),white=vec3(.66,.72,.90)*(.86+.2*n3),face=mix(rock,white,snow);
 vec3 c=face*(vec3(.075,.105,.300)*sky*deep*.72+vec3(.50,.33,.52)*west*west*.95+vec3(.12,.17,.42)*west*.8)*uDusk*(1.-.35*uFire);
 // firelight from the fountain over the summit, and from the glowing cloud
 vec3 L=uVent+vec3(0.,uHigh*.34,60.)-vW; float l=length(L); L/=l; float warm=clamp(dot(N,L)*.72+.28,0.,1.); warm*=warm; c+=face*deep*vec3(2.5,.66,.17)*warm*exp(-l/215.)*1.5*(uFire+uSteam*.05); c+=face*vec3(.50,.110,.052)*(.35+.65*sky)*deep*uFire*.62;
 // rivers of fire
 vec4 R=texture2D(uLava,vAt); float d=R.r*18.,s=R.g*700.,F=uFlow*720.-s+(n1-.5)*26.-d*d*1.1,on=smoothstep(-3.,9.,F); if(R.r<.995&&uFlow>.0005){
  float nose=exp(-max(F,0.)/15.),w=(1.9+2.7*R.b)*(1.+.50*nose)*(.80+.4*n1)*mix(1.,.80,uRest),core=(1.-smoothstep(w*.18,w+.5,d))*on,young=exp(-max(F,0.)/95.),up=exp(-s/150.);
  float crust=texture2D(uNoise,vec2(s*.011-uT*.016,a*3.)).b*.6+texture2D(uNoise,vec2(s*.034-uT*.035,a*9.)).g*.5; crust=smoothstep(.40,.60,crust)*(1.-young*.85)*(1.-.75*up)*(.72+.28*uRest);
  float heat=(.50+.80*nose+.95*up+.20*young)*(1.-.88*crust)*(.86+.14*uBeat)*mix(.50,1.30,(1.-smoothstep(w*.1,w,d))); vec3 hot=mix(vec3(1.25,.105,.012),vec3(3.8,1.45,.26),smoothstep(.40,1.55,heat)); float live=max(uFire,uRest*.62);
  c=mix(c,c*.25,(1.-smoothstep(w,w*2.6,d))*on*.85); c+=face*vec3(2.6,.52,.10)*exp(-d/6.5)*(1.-smoothstep(.5,1.,R.r))*on*(.3+heat)*.50*live; c=mix(c,hot*(.35+heat*.75)*live,core); }
 c+=vec3(2.6,.85,.20)*(1.-smoothstep(12.,26.,r))*step(.5,h)*(uFire*1.3+uSteam*.30);
 // a thin belt of mist at the foot
 float m=texture2D(uNoise,vec2(vW.x*.0009+uT*.0013,vW.z*.0006+.3)).r,mm=texture2D(uNoise,vec2(vW.x*.0034-uT*.002,vW.y*.011)).g; float mist=exp(-max(vW.y-3.,0.)/(5.+46.*m*m*(.4+1.2*mm)))*(.35+.75*mm); c=veil(c,vW,.00016);
 c=mix(c,vec3(.060,.062,.150)*uDusk+vec3(.20,.050,.045)*uFire*.6,min(mist,1.)*.72); gl_FragColor=vec4(c,1.); }`]

// Mountains like it, far behind
export const FAR = [`attribute vec3 iAt; attribute vec3 iAs; varying vec2 v; varying vec3 vW; varying float vK; uniform vec3 uVent; uniform float uWide; void main(){ v=vec2(position.x*2.,position.y*1.9); vK=iAs.y; vec3 w=iAt*vec3(uWide,1.,1.)+vec3(position.x*2.*iAs.x*1.75,position.y*1.9*iAs.x,0.); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, COMMON + `
varying vec2 v; varying vec3 vW; varying float vK; uniform float uWake;
void main(){ float x=abs(v.x),line=max(0.,1.075*pow(max(0.,1.-max(x,.035)),1.9)*(1.+.10*(texture2D(uNoise,vec2(v.x*.5+vK*.37,vK*.21)).r-.5))); vec3 dir=vW-cameraPosition; float az=atan(dir.x,-dir.z); float px=fwidth(v.y)+.002;
 float body=(1.-smoothstep(-px,px,v.y-line)); float up=smoothstep(0.,2.6,uWake-vK*1.55),breath=.86+.14*sin(uT*1.1+vK*2.);
 vec3 air=duskAt(.03,az)+fireAir(.05,az); vec3 c=air*mix(.36,.62,clamp(vK*.25,0.,1.)); float n=texture2D(uNoise,vec2(v.x*1.9+vK*.3,v.y*.5)).b; c+=air*vec3(.5,.55,.75)*smoothstep(.45,.75,v.y+.35*(n-.5))*.55*(.6+.4*step(v.x,0.));
 vec2 q=vec2(v.x*1.75,v.y-1.); float halo=exp(-length(q*vec2(1.,.8))*5.5),jet=exp(-q.x*q.x/(.0003+.045*max(q.y,0.)*max(q.y,0.)))*pow((1.-smoothstep(0.,.27*up+.01,q.y)),2.6)*smoothstep(-.05,.0,q.y);
 float vein=(1.-smoothstep(.0,.015,abs(v.x*1.75-.10*(1.-v.y)-.05*sin(v.y*9.+vK))))+(1.-smoothstep(.0,.013,abs(v.x*1.75+.34*(1.-v.y)+.04*sin(v.y*7.+vK*2.)))); vein*=smoothstep(1.-.62*smoothstep(.15,1.,up),1.02-.55*smoothstep(.15,1.,up),v.y)*step(v.y,1.);
 c=c*body+(vec3(1.9,.42,.08)*vein*body*.8+vec3(3.4,1.25,.30)*jet*1.2)*up*breath*max(uFire,uRest*.6); float edge=(1.-smoothstep(.75,1.,x))*(1.-smoothstep(1.5,1.9,v.y)); vec3 glow=vec3(.95,.24,.085)*halo*.62*up*breath*max(uFire,uRest*.5)*edge;
 gl_FragColor=vec4(c+glow,body*smoothstep(0.,.02,line)); }`]

// Low land in front: hills, firs, the house with its one window
export const SHORE = [`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, COMMON + `
varying vec3 vW; uniform float uNear,uLamp; uniform vec2 uHouse;
float firs(float x,float y,float cell,float tall,float k){ float i=floor(x/cell),t=0.; for(int n=-1;n<=1;n++){ float j=i+float(n); vec2 r=fract(sin(vec2(j*12.98+k,j*78.2+k*3.))*43758.5); float X=(j+.5+(r.x-.5)*.8)*cell,T=tall*(.45+.75*r.y),u=y/T; float w=(1.-u)*(.17+.05*abs(fract(u*5.)-.5)*4.)*T; t=max(t,step(0.,u)*(1.-smoothstep(-.45,.45,abs(x-X)-w))*step(u,1.)*step(.16,r.x)); } return t; }
void main(){ float x=vW.x,y=vW.y; float n=texture2D(uNoise,vec2(x*.00115+uNear*.37,uNear*.61+.13)).r,m=texture2D(uNoise,vec2(x*.0052,uNear*.3+.7)).g; float out_=mix(smoothstep(40.,330.,abs(x+30.)),smoothstep(58.,175.,abs(x+8.)),uNear);
 float land=mix(5.+46.*n*out_+4.*m,-3.+(21.*n+5.*m)*out_,uNear); if(uNear>.5) land=max(land,2.6*(1.-smoothstep(8.,26.,abs(x-uHouse.x)))+.6); float wood=smoothstep(.35,.55,m+.25*out_)*mix(1.,smoothstep(20.,34.,abs(x-uHouse.x)),uNear)*step(.05,out_);
 float a=(1.-smoothstep(-.7,.7,y-land)),t=firs(x,y-land+1.,mix(6.5,4.6,uNear),mix(13.,12.5,uNear)*(.55+.6*m),uNear*7.)*wood; t=max(t,firs(x+2.7,y-land+1.,mix(8.5,6.1,uNear),mix(10.,9.5,uNear)*(.5+.6*n),uNear*3.+2.)*wood); a=max(a,t);
 vec3 c=mix(vec3(.030,.040,.100),vec3(.012,.017,.050),uNear)*(.35+.65*uDusk); c+=vec3(.16,.036,.022)*uFire*mix(.30,.20,uNear)*(.4+.6*smoothstep(-6.,2.,y-land));
 if(uNear>.5){ vec2 q=vec2(x-uHouse.x,y-land); float wall=step(abs(q.x),3.6)*step(0.,q.y)*step(q.y,4.2),roof=step(0.,q.y-3.8)*step(abs(q.x)*.80+q.y-3.8,3.15),chim=step(abs(q.x-1.9),.42)*step(4.,q.y)*step(q.y,7.7); float all=max(max(wall,roof),chim); a=max(a,all); c=mix(c,vec3(.018,.020,.050)*(.4+.6*uDusk)+vec3(.20,.05,.025)*uFire*roof,all);
  vec2 wq=abs(q-vec2(-.9,2.05)); c=mix(c,vec3(3.6,1.75,.55)*uLamp,step(wq.x,.95)*step(wq.y,.85)); c+=vec3(.50,.20,.055)*exp(-length(q-vec2(-.9,1.6))*.30)*uLamp*.42*max(0.,1.-all*.75); }
 float foot=exp(-max(y,0.)*.16)*(1.-uNear)*.45; c=mix(c,vec3(.036,.040,.105)*uDusk*(1.-.4*uFire)+vec3(.10,.024,.020)*uFire*.6,foot); if(a<.01) discard; gl_FragColor=vec4(c,a); }`]

// The lake: what stands over it, once more, drawn long by the smallest of waves
export const LAKE = [`varying vec3 vW; varying vec4 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vP=projectionMatrix*viewMatrix*w; gl_Position=vP; }`, COMMON + `
varying vec3 vW; varying vec4 vP; uniform sampler2D uMirror; uniform float uBlack;
void main(){ vec2 s=vP.xy/vP.w*.5+.5; float d=length(vW.xz-cameraPosition.xz),near=(1.-smoothstep(14.,330.,d)); vec2 p=vW.xz;
 float a=texture2D(uNoise,p*vec2(.0042,.0150)+vec2(uT*.0022,uT*.0060)).r-.5,b=texture2D(uNoise,p*vec2(.017,.062)+vec2(-uT*.005,uT*.011)).g-.5,f=texture2D(uNoise,p*vec2(.060,.240)+vec2(uT*.008,uT*.02)).g-.5,air=texture2D(uNoise,p*vec2(.0011,.0030)+vec2(uT*.0012,0.)).r;
 float breeze=smoothstep(.40,.72,air),amp=mix(.020,.050,near)*(.55+.75*breeze); vec2 off=vec2((b*.55+f*.25)*amp*.34,(a*.8+b*.9+f*.55)*amp); vec3 c=vec3(0.); float len=mix(.006,.050,near)*(.7+.8*breeze),j=(f+.5);
 for(int i=0;i<5;i++){ float k=(float(i)+j)/5.; c+=texture2D(uMirror,clamp(s+off+vec2(off.x*k*.6,(k-.42)*len*2.),vec2(.002),vec2(.998))).rgb*(1.-.55*abs(k-.42)); } c/=3.96;
 float glance=mix(.86,.40,(1.-smoothstep(26.,700.,d))); glance*=mix(1.,.70,near)*(1.+.9*(b+f*.6)*mix(.35,1.,near)); c=c/(1.+max(c.r,max(c.g,c.b))*mix(.25,1.15,near))*glance*(1.+.75*(1.-uFire)*(1.-uBlack));
 c+=vec3(.0045,.0085,.030)*(.3+.7*uDusk)*(1.-uBlack)+duskAt(.03,-.1)*.10*smoothstep(300.,760.,d)*(.6+breeze); c*=1.-.72*uBlack; gl_FragColor=vec4(c,1.); }`]

// Steam: of the summit, and where fire meets snow. One small cloud after another, each rising, growing, thinning
export const PUFF = [`attribute vec4 iAt; attribute vec4 iAs; varying vec2 v; varying vec4 vC; varying vec3 vL; uniform float uT,uFlow,uFire,uSteam,uRest,uDusk,uGather; uniform vec3 uVent;
void main(){ v=position.xy*2.; float k=iAs.y,age=fract(uT/iAs.x+k),sec=age*iAs.x; vec3 w=iAt.xyz; float size,a; 
 if(iAs.w<.5){ float big=uFire*.85+uRest*.25; w+=vec3(sec*sec*.30+sec*2.4,sec*(13.+11.*big)-sec*sec*.16,0.)+vec3(sin(k*40.+sec*.3),0.,0.)*(1.+sec*.45)*(1.+big); size=(5.+sec*(1.7+2.3*big))*(.8+.5*iAs.z); a=smoothstep(0.,.10,age)*(1.-smoothstep(.25,1.,age))*(.26+.34*uSteam+.28*uFire+.20*uRest)*(1.-.55*uGather);
  vL=vec3(.115,.135,.300)*uDusk*(1.-.6*uFire)+mix(vec3(.55,.13,.14),vec3(1.05,.235,.060),uFire)*(uSteam*.85*exp(-sec*.11)+uFire*.80*exp(-sec*.10)+uRest*.45*exp(-sec*.08)); vL*=1.-.25*uFire; }
 else { float F=uFlow*720.-iAt.w; float fresh=smoothstep(0.,22.,F)*mix(.30,1.,exp(-max(F-22.,0.)/120.)); w+=vec3(sec*1.9+sec*sec*.20,sec*6.4,7.); size=(7.+sec*3.4)*(.7+.6*iAs.z); a=fresh*smoothstep(0.,.16,age)*(1.-smoothstep(.3,1.,age))*.46*(1.-.4*uRest); vL=vec3(.10,.11,.23)*uDusk+vec3(1.05,.30,.20)*max(uFire,uRest*.6)*mix(1.,.35,age); }
 vC=vec4(k,age,iAs.z,a); vec2 q=position.xy*2.*size; vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); if(a<.003) q=vec2(0.); gl_Position=projectionMatrix*viewMatrix*vec4(w+R*q.x+U*q.y,1.); }`, `
varying vec2 v; varying vec4 vC; varying vec3 vL; uniform sampler2D uNoise; uniform float uFire;
void main(){ float r=dot(v,v); if(r>1.) discard; vec2 k=v*vec2(.17,.12)+vC.xz*vec2(7.3,3.1); float n=texture2D(uNoise,k).r*.62+texture2D(uNoise,k*2.3+vC.y*.1).g*.45; float m=texture2D(uNoise,k-vec2(0.,.022)).r; float a=smoothstep(.40,.98,n*1.15+(1.-r)*.42-.20)*(1.-r)*(1.-r)*vC.w*1.9; a=min(a,.85);
 float under=clamp(.62-v.y*.42+(n-m)*2.,.15,1.5); gl_FragColor=vec4(vL*under*a,a*.62); }`]

// The fountain. Every drop leaves the mouth at its own moment with the strength the mountain had then, and flies its true arc; the eye sees a short piece of it as a streak
export const DROP = [`attribute vec4 iAs; attribute vec4 iBe; varying vec2 v; varying vec3 vC; uniform float uT; uniform float uPast[32]; uniform vec3 uVent; uniform vec2 uPixel;
float past(float a){ float i=clamp(a/.35,0.,30.); int n=int(i); return mix(uPast[n],uPast[n+1],fract(i)); }
void main(){ float j=iBe.w,main_=step(j,.5),life=iAs.y,age=fract(uT/life+iAs.x)*life,born=uT-age,S=past(age),on=smoothstep(iAs.z*.62,iAs.z*.62+.22,S);
 float own=main_>.5?1.:(.90-.075*j+.13*sin(born*(.55+.11*j)+j*2.1)); float lean=main_>.5?.022*sin(born*.45):(.060+.034*j)*(mod(j,2.)<.5?-1.:1.)+.030*sin(born*.5+j); own*=1.+.07*sin(born*1.7+j);
 float speed=(34.+74.*S)*own*(1.-.30*iAs.w*iAs.w*iAs.w); vec3 dir=normalize(vec3(lean+iBe.x*(.016+.085*iAs.w*iAs.w*iAs.w),1.,iBe.y*.06)); vec3 V=dir*speed; vec3 from=uVent+vec3((main_>.5?0.:sin(j*2.2)*11.)+iBe.x*2.2,-9.,iBe.y*4.+2.);
 float reach=(.34+.40*iBe.z)*(.7+.3*min(age,1.)),a1=max(0.,age-reach*(1.-(position.y+.5))); vec3 W=vec3(1.05,-13.,0.); vec3 P=from+V*a1+W*a1*a1,Q=P+(V+2.*W*a1)*.05; vec4 A=viewMatrix*vec4(P,1.),B=viewMatrix*vec4(Q,1.); vec2 t=normalize(B.xy/-B.z-A.xy/-A.z+vec2(0.,1e-6));
 float cool=smoothstep(.0,8.2,age+1.3*iAs.w),wide=mix(.86,.60,cool)*(.65+.8*iBe.z*iBe.z),least=uPixel.x*-A.z*.72,w=max(wide,least); A.xy+=vec2(-t.y,t.x)*position.x*2.*w*1.5; v=vec2(position.x*2.,position.y+.5); gl_Position=projectionMatrix*A;
 vec3 c=mix(vec3(4.4,2.35,.78),vec3(3.5,1.10,.17),smoothstep(.02,.16,cool)); c=mix(c,vec3(2.3,.38,.040),smoothstep(.16,.46,cool)); c=mix(c,vec3(.95,.085,.014),smoothstep(.46,.95,cool)); float out_=(1.-smoothstep(life*.80,life,age))*smoothstep(0.,.10,age)*smoothstep(-210.,-120.,P.y-uVent.y);
 vC=c*on*out_*(wide/w)*mix(.30,.72,smoothstep(0.,2.2,age)); if(on*out_<.004) gl_Position=vec4(0.,0.,-2.,1.); }`, `
varying vec2 v; varying vec3 vC; void main(){ float a=exp(-v.x*v.x*3.6)*smoothstep(0.,.55,v.y)*(1.-smoothstep(.86,1.02,v.y)); gl_FragColor=vec4(vC*a,0.); }`]

// The warm air round the fountain
export const HALO = [`varying vec2 v; uniform vec3 uVent; uniform float uJet; void main(){ v=position.xy*2.; vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); gl_Position=projectionMatrix*viewMatrix*vec4(uVent+R*v.x*235.+vec3(0.,v.y*265.+uJet*70.,30.),1.); }`, `
varying vec2 v; uniform float uFire,uSteam,uJet,uRest; void main(){ float r=length(v*vec2(1.25,1.)); float edge=(1.-smoothstep(.55,1.,r)); vec2 q=vec2(v.x*235.,v.y*265.+uJet*70.); float stem=exp(-q.x*q.x/(90.+max(q.y,0.)*5.))*smoothstep(-14.,10.,q.y)*(1.-smoothstep(20.*uJet,170.*uJet+6.,q.y));
 vec3 c=vec3(1.05,.265,.050)*(exp(-r*5.2)*.50+exp(-r*12.)*.55)*edge*uFire+vec3(2.1,.62,.11)*stem*.34*uFire; float m=exp(-length(q-vec2(0.,2.))*.060); c+=vec3(1.25,.30,.24)*m*(uSteam*.62+uRest*.35)*edge; gl_FragColor=vec4(c,0.); }`]

// Ash like thin paper, and birds
export const ASH = [`attribute vec4 iAs; varying float vA; varying vec3 vC; uniform float uT,uFire,uAsh; uniform vec2 uPixel; void main(){ float life=17.+9.*iAs.y,g=fract(uT/life+iAs.x),s=g*life; vec3 c=cameraPosition; float y=abs(c.y); float z=-(34.+150.*iAs.z*iAs.z); float span=-z*.95; vec3 w=vec3(c.x+(iAs.w*2.-1.)*span+s*1.25+3.*sin(s*.5+iAs.y*30.),y+(-z*.62)*(1.25-1.5*g)+1.4*sin(s*.9+iAs.x*50.),c.z+z);
 vec4 p=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp((.13+.20*iAs.y)/uPixel.x/-p.z*2.2,1.,6.); vA=smoothstep(0.,.12,g)*(1.-smoothstep(.8,1.,g))*uAsh*(.35+.65*pow(.5+.5*sin(s*1.3+iAs.w*40.),2.)); vC=mix(vec3(1.5,.34,.06),vec3(.55,.10,.05),iAs.y); }`, `
varying float vA; varying vec3 vC; void main(){ vec2 q=gl_PointCoord-.5; gl_FragColor=vec4(vC*exp(-dot(q,q)*16.)*vA,0.); }`]
export const BIRD = [`attribute vec4 iAs; varying float vL; uniform float uT,uFlight,uSide; void main(){ float k=iAs.x,beat=uT*(3.3+.5*iAs.y)+k*1.7,glide=smoothstep(-.2,.5,sin(uT*.42+k*.9)); float x=position.x,ax=abs(x); float lift=sin(beat-ax*.9)*(.55*ax)*mix(.22,1.,glide)+.10*ax; vec3 w=vec3(x*5.4,lift*5.4-ax*ax*.5,position.z*3.4+ax*1.5);
 w.xz=mat2(.42,.91,-.91,.42)*w.xz; w+=vec3(-uSide*1.25+uFlight*19.+iAs.z*1.,58.+iAs.w+uFlight*1.1+2.5*sin(uT*.5+k),-470.-k*12.); vL=ax; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, `
varying float vL; uniform float uFire,uDusk; void main(){ gl_FragColor=vec4(vec3(.010,.010,.028)+vec3(.20,.045,.020)*vL*uFire,1.); }`]
