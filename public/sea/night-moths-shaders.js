// The shaders of the moth tower: bark that is wings, the flock, the dark skin under it, the sky, the glow.
// All of it is thought in the tower's own measure, in which the floor lies at -11 and the tower is 45 high; S is how many metres one of these is. K is the turn of the stair for each step up.
// Round the tower lies a court, and round that a ring of the same bark, broken at the top, with a gap in it: the gate. Under the floor the ring closes to a root, so that it has no open side.
export const S = 1.5, FLOOR = -11, RING = 20, GAP = [1.95, 5.7]
export const COMMON = `
const float S=${S.toFixed(3)}; uniform float uOwn, uOpen, uEmber; uniform float uTime, uFly, uBack, uBuild, uGather, uLevel, uLow, uKick, uBare; uniform vec3 uLampAt, uLampP, uEyeAt; uniform sampler2D uBark;
const float K=.41887902, HH=45., Y0=-11., PI=3.14159265;
float h1(float n){ return fract(sin(n*91.345)*47453.5); }
float ease(float a,float b,float x){ float k=clamp((x-a)/(b-a),0.,1.); return k*k*(3.-2.*k); }
float rad(float a,float y,float up){ float q=y*.13962634, w=5.*a+4.*q+1.3*sin(3.*q+2.*a), v=7.*a-6.*q+.8*sin(5.*q);
  float r=2.72+.98*sqrt(abs(sin(.5*w))+.02)+.26*abs(sin(.5*v)); return r*(1.+.30*(1.-ease(-11.,7.,up)))*(1.-.97*ease(13.,35.,up)); }
float ringR(float a,float y){ float up=y+11., b=clamp(-up/15.,0.,1.); return (20.+.40*sin(a*9.+1.3*sin(a*5.))+.30*sin(a*31.+2.*sin(a*7.)+y*.25)+.028*max(up,0.)*up)*sqrt(max(1.-b*b,0.))*(1.-.35*b); }
float ringH(float a){ return 5.2+1.2*sin(a*7.+2.)+.8*sin(a*17.)+.6*sin(a*41.)+3.9*exp(-a*a*16.); }
float gap(float a,float y){ vec2 q=vec2(a*20./1.95,max(y+11.,0.)/5.7); return sqrt(q.x*q.x+q.y*q.y*q.y*q.y); } // below 1 is the way in
float ringLate(float a){ return .20+.40*abs(a); }
float late(float th,float y){ float d=length(vec2((mod(th+PI,2.*PI)-PI-uLampAt.x)*3.4,y-uLampAt.y)); return 1.95*(1.-exp(-d*.115)); }
float homeOf(float r){ return clamp(uBack*2.-r,0.,1.); }
`
export const BAKE_V = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`
// r deep cracks, g slow tone, b rings of knots, a grain; repeats in both directions
export const BAKE_F = `varying vec2 v;
float h(vec2 p,vec2 n){ p=mod(p,n); return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float no(vec2 p,vec2 n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i,n),h(i+vec2(1,0),n),f.x),mix(h(i+vec2(0,1),n),h(i+vec2(1,1),n),f.x),f.y); }
float fb(vec2 p,vec2 n){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*no(p,n); p=p*2.+vec2(0.); n*=2.; a*=.5; } return s; }
void main(){ vec2 w=v+vec2(.05*(fb(v*vec2(4.,8.),vec2(4.,8.))-.5),0.);
  float c=1.-abs(2.*fb(w*vec2(22.,9.),vec2(22.,9.))-1.); c=pow(max(c,0.),3.); float c2=1.-abs(2.*no(w*vec2(64.,24.),vec2(64.,24.))-1.);
  float ring=0., bump=0.; for(int i=0;i<4;i++){ float f=float(i); vec2 at=vec2(fract(.19+f*.377),fract(.13+f*.27)), d=v-at; d-=floor(d+.5); d*=vec2(11.,22.); float r=length(d*vec2(1.,.62))+.5*(fb(v*vec2(12.,24.),vec2(12.,24.))-.5); float s=.95+.5*h(vec2(f,3.),vec2(99.));
    float k=1.-smoothstep(s,s*2.6,r); ring=max(ring,k*(.5+.5*sin(r*10.))); bump=max(bump,1.-smoothstep(s*.25,s*.75,r)); }
  gl_FragColor=vec4(clamp(c*.75+.25*c2*c2,0.,1.),fb(v*vec2(6.,12.),vec2(6.,12.)),ring,bump); }`

export const MOTH_V = COMMON + `
// aSeat: angle, height, own number, size. aFly: -, 0 fine / 1 plain / 2 spark, place across the ribbon, second number
attribute vec4 aSeat, aFly; uniform vec3 uMoon;
varying vec4 vUv; varying vec3 vN, vP; varying vec4 vLife; varying vec2 vBark; varying vec3 vMore; varying float vGlow;
void main(){
  float rnd=aSeat.z, kind=0., cls=aFly.y, rn2=aFly.w, s=sign(position.x), a=abs(position.x), b=position.y, body=position.z;
  float y=aSeat.y, th=mod(aSeat.x+PI,2.*PI)-PI, ring=aFly.x;
  float q=uFly-mix(late(th,y),ringLate(th),ring)-.22*rnd; if(cls>1.5) q=uFly-.5-1.6*rnd; float home=homeOf(rn2), q0=max(q,0.);
  float o=ease(0.,.85,q)*(1.-ease(.72,1.,home));
  float x1=clamp((q-.12)/2.5,0.,1.); x1=1.-(1.-x1)*(1.-x1); float E=x1*x1*(3.-2.*x1); E*=1.-ease(0.,.95,home);
  // where it sits
  float r0, dr, side1=1.; if(ring>.5){ r0=ringR(th,y); dr=(ringR(th+.01,y)-r0)/.01; side1=abs(th)<1.25?1.:-1.; } else { r0=rad(aSeat.x,aSeat.y,y); dr=(rad(aSeat.x+.03,aSeat.y,y)-r0)/.03; }
  // where it flies: a ribbon that winds up round the tower, three turns
  float phase0=th; float pitch=21., K2=2.*PI/pitch, m=floor((K2*y-th+.65)/(2.*PI)+.5), yr=(th-.65+2.*PI*m)/K2, sp=aFly.z;
  bool stray=cls<.5&&rnd<.14, hero=cls<.5&&rnd<.56;
  float yT=yr+(rn2-.5)*(2.6+1.3*abs(sp))-.35*sp+3.6*(1.-exp(-q0/12.))+.5*sin(phase0*3.+uTime*.3), rT=4.6+.17*(yr+11.)+.9*(1.-exp(-max(0.,q0-3.)/9.))+(sp+.5)*3.0+.3*sin(uTime*.5+rnd*40.);
  if(stray){ rT=11.+55.*rnd; yT=y*.62+4.+3.6*(1.-exp(-q0/12.)); } if(hero&&!stray){ rT+=.8; yT+=(rn2-.5)*2.2; } if(cls>.5&&cls<1.5){ float o2=rnd*rnd; rT+=-.6+o2*17.; yT+=(rn2-.5)*(1.+7.*o2)+o2*3.; }
  if(cls>1.5){ float out1=pow(max(rnd,0.),1.6); rT+=.5+out1*24.; yT+=(rn2-.5)*(1.5+5.*out1)+out1*4.; }
  // gold near the light, then crimson, then violet; here and there a green one
  float tint=sp+(h1(rnd*23.)-.5)*.42+(cls>1.5?.25+.5*rnd:cls>.5?.75*rnd*rnd:0.); kind=tint<-.12?1.:tint<.62?0.:2.; if(h1(rnd*57.)<.045) kind=3.; if(stray) kind=h1(rnd*77.)<.5?0.:h1(rnd*77.)<.75?2.:3.;
  float spin=(.17+.05*(rn2-.5))*(stray?.6:1.)*q0;
  float phi=th+spin*(1.-ease(.0,.95,home)), R=mix(r0,rT,E)+1.3*sin(PI*clamp(E,0.,1.))*(1.-E), Y=mix(y,yT,E)+.25*E*sin(uTime*1.3+rnd*70.);
  vec3 er=vec3(sin(phi),0.,cos(phi)), et=vec3(cos(phi),0.,-sin(phi)), up=vec3(0.,1.,0.), P=vec3(er.x*R,Y,er.z*R);
  float tilt=(h1(rnd*7.1)-.5)*.95;
  vec3 n0=side1*normalize(er-et*dr/r0), f0=normalize(up+et*tilt*.6-n0*.02); vec3 see=normalize(uEyeAt-P);
  float bank=sin(uTime*.7+rnd*50.);
  vec3 n1=normalize(er*(hero?.5:.9)+see*(hero?1.1:.55)+up*(.25*bank)+et*.30*sin(uTime*.5+rnd*31.)), f1=normalize(et*.75+up*(.62+.2*bank)+er*.25*(rn2-.5));
  float turn=ease(.05,.7,E); vec3 N=normalize(mix(n0,n1,turn)), F=mix(f0,f1,turn); F=normalize(F-N*dot(F,N)); vec3 X=cross(F,N);
  P.y=max(P.y,-10.7+.4*rn2);
  // the trembling near the lamp, and the whole bark standing on end as the breath is drawn in
  float near=exp(-pow(length(P-uLampP)/2.6,2.))*(1.-o), now=uTime*.34+h1(rnd*3.3), slot=floor(now), part=fract(now);
  float shiver=near*step(.42-.30*uBuild,h1(slot+rnd*17.))*ease(0.,.06,part)*(1.-ease(.10,.34,part))*(.6+.4*sin(uTime*34.+rnd*9.));
  float lift=.10+.10*(h1(rnd*5.)-.5)+shiver*.8+near*(.12*uGather+.10*uKick)+uGather*.16*(.5+.5*sin(rnd*80.+uTime*3.));
  float rate=hero?2.7+1.8*rnd:cls<.5?4.6+1.6*rnd:cls<1.5?6.5+3.*rnd:10.+5.*rnd, beat=sin(uTime*rate+rnd*90.), slow=sin(uTime*rate+rnd*90.-1.0);
  float amp=(hero?.50:.62)+.25*uLow; float ang=mix(lift,.24+amp*beat,o)+(1.-o)*o*4.*.9, bend=mix(-.10,.55*slow*a,o);
  float an=ang+bend, wide=mix(.40+.20*h1(rnd*41.),1.22,o), size=aSeat.w*mix(1.,stray?1.0:hero?1.22:cls<.5?.60:cls<1.5?.17+.20*h1(rnd*3.9):.16+.14*h1(rnd*3.9),E); if(cls>1.5) size*=ease(0.,.5,q)*(1.-ease(.6,.95,home));
  // who passes between us and the lantern makes itself small, so that the lantern stays to be seen
  vec2 ed=normalize(uEyeAt.xz); float aside=dot(P.xz,vec2(ed.y,-ed.x)); size*=1.-.55*E*ease(0.,3.,dot(P.xz,ed))*exp(-aside*aside*.22);
  float cx=a*wide*cos(an), cz=a*wide*sin(an)+mix(.03+.22*(.5-.5*b)+.07*(1.-a*a),.02,o), cy=b*mix(.98+.42*h1(rnd*43.),1.,o)-.16*(1.-o)+o*a*.10*slow;
  vec3 L=vec3(s*cx,cy,cz), nl=normalize(vec3(-s*sin(an)+s*a*.16*a*(1.-o),.10*(1.-o),cos(an)));
  if(body>.5){ float fat=b>.9?.05:b>-.1?.115:.03; L=vec3(s*a*fat,(b*.5+.0)*.9,.05+(1.-a)*.13+.12*(1.-o)*(.5-.5*b)); nl=normalize(vec3(s*a,.0,.8)); if(a<.001) L.x=0.; }
  P+=(X*L.x+F*L.y+N*L.z)*size; vN=X*nl.x+F*nl.y+N*nl.z; vP=P;
  vUv=vec4(a,b,kind,body); vLife=vec4(o,E,rnd,cls); vBark=vec2((aSeat.x*mix(1.,5.5,ring)+(s*a*.5*(1.-body))*size/3.6)/PI,(aSeat.y+b*.8*size)/22.5); vGlow=ring*uEmber*exp(-max(gap(th,y)-1.,0.)*3.2); float dim=cls<.5?0.:cls<1.5?.25+.75*ease(.0,.75,rnd):.55+.45*rnd; dim=max(dim,.80*(1.-ease(-7.,5.,Y))); vMore=vec3(dim*E,shiver,ring>.5?.85:ease(2.95,3.75,r0/((1.+.30*(1.-ease(-11.,7.,y)))*(1.-.97*ease(13.,35.,y)))));
  gl_Position=projectionMatrix*viewMatrix*vec4(P*S,1.);
  // asleep on the far side or above the picture: not drawn
  if(q<=0.&&(dot(n0,see)<-.30||cls>1.5)) gl_Position=vec4(2.,2.,2.,1.); }`
export const LIGHT = `
uniform vec3 uMoon, uHaze;
vec3 barkTone(vec4 t,float rnd){ vec3 c=mix(vec3(.16,.16,.165),vec3(.46,.46,.47),t.g*1.25-.15); c=mix(c,vec3(.30,.19,.12),.55*ease(.45,.75,h1(rnd*2.7)*.5+t.g*.5)); c*=.60+.65*h1(rnd*13.); c=mix(c,vec3(.055,.030,.020),.85*t.b); return c*(1.-.85*t.r)*(1.-.7*t.a); }
vec3 barkLit(vec3 c,vec3 N,vec3 P,float shade){ float m=max(0.,dot(N,uMoon)*.72+.28); m*=m*.55+.45; float back=max(0.,dot(N,normalize(vec3(-.8,.1,.35))));
  vec3 tl=uLampP-P; float d2=dot(tl,tl); float w=max(0.,dot(N,normalize(tl))*.7+.3)*uLampAt.z/(1.+.9*d2+.10*d2*d2);
  return c*shade*(vec3(.80,.93,1.0)*mix(1.5,2.6,uOwn)*m+vec3(.115,.150,.180)*(.7+1.3*back)+vec3(1.,.50,.16)*3.4*w); }
`
export const MOTH_F = COMMON + LIGHT + `
uniform sampler2D uWing, uShape; varying vec4 vUv; varying vec3 vN, vP; varying vec4 vLife; varying vec2 vBark; varying vec3 vMore; varying float vGlow;
void main(){ float rnd=floor(vLife.z*1024.+.5)/1024., o=vLife.x, a=vUv.x, b=vUv.y, k=vUv.z; vec4 t=texture2D(uBark,vBark);
  k=floor(k+.5); vec2 cell=vec2(mod(k,2.),floor(k*.5+.01)), at=(cell+vec2(a*.97,.5-b*.485))*.5; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  float hb=b+.25, k2=h1(rnd*61.), sh=hb>0.?sqrt(max(0.,1.-hb*hb*.64)):pow(max(0.,1.+hb*1.3333),mix(.35,.85,k2)); sh*=.96; sh+=.07*sin(b*13.+rnd*50.)+.05*sin(b*31.+rnd*90.)*step(hb,.3)+(t.r-.3)*.16-(t.g-.5)*.25;
  float closed=clamp((sh-a)*3.+.5,0.,1.), open=texture2D(uShape,at).r, mk=mix(closed,open,ease(.05,.6,o)), thr=.5-.16*step(1.5,vLife.w); if(vUv.w>.5) mk=1.;
  float al=clamp((mk-thr)/max(fwidth(mk),.02)+.5,0.,1.); if(al<.06) discard;
  vec3 c=vec3(0.);
  if(o<.999){ float lip=ease(.0,.5,(sh-a)*1.), top=1.-.66*ease(-.25,.95,b), worn=(1.-ease(.03,.22,sh-a))*(1.-ease(-.2,.4,b)); vec3 cb=barkTone(t,rnd); cb*=.80+.20*sin(a*19.+b*3.+rnd*40.+t.g*9.); cb*=mix(1.,.55,1.-ease(.0,.10,a)); float dusty=step(.62,h1(rnd*71.)), in2=sh-a; cb*=1.-.42*dusty*(1.-ease(.03,.09,abs(in2-.26-.05*sin(b*17.+a*6.))))*(1.-ease(.1,.6,b)); cb*=1.-.25*dusty*(1.-ease(.02,.06,abs(in2-.44-.06*sin(b*11.))))*(1.-ease(.1,.6,b));
    cb+=vec3(.10,.10,.10)*worn*(.5+1.6*dusty*(.6+.4*sin(b*46.+a*30.)));
    c=barkLit(cb,N,vP,top*(.55+.45*lip)*(.30+.70*vMore.z)); c+=vec3(.9,.10,.06)*.35*vMore.y*ease(.4,1.,a)+vec3(1.,.44,.12)*vGlow*(.25+1.5*ease(.3,1.,a)+1.5*t.r); c+=vec3(1.,.40,.10)*(.10*uBuild+.46*uGather)*(ease(.55,1.05,b)*(.15+1.2*t.r)+.5*pow(max(t.r,0.),3.))*exp(-.018*pow(abs(vP.y-uLampAt.y),2.)); }
  if(o>.001){ vec3 w=texture2D(uWing,at).rgb; if(vUv.w>.5) w=mix(vec3(.10,.035,.03),vec3(.55,.30,.16),ease(.2,1.,b)*(1.-a)); float r=length(vP.xz);
    float glow=uBare*1.9*exp(-max(0.,r-3.5)*.16), moon=max(0.,dot(N,uMoon)), toward=max(0.,dot(N,normalize(vec3(-vP.x,0.,-vP.z))));
    vec3 Vw=normalize(uEyeAt-vP); float facing=abs(dot(N,Vw)), sheen=pow(max(0.,dot(reflect(-Vw,N),normalize(vec3(-vP.x,2.,-vP.z)))),6.); w*=(.50+.75*h1(rnd*19.))*(.45+.75*facing); w*=mix(1.15,.55,ease(.55,1.,a))*mix(.62,1.,ease(.0,.22,a)); vec3 lit=w*(.16+.08*uLevel+vec3(1.,.74,.50)*glow*(.30+.95*toward)+vec3(.5,.72,.9)*.34*moon)+w*w*glow*.75*(1.-toward)+vec3(1.,.74,.45)*sheen*glow*.16; lit*=1.+.9*ease(.1,.45,o)*(1.-ease(.5,.98,o));
    float far=length(vP-uEyeAt); lit=mix(lit,uHaze*1.2+w*.07,(1.-exp(-max(0.,far-30.)*.030))*.9*uOwn);
    lit=mix(lit,(lit*vec3(.30,.18,.42)+vec3(.006,.003,.014)),.92*vMore.x); float show=ease(0.,.25,o*1.35-.35*a-.05); c=mix(c,lit,show); }
  gl_FragColor=vec4(c,al); }`

// position.z 0: the tower under its moths. 1: the ring round the court, y from -1 (the root) over 0 (the floor) to 1 (its broken top)
export const SKIN_V = COMMON + `varying vec3 vP, vN; varying vec2 vB; varying vec3 vS;
void main(){ float th=position.x, y=position.y, ring=position.z, r, dr;
  if(ring>.5){ y=-11.+(y>0.?y*ringH(th):y*15.); r=ringR(th,y); dr=(ringR(th+.01,y)-r)/.01; vB=vec2(th*5.5/PI,y/22.5); } else { r=rad(th,y,y); dr=(rad(th+.03,y,y)-r)/.03; r-=.07; vB=vec2(th/PI,y/22.5); }
  vec3 er=vec3(sin(th),0.,cos(th)), et=vec3(cos(th),0.,-sin(th)); vN=normalize(er-et*dr/max(r,.5)-vec3(0.,ring*step(y,-11.01)*.8,0.)); vP=vec3(er.x*r,y,er.z*r); vS=vec3(th,y,ring);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP*S,1.); }`
export const SKIN_F = COMMON + LIGHT + `varying vec3 vP, vN; varying vec2 vB; varying vec3 vS;
void main(){ vec4 t=texture2D(uBark,vB); float ring=vS.z, root=step(vS.y,-11.)*ring, gone=ease(.15,.75,uFly-mix(late(vS.x,vS.y),ringLate(vS.x),ring))*(1.-root), back=ease(.80,1.,uBack), way=gap(vS.x,vS.y);
  if(t.g*.7+t.a*.1+.15<gone*(1.-back)||ring>.5&&root<.5&&way+.16*(t.g-.5)<1.) discard;
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 c=barkLit(barkTone(t,.37)*mix(.35,.75,ring),N,vP,.6)*(1.-.85*root*ease(11.,24.,-vS.y));
  c+=vec3(1.,.46,.13)*((.10*uBuild+.55*uGather)*(.4+.6*exp(-.02*pow(abs(vS.y-uLampAt.y),2.)))+ring*(1.-root)*uEmber*2.2*exp(-max(way-1.,0.)*3.2))*pow(abs(t.r),2.); c+=vec3(1.,.44,.12)*ring*(1.-root)*uEmber*.5*exp(-max(way-1.,0.)*9.); gl_FragColor=vec4(c,1.); }`

// The floor of the court: old earth and roots, in which the lamp and the lantern lie. It ends at the ring, and grows out to all sides as the sea gives way
export const GROUND_V = COMMON + `varying vec3 vP; void main(){ vP=vec3(position.x,-11.,position.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP*S,1.); }`
export const GROUND_F = COMMON + LIGHT + `varying vec3 vP;
void main(){ float l=length(vP.xz), far=length(vP-uEyeAt); float edge=20.2+230.*uOpen*uOpen*uOpen, a=l<20.2?1.:uOpen*(1.-smoothstep(edge*.4,edge,l)); if(a<.01||uEyeAt.y<-11.) discard;
  vec4 t=texture2D(uBark,vP.xz*.045), w=texture2D(uBark,vP.zx*.013+.3); vec3 V=(uEyeAt-vP)/far, N=normalize(vec3((t.r-.35)*.5,1.,(t.g-.5)*.6)); float wet=w.g*w.g*1.6;
  vec3 c=mix(vec3(.030,.032,.036),vec3(.085,.080,.078),t.g)*(1.-.75*t.r); vec3 o=barkLit(c*1.6,N,vP,.55);
  vec3 to=vec3(0.,0.,0.)-vec3(vP.x,0.,vP.z); float ax=abs(vP.x*V.z-vP.z*V.x)/max(length(V.xz),.05), before=step(0.,dot(vP.xz,V.xz)); // the lantern stands in the wet floor as a long streak of gold
  o+=uBare*(c*vec3(1.,.42,.12)*9.*exp(-max(l-1.5,0.)*.20)+vec3(1.,.40,.10)*.20*wet*before*exp(-ax*ax*.22)*exp(-l*.055)*(.6+.8*t.g));
  float mist=(1.-exp(-max(far-12.,0.)*.030))*uOwn; o=mix(o,mix(vec3(.010,.022,.030),vec3(.030,.016,.030),uBare),mist); gl_FragColor=vec4(o,1.)*a; }`

export const SKY_V = `varying vec3 vD; void main(){ vec3 d=vec3((position.x+projectionMatrix[2].x)/projectionMatrix[0].x,(position.y+projectionMatrix[2].y)/projectionMatrix[1].y,-1.); vD=d*mat3(viewMatrix); gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_F = COMMON + LIGHT + `varying vec3 vD;
void main(){ vec3 d=normalize(vD); vec2 h=normalize(d.xz+vec2(1e-5,0.)), to=-normalize(uEyeAt.xz+vec2(0.,1e-4)); float el=asin(clamp(d.y,-1.,1.)), x=h.y*to.x-h.x*to.y; // x: how far beside the tower
  vec4 a=texture2D(uBark,vec2(x*.22+uTime*.0012,el*.16+.3)), b=texture2D(uBark,vec2(x*.5-uTime*.002,el*.42+.1)); float cl=a.g*.65+b.g*.35;
  vec3 c=mix(vec3(.006,.012,.018),vec3(.018,.046,.062),ease(-.3,.9,el)); c+=vec3(.11,.20,.23)*ease(.42,.72,cl)*(.30+.9*exp(-pow(abs((x-.55)/.5),2.)))*ease(-.2,.5,el);
  c*=1.-.25*uBare; c+=uBare*(vec3(.046,.011,.034)*exp(-x*x*9.)+vec3(.105,.034,.016)*exp(-x*x*60.))*(.35+1.1*cl)*ease(-.45,.35,el)*(1.-.55*ease(.35,.95,el)); gl_FragColor=vec4(c,1.)*uOpen; }`

export const GLOW_V = `uniform vec3 uAt; uniform vec2 uBig; varying vec2 v; void main(){ v=position.xy; vec4 p=viewMatrix*vec4(uAt*${S.toFixed(2)},1.); p.xy+=position.xy*uBig*${S.toFixed(2)}; p.z+=1.; gl_Position=projectionMatrix*p; }`
export const GLOW_F = `uniform vec3 uTint; varying vec2 v; void main(){ float r=dot(v,v), k=max(0.,1.-r); gl_FragColor=vec4(uTint*(k*k*k*.55+.45*k*k/(1.+40.*r)),0.); }`
