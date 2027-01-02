import {HER} from "./night-her.js"
// Light for upside. The hall is round and 31 high. The root of the chandelier is at y = 0, the floor where the dancers turn at y = -31.
const DOWN = 31, FLOOR = DOWN.toFixed(1)
// Where a strand or an arm runs, closed and open, as (radius, distance from the root). layer 0 the tent above the ring, 1 the bag under it, 2 the bag within, 3 the fringe, 4 an arm.
const SHAPE = `
uniform float uTime,uOpen,uLean,uOut,uSpin;
const float PI=3.14159265;
float crownR(float tier,float k){return tier<.5?3.3+.8*k:tier<1.5?6.+1.1*k:4.8+.5*k;}
float crownY(float tier){return tier<.5?6.7:tier<1.5?12.:17.8;}
vec3 strand(float layer,float t,float az){
  float k=clamp(uOpen,0.,1.), bell=sin(PI*t); vec2 q;
  if(layer<2.5){
    float top=crownY(layer),r=crownR(layer,k),next=layer<1.5?crownY(layer+1.):19.4,r2=layer<1.5?crownR(layer+1.,k):.6;
    q=vec2(mix(r,r2,t)-.40*bell+1.85*uOut*bell,mix(top,next,t)+(.45-1.9*uOut-1.05*k)*bell);
    az+=.39*t+.10*sin(uTime*.65+az*2.)*bell*(k+uOut);
  } else {
    float tier=layer-4.,r=crownR(tier,k),y=crownY(tier);
    q=vec2(.35+(r-.35)*t,y-3.3*(1.-t)+.65*sin(PI*t));
  }
  az+=uSpin; return vec3(cos(az)*q.x,-q.y,sin(az)*q.x);
}
`
const PIN = SHAPE + `attribute vec4 aPin; uniform vec2 uUp; vec3 pin(){float k=clamp(uOpen,0.,1.),a=aPin.z+uSpin,r=crownR(aPin.x,k);return vec3(cos(a)*r,-crownY(aPin.x),sin(a)*r);}
vec3 upright(vec3 v){ return vec3(v.x*uUp.x-v.y*uUp.y,v.x*uUp.y+v.y*uUp.x,v.z); }
`
const GOLD_F = `
uniform float uGlow; varying vec3 vN,vC,vH; varying float vNear;
void main(){ vec3 n=normalize(vN); float face=abs(n.z), a=max(0.,1.-abs(n.x*.75+n.y*.35-.42)), b=max(0.,1.-abs(n.x*.9-n.y*.2+.62)); a*=a; a*=a; a*=a; b*=b; b*=b; b*=b;
  vec3 c=vC*(.05+.13*face*face+1.25*a)*(.20+.85*uGlow)*vNear+vec3(.07,.12,.30)*b*.55; gl_FragColor=vec4(c+vC*vH*.35,1.); }`
export const FRAME_V = SHAPE + HER + `
attribute vec3 aCol; varying vec3 vN,vC,vH; varying float vNear;
void main(){ vec3 p=position; float k=min(1.,uOpen); if(aCol.r>.5){ float tier=aCol.r-1.; p.xz*=crownR(tier,k)/crownR(tier,0.); } float h=p.y, c=cos(uSpin), s=sin(uSpin); p.xz=vec2(p.x*c-p.z*s,p.x*s+p.z*c); p.y=-p.y; vec3 n=vec3(normal.x*c-normal.z*s,-normal.y,normal.x*s+normal.z*c);
  vC=vec3(.88,.43,.13)*aCol.g; vNear=.42+.65*exp(-(h-12.)*(h-12.)*.02); vN=mat3(viewMatrix)*n; vH=her(p*1.5,n); gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.); }`
export const ARM_V = SHAPE + HER + `
attribute vec3 aCol; varying vec3 vN,vC,vH; varying float vNear;
void main(){ float t=aCol.x,e=.01,tier=floor(aCol.y/10.),az=aCol.y-tier*10.; vec3 p=strand(4.+tier,t,az), q=strand(4.+tier,t+e,az), T=normalize(q-p), S=normalize(cross(T,vec3(-sin(az+uSpin),0.,cos(az+uSpin)))), B=cross(T,S), n=S*position.x+B*position.y;
  vC=vec3(.88,.43,.13); vNear=.3+.9*t*t; vN=mat3(viewMatrix)*n; vH=her(p*1.5,n); gl_Position=projectionMatrix*viewMatrix*vec4((p+n*aCol.z)*1.5,1.); }`
export const GOLD = GOLD_F
export const CANDLE_V = PIN + HER + `attribute vec3 aCol; varying vec3 vN,vC,vH; varying float vNear; void main(){ vec3 p=pin()+upright(position*1.05); vC=aCol; vNear=1.1; vN=mat3(viewMatrix)*upright(normal); vH=her(p*1.5,upright(normal)); gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.); }`
// Crystals: cut glass, seen by its glints. Each face sends either candle gold, or the dusk, or nearly nothing.
export const CRYSTAL_V = SHAPE + HER + `
attribute vec4 aOn; uniform float uGlow,uChime,uPx; varying vec3 vC;
void main(){
  float t=aOn.y,e=.02; vec3 p=strand(aOn.x,t,aOn.z), T=normalize(strand(aOn.x,min(1.,t+e),aOn.z)-strand(aOn.x,max(0.,t-e),aOn.z)+vec3(0.,-1e-4,0.));
  float turn=aOn.w*6.28+uTime*.23,big=.12+.09*fract(aOn.w*13.);
  vec3 S=normalize(cross(T,vec3(cos(turn),.1,sin(turn)))),B=cross(T,S),n=normalize(S*normal.x-T*normal.y+B*normal.z);
  vec3 w=p+(S*position.x+B*position.z)*big*.74-T*position.y*big*1.65;
  vec3 v=normalize(cameraPosition/1.5-w),r=reflect(-v,n); float face=1.-abs(dot(v,n));
  vec3 l=normalize(vec3(cos(aOn.z+uSpin)*(crownR(aOn.x,clamp(uOpen,0.,1.))),-crownY(aOn.x)+1.4,sin(aOn.z+uSpin)*crownR(aOn.x,clamp(uOpen,0.,1.)))-w);
  float flash=max(0.,dot(r,l));flash*=flash;flash*=flash;flash*=flash;
  vec3 tint=vec3(1.,.69,.34); vC=vec3(.035,.055,.105)*(.3+.7*face)+tint*(.045+.88*flash*uGlow)+tint*her(w*1.5,n)*.13;
  gl_Position=projectionMatrix*viewMatrix*vec4(w*1.5,1.);
}`
export const PLAIN_F = `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }`
export const THREAD_F = `varying vec3 vC; void main(){ gl_FragColor=vec4(vC*.5,.5); }`
export const THREAD_V = SHAPE + `attribute vec4 aOn; uniform float uGlow; varying vec3 vC; void main(){ vec3 p=strand(aOn.x,aOn.y,aOn.z); vC=(vec3(.27,.17,.085)*uGlow*.55+vec3(.015,.026,.05))*(.3+.7*smoothstep(-4.,5.,p.z)); gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.); }`
export const FLAME_V = PIN + `uniform float uGlow,uPx,uLit; varying float vA; void main(){ float seed=aPin.z*7.+aPin.y*3., lit=aPin.w>.5?1.:clamp(uLit*2.2-fract(seed*.37)*1.1,0.,1.); vec4 mv=viewMatrix*vec4((pin()+upright(vec3(0.,1.62,0.)))*1.5,1.); vA=lit*(.92+.08*sin(uTime*3.+seed*9.))*(.6+.4*uGlow); gl_PointSize=min(86.,uPx*1.55/max(1.,-mv.z)); gl_Position=projectionMatrix*mv; }`
export const FLAME_F = `uniform float uSlant; varying float vA; void main(){vec2 q=(gl_PointCoord-.5)*2.;q.y=-q.y;float fade=1.-smoothstep(.74,1.,length(q));q.x+=uSlant*(q.y+.5);float w=mix(.25,.075,clamp(q.y*.9+.45,0.,1.)),x=q.x/w,y=(q.y+.06)/.52,r=x*x*.9+y*y;float core=exp(-r*1.8),haze=exp(-dot(q,q)*5.);float a=clamp((core*.96+haze*.15)*vA*fade,0.,1.);gl_FragColor=vec4(mix(vec3(.76,.25,.025),vec3(2.9,1.9,.65),core)*a,a);}`
// The dancers: each couple turns about itself and all go round together.
const SEAT = `
uniform float uTime,uRound,uWaltz,uBig,uFlight,uGather,uExterior; uniform vec2 uWide; uniform vec3 uLanding;
`
export const DANCER_V = SEAT + `
attribute vec3 aCol; attribute vec4 aSeat; varying vec3 vN,vC,vW; varying float vPart;
void main(){
  vec3 p=position,n=normal; float part=aCol.r,me=aSeat.w*6.28;vPart=part;
  if(part>6.5){
    float i=part-7.,rise=smoothstep(i*.20,i*.20+.60,uGather),angle=.4*i+.7*rise+.08*sin(uTime*.9+i);
    p.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xy; n.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*n.xy;
    p+=vec3(-7.+i*6.4,-31.+rise*(4.8+i*.6),7.-i*2.);
    vC=(part<7.5?vec3(.84,.72,.54):part<8.5?vec3(.86,.60,.30):vec3(.57,.14,.19))*aCol.g;
    vN=n;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.);return;
  }
  if(part<.5){
    float low=1.-aCol.g,a=atan(p.z-.40,p.x),w=a*8.+me+low*1.4+1.3*sin(a*3.+me*2.+uTime*.6),f=cos(w)*.7+.3*cos(w*2.+me*3.),g=-sin(w)*.7-.6*sin(w*2.+me*3.);
    float spread=1.+.30*sin(3.14159*uFlight)*step(3.5,aSeat.z);
    float r=(1.+.10*f*low+.07*low*sin(a+uTime*1.9+me))*mix(1.,spread,low);p.x*=r;p.z=(p.z-.40)*r+.40;p.y+=.09*low*low*f+.07*low*sin(a+uTime*1.9+me);n=normalize(n+vec3(sin(a),0.,-cos(a))*g*.95*low);vC=vec3(f,low,0.);
  }else vC=vec3(0.);
  float s=-uWaltz+me,c=cos(s),q=sin(s);p.y+=.05*abs(sin(uWaltz*1.5+me));p.xz=vec2(p.x*c-p.z*q,p.x*q+p.z*c);n.xz=vec2(n.x*c-n.z*q,n.x*q+n.z*c);
  float a=aSeat.x+uRound,r=aSeat.y*uWide.x,featured=step(3.5,aSeat.z),f=uFlight*featured;
  float turn=3.14159265*f,cc=cos(turn),ss=sin(turn);p.xy=mat2(cc,ss,-ss,cc)*p.xy;n.xy=mat2(cc,ss,-ss,cc)*n.xy;
  vec3 at=mix(vec3(cos(a)*r,-31.,sin(a)*r),uLanding,f);
  at.z+=featured*sin(3.14159265*f)*4.;
  if(uExterior>.5){p.xy=mat2(cc,-ss,ss,cc)*p.xy;n.xy=mat2(cc,-ss,ss,cc)*n.xy;at=vec3(5.6*cos(.68),-4.85,5.6*sin(.68));}
  p*=uExterior>.5?.62:mix(uBig,1.32,f);p+=at;vW=p;
  float d=mod(floor(aSeat.z+.5),4.);vec3 cloth=d<.5?vec3(.80,.66,.50):(d<1.5?vec3(.36,.035,.060):(d<2.5?vec3(.72,.33,.30):vec3(.19,.25,.50)));
  vec3 base=part<1.5?cloth:(part<2.5?vec3(.80,.48,.32):(part<3.5?vec3(.16,.065,.03):(part<4.5?vec3(.030,.034,.066):(part<5.5?vec3(.8,.7,.55):vec3(.05,.028,.018)))));
  if(part<.5)base*=(.72+.28*vC.x*vC.y)*(.45+.55*vC.y+.35*smoothstep(.93,1.,vC.y));vC=base;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(p*1.5,1.);
}`
export const DANCER_F = HER + `
uniform float uWarm,uDanceCover; varying vec3 vN,vC,vW; varying float vPart;
void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 l=normalize(vec3(0.,-13.,0.)-vW); float lit=max(0.,dot(n,l)), v=abs(dot(n,normalize(cameraPosition/1.5-vW))), rim=1.-v; rim*=rim*rim;
  vec3 c=vC*(vec3(1.15,.80,.50)*(.07+.85*lit*lit)*(.24+.76*uWarm)+vec3(.045,.060,.13))+(vPart>3.5?vec3(.9,.5,.2)*.22:vec3(1.,.62,.3)*.14)*rim*uWarm; gl_FragColor=vec4((c+vC*her(vW*1.5,n)*.30)*uDanceCover,uDanceCover); }`
// Everything behind: the floor with its inlaid star, the round wall with tall windows at dusk, the ceiling.
export const HALL_V = `varying vec3 vRay; void main(){ vec3 v=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.); vRay=v*mat3(viewMatrix); gl_Position=vec4(position.xy,1.,1.); }`
export const HALL_F = HER + `
#define R 48.
uniform float uWarm,uGlow,uTime,uRound,uBig,uCover,uGather,uSpin,uOpen; uniform vec2 uWide; uniform vec4 uSeats[9]; varying vec3 vRay;
void main(){
  vec3 d=normalize(vRay),o=cameraPosition/1.5;float A=dot(d.xz,d.xz)+1e-5,B=dot(o.xz,d.xz),t=(-B+sqrt(max(0.,B*B-A*(dot(o.xz,o.xz)-R*R))))/A;
  float tf=d.y<0.?(-31.-o.y)/min(d.y,-1e-4):1e5,tc=d.y>0.?(0.-o.y)/max(d.y,1e-4):1e5;
  float alpha=uCover;if(alpha<=.001)discard;
  float hit=min(t,min(tf,tc)),fog=exp(-max(hit,0.)*.018);vec3 dusk=vec3(.008,.016,.052),c;
  if(tf<t&&tf<tc){
    vec2 p=(o+d*tf).xz;float r=length(p),a=atan(p.y,p.x),px=max(.03,fwidth(r));
    float boards=abs(fract(p.x*.46)-.5),seam=1.-smoothstep(.015,.015+px*.4,boards),grain=.86+.14*sin(p.x*19.+.25*sin(p.y*2.2))*(1.-smoothstep(.08,.3,px));
    vec3 wood=vec3(.075,.035,.027)*grain*(1.-.36*seam);float shade=0.;
    for(int i=0;i<9;i++){vec2 q=p-uSeats[i].xy;vec2 dir=normalize(uSeats[i].xy+vec2(.001,0.));float along=dot(q,dir),across=q.x*dir.y-q.y*dir.x;shade=max(shade,exp(-across*across/.85)*smoothstep(-.8,.5,along)*exp(-max(along,0.)*.23)*uSeats[i].z);}
    float halo=1./(1.+r*r*.014);c=wood*(vec3(.70,.41,.18)*halo*(1.-.65*shade)+vec3(.14,.22,.40));
    // Mirror the three candle rings in the polished wood: ray to their reflected heights, with a long, narrow streak in the grain.
    vec3 rd=reflect(d,vec3(0.,1.,0.));float mirror=0.;
    for(int j=0;j<3;j++){float tier=float(j),height=tier<.5?6.7:tier<1.5?12.:17.8,rad=tier<.5?3.3:tier<1.5?6.:4.8,n=tier<.5?9.:tier<1.5?12.:9.;vec2 q=p+rd.xz*(31.-height+1.1)/max(.06,rd.y);
      float a=atan(q.y,q.x),cell=abs(fract((a-uSpin)*n/6.2831853-.5*tier+.5)-.5),m=abs(length(q)-rad);
      mirror+=exp(-cell*cell*82.-m*m*.20)*(.5+.5*sin(p.y*8.+tier))*.55;
    }
    float hoop=exp(-abs(r-11.)*4.)+exp(-abs(r-10.5)*4.)*.7;c+=vec3(.64,.31,.075)*(mirror*(.12+.26*uGather+.12*uOpen)+hoop*.14);c*=1.-.45*shade;c=mix(dusk,c,fog)+wood*her(vec3(p.x,-31.,p.y)*1.5,vec3(0.,1.,0.))*.25;
  }else if(tc<t){vec2 p=(o+d*tc).xz;float r=length(p);c=mix(dusk*.25,vec3(.014,.013,.024)+vec3(.105,.047,.012)*exp(-r*r/100.)*.5,fog);}
  else{
    vec3 p=o+d*t;float a=atan(p.z,p.x),h=p.y+31.,cell=(fract(a*24./6.2831853)-.5)*12.57,x=abs(cell),aa=max(.08,fwidth(cell)),arch=26.-.60*x*x;
    float win=(1.-smoothstep(3.1-aa,3.7+aa,x))*smoothstep(5.,5.5,h)*(1.-smoothstep(arch-.2,arch+.3,h));
    float frame=max(1.-smoothstep(.08,.28,x),1.-smoothstep(.10,.35,abs(fract((h-5.)/5.)-.5)*5.));
    float pier=smoothstep(4.4,5.6,x),rib=exp(-abs(x-4.1)*2.8),balcony=exp(-abs(h-10.6)*5.)+.7*exp(-abs(h-12.1)*5.);float balusters=(1.-smoothstep(.08,.25,abs(fract(cell*1.6)-.5)))*smoothstep(10.5,10.8,h)*(1.-smoothstep(12.,12.2,h));
    vec3 blue=vec3(.025,.055,.17)*(.58+.42*smoothstep(5.,25.,h));vec3 stone=vec3(.016,.014,.022)*(1.+.65*pier)+vec3(.14,.065,.025)*(rib*.24+balcony*.46+balusters*.18)*(.5+.5*uGlow);
    c=mix(dusk,stone+blue*win*(1.-.9*frame),fog*.85+.15);
  }
  gl_FragColor=vec4(c*alpha,alpha);
}`

// The chandelier's outer house. It is solid in the sea; on entry it gives way to the drop within.
// Gold is turned and polished: a dark mirror with bright edges, warm where a flame is near. Glass is nearly black and throws light from single facets, from the flames and from her.
export const OUT_V = HER + `
attribute vec3 aCol; uniform float uTime; varying vec3 vN,vP,vC,vH;
void main(){ vec3 p=position,n=normal; float fall=smoothstep(16.8,29.8,-p.y); p.x+=aCol.b*fall*fall*sin(uTime*.7+p.z*.3)*.55; p.z+=abs(aCol.b)*fall*sin(uTime*.53+p.x*.7)*.45; vec4 w=viewMatrix*vec4(p*1.5,1.);
  if(aCol.r>3.5){ w.xy+=n.xy*2.9; w.xyz*=1.-.9/max(1.,-w.z); } vN=n; vP=p; vC=aCol; vH=her(p*1.5,aCol.r>.5&&aCol.r<1.5?normalize(uHerAt.xyz-p*1.5):n); gl_Position=projectionMatrix*w; }`
export const OUT_F = `
uniform float uShell,uTime,uLit,uNearGate; varying vec3 vN,vP,vC,vH;
void main(){ float k=floor(vC.r+.5),awake=mix(1.-.5*step(.5,vC.g),1.,uLit); vec3 c;
if(k>3.5){ float r=dot(vN.xy,vN.xy),g=max(0.,1.-r); float clear=1.-uNearGate*smoothstep(14.5,18.0,-vP.y)*smoothstep(3.,8.,vP.z);float a=clamp(g*g*(.18*exp(-r*5.)+.24*exp(-r*25.))*awake*uShell*clear,0.,1.);gl_FragColor=vec4(mix(vec3(.82,.37,.075),vec3(1.9,1.10,.33),exp(-r*24.))*a,a);return; }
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
float clear=1.-uNearGate*smoothstep(14.5,18.0,-vP.y)*smoothstep(3.,8.,vP.z);float a=uShell*clear; if(a<.005)discard;gl_FragColor=vec4(c*a,a); }`
