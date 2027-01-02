// Shaders of the great bell. Everything is reckoned in the bell's own space, so that the light keeps its place while the whole bell leans.
// Linear light: the bronze in the hundredths, gold in the tenths, the lamp above one. The host adds glow and the colour curve.
// As a place in the sea (night-place.js): uOwn 0 seen by the sea's lens, 1 by its own; uOpenP 0 only the bell itself, 1 with its air and dust. The arch in the rim is cut here.
import {HER} from "./night-her.js"
const f = x => { const s = String(+x.toFixed(4)); return /[.e]/.test(s) ? s : s + "." }
// the wall without its ledges: [height, radius]. The five ledges stand at the heights of LEDGE
export const LEDGE = [[3, 31], [15, 28.6], [26.5, 25.2], [37.5, 20.2], [47.3, 14.2], [55.8, 8.4]]
export const PROFILE = [[-46, 47], [-30, 38.5], [-14, 33.4], ...LEDGE, [60.5, 4.6], [63.2, 1.4]]
export const LIP = 1.5, SPEED = 36, ARCH = [7.5, -36, 11], LANTERN = [.15, -22.9, -34.2] // the arch: half its width, where its round begins, how high that is; the lantern on the wall inside
export function radiusAt(y) {
  for (let i = 1; i < PROFILE.length; i++) if (y <= PROFILE[i][0] || i === PROFILE.length - 1) { const a = PROFILE[i - 1], b = PROFILE[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]) }
}
// what every shader knows; COMMON adds what only a lit surface needs, so that a phone does not build it ten times for nothing
const BASE = `
precision highp float;
uniform float uTurn,uBloom,uT,uLow,uGold,uLampI,uWarm,uAir,uOwn,uOpenP,uOut; uniform vec3 uEye,uLamp; uniform vec4 uRing[3]; uniform sampler2D uNoise;
const float TAU=6.2831853;
float turnTo(float a){ return a-TAU*floor(a/TAU+.5); }
`
// a ring is past the whole bell after six seconds (r.z): its light is nothing then
export const COMMON = BASE + `
float down(float a,float b,float x){ return 1.-smoothstep(b,a,x); }
float ring(vec3 p){ float s=0.,ang=atan(p.z,p.x),R=length(p.xz); for(int i=0;i<3;i++){ vec4 r=uRing[i]; if(r.w>.002&&r.z<6.){ vec2 d=vec2(turnTo(ang-r.x)*(R*.9+1.),p.y-r.y); float w=length(d)-r.z*${f(SPEED)}; if(abs(w)<20.){ float q=w/5.2,e=(w-1.5)/.8; s+=r.w*(exp(-q*q)*.55+exp(-e*e)*.55)*exp(-r.z*.30); } } } return s; }
vec3 bronze(vec3 p,vec3 N,float worn,out float pat){
  float a=atan(p.z,p.x)/TAU; vec2 q=vec2(a*3.,p.y*.019); vec4 n=texture2D(uNoise,q),m=texture2D(uNoise,q*3.1+n.xy*.12),o=texture2D(uNoise,vec2(a*14.,p.y*.05)+m.xy*.05);
  float run=texture2D(uNoise,vec2(a*9.,p.y*.0035)).z;
  pat=.86*smoothstep(.36,.72,n.x*.38+m.y*.26+run*.36)*(1.-worn*.85);
  vec3 b=mix(vec3(.19,.098,.056),vec3(.35,.19,.098),o.x*.5+m.z*.5)*(.75+.4*o.y),g=mix(vec3(.030,.185,.19),vec3(.035,.115,.21),smoothstep(.3,.7,m.x))*(.65+.5*o.w);
  return mix(b,g,pat);
}
vec3 lampOn(vec3 p,vec3 N){ vec3 l=uLamp-p; float d=dot(l,l),q=sqrt(d); return vec3(2.5,1.22,.42)*uLampI*(.25+.75*max(dot(N,l/q),0.))/(1.+d*.055)*down(34.,8.,q); }
vec3 below(vec3 p,vec3 N){ vec3 l=normalize(vec3(0.,-34.,0.)-p); float k=max(dot(N,l),0.); return mix(vec3(.34,.46,.62),vec3(.44,.25,.20),uWarm)*(k*.82+.08)*mix(1.,.62,smoothstep(20.,64.,p.y)); }
float sweep(vec3 p){ float a=atan(p.z,p.x)-uTurn; return .50+.72*pow(max(.5+.5*cos(a),0.),1.6); }
vec3 air(vec3 c,vec3 p){ float d=distance(uEye,p); return mix(c,vec3(.010,.026,.050)*(1.+uAir*.9),(1.-exp(-d*.0068*mix(.06,1.,uOwn)))*.62); }
`
export const WALL_VERT = BASE + `
attribute float aPart; varying vec3 vP,vN; centroid varying float vPart; varying float vAir;
void main(){ vP=position; vN=normal; vPart=aPart; if(aPart>12.9){ vAir=0.;gl_Position=vec4(position.xy,.99999,1.);return; } vAir=(1.-exp(-distance(uEye,position)*.0068*mix(.06,1.,uOwn)))*.62; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); } // air reckoned at the corners`
// aPart: 0 wall between the ledges, 1 the lip, 2 the hollow under it, 3 its top, 4 the crown, 5 below the lowest ledge
export const WALL_FRAG = COMMON + HER + `
varying vec3 vP,vN; centroid varying float vPart; varying float vAir; uniform float uInside,uLeave,uCover;
const float H[6]=float[6](${LEDGE.map(l => f(l[0])).join(",")});
// the wall behind the arch, in the light of the lantern that hangs on it
vec3 lantern(vec3 p,vec3 N,vec3 b){ vec3 l=vec3(.15,-23.,-30.5)-p; float d=dot(l,l),k=max(dot(N,l)/sqrt(d),0.),o=clamp(uOut*.3-.3,0.,1.); return (b+.015)*(vec3(2.1,1.12,.46)*uLampI*(.14+.86*k)/(1.+d*.0062)+vec3(2.1,1.12,.46)*o*(.15+1.1*max(.5*N.y-dot(N,p)*.014,0.))); }
// the outside: old bronze, green in its folds, bare where touched, lamplight out of its gate
vec4 outside(vec3 p,vec3 N){
  float part=floor(vPart),worn=fract(vPart),a=atan(p.z,p.x)/TAU; vec3 V=normalize(uEye-p); if(dot(N,V)<0.) N=-N;
  if(part>11.5){ if(uOut>0.) discard; vec4 w=texture2D(uNoise,p.xz*.021+uT*.006); vec3 R=reflect(-V,normalize(vec3((w.x-.5)*.22,1.,(w.y-.5)*.22))),l=normalize(vec3(.15,-23.,-30.5)-p); float s=max(dot(R,l),0.),g=1.-R.y; s*=s; s*=s; s*=s; s*=s; return vec4(vec3(.004,.006,.011)+vec3(1.,.47,.15)*uLampI*(s*s*.05+s*s*s*s*s*s*.28+g*g*.018),1.); }
  if(part>10.5) return vec4(vec3(3.6,2.2,.95)*uLampI,1.);
  vec4 n=texture2D(uNoise,vec2(a*6.,p.y*.022)),m=texture2D(uNoise,vec2(a*23.,p.y*.085)+n.xy*.1); float run=texture2D(uNoise,vec2(a*31.,p.y*.006)).z;
  N=normalize(N+(m.xyz-.5)*.16*(1.-worn)); float green=clamp(n.x*1.5+run*1.3+m.y*.8-worn*1.6-1.15,0.,1.);
  vec3 b=mix(mix(vec3(.060,.034,.020),vec3(.100,.058,.032),m.z),mix(vec3(.014,.044,.040),vec3(.026,.070,.058),m.x),green*.8),bare=vec3(.40,.24,.115); b=mix(b,bare,worn*worn*.75);
  if(part>9.5) return vec4(lantern(p,N,mix(b,bare,.35)),1.);
  vec3 hers=her(p,N);
  if(part>7.5&&part<8.5){ vec3 l=vec3(0.,-31.,28.)-p; float d=dot(l,l); return vec4(mix(b,bare,.22)*(.6+.8*m.z)*vec3(1.9,1.0,.42)*uLampI*(.2+.8*max(dot(N,normalize(l)),0.))*(.08+.8*worn*worn+clamp(uOut*.3-.3,0.,1.)*.5)/(1.+d*.0016)+b*hers,1.); }
  vec3 K=normalize(vec3(-.88,.34,.42)),R=reflect(-V,N),l=vec3(0.,-37.,60.)-p; float k=max(dot(N,K),0.),s=max(dot(R,K),0.),f=1.-max(dot(N,V),0.),d=dot(l,l); s*=s; f*=f*f;
  vec3 F=mix(b*1.6,bare*1.3,.25+.75*worn),col=b*(vec3(.14,.20,.26)+vec3(1.9,1.8,1.55)*k*k)+F*(s*(.26*s+.6*s*s*s));
  col+=vec3(.06,.17,.20)*f*clamp(.45+.7*N.x,.3,1.)+(b+F*.25)*vec3(1.5,.78,.33)*uLampI*max(dot(N,l/sqrt(d)),0.)/(1.+d*.0016)+(b+.05)*hers;
  col*=clamp(.78+.45*N.y+.22*k*k,.45,1.); if(uOut>0.){ float q=max(0.,1.-(p.y+60.-uOut*26.)*(p.y+60.-uOut*26.)*.0025); col+=(b+F*.6)*vec3(1.3,.72,.30)*q*q+(b+F*.3)*vec3(1.5,.75,.28)*clamp(uOut*.3-.3,0.,1.)*max(-N.y,0.)*.6; } // one slow shiver of light
  float al=clamp(3.-p.y*.0256,0.,1.); return vec4(col*al*mix(uOut>0.?1.25:1.5,1.,uOwn),al); } // the sea takes some of it
vec3 castInside(vec3 p){ return vec3(.016,.012,.018)+vec3(.100,.030,.012)*smoothstep(-46.,-25.,p.y)*(1.-smoothstep(-20.,55.,p.y)); }
void main(){
  vec3 N=normalize(vN),p=vP;
  if(vPart>12.9){ if(uCover<=0.) discard; float s=sqrt(max(0.,1.-uCover)); gl_FragColor=vec4(vec3(.004,.010,.020)*uCover+vec3(0.,.009,.026)*s*(1.-s)*4.,uCover);return; } // half way it has a little light of its own, so that pale water goes blue and not violet
  if(!gl_FrontFacing){ if(uOut<=0.||uInside>.5||vPart<5.5||vPart>6.95) discard; } // keep exactly the old fronts, except the dark inner side of the casting on exit
  if(uOwn<.5&&uInside<.5&&vPart<5.5){ float e=max(uEye.z,52.),k=(e+42.)/max(e-48.,4.); if(p.z>-6.||abs(p.x)>11.*k+6.||abs(p.y+35.)>3.+13.*k) discard; } // from outside, seen only through the arch
  float gq=max(p.y-(${f(ARCH[1])}),0.)/${f(ARCH[2])},aw=${f(ARCH[0])}*sqrt(max(0.,1.-gq*gq)); if(vPart<6.95&&p.z>0.&&p.y<${f(ARCH[1]+ARCH[2])}&&p.y>-45.1&&abs(p.x)<aw) discard; // the arch, cut through wall and shell
  if(vPart>5.5){ if(!gl_FrontFacing){gl_FragColor=vec4(castInside(p),1.);return;} gl_FragColor=outside(p,N); return; }
  vec3 hers=her(p,N);
  float pat,y0=0.,y1=1.; for(int i=0;i<5;i++) if(p.y>=H[i]-.01){ y0=H[i]; y1=H[i+1]; } float v=clamp((p.y-y0)/(y1-y0),0.,1.),ang=atan(p.z,p.x),lip=step(.5,vPart)*step(vPart,1.5),under=step(1.5,vPart)*step(vPart,2.5);
  if(vPart>4.5) v=1.; float beads=0.; vec3 T=vec3(-p.z,0.,p.x)/length(p.xz);
  if(vPart>1.5&&vPart<2.5){ float c=sin(ang*96.); beads=c; N=normalize(N+T*cos(ang*96.)*.55); }
  if(vPart>3.5&&vPart<4.5){ float c=abs(sin(ang*12.)); N=normalize(N+T*cos(ang*12.)*sign(sin(ang*12.))*.45); beads=-down(.16,.0,c)*1.4; }
  float cord=0.; if(vPart<.5){ float q=(v-.865)*62.; if(q>-6.&&q<9.){ cord=exp(-q*q)+exp(-(q-2.4)*(q-2.4)); N=normalize(N+vec3(0.,1.,0.)*(exp(-(q-.7)*(q-.7))-exp(-(q+.7)*(q+.7))+exp(-(q-3.1)*(q-3.1))-exp(-(q-1.7)*(q-1.7)))*.5); } }
  vec3 b=bronze(p,N,lip*.8+cord*.4,pat); float first=uRing[0].z*${f(SPEED)}-length(vec2(turnTo(ang-uRing[0].x)*(length(p.xz)*.9+1.),p.y-uRing[0].y)),far=uGold*smoothstep(-2.,16.,first)*step(.0001,uRing[0].w),gone=max(first/${f(SPEED)},0.),flare=mix(.07,1.,exp(-gone*1.2));
  vec3 col=b*(below(p,N)*herShade(p,normalize(vec3(0,-34,0)-p))+lampOn(p,N)*(vPart>2.5&&vPart<3.5?.5:1.)+hers);
  col*=1.+beads*.28;
  if(vPart<.5) col*=(.26+.50*smoothstep(0.,.20,v))*(1.-mix(.75,.25,step(47.,p.y))*smoothstep(.72,1.,v));
  if(vPart>4.5) col*=.35+.65*smoothstep(-30.,3.,p.y);
  if(far>0.){ float o1=texture2D(uNoise,vec2(ang*1.6,p.y*.05)).y,shim=.8+.2*texture2D(uNoise,vec2(ang*2.-uT*.01,p.y*.01)).x,sw=0.; if(lip>0.) sw=(.55+.95*texture2D(uNoise,vec2(ang*4.,p.y*.3)).y)*sweep(p); col+=vec3(.92,.44,.115)*far*flare*shim*(lip*(.50+.20*uLow)*(.30+1.05*max(dot(N,normalize(vec3(0.,-34.,0.)-p)),0.))*sw*mix(.19,1.,smoothstep(4.,47.,p.y))+(vPart<.5?.20*exp(-v*3.0)*(.5+.8*o1)*mix(.28,1.,smoothstep(5.,45.,p.y)):0.)+under*.05); }
  col=mix(col,col*vec3(.34,.50,.95)+vec3(.0015,.004,.012),far*(1.-lip)*smoothstep(.0,.55,v+under));
  if(vPart>3.5&&vPart<4.5||(vPart<.5&&y0>47.)){ float R=length(p.xz)/14.,g=uBloom*1.5-R,c=cos(ang*12.),rib=pow(abs(c),26.)+.55*pow(abs(2.*c*c-1.),40.)*step(.3,R),hoop=exp(-(R-.30)*(R-.30)*12346.); col+=vec3(.92,.42,.11)*(rib*down(mix(.50,.66,step(.5,fract(ang*12./TAU+.25))),.05,R)*.62+hoop*.18)*smoothstep(0.,.35,g)*uGold+vec3(.30,.10,.03)*exp(-R*3.2)*uBloom*uGold*1.1; }
  float r=ring(p); col+=(vec3(.95,.50,.155)*.12+mix(b,vec3(.24,.12,.055),pat)*vec3(2.2,1.45,.8)*(.35+.65*max(dot(N,normalize(vec3(0.,-20.,0.)-p)),0.)))*r*(vPart>2.5&&vPart<3.5?.4:1.);
  if(vPart>4.5) col+=lantern(p,N,b);
  if(gl_FrontFacing&&p.z<0.&&vPart<4.5) col+=b*vec3(4.2,2.1,.68)*uLampI*(1.-.7*uOwn)*(.10+.50*uGold)*exp(-p.x*p.x*.012)*smoothstep(-48.,-16.,p.y)*(1.-smoothstep(20.,44.,p.y)); // the far wall in the lamp's light
  gl_FragColor=vec4(mix(mix(col,vec3(.010,.026,.050)*(1.+uAir*.9),vAir),castInside(p),smoothstep(0.,.5,uLeave)),1.); }`

// --- the figures ---
export const POINTS = 72
const MOVE = `
attribute vec4 aMove;
vec3 pose(vec3 p,float ph,float live,float own){ float s=aMove.x,a=aMove.y,q=ph+aMove.z,k=aMove.w,slow=uT*1.15+own*50.+aMove.z;
  if(k>.5&&k<1.5){ float u=max(cos(q),0.); p.x+=a*(s*sin(q)+.42*u*sin(s*3.1416)); p.y+=a*.42*u*s; }
  else if(k>1.5&&k<2.5){ p.x+=a*s*s*(sin(ph+aMove.z-s*1.8)*.55+sin(slow-s*2.)*.5*live); }
  else if(k>2.5&&k<3.5){ p.y+=a*s*(sin(slow*2.2-s*5.5)*live+(1.-live)*sin(own*30.-s*5.)); }
  else if(k>3.5&&k<4.5){ p.y+=a*max(sin(ph*2.+aMove.z),-.2)*s; }
  else if(k>4.5){ p.x+=a*(p.y-.8)*sin(ph+aMove.z)*.7; }
  if(k<.5||k>1.5) p.y+=.022*abs(cos(ph)); return p; }
`
const LAND = MOVE + `
attribute vec4 aAt; attribute vec2 aGait; // aAt: place, ledge, size, own number; aGait: step reach, way. Only those in the picture come here (inPicture in night-bell.js)
uniform float uWay,uAge,uStand;
const vec2 B[6]=vec2[6](${LEDGE.map(l => `vec2(${f(l[0])},${f(l[1])})`).join(",")});
// when the first ring comes to a place
float late(vec2 b){ vec2 d=vec2(turnTo(aAt.x-uRing[0].x)*(b.y*.9+1.),b.x+3.-uRing[0].y); return length(d)/${f(SPEED)}; }
float back(){ return smoothstep(0.,.42,uStand*1.45-fract(aAt.w*7.3)*.45); }
`
// those who stay in the wall: at the stroke they sink into it
export const FIG_VERT = BASE + LAND + `
varying vec3 vP,vN,vQ; varying float vWake,vH,vOwn;
void main(){ int i=int(aAt.y+.5); vec2 b=B[i],c=B[i+1];
  float S=aAt.z,w=smoothstep(.1,1.,uAge-late(b))*back(); vec3 p=pose(position,aAt.w*40.,0.,aAt.w);
  float wear=.03*fract(aAt.w*13.7)-.035,z=(p.z*.55-wear-w*.5)*S,h=p.y*S+.9,k=clamp(h/(c.x-b.x),0.,1.),R=mix(b.y,c.y,k),ang=aAt.x+aGait.y*p.x*S/R; vec2 e=normalize(vec2(c.y-b.y,c.x-b.x));
  vec3 rad=vec3(cos(ang),0.,sin(ang)),T=vec3(-rad.z,0.,rad.x)*aGait.y,U=rad*e.x+vec3(0.,e.y,0.),I=-rad*e.y+vec3(0.,e.x,0.);
  vec3 q=rad*b.y+vec3(0.,b.x,0.)+U*(h/e.y)+I*z; vN=normalize(T*normal.x+U*normal.y+I*normal.z/.55); vP=q; vWake=0.; vH=p.y; vOwn=aAt.w; vQ=vec3(position.x*70.+position.y*9.,aMove.x,step(1.5,aMove.w)*step(aMove.w,2.5)*step(.1,normal.z+.6));
  gl_Position=w>.99?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(q,1.); }`
// those who leave it: out of the relief, through the air, and onto the winding way of light that leads up into the crown. uLone 1: the one with the lamp, who walks free on a ledge (uFeet where, uPace the step) and goes along when it is time (uGo)
export const FREE_VERT = BASE + LAND + `
attribute vec2 aSlot;
uniform vec3 uPath[${POINTS}]; uniform float uStep1,uLong1,uLone,uFeet,uPace,uGo; uniform vec3 uUp; uniform mat4 uFree;
varying vec3 vP,vN,vQ; varying float vWake,vH,vOwn;
vec3 way(float s){ float t=s/uStep1; int i=int(clamp(floor(t),0.,${f(POINTS - 2)})); return mix(uPath[i],uPath[i+1],t-float(i)); }
void main(){ bool lone=uLone>.5; int i=int(aAt.y+.5); vec2 b=B[i],c=B[i+1]; float g=clamp((uAge-min(late(b),1.35)-.05)/1.45,0.,1.); g=lone?uGo:g*g*(3.-2.*g)*back();
  float s=aSlot.x+uWay,end=smoothstep(0.,3.15,uLong1-s),S=mix(aAt.z,aSlot.y*end,g); vec3 p=pose(position,lone?uPace:aAt.w*40.+uWay/(aGait.x*aSlot.y*.45)*1.5708,lone?1.:g,aAt.w);
  float ang=lone?uFeet:aAt.x,wear=lone?-.24:.03*fract(aAt.w*13.7)-.035; vec2 e=normalize(vec2(c.y-b.y,c.x-b.x)); vec3 rad=vec3(cos(ang),0.,sin(ang)),T0=vec3(-rad.z,0.,rad.x)*aGait.y,U0=rad*e.x+vec3(0.,e.y,0.),I0=-rad*e.y+vec3(0.,e.x,0.),P0=rad*b.y+vec3(0.,b.x,0.)+U0*(lone?0.:.9);
  mat3 F=mat3(uFree); vec3 P1=(uFree*vec4(way(s),1.)).xyz,T1=normalize(F*(way(s+.63)-way(s-.63))),U1=F*uUp;
  // they turn while they fly, toward us and then into the way
  float mid=4.*g*(1.-g); vec3 T=normalize(mix(T0,T1,g)+I0*mid*.9),U=mix(U0,U1,g); U=normalize(U-T*dot(U,T)); vec3 I=cross(T,U)*aGait.y,P=mix(P0,P1,g)+I0*mid*2.5;
  vec3 q; if(g<=0.&&!lone){ float h=p.y*S+.9,R=mix(b.y,c.y,clamp(h/(c.x-b.x),0.,1.)),a2=ang+aGait.y*p.x*S/R; vec3 r2=vec3(cos(a2),0.,sin(a2)); q=r2*b.y+vec3(0.,b.x,0.)+(r2*e.x+vec3(0.,e.y,0.))*(h/e.y)-r2*e.y*(p.z*.55-wear)*S; }
  else q=P+T*p.x*S+U*p.y*S+I*(mix(p.z*(lone?.95:.55)-wear,p.z,min(g*4.,1.)))*S;
  vN=normalize(T*normal.x+U*normal.y+I*normal.z/mix(.55,1.,min(g*4.,1.))); vP=q; vWake=g; vH=p.y; vOwn=aAt.w; vQ=vec3(position.x*70.+position.y*9.,aMove.x,step(1.5,aMove.w)*step(aMove.w,2.5)*step(.1,normal.z+.6)); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`
// gold: what those who fly have on them. Those who stay in the wall never turn to gold, and their shader is built without it
const figures = gold => COMMON + HER + `
varying vec3 vP,vN,vQ; varying float vWake,vH,vOwn; uniform float uMotionFade;
${gold ? `uniform float uLone;
vec3 goldOf(vec3 N,vec3 V,vec3 hers){
    vec3 C=normalize(vec3(0.,60.,0.)-vP),R=normalize(vec3(-uEye.z,0.,uEye.x)),L=normalize(C*.62+V*.72-R*.62),K=normalize(V*.55-vec3(0.,.8,0.)+R*.5); float d=max(dot(N,L),0.),f=clamp(1.-dot(N,V),0.,1.),h=pow(max(dot(N,normalize(L+V)),0.),34.);
    vec3 gold=vec3(1.02,.43,.085)*(.055+1.0*d*d)*mix(.52,1.,smoothstep(-4.,43.,vP.y))+vec3(1.5,1.02,.50)*h*.55+vec3(1.5,.82,.32)*f*f*f*(.15+.85*max(dot(N,C),0.))*(.6+.7*uBloom)+vec3(.006,.022,.055)*pow(max(dot(N,K),0.),2.);
    float fold=.5+.5*sin(vQ.x); gold*=1.-vQ.z*smoothstep(.15,.7,vQ.y)*.42*fold*fold; gold*=1.+vQ.z*smoothstep(.90,.93,vQ.y)*.5;
    gold+=vec3(1.5,.68,.22)*uLampI*.45*max(dot(N,normalize(uLamp-vP)),0.)/(1.+dot(uLamp-vP,uLamp-vP)*.10)+vec3(1.02,.43,.085)*hers; return gold*(.85+.25*uLow); }` : ""}
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); if(dot(N,V)<0.) N=-N; vec3 hers=her(vP,N),col;
${gold ? "  vec3 gold=vWake>0.?goldOf(N,V,hers):vec3(0.); if(vWake>=.55) col=gold; // wholly gold\n  else if(uLone>.5) col=mix(vec3(.006,.007,.012)+vec3(1.1,.48,.14)*uLampI*pow(max(dot(N,normalize(uLamp-vP)),0.),2.)*.34,gold,smoothstep(0.,.55,vWake)); // dark against their own light\n  else {" : ""}
  float pat; vec3 b=bronze(vP,N,.72,pat);
  vec3 e=normalize(vec3(vP.x,0.,vP.z)),side=normalize(vec3(-e.z,-.85,e.x)*vec3(-1.,1.,-1.)-e*.42); float m=max(dot(N,side),0.);
  col=b*(vec3(.34,.44,.58)*(m*m*4.6+.12)*mix(1.,.6,smoothstep(20.,60.,vP.y))+lampOn(vP,N)*1.3+hers)*(.45+.55*smoothstep(0.,.5,vH))+vec3(1.,.62,.24)*ring(vP)*.25*(1.-vWake);
${gold ? "  col=mix(col,gold,smoothstep(0.,.55,vWake)); }" : ""}
  col+=vec3(1.,.5,.16)*uLampI*(1.-.7*uOwn)*step(vP.z,0.)*(.15+.70*smoothstep(-48.,30.,vP.y))*exp(-vP.x*vP.x*.012);
  gl_FragColor=vec4(air(col,vP)*(1.-uMotionFade),1.); }`
export const FIG_FRAG = figures(false), FREE_FRAG = figures(true)
// shadows in the quiet, thrown along the wall by the lamp; after the stroke, the dark empty shapes of those who went
export const SHADE_VERT = BASE + LAND + `
varying float vK,vV;
void main(){ int i=int(aAt.y+.5); vec2 b=B[i],c=B[i+1];
  float S=aAt.z,w=smoothstep(.1,.9,uAge-late(b))*back(),band=c.x-b.x; vec3 p=pose(position,aAt.w*40.,0.,aAt.w);
  float h=p.y*S+.9,x=p.x*S*aGait.y; vec2 l=vec2(turnTo(aAt.x-atan(uLamp.z,uLamp.x))*b.y+x,b.x+h-uLamp.y); float d=length(l); vec2 t=l/max(d,.01)*min(d*.42,5.5)*(.12+p.y*.8)*(1.-w); h+=t.y; x+=t.x;
  float R=mix(b.y,c.y,clamp(h/band,0.,1.)),ang=aAt.x+x/R; vec2 e=normalize(vec2(c.y-b.y,band)); vec3 rad=vec3(cos(ang),0.,sin(ang)),U=rad*e.x+vec3(0.,e.y,0.),I=-rad*e.y+vec3(0.,e.x,0.);
  vec3 q=rad*b.y+vec3(0.,b.x,0.)+U*(h/e.y)+I*.035; vV=h/band; vK=mix(exp(-d*d/190.)*.80,.86,w); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`
export const SHADE_FRAG = `
precision highp float; uniform float uOpenP; varying float vK,vV;
void main(){ if(vV>.985||vV<0.||uOpenP<.5) discard; float o=1.-vK; gl_FragColor=vec4(vec3(.0045,.006,.012)+o*o*vec3(.62,.36,.22)+o*o*o*vec3(2.),1.); }`
// the way itself: a thin line of light under their feet, from which gold dust sinks like sand
export const WAY_VERT = BASE + `
uniform vec3 uPath[${POINTS}]; uniform vec3 uUp; uniform mat4 uFree; uniform float uOpen,uStep1,uLong1; varying vec3 vQ;
void main(){ int i=int(position.x+.5); vec3 P=uPath[i]-uUp*position.y*1.44; vQ=vec3(position.x*uStep1,position.y,position.x/${f(POINTS - 1)}); gl_Position=projectionMatrix*modelViewMatrix*(uFree*vec4(P,1.)); }`
export const WAY_FRAG = BASE + `
varying vec3 vQ; uniform float uOpen,uWay,uLong1;
void main(){ float n=texture2D(uNoise,vec2(vQ.x*.047-uWay*.009,vQ.y*.20-uT*.035)).x,m=texture2D(uNoise,vec2(vQ.x*.29,vQ.y*.10-uT*.06)).y,line=exp(-vQ.y*vQ.y*900.),veil=exp(-vQ.y*3.6)*(1.-vQ.y)*n*m;
  float on=smoothstep(0.,.25,uOpen*1.3-(1.-vQ.z)); gl_FragColor=vec4((vec3(1.15,.60,.19)*line*.62+vec3(.80,.34,.08)*veil*1.15)*on*uOpenP,1.); }`

// --- the clapper: dark polished metal, in which the bell below and around it is mirrored ---
export const CLAP_VERT = BASE + `
uniform mat4 uClap; varying vec3 vP,vN,vQ;
void main(){ vec4 q=uClap*vec4(position,1.); vP=q.xyz; vN=mat3(uClap)*normal; vQ=position; gl_Position=projectionMatrix*modelViewMatrix*q; }`
export const CLAP_FRAG = COMMON + `
varying vec3 vP,vN,vQ; uniform float uLong,uMotionFade;
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); vec4 n=texture2D(uNoise,vec2(atan(vQ.z,vQ.x)/TAU*2.,vQ.y*.05)),m=texture2D(uNoise,vec2(atan(vQ.z,vQ.x)/TAU*5.,vQ.y*.21));
  N=normalize(N+(vec3(n.x,n.y,n.z)-.5)*.025+(vec3(m.x,m.y,m.z)-.5)*.018); vec3 R=reflect(-V,N); float e=asin(clamp(R.y,-1.,1.)),f=.35+.65*pow(clamp(1.-dot(N,V),0.,1.),3.);
  // what the metal sees: the pale mouth below, the ledges as bright lines round it, the dark crown above
  vec3 cold=vec3(.10,.26,.40),warm=vec3(.95,.46,.13); float go=uGold*step(.0001,uRing[0].w)*smoothstep(.1,1.2,uRing[0].z),line=0.; float ra=atan(R.z,R.x); for(int i=0;i<2;i++){ float h=.06+float(i)*.46,q=(e-h)/.022; line+=exp(-q*q)*(.8-.2*float(i));
    float w=texture2D(uNoise,vec2(ra*.9+uT*.006*(i==1?1.:-1.),float(i)*.37)).x; line+=smoothstep(.50,.62,w)*smoothstep(h,h+.02,e)*down(h+.06+.2*w,h+.02+.1*w,e)*.5*go; } // the ledges, and who goes on them
  vec3 env=mix(cold,vec3(.07,.10,.24),uWarm*.8)*down(-.45,-1.5,e)*mix(.55,.26,go)+cold*.16*smoothstep(-.9,.1,e)*down(1.2,.1,e)+warm*go*.03*smoothstep(-.7,.1,e)*down(.8,.0,e)+mix(cold*.55,warm*.42,go)*line;
  vec3 ll=uLamp-vP; float ld=length(ll); env+=vec3(3.,1.5,.55)*uLampI*(1.-.85*go)*(pow(max(dot(R,ll/ld),0.),26.)*.9+pow(max(dot(R,ll/ld),0.),5.)*.10)/(1.+ld*ld*.004);
  vec3 tint=mix(vec3(.62,.50,.42),vec3(1.),f); vec3 col=env*tint*(.55+.6*f)+vec3(.010,.011,.014);
  // the worn place, bare and bright from ten thousand strokes
  float w=down(2.9,.5,length((vQ-vec3(-3.1,-uLong,0.))*vec3(.6,1.,1.))+(m.x-.5)*.9); vec3 L=normalize(vec3(0.,-34.,0.)-vP); col=mix(col,vec3(.62,.34,.16)*(below(vP,N)*2.2+lampOn(vP,N)*1.2*(1.-.85*go)+warm*go*.06*max(dot(N,L),0.)),w*.8);
  col+=vec3(1.,.6,.25)*ring(vP)*.12*f; gl_FragColor=vec4(mix(air(col,vP),vec3(.009,.014,.021),uMotionFade),1.); }`

// --- dust: what falls off as patina, and what the low notes lay out in rings ---
export const DUST_VERT = BASE + `
attribute vec4 aSeed; uniform float uAge,uRings,uPx; varying vec3 vC;
void main(){ float a=position.x,y=position.y,own=aSeed.x; vec3 p;
  if(aSeed.w<.5){ // patina: it leaves the wall behind the first ring, drifts inward, sinks slower and slower, and hangs
    float R=position.z; vec3 q=vec3(cos(a)*R,y,sin(a)*R); vec2 rd=vec2(turnTo(a-uRing[0].x)*(R*.9+1.),y-uRing[0].y); float s=max(uAge-length(rd)/${f(SPEED)}-own*.7,0.),go=1.-exp(-s*.55); R-=go*(2.5+11.*aSeed.y*aSeed.y)+.3; y-=go*(2.+9.*own)+s*.10; a+=sin(own*40.+s*.22)*.10*go; p=vec3(cos(a)*R,y+.4*sin(s*.5+own*30.),sin(a)*R);
    vC=mix(vec3(.10,.34,.62),vec3(.10,.55,.52),aSeed.z)*smoothstep(0.,.35,s)*(.55+1.2*exp(-s*.30))*1.25;
  } else { // standing waves: loose in the quiet, drawn into thin rings when the deep notes sound
    float R=position.z,k=uRings,node=aSeed.y; a+=uT*.018*(node>.5?1.:-1.); y+=mix(aSeed.z*6.5,sin(a*8.)*sin(uT*1.7+node)*.55*k+aSeed.z*.22,k)+.5*sin(uT*.2+own*40.)*(1.-k); R+=mix((own-.5)*9.,(own-.5)*.35,k); p=vec3(cos(a)*R,y,sin(a)*R);
    vC=mix(vec3(.10,.26,.42)*.16,mix(vec3(.16,.42,.72),vec3(.85,.52,.24),uWarm*.25)*mix(.42,1.,uGold),k);
  }
  vC+=vec3(1.2,.6,.2)*uLampI*.5/(1.+dot(uLamp-p,uLamp-p)*.25); vC*=uOpenP;
  vec4 m=modelViewMatrix*vec4(p,1.); float d=max(-m.z,.1); float s=uPx*(.06+.12*aSeed.x*aSeed.x)*(aSeed.w<.5?1.5:1.)/d*315.; gl_PointSize=clamp(s,1.6,9.); vC*=min(1.,s/1.6)*smoothstep(1.8,5.4,d); gl_Position=projectionMatrix*m; }`
export const DUST_FRAG = `precision highp float; varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float k=max(1.-dot(q,q),0.); gl_FragColor=vec4(vC*k*k,1.); }`
export const GLOW_VERT = BASE + `
uniform float uSize; varying vec2 vQ; void main(){ vec4 m=modelViewMatrix*vec4(uLamp,1.); m.xy+=position.xy*uSize; m.z+=.54; vQ=position.xy; gl_Position=projectionMatrix*m; }`
export const GLOW_FRAG = BASE + `
varying vec2 vQ; void main(){ float r=length(vQ),e=max(1.-r,0.); e*=e; gl_FragColor=vec4((vec3(3.4,2.1,.95)*exp(-r*r*900.)+vec3(1.1,.50,.15)*exp(-r*r*60.)*.55+vec3(.5,.20,.06)*exp(-r*5.)*.30)*e*uLampI*uOpenP,1.); }`
