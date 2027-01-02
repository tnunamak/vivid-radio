// The evening sky, and a Persian garden carpet drawn from exact geometry: metres on the cloth, x across, z along the stream.
// A garden in plan: a stream down the middle, cross streams every 88 m, a pool at every second crossing, avenues of trees along the water,
// three by three square beds in each quarter, and a main border of palmettes between two guard stripes.
import {HER} from "./night-her.js"
export const HW = 97, STEP = 88, CROSS = -142
export const SKY = `
uniform float uT,uDusk,uStar,uSeed;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float ridge(float x){return .022+.012*sin(x*2.1+1.3)+.007*sin(x*5.7+.4)+.003*sin(x*13.0+2.0);}
vec3 mist(float az){return mix(vec3(.150,.060,.088),vec3(.082,.036,.066),uDusk)+vec3(.24,.085,.03)*exp(-pow(abs((az+.13)*3.2),2.))*(1.-.4*uDusk);}
vec3 sky(vec3 d){
 d=normalize(d); float under=step(d.y,0.); float h=abs(d.y), az=atan(d.x,-d.z);
 vec3 zen=mix(vec3(.010,.012,.045),vec3(.004,.006,.026),uDusk);
 vec3 mid=mix(vec3(.060,.030,.088),vec3(.032,.019,.062),uDusk);
 vec3 hor=mix(vec3(.30,.115,.055),vec3(.19,.070,.045),uDusk);
 vec3 col=mix(hor,mid,smoothstep(-.01,.15,h));
 col=mix(col,zen,smoothstep(.10,.55,h));
 float glow=exp(-pow(abs((az+.13)*2.6),2.))*exp(-h*7.5);
 col+=vec3(.55,.22,.07)*glow*(1.-.45*uDusk);
 col+=vec3(.10,.045,.10)*exp(-h*3.2)*(1.-uDusk*.5);
 float m=ridge(az), mount=1.-smoothstep(m-.0012,m+.0012,h);
 vec3 rock=mix(mist(az),mix(vec3(.034,.018,.050),vec3(.017,.011,.034),uDusk),smoothstep(-.004,.020,h));
 col=mix(col,rock,mount);
 // The evening star, low over the stream: the roll hides it until it has passed. Its twin in the water is drawn out long.
 vec2 sp=vec2(az-.022,(h-.098)*mix(1.,.30,under));
 float r2=dot(sp,sp);
 col+=vec3(5.,4.3,3.2)*(exp(-r2*420000.)+.035*exp(-r2*9000.)+.10*exp(-abs(sp.x)*900.-abs(sp.y)*160.)+.07*exp(-abs(sp.y)*900.-abs(sp.x)*190.))*uStar;
 vec2 g=vec2(az,asin(h))*58., id=floor(g), f=fract(g), k=vec2(hash(id),hash(id+7.31));
 col+=vec3(.34,.36,.46)*(1.-smoothstep(.015,.075,length(f-mix(vec2(.25),vec2(.75),k))))*step(.955,k.x)*(.25+.75*uDusk)*smoothstep(.16,.5,h);
 return col;
}`
export const CLOTH = `
const float HW=${HW}.;
const vec3 MADDER=vec3(.195,.027,.025),DEEP=vec3(.105,.011,.016),INDIGO=vec3(.018,.026,.085),IVORY=vec3(.60,.47,.34),GOLD=vec3(.43,.235,.070),GREEN=vec3(.030,.080,.055),ROSE=vec3(.46,.145,.115);
vec2 F; // how many metres of cloth one point of the picture covers, across and along
float fillIn(float d,float f){return clamp(.5-d/f,0.,1.);}
float line(float d,float w,float f){return clamp(.5+(w-abs(d))/f,0.,1.)*min(1.,2.*w/f);}
float foot(vec2 q){float r=length(q)+1e-4;return (abs(q.x)*F.x+abs(q.y)*F.y)/r+1e-4;}
// A rosette of n petals: outline, petals, a second ring turned by half a petal, heart.
void rosette(inout vec3 c,vec2 q,float R,float n,vec3 A,vec3 B){
 float r=length(q); if(r>R*1.1)return; float f=foot(q),a=atan(q.y,q.x)*n*.5,w=abs(cos(a)),v=abs(sin(a));
 float p1=R*(.66+.34*sqrt(w)),p2=R*(.36+.20*sqrt(v));
 c=mix(c,IVORY,fillIn(r-p1,f)); c=mix(c,A,fillIn(r-p1+R*.07,f));
 c=mix(c,A*.45,line(v*r*2./n,R*.016,f)*step(p2,r)*fillIn(r-p1+R*.16,f));
 c=mix(c,IVORY,fillIn(r-p2,f)); c=mix(c,B,fillIn(r-p2+R*.055,f));
 c=mix(c,GOLD,fillIn(r-R*.20,f)); c=mix(c,DEEP,fillIn(r-R*.10,f));
}
// A curling stem wound into itself, leaves on its outer side; the flower in its eye is a rosette.
void curl(inout vec3 c,vec2 q,float R,vec3 stem){
 float r=length(q); if(r>R*1.12)return; float f=foot(q),a=atan(q.y,q.x)/6.2831853,pitch=R*.46;
 float k=r/pitch-a, d=(fract(k)-.5)*pitch;
 float inside=fillIn(r-R,f)*step(R*.2,r);
 c=mix(c,stem,line(d,R*.035,f)*inside);
 float s=(floor(k)+a+.5)*7., lf=(fract(s)-.5)*r*.75; vec2 l=vec2(lf,d-R*.10-lf*.35);
 c=mix(c,mix(stem,ROSE,.5*step(.5,fract(floor(s)*.5))),fillIn(length(l*vec2(1.,1.9))-R*.105,f*1.4)*inside);
}
// A narrow stripe of diamonds between ivory lines. d runs across it from 0 to w, s along it.
void guard(inout vec3 c,float d,float s,float w,float fd,float fs,vec3 ground,vec3 mark){
 if(d<-fd||d>w+fd)return; float in0=fillIn(-d,fd)*fillIn(d-w,fd);
 vec3 g=ground; vec2 q=vec2(d/w-.5,fract(s/(w*1.5))-.5); q.y*=1.5;
 g=mix(g,mark,fillIn((abs(q.x)+abs(q.y)-.36)*w*.7,fd+fs));
 g=mix(g,IVORY,max(line(d-w*.07,w*.06,fd),line(d-w*.93,w*.06,fd)));
 c=mix(c,g,in0);
}
void cypress(inout vec3 c,vec2 q,float L){ // lies with its foot at q.y=0 and its point at L
 float t=q.y/L; if(t<-.06||t>1.02)return; float w=1.55*pow(max(0.,sin(3.1416*pow(clamp(t,0.,1.),.62))),.8)*(1.-.35*t);
 float d=abs(q.x)-w; c=mix(c,GOLD,line(q.x,.13,F.x)*step(t,.1));
 c=mix(c,IVORY,fillIn(d-.16,F.x)*step(.03,t)); vec3 g=mix(GREEN,GREEN*.35,line(fract(q.y*.9-abs(q.x)*.9)-.5,.2,F.x+F.y));
 c=mix(c,g,fillIn(d,F.x)*step(.03,t));
}
float waterSdf(vec2 p,float zc,float major){
 float r=length(vec2(p.x,zc)),a=atan(zc,p.x); return min(min(abs(p.x)-4.,abs(zc)-mix(2.2,4.,major)),mix(99.,r-20.-1.1*cos(a*8.),major));
}
void plan(vec2 p,out float zl,out float zc,out float major){ // where p lies between two crossings
 float k=(p.y-(${CROSS}.))/${STEP}.; zl=fract(k)*${STEP}.; zc=zl-${STEP}.*step(${STEP / 2}.,zl); major=1.-step(.25,abs(fract(floor(k+.5)*.5)-.0));
}
// wool: the colour of the cloth at p. end: metres to the woven end. wet: how far this point is from water (negative inside).
// Written out straight: each part of the garden says where its stripe, its rosette and its curling stem lie, and these are then painted once for all parts, in this order.
// So a phone builds them a few times and not once for every part; a loop over the steps was as quick to build, but a quarter slower to draw.
vec3 carpet(vec2 p,float end,out float wet){
 float zl,zc,major; plan(p,zl,zc,major); float ax=abs(p.x), side=HW-ax, rim=min(side,end); wet=waterSdf(p,zc,major); vec3 c=MADDER;
 if(rim>=20.&&wet<0.3){ // woven water: fine ripple lines, and fish that swim up the stream
  vec2 q=ax<4.5||major>.5&&length(vec2(p.x,zc))<22.?p:p.yx; c=vec3(.016,.034,.098);
  float y=q.y+.55*sin(q.x*1.9+.6*sin(q.y*.7)); c=mix(c,IVORY*.55,line((fract(y/1.3)-.5)*1.3,.05,F.x*.6+F.y)*.8);
  vec2 s=vec2(mod(q.y,18.)<9.?1.7:-1.5,mod(q.y,9.)-4.5), b=vec2(q.x-s.x+.20*sin(s.y*.7),s.y*.5);
  float fish=max(length(vec2(abs(b.x)+1.2,b.y))-1.85,-9.); float tail=max(abs(b.x)-.10-max(0.,b.y-1.15)*.62,max(1.1-b.y,b.y-1.62-abs(b.x)*.75));
  float fsh=F.x+F.y*.7; c=mix(c,vec3(.016,.034,.098),fillIn(fish-.3,fsh)); c=mix(c,GOLD*1.1,fillIn(min(fish,tail),fsh)); c=mix(c,IVORY,line(b.x,.05,F.x)*fillIn(fish,fsh)); return c;
 }
 vec2 keep=F,q=vec2(0.),m=q,o=q; float across=0.,along=0.,w=.9,fd=F.x,fs=F.y,R=0.,n=5.,R2=0.; vec3 ground=IVORY*.5,mark=MADDER,A=IVORY,B=ROSE,stem=GOLD; bool stripe=true,corner=false;
 if(rim<20.){ wet=9.; bool turned=side>=end; if(turned)F=F.yx; along=turned?p.x+7.5:p.y; o=vec2(side,end)-10.; corner=abs(o.x-o.y)<14.&&max(o.x,o.y)<10.; c=INDIGO; float d=rim-10.,s=along*.2094;
  c=mix(c,GOLD,line(d-3.4*sin(s),.34,F.x+F.y*.6)); float cell=floor(along/15.), sd=mod(cell,2.)*2.-1.; q=vec2(d+sd*-1.5,(fract(along/15.)-.5)*15.); m=vec2(d*sd+5.2,abs(q.y)-4.);
  R=5.2; n=12.; A=mod(cell,4.)<2.?MADDER:ROSE; B=GREEN; R2=2.6; across=rim-.6; w=2.4; ground=MADDER; mark=IVORY; fd=F.x; fs=F.y;
 } else if(wet<1.5){ across=wet-.3; along=ax<5.6?p.y:p.x; w=1.2; fd=ax<11.?F.x:F.y; fs=ax<5.6?F.y:F.x; ground=GOLD*.55; mark=INDIGO; }
 else if(ax<11.||abs(zc)<11.){ // the avenues: a cypress, or a tree in blossom
  bool turned=!(ax<11.&&abs(zc)>11.); float slot=turned?floor(ax/11.):floor(zl/11.); q=turned?vec2(abs(zc)-7.4,fract(ax/11.)*11.-.6):vec2(ax-8.1,(slot+1.)*11.-.6-zl); if(turned)F=F.yx;
  across=(turned?abs(zc):ax)-10.2; along=turned?p.x:p.y; fd=F.x; fs=F.y;
  if(mod(slot,2.)<.5)cypress(c,q,9.8); else if(q.y>=0.&&q.y<=9.8&&abs(q.x)<=2.9){ c=mix(c,GOLD,line(q.x,.14,F.x)*step(q.y,9.8*.8)); m=vec2(abs(q.x),q.y);
   for(int i=0;i<32;i++){ if(float(i)>2.1+.1*uDusk)break; float y=9.8*(.34+.20*float(i)),x=2.0-.45*float(i); c=mix(c,GOLD,line(m.y-y+(x-m.x)*.8,.11,F.x+F.y)*step(m.x,x)); rosette(c,m-vec2(x,y),.95-.1*float(i),5.,ROSE,IVORY); }
   q.y-=9.8*.86; R=1.15; }
 } else { vec2 b=vec2(ax,abs(zc))-11.; vec2 id=floor(b/22.); q=(fract(b/22.)-.5)*22.; float kind=fract((id.x+2.*id.y)*.3334+.17); // 22 m square round q=0
  m=abs(q); float e=max(m.x,m.y); bool turned=m.x<=m.y; fd=turned?F.y:F.x; fs=turned?F.x:F.y; across=e-9.7; along=turned?q.x:q.y; w=1.3; ground=DEEP; mark=GOLD;
  c=mix(c,kind<.34?INDIGO:kind<.67?MADDER*.82:GREEN*.62,fillIn(across,fd)); guard(c,across,along,w,fd,fs,ground,mark); stripe=false; 
  if(max(F.x,F.y)<=6.){ float star=min(e,(m.x+m.y)*.7071), fq=foot(q); c=mix(c,IVORY,fillIn(star-5.1,fq)); c=mix(c,kind<.34?MADDER*.8:INDIGO,fillIn(star-4.8,fq));
   R=4.5; n=kind<.5?8.:12.; A=kind<.34?GOLD:ROSE; B=kind<.34?INDIGO:MADDER; m-=6.75; if(turned)m=m.yx; R2=2.75; if(kind>=.67)stem=IVORY; } }
 if(R>0.)rosette(c,q,R,n,A,B); if(R2>0.){ curl(c,m,R2,stem); rosette(c,m,R2*.27,6.,ROSE,IVORY); }
 if(stripe)guard(c,across,along,w,fd,fs,ground,mark); if(rim<20.){ guard(c,rim-17.2,along,w,fd,fs,MADDER,GOLD); c=mix(c,DEEP,fillIn(rim-.6,F.x)); F=keep; if(corner)rosette(c,o,7.6,8.,GOLD,MADDER); }
 F=keep; return c;
}`
export const GROUND_V = `
uniform float uSpread; varying vec3 vW;
void main(){ vec3 p=position; float far=smoothstep(70.,420.,length(p.xz+vec2(0.,30.)));
 p.y=(sin(p.x*.011+p.z*.006+1.7)*sin(p.z*.009-.6)*7.+sin(p.x*.031-p.z*.016)*1.6-2.)*far*(1.-uSpread); vW=p;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const GROUND_F = SKY + CLOTH + `
uniform float uRollZ,uBack,uHl,uRollX,uYaw,uR,uThread,uUp,uRise,uLampK,uLow,uKick,uNear,uSpread; uniform vec3 uEye,uLamp; varying vec3 vW;
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
 vec2 p=vW.xz; vec2 f0=vec2(length(vec2(dFdx(p.x),dFdy(p.x))),length(vec2(dFdx(p.y),dFdy(p.y))))*1.15+1e-4;
 float scale=HW/uHl, alpha=1.;
 float laid=step(abs(p.x-uRollX),uHl)*step(uBack,p.y)*step(p.y,uRollZ);
 vec3 col=vec3(0.); vec2 q=vec2(0.),kn=q; float wet=9.,fine=0.;
 if(laid>.5){ // the cloth before all that lights it, for it needs the most room
  q=vec2((p.x-uRollX)*scale,p.y); F=f0*vec2(scale,1.); float knot=.17; fine=1.-smoothstep(.25,.8,max(F.x,F.y)/knot);
  kn=fract(q/knot)-.5; if(fine>.0){q=(floor(q/knot)+.5)*knot;F=max(F,vec2(knot*.6));}
  col=carpet(q,999.,wet); }
 vec3 to=vW-uEye; float dist=length(to),az=atan(to.x,-to.z),glow=exp(-pow(abs((az+.13)*2.4),2.));
 float near=(1.-smoothstep(uNear,6.,dist)); vec2 l=p-uLamp.xz; float lamp=uLampK/(1.+dot(l,l)*.16)+uLampK*.16/(1.+dot(l,l)*.012);
 if(laid>.5){ vec3 wool=col;
  float nap=.82+.36*noise(q*vec2(.11,.045)+3.)+.16*sin(q.y*.5712)*(1.-smoothstep(2.,7.,F.y)); // each bed was brushed another way
  wool*=nap*(1.-fine*.5*smoothstep(.25,.5,max(abs(kn.x),abs(kn.y))));
  float up=smoothstep(0.,34.,uUp-(uEye.z*0.-p.y));
  vec3 light=mix(vec3(.74,.50,.56),vec3(.46,.31,.40),uDusk)*(.24+.76*near)*(1.-(1.-uRise)*mix(.80,.34,near))+vec3(.62,.26,.10)*glow*smoothstep(15.,160.,dist)*(1.-.35*uDusk)+vec3(1.5,.78,.28)*lamp*(3.0-1.6*uRise);
  // little lamps on the bank every 22 m
  float zl,zc,major; plan(q,zl,zc,major); vec2 b=vec2(abs(q.x)-5.9,mod(zl+11.,22.)-11.); float rr=length(vec2(q.x,zc)); if(major>.5&&rr<36.)b=vec2(rr-23.2,(fract(atan(zc,q.x)*2.5465+.5)-.5)*9.1); light+=vec3(1.5,.72,.24)*up*uRise/(1.+dot(b,b)*.55);
  // shade under the trees of the avenue
  col=wool*light+vec3(.0045,.0030,.0120)*(1.-uRise); col*=1.-.35*up*(1.-smoothstep(.4,3.6,abs(abs(q.x)-8.1)));
  float water=fillIn(wet,length(f0))*up*uRise;
  if(water>.001){ vec3 v=to/dist; float graze=pow(abs(1.-abs(v.y)),3.); vec2 w=p*vec2(.34,1.15)+vec2(0.,uT*.5);
   float r=noise(w)+.5*noise(w*2.3+uT*.3)-.75, soft=1./(1.+f0.y*.8); r*=soft;
   float see=clamp(graze*.90+r*.34+.05,0.,.95); vec3 deep=vec3(.0035,.0045,.016);
   vec3 top=deep*(1.-see)+vec3(.40,.17,.11)*pow(max(0.,r+.1),3.)*graze*.9; top+=vec3(1.2,.55,.17)*.16*exp(-pow(abs((abs(p.x)-4.)*1.3),2.))/(1.+b.y*b.y*.35)*near;
   col=mix(col,top,water); alpha=1.-see*water; }
  col*=1.-.55*exp(-max(0.,uRollZ-p.y)*.35)*step(uUp,1.); // dark in the fold where the roll leaves the cloth
 } else {
  float a=p.y*3.1+p.x*.55+2.2*noise(p*.16)+1.1*sin(p.x*.23), ff=3.1*f0.y+.5*f0.x, keep=1./(1.+ff*ff*1.2), rip=sin(a)*keep, swell=noise(p*vec2(.03,.055)+9.);
  vec3 base=mix(vec3(.052,.027,.062),vec3(.120,.054,.078),.25+.75*swell); col=base*(.66+.50*smoothstep(-.3,1.,rip)+.18*rip);
  col+=vec3(.34,.13,.055)*glow*(.18+.5*pow(max(.5+.5*rip,0.),3.))*smoothstep(10.,120.,dist)*(1.-.4*uDusk);
  col*=.30+.70*near; col+=vec3(.95,.43,.13)*lamp*(.26+.26*rip)*.9;
  // the shade the roll throws toward us, and the garden's plan, traced in gold thread before it comes
  float c=cos(uYaw),s=sin(uYaw); vec2 o=vec2(p.x-uRollX,p.y-uRollZ); vec2 rl=vec2(o.x*c+o.y*s,-o.x*s+o.y*c); float along=max(0.,abs(rl.x)-uHl);
  col*=1.-.72*exp(-max(0.,abs(rl.y)-uR*.3)/(uR*1.1))*exp(-along*along*.5)*(1.-.6*min(1.,lamp));
  // and the warp threads of its fringe creep out over the sand toward us, each at its own pace
  float ahead=rl.y-uR*.55, lane=p.x*1.1+.34*sin(p.y*.24)+.06*sin(p.y*.8+uT*.2), id1=floor(lane), h1=hash(vec2(id1,4.)), reach=uThread*(11.+27.*h1);
  if(ahead>0.&&ahead<reach&&abs(rl.x)<uHl*.96){ float fw=1.1*f0.x+f0.y*(.082*abs(cos(p.y*.24))+.03)+1e-3, tip=exp(-(reach-ahead)*1.2); col+=GOLD*line(fract(lane)-.5-.2*(h1-.5),.034,fw)*(.9+3.2*tip+2.2*uKick*exp(-pow(abs(fract(ahead*.06-uT*.35+h1)*9.-4.),2.)))*(.6+min(1.,lamp*2.)); }
 }
 col=mix(col,mist(az),(1.-exp(-max(0.,dist-20.)*.0030))*.94*(1.-(1.-alpha)*.8));
 gl_FragColor=vec4(col,alpha);
}`
export const ROLL_V = `
uniform float uHl,uR,uRollX,uRollZ,uYaw,uT,uLow; varying vec2 vP; varying vec3 vN,vW; varying float vA;
void main(){ float a=position.y*6.2831853, th=3.1415927+a, x=position.x, r=uR*(1.+.012*sin(x*9.+a*2.)+.010*sin(x*23.+a)+.012*uLow*sin(x*5.+uT*2.1));
 vec3 q=vec3(x*uHl,uR+r*cos(th),-r*sin(th)*-1.), n=vec3(0.,cos(th),sin(th)); float c=cos(uYaw),s=sin(uYaw);
 vW=vec3(uRollX+q.x*c-q.z*s,q.y,uRollZ+q.x*s+q.z*c); vN=vec3(-n.z*s,n.y,n.z*c); vP=vec2(x,a); vA=a; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`
const LIT = `
uniform vec3 uEye,uLamp; uniform float uLampK;
vec3 litBy(vec3 w,vec3 n){ vec3 l=uLamp+vec3(0.,.25,0.)-w; float d2=dot(l,l); vec3 v=normalize(uEye-w);
 float back=pow(max(1.-max(0.,dot(n,v)),0.),3.)*max(0.,n.y*.8+.35)*(1.-smoothstep(-1.,.3,n.z-n.y*.9));
 return mix(vec3(.66,.38,.50),vec3(.44,.25,.38),uDusk)*(.12+.88*pow(max(0.,n.y*.5+.5),2.))+vec3(1.9,.78,.34)*back*.95+vec3(6.,2.9,1.0)*uLampK*(.15+.85*max(0.,dot(n,l)/sqrt(d2)))/(1.+d2*.20); }`
export const ROLL_F = SKY + CLOTH + LIT + `
uniform float uHl,uR,uRollS; varying vec2 vP; varying vec3 vN,vW; varying float vA;
void main(){ float scale=HW/uHl, s=(3.1415927+1.95-vA)*uR*scale+uRollS; vec2 p=vec2(vP.x*HW,s);
 F=vec2(length(vec2(dFdx(p.x),dFdy(p.x))),length(vec2(dFdx(p.y),dFdy(p.y))))*1.1+1e-4;
 float wet,shade=1.; vec3 c;
 bool fringe=s<0.; c=carpet(vec2(p.x,fringe?s-70.:CROSSZ+60.-s),fringe?900.:s,wet); // called from one place only: a phone builds all that a shader calls once for every call
 if(fringe){ float fr=7.5+1.5*sin(p.x*1.7)*sin(p.x*.61); float th=.5+.5*cos(p.x*2.6); shade=.35+.65*(1.-smoothstep(-22.,0.,s)); c*=shade;
  c=mix(c,IVORY*(.45+.55*th),step(-fr,s)*(.55+.45*th)); }
 vec2 kn=abs(fract(p/.17)-.5); float fine=1.-smoothstep(.2,.7,max(F.x,F.y)/.17); c*=(1.-.5*fine*smoothstep(.22,.5,max(kn.x,kn.y)))*(.80+.30*sin(p.x*.285)*sin(p.y*.14+1.)+.18*fine*hash(floor(p/.17)));
 float d=length(vW-uEye); c*=litBy(vW,normalize(vN))*1.35*(.30+.70*smoothstep(3.,26.,d)); float az=atan(vW.x-uEye.x,uEye.z-vW.z); gl_FragColor=vec4(mix(c,mist(az),(1.-exp(-max(0.,d-20.)*.0030))*.9),1.); }`.replace("CROSSZ", `(${CROSS}.)`)
export const CAP_V = `
uniform float uHl,uR,uRollX,uRollZ,uYaw; attribute float aSide; varying vec2 vQ; varying vec3 vN,vW;
void main(){ vQ=position.xy; vec3 q=vec3(aSide*uHl,uR+position.y*uR,position.x*uR); float c=cos(uYaw),s=sin(uYaw); vW=vec3(uRollX+q.x*c-q.z*s,q.y,uRollZ+q.x*s+q.z*c); vN=vec3(aSide*c,0.,aSide*s); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`
export const CAP_F = SKY + CLOTH + LIT + `
uniform float uSpin; varying vec2 vQ; varying vec3 vN,vW;
void main(){ float r=length(vQ),a=atan(vQ.y,vQ.x)/6.2831853, n=7., k=r*n+a+uSpin, f=fract(k), px=n*length(vec2(dFdx(r),dFdy(r)))*1.2+1e-3;
 vec3 c=MADDER*1.3; c=mix(c,INDIGO*1.5,clamp((f-.46)/px+.5,0.,1.)); c=mix(c,GOLD*1.9,line(f-.44,.10,px)); c=mix(c,vec3(.008,.004,.010),min(1.,line(f-.95,.09,px)+line(f,.07,px))); c=mix(vec3(.02,.008,.012),c,smoothstep(.05,.11,r));
 c*=.86+.14*sin(k*140.)*(1.-smoothstep(.004,.02,px)); c*=litBy(vW,normalize(vN))*1.7; gl_FragColor=vec4(c,1.); }`
// Trees lie on the cloth with their foot at the slot's near end and get up about it. g: how far up.
const GETUP = `
uniform float uHl,uUp,uRise,uT,uLow,uMir; attribute vec4 aAt; attribute vec2 aKind; varying vec3 vW,vN; varying float vY,vG;
vec3 getUp(vec3 q,vec3 n,float lie,out float g){
 float s=clamp((uUp+aAt.z)/46.-aKind.x*.10,0.,1.); g=s*s*(3.-2.*s)*uRise; float ph=g*1.5708+.14*sin(g*3.1416*2.)*(1.-g); float H=mix(lie,aAt.y,g), thick=mix(.02,1.,g);
 vec3 up=vec3(0.,sin(ph),-cos(ph)),fw=vec3(0.,cos(ph),sin(ph)); float sway=g*(.012+.02*uLow)*sin(uT*.8+aAt.x*.3+aAt.z*.07)*q.y*q.y*H;
 vN=vec3(n.x,0.,0.)+n.y*up+n.z*fw; q*=step(.002,g); q.xz*=clamp(g/.02,0.,1.); vec3 w=vec3(aAt.x*uHl/${HW}.+q.x*aAt.w+sway,.05,aAt.z)+up*q.y*H+fw*q.z*aAt.w*thick; vG=g; vY=q.y; return w; }
vec3 mirrorIt(vec3 w){ if(uMir<0.){ w.x+=.16*sin(w.y*1.3+uT*1.7+aAt.z)*min(1.,w.y*.25)+.09*sin(w.y*3.1-uT*2.3); w.y=-w.y; } return w; }`
export const CYPRESS_V = GETUP + `
varying vec2 vT; void main(){ float g; vec3 w=getUp(position,normal,9.8,g); vT=vec2(atan(position.z,position.x),position.y); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(mirrorIt(w),1.); }`
const WOVEN = `
uniform vec3 uEye; uniform float uRise; varying vec3 vW,vN; varying float vY,vG;
vec3 inAir(vec3 c){ float d=length(vW-uEye),az=atan(vW.x-uEye.x,uEye.z-vW.z); return mix(c,mist(az),(1.-exp(-max(0.,d-20.)*.0030))*.92); }
float side(vec3 n){ vec3 v=normalize(uEye-vW); return pow(abs(1.-abs(dot(n,v))),1.6)*smoothstep(-.15,.9,-n.x*.85-n.z*.35); }`
export const CYPRESS_F = SKY + WOVEN + `
varying vec2 vT; void main(){ vec3 n=normalize(vN); float k=vT.x*7.+vT.y*11.+.45*sin(vT.y*46.+vT.x*4.), px=min(4.,fwidth(vT.y)*40.+fwidth(vT.x)*9.)+.3, th=mix(.5,.5+.5*sin(k*3.),1./(1.+px*px*.5));
 vec3 c=mix(vec3(.009,.029,.025),vec3(.016,.048,.035),th)*(.55+.6*vT.y); float s=side(n); c+=vec3(.95,.40,.15)*s*(.45+.55*th)*(1.-.4*uDusk)*1.05;
 c+=vec3(.34,.14,.035)*exp(-vY*9.)*uRise*vG*(.3+.7*th)*.6; gl_FragColor=vec4(inAir(c),1.); }`
export const BLOSSOM_V = GETUP + `
attribute vec3 aTurn; attribute float aBloom; varying float vB,vE; void main(){ float g; vec3 w=getUp(position,normal,9.8,g); vB=aBloom; vE=length(aTurn.xy);
 vec4 v=viewMatrix*vec4(mirrorIt(w),1.); float a=aTurn.z+.25*sin(uT*.6+aTurn.z*7.); v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*aTurn.xy*mix(.30,1.,g)*clamp(g/.02,0.,1.); vW=w; gl_Position=projectionMatrix*v; }`
export const BLOSSOM_F = SKY + WOVEN + `
uniform float uKick; varying float vB,vE; void main(){ vec3 n=normalize(vN+1e-4); vec3 c; float s=side(n);
 if(vB<.0)c=vec3(.030,.013,.016)+vec3(.55,.22,.08)*s*.6; else { c=mix(vec3(.33,.085,.095),vec3(.54,.30,.25),vB)*(.45+.55*smoothstep(0.,.5,vE)); c=mix(c,vec3(.46,.24,.09),step(vE,.075)); c*=(.30+.75*smoothstep(-.9,.9,n.y-n.x*.6))*(.8+.5*(1.-smoothstep(-.9,.5,n.x)))+.10*uKick; c+=vec3(.55,.22,.09)*s*.35*vE; c*=1.-.35*uDusk; }
 gl_FragColor=vec4(inAir(c),1.); }`
export const SPARK_V = `
uniform float uHl,uUp,uRise,uT,uMir,uKick; attribute vec4 aAt; varying vec2 vQ; varying float vK;
void main(){ vQ=position.xy; float s=clamp((uUp+aAt.z)/30.-.5,0.,1.); vK=s*uRise*(.85+.15*sin(uT*2.1+aAt.z))*(.9+.2*uKick); vec3 w=vec3(aAt.x*uHl/${HW}.,aAt.y,aAt.z); if(uMir<0.)w.y=-w.y;
 vec4 v=viewMatrix*vec4(w,1.); float far=max(1.,-v.z*.022); v.xy+=position.xy*aAt.w*far*(uMir<0.?vec2(.8,2.6):vec2(1.)); vK/=mix(1.,far,.6); gl_Position=projectionMatrix*v; }`
export const SPARK_F = `uniform float uMir; varying vec2 vQ; varying float vK; void main(){ float r=dot(vQ,vQ); if(r>1.)discard; float k=exp(-r*90.)*3.4+exp(-r*7.)*.16*(1.-r); gl_FragColor=vec4(vec3(1.5,.74,.25)*k*vK*(uMir<0.?.6:1.),0.); }`
export const PETAL_V = `
uniform float uT,uAir; uniform vec3 uEye; attribute vec4 aAt; varying float vK; varying vec2 vQ;
void main(){ vec3 b=vec3(44.,17.,90.), q=aAt.xyz*b+vec3(uT*.9+1.6*sin(uT*.5+aAt.w*40.),-uT*(.35+.5*aAt.w),uT*.8); vec3 o=uEye-vec3(22.,uEye.y-.3,92.); vec3 w=o+mod(q-o,b);
 vec4 v=viewMatrix*vec4(w,1.); float a=uT*(1.+aAt.w*2.)+aAt.w*50.; vec2 c=position.xy*vec2(1.,.35+.65*abs(sin(a*.7)))*.15; v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*c*min(1.,-v.z*.045); vQ=position.xy; vK=uAir*smoothstep(4.,18.,-v.z)*(.5+.5*aAt.w)*smoothstep(.3,2.5,w.y)*(1.-smoothstep(14.5,17.3,w.y))*(1.-smoothstep(17.,22.,abs(w.x-uEye.x)))*(1.-smoothstep(70.,92.,-v.z)); gl_Position=projectionMatrix*v; }`
export const PETAL_F = `uniform float uDusk; varying float vK; varying vec2 vQ; void main(){ float y=vQ.y*.5+.5, w=.95*sqrt(y)*sqrt(max(0.,1.06-y))*1.5; if(abs(vQ.x)>w||y>.93-.22*(1.-min(1.,abs(vQ.x)*3.)))discard; gl_FragColor=vec4(mix(vec3(.40,.12,.12),vec3(.62,.29,.23),y)*(1.-.4*uDusk)*vK,vK); }`
export const SEATED_V = `uniform vec3 uSeat; varying vec3 vN,vW; void main(){ vN=normal; vW=position*1.22+uSeat; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`
export const SEATED_F = SKY + LIT + `varying vec3 vN,vW; void main(){ vec3 n=normalize(vN); vec3 c=vec3(.10,.055,.070)*litBy(vW,n); vec3 v=normalize(uEye-vW); c+=vec3(.30,.12,.05)*pow(max(1.-max(0.,dot(n,v)),0.),3.); gl_FragColor=vec4(c,1.); }`
export const FLAME_V = `uniform vec3 uLamp,uEye; varying vec2 vQ; varying float vD; void main(){ vQ=position.xy; vec4 v=viewMatrix*vec4(uLamp+vec3(0.,.28,0.),1.); vD=max(1.,-v.z/34.); v.xy+=position.xy*2.3*mix(1.,vD,.5); v.z+=.4; gl_Position=projectionMatrix*v; }`
export const FLAME_F = `uniform float uLampK,uT; varying vec2 vQ; varying float vD; void main(){ float r=dot(vQ,vQ); if(r>1.)discard; vec2 q=vQ*vec2(1.25,1.); float k=exp(-dot(q,q)*210.)*6.+exp(-r*5.)*.16*(1.-r); gl_FragColor=vec4(vec3(1.5,.76,.27)*k*uLampK,0.); }`

// The place in the sea: a huge carpet still half rolled, its hollow end to us, a tongue of it falling in waves below.
// Kinds: 0 the roll's side, 1 its wound end, 2 the hollow inside it, 3 the desert seen deep in the hollow, 4 the tongue,
// 5 the little garden that stands on it when it floats open, 6 its lamps. One program for the whole body.
export const OUTSIDE_V = `
uniform float uT,uOut,uLow;
attribute float aKind; attribute vec4 aAt;
varying vec3 vW,vN,vP; varying float vKind,vPhase;
void main(){
 vec3 p=position, n=normal; vP=position; vKind=aKind; vPhase=aAt.w;
 if(aKind<3.5){ // the roll draws in and rises as the tongue floats open under it
  vec3 c=vec3(0.,4.5,14.); p=c+(p-c)*mix(1.,.62,uOut)+vec3(0.,7.,-7.)*uOut;
 } else if(aKind<4.5){ // the tongue: hanging in folds, then floating open in slow waves
  float s=clamp((2.-p.y)/18.,0.,1.);
  vec3 hang=vec3(p.x*(1.+.06*s),p.y+.4*sin(p.x*.8)*s,p.z+1.5*sin(p.x*.55+1.3)*s+.35*sin(p.x*1.7)*s+.18*sin(uT*.6+p.x*.4)*s*(1.+.8*uLow));
  vec3 open=vec3(p.x*1.08,-5.5-s*2.5+.5*sin(p.x*.35+uT*.5)+.35*sin(s*9.-uT*.7),12.5-s*17.);
  p=mix(hang,open,uOut); n=normalize(mix(vec3(-.55*cos(p.x*.55+1.3),.1,1.),vec3(-.15*cos(p.x*.35),1.,.3),uOut));
 } else if(aKind<5.5){ // the garden grows out of the floating cloth, and rides its waves
  p=aAt.xyz+(p-aAt.xyz)*uOut; p.y+=.5*sin(aAt.x*.35+uT*.5)*uOut;
 } else { p=aAt.xyz+position*uOut; p.y+=.5*sin(aAt.x*.35+uT*.5)*uOut; n=vec3(0.,0.,1.); }
 vW=p; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export const OUTSIDE_F = SKY + CLOTH + HER + `
uniform vec3 uEye; uniform float uOwn,uOut,uKick,uLampK;
varying vec3 vW,vN,vP; varying float vKind,vPhase;
void main(){
 vec3 n=normalize(vN); vec3 view=normalize(uEye-vW); if(dot(n,view)<0.&&vKind>3.5&&vKind<4.5)n=-n;
 float alpha=1.; vec3 c=vec3(0.); float wet;
 // light from the evening, low and to the left, and the lamp deep in the hollow
 vec3 sun=normalize(vec3(-.55,.35,.75));
 float lit=.30+.85*max(dot(n,sun),0.)+.25*max(n.y,0.);
 vec3 lampAt=vec3(1.6,2.6,-4.); float lampD=length(vW-lampAt);
 if(vKind<.5){ // the roll's side: the pattern wound round it, seams and folds running its length
  float a=atan((vP.y-4.5)/1.07,vP.x);
  vec2 q=vec2(a*13.,vP.z*2.1+30.); F=vec2(length(vec2(dFdx(q.x),dFdy(q.x))),length(vec2(dFdx(q.y),dFdy(q.y))))*1.15+1e-4;
  c=carpet(q,26.,wet)*1.25;
  c*=.72+.28*sin(vP.z*2.3+a*3.)+.14*sin(a*26.); // the layers, and the nap brushed along them
  c*=lit; c+=vec3(1.2,.55,.16)*uLampK*.10/(1.+lampD*lampD*.02);
 } else if(vKind<1.5){ // the wound end: layer on layer like the rings of a tree, each edge with its own coloured thread
  vec2 d=vec2(vP.x,(vP.y-4.5)/1.07); float r=length(d), a=atan(d.y,d.x)/6.2831853;
  float k=r*.82+a, f=fract(k), px=.82*length(vec2(dFdx(r),dFdy(r)))*1.3+1e-3;
  c=MADDER*1.35; c=mix(c,INDIGO*1.7,clamp((f-.42)/px+.5,0.,1.)); c=mix(c,GOLD*2.0,line(f-.40,.09,px));
  c=mix(c,IVORY*1.1,line(f-.78,.05,px)); c=mix(c,vec3(.010,.005,.012),min(1.,line(f-.96,.08,px)+line(f,.06,px)));
  c*=.84+.16*sin(k*150.)*(1.-smoothstep(.004,.02,px));
  c*=lit*1.15;
  c+=vec3(1.35,.62,.18)*uLampK*exp(-max(0.,r-4.2)*.85)*.55; // lamplight on the inner rim, weaker outwards
  c+=vec3(.9,.42,.12)*exp(-max(0.,9.5-r)*1.4)*.30; // and a lit edge where the tongue leaves it
 } else if(vKind<2.5){ // inside the hollow: the layers go back into the dark, sand underfoot, lamplight deep in
  float a=atan((vP.y-4.5)/1.07,vP.x);
  float band=.5+.5*sin(vP.z*2.4+a*2.);
  c=mix(MADDER,INDIGO,band)*1.15; c=mix(c,GOLD,line(fract(vP.z*.38+a*.16)-.5,.05,.06)*.7);
  float deep=smoothstep(14.,-6.,vP.z);
  c*=mix(.55,1.25,deep)*(.35+.65*max(-n.y,0.)+.4*max(dot(-n,sun),0.));
  c=mix(c,vec3(.30,.17,.075),smoothstep(1.6,.2,vP.y)*(.35+.65*deep)); // desert sand blown in along the bottom
  c+=vec3(1.4,.66,.20)*uLampK*.8/(1.+lampD*lampD*.05);
  alpha=1.-smoothstep(.62,.98,uOwn);
 } else if(vKind<3.5){ // deep in the hollow, before she goes in: desert, a lamp, and someone sitting by it
  vec2 q=vec2(vP.x,(vP.y-4.5)/1.07)/4.2;
  float dune=-.18+.16*sin(q.x*2.6+1.)+.05*sin(q.x*7.);
  c=mix(vec3(.16,.07,.10),vec3(.035,.025,.075),smoothstep(dune,.95,q.y)); // dusk over the far dunes
  c=mix(c,vec3(.34,.20,.10),smoothstep(dune+.02,dune-.25,q.y)); // sand
  c=mix(c,vec3(.20,.11,.055),smoothstep(-.55,-1.,q.y));
  vec2 lp=q-vec2(.34,-.30); c+=vec3(1.5,.72,.24)*uLampK*(exp(-dot(lp,lp)*90.)*2.2+exp(-dot(lp,lp)*9.)*.35);
  vec2 bp=q-vec2(.10,-.34); // seated, cross-legged, head and shoulders against the lamp
  float body=smoothstep(.20,.16,abs(bp.x)*(1.+.9*smoothstep(0.,.34,bp.y)))*smoothstep(-.30,-.24,bp.y)*smoothstep(.40,.32,bp.y);
  float head=smoothstep(.105,.085,length(bp-vec2(-.015,.46)));
  float knees=smoothstep(.30,.24,length((bp-vec2(-.05,-.26))*vec2(1.,2.6)));
  c=mix(c,vec3(.030,.016,.026),max(body,max(head,knees))*.92);
  c+=vec3(1.1,.5,.14)*uLampK*exp(-max(0.,length(q)-.55)*2.2)*.25;
  alpha=1.-smoothstep(.05,.45,uOwn);
 } else if(vKind<4.5){ // the tongue: deep red and blue, a golden pattern, folds, and a fringe
  if(vP.y<-14.7&&fract(vP.x*3.1+.5*sin(vP.x*7.))>.48)discard; // the fringe, strand by strand
  vec2 q=vec2(vP.x*2.3,(2.-vP.y)*2.3+42.);
  float end=min(15.-abs(vP.x),min(2.-vP.y,vP.y+16.))*2.3;
  F=vec2(length(vec2(dFdx(q.x),dFdy(q.x))),length(vec2(dFdx(q.y),dFdy(q.y))))*1.15+1e-4;
  c=carpet(q,end,wet)*1.30;
  float fold=.68+.48*max(0.,sin(vP.x*.55+1.3+.9))*(1.-uOut*.55);
  c*=fold*lit;
  if(vP.y<-14.7)c=mix(c,IVORY*.85,smoothstep(-14.7,-15.6,vP.y)*.8);
  c+=vec3(1.2,.55,.16)*uLampK*.06/(1.+lampD*lampD*.015);
 } else if(vKind<5.5){ // cypresses and blossom standing on the floating carpet, lit from below by its lamps
  float h=clamp((vW.y+8.)/7.,0.,1.);
  c=vPhase>.5?mix(vec3(.30,.085,.09),vec3(.52,.28,.22),h):mix(vec3(.012,.045,.032),vec3(.030,.10,.06),h);
  c*=lit+.5*exp(-max(0.,vW.y+6.)*.35);
  c+=vec3(.95,.42,.14)*pow(max(1.-abs(dot(n,view)),0.),2.)*.55; // a warm rim against the dark
 } else { // its lamps
  float r=dot(vP.xy,vP.xy); if(r>1.)discard;
  float k=exp(-r*60.)*3.2+exp(-r*6.)*.22*(1.-r);
  c=vec3(1.5,.74,.25)*k*uLampK*(.85+.15*sin(uT*2.3+vPhase*17.))*(1.+.18*uKick); alpha=0.;
 }
 c+=her(vW,n)*.55; // her light on what she passes
 float dist=length(uEye-vW);
 c=mix(c,mist(atan(vW.x-uEye.x,uEye.z-vW.z)),(1.-exp(-max(0.,dist-20.)*.0030))*.55*(alpha>0.?1.:0.));
 gl_FragColor=vec4(alpha>0.?c*alpha:c,alpha); // premultiplied; the lamps add light and no alpha
}`
