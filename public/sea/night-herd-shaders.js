import {HER} from "./night-her.js"
// The light of the herd. One light for everything: the bright heart of the Milky Way behind them, which draws a rim on glass; and one small warm lamp.
const SUMS = `precision highp float;
float sq(float x){return x*x;} float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);} float h1(float x){return fract(sin(x*127.1)*43758.5453);}
`
export const SKY = `
uniform sampler2D uDust; uniform float uT,uWake,uSpan;
// the night as seen along d: deep blue, a slanting river of dust, and after the release its heart of rose and gold
vec3 night(vec3 d,float fine){ vec2 q=d.xy/max(.25,-d.z); float a=.62; vec2 r=vec2(q.x*cos(a)+q.y*sin(a),-q.x*sin(a)+q.y*cos(a)); // along the river, across it
 vec4 n=texture2D(uDust,r*vec2(.50,.62)+vec2(uT*.0011,0.)),m=texture2D(uDust,r*vec2(1.25,1.7)+vec2(.37-uT*.002,.11)+(n.xy-.5)*.16);
 float w=r.y-.02+.16*(n.x-.5)+.05*sin(r.x*3.+1.),band=exp(-w*w*mix(20.,11.,uWake)),core=exp(-(sq((q.x-.03)/uSpan)+sq((q.y-.20)*1.2))*11.),lane=ss(.25,.95,m.a)*exp(-w*w*40.);
 float up=ss(-.55,.6,q.y); vec3 c=mix(vec3(.0022,.0030,.011),vec3(.0045,.0095,.034),up);
 vec3 cold=vec3(.020,.040,.088)*band*(.25+1.5*n.y*m.x)+vec3(.004,.009,.022)*ss(.35,.8,n.x)*up;
 vec3 warm=(vec3(.030,.034,.135)*(.3+1.2*m.x*n.y)+vec3(.190,.066,.135)*core*(.12+1.7*m.y*(.4+.9*n.y))+vec3(.44,.25,.125)*core*core*(.15+1.6*m.x*(.4+.8*m.y)))*band+vec3(.006,.009,.036)*up+vec3(.030,.014,.050)*core;
 c+=mix(cold,warm,uWake); c*=1.-.45*lane*ss(-.25,.15,q.y);
 float low=ss(-.10,-.42,q.y); c=mix(c,c*.42+vec3(.002,.003,.010),low);
 if(fine>.5){ float s=texture2D(uDust,q*1.9+.13).b,t=texture2D(uDust,q*3.7+.41).b; c+=(vec3(.75,.86,1.)*s*s*1.5+vec3(.9,.85,1.)*t*t*.55*(.4+band))*(.55+.45*up); }
 return c; }
`
const BONES = `attribute vec4 aBone,aWeight; attribute float aThick; uniform vec4 uBone[72];
vec3 row(int b,vec4 p){return vec3(dot(uBone[b],p),dot(uBone[b+1],p),dot(uBone[b+2],p));}
vec3 bend(vec4 p){ return row(int(aBone.x+.5)*3,p)*aWeight.x+row(int(aBone.y+.5)*3,p)*aWeight.y+row(int(aBone.z+.5)*3,p)*aWeight.z+row(int(aBone.w+.5)*3,p)*aWeight.w; }
`
// Flesh swells from the lines of the constellation: every point of the skin knows how thick the limb is there.
export const BEAST_VERT = SUMS + BONES + `uniform float uSwell; varying vec3 vN,vP,vRest,vV; varying float vThick;
void main(){ vRest=position; vThick=aThick; vec3 n=bend(vec4(normal,0.)),p=bend(vec4(position-normal*aThick*mix(.62,.96,ss(.018,.045,aThick))*(1.-uSwell),1.)); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; vV=(vec4(cameraPosition-w.xyz,0.)*modelMatrix).xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
const GLASS = `uniform vec3 uLamp,uAir,uTint; uniform float uLampOn,uFar,uShow,uPulse,uStream,uSoft; varying vec3 vP;
// what is inside dark glass: dust at three depths, which moves against itself when we or the beast move
vec3 inside(vec3 rest,vec3 v,float body){ vec2 s=v.xy/(abs(v.z)+.55); vec2 f=vec2(-uStream,uStream*.25),e=rest.xy+vec2(rest.z*.5,0.);
 vec4 a=texture2D(uDust,e*.33-s*.05+f),b=texture2D(uDust,e*.95+vec2(.3,.1)-s*.14+f*1.7+(a.xy-.5)*.22),c=texture2D(uDust,e*2.1-s*.30+f*2.4+.6);
 // one stream of dust runs the length of the beast, thickest in the breast
 float stream=exp(-sq((rest.y-.80-.08*sin(rest.x*3.+a.x*4.))*3.6)),fine=texture2D(uDust,e*4.3+(c.xy-.5)*.20-s*.42+f*3.).y,thick=(.20+.80*b.x)*(.30+.70*c.y)*(.25+.75*fine); vec3 col=mix(vec3(.0030,.0085,.036),vec3(.020,.011,.080),a.y); col+=vec3(.030,.050,.190)*thick*(.20+stream)+vec3(.150,.060,.170)*stream*sq(thick)*a.x*1.6+vec3(.30,.22,.20)*stream*sq(sq(thick))*1.5;
 vec3 star=vec3(.8,.9,1.)*(sq(c.b)*2.6+sq(b.b)*2.0)*(.35+1.1*stream); return (col*.66+star*1.15)*(.25+.75*body); }
vec3 finish(vec3 c){ return mix(c,uAir,uFar); }
`
export const BEAST_FRAG = SUMS + SKY + GLASS + `varying vec3 vN,vRest,vV; varying float vThick; uniform float uSwell;
void main(){ vec4 g=texture2D(uDust,vRest.xy*.9+vRest.z*.3); if(uShow*1.25-(.55*g.x+.45*g.y)<.12) discard;
 vec3 N=normalize(vN),V=normalize(cameraPosition-vP); float nv=clamp(dot(N,V),0.,1.),edge=1.-nv,f=edge*edge*edge; vec3 back=normalize(vec3(-.72,.64,-.42)); float lit=ss(-.35,.75,dot(N,back)),top=ss(.1,1.,N.y);
 vec3 c=vec3(.0016,.0024,.0085)+inside(vRest,vV,.30+.70*nv)*uTint; c*=0.3+0.7*ss(.05,.85,vRest.y);
 // the rim: pearl where it looks to the light, violet where it does not
 vec3 R=reflect(-V,N); float sky=ss(.15,.95,dot(R,normalize(vec3(.1,.75,-.25)))); c+=vec3(.045,.060,.150)*sky*(.25+.75*edge);
 c+=mix(vec3(.025,.02,.09),vec3(1.20,1.16,1.22),lit)*(f*edge*edge*1.7+ss(.76,.98,edge)*1.0*lit)*(.9+.35*uPulse); c+=vec3(.07,.10,.24)*top*edge*.9;
 vec3 L=uLamp-vP; float r2=dot(L,L); L/=sqrt(r2+1e-5); float w=uLampOn/(1.+r2*uSoft); c+=vec3(1.05,.46,.15)*w*(.02+.55*sq(clamp(dot(N,L)*.6+.4,0.,1.))+.7*pow(clamp(dot(reflect(-L,N),V),0.,1.),24.));
 float raw=sq(1.-uSwell); c=mix(c,vec3(.16,.24,.62)*(.25+.5*g.x)+vec3(1.9,1.75,1.7)*f,raw);
 gl_FragColor=vec4(finish(c),1.); }`
// One feather, many times: it sits on the arm of the wing at aFeather.x and lies in row aFeather.y.
export const WING_VERT = SUMS + `attribute vec4 aFeather; uniform float uOpen,uFlap,uSwell; varying vec3 vN,vP,vRest,vV; varying vec2 vQ; varying float vRow;
void main(){ float s=aFeather.x,rowOf=aFeather.y,k=aFeather.z,side=aFeather.w,u=position.x,v=position.y; vQ=vec2(u,v); vRow=rowOf;
 float a=mix(.95,.16,uOpen)+.46*sin(uFlap)*uOpen+.05,b=mix(-.3,-.10,uOpen)-.62*sin(uFlap-1.05)*uOpen,L=.92*mix(.30,1.,uOpen),ph=a+b*s;
 // the arc of the wing; nearly straight it is worked out as a series, so that nothing leaps where the bend changes its side
 vec2 arc=abs(b)<.02?vec2(s*sin(a)+b*s*s*cos(a)*.5,s*cos(a)-b*s*s*sin(a)*.5):vec2((cos(a)-cos(ph))/b,(sin(ph)-sin(a))/b);
 vec3 at=vec3(.10+.17*sin(min(s,.62)/.62*1.75)-.30*sq(max(0.,s-.45)),.055+arc.x*L,.05+arc.y*L); at.x=mix(.12-.5*s,at.x,uOpen);
 vec3 out1=vec3(0.,sin(ph),cos(ph)),up=vec3(0.,cos(ph),-sin(ph)),x=vec3(1.,0.,0.);
 float fan=(mix(-.02,1.42,ss(.34,1.04,s))+.03*(k-.5))*mix(.1,1.,uOpen),len=mix(mix(.34,.66,ss(.30,.78,s)),.50,ss(.86,1.,s))*mix(.5,1.,ss(0.,.18,s)); float wide=mix(.062,.040,ss(.45,.95,s));
 if(rowOf>.5){len*=.50;wide*=.92;} if(rowOf>1.5){len*=.60;} if(rowOf>2.5){len*=.62;wide*=.9;} len*=.96+.08*k;
 vec3 dir=-x*cos(fan)+out1*sin(fan),across=x*sin(fan)+out1*cos(fan); float shape=sqrt(max(0.,1.-pow(max(u,0.),mix(7.,3.2,ss(.5,.9,s)))))*(.50+.50*ss(0.,.25,u))*mix(1.,.72+.28*ss(.75,.4,u),ss(.6,.9,s));
 vec3 p=at+x*(.028-.012*rowOf)+up*(.007*rowOf+.004*k)+dir*len*u+across*wide*shape*v*2.*uSwell-up*(.10*u*u*len*(1.+.9*cos(uFlap)*uOpen)); vec3 n=normalize(up+across*v*.9+dir*.25*u);
 p.z*=side; n.z*=side; vRest=p; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; vV=(vec4(cameraPosition-w.xyz,0.)*modelMatrix).xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
export const WING_FRAG = SUMS + SKY + GLASS + `varying vec3 vN,vRest,vV; varying vec2 vQ; varying float vRow;
void main(){ vec4 g=texture2D(uDust,vRest.xz*.7); float born=uShow*1.35-(.55*g.x+.45*g.y)-.15; if(born<0.) discard;
 vec3 N=normalize(vN),V=normalize(cameraPosition-vP); if(dot(N,V)<0.) N=-N; float e=abs(vQ.y)*2.,barb=texture2D(uDust,vec2(vQ.x*.35+vRest.z,vQ.y*.02+vQ.x*.9)).a;
 // thin glass with the light of the sky behind it: clear at the tip, dark at the root, where the next row lies over it
 vec3 through=mix(vec3(.05,.07,.24),vec3(.34,.34,.72),vQ.x*.8+.2*barb)*(.35+.65*ss(.0,.65,vQ.x)); through+=vec3(.55,.30,.36)*sq(vQ.x)*.55*g.y;
 vec3 c=through*(.55+.5*barb)*(vRow>.5?.80:1.)+inside(vRest.xzy*.8,vV.xzy,.35); c+=vec3(1.05,.98,1.05)*(pow(max(e,0.),7.)*.55+ss(.12,.0,e)*.28*(1.-vQ.x)+ss(.90,1.,vQ.x)*.4)*(.9+.35*uPulse);
 c+=vec3(1.5,1.15,.85)*ss(.10,.0,born)*step(uShow,.995); gl_FragColor=vec4(finish(c*uTint),1.); }`
export const SKY_VERT = `varying vec3 vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vD=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }`
export const SKY_FRAG = SUMS + SKY + `varying vec3 vD; void main(){ vec3 c=night(normalize(vD),1.); gl_FragColor=vec4(c+(h1(dot(gl_FragCoord.xy,vec2(.131,.717)))-.5)*.0016,1.); }`
// A point of light: aStar = size, warmth, own number, how bright
export const STAR_VERT = SUMS + `attribute vec3 aAt; attribute vec4 aStar; uniform float uT,uTall,uPulse; varying vec2 vQ; varying vec4 vS; varying float vTw;
void main(){ vQ=position.xy; vS=aStar; vec4 p=viewMatrix*vec4(aAt,1.); vTw=.80+.20*sin(uT*(1.3+2.*h1(aStar.z))+aStar.z*40.); vec4 c=projectionMatrix*p; c.xy+=position.xy*aStar.x*(1.+.12*uPulse)*c.w*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.); gl_Position=c; }`
export const STAR_FRAG = SUMS + `varying vec2 vQ; varying vec4 vS; varying float vTw;
void main(){ float r=length(vQ); if(r>1.) discard; float core=exp(-r*r*420.)*3.2+exp(-r*r*70.)*.55,halo=sq(1.-r)*sq(1.-r)*.085,ray=(exp(-abs(vQ.x)*95.)*sq(max(0.,1.-abs(vQ.y)*1.25))+exp(-abs(vQ.y)*95.)*sq(max(0.,1.-abs(vQ.x)*1.25)))*.50; vec3 c=mix(vec3(.62,.80,1.25),vec3(1.35,.92,.50),vS.y); gl_FragColor=vec4((vec3(1.05)*core+c*(halo+ray+core*.5))*vTw*vS.w,0.); }`
// A line from star to star: uTwo ends, how far it has been drawn, how bright
export const LINE_VERT = SUMS + `attribute vec3 aFrom,aTo; attribute vec4 aLine; uniform vec2 uSize; varying vec2 vQ; varying vec4 vL;
void main(){ vQ=vec2(position.x,position.y); vL=aLine; vec4 a=projectionMatrix*viewMatrix*vec4(aFrom,1.),b=projectionMatrix*viewMatrix*vec4(mix(aFrom,aTo,aLine.x),1.); vec2 d=(b.xy/b.w-a.xy/a.w)*uSize; float l=max(length(d),1e-4); d/=l; vec4 c=mix(a,b,position.x); c.xy+=vec2(-d.y,d.x)*position.y*aLine.z/uSize*c.w; gl_Position=c; }`
export const LINE_FRAG = SUMS + `varying vec2 vQ; varying vec4 vL; void main(){ float e=abs(vQ.y),c=exp(-e*e*26.)+.16*sq(1.-e); float tip=exp(-sq((1.-vQ.x)*9.))*(1.-ss(.80,1.,vL.x))*3.; gl_FragColor=vec4(mix(vec3(.66,.82,1.15),vec3(1.2,.95,.70),vL.w)*c*(vL.y+tip*step(.001,vL.x)*step(.02,vL.y)),0.); }`
// Where a foot comes down: a ring that runs out over nothing, and sparks that rise from it. aRing = place and age, aMore = angle, which, size, 1 for the ring itself
export const RING_VERT = SUMS + `attribute vec4 aRing,aMore; varying vec2 vQ; varying vec3 vR; uniform float uT;
void main(){ vQ=position.xy; float t=uT-aRing.w,ring=aMore.w; vR=vec3(t,ring,aMore.y); vec3 at=aRing.xyz; float s=aMore.z;
 if(ring>.5){ at+=vec3(position.x,0.,position.y)*s*(.10+.95*(1.-exp(-t*1.5))); gl_Position=projectionMatrix*viewMatrix*vec4(at,1.); }
 else { float k=h1(aMore.y+.3),go=(.14+.55*(1.-exp(-t*(1.2+k))))*(.35+.65*h1(aMore.y+.7)); at+=s*vec3(cos(aMore.x)*go,(.55*k+.15)*(1.-exp(-t*1.7))*.8-.05*t*t,sin(aMore.x)*go); vec4 p=projectionMatrix*viewMatrix*vec4(at,1.); p.xy+=position.xy*.0085*(.5+k)*p.w*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.); gl_Position=p; }
 if(t>3.4||t<0.) gl_Position=vec4(2.,2.,2.,1.); }`
export const RING_FRAG = SUMS + `varying vec2 vQ; varying vec3 vR; uniform float uShow,uT; uniform sampler2D uDust;
void main(){ float r=length(vQ); if(r>1.) discard; float die=sq(1.-vR.x/3.4)*ss(0.,.06,vR.x); vec3 c; if(vR.y>.5){ float a=atan(vQ.y,vQ.x),spark=texture2D(uDust,vec2(a*.9,vR.z*.13+.2)).b+texture2D(uDust,vec2(a*.5,r*.3+vR.z)).x*.5; c=vec3(.75,.62,1.05)*(exp(-sq((r-.90)*26.))*(.35+1.5*spark)+exp(-sq((r-.72)*16.))*.10+.10*sq(1.-r)*exp(-vR.x*3.)*6.); } else c=mix(vec3(.7,.8,1.2),vec3(1.5,1.,.55),h1(vR.z+2.))*(exp(-r*r*9.)*1.6)*(.6+.4*sin(uT*9.+vR.z*50.)); gl_FragColor=vec4(c*die*uShow,0.); }`
// The lamps of cut glass before the release. aLamp = place, size; aOwn = turn, warmth, lit
export const LAMP_VERT = SUMS + `attribute vec3 aCut; attribute vec4 aLamp; attribute vec3 aOwn; varying vec3 vN,vV,vCut; varying vec2 vO;
void main(){ float a=aOwn.x,c=cos(a),s=sin(a); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 p=R*position; vN=R*normal; vec4 w=vec4(aLamp.xyz+p*aLamp.w,1.); vV=cameraPosition-w.xyz; vCut=aCut; vO=aOwn.yz; gl_Position=projectionMatrix*viewMatrix*w; }`
export const LAMP_FRAG = SUMS + `varying vec3 vN,vV,vCut; varying vec2 vO; uniform float uT;
void main(){ vec3 N=normalize(vN),V=normalize(vV); float nv=abs(dot(N,V)),m=min(vCut.x,min(vCut.y,vCut.z)),line=ss(.055,.0,m); float facet=h1(floor(dot(N,vec3(17.,31.,47.))*9.)),flash=pow(max(facet,0.),3.);
 vec3 cold=vec3(.075,.13,.27)*(.35+.9*facet)+vec3(.34,.5,.85)*flash*.5+vec3(.45,.65,1.)*line*.5; float deep=vCut.z; vec3 warm=mix(vec3(2.6,1.55,.62),vec3(.85,.25,.06),ss(.0,.8,deep))*(.30+.75*facet+.45*nv)+vec3(1.6,1.0,.45)*line*.45;
 gl_FragColor=vec4(mix(cold,mix(vec3(.5,.75,1.3)*(.4+facet)+vec3(1.)*line,warm,vO.x),vO.y),1.); }`
// The ladder and the threads: soft lines on long strips. kind 0 ladder, 1 thread
export const LADDER_VERT = `uniform vec3 uFoot,uHead,uSide; varying vec2 vQ; varying vec3 vP; void main(){ vQ=vec2(position.x*2.,position.y); vec3 p=mix(uFoot,uHead,position.y)+uSide*position.x*2.; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const LADDER_FRAG = SUMS + `varying vec2 vQ; varying vec3 vP; uniform vec3 uLamp; uniform float uLampOn,uRungs,uThin,uShow; 
void main(){ float x=abs(vQ.x),w=fwidth(vQ.x)*.75+.045; float rail=ss(w*1.3,w*.3,abs(x-.90)); float y=fract(vQ.y*uRungs),wy=fwidth(vQ.y*uRungs)*.7+.05; float rung=ss(wy*1.5,wy*.4,abs(y-.5))*step(x,.9); float a=max(rail,rung*.9)*ss(0.,.16,vQ.y)*ss(1.,.80,vQ.y)*uShow; if(a<.01) discard;
 float r=distance(vP,uLamp); vec3 c=vec3(.060,.095,.19)+vec3(1.8,.85,.30)*uLampOn*.55/(1.+r*r*uThin); gl_FragColor=vec4(c,a); }`
export const KEEPER_VERT = SUMS + BONES + `varying vec3 vN,vP,vRest; void main(){ vRest=position; vec3 n=bend(vec4(normal,0.)),p=bend(vec4(position,1.)); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`
export const KEEPER_FRAG = SUMS + `varying vec3 vN,vP,vRest; uniform vec3 uLamp; uniform float uLampOn,uThin,uShow; 
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP),L=uLamp-vP; float r2=dot(L,L); L=normalize(L); float e=1.-clamp(dot(N,V),0.,1.); vec3 cloth=vRest.y>.815&&vRest.y<.915&&vRest.x>.012?vec3(.9,.62,.45):vRest.y>.80||(vRest.x<-.075&&vRest.y>.55)?(vRest.y>.9?vec3(.12,.10,.16):vec3(.62,.10,.07)):abs(vRest.z)>.06&&vRest.y<.452&&vRest.y>.38?vec3(.9,.62,.45):vec3(.16,.19,.34);
 vec3 c=cloth*(vec3(.05,.085,.19)*(.45+.55*N.y)+vec3(.10,.16,.32)*ss(.5,1.,e)*.9); c+=cloth*vec3(3.4,1.6,.52)*uLampOn*clamp(dot(N,L)*.75+.25,0.,1.)/(1.+r2*uThin); gl_FragColor=vec4(c,1.); }`
// The dust: r and g two soft clouds, b small stars, a dark threads. It repeats without a seam.
export const DUST_FRAG = SUMS + `varying vec2 vUv; uniform float uSeed;
vec2 h2(vec2 p,float n){ p=mod(p,n)+uSeed; return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float no(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i,n).x,h2(i+vec2(1.,0.),n).x,f.x),mix(h2(i+vec2(0.,1.),n).x,h2(i+vec2(1.,1.),n).x,f.x),f.y); }
float fb(vec2 p,float n){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*no(p*n+float(i)*7.,n); a*=.52; n*=2.; } return s; }
float pts(float n,float r,float few){ vec2 p=vUv*n,i=floor(p),f=fract(p); vec2 h=h2(i+.5,n); float k=h2(i+9.5,n).x; float d=length(f-.2-.6*h); return step(few,k)*exp(-d*d/(r*r))*(.35+.65*fract(k*57.)); }
void main(){ vec2 u=vUv; float a=fb(u,4.),b=fb(u+vec2(.31,.17)+(a-.5)*.25,5.),c=fb(u+vec2(.7,.4)+(b-.5)*.3,6.),t=1.-abs(2.*fb(u+vec2(a,b)*.12,7.)-1.); gl_FragColor=vec4(ss(.22,.78,a),ss(.22,.78,b),clamp(pts(26.,.055,.72)+pts(61.,.10,.80)*.55+pts(120.,.17,.85)*.35,0.,1.),sq(sq(t))*.8+.2*c); }`
 
// Share the two optical programs without changing the original equations. The branch is uniform over a draw.
const mainOf = s => s.slice(s.indexOf("void main(){")+12,s.lastIndexOf("}"))
export const PARTICLE_VERT = SUMS + `attribute vec3 aAt; attribute vec4 aStar,aRing,aMore; uniform float uT,uPulse,uParticle; varying vec2 vQ; varying vec4 vS; varying float vTw; varying vec3 vR; void main(){ if(uParticle<.5){` + mainOf(STAR_VERT) + `}else{` + mainOf(RING_VERT) + `}}`
export const PARTICLE_FRAG = SUMS + `varying vec2 vQ; varying vec4 vS; varying float vTw; varying vec3 vR; uniform float uShow,uT,uParticle; uniform sampler2D uDust; void main(){if(uParticle<.5){` + mainOf(STAR_FRAG) + `}else{` + mainOf(RING_FRAG) + `}}`
export const STROKE_VERT = SUMS + `attribute vec3 aFrom,aTo;attribute vec4 aLine;uniform vec2 uSize;uniform vec3 uFoot,uHead,uSide;uniform float uStroke;varying vec2 vQ;varying vec4 vL;varying vec3 vP;void main(){if(uStroke<.5){` + mainOf(LINE_VERT) + `}else{` + mainOf(LADDER_VERT) + `}}`
export const STROKE_FRAG = SUMS + `varying vec2 vQ;varying vec4 vL;varying vec3 vP;uniform vec3 uLamp;uniform float uLampOn,uRungs,uThin,uShow,uStroke;void main(){if(uStroke<.5){` + mainOf(LINE_FRAG) + `}else{` + mainOf(LADDER_FRAG).replace("vec4(c,a)","vec4(c*a,a)") + `}}`

// One program for keeper and beast: a full keeper is an unswelled-offset skin at uSwell=1.
// Their two fragments keep the very same cloth and star-animal equations.
export const SKIN_FRAG = BEAST_FRAG.slice(0,BEAST_FRAG.indexOf("void main(){")) + `uniform float uSkin,uThin;void main(){if(uSkin<.5){`+mainOf(BEAST_FRAG)+`}else if(uSkin<1.5){`+mainOf(KEEPER_FRAG)+`}else{vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float nv=abs(dot(N,V));
 if(uSkin<3.5){ // asleep behind the door: dark blue glass, hardly more than an edge of light
  float e=1.-nv,up=ss(-.5,.9,N.y);vec3 c=vec3(.004,.011,.032)*(.6+.4*up)+vec3(.060,.125,.265)*(sq(e)*e*.8+ss(.70,.97,e)*.25)*(.22+.78*up);gl_FragColor=vec4(c,.62+.30*e);
 }else{ // the pen of the atlas: the edge of each limb, and hairs where it turns from the light
  float w=max(fwidth(nv),.0008),line=1.-ss(1.9,3.6,nv/w),shade=ss(.30,-.75,dot(N,normalize(vec3(-.35,.80,.45)))),h=abs(fract(vRest.x*19.+vRest.y*9.+.35*sin(vRest.y*11.))-.5)*2.;
  float hair=ss(1.-.60*shade,1.,h)*ss(.05,.35,shade)*.75;gl_FragColor=vec4(vec3(max(line,hair)),1.);}}}`

// The same sky inside and deep, turning glass outside: this is a uniform choice, not another shader.
export const WORLD_VERT = `attribute vec3 color; varying vec3 p,n,c,vD;
void main(){vec4 w=modelMatrix*vec4(position,1.);n=mat3(modelMatrix)*normal;c=abs(color);
 if(color.x<0.)w.xyz+=normalize(n)*(clamp(distance(w.xyz,cameraPosition)*.0011,.005,.11)-.023); // a thread of gold is as fine as one is near
 p=w.xyz;vD=p-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}`
export const WORLD_FRAG = SUMS + SKY + HER + `varying vec3 p,n,c,vD; uniform float uWorld,uFade,uLit,uTurn; uniform sampler2D uAtlas;
const vec3 CENTRE=vec3(0.,8.,-8.);
float doorway(vec3 P){if(P.y>2.55)return length(vec2(P.x,P.y-2.55))-3.65;vec2 q=vec2(abs(P.x)-.6,-.65-P.y);return length(max(q,0.))+min(max(q.x,q.y),0.)-3.05;}
vec2 globeUV(vec3 d){float u=(atan(d.x,d.z)+uTurn)/6.283185+.5,w=fract(u+.5)-.5;return vec2(fwidth(u)<=fwidth(w)+.0001?u:w,asin(clamp(d.y,-1.,1.))/3.141592+.5);} // two ways round, so that no seam shows
void main(){if(uWorld<.5){`+mainOf(SKY_FRAG)+`}else{
 vec3 N=normalize(n),v=normalize(cameraPosition-p);float front=gl_FrontFacing?1.:0.;if(front<.5)N=-N;
 float door=doorway(p);vec3 l=normalize(vec3(-.65,.65,.36));float lit=ss(-.30,.78,dot(N,l)),edge=pow(max(1.-abs(dot(N,v)),0.),2.8);vec3 col;if(uWorld>5.5&&(p.z>0.&&door<0.||uLit>.101&&distance(p,CENTRE)<17.95))discard; // no thread across the open door, and on the way out none from the other side
 float al=1.;
 if(uWorld>6.5){ // the drawing of an animal on the enamel: gold ink, and the faintest wash of colour in its body
   vec4 ink=texture2D(uAtlas,c.xy,-.6);float far=ss(.0006,.0028,fwidth(c.x)+fwidth(c.y)),k=min(1.,ink.r*(1.45+1.2*far)); // from afar the pen is firmer and the body paler, so that it stays an animal
   col=(vec3(.80,.56,.23)*k*.66+mix(vec3(.026,.060,.135),vec3(.070,.125,.235),far)*ink.a*(1.-k))*(.35+.65*lit);al=min(1.,k*.66+ink.a*mix(.42,.60,far));
 }else if(uWorld<1.5){
   // An opaque optical rendering of one clear sphere: shade the near face, looking through only its cut aperture to the actual far wall.
   if(p.z>0.&&door<0.)discard;
   vec3 d=normalize(p-CENTRE),farD=normalize(d-2.*dot(d,v)*v); vec3 nearP=CENTRE+18.*farD;
   if(front<.5&&length(cameraPosition-CENTRE)>18.1&&!(nearP.z>0.&&doorway(nearP)<0.))discard;
   vec2 q=globeUV(d);vec4 g=texture2D(uDust,q*vec2(2.,1.4)),h=texture2D(uDust,q*vec2(4.,2.3)+vec2(.13,.29));
   float yaw=atan(d.x,d.z)+uTurn,flat1=sqrt(max(0.,1.-d.y*d.y)),band=exp(-sq((d.y-.35*sin(yaw)-.10*sin(yaw*2.))*4.1)),dust=band*(.20+.8*g.g*h.r);
   // deep blue enamel, fired in several coats; the Milky Way is a pale breath across it
   vec3 deep=vec3(.003,.012,.052)+vec3(.009,.028,.085)*(.45*g.r+.35*h.a)+vec3(.120,.150,.215)*band*(.10+.95*g.g*h.r)+vec3(.16,.14,.17)*sq(dust);
   // stars in three sizes
   float big=ss(.55,.80,g.b),small=ss(.50,.85,h.b);deep+=vec3(.95,.86,.62)*big*.75+vec3(.62,.72,.92)*small*(.20+.45*band);
   // fine gold circles: latitude every fifteen degrees, and the path of the sun aslant. Finer than a dot they fade instead of flicker
   float lat=asin(clamp(d.y,-1.,1.))*3.8197186,wl=fwidth(lat),sun=abs(d.y-.36*flat1*sin(yaw+.9)),ws=fwidth(d.y)+.0005;
   float rings=(1.-ss(.5,1.5,abs(fract(lat+.5)-.5)/max(wl,.006)))*min(1.,.010/max(wl,.0001)+.25),path=(1.-ss(.5,1.5,abs(sun-.012)/max(ws,.0015)))*min(1.,.003/ws+.30);
   deep+=vec3(.46,.31,.10)*(rings*.26+path*.42)*front;
   vec3 toEye=normalize(cameraPosition-CENTRE),right=normalize(cross(vec3(0.,1.,0.),toEye)+vec3(.0001,0.,0.));float x=dot(d,right),y=d.y,nv=abs(dot(N,v));
   float window=exp(-sq((x+.56-.10*y)*6.))*ss(-.75,-.1,y)*ss(.88,.45,y);
   float rim=pow(max(1.-nv,0.),4.0);
   float rimGlow=exp(-abs(door)*3.8)*ss(.3,7.,p.z);
   col=deep*(.34+.80*lit)*(1.+.45*uLit)*(1.-.35*rim)+vec3(.20,.29,.42)*window*(.20+.10*g.r)+vec3(.20,.34,.55)*rim*(.45+.55*lit)+vec3(.30,.18,.065)*rimGlow+her(p,N)*.28;
   // a narrow profile of gold round the door, with a few stars cut into it
   if(p.z>0.&&door<.40&&front>.5){vec2 away=normalize(p.xy-vec2(0.,clamp(p.y,-.65,2.55)));float hh=(door-.20)/.20,turn=atan(p.x,p.y-.95)*1.5915494,sx=abs(fract(turn)-.5)*2.9,sy=abs(door-.20);
     float roll=dot(away,vec2(-.55,.83))*hh,star=1.-ss(.40,.46,sqrt(sx)+sqrt(sy)),groove=ss(.06,.0,abs(abs(hh)-.72));
     vec3 au=vec3(.50,.31,.095)*(.42+.50*roll+.30*g.a)+vec3(.95,.70,.32)*sq(ss(.25,.95,roll+.25*g.r))*.75;au*=1.-.55*groove;au=mix(au,vec3(.045,.026,.014)+vec3(.9,.62,.25)*ss(.05,-.10,hh)*.25,star);col=mix(col,au+vec3(.16,.095,.03)*rimGlow,ss(.40,.37,door));}
   if(front<.5)col=deep*(.20+.16*band)+vec3(.10,.08,.035)*rimGlow;
 }else{
   float fine=ss(.10,.85,1./max(.001,length(fwidth(p))*3.));vec4 g=texture2D(uDust,p.xy*.087+p.z*.026);float brush=.78+.24*g.r+.18*(texture2D(uDust,p.xy*.45+p.z*.17).a-.5)*fine;vec3 softHer=her(p,N);
   col=c*(.18+.82*lit)*brush+softHer*c*.9+c*.17*edge*lit;
   if(uWorld>3.5&&uWorld<4.5){ // hand-thick glass, light softly travels down the cut
      col=vec3(.018,.095,.13)+vec3(.11,.32,.39)*(.15+.85*edge)*(.55+.45*g.g)+vec3(.18,.13,.055)*lit*brush+softHer*.55;
   }else if(uWorld>4.5){col=c*(.62+.25*lit)+softHer*c*.12;}
   else{col*=.72+1.1*ss(.42,.78,g.r)*fine;float down=ss(-.3,.8,dot(N,normalize(vec3(.15,-.9,.35)))),broad=pow(max(0.,dot(reflect(-l,N),v)),14.);vec3 T=normalize(cross(N,p-CENTRE)+.0001);float turned=pow(max(0.,1.-sq(dot(T,normalize(l+v)))),22.);col+=(c*1.3+vec3(.10,.085,.05))*turned*(.35+1.1*g.r)*ss(18.4,18.7,distance(p,CENTRE));col+=c*(broad*brush*.55+down*.70)+c*uLit*.12;col*=mix(.19,1.,ss(-14.5,-9.,p.y));}
 }
 gl_FragColor=vec4(col*uFade,uFade*al);
}}`
export const seaFragment = frag => "precision highp float; uniform float uSeaFade;\n"+frag.replace(/}\s*$/, " gl_FragColor *= uSeaFade; }")
