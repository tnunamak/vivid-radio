// The light inside the cello. One evening sun stands behind the belly and moves with it: closed, it falls through the two f-holes to the floor; open, it shines through them towards us.
import {F_BOX, F_FAR, F_MID, F_SIDE, HIGH, LONG, NEAR, SHELL_X, TAIL, TILT} from "./night-cello-body.js"
import {HER} from "./night-her.js"
const n = v => v < 0 ? `(${v.toFixed(4)})` : v.toFixed(4)
const COMMON = HER + `
uniform float uT,uLow,uKick,uEve,uLift,uOpen,uFlood,uBow,uSeed,uDust,uShape,uOwnSea,uSeaOpen,uOut; uniform vec3 uCam,uLamp,uMan,uStar; uniform vec4 uMode; uniform mat4 uLidInv; uniform sampler2D uF;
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
 vec3 L=vec3(.050,.021,.020)*(.6+.4*N.y)+vec3(.014,.008,.016);float shut=uEve*(1.-uOpen);
 for(int i=0;i<2;i++){float s=i==0?-1.:1.,key=.755+.495*s; // one of the two sides gives the light, the other only a little
 
  vec3 v=vec3(s*10.,HIGH-1.,-45.)-P;float q=dot(v,v);v/=sqrt(q);L+=vec3(.30,.27,.60)*key*shut*max(dot(N,v)*.75+.25,0.)*max(v.y,0.)*330./(q+160.);
  v=vec3(s*10.+4.,1.,-67.)-P;q=dot(v,v);v/=sqrt(q);L+=vec3(.86,.40,.17)*key*shut*max(dot(N,v)*.7+.3,0.)*100./(q+170.);}
 L+=vec3(2.3,1.62,1.05)*beam(P)*uEve*(.35+.65*max(dot(N,normalize(-SUN)),0.));
 vec3 v=uStar-P;float q=dot(v,v);v/=sqrt(q);L+=vec3(1.,.50,.16)*uLift*(.9+.5*uLow)*max(dot(N,v)*.6+.4,0.)*230./(q+300.);
 L+=vec3(.185,.088,.052)*shut*max(-N.y,0.)*900./(dot(P.xz-vec2(0.,-44.),P.xz-vec2(0.,-44.))+420.);
 L+=uFlood*(vec3(.085,.12,.34)*(.50+.30*N.y)+vec3(.30,.17,.24)*max(dot(N,normalize(vec3(.1,.5,.85)))*.5+.3,0.)*.45);
 L+=hers*vec3(.55,.42,.34); return L;}
vec3 lamp(vec3 P,vec3 N){vec3 v=uLamp-P;float q=dot(v,v);v/=sqrt(q);
 vec3 d=P-uLamp;vec2 m=uMan.xz-uLamp.xz;float t=dot(m,d.xz)/max(dot(d.xz,d.xz),.001),y=(uLamp.y+d.y*t-uMan.y)/1.7,w=length(uLamp.xz+d.xz*t-uMan.xz)/1.7,wide=y<1.75?mix(.62,.26,clamp(y/1.75,0.,1.)):.30*sqrt(max(0.,1.-pow(abs((y-2.05)/.36),2.)));
 float dark=(t>0.&&t<1.)?(1.-smoothstep(wide-.06,wide+.10,w))*smoothstep(-.1,.1,y)*(1.-smoothstep(2.35,2.5,y)):0.;
 return vec3(1.,.47,.15)*(1.-.92*dark)*max(dot(N,v)*.8+.2,0.)*(26./(q+12.)+250./(q+420.))*(1.+.10*sin(uT*2.3)+.05*sin(uT*5.1));}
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
export const BELLY_FS = COMMON + SKY + LIT + `varying vec3 vP,vN,vUv,vL;
void main(){
 vec3 N=normalize(vN),V=normalize(vP-uCam);vec3 v=mat3(uLidInv)*V;float d=hole(vL.xz),px=max(fwidth(d),.02);
 // The wood is thick: what we see of the sky is where the near rim and the far rim are both open.
 float deep=hole(vL.xz+v.xz/max(v.y,.25)*.62),in0=(1.-smoothstep(-px,px,d)),in1=(1.-smoothstep(-px,px,deep))*in0;
 float x=vL.x+noise(vec2(vL.x*.10,vL.z*.03))*1.6,f=fwidth(x),line=x*(2.1+.5*noise(vec2(x*.13,3.)));
 float grain=pow(abs(.5+.5*sin(line*6.2832)),2.)*(1.-smoothstep(.16,.42,f*2.3)),broad=noise(vec2(x*.9,vL.z*.018)),silk=noise(vec2(x*1.2,vL.z*1.5));
 vec3 wood=vec3(.43,.268,.168)*(.60+.55*broad)*(1.-.30*grain)*(.93+.14*silk);
 wood*=1.-.5*exp(-vL.x*vL.x*90.)*(1.-smoothstep(.05,.3,f)); // the joint of the two halves
 wood*=.45+.55*smoothstep(0.,7.,vUv.z);
 vec3 col=wood*(lit(vP,N,her(vP,N))+lamp(vP,N)*.6);
 float near=exp(-max(d,0.)*1.5),side=vL.x<0.?.3+.7*uOpen:1.1;col+=wood*vec3(1.3,.62,.42)*near*uEve*.30;
 // The cut wall of the opening, honey where the sun strikes it
 vec3 rim=mix(vec3(.30,.10,.035),vec3(1.25,.60,.22),smoothstep(-1.2,1.,d-deep*.6+.3))*(.25+.85*uEve)*bow(vL.xz)*side;
 col=mix(col,rim,in0);
 vec3 out_=sky(normalize(V+vec3(0.,.07,0.)))*(1.15+.35*uLow+.9*uOpen);
 // The strings outside go by as slow shadows
 float s=0.;for(int i=0;i<2;i++){float a=abs(vL.x)-10.-3.4*sin(uT*.21+float(i)*2.4)-(vL.z+45.)*.07;s+=exp(-a*a*(3.2-float(i)));}
 col=mix(col,out_*(1.-.62*min(s,1.)*(1.-uOpen))*mix(bow(vL.xz),1.,uOpen)*(.55+.6*uEve)*(.2+.8*side),in1);
 // Opened, the evening burns along the edge
 col+=vec3(1.5,.62,.34)*uOpen*exp(-vUv.z*1.6)*.55;
 float al=smoothstep(.12,.72,uOwnSea);gl_FragColor=vec4(col*al,al);}`
export const BACK_FS = COMMON + LIT + `varying vec3 vP,vN,vUv,vL;
void main(){
 vec3 N=normalize(vN),V=normalize(vP-uCam);vec2 p=vL.xz;float a=abs(p.x);
 float turn=noise(vec2(p.y*.16,a*.05))*7.,flame=.5+.5*sin(p.y*1.05+a*.42+turn+V.x*7.),grain=noise(vec2(p.x*5.,p.y*.25));
 vec3 wood=vec3(.33,.165,.098)*(.62+.42*flame*flame)*(.88+.22*grain);wood*=.45+.55*smoothstep(0.,7.,vUv.z);wood*=1.-.55*exp(-p.x*p.x*60.);
 // The label, in a hand nobody can read
 vec2 l=(p-vec2(-11.5,-47.))/vec2(6.4,4.2);l=vec2(l.x*.996+l.y*.05,l.y*.996-l.x*.05);if(abs(l.x)<1.&&abs(l.y)<1.){float row=l.y*3.3,line=floor(row),y=fract(row)-.5,w=l.x*26.+line*7.,pen=.20*sin(w)+.13*sin(w*1.9+line*3.)+.10*sin(w*.37+line),ink=(1.-smoothstep(.04,.15,abs(y-pen)))*step(abs(l.x),.80-.25*hash(vec2(line,2.)))*step(.25,noise(vec2(l.x*9.,line*5.)));
  wood=mix(vec3(.66,.47,.27)*(.72+.35*noise(l*5.)),vec3(.07,.03,.02),ink*.85)*(1.-smoothstep(.95,1.,max(abs(l.x),abs(l.y))));}
 vec3 light=lit(vP,N,her(vP,N))+lamp(vP,N);vec3 col=wood*light;
 // Dust lies where the plate does not move
 float e=.4,f=figure(p);vec2 g=vec2(figure(p+vec2(e,0.))-f,figure(p+vec2(0.,e))-f)/e;float d=abs(f)/max(length(g),.03),foot=max(length(fwidth(p)),.05);
 float sand=exp(-d*d/(.12+foot*foot*.5))+.16*exp(-d*.7);sand*=(.55+.75*hash(floor(p*7.)))*smoothstep(1.,6.,vUv.z)*uDust*(1.-uLift);
 col+=vec3(.046,.036,.125)*uFlood*pow(abs(1.-abs(dot(N,V))),2.)*(.7+.5*flame);
 col+=vec3(.80,.62,.42)*sand*(light*.62+.022);
 float al=smoothstep(.12,.72,uOwnSea);gl_FragColor=vec4(col*al,al);}`
export const RIB_VS = `attribute vec3 aUv; varying vec3 vP,vN,vUv; varying float vUp; uniform float uT,uKick; ` + MOVE + `
void main(){vec3 p=position;vUp=p.y;vUv=aUv;
 if(aUv.z>9.5){ if(aUv.z>15.5&&aUv.z<16.5){float wave=sin(aUv.x*3.14159)*(.009+.065*uKick+.014*uWave);p.x+=wave*sin(uT*12.+aUv.x*18.+position.x*3.);p.z+=wave*.3*cos(uT*10.+aUv.x*13.);} vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; return; }
 float up=clamp(p.y/${n(HIGH)},0.,1.);p.x*=1.+uSwing*.07*up;p.x+=sign(p.x)*sin(p.z*.15-uWaveT*4.2)*uWave*1.1*up*smoothstep(0.,6.,abs(p.x));p.y*=mix(1.,lean(p.z),up);vP=p;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const RIB_FS = COMMON + LIT + `varying vec3 vP,vN,vUv; varying float vUp;

// Behind the f: the hall as she will find it. Six beams bent to arches one behind the other, each at its own depth and narrower than the one before, so that they are seen from far off through so small a hole;
// at their end the evening in the two f, and between them one ray of light with dust in it. Only the dots in the two holes pay for it.
vec3 hall(vec3 P,vec3 V){
 vec3 c=vec3(0.),q;float left=1.,down=max(-V.z,.06);P.x+=step(P.x,${n(SHELL_X)})*${n(-2 * SHELL_X)};
 for(int i=0;i<6;i++){float k=float(i),t=(P.z-14.+k*5.)/down,px=.0022*(t+14.);q=P+V*t;
  float s=length(vec2(q.x/(4.5-.46*k),max(q.y-7.,0.)/(8.6-.80*k))),arch=smoothstep(-px,px,s-1.),low=smoothstep(px*4.,-px*4.,q.y-1.5-.42*k),a=max(arch,low);
  vec3 wood=vec3(.085,.019,.009)*(.35+.24*k)*(.55+.9*noise(vec2(s*16.,q.y*.5+k*5.)))+vec3(1.,.40,.10)*(.07+.10*k)*exp(-max(s-1.,0.)*(4.5-.46*k)*5.);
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
 if(kind>19.5){float a=al*uOut;if(a<.003)discard;return vec4(vec3(.62,.24,.064)*a,a);} // warm seam where lid stands open
 // A single soft, long light from high left. A dark side with only a thin cool reflected edge.
 vec3 L=normalize(vec3(-.58,.65,.50)),H=normalize(L-V);float dif=pow(max(dot(N,L),0.),.9),rim=pow(max(0.,1.-abs(dot(N,V))),3.5);
 float n=noise(vec2(vP.x*.68,vP.y*.18)),look=dot(V,normalize(vec3(.75,.6,0.)));
 // flamed maple: stripes across the grain that wander as the eye goes by
 float flame=.5+.5*sin(vP.y*4.6+vP.x*.5+look*17.+n*3.6+1.1*sin(vP.y*.83+vP.x*.9));flame*=flame*(3.-2.*flame);
 float longGrain=vP.x*49.+2.4*sin(vP.y*.47+vP.x*.9)+n*6.,fine=1.-smoothstep(.13,.42,fwidth(longGrain)/6.283);
 float gr=.5+.5*sin(longGrain);float grain=1.+.15*(gr-.5)*fine;
 float band=.5+.5*sin(vP.y*1.02+vP.x*.45-look*9.+n*7.);float figure=.16+.34*flame+.30*band+.20*n;
 vec3 old=mix(vec3(.060,.010,.008),vec3(.255,.060,.020),figure);
 if(kind<10.5){float mid=smoothstep(.3,6.4,vUv.x);old=mix(old*vec3(.40,.24,.34),old*vec3(1.05,1.30,1.25),mid);}
 float broad=exp(-pow(abs(vP.x-(${n(SHELL_X)}-2.3+.038*(vP.y-9.)))*.23,2.)),shine=pow(max(dot(N,H),0.),15.)*broad;
 vec3 col=old*grain*(vec3(.19,.10,.09)+vec3(1.08,.68,.35)*dif)+vec3(.48,.23,.072)*shine*.48+vec3(.038,.045,.070)*rim;
 if(kind<11.5){float edge=vUv.x;col*=.40+.60*smoothstep(0.,1.7,edge);col*=1.-.56*purfling(edge,.30)-.38*purfling(edge,.56);}
 if(kind>11.5&&kind<12.5){vec3 maple=mix(vec3(.24,.12,.048),vec3(.61,.39,.16),.45+.38*flame);col=maple*grain*(.24+.76*dif)+vec3(.32,.15,.06)*shine*.18+vec3(.045,.05,.07)*rim;}
 if(kind>12.5&&kind<13.5){vec3 black=mix(vec3(.018,.010,.016),vec3(.048,.028,.025),.30+.4*n);col=black*(.40+.60*dif)*grain+vec3(.30,.18,.10)*pow(max(dot(N,H),0.),28.)*.22+vec3(.035,.045,.065)*rim;}
 if(kind>13.5&&kind<14.5)col=old*grain*(.19+.77*dif)+vec3(.32,.15,.05)*shine*.25+vec3(.035,.04,.06)*rim;
 if(kind>15.5&&kind<16.5){float glint=pow(max(dot(N,H),0.),22.);col=vec3(.13,.12,.097)*(.35+.65*dif)+vec3(.62,.45,.24)*glint*.46+vec3(.10,.11,.14)*rim*.40;}
 if(kind>18.5&&kind<19.5){float deep=vUv.y;col=mix(vec3(1.05,.60,.24),vec3(.42,.13,.035),smoothstep(0.,.55,deep))*(.55+.35*uEve+.2*uOut)*(.85+.3*n);}
 col+=old*hers*.85;col=min(col,kind>18.5?vec3(1.05,.66,.34):vec3(.66,.46,.26));if(al<.003)discard;return vec4(col*al,al);}
void main(){
 vec3 N=normalize(vN),V=normalize(vP-(vUv.z>9.5?cameraPosition:uCam));if(dot(N,V)>0.)N=-N;vec3 hers=her(vP,N);
 if(vUv.z>9.5){gl_FragColor=shellCol(N,V,hers);return;}float w=vUv.x,y=vUp;
 vec3 side=normalize(vec3(N.z,0.,-N.x));float look=dot(V,side);
 float ph=w*1.9+noise(vec2(w*.21,y*.06))*9.+noise(vec2(w*.9,y*.16))*2.6,flame=.5+.5*sin(ph+look*7.),flame2=noise(vec2(w*.55+look*3.,y*.10));
 vec3 wood=vec3(.32,.145,.085)*(.58+.22*flame+.40*flame2)*(.92+.16*noise(vec2(w*5.,y*.4)));
 if(vUv.z>1.5)wood=vec3(.25,.150,.085)*(.75+.5*noise(vec2(w*40.,y*.05)));else if(vUv.z>.5)wood=vec3(.33,.145,.072)*(.7+.5*noise(vec2(w*2.,y*.12)));
 float corner=(.30+.70*smoothstep(0.,7.,y))*mix(1.,.30+.70*smoothstep(4.,40.,y),uOpen)*smoothstep(${n(HIGH)},${n(HIGH - 6)},y);wood*=corner;
 vec3 col=wood*(lit(vP,N,hers)+lamp(vP,N)*1.25);
 col+=vec3(.032,.024,.080)*uFlood*(.4+.6*pow(abs(1.-abs(dot(N,V))),2.));
 col+=vec3(1.3,.6,.34)*smoothstep(${n(HIGH - .9)},${n(HIGH - .1)},y)*uFlood*.35*step(vUv.z,1.5);
 float al=smoothstep(.12,.72,uOwnSea);gl_FragColor=vec4(col*al,al);}`
export const SHAFT_VS = `uniform mat4 uLid; uniform float uReach; varying vec3 vQ;
void main(){vec3 p=position;float h=p.y*uReach;vQ=vec3(p.x+.10*h,${n(HIGH)}-h,p.z-.66*h);gl_Position=projectionMatrix*viewMatrix*uLid*vec4(vQ,1.);}`
export const SHAFT_FS = COMMON + `uniform vec3 uCamL; uniform float uReach; varying vec3 vQ;
void main(){
 vec3 d=normalize(vQ-uCamL);float s=vQ.x-.10*(HIGH-vQ.y)>0.?1.:-1.;
 vec3 o=vec3(uCamL.x-.10*(HIGH-uCamL.y),HIGH-uCamL.y,uCamL.z+.66*(HIGH-uCamL.y)),r=vec3(d.x+.10*d.y,-d.y,d.z-.66*d.y);
 vec3 lo=vec3(s*${n(F_SIDE)}-8.,0.,${n(F_MID)}-20.),hi=vec3(s*${n(F_SIDE)}+8.,uReach,${n(F_MID)}+20.),i=1./(abs(r)+1e-5)*sign(r+1e-9),a=(lo-o)*i,b=(hi-o)*i,m=min(a,b),x=max(a,b);
 float t0=max(max(max(m.x,m.y),m.z),0.),t1=min(min(x.x,x.y),x.z),sum=0.;if(t1<=t0)discard;
 float dt=(t1-t0)/14.,t=t0+dt*(.25+.5*hash(gl_FragCoord.xy));
 for(int k=0;k<14;k++){vec3 p=o+r*t;float w=.22+p.y*.020;sum+=(1.-smoothstep(-w,w,hole(p.xz)))*exp(-p.y*.020)*smoothstep(0.,9.,p.y)*(1.-smoothstep(.55,1.,p.y/uReach))*(.72+.28*sin(p.y*.33+uT*.5+p.x*.7)*sin(p.z*.27-uT*.31))*bow(p.xz);t+=dt;}
 vec3 c=mix(vec3(1.,.56,.34),vec3(.80,.50,.66),(1.-smoothstep(0.,25.,o.y+r.y*(t0+t1)*.5))*.6);
 gl_FragColor=vec4(c*sum*dt*(.020+.008*uLow)*uEve*mix(.86+.64*s,.34,uOpen)*smoothstep(.05,.55,uOwnSea),0.);}`
export const SKY_VS = `varying vec3 vD; uniform mat4 uUnproject; void main(){vec4 p=uUnproject*vec4(position.xy,1.,1.);vD=p.xyz/p.w;gl_Position=vec4(position.xy,.99999,1.);}`
export const SKY_FS = COMMON + SKY + `varying vec3 vD; void main(){vec3 d=normalize(vD-uCam);vec2 q=vec2(d.x/(.3+abs(d.z))*150.,d.y*190.);vec2 c=floor(q);float h=hash(c),s=step(.993,h)*(1.-smoothstep(0.,.32,length(fract(q)-.5)))*smoothstep(.55,.85,d.y)*(.5+.5*sin(uT*1.3+h*900.));float al=smoothstep(.3,.85,uOwnSea)*uSeaOpen;gl_FragColor=vec4((sky(d)*.62+vec3(.7,.8,1.1)*s)*al,al);}`
export const FAR_VS = `attribute vec3 aUv; varying vec3 vP,vN,vUv,vL; void main(){vUv=aUv;vL=position;vec4 w=instanceMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(instanceMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`
export const FAR_FS = COMMON + SKY + `varying vec3 vP,vN,vUv,vL;
void main(){
 vec3 N=normalize(vN),D=vP-uCam;float far=length(D);vec3 V=D/far;vec3 wood=vUv.z>1.5?vec3(.03,.016,.022):vUv.z>.5?vec3(.44,.215,.125):vec3(.27,.110,.080);
 if(vUv.z>.5&&vUv.z<1.5){float d=hole(vec2(vL.x*${n(LONG)},${n(NEAR)}-vUv.y*${n(LONG)}));wood*=1.-.94*(1.-smoothstep(-.25,.25,d));}
 vec3 sun=normalize(vec3(.35,-.12,-.55));float rim=pow(abs(1.-abs(dot(N,V))),3.);
 vec3 c=wood*(vec3(.24,.27,.66)*(.6+.4*N.y)+vec3(2.0,1.0,.72)*pow(max(dot(N,normalize(vec3(.6,-.45,.45))),0.),2.2)*(.75+.5*noise(vL.xy*vec2(26.,5.))))+vec3(1.1,.46,.34)*rim*max(dot(N,sun)*.5+.6,0.)*.5;
 vec3 air=sky(V)*.62;float mist=noise(vec2(vP.x*.022+uT*.03,vP.y*.045))*.65+noise(vec2(vP.x*.06-uT*.02,vP.y*.11))*.35;
 float haze=1.-exp(-far*.0023);haze=max(haze,smoothstep(.45,.95,mist+.75*(1.-smoothstep(-1.15,-.35,vL.y))));
 float al=smoothstep(.35,.8,uOwnSea);gl_FragColor=vec4(mix(c,air,haze)*al,al);}`
export const DUST_VS = `attribute vec4 aSeed; attribute vec3 aDir; uniform float uPixel,uTurn,uStarK,uSize; uniform vec2 uForm; varying vec3 vC; ` + COMMON + `
float lobe(vec3 v,float k){v=abs(v);vec3 a=v*v;a*=a;
 if(k<.5)return pow(max(a.x*a.x+a.y*a.y+a.z*a.z,0.),1.7)+.60*pow(max(v.x*v.y*v.z*5.196,0.),5.);
 if(k<1.5)return pow(max(max(max(v.x*v.y,v.y*v.z),v.x*v.z)*2.,0.),11.);
 if(k<2.5)return pow(max(v.x*v.y*v.z*5.196,0.),5.)+.52*pow(max(a.x*a.x+a.y*a.y+a.z*a.z,0.),2.2);
 float h=atan(v.z,v.x+1e-5);return pow(abs(sin(h*4.)),1.5)*pow(abs(1.-v.y*v.y),2.)*.95+.9*pow(max(v.y,0.),14.);}
void main(){
 vec2 g=position.xz;for(int i=0;i<2;i++){float f=figure(g);vec2 d=vec2(figure(g+vec2(.3,0.))-f,figure(g+vec2(0.,.3))-f)/.3;g-=clamp(f*d/max(dot(d,d),.0006),-2.2,2.2);}
 g+=(aSeed.xy-.5)*(.5+2.2*uKick*aSeed.z);vec3 lie=vec3(g.x,position.y+.1,g.y);
 float k=mix(lobe(aDir,uForm.x),lobe(aDir,uForm.y),uStarK),sh=aSeed.w<.70?1.:.56;
 vec3 s=aDir*(.06+.94*k)*sh*uSize*(1.+.05*uLow*sin(uT*3.+k*9.)+.05*uKick);s+=(aSeed.xyz-.5)*(.10+.5*pow(max(aSeed.z,0.),12.));
 float a=uTurn*(sh>.8?1.:-1.3),c=cos(a),n=sin(a);s.xz=vec2(s.x*c-s.z*n,s.x*n+s.z*c);s.yz=vec2(s.y*.94-s.z*.34,s.y*.34+s.z*.94);
 float up=smoothstep(aSeed.z*.38,.62+aSeed.z*.38,uLift);vec3 p=mix(lie,uStar+s,up);p.xz+=vec2(sin(up*3.1416+aSeed.x*6.),cos(up*3.1416+aSeed.y*6.))*sin(up*3.1416)*5.;
 vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float q=uPixel*(.7+.9*aSeed.x)*mix(.10,.100,up)/max(1.,-m.z);gl_PointSize=clamp(q,1.2,6.);
 float thin=min(1.,q*q/1.44);vec3 gold=mix(vec3(1.5,.62,.17),vec3(1.9,1.25,.66),(1.-smoothstep(.05,.55,length(s)/uSize)));
 vC=smoothstep(.05,.55,uOwnSea)*mix(vec3(.9,.52,.22)*(.12+.9*beam(lie)*uEve)*uDust*.5,gold*(.46+.30*uLow+.2*uKick)*(.22+.78*smoothstep(.05,.6,k))*smoothstep(.01,.10,k)*(.6+.6*aSeed.y),up)*max(thin,.25);}`
export const DUST_FS = `varying vec3 vC; void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(vC*max(0.,1.-dot(q,q)*4.),0.);}`
export const GLOW_VS = `uniform float uWide; uniform vec3 uAt; varying vec2 v; void main(){v=position.xy;vec4 m=viewMatrix*vec4(uAt,1.);m.xy+=v*uWide;gl_Position=projectionMatrix*m;}`
export const GLOW_FS = `uniform vec3 uColor; varying vec2 v; void main(){float r=min(1.,length(v)),k=1.-r;gl_FragColor=vec4(uColor*k*k*(.25+.75*k*k*k),0.);}`
