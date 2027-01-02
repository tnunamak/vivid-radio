// The light inside the cello. One evening sun stands behind the belly and moves with it: closed, it falls through the two f-holes to the floor; open, it shines through them towards us.
import {F_BOX, F_FAR, F_MID, F_SIDE, HIGH, LONG, NEAR, SHELL_X, TAIL, TILT} from "./night-cello-body.js"
import {HER} from "./night-her.js"
const n = v => v < 0 ? `(${v.toFixed(4)})` : v.toFixed(4)
const COMMON = HER + `
uniform float uT,uLow,uKick,uEve,uLift,uOpen,uFlood,uBow,uSeed,uDust,uShape,uOwnSea,uSeaOpen,uOut; uniform vec3 uCam,uStar; uniform vec4 uMode; uniform mat4 uLidInv; uniform sampler2D uF;
const float HIGH=${n(HIGH)}; const vec3 SUN=vec3(.10,-1.,-.66);
float hash(vec2 p){p=fract(p*vec2(.1031,.1030)+uSeed*.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
uniform sampler2D uN; float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uN,(i+f+.5)/64.).r;} // the lots lie in a small picture: reckoned, they were the most of each shader
float hole(vec2 p){vec2 q=vec2(${n(F_SIDE)}-abs(p.x),p.y-${n(F_MID)});q=vec2(q.x*.990-q.y*.139,q.x*.139+q.y*.990);return (texture2D(uF,q/vec2(${n(F_BOX[0])},${n(F_BOX[1])})+.5).r*2.-1.)*${n(F_FAR)};}
float bow(vec2 p){float c=(p.y-${n(F_MID)})*.9+p.x*.22+mix(70.,-75.,uBow);return 1.-.86*exp(-c*c/260.);}
float beam(vec3 P){vec3 q=(uLidInv*vec4(P,1.)).xyz;float h=HIGH-q.y;vec2 e=q.xz-SUN.xz*h;float s=.25+max(h,0.)*.016;return (1.-smoothstep(-s,s,hole(e)))*smoothstep(3.,9.,h)*bow(e)*clamp(.7+e.x*.07+uOpen,.2,1.2);}
float figure(vec2 p){vec2 q=vec2(p.x/30.,(p.y+48.)/52.)*1.5708;vec4 c=cos(uMode*q.x),d=cos(uMode.yxwz*q.y);return mix(c.x*d.x-c.y*d.y*.9,c.z*d.z-c.w*d.w*.9,uShape);}
`
const SKY = `
vec3 sky(vec3 d){
 float e=d.y,c=noise(vec2(d.x/(.35+abs(d.z))*3.+uT*.008,e*13.-d.x*2.)),k=noise(vec2(d.x*8.-uT*.012,e*30.+d.x*5.));
 vec3 s=mix(vec3(1.05,.40,.25),vec3(.46,.17,.30),smoothstep(.10,.40,e));s=mix(s,vec3(.060,.065,.24),smoothstep(.30,.66,e));s=mix(s,vec3(.012,.022,.085),smoothstep(.60,1.,e));
 s+=vec3(.9,.42,.18)*pow(max(dot(d,normalize(vec3(.10,.24,-1.))),0.),26.)*.55;
 return s*(.80+.34*smoothstep(.30,.85,c*.72+k*.28));}
`
const LIT = `
vec3 lit(vec3 P,vec3 N,vec3 hers){
 float shut=uEve*(1.-uOpen),haze=smoothstep(12.,100.,-P.z);
 vec3 L=vec3(.09,.045,.066)*(.7+.3*N.y)+vec3(.038,.016,.036)*haze;
 L+=vec3(2.2,.94,1.14)*beam(P)*uEve*(.42+.58*max(dot(N,normalize(-SUN)),0.));
 L+=vec3(.46,.18,.23)*shut*max(-N.y,0.)*900./(dot(P.xz-vec2(0.,-44.),P.xz-vec2(0.,-44.))+520.);
 vec3 v=uStar-P;float q=dot(v,v);L+=vec3(.83,.53,.27)*uLift*(.8+.35*uLow)*max(dot(N,v*inversesqrt(max(q,.01)))*.6+.4,0.)*350./(q+340.);
 L+=uFlood*(vec3(.15,.12,.29)*(.5+.3*N.y)+vec3(.38,.21,.27)*max(dot(N,normalize(vec3(.1,.5,.85)))*.5+.3,0.)*.42);
 return L+hers*vec3(.55,.42,.34);}
`
const MOVE = `
float lean(float z){return 1.+${n(TILT / HIGH)}*(z-${n(F_MID)});}
uniform float uWave,uWaveT,uBreathe,uSwing;
float swell(vec2 p){float r=length((p-vec2(0.,-45.))*vec2(1.25,1.));return sin(r*.20-uWaveT*4.2)*uWave*exp(-r*.010);}
`
export const PLATE_VS = `attribute vec3 aUv; varying vec3 vP,vN,vUv,vL; uniform float uTop; ` + MOVE + `
float high(vec2 p){return (uBreathe*3.2+swell(p)*3.0)*(uTop>.5?1.:-.35);}
void main(){vec3 p=position;float k=smoothstep(0.,11.,aUv.z);vec2 e=vec2(.6,0.);float h=high(p.xz);
 vec3 N=normalize(normal);if(N.y<0.)N=-N;N=normalize(vec3(N.x/N.y-(high(p.xz+e)-h)/.6*k,1.,N.z/N.y-(high(p.xz+e.yx)-h)/.6*k));
 p.y+=h*k;p.x*=1.+uSwing*.07;vL=p;vUv=aUv;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*(uTop>.5?-N:N);gl_Position=projectionMatrix*viewMatrix*w;}`
export const BELLY_FS = COMMON + SKY + LIT + `varying vec3 vP,vN,vUv,vL; uniform float uWave;
void main(){
 vec3 N=normalize(vN),V=normalize(vP-uCam);vec3 v=mat3(uLidInv)*V;float d=hole(vL.xz),px=max(fwidth(d),.02);
 // The wood is thick: what we see of the sky is where the near rim and the far rim are both open.
 float deep=hole(vL.xz+v.xz/max(v.y,.25)*.62),in0=(1.-smoothstep(-px,px,d)),in1=(1.-smoothstep(-px,px,deep))*in0;
 float x=vL.x+noise(vec2(vL.x*.10,vL.z*.03))*1.6,f=fwidth(x),line=x*(2.1+.5*noise(vec2(x*.13,3.)));
 float grain=pow(abs(.5+.5*sin(line*6.2832)),2.)*(1.-smoothstep(.16,.42,f*2.3)),broad=noise(vec2(x*.9,vL.z*.018)),silk=noise(vec2(x*1.2,vL.z*1.5));
 vec3 wood=vec3(.46,.235,.155)*(.60+.55*broad)*(1.-.30*grain)*(.93+.14*silk);
 wood*=1.-.5*exp(-vL.x*vL.x*90.)*(1.-smoothstep(.05,.3,f)); // the joint of the two halves
 wood*=.45+.55*smoothstep(0.,7.,vUv.z);
 vec3 col=wood*(lit(vP,N,her(vP,N)));
 float near=exp(-max(d,0.)*1.5),side=vL.x<0.?.3+.7*uOpen:1.1;col+=wood*vec3(1.3,.62,.42)*near*uEve*.30;
 // The cut wall of the opening, honey where the sun strikes it
 vec3 rim=mix(vec3(.30,.10,.035),vec3(1.25,.60,.22),smoothstep(-1.2,1.,d-deep*.6+.3))*(.25+.85*uEve)*bow(vL.xz)*side;
 col=mix(col,rim,in0);
 vec3 out_=mix(sky(normalize(V+vec3(0.,.07,0.))),mix(vec3(.43,.58,1.36),vec3(1.15,.38,.52),step(0.,vL.x)),.62*(1.-uOpen))*(1.15+.35*uLow+.9*uOpen);
 // The strings outside go by as slow shadows
 float s=0.;for(int i=0;i<2;i++){float a=abs(vL.x)-10.-(.3+4.2*uWave)*sin(uT*4.1+float(i)*2.4)-(vL.z+45.)*.07;s+=exp(-a*a*(3.2-float(i)));}
 col=mix(col,out_*(1.-.62*min(s,1.)*(1.-uOpen))*mix(bow(vL.xz),1.,uOpen)*(.55+.6*uEve)*(.68+.32*side),in1);
 // Opened, the evening burns along the edge
 col+=vec3(1.5,.62,.34)*uOpen*exp(-vUv.z*1.6)*.55;
 gl_FragColor=vec4(col,1.);}`
export const BACK_FS = COMMON + LIT + `varying vec3 vP,vN,vUv,vL;
void main(){
 vec3 N=normalize(vN),V=normalize(vP-uCam);vec2 p=vL.xz;float a=abs(p.x);
 float turn=noise(vec2(p.y*.16,a*.05))*7.,flame=.5+.5*sin(p.y*1.05+a*.42+turn+V.x*7.),grain=noise(vec2(p.x*5.,p.y*.25));
 vec3 wood=vec3(.41,.208,.140)*(.62+.42*flame*flame)*(.88+.22*grain);wood*=.45+.55*smoothstep(0.,7.,vUv.z);wood*=1.-.55*exp(-p.x*p.x*60.);
 vec3 light=lit(vP,N,her(vP,N));vec3 col=wood*light;
 // Dust lies where the plate does not move
 float e=.4,f=figure(p);vec2 g=vec2(figure(p+vec2(e,0.))-f,figure(p+vec2(0.,e))-f)/e;float d=abs(f)/max(length(g),.03),foot=max(length(fwidth(p)),.05);
 float sand=exp(-d*d/(.12+foot*foot*.5))+.16*exp(-d*.7);sand*=(.55+.75*hash(floor(p*7.)))*smoothstep(1.,6.,vUv.z)*uDust*(1.-uLift);
 col+=vec3(.16,.08,.12)*(.40+.60*uFlood)*pow(abs(1.-abs(dot(N,V))),2.)*(.7+.5*flame);
 col+=vec3(.88,.64,.42)*sand*(light*.65+.035);
 gl_FragColor=vec4(col,1.);}`
export const RIB_VS = `attribute vec3 aUv,aOpen,aOpenN;uniform float uRibOpen; varying vec3 vP,vN,vUv; varying float vUp; uniform float uT,uKick; ` + MOVE + `
void main(){vec3 p=position;vUp=p.y;vUv=aUv;
 if(aUv.z>2.5&&aUv.z<3.5){p=mix(p,aOpen,uRibOpen);vP=p;vN=normalize(mix(normal,aOpenN,uRibOpen));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);return;}
 if(aUv.z>9.5){ if(aUv.z>15.5&&aUv.z<16.5){float wave=sin(aUv.x*3.14159)*(.009+.065*uKick+.014*uWave);p.x+=wave*sin(uT*12.+aUv.x*18.+position.x*3.);p.z+=wave*.3*cos(uT*10.+aUv.x*13.);} vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; return; }
 float up=clamp(p.y/${n(HIGH)},0.,1.);p.x*=1.+uSwing*.07*up;p.x+=sign(p.x)*sin(p.z*.15-uWaveT*4.2)*uWave*1.1*up*smoothstep(0.,6.,abs(p.x));p.y*=mix(1.,lean(p.z),up);vP=p;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const RIB_FS = COMMON + LIT + `uniform float uRibOpen;varying vec3 vP,vN,vUv; varying float vUp;

// Behind the f: the hall as she will find it. Six beams bent to arches one behind the other, each at its own depth and narrower than the one before, so that they are seen from far off through so small a hole;
// at their end the evening in the two f, and between them one ray of light with dust in it. Only the dots in the two holes pay for it.
vec3 hall(vec3 P,vec3 V){
 vec3 c=vec3(0.),q;float left=1.,down=max(-V.z,.06);P.x+=step(P.x,${n(SHELL_X)})*${n(-2 * SHELL_X)};
 for(int i=0;i<6;i++){float k=float(i),t=(P.z-14.+k*5.)/down,px=.0022*(t+14.);q=P+V*t;
  float s=length(vec2(q.x/(4.5-.46*k),max(q.y-7.,0.)/(8.6-.80*k))),arch=smoothstep(-px,px,s-1.),low=smoothstep(px*4.,-px*4.,q.y-1.5-.42*k),a=max(arch,low);
  vec3 wood=vec3(.085,.019,.009)*(.35+.24*k)*(.65+.05*k)+vec3(1.,.40,.10)*(.07+.10*k)*exp(-max(s-1.,0.)*(4.5-.46*k)*5.);
  vec3 ground=vec3(.10,.026,.011)*(.35+.30*k)+vec3(.85,.34,.09)*exp(-abs(q.y-1.5-.42*k)*6.)*(.05+.09*k);
  c+=left*a*mix(wood,ground,low*(1.-arch));left*=1.-a;
  if(i==1||i==3){float r=q.x-.25-(q.y-8.)*.30,ray=exp(-r*r*2.6)*smoothstep(1.,4.,q.y);vec2 g=q.xy*(3.-.3*k)+vec2(.13*uT,-.10*uT+k*7.3);float lot=hash(floor(g));
   c+=left*ray*(vec3(.62,.36,.16)*.62+vec3(1.5,.95,.48)*step(.72,lot)*max(0.,1.-length(fract(g)-.5)*3.4)*(.5+.5*sin(uT*1.1+lot*300.)));}}
 float d=hole(vec2(q.x*7.2,${n(F_MID)}+(q.y-7.4)*5.2)),far=exp(-dot(q.xy-vec2(0.,6.),q.xy-vec2(0.,6.))*.075);
 return c+left*(vec3(.10,.030,.016)+vec3(.42,.145,.040)*far*(.8+.4*noise(vec2(q.x*9.,q.y*.4)))+vec3(.34,.33,.95)*(smoothstep(.5,-.5,d)+.12*exp(-max(d,0.)*.5)))*(.55+.6*uEve);}
float purfling(float e,float at){float a=max(.045,fwidth(e)*.7);return (1.-smoothstep(.040,.040+a,abs(e-at)))*min(1.,.12/a);}
vec4 shellCol(vec3 N,vec3 V,vec3 hers){
 float kind=vUv.z, al=kind>14.5&&kind<15.5?smoothstep(.2,.7,uOwnSea):kind>17.5&&kind<18.5?1.-smoothstep(.45,.86,uOwnSea):1.-smoothstep(.35,.92,uOwnSea);
 if(kind>17.5&&kind<18.5)return vec4((hall(vP,V)*(1.+.25*uOut)+hers*vec3(.05,.03,.03))*al,al);
 if(kind>14.5&&kind<15.5)return vec4(vec3(.012,.006,.008)*(1.+hers*2.)*al,al);
 if(kind>16.5&&kind<17.5){ // little grains in the warm ray, not a wide bright cone
   float cell=hash(floor(vP.xy*2.6)+floor(vP.z*1.1-uT*.55)*vec2(7.,13.)),spark=step(.96,cell)*(.5+.5*sin(uT*1.7+cell*60.));
   float a=(1.-vUv.y)*(1.-vUv.y)*(.016+.10*spark)*(.40+.60*uEve)*mix(.65,1.1,uOut)*al;return vec4(vec3(.9,.39,.12)*a,a);}
 if(kind>20.5)return vec4(0.);
 if(kind>19.5){float a=al*uOut;if(a<.003)discard;return vec4(vec3(.62,.24,.064)*a,a);} // warm seam where lid stands open
 // A single soft, long light from high left. A dark side with only a thin cool reflected edge.
 vec3 L=normalize(vec3(-.58,.65,.50)),H=normalize(L-V);float dif=pow(max(dot(N,L),0.),.9),rim=pow(max(0.,1.-abs(dot(N,V))),3.5);
 float n=noise(vec2(vP.x*.68,vP.y*.18)),look=dot(V,normalize(vec3(.75,.6,0.)));
 // flamed maple: stripes across the grain that wander as the eye goes by
 float flame=.5+.5*sin(vP.y*4.6+vP.x*.5+look*17.+n*3.6+1.1*sin(vP.y*.83+vP.x*.9));flame*=flame*(3.-2.*flame);
 float longGrain=vP.x*49.+2.4*sin(vP.y*.47+vP.x*.9)+n*6.,fine=1.-smoothstep(.13,.42,fwidth(longGrain)/6.283);
 float gr=.5+.5*sin(longGrain);float grain=1.+.15*(gr-.5)*fine;
 float figure=.20+.54*flame+.26*n;
 vec3 old=mix(vec3(.20,.075,.075),vec3(.49,.24,.12),figure);
 if(kind<10.5){float mid=smoothstep(.3,6.4,vUv.x);old=mix(old*vec3(.40,.24,.34),old*vec3(1.05,1.30,1.25),mid);}
 float broad=exp(-pow(abs(vP.x-(${n(SHELL_X)}-2.3+.038*(vP.y-9.)))*.23,2.)),shine=pow(max(dot(N,H),0.),15.)*broad;
 vec3 col=old*grain*(vec3(.40,.25,.24)+vec3(1.03,.72,.46)*dif)+vec3(.48,.23,.072)*shine*.48+vec3(.44,.21,.19)*rim;
 if(kind<11.5){float edge=vUv.x;col=mix(vec3(.75,.34,.26),col,smoothstep(0.,.65,edge));col*=1.-.56*purfling(edge,.30)-.38*purfling(edge,.56);}
 if(kind>11.5&&kind<12.5){vec3 maple=mix(vec3(.24,.12,.048),vec3(.61,.39,.16),.45+.38*flame);col=maple*grain*(.24+.76*dif)+vec3(.32,.15,.06)*shine*.18+vec3(.045,.05,.07)*rim;}
 if(kind>12.5&&kind<13.5){vec3 black=mix(vec3(.018,.010,.016),vec3(.048,.028,.025),.30+.4*n);col=black*(.40+.60*dif)*grain+vec3(.30,.18,.10)*pow(max(dot(N,H),0.),28.)*.22+vec3(.035,.045,.065)*rim;}
 if(kind>13.5&&kind<14.5)col=old*grain*(.19+.77*dif)+vec3(.32,.15,.05)*shine*.25+vec3(.035,.04,.06)*rim;
 if(kind>15.5&&kind<16.5){float glint=pow(max(dot(N,H),0.),22.);col=vec3(.13,.12,.097)*(.35+.65*dif)+vec3(.62,.45,.24)*glint*.46+vec3(.10,.11,.14)*rim*.40;}
 if(kind>18.5&&kind<19.5){float deep=vUv.y;col=mix(vec3(1.05,.60,.24),vec3(.42,.13,.035),smoothstep(0.,.55,deep))*(.55+.35*uEve+.2*uOut)*(.85+.3*n);}
 col+=old*hers*.85;col=min(col,kind>18.5?vec3(1.05,.66,.34):vec3(.88,.60,.42));if(al<.003)discard;return vec4(col*al,al);}
void main(){
 vec3 N=normalize(vN),V=normalize(vP-(vUv.z>9.5?cameraPosition:uCam));if(dot(N,V)>0.)N=-N;vec3 hers=her(vP,N);
 if(vUv.z>9.5){gl_FragColor=shellCol(N,V,hers);return;}
 if(vP.z>-12.&&dot(vP.xz-uCam.xz,vP.xz+vec2(0.,12.))<0.)discard; // the near end of the great room hides nothing from her who comes in by it
if(vUv.z>2.5&&vUv.z<3.5){
  float haze=smoothstep(14.,94.,-vP.z),litSide=max(dot(N,vec3(-.267,.819,-.494)),0.);
  float grain=.5+.5*sin(vUv.x*71.+vUv.y*5.+1.7*sin(vUv.x*8.+vP.z*.13));
  vec3 oak=mix(vec3(.13,.035,.045),vec3(.63,.31,.105),(.23+.77*litSide)*(.75+.25*grain));
  vec3 wood=oak*(.43+.65*uEve*(.25+.75*litSide))*(.55+.45*smoothstep(0.,8.,vP.y));
  wood+=vec3(.36,.14,.046)*litSide*litSide*.30;
  gl_FragColor=vec4(mix(wood,vec3(.43,.22,.25),haze*.72)*mix(1.,.45,uRibOpen),1.);return;}
float w=vUv.x,y=vUp;
 vec3 side=normalize(vec3(N.z,0.,-N.x));float look=dot(V,side);
 float ph=w*1.9+noise(vec2(w*.21,y*.06))*9.+noise(vec2(w*.9,y*.16))*2.6,flame=.5+.5*sin(ph+look*7.),flame2=noise(vec2(w*.55+look*3.,y*.10));
 vec3 wood=vec3(.38,.18,.18)*(.58+.22*flame+.40*flame2)*(.92+.16*noise(vec2(w*5.,y*.4)));
 if(vUv.z>1.5)wood=vec3(.25,.150,.085)*(.75+.5*noise(vec2(w*40.,y*.05)));else if(vUv.z>.5)wood=vec3(.33,.145,.072)*(.7+.5*noise(vec2(w*2.,y*.12)));
 float corner=(.30+.70*smoothstep(0.,7.,y))*mix(1.,.30+.70*smoothstep(4.,40.,y),uOpen)*smoothstep(${n(HIGH)},${n(HIGH - 6)},y);wood*=corner;
 vec3 col=wood*(lit(vP,N,hers));
 col+=vec3(.032,.024,.080)*uFlood*(.4+.6*pow(abs(1.-abs(dot(N,V))),2.));
 col+=vec3(1.3,.6,.34)*smoothstep(${n(HIGH - .9)},${n(HIGH - .1)},y)*uFlood*.35*step(vUv.z,1.5);
 gl_FragColor=vec4(col,1.);}`
export const SHAFT_VS = `uniform mat4 uLid; uniform float uReach; varying vec3 vQ;
void main(){vec3 p=position;float h=p.y*uReach;vQ=vec3(p.x+.10*h,${n(HIGH)}-h,p.z-.66*h);gl_Position=projectionMatrix*viewMatrix*uLid*vec4(vQ,1.);}`
export const SHAFT_FS = COMMON + `uniform vec3 uCamL; uniform float uReach; varying vec3 vQ;
void main(){
 vec3 d=normalize(vQ-uCamL);float s=vQ.x-.10*(HIGH-vQ.y)>0.?1.:-1.;
 vec3 o=vec3(uCamL.x-.10*(HIGH-uCamL.y),HIGH-uCamL.y,uCamL.z+.66*(HIGH-uCamL.y)),r=vec3(d.x+.10*d.y,-d.y,d.z-.66*d.y);
 vec3 lo=vec3(s*${n(F_SIDE)}-8.,0.,${n(F_MID)}-20.),hi=vec3(s*${n(F_SIDE)}+8.,uReach,${n(F_MID)}+20.),i=1./(abs(r)+1e-5)*sign(r+1e-9),a=(lo-o)*i,b=(hi-o)*i,m=min(a,b),x=max(a,b);
 float t0=max(max(max(m.x,m.y),m.z),0.),t1=min(min(x.x,x.y),x.z),sum=0.;if(t1<=t0)discard;
 float dt=(t1-t0)/6.,t=t0+dt*(.25+.5*hash(gl_FragCoord.xy));
 for(int k=0;k<6;k++){vec3 p=o+r*t;float w=.65+p.y*.072;sum+=(1.-smoothstep(-w,w,hole(p.xz)))*exp(-p.y*.020)*smoothstep(0.,9.,p.y)*(1.-smoothstep(.55,1.,p.y/uReach))*(.72+.28*sin(p.y*.33+uT*.5+p.x*.7)*sin(p.z*.27-uT*.31))*bow(p.xz);t+=dt;}
 vec3 c=mix(vec3(1.,.47,.56),vec3(.85,.42,.71),(1.-smoothstep(0.,25.,o.y+r.y*(t0+t1)*.5))*.6);
 gl_FragColor=vec4(c*sum*dt*(.025+.009*uLow)*uEve*mix(.86+.64*s,.34,uOpen)*smoothstep(.05,.55,uOwnSea),0.);}`
export const SKY_VS = `varying vec3 vD; uniform mat4 uUnproject; void main(){vec4 p=uUnproject*vec4(position.xy,1.,1.);vD=p.xyz/p.w;gl_Position=vec4(position.xy,.99999,1.);}`
export const SKY_FS = COMMON + SKY + `varying vec3 vD; void main(){vec3 d=normalize(vD-uCam);vec2 q=vec2(d.x/(.3+abs(d.z))*150.,d.y*190.);vec2 c=floor(q);float h=hash(c),s=step(.993,h)*(1.-smoothstep(0.,.32,length(fract(q)-.5)))*smoothstep(.55,.85,d.y)*(.5+.5*sin(uT*1.3+h*900.));float al=uSeaOpen;gl_FragColor=vec4((sky(d)*.62+vec3(.7,.8,1.1)*s)*al,al);}`
export const FAR_VS = `attribute vec3 aUv; varying vec3 vP,vN,vUv,vL; void main(){vUv=aUv;vL=position;vec4 w=instanceMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(instanceMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`
export const FAR_FS = COMMON + SKY + `varying vec3 vP,vN,vUv,vL;
void main(){
 vec3 N=normalize(vN),D=vP-uCam;float far=length(D);vec3 V=D/far;vec3 wood=vUv.z>1.5?vec3(.03,.016,.022):vUv.z>.5?vec3(.44,.215,.125):vec3(.27,.110,.080);
 if(vUv.z>.5&&vUv.z<1.5){float d=hole(vec2(vL.x*${n(LONG)},${n(NEAR)}-vUv.y*${n(LONG)}));wood*=1.-.94*(1.-smoothstep(-.25,.25,d));}
 vec3 sun=normalize(vec3(.35,-.12,-.55));float rim=pow(abs(1.-abs(dot(N,V))),3.);
 vec3 c=wood*(vec3(.24,.27,.66)*(.6+.4*N.y)+vec3(2.0,1.0,.72)*pow(max(dot(N,normalize(vec3(.6,-.45,.45))),0.),2.2)*(.75+.5*noise(vL.xy*vec2(26.,5.))))+vec3(1.1,.46,.34)*rim*max(dot(N,sun)*.5+.6,0.)*.5;
 vec3 air=sky(V)*.62;float mist=noise(vec2(vP.x*.022+uT*.03,vP.y*.045))*.65+noise(vec2(vP.x*.06-uT*.02,vP.y*.11))*.35;
 float haze=1.-exp(-far*.0023);haze=max(haze,smoothstep(.45,.95,mist+.75*(1.-smoothstep(-1.15,-.35,vL.y))));
 gl_FragColor=vec4(mix(c,air,haze),1.);}`
export const DUST_VS = `attribute vec4 aSeed; uniform float uPixel,uTurn,uStarK,uSize,uLand,uGatherDust; uniform vec2 uForm; varying vec3 vC; ` + COMMON + `
vec3 folds(float f,float a,float r,float j){
 float c=cos(a),s=sin(a),rad,band=(r-.5)*.34,deep=(j-.5)*.24;
 // A thick ribbon, not outlines; most grains lie on its main band.
 if(f<.5){rad=.78+.09*cos(a*3.)+band;return vec3(c*rad,.68*s*rad+.12*sin(a*3.)+band*s*.4,-s*.30+deep+.14*cos(a*3.));}
 if(f<1.5){rad=.72+.19*cos(a*6.)+band;return vec3(c*rad,.79*s*rad+band*s*.25,-.30*sin(a+.8)+.16*cos(a*6.)+deep);}
 rad=.88+band;return vec3(c*rad,mix(.64*s*rad,deep*.10,uLand),mix(-.42*s+deep,-s*rad+deep*.15,uLand));}
void main(){
 vec2 g=position.xz;for(int i=0;i<2;i++){float f=figure(g);vec2 d=vec2(figure(g+vec2(.3,0.))-f,figure(g+vec2(0.,.3))-f)/.3;g-=clamp(f*d/max(dot(d,d),.0006),-2.2,2.2);}
 g+=(aSeed.xy-.5)*(.5+uKick*aSeed.z);float bend=sin(g.y*.17+uT*.8)*(.2+.5*aSeed.z);g.x+=uGatherDust*bend;vec3 lie=vec3(g.x,position.y+.1,g.y);
 float a=aSeed.x*6.28318+uTurn,r=.5+(aSeed.y-.5)*(.65+.35*step(.84,aSeed.z)),j=aSeed.w;
 vec3 s=mix(folds(uForm.x,a,r,j),folds(uForm.y,a,r,j),uStarK)*uSize;
 s+=(aSeed.xyz-.5)*.30;
 float up=smoothstep(aSeed.z*.22,.68+aSeed.z*.22,uLift);vec3 p=mix(lie,uStar+s,up);
 vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float q=uPixel*(.75+.60*aSeed.x)*mix(.09,.145,up)/max(1.,-m.z);gl_PointSize=clamp(q,1.15,4.4);
 float side=.42+.58*(.5+.5*cos(a+.75));vec3 gold=mix(vec3(.74,.25,.09),vec3(1.48,.98,.48),side);
 vC=smoothstep(.05,.55,uOwnSea)*mix(vec3(.9,.52,.22)*(.10+.8*beam(lie)*uEve)*uDust*.48,gold*(.42+.16*uLow)*(.70+.30*aSeed.w),up)*max(min(1.,q*q/1.44),.20);}
`
export const DUST_FS = `varying vec3 vC; void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(vC*max(0.,1.-dot(q,q)*4.),0.);}`
export const GLOW_VS = `uniform float uWide; uniform vec3 uAt; varying vec2 v; void main(){v=position.xy;vec4 m=viewMatrix*vec4(uAt,1.);m.xy+=v*uWide;gl_Position=projectionMatrix*m;}`
export const GLOW_FS = `uniform vec3 uColor; varying vec2 v; void main(){float r=min(1.,length(v)),k=1.-r;gl_FragColor=vec4(uColor*k*k*(.25+.75*k*k*k),0.);}`
