// The light in the shell: pearl, lamplight, night.
import {B, D, LEAN} from "./night-shell-form.js"
import {SPOT} from "./night-shell-lives.js"
const f = x => x.toFixed(5)
const COMMON = `uniform float uRun,uWave,uWaveLight,uLow;
float lampOf(float i){ float d=abs(i); return smoothstep(0.,7.,uRun-d); }
float waveOf(float i){ float d=i-uWave; return uWaveLight*exp(-d*d*(d>0.?.30:.035)); }`
export const SHELL_VERT = `${COMMON}
attribute vec3 info; attribute vec4 place; // place: angle, size, number, chance
varying vec3 vP,vN,vInfo,vLamp; varying vec4 vRoom; // vRoom: size, number, lamp, wave
void main(){ float c=cos(place.x),s=sin(place.x); mat2 R=mat2(c,s,-s,c); vec3 p=position; p.xy=R*p.xy; p*=place.y; vP=p; vN=vec3(R*normal.xy,normal.z); vInfo=info;
 float hall=place.z>.5?2.3-place.z:0.,a=place.x+hall*${f(D)}+${f(D*.30)},k=place.y*exp(hall*${f(B*D)}); // the great room at the mouth has one lamp
 vLamp=vec3(cos(a)*.87,sin(a)*.87,-.13)*k; float here=place.z+info.y*(info.x<.5?1.:0.);
 vRoom=vec4(k,here,lampOf(place.z>.5?2.3:place.z)*(place.z>.5?.8:.35+.65*smoothstep(-28.,-12.,place.z)),waveOf(here));
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const SHELL_FRAG = `precision highp float;
uniform vec3 uEye,uCandle,uKey; uniform float uCandleLight,uKeyLight,uThin,uHeart,uNight,uFar,uSlide;
varying vec3 vP,vN,vInfo,vLamp; varying vec4 vRoom;
vec3 film(float t){ vec3 c=.5+.5*cos(6.2832*(t+vec3(0.,.40,.66))); return mix(vec3(.68,.81,.84),vec3(1.02,1.,.98),c); }
void main(){
 vec3 V=normalize(uEye-vP),N=normalize(vN); if(dot(N,V)<0.)N=-N;
 if(vInfo.x<.5){ vec3 T=normalize(vec3(-vP.y,vP.x,0.)+1e-5); float g=vRoom.y*6.2832+.35*sin(vInfo.z*9.); N=normalize(N+T*(.030*cos(g*9.)*(1.-.7*uFar)+.045*cos(g*3.)+.02*cos(g*23.)*(1.-uFar))); }
 float S=vRoom.x,kind=vInfo.x; bool back=kind<.5,sept=kind>.5&&kind<1.5,edge=kind>1.5&&kind<2.9,stair=kind>2.9;
 float shade=1.; if(back){ float f=vInfo.z; shade=mix(.6,1.,smoothstep(0.,.16,f))*mix(.5,1.,smoothstep(0.,.14,1.-f)); }
 if(stair)shade=mix(.55,1.,vInfo.y);
 float thick=uSlide+.13*sin(vP.x*.31/S*10.+vP.z*2.1/S*3.)+.05*vRoom.y;
 vec3 P[4],C[4]; float F[4],face=dot(N,V);
 P[0]=uCandle; C[0]=vec3(1.,.66,.38)*uCandleLight*1.5; F[0]=2.7;
 P[1]=vLamp; C[1]=(vec3(1.,.52,.19)*2.3*vRoom.z+vec3(1.,.72,.46)*1.3*vRoom.w); F[1]=.125*S;
 P[2]=vP+uKey*50.; C[2]=vec3(.60,.78,1.)*uKeyLight; F[2]=1e4;
 P[3]=vec3(0.,0.,.3); C[3]=vec3(1.,.90,.74)*uHeart*.8; F[3]=.75;
 vec3 ground=stair?vec3(.66,.62,.62):vec3(.74,.75,.82),sum=ground*vec3(.012,.018,.044)*(.5+uNight)*shade;
 for(int i=0;i<4;i++){ vec3 L=P[i]-vP; float d=length(L)+1e-4; L/=d; float x=d/F[i],a=1./(1.+x*x),nl=dot(N,L),h=max(dot(N,normalize(L+V)),0.); if(i==2)a=1.;
  float dif=max(nl*.85+.15,0.),through=max(-nl*.7+.3,0.)*uThin*(sept?1.1:0.);
  vec3 hue=film((1.-h)*(i==0?7.:2.6)+(sept?2.*(1.-face)+.5*vInfo.z:1.1*(1.-face))+thick),pure=mix(C[i],vec3(.98,.96,.94)*dot(C[i],vec3(.3,.5,.2)),.72); hue=hue*hue*hue;
  sum+=shade*(C[i]*a*ground*(dif*(i==2?.10:i==0?.34:.5)+through)+pure*(i==2?(sept?.36:.34):sqrt(a)*a*1.2)*hue*pow(max(h,0.),i==2?9.:4.)*(stair?.1:1.)+pure*a*pow(max(h,0.),90.)*.4*(stair||i==2?0.:1.)); }
 sum*=1.+(edge?.25:.5)*vRoom.w;
 if(edge)sum+=vec3(.90,.93,1.)*film(.45*N.x+.4*N.y+.085*vRoom.y)*(.02+1.1*uKeyLight)*(.12+.95*max(dot(N,uKey),0.));
 if(stair)sum=mix(sum,vec3(.50,.33,.17)*vRoom.z*(.62+.38*smoothstep(.0,.9,vInfo.y+step(3.3,kind))),uFar*.8);
 gl_FragColor=vec4(sum,1.); }`
export const SKY_VERT = `varying vec2 v; uniform float uAspect; void main(){ v=position.xy*vec2(uAspect,1.); gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_FRAG = `precision highp float; varying vec2 v; uniform float uRoll,uFar,uTime; uniform vec2 uMiddle;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ float c=cos(uRoll),s=sin(uRoll); vec2 p=mat2(c,-s,s,c)*(v-uMiddle); vec3 col=vec3(.003,.005,.016)+vec3(.008,.017,.050)*exp(-dot(v-uMiddle,v-uMiddle)*1.6)*(.3+.7*uFar);
 for(int i=0;i<2;i++){ vec2 g=p*(i==0?15.:26.)+float(i)*7.3,id=floor(g); float h=hash(id); vec2 o=vec2(hash(id+3.1),hash(id+8.7))*.7+.15; float d=length(fract(g)-o); col+=uFar*step(.86,h)*(i==0?.9:.5)*vec3(.7,.82,1.)*(1.-smoothstep(.0,.09,d))*(.4+.6*sin(uTime*.7+h*90.)*sin(uTime*.7+h*90.))*fract(h*37.); }
 gl_FragColor=vec4(col,1.); }`
export const GLOW_VERT = `${COMMON}
attribute vec4 place,spot; uniform vec3 uCandle; uniform float uCandleLight,uHeart,uClimb,uHome,uTime,uFar; varying vec2 v; varying vec3 vC;
#define D ${f(D)}
#define BB ${f(B)}
 // spot: where in the chamber, how large; place.w: 0 lamp, 1 candle, 2 the middle
void main(){ float c=cos(place.x),s=sin(place.x); vec3 p=vec3(mat2(c,s,-s,c)*spot.xy,spot.z)*place.y; float r=spot.w*place.y; vC=vec3(1.,.50,.16)*(.55*lampOf(place.z)+1.0*waveOf(place.z));
 if(place.w>1.8){p=vec3(0.,0.,.05);r=spot.w;vC=vec3(1.,.82,.62)*uHeart;} else if(place.w>.5&&place.w<1.2){p=uCandle+vec3(0.,0.,mix(-.22,.5,uFar));r=spot.w*(1.+1.3*uFar);vC=vec3(1.,.57,.22)*uCandleLight*(.8+.7*uFar);}
 else if(place.w>1.2){ float i=mod(place.z-uClimb+32.,46.)-32.,far=max(i-4.6,0.),a=uHome+i*D,k=10.*exp(BB*i*D); p=vec3(vec2(cos(a),sin(a))*(.945+.16*far*(spot.x-.5)),-.09-.25*far*(spot.y-.5))*k; r=spot.w*(.35+.065*k); vC=vec3(1.,.66,.30)*smoothstep(0.,7.,uRun-abs(i))*(.9+.5*sin(spot.z*40.+uTime*2.))*smoothstep(-32.,-26.,i)*(1.-smoothstep(9.,14.,i)); }
 v=position.xy; vec4 e=viewMatrix*vec4(p,1.); e.xy+=position.xy*r; gl_Position=projectionMatrix*e; }`
export const GLOW_FRAG = `precision highp float; varying vec2 v; varying vec3 vC; void main(){ float d=dot(v,v); if(d>1.)discard; float k=1.-d; gl_FragColor=vec4(vC*(.03*k*k+.17*k*k*exp(-d*10.)+4.5*exp(-d*300.)),0.); }`
const LIT = `vec3 lit(vec3 tint,vec3 N,vec3 V,vec3 to,vec3 light,float reach){ float d=length(to)+1e-4,x=d/reach,nl=max(dot(N,to/d)*.8+.2,0.); float rim=max(1.-abs(dot(N,V)),0.); rim*=rim*rim; return tint*(light*nl/(1.+x*x)+vec3(.035,.050,.10))+rim*(light*.16/(1.+x*x)+vec3(.012,.018,.04)); }`
export const MAN_VERT = `uniform vec3 uMan; uniform vec2 uUp; uniform float uWalk; attribute vec3 tint; varying vec3 vP,vN,vT;
void main(){ vec3 p=position,n=normal; float low=1.-smoothstep(.05,.55,p.y),step1=sin(uWalk); p.x+=low*.035*step1*(p.z>0.?1.:-1.)*smoothstep(.02,.06,abs(p.z))-low*.02; p.x+=.03*(p.y-.3); p.y+=.014*abs(step1);
 vec2 r=vec2(uUp.y,-uUp.x); p.x=-p.x; n.x=-n.x; vP=uMan+vec3(r*p.x+uUp*p.y,p.z)*.50; vN=vec3(r*n.x+uUp*n.y,n.z); vT=tint; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const MAN_FRAG = `precision highp float; uniform vec3 uCandle,uEye; uniform float uCandleLight; varying vec3 vP,vN,vT; ${LIT}
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); if(dot(N,V)<0.)N=-N; if(vT.r>1.5){gl_FragColor=vec4(vec3(7.,4.8,2.4)*uCandleLight,1.);return;} gl_FragColor=vec4(lit(vT,N,V,uCandle-vP,vec3(1.,.62,.32)*uCandleLight*1.1,.26),1.); }`
export const ROOM_VERT = `${COMMON}
attribute vec3 tint; attribute vec4 place; uniform float uTime; varying vec3 vP,vN,vT,vL; varying vec2 vRoom;
void main(){ float a=place.x+${f(SPOT[0])},c=cos(a),s=sin(a),lean=${f(-Math.atan(B))},k=place.y; vec2 up=-vec2(c,s)*cos(lean)+vec2(s,-c)*sin(lean),r=vec2(up.y,-up.x);
 vec3 p=position; p.x-=.42*p.y; p.y+=.55*position.x*position.x; p.x+=.05*p.y*sin(uTime*.9+place.z*2.)*smoothstep(.05,.2,p.y); float big=place.z>1.?1.75:1.12,q=k*exp(${f(B)}*${f(SPOT[0])});
 vP=vec3(vec2(c,s)*${f(SPOT[1])}*q,${f(SPOT[2])}*k)+vec3(r*p.x+up*p.y,p.z)*q*big; vN=vec3(r*normal.x+up*normal.y,normal.z); vT=tint; vL=vec3(vec2(c,s)*(.985-.075*big)*q,-.215*k); vRoom=vec2(lampOf(place.z)*1.3+waveOf(place.z),k);
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const ROOM_FRAG = `precision highp float; uniform vec3 uEye,uKey; uniform float uKeyLight; varying vec3 vP,vN,vT,vL; varying vec2 vRoom; ${LIT}
void main(){ vec3 N=normalize(vN); gl_FragColor=vec4(lit(vT,N,normalize(uEye-vP),vL-vP,vec3(1.,.62,.30)*vRoom.x*1.8,.15*vRoom.y)+vT*vec3(.62,.80,1.)*(.40*max(dot(N,uKey),0.)+.06)*uKeyLight*1.6,1.); }`
