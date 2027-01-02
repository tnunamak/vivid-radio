import {HER} from "./night-her.js"
// Light for upside. The hall is round and 31 high. The root of the chandelier is at y = 0, the floor where the dancers turn at y = -31.
const DOWN = 31, FLOOR = DOWN.toFixed(1)
// Where a strand or an arm runs, closed and open, as (radius, distance from the root). layer 0 the tent above the ring, 1 the bag under it, 2 the bag within, 3 the fringe, 4 an arm.
const SHAPE = `
uniform float uTime,uOpen,uLean,uOut,uSpin;
const float PI=3.14159265;
float opened(float t){ float k=clamp(uOpen*1.45-.45*t,0.,1.); return k*k*(3.-2.*k)+max(0.,uOpen-1.); }
vec2 runs(float layer,float t,float k,out float loose){
  vec2 c,o; float a=t*PI*.5;
  if(layer<.5){ c=vec2(1.1+3.75*t*t*(.55+.45*t),5.1+6.6*t); o=vec2(1.+8.6*pow(max(t,0.),1.15),6.2+10.8*sin(t*2.45)); loose=sin(PI*t)*.5; }
  else if(layer<1.5){ c=vec2(4.85*pow(max(0.,cos(a)),.8),12.2+8.6*sin(a)); o=vec2(.7+4.6*pow(max(t,0.),1.9),8.4+15.5*sin(t*1.85)); loose=t; }
  else if(layer<2.5){ c=vec2(3.3*pow(max(0.,cos(a)),.8),12.2+6.*sin(a)); o=vec2(.9+7.4*pow(max(t,0.),1.45),7.4+13.2*sin(t*2.15)); loose=t*.9; }
  else if(layer<3.5){ c=vec2(4.95,12.3+1.5*t); o=vec2(6.5+1.9*t,12.9+2.2*t); loose=t*.08; }
  else { c=vec2(.3+4.4*t,10.2+1.7*t-1.1*sin(PI*t)); o=vec2(.3+8.9*t,9.6+4.9*t*t-1.5*sin(PI*t)); loose=0.; }
  return mix(c,o,k);
}
vec3 strand(float layer,float t,float az){
  float loose,k=opened(t); vec2 q=runs(layer,t,k,loose); az+=uSpin+(layer<2.5?k*t*.55*(layer<.5?1.:-1.):0.);
  float live=sin(uTime*.9+az*3.+t*4.)*.16*t*(layer<3.5?1.:0.); q.x+=(live+uOut*loose*2.6)*(.25+.75*max(k,uOut)); q.y-=uOut*loose*2.2;
  vec3 p=vec3(cos(az)*q.x,-q.y,sin(az)*q.x); p.x+=uLean*loose*6.5; p.y+=abs(uLean)*loose*1.6; return p;
}
`
const PIN = SHAPE + `attribute vec4 aPin; uniform vec2 uUp; vec3 pin(){ return aPin.x>.5?vec3(cos(aPin.z+uSpin)*mix(4.9,6.4,min(1.,uOpen)),-mix(12.,12.7,min(1.,uOpen)),sin(aPin.z+uSpin)*mix(4.9,6.4,min(1.,uOpen))):strand(4.,aPin.y,aPin.z); }
vec3 upright(vec3 v){ return vec3(v.x*uUp.x-v.y*uUp.y,v.x*uUp.y+v.y*uUp.x,v.z); }
`
const GOLD_F = `
uniform float uGlow; varying vec3 vN,vC,vH; varying float vNear;
void main(){ vec3 n=normalize(vN); float face=abs(n.z), a=max(0.,1.-abs(n.x*.75+n.y*.35-.42)), b=max(0.,1.-abs(n.x*.9-n.y*.2+.62)); a*=a; a*=a; a*=a; b*=b; b*=b; b*=b;
  vec3 c=vC*(.05+.13*face*face+1.25*a)*(.20+.85*uGlow)*vNear+vec3(.07,.12,.30)*b*.55; gl_FragColor=vec4(c+vC*vH*.35,1.); }`
export const FRAME_V = SHAPE + HER + `
attribute vec3 aCol; varying vec3 vN,vC,vH; varying float vNear;
void main(){ vec3 p=position; float k=min(1.,uOpen); if(aCol.r>.5){ p.xz*=mix(1.,1.3,k); p.y+=.7*k; } float h=p.y, c=cos(uSpin), s=sin(uSpin); p.xz=vec2(p.x*c-p.z*s,p.x*s+p.z*c); p.y=-p.y; vec3 n=vec3(normal.x*c-normal.z*s,-normal.y,normal.x*s+normal.z*c);
  vC=vec3(.88,.43,.13)*aCol.g; vNear=.20+.95*exp(-(h-12.)*(h-12.)*.03); vN=mat3(viewMatrix)*n; vH=her(p*1.5,n); gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.); }`
export const ARM_V = SHAPE + HER + `
attribute vec3 aCol; varying vec3 vN,vC,vH; varying float vNear;
void main(){ float t=aCol.x, e=.01; vec3 p=strand(4.,t,aCol.y), q=strand(4.,t+e,aCol.y), T=normalize(q-p), S=normalize(cross(T,vec3(-sin(aCol.y+uSpin),0.,cos(aCol.y+uSpin)))), B=cross(T,S), n=S*position.x+B*position.y;
  vC=vec3(.88,.43,.13); vNear=.3+.9*t*t; vN=mat3(viewMatrix)*n; vH=her(p*1.5,n); gl_Position=projectionMatrix*viewMatrix*vec4((p+n*aCol.z)*1.5,1.); }`
export const GOLD = GOLD_F
export const CANDLE_V = PIN + HER + `attribute vec3 aCol; varying vec3 vN,vC,vH; varying float vNear; void main(){ vec3 p=pin()+upright(position*1.05); vC=aCol; vNear=1.1; vN=mat3(viewMatrix)*upright(normal); vH=her(p*1.5,upright(normal)); gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.); }`
// Crystals: cut glass, seen by its glints. Each face sends either candle gold, or the dusk, or nearly nothing.
export const CRYSTAL_V = SHAPE + HER + `
attribute vec4 aOn; uniform float uGlow,uChime,uPx; varying vec3 vC;
void main(){
  float t=aOn.y, e=.02; vec3 p=strand(aOn.x,t,aOn.z), T=normalize(strand(aOn.x,min(1.,t+e),aOn.z)-strand(aOn.x,t-e,aOn.z)+vec3(0.,-1e-4,0.));
  float turn=aOn.w*6.28+uTime*(.25+.5*fract(aOn.w*7.))+uLean*6., tip=aOn.x>2.5?smoothstep(.5,1.,t):smoothstep(.72,1.,t)*step(.5,aOn.x), big=(.15+.10*fract(aOn.w*13.)+.13*tip)*(1.-.10*min(1.,uOpen));
  vec3 S=normalize(cross(T,vec3(cos(turn),.1,sin(turn)))), B=cross(T,S), n=normalize(S*normal.x-T*normal.y+B*normal.z);
  vec3 w=p+(S*position.x+B*position.z)*big*.62-T*position.y*big*1.75; vec4 mv=viewMatrix*vec4(w*1.5,1.); vec3 v=normalize((viewMatrix*vec4(p*1.5,1.)).xyz), m=mat3(viewMatrix)*n, r=reflect(v,m);
  float f=.5+.5*sin(r.x*9.+r.y*7.+aOn.w*30.), g=f*f; g*=g; g*=g; g*=g; g*=g*(.15+1.3*step(.45,fract(aOn.w*17.))); float cold=max(0.,r.y*.6-r.x*.5+.2), deep=.35+.65*smoothstep(-4.,5.,p.z);
  float beat=uTime*1.3, ring=uChime*sin(PI*fract(beat))*step(.90,fract(aOn.w*91.+floor(beat)*.37)); // dark where the others take over
  vec3 tint=aOn.w<.86?vec3(1.,.66,.30):vec3(.95,.55,.62);
  float wave=pow(max(.5+.5*sin(t*5.5-uTime*1.7+aOn.x*.9+.6*sin(aOn.z*3.)),0.),6.), open1=min(1.,uOpen), edge=smoothstep(.15,1.,t); vC=(tint*(.018+.10*f*f+(4.2+2.*edge)*g+2.8*ring)*(.07+.85*uGlow)*mix(1.,.80-.35*edge+1.0*g+1.5*wave,open1)+vec3(.10,.17,.42)*(cold*cold*.60+.045)*(1.-.45*open1))*deep+tint*her(w*1.5,n)*.22; gl_Position=projectionMatrix*mv;
}`
export const PLAIN_F = `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }`
export const THREAD_F = `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,0.); }`
export const THREAD_V = SHAPE + `attribute vec4 aOn; uniform float uGlow; varying vec3 vC; void main(){ vec3 p=strand(aOn.x,aOn.y,aOn.z); vC=(vec3(.60,.34,.13)*uGlow*.55+vec3(.02,.03,.07))*(.3+.7*smoothstep(-4.,5.,p.z)); gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.); }`
export const FLAME_V = PIN + `uniform float uGlow,uPx,uLit; varying float vA; void main(){ float seed=aPin.z*7.+aPin.y*3., lit=aPin.w>.5?1.:clamp(uLit*2.2-fract(seed*.37)*1.1,0.,1.); vec4 mv=viewMatrix*vec4((pin()+upright(vec3(0.,1.62,0.)))*1.5,1.); vA=lit*(.92+.08*sin(uTime*3.+seed*9.))*(.6+.4*uGlow); gl_PointSize=min(150.,uPx*2.3/max(1.,-mv.z)); gl_Position=projectionMatrix*mv; }`
export const FLAME_F = `uniform float uSlant; varying float vA; void main(){ vec2 q=(gl_PointCoord-.5)*2.; q.y=-q.y; float e=1.-smoothstep(.7,1.,length(q)); q.x+=uSlant*(q.y+.5); float w=mix(.24,.05,clamp(q.y*.9+.45,0.,1.)), x=q.x/w, y=(q.y+.06)/.42, r=x*x*.8+y*y*1.1; gl_FragColor=vec4((vec3(3.8,2.4,.95)*exp(-r*1.6)+vec3(.85,.34,.07)*exp(-dot(q,q)*3.6)*.24)*vA*e,0.); }`
export const DUST_V = SHAPE + `attribute vec4 aOn; uniform float uPx,uGlow; varying vec3 vC; void main(){ float k=min(1.,uOpen), t=fract(aOn.y+uTime*(.05+.07*aOn.z)), a=aOn.x+uSpin*1.5+t*1.3, r=(1.+aOn.w*1.5)+t*(2.+7.5*aOn.z), h=9.+t*(15.+5.*aOn.w); vec4 mv=viewMatrix*vec4(vec3(cos(a)*r,-h,sin(a)*r)*1.5,1.); float real=uPx*.13/max(1.,-mv.z), size=max(real*2.,2.4), w=.5+.5*sin(uTime*(1.+2.*aOn.w)+aOn.y*50.); vC=vec3(1.,.68,.34)*k*sin(PI*t)*(.25+1.5*w*w*w)*min(1.,real*real*4./(size*size)+.25)*uGlow; gl_PointSize=size; gl_Position=projectionMatrix*mv; }`
export const DUST_F = `varying vec3 vC; void main(){ vec2 q=(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*exp(-dot(q,q)*4.)*(1.-smoothstep(.8,1.,length(q))),0.); }`
// Warm air about the crown, and the little lamp.
export const GLOW_V = `uniform vec3 uAt,uSize; varying vec2 vQ; void main(){ vec4 mv=viewMatrix*vec4(uAt*1.5,1.); mv.xy+=position.xy*uSize.x*1.5; vQ=position.xy; gl_Position=projectionMatrix*mv; }`
export const GLOW_F = `uniform vec3 uTint; varying vec2 vQ; void main(){ float r=dot(vQ,vQ), g=max(0.,1.-r); gl_FragColor=vec4(uTint*g*g*(.3+.7*g*g),0.); }`
// The dancers: each couple turns about itself and all go round together.
const SEAT = `
uniform float uTime,uRound,uWaltz,uBig; uniform vec2 uWide;
`
export const DANCER_V = SEAT + `
attribute vec3 aCol; attribute vec4 aSeat; varying vec3 vN,vC,vW; varying float vPart;
void main(){
  vec3 p=position,n=normal; float part=aCol.r, me=aSeat.w*6.28; vPart=part;
  if(part<.5){ float low=1.-aCol.g, a=atan(p.z-.40,p.x), w=a*8.+me+low*1.4+1.3*sin(a*3.+me*2.+uTime*.6), f=cos(w)*.7+.3*cos(w*2.+me*3.), g=-sin(w)*.7-.6*sin(w*2.+me*3.); float r=1.+.10*f*low+.07*low*sin(a+uTime*1.9+me); p.x*=r; p.z=(p.z-.40)*r+.40; p.y+=.09*low*low*f+.07*low*sin(a+uTime*1.9+me); n=normalize(n+vec3(sin(a),0.,-cos(a))*g*.95*low); vC=vec3(f,low,0.); } else vC=vec3(0.,0.,0.);
  float s=-uWaltz+me, c=cos(s), q=sin(s); p.y+=.05*abs(sin(uWaltz*1.5+me)); p.xz=vec2(p.x*c-p.z*q,p.x*q+p.z*c); n.xz=vec2(n.x*c-n.z*q,n.x*q+n.z*c);
  float a=aSeat.x+uRound*(aSeat.y<.6?-1.:1.); p*=uBig; p+=vec3(cos(a)*aSeat.y*uWide.x,-${FLOOR},sin(a)*aSeat.y*uWide.x); vW=p;
  float d=floor(aSeat.z+.5); vec3 cloth=d<.5?vec3(.80,.66,.50):(d<1.5?vec3(.36,.035,.060):(d<2.5?vec3(.72,.33,.30):vec3(.19,.25,.50)));
  vec3 base=part<1.5?cloth:(part<2.5?vec3(.80,.48,.32):(part<3.5?vec3(.16,.065,.03):(part<4.5?vec3(.030,.034,.066):(part<5.5?vec3(.8,.7,.55):vec3(.05,.028,.018))))); if(part<.5) base*=(.72+.28*vC.x*vC.y)*(.45+.55*vC.y+.35*smoothstep(.93,1.,vC.y)); vC=base; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.);
}`
export const DANCER_F = HER + `
uniform float uWarm,uDanceCover; varying vec3 vN,vC,vW; varying float vPart;
void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 l=normalize(vec3(0.,-13.,0.)-vW); float lit=max(0.,dot(n,l)), v=abs(dot(n,normalize(cameraPosition/1.5-vW))), rim=1.-v; rim*=rim*rim;
  vec3 c=vC*(vec3(1.15,.80,.50)*(.07+.85*lit*lit)*(.24+.76*uWarm)+vec3(.045,.060,.13))+(vPart>3.5?vec3(.9,.5,.2)*.22:vec3(1.,.62,.3)*.14)*rim*uWarm; gl_FragColor=vec4((c+vC*her(vW*1.5,n)*.30)*uDanceCover,uDanceCover); }`
export const SITTER_V = PIN.replace("attribute vec4 aPin;", "const vec4 aPin=vec4(1.,0.,1.35,1.);") + `attribute vec3 aCol; varying vec3 vN,vC,vW; varying float vPart; void main(){ vec3 at=pin(); float c=cos(-aPin.z-uSpin+1.5708), s=sin(-aPin.z-uSpin+1.5708); vec3 q=position*1.7, n=normal; q.xz=vec2(q.x*c+q.z*s,-q.x*s+q.z*c); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c); vPart=aCol.r; vec3 p=at+upright(q+vec3(0.,.35,0.)); vW=p; vN=upright(n); vC=aCol.r<2.5?vec3(.8,.5,.34):(aCol.r<3.5?vec3(.12,.05,.03):vec3(.12,.14,.26)); gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.); }`
// Everything behind: the floor with its inlaid star, the round wall with tall windows at dusk, the ceiling.
export const HALL_V = `varying vec3 vRay; void main(){ vec3 v=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.); vRay=v*mat3(viewMatrix); gl_Position=vec4(position.xy,1.,1.); }`
export const HALL_F = HER + `
#define R 62.
uniform float uWarm,uGlow,uTime,uRound,uBig,uCover; uniform vec2 uWide; uniform vec4 uSeats[13]; varying vec3 vRay;
void main(){
  vec3 d=normalize(vRay), o=cameraPosition/1.5; float A=dot(d.xz,d.xz)+1e-5, B=dot(o.xz,d.xz), t=(-B+sqrt(max(0.,B*B-A*(dot(o.xz,o.xz)-R*R))))/A;
  float tf=(-${FLOOR}-o.y)/min(d.y,-1e-4), tc=(0.-o.y)/max(d.y,1e-4); tf=d.y<0.?tf:1e5; tc=d.y>0.?tc:1e5;
  float alpha=uCover; if(alpha<=.001)discard;
  vec3 dusk=vec3(.024,.036,.104)*(1.55-.55*uWarm), c; float hit=min(t,min(tf,tc)), fog=exp(-hit*.010);
  if(tf<t){
    vec2 p=(o+d*tf).xz; float r=length(p), a=atan(p.y,p.x), px=fwidth(r)+1e-4; vec3 wood=vec3(.060,.022,.022);
    float star=abs(fract(a*16./6.28318)-.5)*2., leaf=smoothstep(-.03,.03,star-clamp((r-2.)/12.,0.,1.)), band=exp(-pow(abs((r-15.2)/max(.16,px)),2.))+.7*exp(-pow(abs((r-16.)/max(.08,px)),2.))+exp(-pow(abs((r-2.)/max(.12,px)),2.));
    float rim=exp(-pow(abs((star-clamp((r-2.)/12.,0.,1.))*r*.196/max(.05,px*.7)),2.))*step(2.,r)*step(r,14.)*min(1.,.05/max(.05,px*.7)+.12); c=mix(wood*.8,wood*1.25,leaf*step(r,14.)); c+=vec3(.50,.25,.07)*(band*min(1.,.12/px+.15)*.75+rim*.5); c*=.8+.2*sin(r*21.)*(1.-smoothstep(.02,.15,px)); float pool=exp(-r*r/150.);
    float shade=0.; for(int i=0;i<13;i++){ vec2 q=p-uSeats[i].xy; shade=max(shade,exp(-dot(q,q)/(uBig*uBig*1.1))); }
    c=c*(vec3(1.5,1.05,.68)*pool*(.38+.91*uWarm)*(1.-.72*shade)+vec3(.05,.07,.16)); c=mix(dusk*.5,c,exp(-max(0.,hit-30.)*.012))+wood*her(vec3(p.x,-31.,p.y)*1.5,vec3(0.,1.,0.));
  } else if(tc<t){ vec2 p=(o+d*tc).xz; float r=length(p); c=vec3(.006,.007,.016)+vec3(.075,.034,.014)*exp(-r*r/60.)*(.2+uGlow)+vec3(.20,.10,.03)*(exp(-pow(abs((r-7.)/.14),2.))+exp(-pow(abs((r-11.)/.10),2.)))*.25*(.2+uGlow); c=mix(dusk*(.35+.25*uWarm),c,fog); }
  else { vec3 p=o+d*t; float a=atan(p.z,p.x), cell=(fract(a*20./6.28318)-.5)*19.5, h=p.y+${FLOOR}, top=20.-cell*cell*.9, px=max(.15,fwidth(cell)); float win=(1.-smoothstep(4.3-px,4.3+px,abs(cell)))*smoothstep(3.,3.8,h)*(1.-smoothstep(top-.3,top+.3,h));
    float bars=max(exp(-cell*cell/.03),exp(-pow(abs((fract(h/5.)-.5)*5.),2.)/.03)); c=vec3(.009,.012,.030)*(1.+1.2*exp(-cell*cell*.012))+(vec3(.022,.042,.135)*(.35+.75*exp(-h*.09))+vec3(.100,.040,.062)*exp(-h*.17))*win*(1.-.5*bars); c=mix(dusk*(.4+.7*uWarm),c,.85); }
  gl_FragColor=vec4(c*alpha,alpha);
}`

// The chandelier's outer house. It is solid in the sea; on entry it gives way to the drop within.
// Gold is turned and polished: a dark mirror with bright edges, warm where a flame is near. Glass is nearly black and throws light from single facets, from the flames and from her.
export const OUT_V = HER + `
attribute vec3 aCol; uniform float uTime; varying vec3 vN,vP,vC,vH;
void main(){ vec3 p=position,n=normal; float fall=smoothstep(16.8,29.8,-p.y); p.x+=aCol.b*fall*fall*sin(uTime*.7+p.z*.3)*.55; p.z+=abs(aCol.b)*fall*sin(uTime*.53+p.x*.7)*.45; vec4 w=viewMatrix*vec4(p*1.5,1.);
  if(aCol.r>3.5){ w.xy+=n.xy*2.9; w.xyz*=1.-.9/max(1.,-w.z); } vN=n; vP=p; vC=aCol; vH=her(p*1.5,aCol.r>.5&&aCol.r<1.5?normalize(uHerAt.xyz-p*1.5):n); gl_Position=projectionMatrix*w; }`
export const OUT_F = `
uniform float uShell,uTime,uLit; varying vec3 vN,vP,vC,vH;
void main(){ float k=floor(vC.r+.5),awake=mix(1.-.5*step(.5,vC.g),1.,uLit); vec3 c;
if(k>3.5){ float r=dot(vN.xy,vN.xy),g=max(0.,1.-r); gl_FragColor=vec4((vec3(1.,.50,.16)*(.62*exp(-r*26.)+.20*exp(-r*6.))+vec3(.9,.30,.07)*.045)*g*g*awake*uShell,0.); return; }
vec3 n=normalize(vN),eye=normalize(cameraPosition/1.5-vP); if(dot(n,eye)<0.)n=-n; vec3 r=reflect(-eye,n); float f=1.-max(dot(n,eye),0.); f*=f;
if(k>1.5&&k<2.5)c=mix(vec3(.30,.16,.06),vec3(3.4,2.0,.70)*(.95+.05*sin(uTime*1.8+vP.x)),awake);
else {
  // the flame that is nearest: of three tiers the one at this height
  vec3 t=vP.y>-7.4?vec3(8.,5.6,-3.6):vP.y>-12.6?vec3(12.,9.,-9.):vec3(16.,11.55,-14.),w; float tier=t.x*.25-2.,q=atan(vP.z,vP.x)*t.x/6.2831853-.5*tier,i=floor(q+.5),a=(i+.5*tier)*6.2831853/t.x; w=vec3(cos(a)*t.y,t.z,sin(a)*t.y)-vP;
  float d=dot(w,w),lit=mix(1.35-.6*step(.5,mod(i+2.*tier+48.,3.)),1.,uLit),mid=cos(3.14159*(q-i)),near=lit*mid*(2.-mid)/(1.+d*.55); w*=inversesqrt(d+1e-3);
  if(k<.5){ float band=smoothstep(-.25,.30,r.y)*smoothstep(.95,.35,r.y),spot=pow(max(dot(r,w),0.),14.),sky=pow(max(dot(r,normalize(vec3(-.45,.72,.53))),0.),26.);
    c=vec3(1.,.60,.21)*(.022+.22*band+.30*f+near*(.35+1.2*max(dot(n,w),0.)+4.5*spot)+.05*near*spot)+vec3(1.,.84,.60)*sky*1.1+vec3(.05,.09,.20)*smoothstep(.2,-.9,r.y)*.35; c+=vec3(1.,.66,.36)*vH*.8; }
  else if(k>2.5)c=vec3(.62,.44,.27)*(.10+1.6*near+.35*smoothstep(-1.,0.,vP.y-t.z-.2)*near)+vH*.3;
  else { float s=vC.g*37.+dot(vP,vec3(4.1,6.3,-3.7)),g=.5+.5*sin(r.x*8.+r.y*11.+s+uTime*.35),h=.5+.5*sin(r.z*9.-r.x*6.+s*1.7-uTime*.27); float glint=g*g; glint*=glint; glint*=glint*g; h*=h; h*=h; h*=h;
    vec3 tint=mix(vec3(1.,.72,.38),vec3(.75,.84,1.),step(.62,fract(vC.g*23.))); c=vec3(.012,.022,.046)+vec3(.07,.11,.20)*f*(.35+.65*h)+tint*(glint*(.55+3.*near)+near*.28+.05*g)+vH*(.14+5.*h+1.8*glint); } }
gl_FragColor=vec4(c*uShell,uShell); }`
