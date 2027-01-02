// What stands round the threads: the dark air, the floor and the small gold light at the far end, in one picture; and the dry bell with somebody in a long coat under it.
// The room is the place's ground and sky: it is drawn only as `uRoom` grows, and from below its floor hides nothing. The gold lamp is a small picture of its own, so that it shines through the door from outside, where no room is drawn.
import {HALL, NOISE} from "./night-rain-threads.js"
import {HER} from "./night-her.js"
const F = x => x.toFixed(2), {W, B, NEAR} = HALL
export const ROOM_VERT = /* glsl */`uniform mat4 uBack; uniform vec3 uEye; varying vec2 v; varying vec3 vRay; uniform vec4 uCrop; void main(){ v=uCrop.xy+uCrop.zw*position.xy; vec4 q=uBack*vec4(v,1.,1.); vRay=q.xyz/q.w-uEye; gl_Position=vec4(v,.9999,1.); }`
export const ROOM_FRAG = NOISE + HER + /* glsl */`uniform float uOwn,uOpen,uRoom,uTime,uAspect,uFall,uHorizon,uZoom,uGoldK,uBroad,uNave,uGate,uShape,uKeep; uniform vec3 uEye,uWho,uLampAt; varying vec2 v; varying vec3 vRay;
// where drops fall into the wet: rings that grow and go
float rings(vec2 q,float t){ vec2 i=floor(q),f=fract(q)-.5; float h=hash(i+.37),s=t*(.55+.5*h)+h*9.,a=fract(s); vec2 o=(vec2(hash(i+floor(s)*1.7),hash(i+floor(s)*2.3+4.))-.5)*.44; float r=length(f-o); return exp(-sq((r-a*.27)/(.016+.02*a)))*sq(1.-a); }
void main(){ float shape=1.;
  // On the way out the room draws back into its own hall: seen through the plane of the door it ends in the line of the arch and of the two spires, thread by thread, and as far again in the water before the door. uShape: the metres it still reaches beyond that line; below 0 we are inside, and it is everywhere
  if(uShape>=0.){ vec3 q=uEye+vRay*((uEye.z-${F(NEAR)})/max(-vRay.z,1e-3)); float y=abs(q.y)*.955,low=max(-q.y,0.),h=.5+.28*sin(q.x*2.7+2.*sin(q.x*1.3))+.22*sin(q.x*8.3+q.x*q.x),x=abs(q.x)/uBroad+low*.4*h,t=max(y-19.7,0.)*.735,n_=max(y-14.5,0.),reach=uShape+.6;
    shape=max(ss(-1.3*h,1.,sqrt(max(504.-n_*n_,0.))-16.25-x+reach),ss(-1.3*h,1.,sqrt(max(2430.-t*t,0.))-46.8-abs(abs(q.x+vRay.x*3./max(-vRay.z,1e-3))/uBroad-${F(HALL.TOWER)})+uShape+.2)*ss(1.,15.,y-7.*h+uShape))*(1.-ss(.25,1.,low/(6.+15.*h*h+3.*uShape))); if(shape<.004) discard; }
  vec2 p=vec2(v.x*uAspect,v.y-uHorizon)*uZoom; float air=step(0.,vRay.y),far=uEye.y>0.?min(uEye.y/max(-vRay.y,1e-5),1.):1.; vec3 P=uEye+vRay*far; float d=length(uEye-P),a=uRoom,lit=max(uOpen,uGate);
  float n=mix(vn(mix(P.xz*vec2(1.6,.8),p*2.2+vec2(uTime*.02,-uTime*.03),air)),.5,(1.-air)*ss(30.,80.,d)); vec3 c;
  if(air>.5){ c=mix(vec3(.0025,.004,.012),vec3(.006,.010,.030),n); float up=.28+.72*ss(0.,.10,p.y),haze=exp(-sq(p.x*1.5)-sq(p.y*2.1))*up; c+=vec3(.024,.040,.092)*haze*(.45+.7*n)*(1.-.45*uOpen);
    // the farthest rain, too fine to stand there thread by thread
    float e=p.x*70.,i=floor(e),f=fract(e)-.5,h=fract(i*.381966+.17),y=fract(p.y*(.5+.6*h)+uFall*.12*(.7+.6*h)+h*31.),rain=exp(-f*f*(24.+40.*h))*(.25+.75*ss(0.,.7,y)*(1.-ss(.8,1.,y)))*ss(.15,.9,h);
    c+=vec3(.05,.075,.14)*rain*up*(.2+.95*exp(-dot(p,p)*1.2))*(1.-.75*lit)*(.5+.8*n); c+=vec3(.20,.085,.022)*exp(-dot(p,p)*mix(120.,18.,uOpen))*mix(.35,.75,uOpen)*(.35+.65*up); }
  else { a*=mix(sat(uEye.y),1.,uRoom); float mist=exp(-d/40.),gone=step(0.,uShape)*sat(1.-uShape/46.),inside=1.-ss(0.,3.+22.*gone,P.z-${F(NEAR + 1)}+2.*gone); c=vec3(.0018,.003,.009)+vec3(.018,.028,.058)*(.2+n)*exp(-sq((P.x-uWho.x)/3.6/uBroad)-sq((P.z-uWho.z-2.)/7.))*(1.-.6*uOpen); c+=vec3(.022,.036,.085)*.30*(1.-mist)*exp(-sq(P.x/26.))*(1.-.45*uOpen);
    // splashes round the pillars
    float z=mod(P.z-${F(NEAR)}+${F(B / 2)},${F(B)})-${F(B / 2)},x=abs(P.x)-${F(W)}*uBroad; c+=vec3(.10,.16,.30)*inside*lit*exp(-(x*x+z*z)*.35)*exp(-d/70.)*(.6+.6*n);
    // a lamp wakes in each side aisle as its arch opens, and lies in a pool on the wet stone
    float bay=clamp(floor((16.-P.z)/11.),0.,5.),wake=ss(2.+bay*2.4,4.4+bay*2.4,uNave),dz=mod(P.z-10.5+5.5,11.)-5.5,dx=abs(P.x)/uBroad-6.2; c+=vec3(.45,.26,.10)*max(wake,uGate*.65)*inside*lit*exp(-dx*dx/7.-dz*dz/18.)*exp(-d/65.)*(.5+.7*n);
    // light falls in from the left between the pillars and lies in long slanting fields on the stone
    float q=mod(P.z+P.x*.62-3.,${F(B)})/${F(B)},field=ss(.05,.45,q)*(1.-ss(.55,.95,q))*exp(-sq((P.x+1.)/7.5/uBroad)); c+=vec3(.024,.038,.072)*inside*field*(.5+.8*n)*uOpen*exp(-d/60.)*(.10+.90*ss(7.,20.,d));
    float g=length(uLampAt.xz-P.xz); c+=vec3(.50,.28,.10)*(.25+.75*uOpen)*exp(-sq(P.x/(1.2+.03*g)))*exp(-g/26.)*(.5+.7*n)*herShade(P,normalize(uLampAt-P)); vec3 mine=her(P,vec3(0.,1.,0.)); c+=vec3(.085,.11,.17)*(.55+.9*n)*mine;
    // the wet stone is a mirror, a little troubled: the pillars stand in it once more, and before they are there the rain
    if(lit>.001&&uRoom>.002) { vec3 R=normalize(vec3(vRay.x,-vRay.y,vRay.z)); R.x+=(n-.5)*.022*exp(-d/14.)+.010*sin(P.z*5.+uTime*1.1)*exp(-d/22.); float way=abs(R.x)<1e-3?1e-3:R.x,to=(sign(way)*${F(W)}*uBroad-P.x)/way; vec3 H=P+R*to; float row=mod(H.z-${F(NEAR)}+${F(B / 2)},${F(B)})-${F(B / 2)},there=step(0.,to)*(1.-ss(${F(NEAR)}+.6,${F(NEAR)}+1.2,H.z))*ss(${F(NEAR - HALL.BAYS * B)}-1.,${F(NEAR - HALL.BAYS * B)},H.z),slim=pow(max(1.-R.y,0.),3.);
    c+=(vec3(.20,.27,.46)+vec3(.95,.48,.16)*exp(-length(uLampAt-H)/20.))*lit*ss(.002,.12,uRoom)*there*exp(-sq(row/(.75+.03*to)))*(1.-ss(9.,30.,H.y))*slim*(.35+.7*n)*exp(-to/55.)*.62; }
    { float e=p.x*46.+(n-.5)*.5,i=floor(e),f=fract(e)-.5,h=fract(i*.381966+.17); c+=vec3(.045,.068,.13)*mix(2.6,1.,uOwn)*exp(-f*f*(14.+20.*h))*ss(.1,.9,h)*exp(p.y*2.2-p.x*p.x*1.3)*(1.-.85*uOpen)*(.3+n); }
    float ring=(rings(P.xz*.9,uTime)+.7*rings(P.xz*2.1+5.,uTime*1.2))*exp(-d/10.); c+=ring*(mine*.16+vec3(.035,.052,.10)+vec3(.30,.15,.05)*uOpen*.35); }
  if(uKeep>0.){ vec2 q=(uEye+vRay*((uEye.z-${F(NEAR)})/max(-vRay.z,1e-3))).xy; float h=max(q.y*.955-14.5,0.); a=max(a,uKeep*ss(-1.,1.,sqrt(max(504.-h*h,0.))-16.25-abs(q.x)/uBroad)*ss(0.,1.,q.y)*(1.-ss(18.,27.,q.y))); }
  a*=shape; gl_FragColor=vec4(c*a,a); }`

// Four small pictures with one shader; the first three turn to us. uPart 2: the gold lamp. 3: the rose of light over the door, which is only there from outside. uPart 0: the dry air under the lifted hand, a little darker than the rain behind it.
// 1: somebody in a long coat, seen from behind. uArms 0: one hand lifted .. 1: both arms open
export const WHO_VERT = /* glsl */`uniform vec3 uWho,uLampAt; uniform float uTall,uPart,uBroad,uBell,uBellTall,uLampWide; varying vec2 v; void main(){ v=position.xy*mix(1.15,1.,min(uPart,1.)); if(uPart>3.5){ gl_Position=projectionMatrix*viewMatrix*vec4(position.x*12.6*uBroad,0.,-22.+position.y*68.,1.); return; } if(uPart>2.5){ gl_Position=projectionMatrix*viewMatrix*vec4(position.x*4.,17.4+position.y*4.,15.3,1.); return; } if(uPart>1.5){ vec4 l=viewMatrix*vec4(uLampAt,1.); l.xy+=position.xy*uLampWide; gl_Position=projectionMatrix*l; return; } vec4 q=viewMatrix*vec4(uWho,1.); q.xy+=mix(vec2(v.x*uBell,(v.y+1.)*.5*uBellTall),vec2(v.x,v.y+1.)*uTall*.72,uPart); gl_Position=projectionMatrix*q; }`
export const WHO_FRAG = NOISE + HER + /* glsl */`uniform float uPart,uRoom,uArms,uStride,uOpen,uOwn,uWalk,uGoldK,uLampWide; uniform vec3 uWho,uEye; uniform float uBroad; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
float smin(float a,float b,float k){float h=sat(.5+.5*(b-a)/k);return mix(b,a,h)-k*h*(1.-h);}
float hem(vec2 p){ return .055+.022*sin(p.x*21.+1.)+.25*p.x*p.x-p.y-.10; } // the lower edge of the cape: below 0 above it
float body(vec2 p){ float w=sin(uStride)*uWalk,sway=.03*sin(uStride*.5)*uWalk; vec2 hip=vec2(0.,-.28);
  float coat=seg(p,vec2(0.,.20),vec2(sway,-.72),.115,.235); coat=max(coat,-(p.y+.80+.03*sin(p.x*16.+w)));
  float d=smin(coat,seg(p,vec2(-.10,.19),vec2(.10,.19),.075,.075),.05); d=smin(d,seg(p,vec2(0.,.455),vec2(0.,.31),.088,.112),.035); d=smin(d,seg(p,vec2(.005,.52),vec2(-.035,.555),.055,.034),.03); // a hood, with its soft point
  d=min(d,max(seg(p,vec2(0.,.24),vec2(sway*.4,.0),.13,.225),hem(p))); // and a short cape over the coat
  d=min(d,seg(p,vec2(-.075,-.7),vec2(-.085,-.93+.05*max(w,0.)),.05,.045)); d=min(d,seg(p,vec2(.075,-.7),vec2(.085,-.93+.05*max(-w,0.)),.05,.045));
  vec2 e1=mix(vec2(.24,.36),vec2(.33,.27),uArms),h1=mix(vec2(.25,.68),vec2(.62,.47),uArms),e2=mix(vec2(-.19,-.04),vec2(-.33,.27),uArms),h2=mix(vec2(-.21,-.27),vec2(-.62,.47),uArms);
  d=smin(d,min(seg(p,vec2(.11,.20),e1,.062,.055),seg(p,e1,h1,.055,.030)),.03); d=smin(d,min(seg(p,vec2(-.11,.20),e2,.062,.055),seg(p,e2,h2,.055,.030)),.03); return d; }
void main(){ vec2 p=v; if(uPart>3.5){ float x=abs(p.x)*12.6,z=p.y*68.-22.,ray=(p.x*12.6*uBroad-uEye.x)/max(uEye.z-z,1.)*60.,h=.5+.28*sin(ray*1.1+2.*sin(ray*.5))+.22*sin(ray*4.3+x),a=(1.-ss(5.,12.6,x))*ss(-90.,-70.,z)*(1.-ss(1.+3.*h,8.+6.*h,z))*(1.-ss(0.,.4,uOpen)),own=hash(vec2(floor(ray),3.)),thin=exp(-sq(fract(ray)-.5)*16.); // the wet floor of the church, seen from outside: dark, and the lamp lies in it as a long streak
    gl_FragColor=vec4(vec3(.0025,.004,.011)+vec3(1.,.52,.18)*uGoldK*(.20*exp(-x*x*(.9+.02*max(z+47.,0.)))+.035*exp(-x*.5))*(.55+.45*sin(z*3.1+sin(z*1.3+p.x*9.)*1.7))*exp(-max(z+42.,0.)/34.)+vec3(.040,.056,.125)*thin*own*own*ss(0.,5.,x)*exp(-max(z+30.,0.)/40.)+(vec3(.055,.075,.17)*(exp(-max(z+38.,0.)/10.)+.6*ss(4.,11.,x))+vec3(.20,.10,.04)*exp(-max(z+38.,0.)/7.-x*x*.02))*(.45+.55*thin*own),.96)*a; return; }
  if(uPart>2.5){ float r=length(p),t=atan(p.y,p.x),e=fwidth(r)+.012,leaf=abs(sin(t*6.)),in_=abs(sin(t*3.)); // twelve outer lights, six inner ones, and lead between them
    float glass=ss(.20,.20+e*2.,leaf*r)*ss(.52,.52+e,r)*(1.-ss(.80+.07*leaf,.80+.07*leaf+e,r))+ss(.10,.10+e*2.,in_*r)*ss(.17,.17+e,r)*(1.-ss(.43,.43+e,r))+(1.-ss(.11,.11+e,r)),rim=exp(-sq((r-.94)/.035)),fall_=.50+.50*sq(sin(p.x*58.+sin(p.x*23.)*2.))*(.7+.3*sin(p.y*9.+p.x*40.)),pane=mod(floor(t*(r<.47?.9549:1.90986)+(r<.47?.5:0.)),3.),there=(1.-uOwn)*(1.-ss(0.,.25,uOpen));
    gl_FragColor=vec4((mix(vec3(1.,.50,.15),pane<.5?vec3(.95,.20,.16):vec3(.42,.42,1.),step(pane,1.5)*.62*ss(.15,.2,r))*glass*(.62-.25*r)+vec3(1.,.55,.20)*rim*.40+vec3(1.,.45,.13)*.10*exp(-r*r*2.5)*(1.-ss(.8,1.,r)))*fall_*1.3,.92*(1.-ss(.90,.99,r)))*there; return; }
  if(uPart>1.5){ float r=length(p),la=(1.-ss(.6,1.,r))*uGoldK; gl_FragColor=vec4(vec3(1.,.60,.24)*la*(exp(-r*r*900.)*5.+exp(-r*r*60.)*.55+exp(-r*5.)*.22),(1.-uOwn)*(1.-uOpen)*.92*(1.-ss(.25,.95,r))*ss(-.3,1.2,p.y*uLampWide+4.5)); return; } // from outside it has the dark of the nave round it
  if(uPart<.5){ float y=(p.y+1.)*.5,r=sqrt(p.x*p.x+y*y*step(0.,y)),foot=ss(-.05,.25,y),gone=1.-ss(0.,.12,uOpen),edge=exp(-sq((r-.97)/.035))*.35*ss(.2,1.,y),inside=(1.-ss(.90,1.,r))*foot*.72*gone; vec2 g=vec2(p.x,y-.34);
    gl_FragColor=vec4(((vec3(.004,.008,.022)+vec3(.060,.096,.180)*exp(-dot(g,g)*3.2))*inside+vec3(.034,.049,.09)*edge*foot*gone)*uOwn,inside*uOwn); return; }
  float d=body(p),e=max(fwidth(p.y),.006),a=1.-ss(-e,e,d),l=d-.045*dFdx(d)/max(dFdx(p.x),1e-5)+.035*dFdy(d)/max(abs(dFdy(p.y)),1e-5)*sign(dFdy(p.y)+1e-9); float rim=sq(sat((l-d)*18.))*ss(-.05,0.,d),fall_=max(.25-p.y,.0),turn=p.x/(.13+.16*fall_),fold=sq(.5+.5*sin(turn*7.5+.6+sin(p.y*5.)*.35)),h=hem(p),cape=ss(-.01,.01,-h)*(1.-ss(.27,.33,p.y)); 
  vec3 c=vec3(.004,.006,.014)+vec3(.55,.70,1.)*(rim*.50+.055*fold*ss(.0,.09,h)*(1.-ss(.25,.9,abs(turn)))+.050*cape*sq(.5+.5*sin(turn*5.-.7))*(1.-ss(.3,1.1,abs(turn)))+.11*cape*exp(-sq((h+.018)/.010)))*ss(-.92,-.6,p.y); c+=vec3(.55,.45,.38)*her(uWho+vec3(0.,.7,0.),vec3(0.,0.,1.)); gl_FragColor=vec4(c*a*uOwn,a*uOwn); }`
