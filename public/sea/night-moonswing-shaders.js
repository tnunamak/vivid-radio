// The sky of the moon swing: what is painted once (a cloth of soft noise, and the moon with
// its craters and their shadows), and what is drawn for each picture (night, moon, halo, cloud).
// Everything above the land is placed in one upright plane 60 units away, in units of that plane, with 0 at the height of the eye.
export const FULL = `varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}`

// Four soft noises that repeat at the edge, so the sky and the grass only have to look them up.
export const CLOTH = `varying vec2 v; uniform float uSeed;
float h(vec2 p,float k){p=mod(p,k); return fract(sin(dot(p,vec2(127.1,311.7))+uSeed*3.1+k)*43758.5453);}
float g(vec2 i,vec2 f,float k){float a=h(i,k)*6.2832; return dot(vec2(cos(a),sin(a)),f);}
float n(vec2 p,float k){vec2 i=floor(p),f=fract(p),w=f*f*f*(f*(f*6.-15.)+10.); return .5+.72*mix(mix(g(i,f,k),g(i+vec2(1.,0.),f-vec2(1.,0.),k),w.x),mix(g(i+vec2(0.,1.),f-vec2(0.,1.),k),g(i+vec2(1.,1.),f-vec2(1.,1.),k),w.x),w.y);}
float fbm(vec2 q,float k,float o){float s=0.,a=.5,t=0.; for(int i=0;i<6;i++){s+=a*n(q*k+o,k);t+=a;a*=.5;k*=2.;} return s/t;}
float puff(vec2 q,float k,float o){float s=0.,a=.5,t=0.; for(int i=0;i<5;i++){float w=n(q*k+o,k)*2.-1.; s+=a*(1.-sqrt(w*w*1.6+.03));t+=a;a*=.5;k*=2.;} return s/t;}
void main(){gl_FragColor=vec4(fbm(v,5.,0.),fbm(v,7.,13.),puff(v,5.,29.),fbm(v,48.,7.));}`

const ROCK = `
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)+uSeed*.013); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i).x,h3(i+vec3(1,0,0)).x,f.x),mix(h3(i+vec3(0,1,0)).x,h3(i+vec3(1,1,0)).x,f.x),f.y),mix(mix(h3(i+vec3(0,0,1)).x,h3(i+vec3(1,0,1)).x,f.x),mix(h3(i+vec3(0,1,1)).x,h3(i+vec3(1,1,1)).x,f.x),f.y),f.z);}
vec3 onBall(vec2 q){float r=length(q); if(r>.9995)q*=.9995/r; return vec3(q,sqrt(max(0.,1.-dot(q,q))));}`
// First picture of the moon: height and paleness of the ground.
export const MOON_HEIGHT = `varying vec2 v; uniform float uSeed;` + ROCK + `
// one size of crater: a bowl with a flat floor, a raised rim, a hill in the middle of the big ones
float bowls(vec3 p,float much,float hill){vec3 b=floor(p-.5); float s=0.;
 for(int i=0;i<8;i++){vec3 c=b+vec3(mod(float(i),2.),mod(floor(float(i)*.5),2.),floor(float(i)*.25)),k=h3(c+17.),m=h3(c+71.);
  float r=.15+.27*k.z*k.z, d=length(p-c-.5-.5*(k-.5))/r;
  if(m.x<much&&d<1.7){float in_=max(d*d-1.,-.78); s+=r*((d<1.?in_*.62:0.)+.34*exp(-pow(abs((d-1.02)/.17),2.))+hill*.30*exp(-d*d*26.)+.07*exp(-(d-1.)*3.)*step(1.,d));}}
 return s;}
float rays(vec3 n,vec3 c,float reach){float d=acos(clamp(dot(n,c),-1.,1.)); vec3 a=normalize(cross(c,vec3(.3,.9,.2))),b=cross(c,a); float w=atan(dot(n,b),dot(n,a));
 float s=pow(max(.5+.5*sin(w*7.+3.*sin(w*3.+uSeed)),0.),5.)+.7*pow(max(.5+.5*sin(w*17.+2.*sin(w*5.)),0.),7.); return (s*exp(-d/reach)+1.1*exp(-d*d*260.))*smoothstep(.0,.05,d+.02);}
void main(){vec3 n=onBall((v*2.-1.)*1.03);
 float big=n3(n*1.9+vec3(3.1,uSeed,1.7))*.62+n3(n*4.1+9.)*.27+n3(n*9.+4.)*.11, sea=smoothstep(.50,.60,big), dry=1.-.82*sea;
 float h=bowls(n*2.3+5.,.55,1.)/2.3*.95*mix(1.,.45,sea)+bowls(n*4.7+2.,.68,1.)/4.7*dry+bowls(n*9.3+8.,.72,.6)/9.3*dry+bowls(n*18.+1.,.72,0.)/18.*dry*1.05+bowls(n*35.+3.,.66,0.)/35.*mix(1.,.4,sea)+bowls(n*66.+6.,.6,0.)/66.*.9;
 h+=(n3(n*21.)*.5+n3(n*43.)*.3+n3(n*90.)*.2-.5)*.011*dry;
 float pale=mix(.86,.40,sea)*(.80+.40*n3(n*13.+2.))+.34*rays(n,normalize(vec3(.30,-.70,.62)),.34)+.26*rays(n,normalize(vec3(-.47,-.66,.55)),.24);
 gl_FragColor=vec4(h*.30,clamp(pale,.1,1.25),sea,1.);}`
// Second picture: the same ground under a sun that stands low, each rim with its shadow. uCut lets it be made in strips.
export const MOON_LIGHT = `varying vec2 v; uniform sampler2D uRaw; uniform float uSeed,uGrain;` + ROCK + `
float H(vec2 q){return texture2D(uRaw,q/2.06+.5).r;}
void main(){vec2 q=(v*2.-1.)*1.03; float r=length(q); if(r>.995)q*=.995/r; vec3 n=onBall(q),S=normalize(vec3(.03,-.93,-.30)); float e=uGrain*2.06;
 vec2 g=vec2(H(q+vec2(e,0.))-H(q-vec2(e,0.)),H(q+vec2(0.,e))-H(q-vec2(0.,e)))/(2.*e); g*=min(1.,2.4/(length(g)+1e-4)); vec3 G=vec3(g,0.); G-=n*dot(G,n);
 vec3 N=normalize(n-G*1.25); float h=H(q),open=1.;
 for(int i=0;i<30;i++){float t=.004+.0030*float(i)*(1.+float(i)*.11); vec3 P=n*(1.+h+.0006)+S*t; if(P.z<0.)break; open=min(open,.5+(length(P)-1.-H(P.xy))/(t*.10+.0012));}
 open=clamp(open,0.,1.); float mu=max(0.,dot(N,S)),ball=dot(n,S), lit=pow(max(mu,0.),mix(.55,.80,n.z))*open*smoothstep(-.03,.07,ball), pale=texture2D(uRaw,q/2.06+.5).g;
 vec3 tint=mix(vec3(.16,.27,.52),vec3(1.,.86,.64),smoothstep(.03,.42,lit));
 vec3 c=tint*lit*pale*1.10+vec3(.014,.023,.046)*pale*(.35+.85*max(0.,N.z))+vec3(.012,.026,.062)*pow(abs(1.-n.z),3.);
 gl_FragColor=vec4(c,1.);}`

export const SKY_VERT = `varying vec3 vDir; uniform mat4 uBack; void main(){vec4 p=uBack*vec4(position.xy,1.,1.); vDir=p.xyz/p.w-cameraPosition; gl_Position=vec4(position.xy,.99999,1.);}`
export const SKY = `varying vec3 vDir;
uniform sampler2D uCloth,uMoon; uniform float uT,uOpen,uWarm,uShow,uLow,uFar,uIn; uniform vec4 uAt; uniform vec2 uTilt;
float dot2(vec2 p){return dot(p,p);}
// One bank of cloud: how thick it is here. The bank hangs from above to a torn lower edge, and parts round the moon.
float bank(vec2 p,float edge,float size,float pace,float off,float gone){
 vec2 m=p-uAt.xy; float side=m.x/(3.+abs(m.x)); p.x-=side*gone*9.; p.y-=gone*2.5;
 vec2 q=p*size*vec2(.62,1.)+vec2(uT*pace+off,off*1.7); vec4 a=texture2D(uCloth,q),b=texture2D(uCloth,q*2.3+a.rg*.16);
 float body=a.r*.55+a.b*.50+b.b*.26-.60; float hang=(p.y-edge)*.115; hang=hang>0.?min(hang,.9):hang*1.5;
 return body*1.25+hang-gone*(2.05-.050*length(m*vec2(1.,.8)));}
void main(){vec3 d=normalize(vDir); float dz=max(.02,-d.z); vec2 p=d.xy/dz*uFar; float y=max(p.y,0.);
 vec2 m=p-uAt.xy; float away=length(m); vec2 q=vec2(m.x*uTilt.x-m.y*uTilt.y,m.x*uTilt.y+m.y*uTilt.x)/uAt.z; float r=length(q);
 vec3 ivory=mix(vec3(.86,.84,.84),vec3(1.05,.84,.56),uWarm);
 // the night: nearly black above, a breath of blue above the hills
 vec3 col=mix(vec3(.010,.023,.062),vec3(.0022,.0054,.0175),smoothstep(0.,18.,y))+vec3(.038,.056,.090)*exp(-y*.17);
 // stars, few
 vec2 g=p*.42+7.,id=floor(g); vec3 k=fract(sin(vec3(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)),dot(id,vec2(419.2,371.9))))*43758.5453); float star=exp(-dot2(g-id-.15-.7*k.xy)*mix(760.,300.,smoothstep(.9,1.,k.z)))*step(.70,k.z)*(.14+2.6*(k.z-.70)*(k.z-.70)*6.);
 col+=vec3(.50,.62,.85)*star*(.38+.62*uOpen)*smoothstep(3.,14.,y)*step(1.01,r); // a few stars already in the quiet
 // the halo, round the lit side
 float low=away*.5+.5*length(m-vec2(-uTilt.y,-uTilt.x)*uAt.z*.55), halo=exp(-low*.115)*.150+exp(-low*.36)*.26+.010*exp(-abs(away-uAt.z*1.9)*.45);
 halo*=uShow; col+=ivory*mix(vec3(.50,.72,1.14),vec3(1.05,1.,.90),clamp(halo*2.6,0.,1.))*halo;
 float disc=0.; if(r<1.02){float w=fwidth(r)+1e-4; disc=(1.-smoothstep(1.-w*1.6,1.,r))*uShow; vec3 face=texture2D(uMoon,q/2.06+.5).rgb; face=mix(face,face*vec3(1.16,.93,.66),uWarm);
  col=mix(col,face*.98+min(col,vec3(.020,.034,.074))*.50,disc);}
 // thin veils that stay and drift past, lit where the moon is near
 vec4 v1=texture2D(uCloth,p*vec2(.0075,.026)+vec2(uT*.0035,.2)),v2=texture2D(uCloth,p*vec2(.017,.052)+vec2(-uT*.0048,.63)+v1.rg*.12);
 float veil=smoothstep(.50,.78,v1.r*.62+v2.b*.46)*smoothstep(1.5,8.,y); col=mix(col,vec3(.012,.026,.066)+ivory*vec3(.52,.68,1.)*(.30*exp(-away*.085)*mix(.32,1.,uShow)),veil*(.40-.30*disc));
 // the cloud: three banks, the farthest first, a pearl light inside
 float inside=1.-uShow*.35, glow=exp(-dot2(m*vec2(1.,1.15))*.0060)*inside*1.35, wide=exp(-away*.062); // in the quiet the hidden moon already lights the cloud from inside
 vec2 to=-m/(away+.5);
 for(int i=0;i<3;i++){float f=float(i),gone=clamp(uOpen*1.5-.25*(2.-f),0.,1.); if(p.y<2.)break;
  float e=10.6+f*2.5,z=.0135+.0045*f,o=.17+f*.31; float here=bank(p,e,z,.0011+.0007*f,o,gone),near=bank(p+to*1.7+vec2(0.,.5),e,z,.0011+.0007*f,o,gone);
  float a=smoothstep(.0,.52,here); float shade=exp(-max(0.,near)*1.15)+.9*clamp((here-near)*1.5,-.25,.8), thin=exp(-max(0.,here)*1.5);
  vec3 c=vec3(.011,.023,.060)+vec3(.016,.030,.068)*shade+ivory*vec3(1.02,.97,.92)*(glow*(.14+.52*max(0.,shade))*(.58+.16*f+.10*uLow)+wide*.20*thin*(.5+uShow));
  col=mix(col,c,a*(.97-.25*gone));}
 gl_FragColor=vec4(max(col,0.)*uIn,uIn);}`

// The two threads: one clean curve each, from the ends of the seat to the horns, with a sheen that runs down them.
export const THREAD_VERT = `attribute vec3 aT; uniform vec4 uSeat,uHorns,uAt; uniform vec2 uLean; uniform float uPix,uPlane,uStand; varying float vS,vSide; varying vec2 vP;
vec2 line(float s,float k){vec2 a=uSeat.xy+k*uSeat.zw,b=k<0.?uHorns.xy:uHorns.zw; float w=s*(1.-s); return vec2(mix(a.x,b.x,s),mix(a.y,b.y,s))+uLean*w-vec2((b.x-a.x)*(.20*w+.70*s*exp(-s*7.)*(1.-.75*uStand)),0.);}
void main(){vec2 c=line(aT.x,aT.y),n=normalize(line(min(1.,aT.x+.01),aT.y)-line(max(0.,aT.x-.01),aT.y)); vS=aT.x; vSide=aT.z; vP=c;
 c+=vec2(-n.y,n.x)*aT.z*uPix*1.7; gl_Position=projectionMatrix*viewMatrix*vec4(c.x,c.y+cameraPosition.y,uPlane,1.);}`
export const THREAD = `varying float vS,vSide; varying vec2 vP; uniform vec4 uAt; uniform vec2 uTilt; uniform float uT,uOpen,uShow,uWarm,uLow,uRun,uIn;
void main(){vec2 m=vP-uAt.xy,q=vec2(m.x*uTilt.x-m.y*uTilt.y,m.x*uTilt.y+m.y*uTilt.x)/uAt.z; float over=(1.-smoothstep(.97,1.,length(q)))*(1.-smoothstep(-.35,-.05,q.y))*uShow;
 float run=fract(vS*1.1+uRun),sheen=exp(-pow(abs((run-.5)*9.),2.)); vec3 c=mix(vec3(.38,.44,.58),vec3(.52,.44,.33),uWarm)*(.78+.42*uShow)+vec3(.85,.80,.68)*sheen*(.35+.65*uLow);
 c=mix(c,vec3(.02,.03,.06),over); float a=exp(-vSide*vSide*4.5)*(1.-vSide*vSide)*.95; a*=mix(1.-smoothstep(13.,19.5,vP.y),1.,smoothstep(.25,.8,uOpen))*uIn; gl_FragColor=vec4(c,a);}`

// The child, as a shape worked out from a few bones: on the seat in profile with flying hair and bare feet, or standing in the grass, head back.
const BODY = `uniform float uStand,uKick,uHair,uT;
float bone(vec2 p,vec2 a,vec2 b,float r,float s){vec2 d=b-a; float h=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*h)-mix(r,s,h);}
float join(float a,float b,float k){float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25;}
float child(vec2 p){float k=uKick,s=uStand; p.x*=mix(1.,-1.,smoothstep(.35,.65,s));
 vec2 hip=mix(vec2(-.10,.17),vec2(0.,1.02),s),neck=mix(vec2(-.30+.10*k,.98),vec2(-.07,1.74),s),head=neck+mix(vec2(-.02+.03*k,.27),vec2(-.09,.25),s);
 vec2 knee=mix(vec2(.52,.24),vec2(.05,.52),s),foot=mix(vec2(mix(.52,1.12,k),mix(-.42,.20,k)),vec2(.0,.02),s),knee2=mix(vec2(.46,.13),vec2(-.12,.52),s),foot2=mix(vec2(mix(.30,.98,k),mix(-.44,-.10,k)),vec2(-.15,.02),s);
 float d=bone(p,neck-vec2(0.,.08),hip,.13,.17); d=join(d,bone(p,hip,mix(hip+vec2(.30,.02),hip+vec2(-.02,-.34),s),.18,mix(.17,.33,s)),.12);
 d=min(d,length((p-head)*vec2(1.06,.96))-.205); d=min(d,bone(p,neck+vec2(0.,-.02),head,.06,.06));
 d=min(d,min(bone(p,hip,knee,.10,.065),bone(p,knee,foot,.062,.038))); d=min(d,min(bone(p,hip,knee2,.10,.065),bone(p,knee2,foot2,.062,.038)));
 d=min(d,min(bone(p,foot,foot+mix(vec2(.10,.13),vec2(.17,-.01),s),.040,.026),bone(p,foot2,foot2+mix(vec2(.11,.11),vec2(.16,-.01),s),.040,.026)));
 vec2 h1=mix(vec2(.66,1.16),vec2(.46,2.22),s),h2=mix(vec2(-.76,1.14),vec2(-.30,1.02),s); d=min(d,min(bone(p,neck+vec2(.05,-.10),h1,.060,.038),bone(p,neck+vec2(-.05,-.10),h2,.060,.038)));
 // hair: five locks that stream away from the flight
 for(int i=0;i<5;i++){float f=float(i),w=sin(uT*(2.1+.3*f)+f*1.9); vec2 a=head+vec2(-.05*uHair,.15-.06*f),b=a+vec2(-uHair*(.34+.05*f),-.10+.05*w-.05*f-.14*(1.-abs(uHair))),c=b+vec2(-uHair*(.34-.03*f),.02+.11*w-.05*f-.20*(1.-abs(uHair)));
  d=join(d,min(bone(p,a,b,.10,.055),bone(p,b,c,.055,.010)),.05);}
 return d;}
float seat(vec2 p){p.y+=.035; return max(abs(p.x)-.66,abs(p.y)-.045);}`
export const CHILD_VERT = `uniform vec3 uPlace; uniform float uRoll,uPlane,uSize; varying vec2 vP; void main(){vP=position.xy*1.9+vec2(0.,.75); vec2 p=vP*uSize; float c=cos(uRoll),s=sin(uRoll); p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+uPlace.xy;
 gl_Position=projectionMatrix*viewMatrix*vec4(p.x,p.y+cameraPosition.y,uPlane,1.);}`
export const CHILD = `varying vec2 vP; uniform vec3 uPlace; uniform float uPix,uSize,uShow,uWarm,uBoard,uIn;` + BODY + `
float shape(vec2 p){return mix(seat(p),child(p),step(uBoard,.5));}
void main(){float w=uPix/uSize*.75,d=shape(vP); float a=1.-smoothstep(-w,w,d); if(a<.01)discard; float top=shape(vP+vec2(0.,.085));
 vec3 c=vec3(.006,.010,.026)+mix(vec3(.55,.63,.78),vec3(.85,.66,.42),uWarm)*smoothstep(-.01,.08,top)*(.52+.48*uShow)+vec3(.10,.13,.20)*smoothstep(.2,1.3,vP.y)*(.55+.45*uShow); gl_FragColor=vec4(c,a*uPlace.z*uIn);}`
export const CHILD_SHADE = `varying vec2 vP; uniform vec3 uPlace; uniform float uBoard;` + BODY + `void main(){float d=min(child(vP)+(1.-uPlace.z),seat(vP)); gl_FragColor=vec4(1.-smoothstep(-.02,.05,d));}`

export const DUST_VERT = `attribute vec2 aLife; uniform float uPix,uPx; varying float vA; void main(){vA=aLife.x; vec4 m=viewMatrix*vec4(position.x,position.y+cameraPosition.y,position.z,1.); gl_Position=projectionMatrix*m; gl_PointSize=max(3.,aLife.y*uPx/320.);}`
export const DUST = `varying float vA; uniform float uWarm,uIn; void main(){vec2 p=gl_PointCoord*2.-1.; float g=(exp(-dot(p,p)*14.)*1.1+.22*exp(-dot(p,p)*3.5))*(1.-smoothstep(.7,1.,length(p))); gl_FragColor=vec4(mix(vec3(1.,.93,.80),vec3(1.1,.80,.48),uWarm)*g*vA*1.5*uIn,0.);}`

// All the glows in one program: the dim blue night inside the bow of the crescent (kind 0, seen
// from the sea, giving way softly to the real land and sky as she comes near), a faint halo
// behind the crescent (kind 1, additive), and the one lit window of the small house (kind 2,
// inside). Premultiplied; additive light adds to the colour and not to the alpha.
export const GLOW_VERT = `attribute float aKind; attribute vec2 aLocal; varying float vK; varying vec2 vL; varying vec3 vP;
void main(){vK=aKind; vL=aLocal; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
export const GLOW = `varying float vK; varying vec2 vL; varying vec3 vP; uniform sampler2D uCloth; uniform float uT,uIn,uShow,uWarm,uLow;
void main(){float r=length(vL); vec3 c; float a;
 if(vK<.5){ // the blue night in the bow: deep above, a hill against it below, first dim
  float hill=smoothstep(.06,-.10,vL.y+.34+.10*sin(vL.x*4.2+1.3)+.05*sin(vL.x*9.));
  vec4 cloth=texture2D(uCloth,vL*vec2(.5,.9)+vec2(uT*.002,.4));
  c=mix(vec3(.020,.042,.105),vec3(.006,.014,.045),smoothstep(-.4,.9,vL.y))*(.8+.45*cloth.r);
  c=mix(c,vec3(.010,.020,.052),hill*.85);
  c+=vec3(.55,.62,.85)*pow(max(0.,cloth.a-.72),2.)*1.4*(1.-hill); // a few soft stars
  c+=vec3(1.,.72,.40)*exp(-pow(length((vL-vec2(.42,-.30))*vec2(1.4,1.)),2.)*160.)*.8; // the house window, far off in it
  a=(1.-smoothstep(.62,1.,r))*(1.-uIn)*.96;
 } else if(vK<1.5){ // halo behind the crescent, strongest in the bow
  c=mix(vec3(.45,.58,.92),vec3(.95,.78,.52),uWarm)*(.16+.30*uShow+.08*uLow);
  a=0.; c*=exp(-r*r*2.6)*(1.-uIn*.85);
 } else { // the house window from inside: warm, soft at the edges, a cross of frame
  float frame=smoothstep(.05,.10,abs(vL.x))*smoothstep(.05,.10,abs(vL.y));
  c=vec3(1.15,.72,.36)*(.55+.45*frame)*(1.+.08*sin(uT*2.7));
  a=(1.-smoothstep(.72,1.,max(abs(vL.x),abs(vL.y))))*uIn*.95; c*=a; gl_FragColor=vec4(c,a); return;
 }
 if(vK<.5)c*=a; if(a<.004&&vK<.5)discard; gl_FragColor=vec4(c,a);}`
