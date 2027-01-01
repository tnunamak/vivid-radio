// The light in the shell: pearl, lamplight, night.
import {B, D, LEAN, SIZE, TALL} from "./night-shell-form.js"
import {HER} from "./night-her.js"
import {SPOT} from "./night-shell-lives.js"
const f = x => x.toFixed(5)
const COMMON = `uniform float uRun,uWave,uWaveLight,uLow;
float lampOf(float i){ float d=abs(i-4.); return smoothstep(0.,7.,uRun-d); }
float waveOf(float i){ float d=i-uWave; return uWaveLight*exp(-d*d*(d>0.?.30:.035)); }`
export const SHELL_VERT = `${COMMON}
attribute vec3 info; attribute vec4 place; // place: angle, size, number, which half: 1 the one that stays, -1 the one that draws back
varying vec3 vP,vN,vInfo,vLamp; varying vec4 vRoom; varying float vHalf; // vRoom: size, number, lamp, wave
void main(){ float c=cos(place.x),s=sin(place.x); mat2 R=mat2(c,s,-s,c); vec3 p=position; p.xy=R*p.xy; p*=place.y; p.z*=place.w; vP=p; vN=vec3(R*normal.xy,normal.z*place.w); vInfo=info; vHalf=place.w;
 float hall=place.z>.5?2.3-place.z:0.,a=place.x+hall*${f(D)}+${f(D*.30)},k=place.y*exp(hall*${f(B*D)}); // the great room at the mouth has one lamp
 vLamp=vec3(cos(a)*.87,sin(a)*.87,-.13)*k; float here=place.z+info.y*(info.x<.5?1.:info.x>2.6&&info.x<2.8?1.4:0.); // the lip too goes from its upper end to its lower

 vRoom=vec4(k,here,lampOf(place.z>.5?2.3:place.z)*(place.z>.5?.8:.35+.65*smoothstep(-28.,-12.,place.z)),waveOf(here));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`
export const SHELL_FRAG = `precision highp float;
uniform vec3 uEye,uCandle,uKey; uniform float uCandleLight,uReach,uKeyLight,uOutLight,uThin,uHeart,uNight,uFar,uSlide,uCut,uRing,uRingLight,uWarm;
varying vec3 vP,vN,vInfo,vLamp; varying vec4 vRoom; varying float vHalf;
// .5+.5*cos(2 pi t), to one part in a hundred and much cheaper: the pearl asks for it a dozen times at every point
${HER}vec3 swell(vec3 t){ vec3 x=abs(fract(t)*2.-1.); return x*x*(3.-2.*x); }
vec3 film(float t){ return mix(vec3(.68,.81,.84),vec3(1.02,1.,.98),swell(t+vec3(0.,.40,.66))); }
// From the sea: dusky, with the flames that a nautilus wears, and behind its wall, here and there, a light
void outside(vec3 N,vec3 V,float seam){
 float i=vRoom.y,f=vInfo.z,g=i*6.2832,edge=1.-max(dot(N,V),0.); vec3 T=normalize(vec3(-vP.y,vP.x,0.)+1e-5); N=normalize(N+T*(.05*cos(g*3.+.7*sin(f*9.))+.035*cos(g*9.)));
 float flame=sin(g*.5+2.2*sin(f*3.1416)+.5*sin(f*17.+i)),stripe=smoothstep(.05,.5,flame)*smoothstep(.02,.35,f)*(1.-smoothstep(1.,4.5,i)*.75);
 vec3 skin=mix(vec3(.30,.33,.44),vec3(.17,.085,.10),stripe); float key=max(dot(N,uKey),0.),crease=.35+.65*smoothstep(0.,.28,1.-f);
 vec3 c=skin*(vec3(.55,.72,1.)*(.10+.95*key)*uOutLight+vec3(.012,.018,.045))*crease+film(edge*1.3+.06*i+uSlide)*vec3(.55,.62,.85)*edge*edge*edge*.55*uOutLight;
 float room=(fract(i)-.38)/.26,warm=exp(-room*room-pow(max(abs(f-.22)/.13,0.),2.))*(.55+.45*sin(floor(i)*2.4))*(1.-smoothstep(1.,2.,i)); c+=vec3(1.,.50,.18)*warm*.34*uOutLight*(1.-.5*stripe);
 c+=her(vP,N)*(skin*1.6+.05); gl_FragColor=vec4(c+vec3(1.,.90,.80)*seam*.9,1.); }
void main(){
 // the nearer half draws back along the lines in which it has grown, from the mouth to the middle; where it has gone, the cut is to be seen
 float gone=vRoom.y-uCut; if(vHalf<0.?gone>0.:vInfo.x>1.5&&vInfo.x<2.6&&gone<0.)discard; // the cut
 float seam=vHalf<0.?exp(-gone*gone*900.)*(1.-smoothstep(3.,6.4,uCut))*.5*smoothstep(10.,22.,distance(uEye,vP)):0.; // next to us it goes by dark
 vec3 V=normalize(uEye-vP),N=normalize(vN); if(vInfo.x<.5&&gl_FrontFacing==(vHalf<0.)){ outside(-N,V,seam); return; } if(dot(N,V)<0.)N=-N;
 if(vInfo.x<.5){ vec3 T=normalize(vec3(-vP.y,vP.x,0.)+1e-5); vec3 g=swell((vRoom.y+.0557*sin(vInfo.z*9.))*vec3(9.,3.,23.))*2.-1.; N=normalize(N+T*(.030*g.x*(1.-.7*uFar)*(1.-.8*uWarm)+.045*g.y*(1.-.5*uWarm)+.008*g.z*(1.-uFar))); }
 float S=vRoom.x,kind=vInfo.x; bool back=kind<.5,sept=kind>.5&&kind<1.5,edge=kind>1.5&&kind<2.9,stair=kind>2.9;
 float shade=1.; if(back){ float f=vInfo.z; shade=mix(.6,1.,smoothstep(0.,.16,f))*mix(.5,1.,smoothstep(0.,.14,1.-f)); }
 if(stair)shade=mix(.55,1.,vInfo.y);
 float low=back?smoothstep(.05,.42,vInfo.z):1.,calm=mix(mix(.16,1.,low),1.,uFar); float thick=uSlide+.13*sin(vP.x*.31/S*10.+vP.z*2.1/S*3.)+.05*vRoom.y;
 vec3 P[4],C[4]; float F[4],face=dot(N,V);
 P[0]=uCandle; C[0]=vec3(1.,.66,.38)*uCandleLight*1.5; F[0]=uReach;
 P[1]=vLamp; C[1]=(vec3(1.,.52,.19)*2.3*vRoom.z+vec3(1.,.72,.46)*1.3*vRoom.w); F[1]=.125*S;
 C[2]=vec3(.60,.78,1.)*uKeyLight;
 P[3]=vec3(0.,0.,.6); C[3]=vec3(1.,.90,.74)*uHeart*.8; F[3]=1.5;
 vec3 ground=stair?vec3(.66,.62,.62):vec3(.74,.75,.82),sum=ground*vec3(.012,.018,.044)*(.5+uNight)*shade;
 for(int i=0;i<4;i++){ vec3 L=uKey; float a=1.; if(i!=2){ L=P[i]-vP; float d=length(L)+1e-4,x=d/F[i]; L/=d; a=1./(1.+x*x); }
  float nl=dot(N,L),h=max((nl+face)*inversesqrt(2.0001+2.*dot(L,V)),0.),h2=h*h,h4=h2*h2,h8=h4*h4,h16=h8*h8,h64=h16*h16; h64*=h64; // h: how near the mirror is, and its powers
  float dif=max(nl*.85+.15,0.),through=max(-nl*.7+.3,0.)*uThin*(sept?1.1:0.);
  vec3 hue=film((1.-h)*(i==0?7.:2.6)+(sept?2.*(1.-face)+.5*vInfo.z:1.1*(1.-face))+thick),pure=mix(C[i],vec3(.98,.96,.94)*dot(C[i],vec3(.3,.5,.2)),i==0?.72-.5*uWarm:.72); hue=hue*hue*hue; if(i==0)hue=mix(hue,vec3(.62),.55*uWarm);
  float shine=i==0?calm*(1.-.55*uWarm):1.; sum+=shade*(C[i]*a*ground*mix(.55,1.,shine)*(dif*(i==2?.10:i==0?.34:.5)+through)+shine*pure*(i==2?(sept?.36:.34):sqrt(a)*a*1.2)*hue*(i==2?h8*h:h4)*(stair?.1:1.)+shine*pure*a*h64*h16*h8*h2*.4*(stair||i==2?0.:1.)); }
 sum*=1.+(edge?.25:.5)*vRoom.w;
 { vec3 hers=her(vP,N); sum+=hers*ground*shade*mix(.42,.25,uFar); if(!stair&&uRingLight>0.){ float r=length(uHerAt.xyz-vP)/max(uHerAt.w,.1),w=r*.55-uRing; vec3 c=film(r*.16-uRing*.35); sum+=c*c*uRingLight*exp(-w*w*1.3)*shade*(.25+.75*face)/(1.+r*.10); } }
 if(edge)sum=sum*(.08+.92*smoothstep(.03,.34,max(uKeyLight,uOutLight*.6)))+vec3(.90,.93,1.)*film(.45*N.x+.4*N.y+.085*vRoom.y)*(.02+.85*max(uKeyLight,uOutLight*.36))*(.12+.95*max(dot(N,uKey),0.)); sum+=vec3(1.,.90,.80)*seam*.9;
 if(stair)sum=mix(sum,vec3(.50,.33,.17)*vRoom.z*(.62+.38*smoothstep(.0,.9,vInfo.y+step(3.3,kind))),uFar*.8);
 gl_FragColor=vec4(sum,1.); }`
/** The same once it stands open and nothing of it has to be left out any more: without `discard` what lies behind a nearer wall is not lit for nothing. */
export const OPEN_FRAG = SHELL_FRAG.replace(/ if[^\n]*discard; \/\/ the cut/, "")
export const SKY_VERT = `varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_FRAG = `precision highp float; varying vec2 v; uniform mat3 uRay; uniform vec3 uEye; uniform float uFar,uTime,uOpen;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 d=normalize(uRay*vec3(v,1.)); float near=1.-dot(d,-normalize(uEye)); vec3 col=vec3(.003,.005,.016)+vec3(.008,.017,.050)*exp(-near*9.)*(.3+.7*uFar); vec2 p=d.xy/max(-d.z,.25)*2.2;
 for(int i=0;i<2;i++){ vec2 g=p*(i==0?15.:26.)+float(i)*7.3,id=floor(g); float h=hash(id); vec2 o=vec2(hash(id+3.1),hash(id+8.7))*.7+.15; float r=length(fract(g)-o),tw=sin(uTime*.7+h*90.); col+=step(.86,h)*(i==0?.9:.5)*vec3(.7,.82,1.)*(1.-smoothstep(.0,.09,r))*(.4+.6*tw*tw)*fract(h*37.); }
 gl_FragColor=vec4(col,1.)*uOpen; }`
export const GLOW_VERT = `${COMMON}
attribute vec4 place,spot; uniform vec3 uCandle; uniform float uCandleLight,uHeart,uClimb,uHome,uTime,uFar,uOpen; varying vec2 v; varying vec3 vC;
#define D ${f(D)}
#define BB ${f(B)}
 // spot: where in the chamber, how large; place.w: 0 lamp, 1 candle, 2 the middle
void main(){ float c=cos(place.x),s=sin(place.x); vec3 p=vec3(mat2(c,s,-s,c)*spot.xy,spot.z)*place.y; float r=spot.w*place.y; vC=vec3(1.,.50,.16)*(.55*lampOf(place.z)+1.0*waveOf(place.z));
 if(place.w>1.8){p=vec3(0.,0.,.1);r=spot.w;vC=vec3(1.,.82,.62)*uHeart;} else if(place.w>.5&&place.w<1.2){p=uCandle+vec3(0.,0.,mix(-.45,1.,smoothstep(.8,1.,uFar)));r=spot.w*(1.+1.3*uFar);vC=vec3(1.,.57,.22)*uCandleLight*(.8+.7*uFar);}
 else if(place.w>1.2){ float i=mod(place.z-uClimb+32.,46.)-32.,far=max(i-4.6,0.),a=uHome+i*D,k=${f(SIZE)}*exp(BB*i*D); p=vec3(vec2(cos(a),sin(a))*(.945+.16*far*(spot.x-.5)),-.09-.25*far*(spot.y-.5))*k; r=spot.w*(.35+.0325*k); vC=vec3(1.,.66,.30)*smoothstep(0.,7.,uRun-abs(i))*(.9+.5*sin(spot.z*40.+uTime*2.))*smoothstep(-32.,-26.,i)*(1.-smoothstep(9.,14.,i))*mix(1.-smoothstep(4.6,5.6,i),1.,uOpen); } // among the sea they do not fly beyond the mouth
 v=position.xy; vec4 e=modelViewMatrix*vec4(p,1.); e.xy+=position.xy*r; gl_Position=projectionMatrix*e; }`
export const GLOW_FRAG = `precision highp float; varying vec2 v; varying vec3 vC; void main(){ float d=dot(v,v); if(d>1.)discard; float k=1.-d; gl_FragColor=vec4(vC*(.03*k*k+.17*k*k*exp(-d*10.)+4.5*exp(-d*300.)),0.); }`
const LIT = `vec3 lit(vec3 tint,vec3 N,vec3 V,vec3 to,vec3 light,float reach){ float d=length(to)+1e-4,x=d/reach,nl=max(dot(N,to/d)*.8+.2,0.); float rim=max(1.-abs(dot(N,V)),0.); rim*=rim*rim; return tint*(light*nl/(1.+x*x)+vec3(.035,.050,.10))+rim*(light*.16/(1.+x*x)+vec3(.012,.018,.04)); }`
export const MAN_VERT = `uniform vec3 uMan; uniform vec2 uUp; uniform float uWalk; attribute vec3 tint; varying vec3 vP,vN,vT;
void main(){ vec3 p=position,n=normal; float low=1.-smoothstep(.05,.55,p.y),step1=sin(uWalk); p.x+=low*.035*step1*(p.z>0.?1.:-1.)*smoothstep(.02,.06,abs(p.z))-low*.02; p.x+=.03*(p.y-.3); p.y+=.014*abs(step1);
 vec2 r=vec2(uUp.y,-uUp.x); p.x=-p.x; n.x=-n.x; vP=uMan+vec3(r*p.x+uUp*p.y,p.z)*${f(TALL)}; vN=vec3(r*n.x+uUp*n.y,n.z); vT=tint; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`
export const MAN_FRAG = `precision highp float; uniform vec3 uCandle,uEye; uniform float uCandleLight; varying vec3 vP,vN,vT; ${LIT}
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); if(dot(N,V)<0.)N=-N; if(vT.r>1.5){gl_FragColor=vec4(vec3(7.,4.8,2.4)*uCandleLight,1.);return;} gl_FragColor=vec4(lit(vT,N,V,uCandle-vP,vec3(1.,.62,.32)*uCandleLight*1.1,.60),1.); }`
export const ROOM_VERT = `${COMMON}
attribute vec3 tint; attribute vec4 place; uniform float uTime; varying vec3 vP,vN,vT,vL; varying vec2 vRoom;
void main(){ float a=place.x+${f(SPOT[0])},c=cos(a),s=sin(a),lean=${f(-Math.atan(B))},k=place.y; vec2 up=-vec2(c,s)*cos(lean)+vec2(s,-c)*sin(lean),r=vec2(up.y,-up.x);
 vec3 p=position; p.x-=.42*p.y; p.y+=.55*position.x*position.x; p.x+=.05*p.y*sin(uTime*.9+place.z*2.)*smoothstep(.05,.2,p.y); float big=place.z>1.?1.75:1.12,q=k*exp(${f(B)}*${f(SPOT[0])});
 vP=vec3(vec2(c,s)*${f(SPOT[1])}*q,${f(SPOT[2])}*k)+vec3(r*p.x+up*p.y,p.z)*q*big*smoothstep(0.,.9,lampOf(place.z)); vN=vec3(r*normal.x+up*normal.y,normal.z); vT=tint; vL=vec3(vec2(c,s)*(.985-.075*big)*q,-.215*k); vRoom=vec2(lampOf(place.z)*1.3+waveOf(place.z),k);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`
export const ROOM_FRAG = `precision highp float; uniform vec3 uEye,uKey; uniform float uKeyLight; varying vec3 vP,vN,vT,vL; varying vec2 vRoom; ${LIT}
void main(){ vec3 N=normalize(vN); gl_FragColor=vec4(lit(vT,N,normalize(uEye-vP),vL-vP,vec3(1.,.62,.30)*vRoom.x*1.8,.15*vRoom.y)+vT*vec3(.62,.80,1.)*(.40*max(dot(N,uKey),0.)+.06)*uKeyLight*1.6,1.); }`
