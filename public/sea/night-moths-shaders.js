// The shaders of the moth tower: bark that is wings, the flock, the dark skin under it, the sky, the glow.
// All of it is thought in the tower's own measure, in which the floor lies at -11 and the tower is 45 high; S is how many metres one of these is. K is the turn of the stair for each step up.
// Round the tower lies a court, and round that a ring of the same bark, broken at the top, with a gap in it: the gate. Under the floor the ring closes to a root, so that it has no open side.
import {HER} from "./night-her.js"
export const S = 1.5, FLOOR = -11, RING = 20, GAP = [1.95, 5.7]
export const COMMON = `
const float S=${S.toFixed(3)}, K=.41887902, HH=45., Y0=-11., PI=3.14159265; uniform float uOwn, uOpen, uEmber, uTime, uFly, uBuild, uGather, uLevel, uLow, uKick, uBare, uRest; uniform vec3 uLampAt, uLampP, uEyeAt; uniform sampler2D uBark;
float h1(float n){ return fract(sin(n*91.345)*47453.5); }
#define ease smoothstep
// how much is left of the court on this side (1: all of it). As she leaves it becomes a small island, a broken piece of earth with bays
float land(float a){ float k=ease(.1,1.,uRest); return (1.-.63*k)*(1.-k*(.15+.08*sin(a*2.+.7)+.05*sin(a*5.+2.)+.02*sin(a*13.))); }
`
export const BAKE_V = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`
// r deep cracks, g slow tone, b rings of knots, a grain; repeats in both directions
export const BAKE_F = `varying vec2 v;
float h(vec2 p,vec2 n){ p=mod(p,n); return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float no(vec2 p,vec2 n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i,n),h(i+vec2(1,0),n),f.x),mix(h(i+vec2(0,1),n),h(i+vec2(1,1),n),f.x),f.y); }
float fb(vec2 p,vec2 n){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*no(p,n); p=p*2.+vec2(0.); n*=2.; a*=.5; } return s; }
void main(){ vec2 w=v+vec2(.05*(fb(v*vec2(4.,8.),vec2(4.,8.))-.5),0.);
  float c=1.-abs(2.*fb(w*vec2(22.,9.),vec2(22.,9.))-1.); c=pow(max(c,0.),3.); float c2=1.-abs(2.*no(w*vec2(64.,24.),vec2(64.,24.))-1.);
  float ring=0., bump=0., rough=.5*(fb(v*vec2(12.,24.),vec2(12.,24.))-.5); for(int i=0;i<4;i++){ float f=float(i); vec2 at=vec2(fract(.19+f*.377),fract(.13+f*.27)), d=v-at; d-=floor(d+.5); d*=vec2(11.,22.); float r=length(d*vec2(1.,.62))+rough; float s=.95+.5*h(vec2(f,3.),vec2(99.));
    float k=1.-smoothstep(s,s*2.6,r); ring=max(ring,k*(.5+.5*sin(r*10.))); bump=max(bump,1.-smoothstep(s*.25,s*.75,r)); }
  gl_FragColor=vec4(clamp(c*.75+.25*c2*c2,0.,1.),fb(v*vec2(6.,12.),vec2(6.,12.)),ring,bump); }`

export const LIGHT = `
uniform vec3 uMoon, uHaze;
vec3 barkTone(vec4 t){ vec3 c=mix(vec3(.16,.16,.165),vec3(.46,.46,.47),t.g*1.25-.15); c=mix(c,vec3(.30,.19,.12),.55*ease(.45,.75,.18+t.g*.5)); c*=.92; c=mix(c,vec3(.055,.030,.020),.85*t.b); return c*(1.-.85*t.r)*(1.-.7*t.a); }
vec3 barkLight(vec3 N,vec3 P){ float m=max(0.,dot(N,uMoon)*.72+.28); m*=m*.55+.45; float back=max(0.,dot(N,normalize(vec3(-.8,.1,.35))));
  vec3 tl=uLampP-P; float d2=dot(tl,tl); float w=max(0.,dot(N,normalize(tl))*.7+.3)*uLampAt.z/(1.+.9*d2+.10*d2*d2);
  return vec3(.80,.93,1.0)*mix(1.5,2.6,uOwn)*m+vec3(.115,.150,.180)*(.7+1.3*back)+vec3(1.,.50,.16)*3.4*w; }
vec3 barkLit(vec3 c,vec3 N,vec3 P,float shade){ return c*shade*barkLight(N,P); }
`

export const MOTH_V = COMMON + LIGHT + HER + `
attribute vec4 aSeat, aFly, aHome, aGoal; attribute vec3 aLook; uniform float uStroke, uLost, uThin;
varying vec4 vUv, vOwn; varying vec2 vLife, vBark, vGlow; varying vec3 vLit, vHer, vA, vB, vC;
void main(){
  float rnd=aSeat.z, rn2=aFly.w, spark=step(1.5,aFly.y), s=sign(position.x), a=abs(position.x), b=position.y, body=position.z, ring=step(1.5,aFly.x), th=aSeat.x, y=aSeat.y; vec4 A=fract(sin(rnd*vec4(2101.,5207.,6989.,639.5))*47453.5);
  float q=uFly-aHome.z, q0=max(q,0.);
  float o=ease(0.,.85,q), x1=clamp((q-.12)/2.5,0.,1.); x1=x1*(2.-x1); float E=x1*x1*(3.-2.*x1);
  float yT=aGoal.y+3.6*(1.-exp(-q0/12.))+.5*sin(th*3.+uTime*.3), rT=aGoal.x+.9*(1.-exp(-q0/12.))+.3*sin(uTime*.5+rnd*40.);
  float calm=ease(0.,.6,uRest-.4*rn2); yT=mix(yT,y,calm); rT=mix(rT,(2.75-.034*(y+11.))*(1.+1.1*A.x*A.x),calm);
  float phi=th+aGoal.z*(q0-uLost), R=mix(aHome.x,rT,E)+1.3*sin(PI*E)*(1.-E), Y=max(mix(y,yT,E),-10.7+.4*rn2);
  vec3 er=vec3(sin(phi),0.,cos(phi)), et=vec3(cos(phi),0.,-sin(phi)), up=vec3(0.,1.,0.), P=vec3(er.x*R,Y,er.z*R);
  vec3 see=normalize(uEyeAt-P);
  float wide=mix(.40+.20*A.y,1.22,o), size=aSeat.w*mix(1.,aGoal.w,E)*mix(1.,ease(0.,.5,q),spark);
  vec2 ed=normalize(uEyeAt.xz); float aside=dot(P.xz,vec2(ed.y,-ed.x)); size*=1.-.55*E*ease(0.,3.,dot(P.xz,ed))*exp(-aside*aside*.22);
  // far off, fewer copies with the same light in sum: each shrinks away over a wide band as the keep falls, the rest grow a little
  float key=fract(rnd*61.7+.318), vis=1.-ease(uThin,uThin+.25,key); size*=sqrt(vis/(uThin+.125*(1.-ease(.75,1.,uThin))));
  float shade=1.; // behind the lantern itself, nothing of it is seen
  if(o>.99){ vec2 d=P.xz-uEyeAt.xz; float t=-dot(uEyeAt.xz,d)/max(dot(d,d),.001);
    if(t>0.&&t<1.) shade=ease(1.15+1.5*clamp((8.-Y)/19.,0.,1.)-.5,1.15+1.5*clamp((8.-Y)/19.,0.,1.)+.5,length(uEyeAt.xz+d*t)); size*=sqrt(shade); }
  vec4 clip=projectionMatrix*viewMatrix*vec4(P*S,1.);
  if(vis<=0.||shade<=0.||clip.w<-.3||abs(clip.x)>clip.w+size*2.6*S*projectionMatrix[0][0]||abs(clip.y)>clip.w+size*2.2*S*projectionMatrix[1][1]){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float bank=sin(uTime*.7+rnd*50.);
  vec3 n0=er, f0=up;
  if(E<1.){ n0=(aHome.w<-.5?-1.:1.)*normalize(er-et*aHome.y); f0=normalize(up+et*(A.x-.5)*.57-n0*.02);
    if(q<=0.&&(dot(n0,see)<-.30||spark>.5)){ gl_Position=vec4(2.,2.,2.,1.); return; } }
  vec3 n1=normalize(er*.9+see*aLook.z+up*(.25*bank)), f1=normalize(et*.75+up*(.62+.2*bank)+er*.25*(rn2-.5));
  float turn=ease(.05,.7,E); vec3 N=normalize(mix(n0,n1,turn)), F=mix(f0,f1,turn); F=normalize(F-N*dot(F,N)); vec3 X=cross(F,N);
  float shiver=0., lift=.10+.10*(A.z-.5);
  if(o<.999){ vec3 nl0=P-uLampP; float near=exp(-dot(nl0,nl0)*.148)*(1.-o), now=uTime*.34+A.x, part=fract(now);
    shiver=near*step(.42-.30*uBuild,fract(A.y+floor(now)*.381))*ease(0.,.06,part)*(1.-ease(.10,.34,part))*(.6+.4*sin(uTime*34.+rnd*9.));
    vec3 by=P*S-uHerAt.xyz; shiver+=(1.-o)*uStroke*exp(-dot(by,by)/(30.*uHerAt.w*uHerAt.w+4.))*(.55+.45*A.y);
    lift+=shiver*.8+near*(.12*uGather+.10*uKick)+uGather*.16*(.5+.5*sin(rnd*80.+uTime*3.)); }
  float beat=uTime*aFly.z+rnd*90., slow=sin(beat-1.);
  float an=mix(lift-.10,.24+(.55+.25*uLow)*sin(beat)+.55*slow*a,o)+(1.-o)*o*3.6;
  float cx=a*wide*cos(an), cz=a*wide*sin(an)+mix(.03+.22*(.5-.5*b)+.07*(1.-a*a),.02,o), cy=b*mix(.98+.42*A.w,1.,o)-.16*(1.-o)+o*a*.10*slow;
  vec3 L=vec3(s*cx,cy,cz), nl=normalize(vec3(-s*sin(an)+s*a*.16*a*(1.-o),.10*(1.-o),cos(an)));
  if(body>.5){ float fat=b>.9?.05:b>-.1?.115:.03; L=vec3(s*a*fat,(b*.5+.0)*.9,.05+(1.-a)*.13+.12*(1.-o)*(.5-.5*b)); nl=normalize(vec3(s*a,.0,.8)); if(a<.001) L.x=0.; }
  P+=(X*L.x+F*L.y+N*L.z)*size; float under=max(-10.97+.05*rn2-P.y,0.); P.y+=under; P+=er*(aHome.w<-.5?-.8:.8)*under; vec3 Nw=normalize(X*nl.x+F*nl.y+N*nl.z); if(dot(Nw,see)<0.) Nw=-Nw;
  vUv=vec4(a,b,aLook.x,body); vLife=vec2(o,rnd);
  if(o<.999){ vBark=vec2((aSeat.x*mix(1.,5.5,ring)+(s*a*.5*(1.-body))*size/3.6)/PI,(aSeat.y+b*.8*size)/22.5); vOwn=vec4(.35+.5*A.y,A.z*.5,.60+.65*A.w,step(.62,A.x));
    float foot=.30+.70*ease(-11.2,-9.2,P.y); vLit=barkLight(Nw,P)*(.30+.70*(aFly.x-2.*ring))*foot; float edge=1.-abs(dot(er,see)); vLit+=vec3(.9,1.5,1.9)*edge*edge*(1.-uOwn); vHer=her(P*S,Nw)*2.6;
    vGlow=vec2(uEmber*max(aHome.w,0.)*foot+shiver*.30,(.10*uBuild+.46*uGather)*exp(-.018*(P.y-uLampAt.y)*(P.y-uLampAt.y))); }
  else { vBark=vec2(0.); vOwn=vec4(0.); vLit=vec3(0.); vHer=her(P*S,Nw)*2.6; vGlow=vec2(0.); }
  float glow=uBare*1.9*exp(-max(0.,R-3.5)*.16), inw=dot(Nw,-er), toward=max(0.,inw), g=(.50+.75*A.z)*(.45+.75*abs(dot(Nw,see)))*(1.+.9*ease(.1,.45,o)*(1.-ease(.5,.98,o)));
  float hazy=clamp((length(P-uEyeAt)-30.)*.022,0.,.85)*uOwn, dim=E*max(aLook.y,.75*(1.-ease(-7.,5.,Y))); vec3 dark=mix(vec3(1.),vec3(.30,.18,.42),dim)*(1.-hazy);
  vA=dark*(g*(.16+.08*uLevel+vec3(1.,.74,.50)*glow*(.30+.95*toward)+vec3(.17,.24,.31)*max(0.,dot(Nw,uMoon)))+vHer*.35)+.07*hazy; vB=dark*(g*g*glow*.75*(1.-toward)); vC=uHaze*1.2*hazy+vec3(.006,.003,.014)*dim;
  gl_Position=projectionMatrix*viewMatrix*vec4(P*S,1.); }`
export const MOTH_F = `
uniform sampler2D uBark, uWing, uShape; varying vec4 vUv, vOwn; varying vec2 vLife, vBark, vGlow; varying vec3 vLit, vHer, vA, vB, vC;
float ramp(float a,float b,float x){ return clamp((x-a)/(b-a),0.,1.); }
void main(){ float rnd=vLife.y, o=vLife.x, a=vUv.x, b=vUv.y, k=floor(vUv.z+.5);
  vec2 cell=vec2(mod(k,2.),floor(k*.5+.01)), at=(cell+vec2(a*.97,.5-b*.485))*.5;
  vec4 t=vec4(0.); float mk, sh=0.;
  if(o>=.999) mk=vUv.w>.5?1.:texture2D(uShape,at).r; // awake, the bark under it is exactly nothing: not reckoned
  else { t=texture2D(uBark,vBark);
    float hb=b+.25; sh=hb>0.?sqrt(max(0.,1.-hb*hb*.64)):pow(max(0.,1.+hb*1.3333),vOwn.x); sh=sh*.96+.07*sin(b*13.+rnd*50.)+.04*sin(b*31.+rnd*90.)+(t.r-.3)*.16-(t.g-.5)*.25;
    float closed=clamp((sh-a)*3.+.5,0.,1.), open=texture2D(uShape,at).r; mk=vUv.w>.5?1.:mix(closed,open,smoothstep(.05,.6,o)); }
  float al=clamp((mk-.45)/max(fwidth(mk),.02)+.5,0.,1.); if(al<.06) discard;
  vec3 c=vec3(0.);
  if(o<.999){ float in1=sh-a, low=1.-ramp(.1,.6,b), worn=(1.-ramp(.03,.22,in1))*(1.-ramp(-.2,.4,b)); vec2 band=1.-clamp(abs(vec2(in1-.26-.05*sin(b*17.+a*6.),in1-.44))*vec2(14.,22.)-.3,0.,1.);
    vec3 cb=mix(vec3(.16,.16,.165),vec3(.46,.46,.47),t.g*1.25-.15); cb=mix(cb,vec3(.30,.19,.12),.55*ramp(.45,.75,vOwn.y+t.g*.5)); cb=mix(cb*vOwn.z,vec3(.055,.030,.020),.85*t.b)*(1.-.85*t.r)*(1.-.7*t.a);
    cb*=(.80+.20*sin(a*19.+b*3.+rnd*40.+t.g*9.))*(.55+.45*ramp(0.,.10,a))*(1.-vOwn.w*low*(.42*band.x+.25*band.y)); cb+=.10*worn*(.5+1.2*vOwn.w);
    float lip=ramp(0.,.5,in1); c=cb*(vLit*(1.-.66*ramp(-.25,.95,b))+vHer)*(.55+.45*lip)+vec3(1.,.42,.11)*(vGlow.x*(.05+.9*(1.-ramp(.0,.22,in1))+1.6*t.r*t.r)+vGlow.y*(ramp(.55,1.05,b)*(.15+1.2*t.r)+.5*t.r*t.r*t.r)); }
  vec3 w=texture2D(uWing,at).rgb; if(vUv.w>.5) w=mix(vec3(.10,.035,.03),vec3(.55,.30,.16),ramp(.2,1.,b)*(1.-a)); w*=mix(1.15,.55,ramp(.55,1.,a))*(.62+.38*ramp(0.,.22,a));
  gl_FragColor=vec4(mix(c,w*(vA+w*vB)+vC,smoothstep(0.,.25,o*1.35-.35*a-.05)),al); }`

// aSkin: angle, height, slant of the bark, 0 for the tower under its moths, 1 for the ring round the court, 2 to 3 for the root under the floor that closes it, from the floor down to its ends
export const SKIN_V = COMMON + `attribute vec4 aSkin; varying vec3 vP, vN; varying vec2 vB; varying vec4 vS;
void main(){ float th=aSkin.x; vec3 er=vec3(sin(th),0.,cos(th)), et=vec3(cos(th),0.,-sin(th)); vP=position; if(aSkin.w>1.5) vP.xz*=land(th); vN=normalize(er-et*aSkin.z-vec3(0.,step(1.5,aSkin.w)*.8,0.)); vS=aSkin; vB=vec2(th*mix(1.,5.5,step(.5,aSkin.w))/PI,vP.y/22.5); gl_Position=projectionMatrix*viewMatrix*vec4(vP*S,1.); }`
export const SKIN_F = COMMON + LIGHT + HER + `varying vec3 vP, vN; varying vec2 vB; varying vec4 vS;
void main(){ vec4 t=texture2D(uBark,vB); float ring=step(.5,vS.w), root=step(1.5,vS.w), wall=ring-root;
  if(root>.5){ t.ba=vec2(0.); vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; // the root under the floor: no gate, no embers, nothing torn away
    float down=vS.w-2., edge=1.-abs(dot(N,normalize(uEyeAt-vP))); edge*=edge;
    vec3 c=barkTone(t)*((barkLight(N,vP)*.6+her(vP*S,N)*2.)*(1.-.5*down)+vec3(.10,.13,.20)+vec3(.9,1.5,1.9)*edge*.5*(1.-uOwn));
    float a=(.95-.33*down-.30*edge)*(1.-ease(.7,1.,down)); if(a<.02) discard; // the water before it and round it takes it in, the more the deeper and at its sides: it has the water's own colour there, pale or dark
    c+=vec3(1.,.46,.13)*((.10*uBuild+.55*uGather)*(.4+.6*exp(-.02*(vS.y+2.2)*(vS.y+2.2))))*t.r*t.r; gl_FragColor=vec4(c*a,a); return; } t.ba*=1.-root; vec2 g=vec2(vS.x*10.26,max(vS.y+11.,0.)/5.7), d=vec2((vS.x-.16)*3.4,vS.y+2.2); g*=g; g.y*=g.y; float way=sqrt(g.x+g.y); // below 1 is the gate
  float gone=ease(.15,.75,uFly-mix(1.95*(1.-exp(-length(d)*.115)),.20+.40*abs(vS.x),ring))*(1.-root); float torn=way-1.-max(0.,.34*(.6-t.g)+.22*(t.r-.2)); /* only torn away: no scrap is left standing in the opening */ if(t.g*.7+t.a*.1+.15<gone||wall>.5&&torn<0.) discard;
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 tone=barkTone(t)*mix(.35,.75,ring), c=tone*(barkLight(N,vP)*.6+her(vP*S,N)*2.)*(1.-root*(.35+.6*ease(11.,20.,-vS.y)))*mix(.25+.75*ease(-11.,-9.,vS.y),1.,root); float warm=wall*uEmber*exp(-max(way-1.,0.)*4.5);
  c+=vec3(1.,.46,.13)*(((.10*uBuild+.55*uGather)*(.4+.6*exp(-.02*d.y*d.y))+1.6*warm)*t.r*t.r+warm*(.02+.75*t.g*t.g*t.g*(1.-.8*t.b)*(1.-.65*ease(0.,.25,torn)))); c*=mix(1.,.10+.90*ease(0.,.10,torn),wall)*mix(1.,.35+.65*ease(-11.,-9.6,vS.y),wall); /* its lip is charred, and its feet stand in the dark */ gl_FragColor=vec4(c,1.); }`

// The floor of the court: old earth and roots, in which the lamp and the lantern lie. It ends at the ring, and grows out to all sides as the sea gives way
export const GROUND_V = COMMON + `varying vec3 vP; void main(){ float edge=20.2+230.*uOpen*uOpen*uOpen, rim=20.2*land(atan(position.x,position.y)), l=length(position.xy);
  vec2 q=position.xy*min(1.,max(rim+.6,edge)/max(l,.001)); vP=vec3(q.x,-11.,q.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP*S,1.); }`
export const GROUND_F = COMMON + LIGHT + HER + `varying vec3 vP;
void main(){ float l=length(vP.xz), far=length(vP-uEyeAt);
  if(uOpen<.01&&uOwn<.01&&uBare>.99&&uEyeAt.y>=-11.){ vec4 t=texture2D(uBark,vP.xz*.045); float rim=20.2*land(atan(vP.x,vP.z)); if(l+(t.g-.5)*.5>=rim) discard; // outside after the moment: no sky-grown earth, no mist, no embers
    vec4 w=texture2D(uBark,vP.zx*.013+.3); vec3 V=(uEyeAt-vP)/far, N=normalize(vec3((t.r-.35)*.5,1.,(t.g-.5)*.6)); float wet=w.g*w.g*1.6;
    vec3 c=mix(vec3(.030,.032,.036),vec3(.085,.080,.078),t.g)*(1.-.75*t.r); vec3 o=barkLit(c*1.6,N,vP,.55)+(c*3.+.05*wet)*her(vP*S,N)*mix(1.,.5,uBare);
    float ax=abs(vP.x*V.z-vP.z*V.x)/max(length(V.xz),.05), before=step(0.,dot(vP.xz,V.xz));
    o+=uBare*(c*vec3(1.,.42,.12)*9.*exp(-max(l-1.5,0.)*.20)+vec3(1.,.40,.10)*.20*wet*before*exp(-ax*ax*.22)*exp(-l*.055)*(.6+.8*t.g));
    float s=ease(0.,mix(.22,.18,uRest),1.-l/rim); gl_FragColor=vec4(o*mix(mix(.12,.6,uRest),1.,s),1.)*mix(1.,s,ease(0.,.3,uRest)); return; } float edge=20.2+230.*uOpen*uOpen*uOpen, rim=20.2*land(atan(vP.x,vP.z)); vec4 t=texture2D(uBark,vP.xz*.045); float a=l+(t.g-.5)*.5*(1.-uOpen)<rim?1.:uOpen*(1.-smoothstep(edge*.4,edge,l)); if(a<.01||uEyeAt.y<-11.) discard;
  vec4 w=texture2D(uBark,vP.zx*.013+.3); vec3 V=(uEyeAt-vP)/far, N=normalize(vec3((t.r-.35)*.5,1.,(t.g-.5)*.6)); float wet=w.g*w.g*1.6;
  vec3 c=mix(vec3(.030,.032,.036),vec3(.085,.080,.078),t.g)*(1.-.75*t.r); vec3 o=barkLit(c*1.6,N,vP,.55)+(c*3.+.05*wet)*her(vP*S,N)*mix(1.,.5,uBare);
  vec2 g=vec2(vP.x,vP.z-13.)*vec2(.16,.11); o+=c*vec3(1.,.44,.13)*uEmber*3.2*exp(-dot(g,g))*(.5+.9*t.g); // the embers of the gate shine in on the floor
  vec3 to=vec3(0.,0.,0.)-vec3(vP.x,0.,vP.z); float ax=abs(vP.x*V.z-vP.z*V.x)/max(length(V.xz),.05), before=step(0.,dot(vP.xz,V.xz)); // the lantern stands in the wet floor as a long streak of gold
  o+=uBare*(c*vec3(1.,.42,.12)*9.*exp(-max(l-1.5,0.)*.20)+vec3(1.,.40,.10)*.20*wet*before*exp(-ax*ax*.22)*exp(-l*.055)*(.6+.8*t.g));
  // bark stands in its own shade: round the tower and along the ring, but not across the sill of the gate. And the earth falls away to its rim
  float f=max(l-4.4,0.), q=l-19.9, sill=ease(3.,5.5,abs(vP.x)+20.*step(vP.z,0.)); o*=1.-(1.-ease(.4,1.8,uFly))*max(.80*exp(-f*f*.7),.70*sill*exp(-q*q*.8)); float s=max(uOpen,ease(0.,mix(.22,.18,uRest),1.-l/rim)); o*=mix(mix(.12,.6,uRest),1.,s); a*=mix(1.,s,ease(0.,.3,uRest)); // as she leaves, its rim is thin and lets the water through
  float mist=(1.-exp(-max(far-12.,0.)*.030))*uOwn; o=mix(o,mix(vec3(.010,.022,.030),vec3(.030,.016,.030),uBare),mist); gl_FragColor=vec4(o,1.)*a; }`

export const SKY_V = `varying vec3 vD; void main(){ vec3 d=vec3((position.x+projectionMatrix[2].x)/projectionMatrix[0].x,(position.y+projectionMatrix[2].y)/projectionMatrix[1].y,-1.); vD=d*mat3(viewMatrix); gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_F = COMMON + LIGHT + `varying vec3 vD;
void main(){ vec3 d=normalize(vD); vec2 h=normalize(d.xz+vec2(1e-5,0.)), to=-normalize(uEyeAt.xz+vec2(0.,1e-4)); float el=asin(clamp(d.y,-1.,1.)), x=h.y*to.x-h.x*to.y; // x: how far beside the tower
  vec4 a=texture2D(uBark,vec2(x*.22+uTime*.0012,el*.16+.3)), b=texture2D(uBark,vec2(x*.5-uTime*.002,el*.42+.1)); float cl=a.g*.65+b.g*.35;
  vec3 c=mix(vec3(.006,.012,.018),vec3(.018,.046,.062),ease(-.3,.9,el)); c+=vec3(.11,.20,.23)*ease(.42,.72,cl)*(.30+.9*exp(-pow(abs((x-.55)/.5),2.)))*ease(-.2,.5,el);
  c*=1.-.25*uBare; c+=uBare*(vec3(.046,.011,.034)*exp(-x*x*9.)+vec3(.105,.034,.016)*exp(-x*x*60.))*(.35+1.1*cl)*ease(-.45,.35,el)*(1.-.55*ease(.35,.95,el)); gl_FragColor=vec4(c,1.)*uOpen; }`

export const GLOW_V = `uniform vec3 uAt; uniform vec2 uBig; varying vec2 v; void main(){ v=position.xy; vec4 p=viewMatrix*vec4(uAt*${S.toFixed(2)},1.); p.xy+=position.xy*uBig*${S.toFixed(2)}; p.z+=1.; gl_Position=projectionMatrix*p; }`
export const GLOW_F = `uniform vec3 uTint; varying vec2 v; void main(){ float r=dot(v,v), k=max(0.,1.-r); gl_FragColor=vec4(uTint*(k*k*k*.55+.45*k*k/(1.+40.*r)),0.); }`
