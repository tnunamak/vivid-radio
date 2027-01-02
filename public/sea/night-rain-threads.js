// The threads of the rain. Each is one thin ribbon with two ways down: straight, and along the ribs, webs and pillars of a hall. One number leads it from one to the other.
// From outside (uOwn 0) they are the whole place: rain that falls in the shape of a great church, a steep roof over the nave, lower aisles, two spires, and a pointed door with gold light deep in it.
// No mist eats them there, and round her they bend aside as round the hand. As she comes in, the shape grows over our heads into endless rain.
import {HER} from "./night-her.js"
export const NOISE = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
/** The hall: half width of the nave, length of a bay, where the vault springs, its crown, and the arches to the aisles. */
export const HALL = {W: 6.2, B: 11, SPRING: 14.5, CROWN: 30, LOW: 7.5, ARCH: 12.2, BAYS: 5, NEAR: 16, TOWER: 10.6}
const F = x => x.toFixed(4), {W, B, SPRING, CROWN, LOW, ARCH} = HALL
const HALF = B / 2
const HEAD = "float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}\n"

// A spire is a rib that leans on a point of its own: kind 0, and its place along the wall says how much higher than the vault it is.
// fall: where it falls (x, z), a number of its own, how thick (less than 0: it falls close round the walker and goes with them).  stand: the pillar it goes to (x, z), the heading away from it, reach to the crown.  more: kind (0 rib, 1 web, 2 wall, 3 stays outside), radius on the pillar, place along the wall, strength.  arc: the arc it runs along, reckoned once in threads() (radius, whole angle, foot height, crown height over a wall).  rank: its place in the budget, spread evenly over the whole church.
// One text, three compilings: CALM is before the great moment (uOpen 0, so every thread still falls straight, k 0), seen from outside (uOwn 0) or from inside (uOwn 1), GREAT is after it (uOpen 1, so k 1 on every thread: the hall is built and the straight fall is gone), and the plain text is everything between. Each cut-out term is exactly zero, or exactly the simpler number, at the state its compiling is used in, and see()/step() swap only at those states, so the picture does not step. uBudget is how much of the church is drawn from where the eye stands (1.08: all of it); a thread whose rank nears it thins and fades, the rest grow wider and brighter by what is missing.
export const RAIN_VERT = HEAD + `
const float SPRING=${F(SPRING)},CROWN=${F(CROWN)},LOW=${F(LOW)},ARCH=${F(ARCH)},HALF=${F(B / 2)};` + /* glsl */`
attribute vec4 fall,stand,more,arc; attribute float rank; uniform vec3 uEye,uWho; uniform vec4 uHerAt; uniform float uOpen,uOwn,uTime,uPixel,uSoft,uBell,uBellTall,uSway,uFocus,uHigh,uBroad,uBudget,uGate,uExit;
#ifdef GREAT
varying vec4 vSilver,vGlow; varying vec3 vHer; varying float vX,vD,vOwn,vKind,vPower,vFar,vWide,vHigh; uniform vec4 uHerLight; uniform vec3 uLampAt; uniform float uDeep,uLit,uMoon,uGoldK,uNave;
#elif defined(CALM)
varying vec4 vSilver; varying vec3 vHer,vP; varying vec2 vGlow; varying float vX,vD,vOwn,vKind,vPower,vFar,vWide; uniform vec4 uHerLight; uniform vec3 uLampAt; uniform float uMoon,uGoldK;
#else
varying float vShaft; varying float vX,vD,vK,vOwn,vKind,vPower,vFar,vY,vWide; varying vec3 vN,vP;
#endif
// along the hall: u 0 at the crown, 1 on the floor. Gives the place, the way from the crown (d), the side that looks into the nave (n), and the direction in which it runs (t)
vec3 built(float u,out float d,out vec3 n,out vec3 t){ vec3 away=vec3(sin(stand.w),0.,cos(stand.w)),P=vec3(stand.x,0.,stand.y)+away*more.y,Y=vec3(0.,1.,0.); float wall=step(1.5,more.x);
  float from=mix(0.,.4,wall),to=mix(.58,.75,wall),a=arc.y*(1.-sat((u-from)/(to-from))),turned=-arc.y/(to-from),c=cos(a),s=sin(a);
  n=mix(away*c-Y*s,vec3(-sign(stand.x),0.,0.),wall); vec3 dir=mix(away,vec3(0.,0.,sign(away.z)),wall),base=mix(P,vec3(stand.x,0.,stand.y)+n*more.y*.6,wall);
  vec3 p=base+dir*(arc.x-arc.x*c)+Y*(arc.z+arc.x*s); d=arc.x*(arc.y-a); t=(dir*s+Y*c)*arc.x*turned;
  if(u>to){ float k=1.-(u-to)/(1.-to); p=base+Y*arc.z*k*k; d=arc.x*arc.y+arc.z*(1.-k*k); t=-Y*2.*arc.z*max(k,.03)/(1.-to); }
  if(u<from){ float low=arc.z+arc.x*sin(arc.y),y=mix(arc.w,low,u/from); p=base+dir*more.z+Y*y; d=low-y; t=-Y*max(arc.w-low,.1)/from; }
  d+=wall*(CROWN-arc.z-arc.x*sin(arc.y)); return p; }
const float ROOM=2.3;
void main(){ float u=position.y,d,k,out_,seen,aside,spire,beside; vec3 n,p,T;
#ifdef GREAT
  float share=uBudget,density=uBudget; if(uExit>0.&&stand.y<4.9&&more.x<1.5&&abs(sin(stand.w))>.55) share*=1.-.58*uExit;
#else
  float share=uBudget*(1.-.34*(1.-uOwn)*(1.-sat((uBudget-.70)/.32))*step(.5,more.x)*(1.-step(2.5,more.x))*(1.-ss(3.5,7.5,abs(fall.x)))),density=share; // over the nave the broad sheets lie over each other many times: from outside there are fewer of them there, each with the light of those that are left out
#endif
  float s=sat((share-rank)/.16+.5); if(s<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float cs=s/(density<.92?density:1.-sq(1.08-density)/.32);
#ifdef CALM
  // straight rain, before the hall is built: only the height of the built shape is wanted, to say where a thread begins. From outside (uOwn 0) it has the outline of the church, inside (uOwn 1) it comes from above our heads
  bool in_=uOwn>.5; if(in_){ seen=fall.w<0.?1.:1.-ss(36.,54.,uEye.z-fall.y); if(seen<=0.||(fall.w>0.&&fall.y>uEye.z+1.&&stand.y>uEye.z+12.)){gl_Position=vec4(2.,2.,2.,1.);return;} } else seen=1.;
  float wall=step(1.5,more.x),from=mix(0.,.4,wall),to=mix(.58,.75,wall),a=arc.y*(1.-sat((u-from)/(to-from))),cy=arc.z+arc.x*sin(a),ty=cos(a)*arc.x*(-arc.y/(to-from));
  if(u>to){ float q=1.-(u-to)/(1.-to); cy=arc.z*q*q; ty=-2.*arc.z*max(q,.03)/(1.-to); }
  if(u<from){ float low=arc.z+arc.x*sin(arc.y); cy=mix(arc.w,low,u/from); ty=-max(arc.w-low,.1)/from; }
  spire=step(.01,more.z)*(1.-step(.5,more.x)); cy*=1.+more.z*spire; ty*=1.+more.z*spire;
  float y=cy+9.*sq(1.-ss(0.,.4,u)),fx=abs(fall.x); beside=mod(fall.y-uWho.z+ROOM,2.*ROOM)-ROOM;
  fx=fx>12.4&&spire<.5?12.4-fract(fall.z*91.)*7.:fx; vec2 mid=stand.xy+vec2(sin(stand.w),cos(stand.w))*stand.z; float high=mix(fx<6.6?35.-2.1*fx:16.5-.6*(fx-6.6),45.-9.*length(fall.xy-mid),spire); if(!in_) y*=high/(39.+10.*spire);
  // behind the door, where the rain is thinned to nothing so that one sees the lamp, a thread ends at the top of the arch: nobody sees the rest of it, and a phone works it out for every dot. Within the last metres, where her own light falls on it, it comes down again
  if(!in_){ float z=fall.w<0.?beside+uWho.z:fall.y,most=(fall.w<0.?abs(fall.x)+.9*(uBroad-1.)*abs(fall.x):fx*uBroad)+mix(.1,1.05,step(.5,more.x)*(1.-step(2.5,more.x)))+uHerAt.w*1.75*uBroad*(1.-ss(2.5,9.5,abs(z-uHerAt.z+1.5)));
    y=max(y,(10.4-10.8*pow(max(most/uBroad/4.7,0.),1.7))*step(most,4.2*uBroad)*step(-31.,z)*step(z,10.5)*ss(10.,17.,uEye.z-16.)); }
  vec2 o=fall.w<0.?vec2(fall.x*(1.+.9*(uBroad-1.)),beside):vec2(sign(fall.x)*fx*uBroad+.05*sin(uTime*.4+fall.z*40.+y*.3)*uSway,fall.y)-uWho.xz; float r=max(length(o),.02),m_=max(1.-sq(min(y/uBellTall,1.)),0.),b=uBell*sqrt(m_),wide1=pow(max(sq(sq(r))*r+sq(sq(b))*b+1e-9,0.),.2); o/=r;
  vec3 av=vec3(uWho.x+o.x*wide1,y,uWho.z+o.y*wide1),ta=vec3(0.,-1.,0.); vec2 oh=av.xz-uHerAt.xz; oh.x=abs(oh.x)*(fall.x*uBroad+(fall.w<0.?uWho.x:0.)<uHerAt.x?-1.:1.); /* a thread keeps to one side of her all the way down */ float rh=max(length(oh),.02),hy=y-uHerAt.y,bh=uHerAt.w*1.15*sqrt(max(1.-sq(hy/max(uHerAt.w*2.6,.01)),0.)),wideh=pow(max(sq(sq(rh))*rh+sq(sq(bh))*bh+1e-9,0.),.2);
  if(in_){ aside=0.; av.xz=uHerAt.xz+oh/rh*wideh; } else {
  // at the gate they part before her like a curtain that is drawn to both sides: from 9 m before she is there, open down to the floor, and a point at the top
  float fx_=abs(oh.x),rise_=sat(1.-max(hy,0.)/(uHerAt.w*5.4+.01)),open_=uHerAt.w*1.75*uBroad*sqrt(rise_)*(1.-ss(2.5,9.5,abs(oh.y+1.5))),side_=pow(max(sq(sq(fx_))+sq(sq(open_))+1e-9,0.),.25); aside=sat((side_-fx_)/max(uHerAt.w,.01)); av.xz=uHerAt.xz+vec2((oh.x<0.?-1.:1.)*side_,oh.y); }
  ta.xz=o*b*b*b/sq(sq(wide1))*sq(uBell/uBellTall)*y;
  float e=sat(u/.4),drop=abs(ty)+18.*(1.-e*e*(3.-2.*e))*6.*e*(1.-e)/.4+.01;
  p=av; d=39.-y; n=vec3(o.x,0.,o.y)*sat((wide1-r)/max(uBell,.1)*2.5); T=ta*drop; k=0.; out_=1.-uOwn;
#else
  // rain too far off to be seen in the quiet, or wholly behind us, is not drawn: one answer for a whole thread
  seen=max(max(fall.w<0.?1.:1.-ss(36.,54.,uEye.z-fall.y),ss(0.,.25,uOpen)),1.-uOwn); if(seen<=0.||(uOwn>.5&&fall.w>0.&&fall.y>uEye.z+1.&&stand.y>uEye.z+12.)){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 c=built(u,d,n,T); spire=step(.01,more.z)*(1.-step(.5,more.x)); out_=1.-uOwn; c.y*=1.+more.z*spire; T.y*=1.+more.z*spire; float y=c.y+9.*sq(1.-ss(0.,.4,u)),fx=abs(fall.x); beside=mod(fall.y-uWho.z+ROOM,2.*ROOM)-ROOM;
#ifdef GREAT
  // the hall stands: the straight fall, the bell and the curtain are gone, but from outside the threads still part round her
  aside=0.; if(uOwn<1.){ fx=fx>12.4&&spire<.5?12.4-fract(fall.z*91.)*7.:fx; vec2 mid=stand.xy+vec2(sin(stand.w),cos(stand.w))*stand.z; float high=mix(fx<6.6?35.-2.1*fx:16.5-.6*(fx-6.6),45.-9.*length(fall.xy-mid),spire); float yy=y*mix(high/(39.+10.*spire),1.,uOwn);
    vec2 o=fall.w<0.?vec2(fall.x*(1.+.9*(uBroad-1.)),beside):vec2(sign(fall.x)*fx*uBroad+.05*sin(uTime*.4+fall.z*40.+yy*.3)*uSway,fall.y)-uWho.xz; float r=max(length(o),.02),m_=max(1.-sq(min(yy/uBellTall,1.)),0.),b=uBell*sqrt(m_)*m_,wide1=pow(max(sq(sq(r))*r+sq(sq(b))*b+1e-9,0.),.2); o/=r;
    vec2 oh=vec2(uWho.x+o.x*wide1,uWho.z+o.y*wide1)-uHerAt.xz; oh.x=abs(oh.x)*(fall.x*uBroad+(fall.w<0.?uWho.x:0.)<uHerAt.x?-1.:1.);
    float fx_=abs(oh.x),hy=yy-uHerAt.y,rise_=sat(1.-max(hy,0.)/(uHerAt.w*5.4+.01)),open_=uHerAt.w*1.75*uBroad*sqrt(rise_)*(1.-ss(2.5,9.5,abs(oh.y+1.5))),side_=pow(max(sq(sq(fx_))+sq(sq(open_))+1e-9,0.),.25); aside=sat((side_-fx_)/max(uHerAt.w,.01)); }
  c.y*=uHigh; T.y*=uHigh; c.x*=uBroad; T.x*=uBroad; p=c; k=1.;
#else
  // how it falls: straight, and aside round the dry bell. At the great moment the bell grows, and what it pushes away becomes the hall
  // the outline of the church, as high as the rain begins there
  fx=fx>12.4&&spire<.5?12.4-fract(fall.z*91.)*7.:fx; vec2 mid=stand.xy+vec2(sin(stand.w),cos(stand.w))*stand.z; float high=mix(fx<6.6?35.-2.1*fx:16.5-.6*(fx-6.6),45.-9.*length(fall.xy-mid),spire); y*=mix(high/(39.+10.*spire),1.,uOwn);
  vec2 o=fall.w<0.?vec2(fall.x*(1.+.9*(uBroad-1.)),beside):vec2(sign(fall.x)*fx*uBroad+.05*sin(uTime*.4+fall.z*40.+y*.3)*uSway,fall.y)-uWho.xz; float r=max(length(o),.02),m_=max(1.-sq(min(y/uBellTall,1.)),0.),b=uBell*sqrt(m_)*mix(1.,m_,sat(uOpen*6.)),wide1=pow(max(sq(sq(r))*r+sq(sq(b))*b+1e-9,0.),.2); o/=r;
  vec3 av=vec3(uWho.x+o.x*wide1,y,uWho.z+o.y*wide1),ta=vec3(0.,-1.,0.); vec2 oh=av.xz-uHerAt.xz; oh.x=abs(oh.x)*(fall.x*uBroad+(fall.w<0.?uWho.x:0.)<uHerAt.x?-1.:1.); /* a thread keeps to one side of her all the way down */ float rh=max(length(oh),.02),hy=y-uHerAt.y,bh=uHerAt.w*1.15*sqrt(max(1.-sq(hy/max(uHerAt.w*2.6,.01)),0.)),wideh=pow(max(sq(sq(rh))*rh+sq(sq(bh))*bh+1e-9,0.),.2);
  float fx_=abs(oh.x),rise_=sat(1.-max(hy,0.)/(uHerAt.w*5.4+.01)),open_=max(uHerAt.w*1.75*uBroad*sqrt(rise_)*(1.-ss(2.5,9.5,abs(oh.y+1.5))),uGate*4.9*uBroad*sqrt(max(1.-y/11.,0.))*(1.-ss(4.,10.,abs(av.z-16.)))),side_=pow(max(sq(sq(fx_))+sq(sq(open_))+1e-9,0.),.25); aside=sat((side_-fx_)/max(uHerAt.w,.01));
  av.xz=uHerAt.xz+mix(vec2((oh.x<0.?-1.:1.)*side_,oh.y),oh/rh*wideh,uOwn); ta.xz=o*b*b*b/sq(sq(wide1))*sq(uBell/uBellTall)*y;
  vec3 na=vec3(o.x,0.,o.y)*sat((wide1-r)/max(uBell,.1)*2.5);
  // the turn from the one to the other: the floor first, the crown last, the far pillars after the near ones
  float late=.34*(1.-u)+.26*sat(abs(stand.y-uWho.z)/90.)+.14*fract(fall.z*7.),x=sat(uOpen*1.74-late); k=max(x*x*(3.-2.*x),uGate*(1.-ss(5.,13.,stand.y))); float e=sat(u/.4),drop=abs(T.y)+18.*(1.-e*e*(3.-2.*e))*6.*e*(1.-e)/.4+.01; c.y*=uHigh; T.y*=uHigh; c.x*=uBroad; T.x*=uBroad;
  p=mix(av,c,k); d=mix(39.-y,d,k); n=mix(na,n,k); T=mix(ta*drop,T,k)+vec3(c.x-av.x,0.,c.z-av.z)*6.*x*(1.-x)*.34;
#endif
#endif
  T/=max(length(T),1e-4);
  vec3 v=uEye-p; float far=length(v); v/=max(far,.01); vec3 side=cross(T,v); side/=max(length(side),.05);
  float web=step(.5,more.x)*(1.-step(2.5,more.x)),wide=mix(abs(fall.w),mix(.10,.30,more.w)*mix(.50,1.05,k)+.75*out_*(1.-k),web)+spire*out_*(1.-k)*.10; // from outside the webs are broad sheets of rain, so that the church has a body and the sea does not shine through it
  float tip=mix(1.,ss(0.,.30,u),out_*(1.-k)); float blur=uFocus*abs(1./max(far,.6)-1./13.)*far*.055*(1.-step(13.,far));
#if !defined(GREAT) && !defined(CALM)
  blur*=1.-.92*uGate;
#endif
  float w=max(wide+blur,uPixel*far*mix(.62,1.05,web)*(1.+.4*uSoft)); vPower=more.w*mix(wide/w,min(1.,wide/w*mix(1.,2.,ss(25.,90.,far))),out_)*seen*mix(1.,ss(0.,.42,u),step(.72,abs(cos(stand.w)))*step(stand.y,uEye.z)*k)*(fall.w<0.?mix((1.-ss(.6*ROOM,ROOM,abs(beside)))*(1.-.85*ss(.45*ROOM,ROOM,abs(fall.x))),1.,k):1.); w*=.15+.85*tip; vPower*=ss(0.,.5,tip)*(1.+1.5*out_*aside)*mix(1.,mix(.30,1.,ss(9.,34.,far)),web*out_); // from outside each thread begins as a point, and not with a cut
  // the budget: what is left grows wider and brighter by what is missing, the webs narrower and brighter still, so the light in each square metre stays
  float narrow=mix(1.,mix(1.,.60,sat((1.08-uBudget)/.75)),web*out_),ws=sqrt(sqrt(cs)); w*=ws*narrow; vPower*=cs/ws/narrow; vWide=w/(uPixel*far);
  float cut=1.;
#ifdef GREAT
  cut=mix(min(1.,1.04*sqrt(3.5066/mix(3.5,15.,(1.-uOwn)*(1.-ss(0.,10.,p.y))))),1.,web); // outside the line of a rib is narrower than its strip: nothing is drawn where there is nothing of it
#endif
  vX=position.x*cut; vD=d; vOwn=fall.z; vKind=web; vFar=far;
#ifdef GREAT
  // The light on the built hall changes slowly along a thread, so it is told at its rows and not for every dot, of which there are many layers: the dots then only need the line, its drops and its foot.
  vec3 L=normalize(vec3(-.55,.35,.62)),hd=uHerAt.xyz-p,g=uLampAt-p; float shaft=ss(.50,.64,u)*(1.-step(1.5,more.x)),lam=dot(n,L)*.5+.5,mist=exp(-max(far-8.,0.)/58.*mix(.05,1.,uOwn)); lam=mix(.55,lam*lam*lam*1.9+.04+.20*sat(-n.y),sat(dot(n,n)));
  vec3 silver=mix(vec3(.50,.66,1.),vec3(.86,.93,1.),lam); float hr=dot(hd,hd),hs=dot(hd,L),shade=1.-.68*step(0.,hs)*(1.-ss(uHerAt.w*.35,uHerAt.w*1.45+1e-4,length(hd-L*hs))),hk=1./(1.+hr*uHerLight.w),gd=length(g);
  // the vault goes on opening arch by arch into the depth, and a lamp wakes in each side aisle as its arch opens; slow curtains of rain travel the nave
  float bay=clamp(floor((16.-p.z)/11.),0.,5.),wake=ss(2.+bay*2.4,4.4+bay*2.4,uNave),dz=mod(p.z-10.5+5.5,11.)-5.5,side1=abs(p.x)/uBroad-6.2,dy=p.y-4.2,curtain=(.74+.26*wake)*(1.+.14*wake*sin(p.z*.45-uTime*.30+fall.z*6.28)),out1=mix(1.15,1.,uOwn);
  vPower*=ss(1.2,5.,far); vHigh=p.y; vSilver=vec4(silver*(lam*mist*mix(mix(1.35,.62,web),mix(.50,.16,web),shaft)*(.30+.70*(1.-ss(uDeep-7.,uDeep+7.,uWho.z-p.z)))*uMoon*uLit*shade*curtain*out1),mist);
  vGlow=vec4(uGoldK*mix(1.,.42,shaft)*(.22+.78*sat(dot(n,g/max(gd,.1))*.5+.5))/(1.+sq(gd/15.))*curtain*out1,mist*wake*exp(-side1*side1/10.-dz*dz/16.-dy*dy/10.)*.55*out1,mist*curtain*out1,out1);
  vHer=silver*uHerLight.rgb*(mix(.55,1.,uOwn)*max((dot(v,hd)*inversesqrt(hr+1e-4)+.08)/1.08,0.)*hk*sqrt(hk)*mist*out1);
#elif defined(CALM)
  // the same in the quiet rain: the silver with the haze, the gold of the lamp and her light; the door, her shadow and the beam have edges, they stay with the dots
  vec3 L=normalize(vec3(-.55,.35,.62)),hd=uHerAt.xyz-p,g=uLampAt-p; float lam=dot(n,L)*.5+.5,mist=exp(-max(far-8.,0.)/mix(400.,20.,uOwn)),hr=dot(hd,hd),hk=1./(1.+hr*uHerLight.w),gd=length(g),out1=mix(1.25+.75*sat((far-35.)*.0133),1.,uOwn); /* far off the haze takes two thirds of it */ lam=mix(.55,lam*lam*lam*1.9+.04+.20*sat(-n.y),sat(dot(n,n)));
  vec3 silver=mix(vec3(.50,.66,1.),vec3(.86,.93,1.),lam)*mix(vec3(1.),vec3(.66,.90,1.36),out_); vPower*=ss(1.2,5.,far); vP=p; vSilver=vec4(silver*(lam*mist*uMoon*mix(1.,.75+.9*fall.z,out_)*out1),mist);
  vGlow=vec2(uGoldK*mix(1.,.42,ss(.50,.64,u)*(1.-step(1.5,more.x)))*(.22+.78*sat(dot(n,g/max(gd,.1))*.5+.5))/(1.+sq(gd/mix(15.,5.,uOwn)))*out1,out1); vHer=silver*uHerLight.rgb*(mix(.55,1.,uOwn)*max((dot(v,hd)*inversesqrt(hr+1e-4)+.08)/1.08,0.)*hk*sqrt(hk)*mist*out1);
#else
  vK=k; vShaft=ss(.50,.64,u)*(1.-step(1.5,more.x)); vN=n; vP=p; vY=u;
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(p+side*position.x*cut*w,1.); }`

export const RAIN_FRAG = HEAD + HER + /* glsl */`
#ifdef GREAT
// the built hall: its light comes from the rows (RAIN_VERT)
uniform float uSoft,uFall,uWave,uWaveGlow,uOwn;
varying vec4 vSilver,vGlow; varying vec3 vHer; varying float vX,vD,vOwn,vKind,vPower,vFar,vWide,vHigh;
void main(){ float shed=1.-uOwn,line,own=vOwn,show=1.;
  if(vKind<.5) line=exp(-vX*vX*mix(3.5,15.,shed*(1.-ss(0.,10.,vHigh))))-.03; // outside, a bundle narrows as it runs out below, and does not end in a cut
  else { float c=(vX+vOwn*7.)*3.,h=fract(floor(c)*.381966+vOwn*53.7),f=fract(c)-.5; show=(1.-.5*uSoft)*(1.-ss(.25,.75,3./vWide)); line=mix(.42,exp(-f*f*40.)*(.5+h),show)*(1.-ss(.75,1.,abs(vX))); own=fract(h*7.31); } // a web carries several fine threads side by side
  // drops: long soft streaks that run down it
  float run=vD*.095-uFall*(.75+.5*own)+own*37.,a=fract(run),b=fract(run*2.7+own*11.),drop=mix(.45,mix(.41,ss(0.,.75,a)*(1.-ss(.88,1.,a)),show)*1.1+.16*ss(.2,.8,b)*(1.-ss(.85,1.,b)),1.-ss(40.,110.,vFar));
  float foot=ss(0.,mix(1.1,.5,ss(5.,16.,vFar))+14.*shed*(.45+1.15*vOwn),vHigh); foot=mix(foot,foot*foot*foot,shed); line*=vPower; // each thread runs out at its own height, into water at its foot
  vec3 col=vSilver.rgb*mix(.30+.95*drop,.10+1.45*drop*drop*(.4+1.2*own),1.-.5*ss(50.,100.,vFar))+vec3(1.,.58,.22)*(vGlow.x*(.15+.95*drop*drop)+vGlow.y*(.35+.65*drop))+vHer;
  float w=(vD-uWave)/2.2; if(uWaveGlow>0.&&abs(w)<4.) col+=vec3(.75,.88,1.)*(vGlow.z*uWaveGlow*exp(-w*w)*(.4+drop)); // the low notes: a wave of brighter drops comes down from the crown
  col=(col*foot+vec3(.10,.17,.32)*(shed*(1.-ss(0.,2.8,vHigh))*(.30+.70*drop)*.45*vGlow.w))*line;
  float solid=min(1.,line*.5*foot*vSilver.a); if(solid+col.r+col.g+col.b<.0012) discard; /* a hundred layers of nearly nothing would still darken what is behind them */ gl_FragColor=vec4(col,solid); }
#elif defined(CALM)
// the quiet rain: its light comes from the rows too
uniform float uSoft,uBroad,uFall,uOwn; uniform vec3 uWho,uEye;
varying vec4 vSilver; varying vec3 vHer,vP; varying vec2 vGlow; varying float vX,vD,vOwn,vKind,vPower,vFar,vWide;
void main(){ float x=vX,out_=1.-uOwn,many=3.+5.*out_,own=vOwn,show=1.,line;
  // the door: inside a pointed arch the rain is thin, a fine curtain at the front and nothing behind it, so that one sees through to the lamp; and the gold lies on the threads round it
  float dx=abs(vP.x)/uBroad/4.7,arch=10.8*(1.-pow(max(dx,1e-3),1.7)),in_=ss(-37.,-31.,vP.z)*(1.-ss(.90,1.04,dx))*(1.-ss(arch-.3,arch+1.5,vP.y)),front=ss(10.5,13.,vP.z),edge=length(vec2(max(dx-1.,0.)*4.7,max(vP.y-max(arch,0.),0.))),cut=1.-out_*in_*mix(.97,mix(.12,.97,vKind),front),sheet=vKind*out_*(1.-x*x); vec3 hd=uHerAt.xyz-vP; float hr=dot(hd,hd);
  // nothing of it would be seen: the rest of the work is for those that are. Towards the gate one thread after the other is worked out in full again, so that there the picture is the one that comes next
  if(out_>.5){ float k=sat(ss(9.,19.,uEye.z-16.)*2.-vOwn); if(cut<.05*k&&hr*uHerLight.w>5.||vPower<.004*k) discard; }
  if(vKind<.5) line=exp(-x*x*3.5)-.03;
  else { float c=(x+vOwn*7.)*many,h=fract(floor(c)*.381966+vOwn*53.7),f=fract(c)-.5; show=(1.-.5*uSoft)*(1.-ss(.25,.75,many/vWide)) /* by its own width, not by the size of the picture, which changes at the gate */; line=mix(.42,exp(-f*f*40.)*(.5+h),show)*(1.-ss(.75,1.,abs(x))); own=fract(h*7.31); } // a web carries several fine threads side by side
  // drops: long soft streaks that run down it
  float run=vD*.085-uFall*(.75+.5*own)+own*37.,a=fract(run),b=fract(run*2.7+own*11.),drop=mix(.45,mix(.41,ss(0.,.75,a)*(1.-ss(.88,1.,a)),show)*1.1+.16*ss(.2,.8,b)*(1.-ss(.85,1.,b)),1.-ss(40.,110.,vFar));
  vec3 L=normalize(vec3(-.55,.35,.62)); float hs=dot(hd,L),shade=1.-.68*step(0.,hs)*(1.-ss(uHerAt.w*.35,uHerAt.w*1.45+1e-4,length(hd-L*hs))),light=shade;
  // in the quiet one slanting beam from the upper left finds the rain round the walker
  if(uOwn>.5){ vec3 w=vP-uWho; float beam=exp(-sq((w.x+.15+w.y*.42)/(uBroad*1.7+.16*max(w.y,0.)))-sq(w.z/mix(14.,6.,step(0.,w.z))))*(1.-.5*ss(6.,22.,w.y)); light*=(.16+.34*(uBroad-1.)+2.7*beam)*(.25+1.5*vOwn*vOwn); }
  float foot=ss(0.,mix(1.1,.5,ss(5.,16.,vFar))+out_*(1.+5.*vKind*sat((12.-vP.z)*.143)),vP.y)*(.35+.65*ss(3.,11.,vFar)); // each thread runs out into water at its foot
  vec3 col=(vSilver.rgb*(light*(.30+.95*drop))+vec3(1.,.58,.22)*(vGlow.x*(.35+.65*drop)))*line; col+=vec3(.0062,.0105,.028)*(sheet*(.35+.9*drop)*(1.+.9*ss(3.,26.,vP.y))*vGlow.y);
  col=col*cut+vec3(1.,.50,.16)*(line*out_*(1.-in_)*(.35+.65*drop)*1.7/(1.+1.1*edge*edge)*mix(.60,1.,front)*(1.-.45*vKind)*vGlow.y)+vHer*line; float power=vPower*foot; col*=power;
  float solid=min(1.,(line*(.5+out_*.3)+.42*sheet)*power*vSilver.a*cut); if(solid+col.r+col.g+col.b<.0012) discard; gl_FragColor=vec4(col,solid); }
#else
uniform float uSoft,uBroad,uDeep,uFall,uLit,uWave,uWaveGlow,uChoir,uTime,uMoon,uGoldK,uOwn,uNave; uniform vec3 uWho,uLampAt,uEye;
varying float vShaft,vX,vD,vK,vOwn,vKind,vPower,vFar,vY,vWide; varying vec3 vN,vP;
void main(){ float x=vX;
  float shed=(1.-uOwn)*vK,many=3.+5.*(1.-uOwn)*(1.-vK),runK=mix(.085,.095,vK),out_=(1.-uOwn)*(1.-vK); vec3 tint=mix(vec3(1.),vec3(.66,.90,1.36),out_);
  // the door: inside a pointed arch the rain is thin, a fine curtain at the front and nothing behind it, so that one sees through to the lamp; and the gold lies on the threads round it
  float dx=abs(vP.x)/uBroad/4.7,arch=10.8*(1.-pow(max(dx,1e-3),1.7)),in_=ss(-37.,-31.,vP.z)*(1.-ss(.90,1.04,dx))*(1.-ss(arch-.3,arch+1.5,vP.y)),front=ss(10.5,13.,vP.z),edge=length(vec2(max(dx-1.,0.)*4.7,max(vP.y-max(arch,0.),0.))),cut=1.-out_*in_*mix(.97,mix(.12,.97,vKind),front),sheet=vKind*out_*(1.-x*x);
  float one=exp(-x*x*mix(3.5,15.,shed*(1.-ss(0.,10.,vP.y))))-.03; /* outside, a bundle narrows as it runs out below, and does not end in a cut */
  // a web carries several fine threads side by side
  float c=(x+vOwn*7.)*many,show=(1.-.5*uSoft)*(1.-ss(.25,.75,many/vWide)) /* by its own width, not by the size of the picture, which changes at the gate */,cell=floor(c),h=fract(cell*.381966+vOwn*53.7),f=fract(c)-.5,fine=mix(.42,exp(-f*f*40.)*(.5+h),show)*(1.-ss(.75,1.,abs(x)));
  float line=mix(one,fine,vKind),own=mix(vOwn,fract(h*7.31),vKind);
  // drops: long soft streaks that run down it
  float run=vD*runK-uFall*(.75+.5*own)+own*37.,a=fract(run),drop=ss(0.,.75,a)*(1.-ss(.88,1.,a)),b=fract(run*2.7+own*11.); drop=mix(.45,mix(.41,drop,mix(1.,show,vKind))*1.1+.16*ss(.2,.8,b)*(1.-ss(.85,1.,b)),1.-ss(40.,110.,vFar));
  vec3 L=normalize(vec3(-.55,.35,.62)); float lam=dot(vN,L)*.5+.5; lam=mix(.55,lam*lam*lam*1.9+.04+.20*sat(-vN.y),sat(dot(vN,vN)));
  vec3 silver=mix(vec3(.50,.66,1.),vec3(.86,.93,1.),lam)*tint;
  float near=ss(1.2,5.,vFar);
  float mist=exp(-max(vFar-8.,0.)/mix(20.,58.,vK)*mix(.05,1.,uOwn));
  // in the quiet one slanting beam from the upper left finds the rain round the walker
  vec3 w=vP-uWho; float beam=exp(-sq((w.x+.15+w.y*.42)/(uBroad*1.7+.16*max(w.y,0.)))-sq(w.z/mix(14.,6.,step(0.,w.z))))*(1.-.5*ss(6.,22.,w.y)); float light=mix((.16+.34*(uBroad-1.)+2.7*beam)*(.25+1.5*vOwn*vOwn),1.,vK);
  float dropF=mix(.30+.95*drop,.10+1.45*drop*drop*(.4+1.2*own),vK*(1.-.5*ss(50.,100.,vFar))),lightF=mix(light,.75+.9*vOwn,out_),lastF=mix(1.,mix(mix(1.35,.62,vKind),mix(.50,.16,vKind),vShaft)*(.30+.70*(1.-ss(uDeep-7.,uDeep+7.,uWho.z-vP.z))),vK),litF=mix(1.,uLit,vK),goldDen=mix(5.,15.,max(vK,1.-uOwn)),goldDrop=mix(.35+.65*drop,.15+.95*drop*drop,vK);
  float shade=herShade(vP,L); vec3 herL=her(vP,normalize(uEye-vP));
  float e=line*vPower*near*dropF*lam*mist*lightF*lastF; vec3 col=silver*e*uMoon*litF*shade;
  // the small gold light at the end of the hall
  vec3 g=uLampAt-vP; float gd=length(g); col+=vec3(1.,.58,.22)*line*vPower*near*uGoldK*mix(1.,.42,vShaft)*goldDrop*(.22+.78*sat(dot(vN,g/max(gd,.1))*.5+.5))/(1.+sq(gd/goldDen));
  col+=vec3(.0062,.0105,.028)*sheet*vPower*near*(.35+.9*drop)*(1.+.9*ss(3.,26.,vP.y)); col*=cut; col+=vec3(1.,.50,.16)*line*vPower*near*out_*(1.-in_)*(.35+.65*drop)*1.7/(1.+1.1*edge*edge)*mix(.60,1.,front)*(1.-.45*vKind);
  // the low notes: a wave of brighter drops comes down from the crown
  col+=vec3(.75,.88,1.)*line*vPower*near*mist*uWaveGlow*vK*(exp(-sq((vD-uWave)/2.2))*(.4+drop));
  // the vault goes on opening arch by arch into the depth, and a lamp wakes in each side aisle as its arch opens; slow curtains of rain travel the nave
  float bay=clamp(floor((16.-vP.z)/11.),0.,5.),wake=ss(2.+bay*2.4,4.4+bay*2.4,uNave),dz=mod(vP.z-10.5+5.5,11.)-5.5,side1=abs(vP.x)/uBroad-6.2,dy=vP.y-4.2;
  col*=mix(1.,.74+.26*wake,vK)*(1.+.14*vK*wake*sin(vP.z*.45-uTime*.30+vOwn*6.28));
  col+=vec3(1.,.58,.22)*line*vPower*near*mist*vK*wake*exp(-side1*side1/10.-dz*dz/16.-dy*dy/10.)*.55*(.35+.65*drop);
  float foot=ss(0.,mix(1.1,.5,ss(5.,16.,vFar))+1.0*out_+5.*out_*vKind*sat((12.-vP.z)*.143)+14.*shed*(.45+1.15*vOwn),vP.y)*mix(.35+.65*ss(3.,11.,vFar),1.,vK); foot=mix(foot,foot*foot*foot,shed);
  col*=foot; /* each thread runs out at its own height, into water at its foot */
  col+=vec3(.10,.17,.32)*line*vPower*near*shed*(1.-ss(0.,2.8,vP.y))*(.30+.70*drop)*.45;
  col+=silver*mix(.55,1.,uOwn)*herL*line*vPower*near*mist*foot; col*=mix(mix(1.25+.75*sat((vFar-35.)*.0133),1.15,vK),1.,uOwn);
  float solid=min(1.,(line*.5+out_*line*.3+.42*sheet)*vPower*near*foot*mist*cut); if(solid+col.r+col.g+col.b<.0012) discard; /* a hundred layers of nearly nothing would still darken what is behind them */ gl_FragColor=vec4(col,solid); }
#endif`

/** Strips, one for each thread: the pieces along it are the rows in `n` (a count, or the places themselves), and three lists of four numbers for each, with its arc and its rank. They are given from far to near. Rank is spread by the golden ratio over the list as given, which is far to near by bay, so a budget thins every bay alike and empties none. */
export function* threads(THREE, list, n = 16) {
  const rows = Array.isArray(n) ? n : Array.from({length: n + 1}, (_, j) => j / n), m = rows.length - 1
  const g = new THREE.InstancedBufferGeometry(), at = new Float32Array((m + 1) * 6), ix = new Uint16Array(m * 6), N = list.length, fall = new Float32Array(N * 4), stand = new Float32Array(N * 4), more = new Float32Array(N * 4), arc = new Float32Array(N * 4), rank = new Float32Array(N)
  for (let j = 0; j <= m; j++) at.set([-1, rows[j], 0, 1, rows[j], 0], j * 6)
  for (let j = 0; j < m; j++) ix.set([j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2], j * 6)
  for (let i = 0; i < N; i++) { const t = list[i]; fall.set(t.fall, i * 4); stand.set(t.stand, i * 4); more.set(t.more, i * 4); rank[i] = t.rank ?? (i * .6180339887) % 1
    const wall = t.more[0] >= 1.5, R = wall ? B / 2 : t.stand[2] - t.more[1], h = wall ? ARCH - LOW : CROWN - SPRING, r = (R * R + h * h) / (2 * R), most = Math.acos(Math.max(-1, Math.min(1, 1 - (wall ? Math.min(t.more[2], R) : R) / r))), rr = (HALF * HALF + (CROWN - SPRING) ** 2) / (2 * HALF), top = wall ? SPRING + Math.sqrt(Math.max(rr * rr - (rr - t.more[2]) ** 2, 0)) : 0
    arc.set([r, most, wall ? LOW : SPRING, top], i * 4); if (i % 400 === 399) yield "threads" }
  g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute("fall", new THREE.InstancedBufferAttribute(fall, 4)); g.setAttribute("stand", new THREE.InstancedBufferAttribute(stand, 4)); g.setAttribute("more", new THREE.InstancedBufferAttribute(more, 4)); g.setAttribute("arc", new THREE.InstancedBufferAttribute(arc, 4)); g.setAttribute("rank", new THREE.InstancedBufferAttribute(rank, 1)); g.instanceCount = N; return g
}

/** Which thread goes where. */
export function* plot(random) {
  const list = [], {BAYS, NEAR, TOWER} = HALL, diagonal = Math.atan2(B / 2, W), reach = f => Math.min(W / Math.max(Math.abs(Math.cos(f)), 1e-3), B / 2 / Math.max(Math.abs(Math.sin(f)), 1e-3))
  // the choir: pillars in a half circle, their ribs meet in one point, and slender shafts stand between them
  const end = NEAR - BAYS * B, apse = (a, kind, r, power, fat) => { const x = Math.sin(a) * W, z = end - Math.cos(a) * W; list.push({fall: [x * 2.2 + (random() - .5) * 9, z - random() * 9, random(), fat], stand: [x, z, W, Math.atan2(-x, end - z)], more: [kind, r, 0, power]}) }
  for (let i = 0; i < 28; i++) apse((i + .5) / 28 * Math.PI - Math.PI / 2, 0, 0, .28 + .2 * random(), .02)
  for (let j = -2; j <= 2; j++) for (let i = 0; i < 12; i++) apse(j * Math.PI / 6 + (random() - .5) * .07, 0, .1 * random(), .6 + .5 * random(), .03)
  // the two spires beside the door: eight shafts round each, whose ribs meet in its point
  const spires = () => { for (const s of [-1, 1]) for (let j = 0; j < 8; j++) for (let i = 0; i < 22; i++) { const a = (j + .5 + (random() - .5) * .45) / 8 * Math.PI * 2, x = s * TOWER, z = NEAR - 3, r = 2.5 * Math.sqrt(random()), b = random() * Math.PI * 2
    list.push({fall: [x + Math.sin(b) * r, z + Math.cos(b) * r, random(), .014 + .02 * random() ** 2], stand: [x + Math.sin(a) * 2.5, z + Math.cos(a) * 2.5, 2.5, Math.atan2(-Math.sin(a), -Math.cos(a))], more: [0, .34 * random(), .36, .6 + .9 * random() ** 2]}) } }
  for (let b = BAYS; b >= 0; b--) { if (b === 1) { spires(); yield "spires" } const z = NEAR - b * B, far = b / BAYS
    for (const s of [-1, 1]) {
      const x = s * W, head = f => Math.atan2(-s * Math.cos(f), Math.sin(f)) // f 0 over the nave, a quarter turn along the wall
      const put = (f, kind, r, q, power, fat) => { const at = b === 0 && kind === 0 ? [s * 6.5 * random(), z - 1 - 1.3 * random()] /* the front, with the door and the rose over it */ : kind === 0 && far < .7 && random() < .42 ? null : [s * random() * 2.1 * W * (random() < .25 ? 1.9 : 1), b === 0 ? z - 1 - random() * B / 2 : z + (random() - .5) * B]; list.push({fall: at ? [...at, random(), fat] : [(random() * 2 - 1) * 2.3, random() * 40, random(), -fat * .8], stand: [x, z, reach(f), head(f)], more: [kind, r, q, power]}) }
      const last = b === BAYS, distant = far > .55, n = distant ? 6 : 11, more = distant ? 1.45 : 1.08
      for (const f of [0, diagonal, -diagonal, Math.PI / 2, -Math.PI / 2]) { const strong = f === 0 ? 1.25 : 1; if (last && f < 0) continue; for (let i = 0; i < n * strong; i++) { const a = random() * 2 - 1; put(f + a * .075, 0, .52 + .09 * random(), 0, (.3 + .8 * random() ** 2) * (f === 0 ? 1.15 : .9) * more, .011 + .020 * random() ** 3) } }
      for (let i = 0, N = distant ? 16 : 27; i < N; i++) { const f = (i + random()) / N * Math.PI - Math.PI / 2; if (!last || f > 0) put(f, 1, .50, 0, .46 + .30 * random(), .02) }
      for (let i = 0, N = distant ? 8 : 14; i < N; i++) { const q = ((i >> 1) + .5 * random() + .25) / (N / 2) * B / 2; put(i % 2 ? Math.PI / 2 : -Math.PI / 2, 2, .36, q, .28 + .18 * random(), .02) }
    } yield "bay" }
  return list
}
