// What the pieces are made of. A piece carries two materials during a change, and the new one runs along it from root to tip.
const turnHue = ([r, g, b], a) => { const c = Math.cos(a), s = Math.sin(a) * .57735, o = (1 - c) * (r + g + b) / 3; return [r * c + o + (b - g) * s, g * c + o + (r - b) * s, b * c + o + (g - r) * s].map(x => Math.max(.01, x)) }
export function coloursFor(random) { // linear colours. thin = how much light crosses it, core = the light inside, reach = how far that carries
  const lean = (random() - .5) * .5, own = () => lean + (random() - .5) * .35, all = {
    flower: {...[{root: [.30, .02, .52], tip: [.80, .26, .92], accent: [1.0, .70, .16]}, {root: [.05, .05, .42], tip: [.36, .50, 1.0], accent: [1.0, .58, .20]}, {root: [.01, .22, .32], tip: [.20, .74, .66], accent: [1.0, .34, .46]}][Math.floor(random() * 3)], thin: .8, // never the lead's own coral
      gloss: .2, core: [7.5, 3.0, .9], reach: 7},
    flock: {root: [.92, .82, .70], tip: [.95, .52, .10], accent: [.10, .06, .30], thin: .55, gloss: .2, core: [4.0, 1.7, .6], reach: 6},
    nave: {root: [.82, .66, .56], tip: [.96, .80, .62], accent: [1.0, .60, .16], thin: .05, gloss: .3, core: [7.0, 3.0, 1.1], reach: 6},
    whale: {root: [.045, .14, .34], tip: [.09, .32, .50], accent: [.35, .95, 1.0], thin: .10, gloss: .9, core: [1.2, 5.0, 6.0], reach: 4},
    shell: {root: [.96, .80, .70], tip: [.92, .50, .42], accent: [.55, .13, .10], thin: .35, gloss: .8, core: [6.0, 1.6, 2.4], reach: 5},
    stair: {root: [.10, .42, .38], tip: [.16, .60, .50], accent: [1.0, .66, .22], thin: .05, gloss: .7, core: [6.5, 3.6, 1.2], reach: 5},
    moon: {root: [.34, .27, .66], tip: [.98, .82, .74], accent: [.12, .07, .34], thin: .0, gloss: .1, core: [9.0, 2.4, 1.4], reach: 11},
  }
  for (const [name, c] of Object.entries(all)) { const a = own() * (name === "flower" ? .3 : name === "whale" ? .6 : 1); // yellow turned far goes to mud
    for (const k of ["root", "tip", "accent", "core"]) c[k] = turnHue(c[k], a) }
  return all }

export const VERTEX = /* glsl */`
attribute vec4 k0,k1,k2,k3,k4,k5,k6,k7;
uniform vec3 uAt; uniform mat3 uTurn; uniform float uSize;
varying vec3 p,n; varying vec4 q; varying vec4 g; varying vec3 h;
// k0..k3 xyz spine, w half width, roll, thickness, ruffle. k4,k5 facing at root and tip, w widths there. k6 point, blunt, change, luck. k7 role, light, kin, family
void main(){
  float u=position.x,v=position.y,s=position.z,w1=1.-u;
  vec3 a=k0.xyz,b=k1.xyz,c=k2.xyz,d=k3.xyz;
  vec3 C=a*(w1*w1*w1)+b*(3.*w1*w1*u)+c*(3.*w1*u*u)+d*(u*u*u);
  vec3 T=(b-a)*(w1*w1)+(c-b)*(2.*w1*u)+(d-c)*(u*u); float len=length(d-a)*.5+(length(b-a)+length(c-b)+length(d-c))*.5; T=normalize(T+(d-a)*1e-4);
  vec3 N=mix(k4.xyz,k5.xyz,u); N=normalize(N-T*dot(N,T)); vec3 B=cross(T,N);
  float e=abs(2.*u-1.),end=sqrt(max(1.-pow(e,k6.y),0.)),wide=k0.w*mix(k4.w,k5.w,u)*mix(1.,1.-u*u*u,k6.x)*end,thick=k2.w*mix(.35,1.,end);
  float roll=k1.w,f=v*roll*.5,sf=sin(f),cf=cos(f),R=roll>.02?2./roll:0.;
  float x=roll>.02?sf*R*wide:v*wide,y=roll>.02?(1.-cf)*R*wide:0.; vec3 top=N*cf-B*sf,rim=B*cf+N*sf;
  float ph=u*9.+k6.w*40.+v*1.3,rf=k3.w*wide*v*v*smoothstep(.15,.7,u); // waves along the edge of a petal
  float full=sqrt(max(1.-v*v*v*v,0.));
  vec3 L=C+B*x+N*y+top*(rf*sin(ph)+s*thick*.5*full);
  vec3 M=s==0.?rim*v:top*s*mix(1.,.55,abs(v))+rim*v*(1.-full*.75);
  M-=(rim*2.*v/max(wide,.05)*rf*sin(ph)+T*rf*cos(ph)*9./len)*s;
  p=uAt+uTurn*(L*uSize); n=uTurn*normalize(M); q=vec4(u,v,u*len,v*wide); g=vec4(k6.z,k6.w,k7.x,k7.y); h=vec3(s,wide,k7.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`

export const FRAGMENT = /* glsl */`
uniform vec4 uColour[8],uCoreA,uCoreB; uniform int uFrom,uTo; uniform vec3 uAt; uniform float uShow,uWake,uPulse,uReady,uSize,uInk,uBurst;
varying vec3 p,n; varying vec4 q; varying vec4 g; varying vec3 h;
float hash(vec2 a){return fract(sin(dot(a,vec2(41.3,289.1)))*4375.85);}
float noise(vec2 x){vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// Three octaves from one place that asks: a phone's compiler copies the noise for each. The next octave is read from the last, so that it keeps the loop.
float fbm(vec2 x){vec3 o=vec3(1.,0.,.55); float s=0.; while(o.z>.1){s+=noise(x*o.x+o.y)*o.z; o=o.x<2.?vec3(2.13,7.,.28):o.x<4.?vec3(4.41,3.,.17):vec3(0.);} return s;}
struct Skin{vec3 alb;float height,thin,gloss;vec3 glow;};
// u,v 0..1 and -1..1; s,x metres along and across; r luck. Fine lines fade before they are thinner than a pixel.
Skin skin(int id,int o,float u,float v,float s,float x,float r,float role,float face){
  vec4 A=uColour[o],B=uColour[o+1],C=uColour[o+2]; Skin k; k.thin=A.w; k.gloss=B.w; k.glow=vec3(0.); k.height=0.; float a=abs(v),px=length(vec2(fwidth(x),fwidth(s)));
  vec2 m=vec2(s,x)+r*37.; bool heart=role>13.5&&role<14.5,fin=role>14.5; float wire=0.,rim=smoothstep(.86,1.,a)*smoothstep(.0,.12,u);
  if(id==0){ // petal: veins that fan from the root, a deep throat, a pale lit edge
    float vein=sin(v*11.+sin(u*3.+r*9.)*.8+fbm(m*.7)*2.),fine=1.-smoothstep(.05,.4,px); vein=smoothstep(.80,1.,vein)*fine;
    k.alb=mix(A.xyz*.55,B.xyz,smoothstep(.05,.95,u+.22*(fbm(m*.6)-.5)+.12*a)); k.alb=mix(k.alb,A.xyz*.5,vein*.30*(1.-u*.5)); k.alb=mix(k.alb,C.xyz,smoothstep(.86,1.,a)*.5+smoothstep(.30,.0,u)*.5);
    k.alb*=.86+.28*fbm(m*2.2); k.height=vein*.05+.10*fbm(m*1.4)+.12*(1.-smoothstep(.0,.10,a)); wire=vein*.8*(1.-.6*u)+rim*.35; if(heart){ k.alb=mix(C.xyz,A.xyz,.2); k.glow=C.xyz*smoothstep(.6,1.,u)*(.5+1.6*uWake+uPulse); }
  }else if(id==1){ // feather: a shaft, barbs that sweep outward, bars of colour toward the tip
    float barb=sin((s*1.1-abs(x)*1.5)*13.),fine=1.-smoothstep(.02,.16,px),bar=smoothstep(.0,.5,sin(s*3.1-abs(x)*2.2+.5*fbm(m)));
    k.alb=mix(A.xyz,B.xyz,smoothstep(.35,.85,u+.15*(r-.5))); k.alb=mix(k.alb,C.xyz,bar*smoothstep(.35,.9,u)*.75+smoothstep(.90,.99,u)*.7); k.alb*=1.-.22*fine*smoothstep(-.2,1.,barb);
    float shaft=smoothstep(.10,.05,a); k.alb=mix(k.alb,A.xyz,shaft*.5); k.height=.03*barb*fine+.10*shaft; wire=shaft*.7*(1.-smoothstep(.1,.5,px))+smoothstep(.93,1.,u)*.4; if(heart) k.alb=mix(A.xyz,B.xyz,smoothstep(.2,.9,a))*(.85+.15*sin(s*7.+sin(v*9.)*1.2));
  }else if(id==2){ // carved stone: mouldings along it, blind tracery, gilt in the grooves, light behind the glass
    float mold=cos(v*9.42),groove=smoothstep(-.55,-.95,mold),w=max(h.y,.15); vec2 t=vec2(s/(w*1.5),v); float cell=fract(t.x)-.5,arch=length(vec2(cell*1.5,max(a-.18,0.)))-.40,line=smoothstep(.09,.03,abs(arch))*(1.-smoothstep(.04,.3,px))*step(.30,w);
    k.alb=mix(A.xyz,B.xyz,fbm(m*.8))*(.80+.32*fbm(m*3.1)); k.alb=mix(k.alb,C.xyz,groove*.75+line*.55); k.height=.16*mold+.10*line+.08*fbm(m*2.); k.gloss=mix(k.gloss,.9,groove); wire=groove*.45;
    if(fin||!heart&&face<0.){ float pane=smoothstep(.02,-.06,arch); float gp=hash(vec2(floor(t.x),floor(r*9.))); vec3 glass=gp<.45?C.xyz:gp<.8?vec3(.85,.10,.22):vec3(.12,.35,.95); k.glow=glass*pane*(.25+1.1*uWake+.5*uPulse)*(fin?2.2:.30); }
    if(heart) k.glow=C.xyz*(.4+1.2*uWake+uPulse)*smoothstep(.2,.8,u);
  }else if(id==3){ // whale: wet dark plates, long scars, a drift of small lights
    float f=fbm(m*vec2(.35,1.2)); k.alb=mix(A.xyz,B.xyz,smoothstep(.25,.75,f)); bool belly=mod(floor(h.z+.5),2.)>.5&&role<13.5; if(belly) k.alb=mix(k.alb,vec3(.95,.84,.80),smoothstep(.05,.45,u+.25*(f-.5))); k.alb*=.70+.6*fbm(m*3.); float scar=smoothstep(.03,.0,abs(noise(m*vec2(.5,.12))-.5))*(1.-smoothstep(.1,.5,px)); k.alb+=scar*vec3(.12,.17,.20);
    vec2 c=m*1.7,i=floor(c); float b=hash(i),d=length(fract(c)-.5-.3*(vec2(hash(i+3.),hash(i+5.))-.5)); k.glow=C.xyz*smoothstep(.16*b+px*1.5,.02,d)*step(.62,b)*(.2+1.1*uWake)*(.6+.4*sin(uTime*.9+b*40.)); k.height=.08*f+.03*fbm(m*5.);
    if(belly){ k.glow*=.25; k.glow+=mix(vec3(1.,.30,.14),vec3(1.,.62,.30),u)*smoothstep(.62,1.,a)*smoothstep(.12,.7,u)*(.12+.75*uWake+.5*uPulse); k.thin=.4; } k.alb*=1.-.55*smoothstep(.72,1.,a); if(role<13.5&&face<0.){ k.alb=vec3(.30,.09,.16); k.thin=.5; } if(g.w>1.5){ k.alb=vec3(.02); k.gloss=1.; k.glow=C.xyz*.5*smoothstep(.3,.0,abs(u-.8)); }
  }else if(id==4){ // shell: flames of dark over cream, growth lines, mother of pearl inside
    float flame=smoothstep(.48,.56,fbm(vec2(u*3.2+r*.4,s*.12))+.18*sin(u*9.)); k.alb=mix(A.xyz,B.xyz,smoothstep(.2,.9,u)); k.alb=mix(k.alb,C.xyz,flame*.8); float grow=sin(x*16.+fbm(m*.5)*3.)*(1.-smoothstep(.03,.2,px)); k.alb*=.92+.10*grow; k.height=.03*grow+.05*fbm(m*1.5); wire=flame*(1.-flame)*2.4+rim*.5;
    if(face<0.||role>13.5){ float nv=abs(dot(normalize(n),normalize(cameraPosition-p))); k.alb=mix(vec3(.82,.76,.86),.55+.45*cos(6.2832*(nv*1.4+fbm(m*.4)*.8+vec3(0.,.33,.67))),.55); }
    if(role>13.5) k.glow=C.xyz*1.5*smoothstep(.7,1.,u)*(.2+uWake);
  }else if(id==5){ // stair: veined green stone, brass nosing, lit from within
    float f=fbm(m*.9),vein=smoothstep(.035,.0,abs(f-.5+.1*(noise(m*4.)-.5))); k.alb=mix(A.xyz,B.xyz,f)*(.75+.4*fbm(m*2.6)); k.alb=mix(k.alb,vec3(.85,.92,.84),vein*.7); float brass=smoothstep(.80,.88,a)*(1.-step(13.5,role)); k.alb=mix(k.alb,C.xyz,brass); k.height=.06*f+.10*brass; k.gloss=mix(k.gloss,1.,brass); wire=vein*.8;
    if(fin) k.alb=C.xyz; if(heart){ float slit=smoothstep(.75,.95,sin(v*31.416+floor(u*6.)*3.1416)); k.glow=uColour[o+3].xyz*slit*(.2+.7*uWake+.5*uPulse)*step(.08,fract(u*6.)); }
  }else{ // moon: old plates, craters
    k.alb=mix(A.xyz,B.xyz,fbm(m*.7))*(.62+.6*fbm(m*2.3)); float sea=smoothstep(.46,.62,fbm(m*.13+r)); k.alb=mix(k.alb,C.xyz*1.6+.04,sea*.75); k.height=.14*fbm(m*2.)+.05*fbm(m*6.);
    for(int e=0;e<3;e++){ float z=e==0?.13:e==1?.33:.8; vec2 c=m*z+float(e)*5.3,i=floor(c); float b=hash(i+1.),d=length(fract(c)-.5-.34*(vec2(hash(i+3.),hash(i+5.))-.5)),R=.05+.27*b*b,ring=smoothstep(.05,.0,abs(d-R)),bowl=smoothstep(R,R*.45,d),on=step(e==0?.45:.62,b)*(1.-smoothstep(.1,.4,px*z));
      k.alb*=1.-.45*bowl*on+.30*ring*on; k.height+=(.26*ring-.34*bowl)*on*(e==0?1.6:e==1?.9:.4); }
  wire=rim*.8+smoothstep(.12,.0,u)*.5; }
  vec3 fire=uColour[o+3].xyz; k.glow+=fire/max(max(fire.r,fire.g),max(fire.b,.01))*wire*(.05+.22*uWake+.95*uBurst)*mix(1.,.6,uPale); // fine lines of light that run through it and answer the music
  return k; }
void main(){
  if(uInk>.5){ gl_FragColor=vec4(vec3(0.),1.); return; }
  vec3 V=normalize(cameraPosition-p),N=normalize(n); float u=q.x,v=q.y,role=floor(g.z+.5),face=h.x,front=smoothstep(0.,.22,g.x*1.24-u);
  // One place asks for the skin, twice while one form turns into the other: a phone's compiler copies every kind of skin for each place that asks.
  Skin k; for(int i=0;i<2;i++){ if(i==0?front>=1.:front<=0.) continue; Skin m=skin(i==0?uFrom:uTo,4*i,u,v,q.z,q.w,g.y,role,face); if(i==0||front>=1.){ k=m; continue; }
    k.alb=mix(k.alb,m.alb,front); k.height=mix(k.height,m.height,front); k.thin=mix(k.thin,m.thin,front); k.gloss=mix(k.gloss,m.gloss,front); k.glow=mix(k.glow,m.glow,front)+mix(k.alb,vec3(1.,.8,.5),.6)*front*(1.-front)*(1.2+2.*uWake); }
  vec3 dx=dFdx(p),dy=dFdy(p),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); N=normalize(abs(det)*N-sign(det)*(dFdx(k.height)*r1+dFdy(k.height)*r2)*clamp(1.3-length(fwidth(p))*5.,0.,1.));
  vec3 rel=(p-uAt)/(22.*uSize),AB=uCoreB.xyz-uCoreA.xyz,c=uCoreA.xyz+AB*clamp(dot(p-uCoreA.xyz,AB)/max(dot(AB,AB),1e-3),0.,1.)-p; float d=length(c); c/=max(d,1e-3);
  float ao=mix(.35,1.,min(g.w,1.))*mix(.55,1.,smoothstep(0.,.35,u)*.6+.4); ao=mix(ao,ao*ao*mix(.45,1.,smoothstep(.0,.8,u)),uPale); k.thin*=1.-.7*uPale; k.alb=mix(k.alb,pow(max(k.alb,0.),vec3(1.9))*.62,uPale); // cream on white is nothing: there it is inked
  vec3 col=seaLight(k.alb,N,V,p,k.thin,ao)*mix(1.35,1.1,uPale);
  // vast things need one lit edge and one deep shadow: the whole form shades itself
  float side=dot(N,uSun),over=smoothstep(-.9,.6,dot(rel,uSun)+.3*side),lit=smoothstep(-.35,.75,side); col*=mix(mix(vec3(.62,.55,.70),vec3(.74,.70,.82),uPale),vec3(1.08),over*mix(.4,1.,lit)); // light owns the large dark side; this is half of it
  col+=(k.alb*.5+.2)*uSunColor*pow(clamp(1.-abs(dot(N,V)),0.,1.),3.)*smoothstep(.0,.7,side)*over*.5;
  col+=k.alb*(.4+k.alb)*mix(vec3(.42,.30,.40),uShallow*.35,.35)*(.35+.65*max(dot(N,V),0.))*(.35+.5*uWake)*ao*(1.-.6*uPale); // a soft light that comes with the viewer, so the near side always has form
  // light of one colour takes the colour from everything of another: blue in gold went black. What was taken comes back here, so a form keeps its hue in every medium
  vec3 lean=uSunColor/max(max(uSunColor.r,uSunColor.g),max(uSunColor.b,.01)); float kept=dot(k.alb,lean)/max(dot(k.alb,vec3(1.)),.001);
  col+=(k.alb+.03)*clamp(1.-kept,0.,1.)*(.30+.75*max(dot(N,V),0.))*mix(.55,1.15,over)*(.55+.6*uWake)*ao*(1.-uPale);
  float shine=max(dot(N,normalize(V+uSun)),0.); col+=uSunColor*k.gloss*pow(shine,60.)*.35*over;
  // the light inside, on whatever turns toward it, and through whatever is thin
  vec3 core=mix(uColour[3].xyz,uColour[7].xyz,uCoreA.w); float reach=mix(uColour[3].w,uColour[7].w,uCoreA.w)*uSize,nc=dot(N,c); core*=(.25+.75*uWake+.5*uPulse+.6*uReady+1.1*uBurst)/(1.+d*d/(reach*reach));
  col+=k.alb*core*(max(nc*.8+.2,0.)+k.thin*max(-nc,0.)*.8)*.9+k.glow;
  col=seaFog(col,mix(cameraPosition,p,.42)); if(uShow<1.) col=mix(seaScatter(-V),col,uShow);
  gl_FragColor=vec4(col,1.);
}`
