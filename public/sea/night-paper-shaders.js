// A country of rings. Each ring is one sheet of paper that is hinged at its inner side; a place on it is an angle a round the middle (0 is away from us, to the
// right is more) and a way s outward from the hinge. Flat, the sheets overlap like the contours of a map. Folded, they stand round us like the scenery of a stage.
import {FOOT} from "./night-paper-cuts.js"
import {HER} from "./night-her.js"
export const PLEATS = 20
export const COMMON = `
uniform float uHard,uNarrow,uT,uFold,uLow,uLit,uFull,uRest,uShiver,uAmb,uIn,uOpen,uOut,uLitAll; uniform sampler2D tCut,tPaper; uniform vec3 uMoon;
#define TAU 6.2831853
float sat(float x){ return clamp(x,0.,1.); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),w=fract(p); w=w*w*(3.-2.*w); return mix(mix(hash(i),hash(i+vec2(1,0)),w.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),w.x),w.y); }
// behind the one who comes with us it stays dark and quiet
float calm(vec2 s){ return (1.-smoothstep(-.50,.16,s.y))*(1.-.35*smoothstep(.5,1.2,abs(s.x))); }
vec3 paper(float k){ k=mod(k,6.); return k<.5?vec3(.80,.70,.55):k<1.5?vec3(.74,.50,.43):k<2.5?vec3(.47,.53,.60):k<3.5?vec3(.86,.79,.67):k<4.5?vec3(.66,.60,.55):vec3(.62,.44,.42); }
vec3 height(float k){ return mix(mix(vec3(.34,.44,.58),vec3(.72,.60,.55),smoothstep(.25,.55,k)),vec3(.90,.78,.60),smoothstep(.5,.95,k)); }
const vec2 LAMP=vec2(-.62,-.78);
vec3 lamp(vec3 w){ vec2 q=(w.xz-vec2(-34.,-58.))/vec2(118.,135.); float l=dot(q,q); return vec3(1.,.80,.56)*(.76*exp(-l*.95)+.022)+vec3(.016,.024,.044); }`
const SHEET = `
uniform vec4 uFoot,uShape,uPhase,uPop,uShapeB,uPhaseB; uniform vec2 uRing,uInner;
float pop(float t){ t=max(0.,t); return 1.-exp(-2.7*t)*(cos(4.4*t)+.6136*sin(4.4*t)); }
float edge(float a,vec4 S,vec4 P){ float m=1.-2.*abs(sin(a*7.+P.z)), n=1.-2.*abs(sin(a*12.+P.w*2.)); return S.x+S.y*(mix(.52*sin(a*4.+P.x)+.42*sin(a*9.+P.y)+.20*sin(a*15.+P.z),.25*sin(a*4.+P.x)+.52*m+.30*n,S.z)+.07*sin(a*37.+P.w)); }
float zig(float a){ float x=a*${PLEATS.toFixed(1)}/TAU; return abs(fract(x*.5)-.5)*4.-1.; }
// s outward from the hinge, o in front of the sheet, h up along something that stands at s and leans by rel against the sheet
vec3 put(float a,float s,float o,float x,float h,float rel,out float psi){ float late=.15+.15*sin(a*3.+uPhase.x)+.06*sin(a*11.+uPhase.y), p=pop(uPop.x-late)*(1.-.07*uRest); psi=uPop.y*p+uPop.z*(.5+.5*sin(a*2.+uPhase.w));
 float b=(s/uShape.x-.45)*(.30*p+uPop.z*1.5); o+=zig(a)*mix(.10,2.1,p)+.18*sin(s*.5+a*9.)*(1.-.5*p); float t=a+uPop.w, c=cos(psi+b), q=sin(psi+b); vec2 rr=vec2(uFoot.y+s*c-o*sin(psi),uFoot.z+s*q+o*cos(psi)); float w=psi+b+rel; rr+=vec2(cos(w),sin(w))*h; if(s<0.) rr=mix(uFoot.yz,uInner-vec2(0.,.6),-s/14.)-vec2(0.,.3); // inward of the hinge the sheet lies on the ground, as far as the next hinge
 // the valley is long and narrow, so its sides stand close to us and high
 vec3 e=vec3(sin(t)*uNarrow,0.,-cos(t)); return vec3(e.x*rr.x,rr.y,e.z*rr.x)+normalize(vec3(cos(t)*uNarrow,0.,sin(t)))*x; }`
const MAP = `
float river(float r){ return .27+.30*sin(r*.036+.9)+.10*sin(r*.083+2.); }
float track(float a){ return 47.+5.*sin(a*3.+.4)+2.*sin(a*8.); }`
export const LAND = [COMMON + SHEET + `attribute vec2 aAt; varying vec3 vP; varying vec2 vQ,vS; varying float vPsi;
void main(){ float s=aAt.y<0.?-14.*step(.01,uRing.x):aAt.y*(uShape.x+uShape.y*1.25), psi; vQ=vec2(aAt.x,s); vP=put(aAt.x,s,0.,0.,0.,0.,psi); vPsi=psi; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vS=gl_Position.xy/max(.01,gl_Position.w); }`, COMMON + SHEET + MAP + `
varying vec3 vP; varying vec2 vQ,vS; varying float vPsi; uniform float uRail;
// how far outside the cut edge of a sheet that lies a little higher: its shade (x) here, soft by the distance
float shade(float d,float facing,float gap){ float w=gap*(.55+1.5*max(0.,facing)); return d>0.?0.:exp(d/w*1.5)*(.34+.52*max(0.,facing)+.10*min(0.,facing)); }
void main(){ float a=vQ.x,s=vQ.y,rho=uFoot.x+s, R=mix(rho,78.,uFold); vec2 e=vec2(sin(a),-cos(a)), n=vec2(cos(a),sin(a)), q=e*rho;
 float E=edge(a,uShape,uPhase), sl=(edge(a+.006,uShape,uPhase)-E)/.006/R, g=inversesqrt(1.+sl*sl), d=(E-s)*g, px=max(fwidth(d),1e-4), al=sat(d/px+.5); if(al<uHard) discard; al=mix(al,1.,step(.4,uHard));
 float facing=-dot((e-n*sl)*g,LAMP);
 vec2 pq=mix(q,vec2(a*78.,s),uFold); float f1=texture2D(tPaper,pq/34.).r-.5, f2=texture2D(tPaper,pq.yx/91.+.37).r-.5, cloud=noise(q*.09+uRing.x*7.)-.5, fibre=f1*.55+f2*.45;
 vec3 body=paper(uShape.w); float dark=0., rim=0.;
 // a second sheet, glued on this one
 float E1=E-7.5-2.6*sin(a*6.+uPhase.y)-1.4*sin(a*19.+uPhase.x), d1=(E1-s)*g, on=sat(d1/px+.5); body=mix(body,paper(uShape.w+(uRing.y>.5?3.:1.)),on*.85); dark=max(dark,(1.-on)*shade(min(0.,d1),facing,2.0)); rim+=on*(1.-smoothstep(0.,max(.35,px*1.2),d1))*(.55-.45*facing);
 // furrows pressed into some of the fields
 float fld=hash(floor(vec2(a*5.+uPhase.x,uRing.x*9.))), fur=sin(dot(q,vec2(cos(fld*6.),sin(fld*6.)))*2.2); body*=1.+.05*fur*step(.55,fld)*(1.-smoothstep(.5,1.6,px*2.))*on;
 // the crease of each pleat stays visible
 float x=a*${PLEATS.toFixed(1)}/TAU, cr=abs(fract(x+.5)-.5)*TAU/${PLEATS.toFixed(1)}*R, side=fract(x*.5)<.5?1.:-1.; float crease=exp(-cr*cr/(px*px*.9+.05));
 // path, rails
 float way=abs(rho-track(a))*.95, pw=1.25-way, pa=sat(pw/px+.5)*(1.-smoothstep(1.15,1.35,abs(a+.1)))*(1.-uFold); body=mix(body,vec3(.92,.84,.70),pa*.9); dark=max(dark,(1.-pa)*.30*exp(-max(0.,way-1.25)*1.3)*(1.-smoothstep(1.15,1.35,abs(a+.1)))*(1.-uFold));
 if(uRail>.5){ float t=(E-4.2-s)*g, y=abs(t)-.62, sl2=(1.-smoothstep(.25,.75,abs(fract(a*R*.55)-.5)*2.)); float ra=sat((.16-abs(y))/px+.5)+.55*sl2*sat((1.1-abs(t))/px+.5)*(1.-smoothstep(.3,1.2,px)); body=mix(body,vec3(.16,.13,.14),sat(ra)*.75); }
 // the river of foil lies under the paper: its banks are cut, and throw their shade on it
 float dr=(a-river(rho))*mix(rho,78.,uFold), hw=2.3+.013*rho+.7*sin(rho*.21), in_=max(hw-abs(dr),(13.+2.*sin(a*3.+1.)+1.2*sin(a*7.))-rho), wet=sat(in_/px+.5); 
 rim+=(1.-wet)*(1.-smoothstep(0.,max(.3,px*1.2),-in_))*(.5+.5*sign(dr)*.8);
 // light: the lamp above the table
 vec3 flat_=lamp(vP)*(1.+side*.045*(.4+.6*abs(e.x))+.30*fibre+.10*cloud)*(1.-.16*crease);
 if(uRing.x>.05){ float sb=rho-uFoot.w, Eb=edge(a,uShapeB,uPhaseB), sb1=(edge(a+.006,uShapeB,uPhaseB)-Eb)/.006/R, gb=inversesqrt(1.+sb1*sb1), fb=-dot((e-n*sb1)*gb,LAMP); dark=max(dark,1.05*shade(min(0.,(Eb-sb)*gb),fb,3.6+uPop.z*26.)); }
 flat_*=mix(vec3(1.),vec3(.26,.30,.40),sat(dark));
 // light: inside the valley. Lamps burn behind each sheet at the foot of the next; the rest is the cool of the evening that falls in from above, and what comes through the paper
 float up=sat(s/E), high=smoothstep(.12,.75,uRing.x), low=exp(-max(0.,s-6.)/mix(6.5,8.,uLow)); vec3 warm=mix(vec3(1.,.52,.26),vec3(1.,.68,.40),high);
 vec3 dusk=warm*low*(.035+1.5*high)*(.75+.6*uFull*uLit)+vec3(.110,.150,.235)*(.35+.65*up*up)*(.62+.43*high)+warm*(.085*high)*(1.+1.7*cloud+1.4*fibre)*(1.-.4*up);
 dusk*=(1.+side*.13+.24*fibre+.10*cloud)*(1.-.20*crease)*mix(vec3(1.),vec3(.55,.55,.66),dark*.55); dusk*=mix(vec3(1.),vec3(.16,.17,.24),calm(vS));
 vec3 irr=mix(flat_,dusk,uFold); body=mix(body,height(uRing.x)*(.72+.5*dot(body,vec3(.33))),.68*uFold); vec3 c=body*irr;
 // foil
 vec2 fq=mix(vec2(dr,rho+uT*mix(.35,3.2,uFold)),q+uT*.2,(1.-smoothstep(13.,20.,rho)))*.55; fq+=.35*sin(fq.yx*1.7); vec2 cell=floor(fq); vec2 fr=fract(fq); float tri=step(fr.x+fr.y,1.), h=hash(cell+tri*17.3), gl=pow(max(.5+.5*sin(h*40.+uT*(.5+h)+dot(fq,vec2(.9,.4))),0.),14.);
 vec3 foil=(vec3(.030,.075,.20)*(.45+1.1*h)+mix(vec3(.9,.80,.62),vec3(.55,.70,1.),h)*(gl*1.1+.05))*(irr*1.5+vec3(.012,.018,.03)); foil*=mix(1.,.30,exp(-max(0.,in_)*.8)*(1.-.5*uFold)*(dr<0.?1.:.35)); c=mix(c,foil,wet);
 // the cut edge is bright: there we look on the thickness of the sheet
 float cut=1.-smoothstep(0.,max(.34,px*1.3),d); vec3 er=mix(lamp(vP)*(.95-.55*facing),(vec3(.20,.21,.25)+warm*.20*uLit)*(.35+.8*high)*mix(vec3(1.),vec3(.16,.17,.24),calm(vS)),uFold); c=mix(c,vec3(.95,.88,.76)*er,sat(cut*mix(.85,.75,uFold)+rim*mix(.55,.28,uFold))*(1.-wet*.8));
 gl_FragColor=vec4(c*al*uIn,al*uIn); }`]
// First only where each sheet hides what lies behind it, without its soft rim: so no place is painted twice, whatever lies on top of each other there.
export const HIDES = [LAND[0], COMMON + SHEET + `varying vec2 vQ;
void main(){ if(uIn<.5) discard; float a=vQ.x,s=vQ.y,R=mix(uFoot.x+s,78.,uFold), E=edge(a,uShape,uPhase), sl=(edge(a+.006,uShape,uPhase)-E)/.006/R, d=(E-s)*inversesqrt(1.+sl*sl); if(d<max(fwidth(d),1e-4)*.75) discard; gl_FragColor=vec4(0.); }`]
const SHAPES = `attribute vec4 iA,iB; varying vec2 vUv,vS; varying vec3 vP; varying vec4 vI; uniform float uSoft;
void main(){ float cell=floor(iB.x+.5), size=abs(iA.w)*mix(1.28,1.,uFold), psi, hs=iB.w, late=.42+.5*hs, p=uPop.x-late, rel=uPop.x<=0.?0.:.75*(exp(-max(0.,p)*3.)*cos(max(0.,p)*6.)-1.+min(1.,uPop.x/.3))*step(0.,uPop.x); rel=uPop.x<=0.?0.:-.62*min(1.,uPop.x/.35)*(p<0.?1.:exp(-p*2.6)*cos(p*5.5));
 float off=mix(.22+.12*hs,iB.z,uFold)*(1.-.92*uSoft), x=position.x*size*sign(iA.w), h=(position.y-${FOOT.toFixed(5)})*size; vec2 m=vec2(0.);
 if(cell==10.){ float w=uT*(.55+.5*uFull)*.9+hs*6.; x=(position.x*cos(w)-(position.y-.5)*sin(w))*size; h=(position.x*sin(w)+(position.y-.5)*cos(w))*size+iB.y; off+=.35; }
 if(uSoft>.5){ vec2 e=vec2(sin(iA.x),-cos(iA.x)), n=vec2(-e.y,e.x); float lift=.055*size*(1.+uPop.z*3.); m=mix(-vec2(dot(LAMP,n),dot(LAMP,e))*lift,vec2(.02*size,.05*size),uFold); }
 vP=put(iA.x,iA.y+m.y-(1.-uFold)*size*(iB.x>12.5?0.:.55),off,x+m.x,h,rel,psi); vUv=(vec2(mod(cell,4.),3.-floor(cell*.25))+clamp(position.xy+vec2(.5,0.),.004,.996))*.25; vI=vec4(iB.y,hs,iA.x,h/size); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vS=gl_Position.xy/max(.01,gl_Position.w); }`
export const CUTS = [COMMON + SHEET + SHAPES, COMMON + SHEET + `
varying vec2 vUv,vS; varying vec3 vP; varying vec4 vI; uniform float uSoft,uTrain;
void main(){
 if(uSoft>.5){ float b=texture2D(tCut,vUv,4.2).r, a2=b*b*mix(.62,.50,uFold); gl_FragColor=vec4(vec3(.020,.018,.030)*a2*mix(1.,.6,calm(vS))*uIn,a2*uIn); return; }
 vec3 t=texture2D(tCut,vUv).rgb; float al=smoothstep(.28,.62,t.r); if(al<uHard) discard; al=mix(al,1.,step(.4,uHard)); float win=smoothstep(.45,.75,t.g), roof=smoothstep(.45,.75,t.b)*(1.-win);
 vec2 w=max(fwidth(vUv),vec2(.0011)); float em=t.r-texture2D(tCut,vUv+vec2(-1.,1.)*w*1.2).r, in2=texture2D(tCut,vUv,2.2).r; float fibre=texture2D(tPaper,vUv*2.2+vI.y*3.).r-.5;
 float k=floor(vI.y*29.); bool tree=vI.x<-.5; vec3 body=tree?mix(vec3(.44,.47,.47),mix(vec3(.60,.42,.40),vec3(.30,.36,.42),step(.5,fract(vI.y*7.))),step(.45,fract(vI.y*13.))):mix(vec3(.84,.76,.63),mix(vec3(.72,.55,.50),vec3(.56,.60,.65),step(.55,fract(k*.37))),step(.5,fract(k*.61)));
 vec3 top=mix(vec3(.26,.30,.38),mix(vec3(.50,.27,.25),vec3(.62,.055,.030),step(.80,fract(k*.73))),step(.45,fract(k*.29))); if(uTrain>.5){ body=vec3(.045,.085,.20); top=vec3(.62,.52,.40); } body=mix(body,top,roof);
 body=mix(body,height(uRing.x)*dot(body,vec3(.5)),.55*uFold*(1.-uTrain)*(1.-.6*step(.5,body.r/(body.g+body.b+.01)*.5)));
 float high=smoothstep(.12,.75,uRing.x), q=mix(1.,.20,calm(vS)*uFold); vec3 warm=vec3(1.,.60,.34);
 vec3 irr=mix(lamp(vP)*1.06,(vec3(.115,.140,.215)*(.5+.5*high)+warm*(.02+.13*high)*(1.1-.9*sat(vI.w*1.4)))*q,uFold); vec3 c=body*irr*(1.+.35*fibre);
 c=mix(c,c*.45,win); float id=t.b, lit=uTrain>.5?1.:uLit*mix(.25,1.,uFold), on=smoothstep(id*.55+vI.y*.45-.05,id*.55+vI.y*.45+.05,lit); c+=mix(vec3(1.75,.72,.22),vec3(2.1,1.15,.50),fract(id*9.))*win*on*mix(.55,1.15,uFold)*(.8+.4*uLow)*mix(1.,.28,calm(vS));
 float rim=sat(em*1.6)*(1.-win); c=mix(c,vec3(.95,.86,.72)*mix(lamp(vP)*1.35,(vec3(.17,.18,.22)+warm*.16)*(.4+.8*high)*q,uFold),rim*(tree?.5:.75));
 gl_FragColor=vec4(c*al*uIn,al*uIn); }`]
// the table, dark, and the shade of the country on it
export const TABLE = [`varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, COMMON + `varying vec3 vP;
void main(){ float r=length(vP.xz-vec2(10.,13.)); float g=noise(vec2(vP.x*.05+noise(vP.xz*.02)*3.,vP.z*.9))*.5+noise(vec2(vP.x*.02,vP.z*.22))*.5; vec3 c=mix(vec3(.060,.030,.020),vec3(.125,.066,.040),g)*(lamp(vP)*1.1+vec3(.19,.14,.10)); c*=mix(mix(.10,.5,smoothstep(0.,.3,uFold)),1.,smoothstep(186.,246.,r)); gl_FragColor=vec4(mix(c,vec3(.006,.007,.014),smoothstep(.35,1.,uFold))*uOpen*uIn,uOpen*uIn); }`]
// above the valley: a sheet of ink blue with pinholes in it
export const SKY = [`varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position.z=gl_Position.w*.99999; }`, COMMON + `varying vec3 vP;
void main(){ vec3 d=normalize(vP); float m=max(0.,dot(d,uMoon)); vec2 q=d.xz/max(.25,d.y+.3); float n=noise(q*3.+2.)*.6+noise(q*9.)*.4, f=texture2D(tPaper,q*1.6).r-.5; vec3 c=vec3(.010,.034,.072)*(.7+.6*n)*(1.+.5*f); c+=vec3(.030,.026,.020)*pow(max(m,0.),9.)+vec3(.15,.095,.045)*pow(max(m,0.),110.);
 vec2 g=q*24., id=floor(g), fr=fract(g)-.5; float h=hash(id), dd=length(fr-(vec2(hash(id+3.),hash(id+7.))-.5)*.6), w=fwidth(g.x)+.02; c+=vec3(1.3,.95,.60)*step(.72,h)*(1.-smoothstep(.015+.035*h*h,.015+.035*h*h+w,dd))*(.55+.45*sin(uT*(.4+h)+h*40.))*smoothstep(.1,.4,d.y)*min(1.,.16/w); gl_FragColor=vec4(c*uFold*uOpen*uIn,uOpen*uIn); }`]
const SWING = `uniform vec4 uHang; uniform vec3 uRight,uUp; varying vec2 vQ; varying vec2 vS;`
// the moon: three round sheets on each other, lit from behind, on a thread
export const MOON = [SWING + `void main(){ vQ=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(uHang.xyz+(uRight*position.x+uUp*position.y)*uHang.w,1.); vS=gl_Position.xy/gl_Position.w; }`, COMMON + SWING + `
float disc(vec2 c,float r,out float e,float px){ float d=r-length(vQ-c); e=(1.-smoothstep(0.,max(.03,px*1.3),d)); return sat(d/px+.5); }
void main(){ float px=fwidth(vQ.x)+1e-4, r=length(vQ), al=sat((1.-r)/px+.5), e, f=texture2D(tPaper,vQ*.6).r-.5, th=sat((.012-abs(vQ.x))/px+.5)*step(1.,vQ.y)*min(1.,.03/px+.25);
 vec3 c=vec3(.30,.215,.150)*(.9+.3*f+.25*(noise(vQ*3.)-.5)); vec2 o=vec2(-.83,.56);
 for(int i=0;i<4;i++){ float k=float(i), hole=.95-.055*k; vec2 at=-o*(.16+.155*k); float d=(length(vQ-at)-hole), on=sat(d/px+.5); c*=1.-.42*(1.-on)*exp(min(0.,d)*11.); c=mix(c,mix(vec3(.62,.44,.27),vec3(1.65,1.25,.78),k/3.)*(.92+.25*f),on); c+=vec3(.55,.42,.26)*on*(1.-smoothstep(0.,max(.022,px*1.2),d)); }
 c=mix(c,vec3(1.25,1.,.70),(1.-smoothstep(0.,max(.025,px*1.3),1.-r))*.55);  float A=max(al,th*.8); c=mix(vec3(.62,.52,.42)*.5,c,al); if(A<.02) discard; gl_FragColor=vec4(c*A*uIn,A*uIn); }`]
// clouds on threads (iH: round, up, far, size; iG: kind, hue)
export const CLOUDS = [COMMON + `attribute vec4 iH; attribute vec2 iG; uniform float uDrop; varying vec2 vUv,vQ,vS; varying float vG,vT;
void main(){ float q=iG.y, a=iH.x+.10*sin(uT*.07+q*9.), el=iH.y+uDrop*(.8+q); vec3 d=vec3(sin(a)*cos(el),sin(el),-cos(a)*cos(el)), r=vec3(cos(a),0.,sin(a)), u=cross(r,d); float w=.05*sin(uT*.5+q*20.); vec2 p=position.xy; vT=iG.x; if(iG.x>.5) p=vec2(p.x*.004,.55+p.y*9.); else p.y-=.5; p=vec2(p.x*cos(w)-(p.y-6.)*sin(w),p.x*sin(w)+(p.y-6.)*cos(w)+6.); vec3 P=d*iH.z+(r*p.x+u*p.y)*iH.w; vQ=position.xy; vUv=(vec2(0.,0.)+clamp(position.xy+vec2(.5,0.),.004,.996))*.25; vG=q; gl_Position=projectionMatrix*viewMatrix*vec4(P+vec3(0.,8.,0.),1.); vS=gl_Position.xy/gl_Position.w; }`, COMMON + `varying vec2 vUv,vQ,vS; varying float vG,vT;
void main(){ if(vT>.5){ gl_FragColor=vec4(vec3(.30,.26,.25)*.5*uIn,.5*uIn); return; } vec2 uv=vUv; float t=texture2D(tCut,uv).r, al=smoothstep(.28,.62,t); if(al<.04) discard; float e=t-texture2D(tCut,uv+vec2(-.0016,.0016)).r, f=texture2D(tPaper,vQ*.9+vG).r-.5; vec3 c=mix(vec3(.50,.47,.50),vec3(.66,.46,.42),step(.5,vG))*(.26+.34*(1.-vQ.y))*(1.+.35*f); c=mix(c,vec3(.95,.82,.66),sat(e*1.5)*.7); gl_FragColor=vec4(c*al*uIn,al*uIn); }`]
// the bridge: a bow of cut paper. In the quiet it lies small across the river
export const BRIDGE = [`uniform vec3 uAt,uRight,uUp; uniform float uSize; varying vec2 vQ,vS; varying vec3 vP; void main(){ vQ=position.xy; vP=uAt+(uRight*position.x+uUp*position.y)*uSize; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vS=gl_Position.xy/gl_Position.w; }`, COMMON + `varying vec2 vQ,vS; varying vec3 vP; uniform float uSoft;
void main(){ float x=vQ.x, X=x/46., top=-7.*X*X, low=top-1.9-11.*X*X, y=vQ.y, px=max(fwidth(y),1e-4)+uSoft*2.; 
 float deck=min(top-y,y-top+1.05), chord=min(y-low+.55,low+.55-y); float u=x/3.1, v=(y-low)/max(.5,top-low); float in_=min(top-y,y-low); float di=min(abs(fract(u+v*.5)-.5),abs(fract(u-v*.5)-.5))*3.1*.9; float post=abs(fract(u+.5)-.5)*3.1; float lace=min(in_,max(.26-di,.30-post));
 float rail=max(.17-abs(y-top-1.55),min(.13-abs(fract(x/1.55+.5)-.5)*1.55,min(top+1.6-y,y-top))); float d=max(max(deck,chord),max(lace,rail)); float al=sat(d/px+.5); if(al<.03) discard; if(uSoft>.5){ gl_FragColor=vec4(0.,0.,0.,al*.4*uIn); return; }
 float cut=1.-smoothstep(0.,max(.16,px*1.2),d), f=texture2D(tPaper,vQ*.05).r-.5; vec3 irr=mix(lamp(vP)*1.1,vec3(.15,.145,.16)+vec3(.15,.085,.04)*(1.-sat(v)),uFold); vec3 c=vec3(.80,.70,.58)*irr*(1.+.4*f); c=mix(c,vec3(1.,.88,.70)*mix(lamp(vP)*1.3,vec3(.50,.41,.32),uFold),cut*.6*step(top-.4,y)); gl_FragColor=vec4(c*al*uIn,al*uIn); }`]
// somebody tiny, cut from black paper, with a scarf
export const WALKER = [BRIDGE[0], COMMON + `varying vec2 vQ,vS; varying vec3 vP; uniform float uSoft,uPace,uWave;
float cap(vec2 p,vec2 a,vec2 b,float r,float q){ vec2 d=b-a; float h=sat(dot(p-a,d)/dot(d,d)); return length(p-a-d*h)-mix(r,q,h); }
void main(){ vec2 p=vQ; float px=max(fwidth(p.y),1e-4)+uSoft*.07, w=uPace, s=sin(w), go=1.-uWave; p.y-=.016*abs(cos(w))*go;
 vec2 hip=vec2(0.,.40), k1=hip+vec2(.07*s*go+.015,-.20), f1=k1+vec2(.07*s*go-.05*max(0.,-cos(w))*go,-.19), k2=hip+vec2(-.07*s*go-.015,-.20), f2=k2+vec2(-.07*s*go-.05*max(0.,cos(w))*go,-.19);
 float b=min(min(cap(p,hip,k1,.045,.036),cap(p,k1,f1,.036,.030)),min(cap(p,hip,k2,.045,.036),cap(p,k2,f2,.036,.030))); b=min(b,min(cap(p,f1,f1+vec2(.05,-.005),.027,.022),cap(p,f2,f2+vec2(.05,-.005),.027,.022)));
 b=min(b,cap(p,vec2(0.,.68),vec2(-.005,.37),.072,.125)); b=min(b,length(p-vec2(.012,.855))-.078); b=min(b,cap(p,vec2(-.085,.915),vec2(.115,.905),.014,.014)); b=min(b,cap(p,vec2(.01,.925),vec2(.01,.975),.062,.050));
 vec2 sh=vec2(.02,.69), h1=mix(sh+vec2(-.10*s,-.24),sh+vec2(.20+.07*sin(uT*5.),.27),uWave), el=mix(sh+vec2(-.07*s-.02,-.13),sh+vec2(.15,.08),uWave); b=min(b,min(cap(p,sh,el,.038,.032),cap(p,el,h1,.032,.028))); b=min(b,cap(p,sh,sh+vec2(.09*s*go-.07,-.25),.036,.026));
 float X=-(p.x-.01), wv=.030*sin(X*13.-uT*5.2)*smoothstep(0.,.3,X)+.05*X, sc=max(abs(p.y-.755-wv)-(.030+.028*X),max(-X-.06,X-.52)); sc=min(sc,length((p-vec2(.008,.76))*vec2(.72,1.3))-.064);
 float d=min(b,sc), al=sat(-d/px+.5); if(al<.03) discard; if(uSoft>.5){ gl_FragColor=vec4(0.,0.,0.,al*.55*uIn); return; }
 float red=sat(-sc/px+.5), cut=1.-smoothstep(0.,max(.016,px*1.1),-d); vec3 irr=mix(lamp(vP)*1.25,vec3(.55,.46,.42),uFold); vec3 c=mix(vec3(.018,.016,.020),vec3(.95,.085,.022)*(1.+.25*sin(X*13.-uT*5.2+1.)),red)*(irr+.12); c+=vec3(.55,.46,.36)*irr*cut*.28*(1.-red); gl_FragColor=vec4(c*al*uIn,al*uIn); }`]
// folded birds (iO: where on its round it starts, height, how wide the round, seed)
export const BIRDS = [COMMON + `attribute vec4 iO; attribute float aTone; uniform float uFly; varying vec3 vC; 
void main(){ float q=iO.w, k=sat(uFly-q*.25), a=iO.x+uT*(.13+.05*q), r=iO.z*(1.+.2*sin(uT*.13+q*30.)), y=iO.y+5.*sin(uT*.21+q*17.)-(1.-k*k*(3.-2.*k))*26.; vec3 o=vec3(sin(a)*r,y,-cos(a)*r), dir=normalize(vec3(cos(a),.14*cos(uT*.21+q*17.),sin(a))), side=normalize(cross(dir,vec3(0.,1.,0.))), up=cross(side,dir); float gl=smoothstep(-.2,.6,sin(uT*.6+q*40.)), fl=sin(uT*7.+q*50.)*.7*(1.-gl*.85)+.35; vec3 p=position*(1.5+.5*q)*smoothstep(0.,.5,k); float w=abs(position.x); p.y+=w*fl*1.5; p.x*=cos(fl*.8); vC=mix(vec3(.50,.47,.50),vec3(.95,.84,.70),aTone)*(.55+.30*sin(a+1.)); gl_Position=projectionMatrix*viewMatrix*vec4(o+side*p.x+up*p.y+dir*p.z,1.); }`, `varying vec3 vC; uniform float uIn; void main(){ gl_FragColor=vec4(vC*uIn,uIn); }`]
// The town lantern from outside: five cut sheets one behind the other, a warm lamp behind each, the front one dark, the deeper ones glowing,
// a round-arched gate cut in each, smaller and brighter the deeper it is. uKind: 0 a sheet, 1 a folded side, 2 the lamp glow behind, 3 the underside.
export const LAYERS = [`attribute vec2 aQ; varying vec2 vQ; varying vec3 vP; void main(){ vQ=aQ; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, COMMON + HER + `
varying vec2 vQ; varying vec3 vP; uniform float uLayer,uKind;
float skyline(float x,float lay){ float cell=4.6, id=floor(x/cell+lay*7.31), f=fract(x/cell+lay*7.31), h=hash(vec2(id,lay*3.7));
 float roof=12.5+5.5*h+3.2*(1.-abs(f*2.-1.))*(.4+.6*hash(vec2(id+9.,lay))); // gables
 float tower=step(.78,hash(vec2(id+4.,lay*1.3)))*smoothstep(.16,.05,abs(f-.5))*(19.+4.*hash(vec2(id+2.,lay))); // a tower now and then
 float tree=step(.62,hash(vec2(id+6.,lay*2.1)))*smoothstep(.30,.02,abs(f-.82))*15.5; return max(roof,max(tower,tree))-lay*1.15; }
void main(){ float lay=uLayer, px=max(fwidth(vQ.x),1e-4), x=vQ.x, y=vQ.y;
 if(uKind>1.5&&uKind<2.5){ vec2 q=vec2(x/16.,(y-4.5)/15.); float r=dot(q,q); vec3 c=vec3(1.,.62,.30)*(.85*exp(-r*2.2)+.30*exp(-r*7.))*(.75+.45*uLitAll); float a=sat(exp(-r*1.8)*1.2)*uOut; gl_FragColor=vec4(c*a,a); return; }
 float top,bot,side=1.;
 if(uKind<.5){ top=skyline(x,lay); bot=-9.+.9*sin(x*.55+lay*2.)+.5*sin(x*1.7+lay); side=smoothstep(19.2,18.6,abs(x)); }
 else if(uKind<1.5){ top=mix(19.,14.5,x/16.)+1.6*sin(x*1.3); bot=-9.+x*.12; }
 else { top=16.; bot=0.; }
 float d=min(top-y,y-bot)*side; float al=sat(d/px+.5)*side; if(al<.02) discard;
 // the gate: a round arch, smaller and brighter in each deeper sheet
 float gw=6.-.6*lay, gh=9.-.6*lay, arch=(gh-gw*.5)+sqrt(max(0.,gw*gw*.25-x*x)), gate=uKind<.5?min(gw*.5-abs(x),arch-y):-9.;
 if(gate>0.) discard; float rim=sat(1.-abs(gate)/max(.34,px*1.4))*step(-9.,gate);
 float fibre=texture2D(tPaper,vQ*.14+lay*.37).r-.5, crease=.5+.5*sin(x*2.4+lay*1.7), fold=.82+.18*crease;
 float deep=lay/4., warm=.16+.84*deep; vec3 paperCol=mix(vec3(.13,.12,.16),vec3(.98,.74,.46),warm);
 paperCol=mix(paperCol,vec3(.96,.84,.64),uLitAll*(1.-deep*.45)); // on the way back it stands lit, unfolded a little further
 if(uKind>.5) paperCol*=uKind<1.5?.55+.25*sin(x*1.57):.42; // folded sides and the underside, darker, the layer edges showing
 vec3 c=paperCol*fold*(1.+.38*fibre)*(.55+.75*warm+.55*uLitAll);
 c+=vec3(1.,.60,.28)*rim*(.35+1.15*deep+.7*uLitAll); // light on the cut edge of the arch, stronger with depth
 c+=vec3(.95,.85,.68)*sat(1.-d/max(.3,px*1.3))*.35; // and on the skyline edge
 // small cut windows, lit from the lamp behind; on the way back all of them
 vec2 cell=vec2(2.3,3.1), id=floor((vQ+vec2(lay*1.3,lay*.7))/cell), f=fract((vQ+vec2(lay*1.3,lay*.7))/cell);
 float win=smoothstep(.30,.36,f.x)*smoothstep(.70,.64,f.x)*smoothstep(.28,.34,f.y)*smoothstep(.72,.66,f.y);
 float lit=mix(step(.45,hash(id+lay*13.)),1.,uLitAll)*step(abs(x),17.5)*step(y,top-1.6)*step(bot+1.2,y)*step(1.2,abs(gate));
 c+=vec3(1.9,1.05,.42)*win*lit*(.35+.85*deep+.65*uLitAll)*(.85+.3*uLow);
 c+=her(vP,vec3(0.,0.,1.))*vec3(1.,.75,.55)*1.4; // her light on what she passes
 float a=al*uOut; gl_FragColor=vec4(c*a,a); }`]
