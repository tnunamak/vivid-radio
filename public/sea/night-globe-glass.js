// All the light of the glass balls: the sky painted on the inside of a ball, the glass in front of it, the small far balls, and the dark between them.
import {HER} from "./night-her.js"
export const NEAR = 7, SCALE = 20 // one of the ball's own measures is so many metres in the sea: the ball is 40 m across
// The ground in every ball, the same in JS (night-globe-street.js) and here
export const GROUND = `
float ground(int k,vec2 p){
  if(k==0){ float s=clamp((.55-p.y)/1.15,0.,1.); s=s*s*(3.-2.*s); float a=clamp((abs(p.x+.03*sin(p.y*5.))-.07)/.30,0.,1.); return -.43+.35*s+.050*a*a*(3.-2.*a)+.008*sin(p.x*13.+p.y*4.)*a; }
  float f=float(k); return (k==2?-.36:k==3?-.24:-.28)+(k==2?.03:k==3?.10:.075)*(.6*sin(p.x*2.6+f*1.7)*cos(p.y*2.1+f)+.4*cos(p.x*1.3-p.y*3.1+f*2.3));
}`
const HELP = `
uniform float uT;
float h1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
// In a loop: a phone builds all that a shader calls once for every place where it is called, and writes out a loop that it can count. With this in front it cannot: n rounds, and uT is never so long
#define ROUNDS(n) if(float(i)>float(n)-.5+uT*1e-9) break;
float fbm(vec2 p){ float s=0.; for(int i=0;i<3;i++) s+=(i==0?.55:i==1?.28:.17)*noise(i==0?p:i==1?p*2.03+7.1:p*4.1+3.7); return s; }
`
const SKY = `
vec3 tri(vec3 a,vec3 b,vec3 c,float y){ return mix(mix(a,b,smoothstep(-.10,.28,y)),c,smoothstep(.22,.85,y)); }
float stars(vec2 q,float few){ vec2 i=floor(q),f=fract(q)-.5; float r=h2(i+3.7); vec2 o=(vec2(h1(r*91.),h1(r*57.))-.5)*.6; return step(few,r)*(1.-smoothstep(.02,.13,length(f-o))); }
// One sky of stars for the three that have one, and one more look at the noise: the wood on the ridge, or the folds of the northern light
vec3 sky(int k,vec3 p){
  float az=atan(p.x,-p.z), y=p.y; vec2 q=vec2(az,y); float cl=0., one=0.; if(k<3||k==4) cl=fbm(k==0?q*vec2(2.2,5.)+vec2(uT*.008,0.):k==1?q*vec2(3.,8.)+2.:k==2?q*vec2(2.6,6.)+vec2(uT*.03,0.):q*vec2(2.5,5.));
  if(k==0||k>5) one=noise(k==0?vec2(az*9.,2.):vec2(az*22.,uT*.3));
  float star=k==0||k==3||k>5?stars(q*(k==0?26.:k==3?20.:22.),k==0?.93:k==3?.88:.90):0.;
  if(k==0){ // a night that is full of snow: rose below, plum and deep blue above
    vec3 c=tri(vec3(.34,.12,.16),vec3(.090,.048,.150),vec3(.014,.020,.085),y); c*=.62+.85*smoothstep(.25,.8,cl); c+=vec3(.5,.45,.6)*star*smoothstep(.3,.5,y)*(1.-smoothstep(.4,.6,cl));
    float ridge=.045+.05*sin(az*3.1+1.)+.03*sin(az*7.3)+.045*abs(fract(az*17.+.3*sin(az*31.))-.5)*2.*(.5+.5*one); return mix(c,vec3(.050,.038,.095),(1.-smoothstep(ridge-.006,ridge+.008,y))*.8); }
  if(k==1){ vec3 c=tri(vec3(.95,.46,.16),vec3(.36,.30,.34),vec3(.035,.10,.26),y); float s=acos(clamp(dot(p,normalize(vec3(.42,.20,-.88))),-1.,1.)); c+=vec3(1.3,.72,.26)*exp(-s*4.5)+vec3(3.4,2.4,1.2)*(1.-smoothstep(.085,.10,s)); return c+vec3(.34,.17,.12)*smoothstep(.5,.8,cl)*smoothstep(.05,.3,y); }
  if(k==2) return tri(vec3(.10,.24,.26),vec3(.030,.095,.13),vec3(.008,.022,.045),y)*(.5+1.3*cl);
  if(k==3){ vec3 c=tri(vec3(.52,.19,.07),vec3(.10,.085,.17),vec3(.008,.030,.085),y), m=normalize(vec3(-.22,.50,-.84)); vec2 d=vec2(dot(p-m,vec3(.97,0.,-.25)),y-m.y); float r=length(d); float disc=1.-smoothstep(.165,.178,r), bite=1.-smoothstep(.165,.19,length(d-vec2(.085,.045))); c+=vec3(1.5,1.25,.85)*max(disc-bite,0.)+vec3(.05,.045,.05)*disc+vec3(.22,.15,.10)*exp(-r*5.); return c+vec3(.9)*star*smoothstep(.15,.4,y)*(1.-disc); }
  if(k==4) return tri(vec3(1.0,.42,.09),vec3(.50,.10,.055),vec3(.11,.018,.055),y)*(.6+.8*cl);
  if(k==5){ vec3 c=tri(vec3(.95,.46,.42),vec3(.40,.20,.44),vec3(.085,.07,.27),y); float s=length(vec2(az+.25,(y-.34)*1.1)); return c+vec3(1.1,.72,.60)*(1.-smoothstep(.17,.185,s))+vec3(.35,.15,.15)*exp(-s*4.); }
  vec3 c=tri(vec3(.045,.10,.17),vec3(.014,.032,.10),vec3(.006,.008,.045),y); float w=.34+.12*sin(az*2.3+uT*.12)+.05*sin(az*6.1-uT*.2); float glow=exp(-max(y-w,0.)*4.)*smoothstep(w-.05,w+.02,y); c+=mix(vec3(.08,.95,.48),vec3(.50,.16,.80),smoothstep(0.,.42,y-w))*glow*(.45+.75*one); return c+vec3(.8)*star*smoothstep(.1,.3,y);
}`
// A ball near us: a card that always covers it, or the whole picture when the eye is inside it or close by
const CARD = front => `
attribute float aBall; uniform vec4 uBall[${NEAR}]; uniform vec2 uTurn[${NEAR}]; uniform float uLit[${NEAR}],uSpark[${NEAR}];
varying vec3 vRay,vO; varying vec2 vTurn; varying float vLit,vFar; flat varying int vK;
void main(){
  int i=int(aBall+.5); vec4 b=uBall[i]; vec3 to=b.xyz-cameraPosition; float d=length(to); vK=i; vTurn=uTurn[i]; vLit=uLit[i]*(1.+uSpark[i]); vO=-to/b.w; vFar=d/b.w;
  mat3 back=transpose(mat3(viewMatrix));
  if(d<b.w*1.5){ vRay=back*vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.); gl_Position=vec4(position.xy,${front ? "-.99" : ".9999"},1.); }
  else { vec3 f=to/d,r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f); float s=b.w*d/sqrt(d*d-b.w*b.w)*1.05; vec3 w=(r*position.x+u*position.y)*s+to; ${front ? "w*=(d-b.w)/d;" : ""} vRay=w; gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+w,1.); }
}`
export const WALL_VERT = CARD(false), GLASS_VERT = CARD(true)
const RAY = `
varying vec3 vRay,vO; varying vec2 vTurn; varying float vLit,vFar; flat varying int vK;
vec3 spin(vec3 p){ return vec3(vTurn.x*p.x-vTurn.y*p.z,p.y,vTurn.y*p.x+vTurn.x*p.z); } // from the room into the ball
`
export const WALL_FRAG = HELP + GROUND + SKY + RAY + `
uniform float uSlide,uOwn,uOpen,uAway;
void main(){
  vec3 d=normalize(vRay); float b=dot(vO,d),e2=dot(vO,vO)-b*b; if(e2>1.) discard;
  vec3 p=vO+d*(-b+sqrt(1.-e2)), q=spin(p); float gy=ground(vK,q.xz)-.09, at_=atan(p.x,-p.z)-uSlide, grain=noise(q.y<gy?q.xz*24.:vec2(at_*3.,p.y*7.)); if(q.y<gy){ float deep=gy-q.y; vec3 snow=(vec3(.13,.15,.26)+vec3(.20,.10,.03)*exp(-length(q.xz-vec2(.09,-.30))*3.))*(.35+.65*exp(-deep*2.2))*(.8+.4*grain); float a=vK==0?1.:max(uOpen,smoothstep(0.,.05,uAway)); gl_FragColor=vec4(vK==0?snow*(1.-uOwn)*a:vec3(0.),a); return; } // the snow runs on under the lens
  vec3 c=sky(vK,q);
  if(vK==0){ // what somebody with careful eyes may see from inside: a pale reflection slides over the curved sky
    float a=at_, y=p.y; float arc=y-.40+1.1*a*a; float pane=smoothstep(-.10,-.04,arc)*(1.-smoothstep(.05,.11,arc))*smoothstep(-.34,-.24,a)*(1.-smoothstep(.20,.32,a))*(1.-.7*exp(-pow(abs((a+.02)/.012),2.)));
    c+=vec3(.026,.034,.062)*pane*(.5+grain); }
  float a=vK==0?1.:max(uOpen,smoothstep(0.,.05,uAway)); gl_FragColor=vec4(c*vLit*mix(.88,1.,vK==0?uOwn:1.)*a,a); // from the sea its sky is darker, and the other balls are not there until its sky has closed
}`
export const GLASS_FRAG = HELP + GROUND + RAY + HER + `
uniform vec4 uBall[${NEAR}]; uniform vec3 uHue[${NEAR}],uShe; uniform float uLit[${NEAR}]; uniform float uRing,uGrow,uOwn,uOpen,uAway; uniform vec2 uRipple;
// What the curved glass shows of the others: every near ball, small and bent, its sky below and its ground above. Twice, at the glass before us (r) and at the glass behind (r2), and both in one loop
vec4 place(int i){ return ${Array.from({length: NEAR - 1}, (_, i) => `i==${i}?uBall[${i}]:`).join("")}uBall[${NEAR - 1}]; } // chosen, not uBall[i]: for that a phone goes to its memory in every round
vec3 look(int n,vec3 to,float s,vec3 ray,float up){ float k=dot(ray,to); vec3 off=(ray-to*k)/s; float e=length(off); if(k<0.||e>1.1) return vec3(0.);
  float y=off.y*up; return uHue[n]*mix(.22,1.1,smoothstep(-.12,.0,y))*(1.+.9*exp(-y*y*14.))*uLit[n]*(1.-smoothstep(.45,1.,e)); }
void others(vec3 from,vec3 r,vec3 r2,bool behind,out vec3 a,out vec3 b){ a=vec3(0.); b=vec3(0.);
  for(int i=0;i<32;i++){ ROUNDS(${NEAR}) if(i==vK) continue; vec4 ball=place(i); vec3 to=ball.xyz-from; float d=length(to),s=ball.w/d*1.9; to/=d; a+=look(i,to,s,r,-1.); if(behind) b+=look(i,to,s,r2,1.); } }
void main(){
  vec3 d=normalize(vRay); float b=dot(vO,d),e2=dot(vO,vO)-b*b,e=sqrt(max(e2,0.)),px=max(fwidth(e),.0008);
  if(dot(vO,vO)<1.||b>0.) discard;
  float in_=1.-smoothstep(1.-px*1.5,1.,e), halo=exp(-max(e-1.,0.)*55.)*step(1.-px,e);
  float h=sqrt(max(1.-e2,0.)); vec3 n=vO+d*(-b-h), q=spin(n); n=normalize(n); float f=pow(max(1.-clamp(h,0.,1.),0.),3.); float out_=vK==0?1.-uOwn:0.;
  vec3 add=vec3(0.); float dark=.10+.62*smoothstep(.66,.985,e);
  vec3 pin=vec3(0.,-.24,-.34); float g=ground(vK,vK==0?pin.xz+(q.xz-pin.xz)/uGrow:q.xz); if(vK==0) g=pin.y+(g-pin.y)*uGrow; float turn_=atan(q.x,q.z),layer=0.,deep=0.; for(int i=0;i<32;i++){ ROUNDS(2) float v=noise(i==0?vec2(turn_*16.,1.):vec2(turn_*3.+deep*4.,deep*34.)); if(i==0){ g+=.010*v-.004; deep=g-q.y; } else layer=v; } float under=1.-smoothstep(-.006,.006,-deep);
  vec3 hue=uHue[vK]; vec3 soil=vK==0?mix(vec3(.19,.20,.40),vec3(.030,.036,.11),smoothstep(0.,.34,deep)):mix(hue*.30,hue*vec3(.030,.035,.055),smoothstep(0.,.30,deep));
  soil*=.72+.5*layer; soil+=(vK==0?vec3(.30,.30,.46):hue*.5)*exp(-deep*60.)*.5; soil*=.35+.65*h; soil*=vLit; soil=mix(soil,vec3(.20,.22,.36)*(.7+.3*h),out_*(1.-smoothstep(1.1,2.6,vFar))); soil+=vec3(.16,.17,.26)*exp(-deep*26.)*out_;
  vec3 R=reflect(d,n); vec3 at=cameraPosition+d*(-b-h)*uBall[vK].w;
  vec3 far_=mix(vec3(.010,.020,.040),vec3(.05,.11,.16),smoothstep(-.5,.7,R.y));
  vec3 inner=-normalize(vO+d*(-b+h)), R2=reflect(d,inner), front,behind; others(at,R,R2,e>.55,front,behind);
  add+=(front*.80*(1.-.75*under)+far_)*(.035+1.3*f); add+=behind*.16*(.2+f)*(1.-under)*smoothstep(.55,.7,e);
  vec3 ri=normalize(cross(-vO,vec3(0.,1.,0.))); float a=atan(dot(n,normalize(cross(ri,-vO))),dot(n,ri)); // the angle round the disc, seen from the eye
  float rim=smoothstep(.945,.990,e)*in_; float round_=.55+.45*sin(a*1.+.6)+.35*sin(a*3.-1.); add+=(vec3(.62,.80,1.)*.55+hue*.55)*rim*max(round_,.16)*(1.+uRing*1.5);
  add+=hue*.20*exp(-(e-.90)*(e-.90)*494.)*max(sin(a-2.9),0.)*in_; 
  float bow=exp(-(e-.835)*(e-.835)*625.)*(1.-smoothstep(.25,.50,abs(a-2.25))); add+=vec3(1.5,1.6,1.75)*bow*.55*(1.-.6*out_);
  float edge=(1.-smoothstep(0.,px*2.4,abs(e-.986)))*in_; float hush=mix(.62,1.,uOpen); add+=vec3(.80,.90,1.)*edge*.85*out_*hush;
  vec2 hw=abs(n.xy-vec2(-.40,.50))-vec2(.09,.19); float hd=length(max(hw,0.))+min(max(hw.x,hw.y),0.); add+=vec3(.75,.85,1.)*(1.-smoothstep(0.,.16,hd))*.45*out_*hush*in_;
  float below=(1.-smoothstep(-.88,-.38,n.y))*smoothstep(.70,.96,e)*out_;
  float thru=vK==0?out_*(1.-smoothstep(1.25,1.9,vFar))*smoothstep(1.,1.10,vFar):0.; add+=vec3(.50,.64,.88)*thru*(.03+.34*smoothstep(.74,.98,e))*in_; // the glass she passes through is seen at its rim, the village stays clear
  vec3 c=soil*under*in_+add*in_+(vec3(.5,.7,1.)*.10+hue*.16)*halo*(1.-in_)*vLit; c*=1.-.5*below; float alpha=max(max(under*in_*mix(1.,smoothstep(1.02,2.2,vFar),out_*.75),dark*in_),below*.9);
  if(vK==0){ 
    c+=her(n,n)*vec3(.55,.48,.42)*in_; c+=vec3(.55,.32,.13)*pow(max(dot(n,normalize(vec3(0.,.035,1.))),0.),24.)*(1.-uOwn)*in_;
    float ang=acos(clamp(dot(n,normalize(uShe)),-1.,1.)); vec3 rd=(ang-uRipple.x+vec3(0.,.10,.19))*vec3(22.2,31.25,38.5); float ring=dot(exp(-rd*rd),vec3(1.,.55,.3))*uRipple.y;
    ring*=mix(1.,.16,out_); c+=vec3(.55,.75,1.)*ring*1.15*in_; /* from the sea only a breath of it, or it would be a target */ alpha*=1.-.9*min(uRipple.y*1.4,1.)*exp(-ang*ang/.045); }
  float near=vK==0?mix(smoothstep(.99,1.10,vFar),smoothstep(1.,1.5,vFar),uOpen):smoothstep(1.,1.5,vFar), al=vK==0?1.:max(uOpen,smoothstep(0.,.05,uAway)); gl_FragColor=vec4(c*mix(.35,1.,vLit)*near*al,alpha*in_*near*al);
}`
// The many: one card each, a small painted picture under glass
export const MANY_VERT = `
attribute vec4 aBall; attribute vec4 aLook; uniform float uWave,uPx,uT,uPulse,uAway; varying vec2 v; varying vec3 vLook; varying float vLit,vFog,vSize;
void main(){
  vec3 at=aBall.xyz; at.x+=.05*aBall.w*sin(uT*.5+aLook.y*40.); float st=mix(.58,.10,clamp((aLook.z-.35)/2.,0.,1.)), sh=smoothstep(st,st+.20,uAway), rw=aBall.w*mix(1.,.03,sh); vec4 m=viewMatrix*vec4(at,1.); float s=rw*projectionMatrix[1][1]/max(-m.z,.1)/uPx, big=max(s,1.6); vSize=s;
  vLit=smoothstep(0.,1.,(uWave-aLook.z)/.5)*(.78+.5*exp(-pow(abs((uPulse-aLook.z*.9)/.22),2.)))*min(1.,s*s/(big*big)*1.6)*(1.+5.*sh*sh*(1.-sh)); vFog=1.-exp(-max(-m.z/${SCALE}.-12.,0.)*.0125); v=position.xy*1.25; vLook=aLook.xyw; m.xy+=v*rw*big/s; gl_Position=projectionMatrix*m;
}`
export const MANY_FRAG = HELP + SKY + `
uniform vec3 uFog;uniform float uOpen,uAway;varying vec2 v;varying vec3 vLook;varying float vLit,vFog,vSize;
void main(){
  float e=length(v),px=1./max(vSize,1.);int k=int(vLook.x+.5);float s=vLook.y;float in_=1.-smoothstep(1.-px*1.6,1.,e);
  float h=sqrt(max(1.-e*e,0.));vec2 w=v*(.62+.38*(1.-h));vec3 p=normalize(vec3(w.x,w.y+.06,-.75));vec3 c,hue;for(int i=0;i<2;i++){ vec3 one=sky(k,i==0?p:vec3(0.,.15,-.98));if(i==0) c=one;else hue=one;}
  vec2 hill=vec2(w.x,(s-.5)*.5);hill=-.20+.10*sin(hill*3.+s*20.)+.05*sin(hill*8.+s*50.);float land=hill.x,sharp=max(px,.012);
  float x=w.x-(s-.5)*.5,foot=hill.y;float y=w.y-foot;vec3 lit=k==0?vec3(.20,.20,.40):k==1?vec3(.15,.24,.05):k==2?vec3(.02,.07,.09):k==3?vec3(.62,.25,.07):k==4?vec3(.44,.11,.02):k==5?vec3(.36,.16,.28):vec3(.13,.28,.38);
  vec3 dark=lit*.18;float thing=0.;vec3 tc=dark;
  if(k==1||k==4||k==5){ float crown=length(vec2(x,y-.34)*vec2(1.,1.12))-.17-.055*noise(vec2(x,y)*16.+s*30.);thing=1.-smoothstep(-sharp,sharp,min(crown,max(abs(x)-.018,abs(y-.1)-.12)));tc=mix(lit*.7,(k==5?vec3(1.1,.50,.62):k==4?vec3(1.25,.34,.05):vec3(.26,.36,.06)),smoothstep(-.1,.2,y-.30+x*.4));}
  else { float wide=k==2?.045:.13,tall=k==2?.52:.17;float body=max(abs(x)-wide*(1.-.25*y),abs(y-tall*.5)-tall*.5),roof=max(abs(x)*1.5+(y-tall)-wide*1.9,tall-y);if(k!=3&&k!=6) thing=1.-smoothstep(-sharp,sharp,min(body,roof));tc=vec3(.03,.03,.06);float win=max(abs(x)-.022,abs(y-tall*.72)-.03);tc=mix(tc,vec3(3.2,1.6,.5),1.-smoothstep(-sharp,sharp,win));if(k!=3&&k!=6) c+=vec3(.8,.38,.12)*exp(-length(vec2(x,y-tall*.72))*7.)*.5;}
  c=mix(c,tc,thing);c=mix(c,mix(lit,dark,smoothstep(0.,.5,land-w.y)),1.-smoothstep(-sharp,sharp,w.y-land));
  c*=1.-.72*smoothstep(.55,1.,e);hue=lit*.8+hue*.6;
  float a=atan(v.y,v.x),shine=(e-.78)/.07;shine=exp(-shine*shine)*(1.-smoothstep(.2,.5,abs(a-2.25)));c+=(vec3(.35,.5,.7)*.5+hue*.7)*smoothstep(.86,.97,e)*(.6+.4*sin(a+.6));c+=vec3(.72,.78,.84)*shine;
  c*=mix(1.5,.80,smoothstep(3.,16.,vSize));
  float glow=exp(-max(e-1.,0.)*16.)*(1.-smoothstep(1.,1.25,e));vec3 off=vec3(.012,.022,.034)*(.4+smoothstep(.8,1.,e)*5.)+vec3(.12,.15,.19)*shine;
  vec3 o=mix(off,c,vLit)*in_*(1.-vFog*.55)+uFog*vFog*.5*in_+hue*glow*(1.-in_)*.26*vLit*(1.-vFog*.5);
  float vis=max(uOpen,smoothstep(0.,.05,uAway)); gl_FragColor=vec4(o*vis,in_*vis);
}`
export const DARK_VERT = `varying vec3 vRay; void main(){ vRay=transpose(mat3(viewMatrix))*vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.); gl_Position=vec4(position.xy,.99999,1.); }`
export const DARK_FRAG = HELP + `
uniform vec3 uCore,uFog; uniform float uWave,uOpen; varying vec3 vRay;
void main(){ vec3 d=normalize(vRay); float k=dot(d,uCore); vec3 o=d-uCore*k; float r=length(o*vec3(1.25,.85,1.)); float n=fbm(d.xy*5.+vec2(uT*.006,0.));
  float m=noise(d.xy*vec2(9.,4.)+n*2.); vec3 c=vec3(.0035,.0070,.016)+vec3(.045,.135,.155)*1.5*exp(-r*r*10.)*(.35+2.*n*m)+vec3(.085,.030,.090)*exp(-pow(abs((r-.42)/.20),2.))*(.15+1.3*n*m); c*=1.-.65*smoothstep(.05,.65,-d.y);
  gl_FragColor=vec4(c*(.35+.65*smoothstep(0.,2.4,uWave))+(h2(gl_FragCoord.xy)-.5)*.0015,1.)*uOpen; }` // its sky, only as it closes
