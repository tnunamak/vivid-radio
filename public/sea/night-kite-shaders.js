// The evening around the kite: a storm that moves off, one band of straw-gold light, long grass in the wind, a child with a line.
// Everything lives in front of the eye, so the sky is measured on a flat plane one metre ahead: q.x to the right, q.y above the horizon.
export const NOISE = `
uniform sampler2D uN;
vec4 N(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return texture2D(uN,(i+f+.5)/128.); }
vec4 cloud(vec2 p){ return N(p)*.52+N(p*2.07+vec2(17.3,9.1))*.26+N(p*4.31+vec2(3.7,41.2))*.14+N(p*8.9+vec2(29.1,5.5))*.08; }`

// The land. One function for the cloth of the ground, the blades and the feet of the child.
export const LAND = `
uniform vec2 uRise; uniform float uWave,uWind;
float land(vec2 p){ vec2 a=(p-uRise)/vec2(8.5,7.); return 2.05*exp(-dot(a,a))+.35*sin(p.x*.045+1.7)*cos(p.y*.038)*smoothstep(0.,40.,-p.y); }
float gust(vec2 p){ vec2 a=vec2(p.x*.021+p.y*.010,(p.y+uWave)*.050); vec4 n=N(a), m=N(a*vec2(2.3,2.1)+7.); return smoothstep(.34,.86,n.x*.68+m.y*.34); }`
export const landAt = (x, z, rx, rz) => { const a = (x - rx) / 8.5, b = (z - rz) / 7, far = Math.min(1, Math.max(0, -z / 40)); return 2.05 * Math.exp(-a * a - b * b) + .35 * Math.sin(x * .045 + 1.7) * Math.cos(z * .038) * far * far * (3 - 2 * far) }

export const SKY_V = `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }`
export const SKY_F = NOISE + `
varying vec3 vDir; uniform vec2 uHeart,uKiteAt; uniform float uT,uGlow,uCoil,uBuild,uKite,uSeed,uDrift;
void main(){
 vec3 d=normalize(vDir); vec2 q=d.xy/max(.05,-d.z); float y=q.y;
 // clear air behind the storm: gold at the edge of the world, slate above
 float band=exp(-pow(max(y,0.)/.040,1.35));
 vec3 col=mix(vec3(.050,.074,.128),vec3(.018,.030,.064),smoothstep(.05,.55,y));
 col+=vec3(.30,.190,.120)*exp(-max(y,0.)*13.)*.62;
 col=mix(col,vec3(1.05,.62,.25),band*.86);
 // long thin bars of cloud across the band
 vec4 s=N(vec2(q.x*3.2+uDrift*.6+uSeed,y*58.)), s2=N(vec2(q.x*7.+uDrift+4.,y*120.+9.));
 float bars=smoothstep(.50,.80,s.x*.7+s2.y*.3)*smoothstep(.008,.03,y)*(1.-smoothstep(.10,.17,y));
 col=mix(col,vec3(.085,.075,.105)+vec3(.34,.17,.07)*band,bars*.72);
 // the storm, in three depths, with a light in its heart
 vec2 h=q-uHeart; float r=length(h*vec2(1.,1.18));
 float heart=exp(-r*r*95.), halo=exp(-r*r*22.), wide=exp(-r*5.2);
 vec3 warm=vec3(1.9,.80,.25), ember=vec3(.95,.25,.07);
 vec2 to=normalize(mix(-h,vec2(.05,-1.),smoothstep(.10,.30,r))+1e-4);
 for(int k=0;k<3;k++){
  float f=float(k), sc=5.2-f*1.1; vec2 p=(q-vec2(uDrift*(.045+.035*f),0.))*vec2(sc,sc*1.55)+vec2(uSeed+f*13.7,f*7.9);
  p+=(N(p*.55+f*3.).xy-.5)*1.1;
  vec4 a=cloud(p); float n=a.x, n2=cloud(p+to*vec2(1.,1.5)*.24).x;
  float floorAt=.145+f*.030+(a.y-.5)*.22;
  float thick=smoothstep(floorAt-.035,floorAt+.10,y+(n-.5)*.30);
  float gap=smoothstep(.34,.62,n+.10*f*(1.-halo)-.16*heart+.22*smoothstep(.2,.5,r));
  float body=thick*gap;
  float relief=clamp((n-n2)*4.2+.42,0.,1.3);
  vec3 slate=mix(vec3(.010,.016,.034),vec3(.064,.085,.140),relief*(.85-.22*f));
  slate+=vec3(.16,.085,.050)*relief*exp(-max(0.,y-.10)*9.)*(.8-.2*f);                  // the band lights the storm from below
  vec3 within=(warm*halo*.62+ember*wide*.30)*uGlow*(.16+1.05*relief*relief)*(1.-.24*f);  // and its heart from inside
  float rim=body*(1.-body)*4.;
  if(k==0) col+=(warm*heart*1.5+mix(ember,warm,halo)*halo*.55+ember*wide*.12)*uGlow*smoothstep(.10,.24,y);
  col=mix(col,slate+within+warm*rim*halo*uGlow*.26,body*(.95-.07*f));
  if(k==0){ // something turns in there
   vec2 c=h*vec2(1.,1.5); float w=atan(c.y,c.x)+uT*.22, ring=length(c)-.052-.016*sin(w*2.)-.010*sin(w*3.+uT*.3);
   col*=1.-uCoil*.62*exp(-ring*ring*5200.)*(.55+.45*sin(w))*(.75+.25*sin(w*34.)); }
 }
 vec2 kq=q-uKiteAt; col+=vec3(.30,.085,.026)*uKite*exp(-dot(kq,kq)*9.)*(.30+.7*smoothstep(.1,.3,y));
 col=mix(col,vec3(.60,.34,.155),smoothstep(.004,-.02,y));
 gl_FragColor=vec4(col,1.);
}`

// How the kite's lamp falls on what stands in the grass
const LAMP = `
uniform vec3 uLampAt; uniform float uLamp;
vec3 lamp(vec3 w){ vec3 d=uLampAt-w; return vec3(1.,.36,.10)*uLamp*420./(260.+dot(d,d)); }`
export const GROUND_V = NOISE + LAND + `varying vec3 vW; void main(){ vec3 p=position; p.y=land(p.xz); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const GROUND_F = NOISE + LAND + LAMP + `
varying vec3 vW;
void main(){
 vec2 p=vW.xz; float dist=length(cameraPosition-vW), far=1.-exp(-dist*.011), g=gust(p), near=exp(-dist*.06);
 float fibre=N(vec2(p.x*5.5,p.y*.9)).x*.6+N(vec2(p.x*13.,p.y*2.1)).y*.4;
 vec3 col=mix(vec3(.0045,.0070,.0120),vec3(.020,.028,.040),far);
 col+=vec3(.105,.120,.150)*g*(.10+.90*far)*(.55+.9*fibre*near+.45*(1.-near))*(.55+.45*uWind);
 col+=vec3(.50,.28,.115)*pow(far,2.6)*(.30+.85*g);
 col+=lamp(vW)*(.018+.10*g)*(.5+fibre);
 col=mix(col,vec3(.52,.30,.145),smoothstep(190.,620.,dist));
 gl_FragColor=vec4(col,1.);
}`
export const GRASS_V = NOISE + LAND + `
attribute vec4 aHome; attribute vec2 aKind; uniform float uT,uPix;
varying float vUp,vG,vFar; varying vec3 vW;
void main(){
 vec2 b=aHome.xy; float y=position.y, g=gust(b), tall=aHome.z*(1.-.45*exp(-dot(b-uRise,b-uRise)*.35));
 vec3 w=vec3(b.x,land(b)-.05,b.y); float dist=length(cameraPosition-w);
 float lean=(.16+.95*g*(.35+.65*uWind)+.05*sin(uT*2.1+aHome.w*40.)*uWind)*y*y;
 float c=sqrt(max(.1,1.-lean*lean*.55));
 w.y+=tall*y*c; w.x+=tall*(lean*.42+aKind.x*y*y*.42); w.z-=tall*lean*.80;
 w.x+=position.x*max(aKind.y,dist*uPix*1.15)*(1.-.86*y);
 vUp=y; vG=g; vFar=1.-exp(-dist*.011); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const GRASS_F = LAMP + `
varying float vUp,vG,vFar; varying vec3 vW; uniform float uWind;
void main(){
 float up=vUp*vUp; vec3 col=mix(vec3(.0035,.0055,.0095),vec3(.016,.023,.034),vFar);
 col+=vec3(.125,.145,.180)*up*vG*(.12+.95*vFar)*(.55+.45*uWind);
 col+=vec3(.62,.34,.130)*up*pow(vFar,1.7)*(.22+.55*vG);
 col+=lamp(vW)*up*(.035+.16*vG);
 gl_FragColor=vec4(col,1.);
}`

// The line: one fine curve, a pixel wide, that catches light here and there.
export const LINE_V = `
attribute vec3 aOn; attribute vec2 aAt; uniform float uPix,uAspect; varying vec2 vAt;
void main(){ vec4 a=projectionMatrix*viewMatrix*vec4(position,1.), b=projectionMatrix*viewMatrix*vec4(aOn,1.);
 vec2 d=normalize((b.xy/b.w-a.xy/a.w)*vec2(uAspect,1.)+1e-6); a.xy+=vec2(-d.y/uAspect,d.x)*aAt.y*uPix*2.1*a.w; vAt=aAt; gl_Position=a; }`
export const LINE_F = `
varying vec2 vAt; uniform float uT,uLit,uGone;
void main(){ float s=vAt.x, e=1.-abs(vAt.y); e*=e*(3.-2.*e);
 float glint=pow(.5+.5*sin(s*23.-uT*.55),18.)+.7*pow(.5+.5*sin(s*9.+uT*.31+1.),26.);
 vec3 c=mix(vec3(.30,.27,.27),vec3(1.1,.60,.26),smoothstep(.25,1.,s)*.75+.25*uLit);
 gl_FragColor=vec4(c*(.55+1.5*glint),e*(.50+.5*glint)*(1.-smoothstep(uGone-.14,uGone,s))); }`

// The child, drawn as one clear shape against the band of light: coat and scarf in the wind, one arm up with the line, the other free to wave.
export const CHILD_V = `varying vec2 vP; varying vec3 vW; void main(){ vP=position.xy; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
export const CHILD_F = LAMP + `
varying vec2 vP; varying vec3 vW; uniform float uT,uWind,uPull,uGreet,uPix,uFlap;
float cap(vec2 p,vec2 a,vec2 b,float r0,float r1){ vec2 v=b-a; float t=clamp(dot(p-a,v)/dot(v,v),0.,1.); return length(p-a-v*t)-mix(r0,r1,t); }
float join(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
void main(){
 vec2 p=vP; p.x+=.05*uPull*p.y; float t=uFlap;
 // coat: narrow shoulders, a wide hem that the wind carries to the right
 float y=clamp((1.06-p.y)/.72,0.,1.2), blow=uWind*(.16*y*y+.035*y*sin(t*3.1-p.y*7.));
 float half_=.105+.155*y+.02*sin(t*2.3+y*4.)*y*uWind, hem=.34+.05*sin(p.x*13.-t*3.4)*uWind-.10*uWind*smoothstep(-.1,.45,p.x);
 float coat=max(abs(p.x-blow)-half_,max(p.y-1.07,hem-p.y))*.86;
 coat=join(coat,length((p-vec2(0.,1.03))*vec2(1.,1.5))-.115,.07);
 float legs=min(cap(p,vec2(-.07,.45),vec2(-.13,.0),.055,.045),cap(p,vec2(.08,.45),vec2(.15,.0),.055,.045));
 float head=length((p-vec2(.005,1.245))*vec2(1.,.94))-.118, hat=join(max(length((p-vec2(.0,1.285))*vec2(.95,1.))-.137,1.262-p.y),length(p-vec2(-.015,1.447))-.034,.03);
 vec2 elbow=vec2(.235,1.13+.03*uPull), hand=vec2(.365,1.37+.02*uPull);
 float arm=min(cap(p,vec2(.085,1.005),elbow,.062,.05),cap(p,elbow,hand,.05,.034));
 float wv=sin(t*4.2)*.11*uGreet; vec2 e2=mix(vec2(-.20,.80),vec2(-.235,1.12),uGreet), h2=mix(vec2(-.13,.62),vec2(-.31+wv,1.40),uGreet);
 float free_=min(cap(p,vec2(-.085,1.0),e2,.06,.05),cap(p,e2,h2,.05,.037));
 float s=clamp(p.x/(.34+.42*uWind),0.,1.), wave=1.105-.20*(1.-uWind)*s+.075*sin(s*6.5-t*3.6)*s*(.4+uWind)-.05*s;
 float scarf=max(abs(p.y-wave)-(.042+.018*s),max(-p.x-.07,p.x-(.34+.42*uWind)))*.8; scarf=min(scarf,cap(p,vec2(-.07,1.10),vec2(.07,1.10),.05,.05));
 float dark=min(min(min(coat,legs),min(head,hat)),min(arm,free_)), px=length(cameraPosition-vW)*uPix*.9;
 float d=min(dark,scarf); float a=1.-smoothstep(-px,px,d); if(a<.01) discard;
 vec3 L=lamp(vW), col=vec3(.0055,.0075,.014)+L*.10;
 float edge=smoothstep(-.050,-.004,d);
 col+=edge*(vec3(.17,.090,.036)+L*.55*smoothstep(.2,1.2,p.y));
 if(hat<min(min(coat,head),arm)) col+=vec3(.040,.008,.004)+L*.10;
 if(scarf<dark) col=vec3(.24,.040,.016)*(1.+.35*sin(s*6.5-t*3.6+1.))+L*vec3(.34,.10,.05);
 gl_FragColor=vec4(col,a);
}`
