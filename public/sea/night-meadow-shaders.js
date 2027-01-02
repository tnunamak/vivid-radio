// Every shader of the meadow. One metre is one unit; the picture lies on the ground, WIDE metres to an upright phone's width.
import {HER} from "./night-her.js"
export const WIDE = 100, DEEP = 1.16 // DEEP: the drawing is stretched away from us, for we see it slanting
const COMMON = HER+`
uniform float uPort; // 1 while the meadow is seen from the sea: then only what the line of sight finds through the wreath is drawn
bool shut(vec3 P,vec3 from){ if(uPort<.5) return false; vec3 d=P-from; vec2 h=from.xy+d.xy*((39.5-from.z)/min(d.z,-1e-3))-vec2(0.,10.5); return P.z>38.9||dot(h,h)>250.; }
uniform float uInnerAlpha,uTime, uTall, uLit, uPool, uLampOn, uWind, uGust, uGap, uBreath, uTop, uTrail, uDusk, uMelt, uBloom, uRing, uRingOn, uFlow; uniform vec3 uEye, uLamp, uRight; 
float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
// the wind: long waves that run over the land from the left and from us
float wave(vec2 p){ vec2 w=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8); float size=mix(6.,26.,uTop); return noise(vec2(w.x/size-uWind,w.y/size/2.4+uWind*.13)); }
// light on a thing of this colour at this place. sky: how much of the dusk behind it comes through
vec3 lit(vec3 c, vec2 at, float w){
  vec2 d=at-uLamp.xz; float far=dot(d,d)/(uPool*uPool), lamp=uLampOn/(1.+far*far*.6+far*1.4);
  float behind=at.y-uLamp.z, trail=uTrail*smoothstep(-1.,1.5,behind)*exp(-max(behind,0.)/mix(5.,11.,uTop))*exp(-d.x*d.x/mix(2.2,3.5,uTop));
  float r=length(at*vec2(1.,1./${DEEP})), ring=uRingOn*exp(-(r-uRing)*(r-uRing)/60.);
  vec3 air=mix(vec3(.10,.15,.24)*uDusk,vec3(.60,.60,.66),uLit);
  return c*(air*mix(.72+.62*w,.60+.90*w,uTop)+vec3(1.9,1.02,.42)*lamp+vec3(.75,.55,.42)*trail+vec3(.70,.44,.18)*ring+her(vec3(at.x,.8,at.y),vec3(0.,1.,0.))*.20); }
// the hair blows: the farther from the foreheads, the more
float blow(vec2 p){ float a=abs(p.x), k=smoothstep(22.,62.,a)*uTop; return k*(2.3*sin(a*.085-uFlow+p.y*.03)+1.1*sin(a*.17-uFlow*1.6-p.y*.06)); }
// the two halves of the picture stand apart by the gap, and breathe
vec2 part(vec2 p){ float s=p.x<0.?-1.:1.; return vec2(p.x+s*uGap*exp(-abs(p.x)/45.)+uBreath*p.x*.02, p.y*(1.+uBreath*.008)+blow(p)); }
`
export const SKY_VERT = `varying vec3 vRay; void main(){ vRay=(vec4((position.xy+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.,0.)*viewMatrix).xyz; gl_Position=vec4(position.xy,.99999,1.); }`
export const SKY_FRAG = COMMON + `varying vec3 vRay;
void main(){ if(shut(uEye+vRay*900.,uEye)||uPort>.5&&vRay.y<vRay.z*uEye.y/860.) discard; float y=vRay.y/max(.05,-vRay.z), x=vRay.x/max(.05,-vRay.z); // tangents from the horizon
  vec3 c=mix(vec3(.040,.078,.125),vec3(.005,.012,.030),smoothstep(.0,.42,y)); c=mix(vec3(.17,.125,.155),c,smoothstep(-.01,.16,y)); c=mix(vec3(.66,.29,.12),c,smoothstep(-.03,.085,y+.02*x*x));
  vec2 m=vec2(x*2.6+uTime*.006,y*15.); m.y+=.5*noise(vec2(x*5.,y*9.)); float cl=noise(m)*.55+noise(m*2.3+5.)*.28+noise(m*5.1)*.17; float bank=smoothstep(.50,.78,cl); c=mix(c,c*.55+vec3(.20,.080,.055)*exp(-max(y,0.)*9.),bank*.8*smoothstep(.02,.08,y)*(1.-smoothstep(.16,.40,y)));
  vec2 g=vec2(x,y)*46.; float s=hash(floor(g)); vec2 f=fract(g)-.5-(vec2(hash(floor(g)+3.),hash(floor(g)+7.))-.5)*.7; c+=vec3(.5,.6,.9)*step(.93,s)*exp(-dot(f,f)*260.)*smoothstep(.10,.3,y)*(.7+.3*sin(uTime*1.3+s*90.));
  float hill=.012+.022*noise(vec2(x*7.,1.))+.010*noise(vec2(x*40.,5.)); c=mix(vec3(.012,.020,.045),c,smoothstep(hill-.003,hill+.003,y)); if(uInnerAlpha<.002)discard; gl_FragColor=vec4(c*uDusk*uInnerAlpha,uInnerAlpha); }`
export const GROUND_VERT = COMMON + `varying vec3 vP; void main(){ vec3 p=vec3(position.x*900.,0.,uEye.z-position.y*900.); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const GROUND_FRAG = COMMON + `varying vec3 vP; uniform sampler2D uPicture; uniform vec4 uMap; uniform vec2 uSides; uniform float uNear;
void main(){ if(shut(vP-vec3(0.,0.,.31),uEye)) discard; /* up to the lip of the bank, 39.2: no sea between the two */ vec2 p=vP.xz; float s=p.x<0.?-1.:1., a=abs(p.x)/(1.+uBreath*.02), b=a-uGap; b=a-uGap*exp(-max(b,0.)/45.); float in_=smoothstep(-.2,.7,b); vec2 q=vec2(s*max(b,0.),(p.y-blow(p))/(1.+uBreath*.008));
  float w=wave(p), far=distance(vP,uEye), melt=smoothstep(35.,190.,far)*uTop; q+=(w-.5)*vec2(.9,.5)*uTop; vec2 t=(q-uMap.xy)*uMap.zw; vec4 c=texture2D(uPicture,t); vec2 e=vec2(1.-smoothstep(uSides.x,uSides.y,abs(q.x)),(1.-smoothstep(77.6,99.9,q.y))*smoothstep(-86.,-63.7,q.y)); 
  vec3 grass=vec3(.008,.026,.032)*(1.+uTop*.8*w)*(.75+.45*noise(p*vec2(.05,.09))+.7*noise(p*vec2(.9,.5))); vec3 col=mix(grass,c.rgb*c.rgb,c.a*in_*e.x*e.y*mix(uNear,1.,melt));
  col=lit(col,p,w); col*=mix(.55,.72,uTop); col*=1.-.50*uBloom*c.a*in_; float fog=1.-exp(-far*.006*(1.-uTop)); col=mix(col,vec3(.035,.040,.075)*uDusk,fog); float mist=smoothstep(70.,360.,far)*(1.-.9*smoothstep(380.,860.,far))*clamp((uEye.y-1.7)*.4,0.,1.)*(1.-uTop); col=mix(col,vec3(.19,.095,.125)*(.75+.5*noise(vec2(p.x*.006,p.y*.022))),mist*.8); /* from high up one sees the evening mist over the far land */ if(uInnerAlpha<.002)discard; gl_FragColor=vec4(col*uInnerAlpha,uInnerAlpha); }`
// one point for a flower, or far away for a handful of them. at: its place, and in the last number how far its neighbours stand (0, 1, 2), + 4 where the flowers near us stand, + 8 on a head, + 16 * how large a blossom of the picture is; b: colour and a number of its own
export const DOT_VERT = COMMON + `uniform float uDots; attribute vec4 at, b; varying vec4 vC; varying float vSoft, vId;
void main(){ vec3 place=at.xyz*128.; float facts=floor(at.w*32767.+.5), across=floor(facts/16.); facts-=across*16.; across/=255.; float grown=step(7.5,facts); facts-=grown*8.; float within=step(3.5,facts); facts-=within*4.; float s=facts<.5?.8:facts<1.5?.447:.267;
  vec2 p=part(place.xz); float w=wave(p), own=b.w*6.283; vec3 P=vec3(p.x,place.y,p.y); float bend=(w-.35)*(.16+.3*uGust)*mix(1.,2.6,uTop); P.x+=bend+.02*sin(uTime*2.+own); P.z-=bend*.5;
  vec4 v=viewMatrix*vec4(P,1.); float d=max(.1,-v.z), per=projectionMatrix[1][1]*uTall*.5/d, size=mix(.13*(.7+.6*b.w),s*1.55*(.70+.6*b.w),smoothstep(10.,110.,d)); bool big=across>0.; if(big) size=across*4.25*1.12*uBloom; float px=size*per, apart=s*per;
  gl_Position=projectionMatrix*v; gl_PointSize=max(px,2.)+1.; vSoft=1.6/max(px,2.); vId=b.w+(big?1.:0.);
  vec3 own_=b.rgb*b.rgb, near_=place.x<0.?(b.w<.62?vec3(.62,.035,.02):b.w<.93?vec3(.80,.26,.10):vec3(.85,.62,.48)):(b.w<.55?vec3(.05,.09,.62):b.w<.9?vec3(.30,.20,.72):vec3(.72,.76,.90)); own_=mix(mix(own_,near_*(.7+.5*b.w),grown*(1.-smoothstep(20.,42.,length(place.xz-vec2(0.,12.))))),own_,uMelt); vec3 c=lit(own_,p,w); float fog=1.-exp(-d*.006*(1.-uTop)); c=mix(c,vec3(.035,.040,.075)*uDusk,fog*.8);
  vC=vec4(c,min(1.,px/2.)*(s>.7?1.:smoothstep(1.1,2.4,apart))*mix(1.,uMelt,within)); if(big) vC.a=smoothstep(.02,.3,uBloom); else vC.a*=1.-.96*smoothstep(.25,1.,uBloom)*grown; vC.a*=uDots; if(vC.a<.004||shut(P,uEye)) gl_Position=vec4(0.,0.,9.,1.); }`
export const DOT_FRAG = `uniform float uInnerAlpha; varying vec4 vC; varying float vSoft, vId; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q)*(1.+vSoft*.5), k=atan(q.y,q.x+1e-4), big=step(1.,vId), rest=clamp(vSoft*2.2,0.,1.), lobe=cos(k*5.+vId*40.), edge=.86+mix(.12,.16,big*(1.-rest))*lobe; float in_=1.-smoothstep(edge-vSoft-.1,edge+.05,r);
  vec3 c=vC.rgb*(.78+.45*r); c*=1.-.7*(1.-smoothstep(.12,.30,r))*(1.-min(1.,vSoft*2.)); c*=mix(1.,(.80+.30*lobe*smoothstep(.2,.6,r))*(1.08-.10*r),big*(1.-rest)); gl_FragColor=vec4(c,1.)*in_*vC.a*uInnerAlpha; }`
// one flower: stem (part 0) and head (part 1). a: place, height, size; b: colour, kind; c: numbers of its own
export const FLOWER_VERT = COMMON + `attribute vec4 a, b, c; uniform vec2 uSlice; uniform sampler2D uPicture; uniform vec4 uMap; varying vec4 vC; varying vec3 vQ; varying vec4 vK; varying float vRim;
void main(){ vec2 p=part(a.xy); float w=wave(p), own=a.x<0.?-1.:1.; /* within two metres ahead of the lens a flower makes way to its own side of the path, whole and by a hand's breadth or two: no head fills the picture */
  p.x+=own*.30*(1.-smoothstep(.7,1.8,uEye.z-p.y))*(1.-smoothstep(.1,.7,own*(p.x-uEye.x)))*(1.-uTop); float lean=(w-.3)*(.22+.5*uGust)+.03*sin(uTime*1.7+c.x*6.283); float d=distance(vec3(p.x,a.z,p.y),uEye), ahead=uEye.z-p.y;
  vec3 foot=vec3(p.x,0.,p.y), top=foot+vec3((lean+(c.y-.5)*.24)*a.z,a.z*(1.-.3*lean*lean),-lean*.3*a.z); float per=projectionMatrix[1][1]*uTall*.5/max(d,.2);
  float blur=clamp(.011*abs(1./max(d,.25)-1./4.)*2.2+.0012*d*(1.-uTop)*.35,0.,.07), kind=b.w; vec3 P; float head=position.z; bool blade=kind>4.5;
  vec3 up=normalize(vec3(0.,1.-uTop,-uTop)+1e-4), side=uRight;
  if(head<.5){ float t=position.y*.5+.5, wide=(blade?a.w*(1.-t)+.0015:.0055)+blur*.6+.45/per; vec3 along=mix(foot,top,t); along.x+=(c.z-.5)*.12*a.z*t*(1.-t)*4.-(1.-t)*t*lean*a.z*.6; P=along+side*position.x*wide; vQ=vec3(position.x,t,(blur*.6+.45/per)/wide); }
  else { float s=a.w*1.25+blur; P=top+(side*position.x+up*position.y)*s; if(blade) P=foot; float turn=(c.w-.5)*.9-lean*.8, cs=cos(turn), sn=sin(turn); vQ=vec3(mat2(cs,sn,-sn,cs)*position.xy*s/a.w,(blur+.5/per)/a.w); }
  float show=(blade||head<.5?smoothstep(.9,2.2,ahead):smoothstep(.25,.7,ahead))*smoothstep(.7,2.2,a.w*per*(blade?6.:2.))*(1.-smoothstep(.55,1.,uMelt))*(head<.5||blade?1.-smoothstep(.1,.6,uMelt):1.); if(a.y<uSlice.x||a.y>=uSlice.y||show<=.002||shut(foot,uEye)) P=vec3(0.,-1e5,0.);
  vK=vec4(head,kind,c.x,c.w); float low=head<.5?position.y*.5+.5:1.; vec3 col=head<.5&&!blade?vec3(.020,.066,.050):b.rgb; vec4 there=texture2D(uPicture,(a.xy-uMap.xy)*uMap.zw); if(!blade&&head>.5) col=mix(col,mix(vec3(.01,.03,.035),there.rgb*there.rgb*(.7+.5*c.x),there.a),smoothstep(0.,.7,uMelt)); vC=vec4(lit(col,p,w*(.4+.6*low))*(head<.5?mix(.35,1.,low):1.),show*(1.-smoothstep(.02,.07,blur)*.25)); vRim=(1.-uTop)*low*uDusk; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const FLOWER_FRAG = COMMON + `varying vec4 vC; varying vec3 vQ; varying vec4 vK; varying float vRim;
void main(){ vec2 q=vQ.xy; float s=vQ.z, in_=0., top=uTop; vec3 c=vC.rgb, rim=vec3(.10,.085,.15)*vRim; 
  if(vK.x<.5){ in_=1.-smoothstep(max(0.,1.-2.*s),1.,abs(q.x)); c=c*(.8+.4*q.x)+rim*.10*smoothstep(.3,1.,abs(q.x)); }
  else { float kind=vK.y, id=vK.z*40.; 
    if(kind<.5){ // a poppy: from the side a cup of thin petals, from above four of them round a dark heart
      float rag=.045*sin(q.x*7.+id)+.025*sin(q.x*19.+id*2.), y=q.y+.05, w1=1.02*sqrt(max(0.,1.-(y-.30)*(y-.30)/.74)), cup=min((w1-abs(q.x))*.9,min(y+.53,.34+rag+.16*q.x*q.x-y)), back=min(w1*.93-abs(q.x+.06),.60+.07*sin(q.x*5.-id)-.22*q.x*q.x-y);
      float r=length(q), k=atan(q.y,q.x+1e-4), ro=.86+.10*cos(k*4.+id)-r; float a1=smoothstep(-s,s+.02,cup), a2=smoothstep(-s,s+.02,min(back,y+.55)), a3=smoothstep(-s,s+.02,ro); 
      float front_=0., fold=.5+.5*sin(q.x*(7.+5.*(1.-y))+id+sin(y*5.+id)); float seam=q.x-.16*sin(id)-.25*y; front_=smoothstep(0.,.30,seam)*.30-smoothstep(-.07,.0,seam)*(1.-smoothstep(0.,.02,seam))*.18; vec3 front=c*(1.+front_)*(.42+.75*smoothstep(-.55,.45,y)+.30*fold)+rim*smoothstep(.10,.0,cup)*.55, behind=c*(.50+.35*smoothstep(.0,.6,y))+rim*.35*smoothstep(.2,.0,back), above=c*(.55+.7*r)*(1.-.85*(1.-smoothstep(.16,.30,r)));
      float sidea=max(a1,a2); vec3 sc=mix(behind,front,a1); in_=mix(sidea,a3,top); c=mix(sc,above,top); }
    else if(kind<2.5){ // a daisy (1) or a cornflower (2)
      bool corn=kind>1.5; float flat_=mix(corn?.62:.46,1.,top); vec2 u=vec2(q.x,(q.y-(corn?.10:0.)*(1.-top))/flat_); float r=length(u), k=atan(u.y,u.x+1e-4), n=corn?9.:15., f=k*n/6.283+id, g=abs(fract(f)-.5)*2., one=hash(vec2(floor(f),vK.z*91.)); float len=.80+.20*mix(one,.5,min(1.,s*9.)); 
      float petal=corn?min(len+.10*cos(fract(f)*18.85)-r,(.98-g)*r*.7*(.35+r)):min(len-r*(1.+.10*g*g),(.90-g)*r*.45); petal=max(petal,.30-r); in_=smoothstep(-s,s+.03,petal); c=c*(.55+.55*r)*(.80+.25*(1.-g))+rim*(u.y>0.?1.:.35)*smoothstep(.45,1.,r)*1.2;
      vec2 m=vec2(q.x,(q.y-.07*(1.-top))/mix(.66,1.,top)); float h=1.-smoothstep(.22-s,.25+s,length(m)); if(corn) c=mix(c,c*vec3(1.1,.35,1.2),h); else c=mix(c,vec3(1.,.55,.10)*dot(c,vec3(.45))*(1.1-.6*length(m-vec2(-.06,.08))*3.),h);
      if(corn){ vec2 z=(q-vec2(0.,-.42))/vec2(.20,.30); float cal=(1.-smoothstep(1.-s*3.,1.+s*3.,length(z)))*(1.-top); c=mix(c,vec3(.012,.03,.03)*uDusk*3.,cal*(1.-in_)); in_=max(in_,cal); } }
    else if(kind<3.5){ // a round head of many small ones
      float r=length(q*vec2(1.,mix(1.15,1.,top))), k=atan(q.y,q.x+1e-4), g=.5+.5*cos(k*13.+id+r*9.)*cos(k*8.-r*17.+id)*smoothstep(.1,.5,r); in_=1.-smoothstep(.78+.14*g-s,.80+.14*g+s+.04,r); c=c*(.62+.42*g)*(.80+.45*q.y+.25*r)+rim*smoothstep(.4,.95,r)*max(0.,.4+q.y); }
    else { // an ear of grass
      float w2=.16*sqrt(max(0.,1.-q.y*q.y))*(.8+.3*sin(q.y*24.)); in_=smoothstep(-s,s+.02,w2-abs(q.x))*step(abs(q.y),1.); c=c+rim*.25; } }
  float a=in_*vC.a*uInnerAlpha; gl_FragColor=vec4(c*a,a); }`
// Somebody with a straw hat and a lantern, from behind
export const WALK_VERT = COMMON + `uniform float uStep; varying vec2 vQ; void main(){ vQ=vec2(position.x*1.,position.y+1.); vec3 up=normalize(vec3(0.,1.-.75*uTop,-uTop)); vec3 P=vec3(uLamp.x-.46,0.,uLamp.z)+uRight*position.x+up*(position.y+1.)*(1.-.45*uTop)+vec3(0.,.02*abs(sin(uStep)),0.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const WALK_FRAG = COMMON + `uniform float uStep; varying vec2 vQ;
float seg(vec2 p, vec2 a, vec2 b, float r1, float r2){ vec2 d=b-a; float h=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*h)-mix(r1,r2,h); }
void main(){ vec2 p=vQ; float sw=sin(uStep), px=1.3*fwidth(p.y); p.x+=.015*sw;
  float t=clamp((1.38-p.y)/.95,0.,1.), wide=.045+.105*smoothstep(0.,.09,t)-.022*smoothstep(.15,.42,t)+.150*smoothstep(.40,1.,t), body=max((abs(p.x+.035*sw*t*t)-wide)*.9,p.y-1.385); body=min(body,seg(p,vec2(0.,1.34),vec2(0.,1.5),.045,.05));
  float arm=min(seg(p,vec2(.10,1.31),vec2(.27,1.13),.052,.040),seg(p,vec2(.27,1.13),vec2(.46,1.20),.038,.024)), arm2=min(seg(p,vec2(-.105,1.31),vec2(-.19,1.08),.050,.040),seg(p,vec2(-.19,1.08),vec2(-.20+.03*sw,.86),.038,.028)); body=min(body,min(arm,arm2));
  float skull=length((p-vec2(0.,1.50))/vec2(.085,.115))-1.; body=min(body,skull*.085); body=min(body,seg(p,vec2(0.,1.36),vec2(0.,1.48),.062,.055));
  vec2 h=p-vec2(0.,1.575); h.y-=.10*h.x*sin(.35); float droop=-.55*h.x*h.x*(1.-uTop), brim=(length(vec2(h.x,(h.y-droop)/mix(.10,.85,uTop)))-.30)*mix(.14,.8,uTop), crown=max(length((h-vec2(0.,.0))/vec2(.135,.155))-1.,-h.y*8.-1.*uTop)*.13; float hat=min(brim,crown); float lan=length(max(abs(p-vec2(.46,1.02))-vec2(.030,.055),0.))-.030, wire=max(abs(length(p-vec2(.46,1.11))-.06)-.008,1.10-p.y);
  float near=exp(-dot(p-vec2(.46,1.02),p-vec2(.46,1.02))*3.2), side=smoothstep(-.25,.30,p.x); vec3 cloth=vec3(.010,.014,.032)*(uDusk+uLit)+vec3(.50,.22,.07)*near*side*side*smoothstep(-.10,.0,body)*1.1*uLampOn, straw=vec3(.050,.040,.045)*(uDusk*.7+uLit*3.)+vec3(.95,.50,.17)*near*(.25+side)*uLampOn;
  straw*=.85+.15*sin(h.y*190.+h.x*14.); straw*=1.-.75*smoothstep(.030,.015,abs(h.y-.022))*step(crown,0.)*(1.-uTop); straw+=vec3(.16,.085,.065)*smoothstep(-.030,.0,hat)*smoothstep(-.02,.06,h.y-droop)*uDusk;
  float a1=1.-smoothstep(-px,px,body), a2=1.-smoothstep(-px,px,hat), a3=1.-smoothstep(-px,px,min(lan,wire)); vec3 c=mix(cloth,straw,a2); float a=max(a1,a2); c=mix(c,lan<0.?vec3(7.,4.2,1.7)*uLampOn:vec3(.02),a3); a=max(a,a3); a*=smoothstep(.45,.95,p.y+uTop)*uInnerAlpha; gl_FragColor=vec4(c*a,a); }`
export const HALO_VERT = `uniform vec3 uLamp; uniform float uHalo; varying vec2 vQ; void main(){ vQ=position.xy; vec4 v=viewMatrix*vec4(uLamp,1.); v.xy+=position.xy*uHalo; gl_Position=projectionMatrix*v; }`
export const HALO_FRAG = `uniform float uInnerAlpha,uLampOn, uTop; varying vec2 vQ; void main(){ float r=length(vQ), g=max(0.,1.-r); g=g*g; float h=g*g*g; h=h*h*h*h*g*g; vec3 c=vec3(1.,.50,.17)*(g*g*mix(.16,.45,uTop)+g*g*g*g*g*g*mix(1.3,9.,uTop))*uLampOn+vec3(1.,.82,.5)*h*26.*uTop; gl_FragColor=vec4(c*uInnerAlpha,0.); }`
// petals that the same wind carries, between us and the land
export const PETAL_VERT = COMMON + `attribute vec4 a; uniform float uLoose, uRise; varying vec4 vC; varying vec2 vTurn; void main(){ float z=mix(.35,2.4,a.z*a.z), x=fract(a.x+uWind*.55/z)*2.8-1.4, y=fract(a.y+uRise*.5/z+.06*uWind/z)*2.5-1.25; y+=.10*sin(x*3.+a.w*6.283)+.03*sin(uTime*1.3+a.w*40.);
  float px=uTall*.0068/z*(.7+.6*a.w); gl_Position=vec4(x,y,0.,1.); gl_PointSize=px*2.+1.; float spin=uTime*(.5+a.w)+a.x*40.; vTurn=vec2(spin,.35+.60*abs(sin(spin*.7+a.y*9.)));
  vec3 c=x<0.?mix(vec3(.80,.12,.06),vec3(.95,.62,.42),step(.45,a.w)):mix(vec3(.16,.22,.80),vec3(.72,.74,.98),step(.45,a.w)); float show=step(a.x*.2+a.w*.8,uLoose)*smoothstep(-1.,-.25,y)*smoothstep(0.,.3,1.35-abs(x)); vC=vec4(c*mix(.30,.85,uLit),show*min(1.,px/2.)*smoothstep(.35,.6,z)*.9); }`
export const PETAL_FRAG = `uniform float uInnerAlpha; varying vec4 vC; varying vec2 vTurn; void main(){ vec2 q=gl_PointCoord*2.-1.; float s=sin(vTurn.x), c=cos(vTurn.x); q=vec2(c*q.x-s*q.y,s*q.x+c*q.y); q.y/=vTurn.y; q.y+=.35*q.x*q.x; float r=length(q*vec2(1.,1.25)), a=(1.-smoothstep(.55,.95,r))*vC.a*uInnerAlpha; gl_FragColor=vec4(vC.rgb*(.7+.5*q.x)*a,a); }`
