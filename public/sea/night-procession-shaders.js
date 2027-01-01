// Light and air of the procession. One sky, one mist, and both are used by everything that stands in them.
export const AIR = `
uniform float uT,uOpen,uSeed;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21)+uSeed); p+=dot(p,p+45.32); return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
vec3 heaven(vec3 d){ float h=max(0.,d.y), side=exp(-pow(abs(d.x/max(.2,-d.z+.35)-.02),2.)*3.2);
 vec3 c=mix(vec3(.0040,.0085,.034),vec3(.0055,.0100,.046),uOpen);
 c+=mix(vec3(.020,.036,.118),vec3(.042,.058,.165),uOpen)*exp(-h*mix(4.2,2.3,uOpen));
 c+=mix(vec3(.078,.056,.125),vec3(.215,.150,.265),uOpen)*exp(-h*mix(11.,5.4,uOpen))*(.45+.55*side);
 return c; }
vec3 mist(vec3 c,vec3 w){ vec3 to=w-cameraPosition; float dist=length(to), y0=cameraPosition.y, y1=abs(w.y), H=mix(26.,20.,uOpen), dy=y1-y0;
 float mean=abs(dy)<.5?exp(-y0/H):H*(exp(-min(y0,y1)/H)-exp(-max(y0,y1)/H))/abs(dy);
 float t=dist*(mix(.00055,.00070,uOpen)+mix(.0019,.0042,uOpen)*mean); vec3 d=to/dist; d.y=abs(d.y)*.35;
 return mix(heaven(normalize(d)),c,exp(-t)); }
`
const ROAD = `
uniform sampler2D uRoad; uniform vec2 uLong; uniform float uWalk,uPace,uFront;
float answer(float s){ float d=(s-uFront)/(55.+uFront*.06); return 1.+1.5*exp(-d*d); } // the wave of light that runs along the line
attribute vec4 iWho; // place in the line, step to the side, size, seed
vec4 way(float s){ float k=clamp(s/uLong.x,0.,1.)*(uLong.y-1.), i=floor(k); return mix(texture2D(uRoad,vec2((i+.5)/uLong.y,.5)),texture2D(uRoad,vec2((min(i+1.,uLong.y-1.)+.5)/uLong.y,.5)),k-i); }
vec3 stand(vec3 p,vec4 r,out vec2 f){ f=normalize(r.zw); vec2 g=vec2(-f.y,f.x); p*=iWho.z; return vec3(r.x+f.x*p.x+g.x*(p.z+iWho.y),p.y,r.y+f.y*p.x+g.y*(p.z+iWho.y)); }
float stride(){ return (uWalk+iWho.x)*1.15+iWho.w*6.28; }
vec3 swing(vec3 lamp,float ph){ return lamp+vec3(.10*sin(ph-.6),.05*abs(sin(ph)),.13*sin(ph*.5+1.))*(.35+.65*uPace); }
`
export const SKY = {vertex: `varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragment: AIR + `varying vec3 v;
void main(){ vec3 d=normalize(v); float below=step(d.y,0.); d.y=abs(d.y); vec3 c=heaven(d);
 vec2 q=vec2(atan(d.x,-d.z),d.y)*38.; vec2 i=floor(q),f=fract(q); float h=hash(i); vec2 at=.2+.6*vec2(hash(i+7.1),hash(i+3.3));
 c+=vec3(.55,.66,1.)*(1.-smoothstep(.01,.065,length(f-at)))*step(.80,h)*(.25+.75*hash(i+1.7))*smoothstep(.06,.32,d.y)*(.35+.25*sin(uT*.6+h*40.))*(1.-below);
 float cloud=noise(vec2(q.x*.045+uT*.006,d.y*9.))*noise(vec2(q.x*.11-uT*.004,d.y*21.+4.)); c*=.86+.62*cloud*(1.-smoothstep(.1,.75,d.y));
 gl_FragColor=vec4(c,1.); }`}
// A giant: iPut = where it stands and where it looks, iHow = size, how deep it bows, when it steps, seed.
export const GIANT = {vertex: AIR + `
attribute vec4 way,iPut,iHow; uniform float uSince,uBow,uMirror; varying vec3 vW,vN; varying vec2 vQ; varying float vIn,vY;
vec2 dir(float a){return vec2(sin(a),cos(a));}
vec2 arc(float s,float a,float k){ float b=a+k*s; return abs(k)<1e-4?dir(a)*s:vec2(cos(a)-cos(b),sin(b)-sin(a))/k; }
// the spine leans from the waist (y 56) to the neck (84), curls to the head (97) and runs straight on
vec3 spine(float y,float a,float b){ float s1=clamp(y-56.,0.,28.), s2=clamp(y-84.,0.,13.), s3=max(y-97.,0.); vec2 p=arc(s1,0.,a/28.)+arc(s2,a,b/13.)+dir(a+b)*s3; return vec3(p.x,min(y,56.)+p.y,a*s1/28.+b*s2/13.); }
vec3 bend(vec3 p,float a,float b,out float ang){ vec3 s=spine(p.y,a,b); ang=s.z; return vec3(s.x+cos(s.z)*p.x,s.y-sin(s.z)*p.x,p.z); }
void main(){
 float se=iHow.w, br=sin(uT*.35+se*20.), bow=uBow*iHow.y+.02*br, a=mix(.30,.62,bow), b=mix(.80,1.95,bow), ang, turn=.25*bow*sin(se*40.);
 vec3 p=bend(position,a,b,ang), n=normal; float c=cos(ang),s=sin(ang); n=vec3(c*n.x+s*n.y,c*n.y-s*n.x,n.z);
 float o; vec3 sh=bend(vec3(-.6,78.,0.),a,b,o)-vec3(-.6,78.,0.); float hang=max(0.,72.-position.y)/37.;
 vec3 sl=position+sh; sl.x+=hang*hang*(1.2*sin(uT*.42+se*9.+position.z*.1)+1.5*bow); sl.z+=hang*hang*.8*sin(uT*.31+se*5.);
 p=mix(p,sl,way.z); n=normalize(mix(n,normal,way.z));
 // one step, slow as weather: the leg behind swings through, and the body follows over the standing one
 float go=clamp((uSince-iHow.z)/7.,0.,1.), g=go*go*go*(go*(go*6.-15.)+10.), low=(1.-smoothstep(2.,56.,position.y)), knee=sin(3.14159*clamp(position.y/56.,0.,1.));
 float lift=sin(3.14159*g), far=17.; float body=g*far*.5;
 vec3 shift=vec3(body,-.9*lift,1.6*lift);
 shift.x+=way.x*(-body*low)+way.y*((g*far-body)*low+lift*6.5*knee); shift.y+=way.y*lift*5.*low+way.x*.9*lift*low; shift.z*=1.-(way.x+way.y)*low;
 // cloth breathes at its hem
 float hem=(1.-way.x-way.y-way.z)*(1.-smoothstep(42.,62.,position.y)); shift.x+=hem*(.8*sin(uT*.5+position.z*.35+se*7.)+2.*lift); p+=shift;
 vec2 f=iPut.zw,r=vec2(-f.y,f.x); vec3 w=vec3(iPut.x+iHow.x*(f.x*p.x+r.x*p.z),iHow.x*p.y,iPut.y+iHow.x*(f.y*p.x+r.y*p.z));
 vN=vec3(f.x*n.x+r.x*n.z,n.y,f.y*n.x+r.y*n.z); vY=position.y; vIn=way.w;
 vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vQ=vec2(dot(w-vec3(iPut.x,0.,iPut.y),right),w.y);
 if(uMirror>.5){w.y=-w.y; vN.y=-vN.y;} vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  fragment: AIR + `
uniform float uStars,uGlow,uMirror; varying vec3 vW,vN; varying vec2 vQ; varying float vIn,vY;
float stars(vec2 q,float cell,float rare,float px){ q/=cell; vec2 i=floor(q),f=fract(q); float h=hash(i), r=max(.045,px/cell); vec2 at=.25+.5*vec2(hash(i+5.3),hash(i+2.9)); return (1.-smoothstep(r*.15,r,length(f-at)))*step(rare,h)*(.3+.7*hash(i+9.1))*(.7+.3*sin(uT*(.5+h)+h*60.))*min(1.,.05/r*1.6); }
void main(){ vec3 N=normalize(vN), to=cameraPosition-vW; float dist=length(to); vec3 V=to/dist; float face=abs(dot(N,V)), edge=pow(max(1.-face,0.),2.6);
 vec2 q=vQ+vec2(uT*.35,-uT*.22); float cloud=noise(q*.022)*.6+noise(q*.06+9.)*.4, px=dist*.0021;
 vec3 c=mix(vec3(.0035,.0070,.030),vec3(.010,.015,.060),smoothstep(.3,.8,cloud));
 float band=exp(-pow(abs((q.y-165.+q.x*1.1+40.*(cloud-.5))*.030),2.)); c+=(vec3(.018,.014,.055)*smoothstep(.45,.8,cloud)+vec3(.016,.020,.066)*band*(.3+cloud))*uStars;
 float st=stars(q,6.5,.55,px)+.7*stars(q+31.,3.7,.62,px)+1.5*stars(q-77.,17.,.5,px*1.5);
 c+=vec3(.72,.84,1.25)*st*mix(.45,1.9,uStars)*(.35+.65*face)*(1.-.75*min(1.,vIn));
 // the cold light comes from one side only
 float moon=smoothstep(-.25,.9,dot(N,normalize(vec3(-.80,.30,-.28)))); c+=vec3(.085,.150,.330)*(edge*1.1+.075)*moon*(1.-.6*uMirror)*(1.-.72*vIn*step(vIn,.99))*mix(.75,1.25,uOpen)+vec3(.010,.014,.045)*edge;
 if(vIn>1.5) c=mix(c,vec3(1.25,1.45,2.10)*(.8+.2*sin(uT*.9+vQ.x)),uStars*uStars*.9);
 // the lanterns below warm the feet
 c+=vec3(.30,.105,.022)*uGlow*exp(-abs(vW.y)*.085)*(.35+.65*clamp(-N.x*.6+N.z*.5+.4,0.,1.))*.55;
 c=mist(c,vW);
 // before the release the heads stand in cloud
 vec3 d=-V; d.y=abs(d.y); float veil=smoothstep(62.,150.,abs(vW.y)+14.*noise(vQ*.03+uT*.02))*(1.-uOpen); c=mix(c,heaven(normalize(d)),veil);
 if(uMirror>.5) c=mix(heaven(normalize(d)),c,exp(-abs(vW.y)*.011));
 gl_FragColor=vec4(c,1.); }`}
export const GROUND = {vertex: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragment: AIR + `varying vec3 vW;
void main(){ vec3 to=cameraPosition-vW; float dist=length(to), up=to.y/dist; vec2 p=vW.xz;
 float big=noise(p*.035)*.55+noise(p*vec2(.11,.16)+7.)*.3+noise(p*.45)*.15*exp(-dist*.02); float wet=smoothstep(.36,.62,big);
 float mirror=mix(.16,.80,wet)*mix(.50,1.,pow(max(1.-clamp(up,0.,1.),0.),5.));
 vec3 c=mix(vec3(.0060,.0110,.036),vec3(.0100,.0125,.042),uOpen)*(.7+.6*big)+vec3(.012,.018,.05)*pow(max(noise(p*vec2(.3,1.1)),0.),4.)*exp(-dist*.02);
 vec3 a=mist(vec3(0.),vW), b=mist(vec3(1.),vW); float keep=clamp(b.x-a.x,0.,1.);
 gl_FragColor=vec4(c*(1.-mirror)*keep+a,1.-mirror*keep); }`}
export const BEARER = {vertex: ROAD + `
attribute vec4 paint; attribute vec2 grain; uniform vec3 uLamp; varying vec3 vW,vN,vL,vP; varying vec4 vPaint; varying vec2 vG; varying float vS;
void main(){ vec3 p=position,n=normal; float ph=stride(), part=paint.w, go=.25+.75*uPace; vec3 lamp=swing(uLamp,ph); vec4 col=paint;
 if(part>3.5&&part<4.5||part>5.5&&part<6.5) p+=lamp-uLamp;
 else if(part>.5&&part<2.5){ float s=part<1.5?0.:3.14159, w=clamp((2.9-p.y)/2.9,0.,1.); p.x+=sin(ph+s)*.85*w*go; p.y+=max(0.,cos(ph+s))*.55*w*go; }
 else if(part>2.5&&part<3.5){ float an=-(uWalk)/(.8*iWho.z); vec2 m=vec2(paint.x,.8), d=p.xy-m; p.xy=m+vec2(cos(an)*d.x-sin(an)*d.y,sin(an)*d.x+cos(an)*d.y); col.xyz=vec3(.2,.13,.09); }
 else { float w=1.-clamp(p.y/4.2,0.,1.); w*=w; p.x+=w*.34*sin(ph-.9+p.z*.8)*go; p.z+=w*.22*sin(ph*.5+p.x*.7)*go+.05*p.y*sin(ph*.5)*go*.5; p.y+=.10*abs(sin(ph))*go; }
 vec2 f; vec3 w=stand(p,way(iWho.x-uWalk),f); vec2 g=vec2(-f.y,f.x); vN=vec3(f.x*n.x+g.x*n.z,n.y,f.y*n.x+g.y*n.z); vec3 l=lamp-p; vL=vec3(f.x*l.x+g.x*l.z,l.y,f.y*l.x+g.y*l.z);
 vW=w; vP=p; vPaint=col; vG=grain; vS=iWho.w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  fragment: AIR + `uniform float uGlow; varying vec3 vW,vN,vL,vP; varying vec4 vPaint; varying vec2 vG; varying float vS;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW); if(dot(N,V)<0.)N=-N; float part=vPaint.w, d=length(vL), edge=pow(max(1.-clamp(dot(N,V),0.,1.),0.),3.); vec3 L=vL/max(d,.01), c;
 if(part>3.5&&part<4.5){ float rib=.5+.5*cos(vG.x*3.14159*18.), heart=pow(clamp(dot(N,V),0.,1.),1.3)*.75+.25; c=mix(vec3(1.15,.34,.055),vec3(2.9,1.35,.40),heart*(.55+.45*rib))*(.72+.28*rib)*uGlow; }
 else { vec3 a=vPaint.xyz*(.8+.4*vS);
  float fall=1./(1.+d*d*.30), lit=pow(clamp(dot(N,L)*.80+.20,0.,1.),1.5);
  c=a*vec3(2.5,.98,.26)*lit*fall*uGlow+a*vec3(.055,.100,.300)*(.55+.45*N.y)+vec3(.030,.055,.135)*edge*smoothstep(-.3,.6,-N.x);
  if(part>6.5){ vec2 g=vec2(fract(vG.y*4.)*3.,(vP.y-1.45)/1.35); vec2 f=vec2(fract(g.x),g.y); float w=step(.2,f.x)*step(f.x,.8)*step(.0,f.y)*step(f.y,.62+.3*sqrt(max(0.,1.-pow(abs((f.x-.5)/.3),2.)))); float bar=step(.06,abs(f.x-.5))*step(.05,abs(f.y-.48)); c=mix(c,vec3(2.1,.80,.19)*uGlow*(.6+.4*hash(floor(g+vS*31.))),w*bar); } }
 gl_FragColor=vec4(mist(c,vW),1.); }`}
// Light of the lamps: the glow in the air, its long trace in the wet ground, and the pool under each bearer.
const LIGHT = ROAD + `attribute vec3 iLamp; varying vec2 v; varying float vD,vK; varying vec3 vW;`
const lightFrag = body => AIR + `uniform float uGlow,uRound; varying vec2 v; varying float vD,vK; varying vec3 vW; void main(){ float r=dot(v,v); if(r>1.&&uRound>.5)discard; float a; ${body} vec3 m=mist(vec3(1.),vW)-mist(vec3(0.),vW); gl_FragColor=vec4(vec3(1.,.44,.115)*a*uGlow*vK*mix(1.,clamp(m.x,0.,1.),.42),1.); }`
export const HALO = {vertex: LIGHT + `void main(){ v=position.xy; vec2 f; vec3 w=stand(swing(iLamp,stride()),way(iWho.x-uWalk),f); vW=w; vec4 e=viewMatrix*vec4(w,1.); vD=-e.z; float s=1.1+vD*.0062; vK=answer(iWho.x-uWalk); e.xy+=position.xy*s; e.z+=.5; gl_Position=projectionMatrix*e; }`,
  fragment: lightFrag("float q=1.-r; a=q*q*q*.16+exp(-r*mix(90.,26.,clamp(vD/260.,0.,1.)))*mix(.0,2.6,smoothstep(70.,240.,vD));")}
export const TRACE = {vertex: LIGHT + `void main(){ v=position.xy; vec2 f; vec3 w=stand(swing(iLamp,stride()),way(iWho.x-uWalk),f); w.y*=-(1.35+1.25*position.y); vW=w; vec4 e=viewMatrix*vec4(w,1.); vD=-e.z; vK=answer(iWho.x-uWalk); e.x+=position.x*(1.5+vD*.006); gl_Position=projectionMatrix*e; }`,
  fragment: lightFrag("float x=v.x+.55*(noise(vec2(vW.y*3.4,uT*.7+vW.x))-.5), q=max(0.,1.-x*x), up=v.y+.28, l=(1.-v.y*v.y)*exp(-up*up*mix(1.1,3.2,step(0.,up))); a=q*q*exp(-x*x*5.)*(1.-v.x*v.x)*l*1.1*(.62+.38*noise(vec2(vW.x*.4,vW.y*2.6+uT*.5)));")}
export const POOL = {vertex: LIGHT + `void main(){ v=position.xy; vec2 f; vec3 l=iLamp; l.y=0.; vec3 w=stand(l+vec3(position.x*9.,0.,position.y*9.),way(iWho.x-uWalk),f); w.y=.03; vW=w; vD=distance(w,cameraPosition); vK=answer(iWho.x-uWalk); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  fragment: lightFrag("float q=1.-r; a=q*q*exp(-r*5.5)*.10*(.6+.8*noise(vW.xz*vec2(.5,.9)));")}
export const VEIL = {vertex: `attribute vec4 iVeil; varying vec2 v; varying vec3 vW; varying float vS; void main(){ v=position.xy; vS=iVeil.w; vec3 w=vec3(position.x*iVeil.x,iVeil.y*(position.y+.55),iVeil.z); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  fragment: AIR + `varying vec2 v; varying vec3 vW; varying float vS;
void main(){ vec2 q=vec2(vW.x*.012+uT*.014*(.6+vS)+vS*9.,vW.y*.030+vS*5.); float n=noise(q)*.6+noise(q*vec2(2.3,2.)+3.)*.4, h=(v.y+.55)/1.55; float a=smoothstep(.22,.78,n)*(1.-smoothstep(.25,1.,h))*smoothstep(.0,.30,vW.y/60.)*.62; vec3 d=normalize(vW-cameraPosition); d.y=abs(d.y)*.3; gl_FragColor=vec4(heaven(normalize(d))*1.06,a); }`}
