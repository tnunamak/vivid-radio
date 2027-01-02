// The evening around the kite: a storm that moves off, one band of straw-gold light, long grass in the wind, a child with a line.
// Everything lives in front of the eye, so the sky is measured on a flat plane one metre ahead: q.x to the right, q.y above the horizon.
export const NOISE = `
uniform sampler2D uN;
vec4 N(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return texture2D(uN,(i+f+.5)/128.); }
vec4 cloud(vec2 p){ return N(p)*.52+N(p*2.07+vec2(17.3,9.1))*.26+N(p*4.31+vec2(3.7,41.2))*.14+N(p*8.9+vec2(29.1,5.5))*.08; }
float rough(vec2 p){ return N(p).x*.52+N(p*2.07+vec2(17.3,9.1)).x*.26+N(p*4.31+vec2(3.7,41.2)).x*.14+.04; }`

// The land. One function for the cloth of the ground, the blades and the feet of the child.
export const LAND = `
uniform vec2 uRise; uniform float uWave,uWind;
float land(vec2 p){ vec2 a=(p-uRise)/vec2(8.5,7.); return 2.05*exp(-dot(a,a))+.35*sin(p.x*.045+1.7)*cos(p.y*.038)*smoothstep(0.,40.,-p.y); }
float gust(vec2 p){ vec2 a=vec2(p.x*.050+p.y*.022,(p.y+uWave)*.105); vec4 n=N(a), m=N(a*vec2(2.3,2.1)+7.); return .10+.90*smoothstep(.36,.76,n.x*.68+m.y*.34); }`
export const landAt = (x, z, rx, rz) => { const a = (x - rx) / 8.5, b = (z - rz) / 7, far = Math.min(1, Math.max(0, -z / 40)); return 2.05 * Math.exp(-a * a - b * b) + .35 * Math.sin(x * .045 + 1.7) * Math.cos(z * .038) * far * far * (3 - 2 * far) }

export const SKY_V = `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }`
export const SKY_F = NOISE + `
varying vec3 vDir; uniform vec2 uHeart,uKiteAt; uniform float uT,uGlow,uCoil,uKite,uSeed,uDrift;
void main(){
 vec3 d=normalize(vDir); vec2 q=d.xy/max(.05,-d.z); float y=q.y;
 // clear air behind the storm: gold at the edge of the world, slate above
 float band=exp(-pow(max(y,0.)/.040,1.35));
 vec3 col=mix(vec3(.050,.074,.128),vec3(.018,.030,.064),smoothstep(.05,.55,y));
 col+=vec3(.26,.160,.100)*exp(-max(y,0.)*16.)*.55;
 col=mix(col,vec3(.92,.55,.22),band*.84);
 // long thin bars of cloud across the band
 vec4 s=N(vec2(q.x*3.2+uDrift*.6+uSeed,y*58.)), s2=N(vec2(q.x*7.+uDrift+4.,y*120.+9.));
 float bars=smoothstep(.50,.80,s.x*.7+s2.y*.3)*smoothstep(.008,.03,y)*(1.-smoothstep(.10,.17,y));
 col=mix(col,vec3(.085,.075,.105)+vec3(.34,.17,.07)*band,bars*.72);
 // the storm, in three depths, with a light in its heart
 vec2 h=q-uHeart; vec4 wob=N(q*6.5+vec2(uDrift*.5,uSeed)); float r=max(0.,length(h*vec2(.88,1.25))+(wob.x-.5)*.055);
 float heart=exp(-r*r*420.), halo=exp(-r*r*78.), wide=exp(-r*8.5);
 vec3 warm=vec3(1.9,.80,.25), ember=vec3(.95,.25,.07);
 vec2 to=mix(-h/(length(h)+.02),vec2(.05,-1.),smoothstep(.08,.34,r));
 for(int k=0;k<3;k++){
  float f=float(k), sc=6.4-f*1.2; vec2 p=(q-vec2(uDrift*(.045+.035*f),0.))*vec2(sc*.82,sc*2.05)+vec2(uSeed+f*13.7,f*7.9);
  p+=(N(p*.55+f*3.).xy-.5)*.42+(N(p*2.9+f).zw-.5)*.16;
  vec4 a=cloud(p); float n=a.x, n2=rough(p+to*vec2(1.,1.5)*.15);
  float floorAt=.145+f*.030+(a.y-.5)*.22;
  float thick=smoothstep(floorAt-.035,floorAt+.10,y+(n-.5)*.30);
  float gap=smoothstep(.34,.62,n+.10*f*(1.-halo)-.04*heart+.22*smoothstep(.2,.5,r));
  float body=thick*gap*(1.-.10*halo);
  float relief=clamp((n-n2)*5.2+.44,0.,1.25);
  vec3 slate=mix(vec3(.010,.016,.034),vec3(.064,.085,.140),relief*(.85-.22*f));
  slate+=vec3(.16,.085,.050)*relief*exp(-max(0.,y-.10)*9.)*(.8-.2*f);                  // the band lights the storm from below
  vec3 within=(warm*halo*.25+ember*wide*.17)*uGlow*(.04+1.15*relief*relief)*(1.-.24*f);  // and its heart from inside
  float rim=body*(1.-body)*4.;
  if(k==0) col+=(warm*heart*1.0+mix(ember,warm,halo)*halo*.24+ember*wide*.06)*uGlow*smoothstep(.10,.24,y);
  col=mix(col,slate+within+warm*rim*halo*uGlow*.26,body*(.95-.07*f));
 }
 if(uCoil>.002){ // something long turns in there, seen only as a shadow on the lit cloud
  vec2 c=h*vec2(1.,1.45)+(wob.zw-.5)*.02; float w=atan(c.y,c.x)-uT*.26, l=length(c), turn=fract(w/6.2832);
  float ring=l-.034-.052*turn, thin=mix(.0035,.0105,turn), body=(1.-smoothstep(0.,thin*1.9,abs(ring)))*smoothstep(.0,.10,turn)*(1.-smoothstep(.95,1.,turn));
  col*=1.-uCoil*.40*body*(.90+.10*sin(turn*150.)); }
 vec2 kq=q-uKiteAt; col+=vec3(.046,.022,.014)*uKite*exp(-dot(kq,kq)*9.)*(.30+.7*smoothstep(.1,.3,y));
 col=mix(col,vec3(.60,.34,.155),(1.-smoothstep(-.02,.004,y)));
 col=mix(col,vec3(.006,.009,.015),smoothstep(.03,.13,-y)); // below the edge of the world it is as dark as the steppe: while both come in, one sees through the ground
 gl_FragColor=vec4(col,1.);
}`

// How the kite's lamp falls on what stands in the grass
const LAMP = `
uniform vec3 uLampAt; uniform float uLamp;
vec3 lamp(vec3 w){ vec3 d=uLampAt-w; return vec3(1.,.42,.145)*uLamp*700./(900.+dot(d,d)); }`
export const GROUND_V = NOISE + LAND + `varying vec3 vW; void main(){ vec3 p=position; p.y=land(p.xz); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const GROUND_F = NOISE + LAND + LAMP + `
varying vec3 vW;
void main(){
 vec2 p=vW.xz; float dist=length(cameraPosition-vW), far=1.-exp(-dist*.011), g=mix(gust(p),.40,smoothstep(50.,150.,dist)), near=exp(-dist*.06);
 float fibre=N(vec2(p.x*5.5,p.y*.9)).x*.6+N(vec2(p.x*13.,p.y*2.1)).y*.4;
 vec3 col=mix(vec3(.0035,.0058,.0105),vec3(.022,.032,.048),far);
 col+=vec3(.230,.262,.325)*g*(.05+.95*far*far)*(1.-.68*smoothstep(35.,120.,dist))*(.35+.65*far)*(.55+.45*uWind);
 col+=vec3(.150,.092,.052)*pow(max(far,0.),2.2)*(.55+.45*g);
 col+=lamp(vW)*(.006+.05*g)*(.5+fibre)*far;
 col=mix(col,vec3(.235,.145,.090),smoothstep(120.,700.,dist));
 // the blades end a hundred metres out: from there on the ground itself has their grain, until it is too far to see
 float beyond=smoothstep(55.,105.,dist)*(1.-smoothstep(190.,420.,dist)); col*=1.+beyond*1.5*(N(vec2(p.x*1.5,p.y*.24)).y*.6+N(vec2(p.x*.33+9.,p.y*.07)).z*.4-.5);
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
 float up=vUp*vUp; vec3 col=mix(vec3(.0035,.0058,.0105),vec3(.018,.026,.040),vFar)+vec3(.010,.016,.026)*up;
 col+=vec3(.300,.345,.430)*up*vG*(.32+.84*vFar)*(1.-.60*smoothstep(.38,.65,vFar))*(.55+.45*uWind);
 col+=vec3(.62,.34,.130)*up*pow(max(vFar,0.),1.7)*(.22+.55*vG);
 col+=lamp(vW)*up*(.10+.24*vG);
 gl_FragColor=vec4(col,1.);
}`

// The line: one fine curve, a pixel wide, that catches light here and there.
export const LINE_V = `
attribute vec3 aOn; attribute vec2 aAt; uniform float uPix,uAspect; varying vec2 vAt; varying float vHigh;
void main(){ vec4 a=projectionMatrix*viewMatrix*vec4(position,1.), b=projectionMatrix*viewMatrix*vec4(aOn,1.);
 vec2 d=normalize((b.xy/b.w-a.xy/a.w)*vec2(uAspect,1.)+1e-6); a.xy+=vec2(-d.y/uAspect,d.x)*aAt.y*uPix*1.8*a.w; vAt=aAt; vec3 d3=position-cameraPosition; vHigh=d3.y/-d3.z; gl_Position=a; }`
export const LINE_F = `
varying vec2 vAt; varying float vHigh; uniform float uT,uLit,uGone;
void main(){ float s=vAt.x, e=1.-abs(vAt.y); e*=e*(3.-2.*e);
 float glint=.6*pow(max(.5+.5*sin(s*9.-uT*.55),0.),8.)+.6*pow(max(.5+.5*sin(s*5.+uT*.31+1.),0.),12.);
 vec3 c=mix(vec3(.30,.27,.27),vec3(1.1,.60,.26),smoothstep(.25,1.,s)*.75+.25*uLit);
 float low_=1.-smoothstep(.025,.085,vHigh); c=mix(c*(.62+1.2*glint),vec3(.050,.034,.030),low_);
 gl_FragColor=vec4(c,e*mix(.62+.38*glint,.85,low_)*(1.-smoothstep(uGone-.14,uGone,s))); }`

// The child, drawn as one clear shape against the band of light: coat and scarf in the wind, one arm up with the line, the other free to wave.
export const CHILD_V = `varying vec2 vP; varying vec3 vW; void main(){ vP=position.xy; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
export const CHILD_F = LAMP + `
varying vec2 vP; varying vec3 vW; uniform float uT,uWind,uPull,uGreet,uPix,uFlap;
float cap(vec2 p,vec2 a,vec2 b,float r0,float r1){ vec2 v=b-a; float t=clamp(dot(p-a,v)/dot(v,v),0.,1.); return length(p-a-v*t)-mix(r0,r1,t); }
float join(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
vec3 figure(vec2 p){
 p.x+=.05*uPull*p.y; float t=uFlap;
 // coat: narrow shoulders, a wide hem that the wind carries to the right
 float y=clamp((1.06-p.y)/.72,0.,1.2), blow=uWind*(.20*y*y+.035*y*sin(t*3.1-p.y*7.));
 float half_=.105+.150*y+.02*sin(t*2.3+y*4.)*y*uWind, hem=.36+.05*sin(p.x*13.-t*3.4)*uWind-.12*uWind*smoothstep(-.1,.45,p.x);
 float coat=max(abs(p.x-blow)-half_,max(p.y-1.07,hem-p.y))*.86;
 coat=join(coat,length((p-vec2(0.,1.03))*vec2(1.,1.5))-.115,.07);
 float legs=min(cap(p,vec2(-.07,.45),vec2(-.13,.0),.055,.045),cap(p,vec2(.08,.45),vec2(.15,.0),.055,.045));
 float head=length((p-vec2(.005,1.245))*vec2(1.,.94))-.122, hat=join(max(length((p-vec2(.0,1.285))*vec2(.95,1.))-.137,1.262-p.y),length(p-vec2(-.015,1.447))-.030,.03);
 vec2 elbow=vec2(.235,1.13+.03*uPull), hand=vec2(.365,1.37+.02*uPull);
 float arm=min(cap(p,vec2(.085,1.005),elbow,.066,.052),cap(p,elbow,hand,.052,.036));
 float wv=sin(t*4.2)*.11*uGreet; vec2 e2=mix(vec2(-.17,.80),vec2(-.235,1.12),uGreet), h2=mix(vec2(-.08,.62),vec2(-.31+wv,1.40),uGreet);
 float free_=min(cap(p,vec2(-.085,1.0),e2,.064,.052),cap(p,e2,h2,.052,.038));
 float reach=.36+.50*uWind, s=clamp(p.x/reach,0.,1.), wave=1.105-.20*(1.-uWind)*s+.075*sin(s*6.5-t*3.6)*s*(.4+uWind)+.02*s;
 float scarf=max(abs(p.y-wave)-(.040+.016*s+.008*sin(s*9.-t*3.)),max(-p.x-.07,p.x-reach))*.8; scarf=min(scarf,cap(p,vec2(-.07,1.10),vec2(.07,1.10),.05,.05));
 return vec3(min(min(coat,legs),min(min(head,hat),min(arm,free_))),scarf,hat); }
void main(){
 vec2 p=vP; vec3 f=figure(p); float px=length(cameraPosition-vW)*uPix*.9, d=min(f.x,f.y), a=1.-smoothstep(-px,px,d); if(a<.01) discard;
 vec2 to=normalize(uLampAt.xy-vW.xy); float open=figure(p+to*.045).x; vec3 L=lamp(vW), col=vec3(.0055,.0075,.014);
 col+=smoothstep(-.02,.03,open)*(vec3(.050,.032,.022)+L*.75)+L*.05;
 if(f.z<=f.x+.001) col+=vec3(.030,.005,.003)+L*.06;
 if(f.y<f.x) col=(vec3(.20,.030,.012)+L*vec3(.34,.10,.05))*(1.+.35*sin(p.x*13.-uFlap*3.6+1.));
 gl_FragColor=vec4(col,a);
}`
