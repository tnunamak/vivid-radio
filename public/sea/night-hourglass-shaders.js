// Shaders for night-hourglass.js: gold and violet only, linear light.
// The sand falls down the line x = 0, z = 0 from TOP, the neck of the glass (night-hourglass-room.js).
// As a place in the sea the whole glass stands at SCALE of its own measure: shaders still reckon in its own metres (uEye is the lens there), and only gl_Position is scaled.
// There is one desert, seen through the glass or from within it. It is written in small steps (a man is five of them high); uCarry says how many of the glass's own metres such a step is.
import {HER} from "./night-her.js"
export const TOP = 352, SCALE = .04, LIFT = 57.5
export const PLACE = `vec3 place(vec3 p){return vec3(p.x,p.y+${LIFT},p.z)*${SCALE};}`
export const HEAD = `
#define TOP ${TOP}.
uniform float uTime,uFlow,uRiver,uFront,uLow,uKick,uPhase,uSlide,uSeed,uHill,uWave,uSwell,uBurst,uHush,uOwn,uOpen,uReal,uMouth,uCarry,uWalk;uniform vec3 uEye;

const vec3 GOLD=vec3(1.,.50,.15);
float hash(vec2 p){p=fract(p*vec2(.1031,.1030)+uSeed*.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31+p.y*3.17);}
// hash at the four corners at once
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 x=fract((i.x+vec4(0.,1.,0.,1.))*.1031+uSeed*.013),y=fract((i.y+vec4(0.,0.,1.,1.))*.1030+uSeed*.013),d=2.*x*y+33.33*(x+y);x+=d;y+=d;x=fract((x+y)*x*7.31+y*3.17);x.xy=mix(x.xz,x.yw,f.x);return mix(x.x,x.y,f.y);}
// How near a look passes the falling sand, and whether it lies before us.
float besideFall(vec3 d){vec2 h=normalize(d.xz+vec2(1e-6));vec2 e=-uEye.xz;float on=dot(e,h);return on>0.?abs(e.x*h.y-e.y*h.x):length(e);}
vec3 evening(vec3 d,float glow){
  float h=.5*(d.y+sqrt(d.y*d.y+.006)); // no line where the sky ends
  vec3 c=mix(vec3(.064,.031,.094),vec3(.0080,.0062,.027),1.-exp(-h*4.0));
  c+=vec3(.050,.019,.030)*exp(-h*15.);
  float s=besideFall(d)/uCarry;
  c+=glow*GOLD*(.16*exp(-s*.10)+.085*exp(-s*.028))*(.10+.55*uFlow+.35*uRiver)*(.35+.65*exp(-h*2.2));
  return c;
}
// From where its haze is reckoned: the lens, or if that is still outside, where its look comes in.
vec3 seat(){return uEye*min(1.,260./length(uEye));}
` + HER
// The land: long dunes with a soft and a steep side, the cone of fallen sand, and the rise where the tent stands.
export const LAND = `
const vec2 CAMP=vec2(14.,30.);
float ridge(float q){float f=fract(q);return f<.70?smoothstep(0.,.70,f):1.-smoothstep(.70,1.,f);}
float cone(vec2 p){float r=length(p);vec2 k=p/(r+.1);r*=1.+.06*k.x*k.y+.05*k.x*(k.y-k.x*k.x);return uHill-.62*sqrt(r*r+2.4);}
float land(vec2 p){
  float r=length(p),wide=smoothstep(28.,90.,r);
  float q=p.x*.021+p.y*.0075+.46*sin(p.y*.021+uSeed)+.13*sin(p.y*.053+uSeed*2.);
  float d=wide*(.5+.5*sin(p.x*.013+p.y*.021+uSeed))*6.0*ridge(q)+wide*(.4+.4*sin(q*14.+p.y*.11));
  vec2 c=p-CAMP;d+=6.6*exp(-dot(c,c*vec2(.0042,.0075)));
  float k=cone(p),h=.5*(d+k+sqrt((d-k)*(d-k)+1.2));
  if(uSwell>.001){float w=r*.17-uWave;h+=uSwell*pow(max(.5+.5*sin(w),0.),3.)*1.5*smoothstep(18.,46.,r)*exp(-max(0.,r-40.)*.012);}
  return h;
}
// The light on the sand, for a step p of it (on: 1 on the heap; air: the evening over it): the thread is its only lamp, and the evening lies on every crest.
vec3 sand(vec2 p,float h0,float on,vec3 n,vec3 v,float shade,float far,vec3 air){
  float r=length(p);
  vec3 lamp=normalize(vec3(-p.x*mix(1.5,1.15,on),uHill+mix(3.+r*.13,15.,on)-h0,-p.y*mix(.5,1.,on)));
  float reach=(1./(1.+r*r*.00055))*(.75+.25*uLow)+.10*uRiver*exp(-r*.022);reach*=.25+.75*(1.-smoothstep(70.,185.,r));
  vec3 c=vec3(.0165,.0105,.033)*(.45+.75*max(n.y-.55,0.)*2.);
  c+=vec3(.034,.018,.052)*pow(max(1.-max(dot(n,v),0.),0.),4.)*.55;
  c+=GOLD*vec3(1.,.82,.72)*max(dot(n,lamp),0.)*mix(shade,1.,on)*reach*(.20+1.05*uFlow+.65*uRiver);
  c+=vec3(1.,.60,.24)*(exp(-r*r*.10)*(.10+1.1*uFlow)+.16*exp(-r*.22)*uFlow)*on;
  return mix(c,air*.62,.80-.80*exp(-max(0.,far-60.)*.0042));
}
`
/** The same land, for the feet that stand on it. Change one, change both. */
export function land(x, y, {seed, hill, wave, swell}) {
  const sm = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k) }, ridge = q => { const f = q - Math.floor(q); return f < .7 ? sm(0, .7, f) : 1 - sm(.7, 1, f) }, sin = Math.sin
  const r = Math.hypot(x, y), wide = sm(28, 90, r), q = x * .021 + y * .0075 + .46 * sin(y * .021 + seed) + .13 * sin(y * .053 + seed * 2), cx = x - 14, cy = y - 30
  const d = wide * (.5 + .5 * sin(x * .013 + y * .021 + seed)) * 6 * ridge(q) + wide * (.4 + .4 * sin(q * 14 + y * .11)) + 6.6 * Math.exp(-cx * cx * .0042 - cy * cy * .0075)
  const kx = x / (r + .1), ky = y / (r + .1), R = r * (1 + .06 * kx * ky + .05 * kx * (ky - kx * kx)), k = hill - .62 * Math.sqrt(R * R + 2.4)
  return .5 * (d + k + Math.sqrt((d - k) * (d - k) + 1.2)) + swell * Math.pow(Math.max(.5 + .5 * sin(r * .17 - wave), 0), 3) * 1.5 * sm(18, 46, r) * Math.exp(-Math.max(0, r - 40) * .012)
}
export const GROUND_VERT = HEAD + PLACE + LAND + `varying vec3 vW;void main(){vec3 p=position;p.y=land(p.xz);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(place(p*uCarry),1.);}`
export const GROUND_FRAG = HEAD + LAND + `varying vec3 vW;
void main(){
  vec2 p=vW.xz;float r=length(p);if(uMouth>.5&&r*uCarry>262.&&(uOpen<.5||p.y*uCarry>235.))discard; // what would lie before the glass, and as long as she is far what lies behind it
  float far=length(vW-seat()/uCarry),e=.22+far*.0016,h0=0.,hx=0.,hz=0.,shade=1.;vec2 to=-p/max(r,.01);vec3 lamp=vec3(0.);
  // Its height here and close by, and then three steps toward the thread: what stands between it and its lamp.
  for(int i=0;i<6;i++){vec2 q=p;float s=0.;if(i==1)q.x+=e;else if(i==2)q.y+=e;else if(i>2){if(r>=125.)break;s=float((i-2)*(i-2))*3.2;q+=to*s;}
    float h=land(q);if(i==0){h0=h;lamp=vec3(-p.x*1.5,uHill+3.+r*.13-h0,-p.y*.5);lamp/=length(lamp);}else if(i==1)hx=h;else if(i==2)hz=h;else if(s<r-8.)shade=min(shade,smoothstep(-.9,.5,h0+lamp.y/max(length(lamp.xz),.05)*s-h+.1));}
  shade=mix(1.,mix(shade,.6,smoothstep(95.,125.,r)),smoothstep(uHill*1.75,uHill*3.2,r));
  float onCone=smoothstep(-3.2,-.5,cone(p)-h0),a=atan(p.x,p.y),down=r/max(uHill*1.5,1.),tongue=.45;
  float rq=p.y*2.3+p.x*.55+1.5*sin(p.x*.17+1.4*sin(p.y*.11+p.x*.05))+.5*sin(p.x*.37+p.y*.21),near=1.-smoothstep(.5,1.6,fwidth(rq)); // fine ripples of wind, gone before they could shimmer
  vec3 n=normalize(normalize(vec3(h0-hx,e,h0-hz))+vec3(.10,0.,.34)*cos(rq)*.34*near*(1.-onCone)),v=normalize(uEye-vW*uCarry),flat_=-v;float out_=uMouth*(1.-smoothstep(.5,1.,uOpen));flat_.y=mix(.012,-v.y,out_);
  vec3 air=evening(normalize(flat_),1.);float grain=.86+.28*hash(floor(p*17.))*near;
  vec3 c=sand(p,h0,onCone,n,v,shade,far,air)*grain;
  // Small avalanches: tongues that let go under the tip and run down with the low notes.
  if(onCone>0.){for(int i=0;i<2;i++){float k=noise(i==0?vec2(a*41.,r*.30-uSlide*2.2):vec2(a*15.+.4*sin(r*.3),r*.085-uSlide*.8));tongue=i==0?.45+.55*k:tongue*k;}
  float run=smoothstep(.42,.78,tongue)*onCone*(1.-smoothstep(.45,1.,down))*smoothstep(.02,.2,down);
  c+=GOLD*run*(.05+.42*uFlow+.35*uKick+.5*uRiver)*(.35+.65*shade);}
  // Waves of sand carry the light outward, each only on its crest.
  float w=pow(max(.5+.5*sin(r*.17-uWave+.5),0.),9.)*uSwell*smoothstep(8.,24.,r)*exp(-r*.020);
  c+=GOLD*w*.26+her(vW*uCarry,n)*vec3(1.,.84,.68)*grain*.8;
  c=mix(c,air,out_*smoothstep(232.,262.,r*uCarry)); // from outside it ends at the glass; what lies beyond comes out of the evening as she comes near
  if(uReal<.004)discard;gl_FragColor=vec4(c,1.)*uReal;
}`
// The sand itself, on one strip that always faces us. x is measured in the units of the land.
export const FALL_VERT = PLACE + `uniform float uRiver,uCarry;uniform vec3 uEye;varying vec2 vP;void main(){vec2 e=normalize(uEye.xz);float low=1.-position.y/${TOP}.,w=position.x*(3.+uRiver*(3.5+13.*low*low));vP=vec2(w,position.y);w*=uCarry;gl_Position=projectionMatrix*viewMatrix*vec4(place(vec3(e.y*w,position.y,-e.x*w)),1.);}`
export const FALL_FRAG = HEAD + `varying vec2 vP;
void main(){
  float x=vP.x,y=vP.y,px=fwidth(x),t=sqrt(max(TOP+6.-y,0.))*.9,down=clamp((TOP-y)/TOP,0.,1.); // t: how long a grain has been falling
  float river=uRiver*smoothstep(uFront-4.,uFront+16.,y);
  float beat=uPhase,N[10];N[7]=0.;float wide=1.,u=0.;vec2 c0;
  for(int i=0;i<9;i++){ // its ten threads and clumps, one after the other: 0..2 hang on the time alone, the rest on where in the fall they are
    c0=i==0?vec2(1.7,t*2.6-beat):i==1?vec2(8.3,t*4.1-beat*1.6):i==2?vec2(21.,t*1.5-beat*.6):i==3?vec2(u*2.,t*.9-beat*.4):i==4?vec2(u*5.5+1.3*N[3],t*1.1-beat*.55):i==5?vec2(u*15.,t*2.4-beat*1.25):i==6?vec2(u*3.1+9.,t*1.7-beat*.8):i==7?vec2(u*19.+2.,t*1.3-beat*.8):vec2(0.);
    if(i<8)N[i]=noise(c0);if(i==2){wide=mix(.42+.40*down,1.5+4.0*down*down,river);x+=(N[2]-.5)*wide*.7*down;u=x/wide;}}
  float clump=N[0],gap=smoothstep(.16,.52,N[1]);
  float au=abs(u);
  float w=max(wide*mix(.36,.25,river),px*.62),core=exp(-x*x/(w*w))*min(1.,wide*.9/px+.35);
  float strands=N[4],fine=N[5];
  float veil=exp(-au*au*.55)*smoothstep(.30,.85,strands)*(.45+.9*fine);
  float outer=exp(-au*.95)*smoothstep(.52,.95,N[6]);
  vec2 cell=vec2(x/max(.62,px*2.2),t*17.-beat*6.);vec2 dot2=fract(cell)-.5;float h=hash(floor(cell)+5.),spark=step(1.-.16*exp(-au*.8)*river-.03,h)*(1.-smoothstep(.02,.20,dot(dot2,dot2)))*(.3+1.1*fract(h*57.))*smoothstep(.5,1.1,au)*(1.-smoothstep(2.6,3.4,au));
  float thread=(1.-river)*core*(.55+1.0*clump)*mix(1.,.40+.60*gap,.35+.65*uLow)*(.55+2.3*uFlow);
  vec3 c=vec3(1.,.57,.20)*thread*1.5+vec3(1.,.5,.15)*(1.-river)*(outer*.9+exp(-au*.9)*.16)*(.4+.8*clump)*uFlow;
  c+=river*(vec3(1.,.66,.30)*core*(.35+1.7*smoothstep(.15,.8,N[7])+1.5*fine*clump)+vec3(1.,.47,.12)*(veil*1.05+outer*.22))*(.35+.65*gap);
  c+=vec3(1.,.60,.24)*spark*(.25*uFlow+1.5*river);
  // The head of the river.
  c+=vec3(1.,.62,.26)*uRiver*smoothstep(uFront-3.,uFront+3.,y)*exp(-max(0.,y-uFront)/22.)*exp(-vP.x*vP.x*.35)*1.3*smoothstep(0.,30.,uFront);
  float foot=uHill*uCarry;c*=smoothstep(foot-3.*uCarry,foot-.5,y)*(1.-smoothstep(TOP-20.,TOP,y))*(1.-uHush);
  gl_FragColor=vec4(c,clamp(dot(c,vec3(.5)),0.,.85))*uReal;
}`
export const CLOUD_VERT = PLACE + `varying vec2 vP;uniform float uHill,uBurst,uCarry;uniform vec3 uEye;void main(){vec2 e=normalize(uEye.xz);float s=(1.+.6*uBurst)*uCarry;vec2 p=position.xy*s;vP=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(place(vec3(e.y*p.x+e.x*2.,(uHill-3.)*uCarry+p.y,-e.x*p.x+e.y*2.)),1.);}`
export const CLOUD_FRAG = HEAD + `varying vec2 vP;
void main(){
  vec2 p=vP/vec2(24.,13.);p.y+=.22;float r=length(p*vec2(1.,1.25+.4*p.y));
  vec2 k=vec2(abs(vP.x)*.16-uPhase*.10,vP.y*.20-uPhase*.06+step(0.,vP.x)*9.);float n=noise(k)*.62+.19+.19*sin(k.x*5.3+2.*sin(k.y*6.1))*sin(k.y*7.7+k.x*2.);
  float a=exp(-r*r*4.2)*smoothstep(.20,.80,n+.35*exp(-r*4.))*(1.-smoothstep(.75,1.,r))*smoothstep(-.20,.10,p.y+abs(p.x)*.55);
  gl_FragColor=vec4(vec3(1.,.52,.17)*a*(.02+.16*uFlow+.62*uRiver)*(1.-uHush),a*.25*uRiver)*uReal;
}`
// The caravan: a man with a staff and a lantern, his camel, one who follows, and the tent they come to. Each stands on the sand on a sheet of its own, drawn flat against the light; aWho: how far from the tent, how far before it, and which.
// It stands on the sand in the glass however that is turned, in the half that is below (aSide), and sinks into it as the glass tips over. vOver: how high the look to it comes in through the wall; under the top of the sand it is hidden.
export const CAMP_VERT = PLACE + `uniform float uWalk,uCarry,uTurn,uLag;uniform vec4 uFoot;uniform vec3 uMid,uEye;attribute vec3 aWho;attribute float aSide;varying vec2 vQ;varying float vKind,vOver;void main(){vQ=position.xy;vKind=aWho.z;
  vec2 at=vec2(14.,30.)+vec2(aWho.x+(aWho.z>.5?uWalk:0.),aWho.y);float foot=aWho.z<.5?uFoot.x:aWho.z<1.5?uFoot.y:aWho.z<2.5?uFoot.z:uFoot.w,c=-aSide*cos(uTurn),tall=max(c,0.);
  vec3 mid=vec3(-sin(uTurn),cos(uTurn),0.)*aSide*270.,up=vec3(-sin(uLag),cos(uLag),0.),along=vec3(up.y,-up.x,0.);
  vec3 p=uMid+mid+along*((at.x+position.x)*uCarry+dot(-mid,along)*abs(c))+up*(mix(30.,-80.,c*.5+.5)+(foot*tall+(position.y-.12)*smoothstep(.15,.7,c))*uCarry)+vec3(0.,0.,at.y*uCarry);
  vec3 e=uEye-p;vOver=(p.y+e.y*clamp((262.-length(p.xz))/length(e.xz),0.,1.)-uMid.y+350.)/uCarry;gl_Position=projectionMatrix*viewMatrix*vec4(place(p),1.);}`
export const CAMP_FRAG = HEAD + `varying vec2 vQ;varying float vKind,vOver;
float seg(vec2 p,vec2 a,vec2 b,float r0,float r1){vec2 q=p-a,e=b-a;float k=clamp(dot(q,e)/dot(e,e),0.,1.);return length(q-e*k)-mix(r0,r1,k);}
float melt(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
void main(){
  vec2 p=vQ;float px=fwidth(p.x)*.75+.001,a=0.,d;vec3 c=vec3(0.),dark=vec3(.011,.006,.016),warm=vec3(1.,.50,.15);vec2 lamp=vec2(-.3,1.3);
  if(vKind<.5){ // the tent: cloth that hangs in from its pole to its pegs, open in the middle, and a lamp in it
    float y=max(p.y,0.),w=5.9*pow(max(1.-y/8.,0.),1.15)+.06,side=max(abs(p.x)-w,p.y-8.);d=max(side*.72,-.85-p.y);a=1.-smoothstep(-px,px,d);
    float u=p.x/w,fold=.5+.5*cos(u*13.+.9*sin(y*.9)),door=(1.-smoothstep(-px,px,abs(p.x+.25)-1.35*pow(max(1.-y/5.6,0.),.75)))*step(0.,5.6-y)*step(-.3,p.y);
    c=dark*1.6+vec3(.34,.135,.030)*exp(-dot(p-lamp,p-lamp)*.045)*(.55+.45*fold)*(.72+.28*step(.5,fract(u*3.5+.25)))+vec3(.10,.05,.11)*smoothstep(.55,1.,abs(u))*.5;
    vec2 k=(p-lamp)*vec2(1.,.8);c=mix(c,vec3(1.5,.74,.20)*(.30+1.1*exp(-dot(k,k)*.55)),door);
    float rope=min(seg(vec2(abs(p.x),p.y),vec2(2.0,4.7),vec2(7.9,-.55),.045,.045),seg(p,vec2(0.,7.8),vec2(0.,8.5),.09,.06)),ra=1.-smoothstep(-px,px,rope);c=mix(c,dark*2.,ra*(1.-a));a=max(a,ra*.85);
  }else{
    // Two in long cloaks with a hood, and a camel. Each is a list of limbs, from here to there, so thick and so thick, that melt into one outline; then the legs, which walk.
    bool camel=vKind>1.5&&vKind<2.5;float first=step(vKind,1.5),s=sin(uWalk*(camel?1.5:2.1)+vKind*1.7),c0=cos(uWalk*1.5+vKind*1.7),t=clamp((p.y-.75)/3.35,0.,1.),back=mix(-.55-.16*s,.02,sqrt(t)),w=mix(1.02,.52,pow(max(t,0.),.8))*mix(1.,.72,smoothstep(.90,1.,t));p.y-=.08*abs(s);
    vec2 hand=first>.5?vec2(1.42,3.30):vec2(1.12,2.72);d=camel?9.:max(abs(p.x-back)-w,max(.74+.14*sin(p.x*5.+s)-p.y,p.y-4.22));
    for(int i=0;i<12;i++){vec4 k;vec3 r;float f=float(i);
      if(camel)k=i==0?vec4(-1.15,3.55,.95,3.6):i==1?vec4(-.7,4.35,.1,4.35):i==2?vec4(1.35,3.55,2.55,3.35):i==3?vec4(2.55,3.35,3.05,4.95):i==4?vec4(3.02,5.05,3.72,4.86):i==5?vec4(2.92,5.2,2.84,5.46):i==6?vec4(-1.95,3.7,-2.25,2.5):vec4(0.),r=i==0?vec3(.93,.88,.1):i==1?vec3(.66,.62,.4):i==2?vec3(.56,.34,.35):i==3?vec3(.33,.20,.3):i==4?vec3(.26,.15,.15):i==5?vec3(.10,.05,.05):vec3(.07,.10,.05);
      else k=i==0?vec4(-.40,3.88,.38,3.90):i==1?vec4(.10,4.72,.06,4.15):i==2?vec4(-.06,4.74,-.40,4.12):i==3?vec4(.34,3.80,.86,2.86):i==4?vec4(.86,2.86,hand):i==5?vec4(hand+vec2(-.10,-3.1),hand+vec2(.12,1.6+.75*first)):i==6?vec4(hand+vec2(.12,1.6+.75*first),hand+vec2(.12+.5*first,1.6+.62*first)):vec4(-.95,3.05,-.95,3.55),r=i==0?vec3(.34,.32,.16):i==1?vec3(.49,.36,.20):i==2?vec3(.44,.30,.18):i==3?vec3(.27,.25,.05):i==4?vec3(.25,.13,.05):i==5?vec3(.065,.05,.02):i==6?vec3(.05,.04,.02):vec3(.60,.52,.1);
      if(i>6){if(i==7&&(camel||first>.5))continue;if(i>7){ // the legs: four, or two
        if(camel){float x=i==8?1.25:i==9?1.:i==10?-1.5:-1.25,q=i==8?s:i==9?-c0:i==10?-s:c0;vec2 top=vec2(x,3.1),knee=vec2(x+.35*q,1.62+.12*max(q,0.)),foot=vec2(x+.95*q,.12+.22*max(-q,0.));k=vec4(top,knee);r=vec3(.30,.17,.05);d=min(d,seg(p,knee,foot,.16,.13));}
        else{if(i>9)break;float q=(i==8?.62:-.62)*s;k=vec4(-.18,1.1,.05+q,.14);r=vec3(.20,.12,.02);}}}
      d=melt(d,seg(p,k.xy,k.zw,r.x,r.y),r.z);}
    a=1.-smoothstep(-px,px,d);
    if(camel){vec2 b=p-vec2(-.35,3.62);float load=max(abs(b.x)-.95+.10*b.y,abs(b.y-.10)-.95)-.10,bag=length(vec2(max(abs(p.x+.35)-.8,0.),p.y-4.96))-.27,cloth=1.-smoothstep(-px,px,load),sack=1.-smoothstep(-px,px,bag);
      c=dark*1.3+vec3(.17,.066,.030)*smoothstep(-.24,-.02,d)*smoothstep(-2.,2.5,p.x+p.y-3.5);c=mix(c,vec3(.095,.030,.038)*(.6+.6*step(.5,fract(b.y*2.2)))+vec3(.20,.085,.02)*step(.86,fract(b.y*1.1+.1)),cloth);c=mix(c,vec3(.075,.030,.022)*(.55+.9*smoothstep(-.5,.5,b.x+b.y)),sack);a=max(a,max(cloth,sack));}
    else{lamp=hand+vec2(.62,1.62);vec2 b=p-lamp;float fold=mix(.5+.5*sin((p.x-back)/w*7.5+1.2*t),.55,smoothstep(3.3,4.1,p.y)),face=1.-smoothstep(-.10,.05,length((p-vec2(.42,4.62))*vec2(1.3,.85))-.27),l2=dot(b,b),light=first/(1.+l2*.55),front=smoothstep(-.9,.5,p.x-back);
      c=dark*(.7+.9*fold)+warm*light*(.20+.34*fold)*front+vec3(.16,.062,.030)*smoothstep(-.20,-.02,d)*front;c=mix(c,vec3(.018,.007,.008)+warm*light*.05,face*.9);
      c*=1.-.72*smoothstep(hand.x-.30,hand.x-.16,p.x); // the staff is dark wood before the light
      float pane=first*(1.-smoothstep(-px,px,max(abs(b.x)-.24+.08*b.y,abs(b.y)-.36)));c=mix(c+warm*.5*first*exp(-l2*2.6),vec3(2.3,1.20,.40),pane);a=max(a,pane);}
  }
  vec2 l=p-lamp;vec3 glow=warm*(vKind<.5?.13*max(exp(-dot(l,l)*.045)-.03,0.)*smoothstep(-.9,.6,p.y):vKind<1.5?.16*exp(-dot(l,l)*.28)+.9*exp(-dot(l,l)*2.6):0.);
  gl_FragColor=vec4(c*a+glow*(1.-a),a)*smoothstep(1.,2.5,vOver);
}`
// Loose grains: born in the fall, they drift off it slowly and catch its light. And the last one (aSeed -1), which falls alone.
export const DUST_VERT = PLACE + `uniform float uPhase,uTime,uSize,uRiver,uCarry;attribute float aSeed;varying float vFade;
void main(){
  float f=fract(aSeed*7.13+uPhase*.016*(.5+aSeed)),a=aSeed*251.+uTime*.05*(aSeed-.5);vec3 p=position;
  float r=p.x*(.35+1.1*f)*(.30+.70*uRiver);p=vec3(cos(a)*r,mix(128.,10.,f*f*.6+f*.4),sin(a)*r)*uCarry;if(aSeed<0.)p=(modelMatrix*vec4(position,1.)).xyz;
  vFade=aSeed<0.?1.:sin(f*3.14159)*(.35+.65*fract(aSeed*91.7));vec4 m=viewMatrix*vec4(place(p),1.);gl_PointSize=clamp(uSize*(aSeed<0.?1.:.6+aSeed)*9.6/max(-m.z,.04),1.,aSeed<0.?40.:5.);gl_Position=projectionMatrix*m;
}`
export const POINT_FRAG = `uniform float uAlpha,uReal;uniform vec3 uTint;varying float vFade;void main(){vec2 q=gl_PointCoord-.5;float a=exp(-dot(q,q)*14.)*uAlpha*vFade*uReal;gl_FragColor=vec4(uTint*a,0.);}`
