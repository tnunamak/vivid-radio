// Shaders for night-tree.js: one bare tree, sap light in its bark, gold leaves,
// glass ground with glowing roots, and other trees waking to the horizon.
// Linear light out; no tone curve here.
export const NOISE = `
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return .55*vnoise(p)+.28*vnoise(p*2.13)+.17*vnoise(p*4.41);}
vec3 haze(vec3 c,vec3 p){float d=length(p-cameraPosition);
  return mix(c,vec3(.021,.036,.058),1.-exp(-d*.0026));}`
export const GOLD = `vec3(1.05,.46,.10)`, APRICOT = `vec3(1.15,.62,.22)`

export const SKY_V = `varying vec3 vDir; void main(){vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
export const SKY_F = `varying vec3 vDir; uniform float uBloom,uTime,uFall;` + NOISE + `
void main(){vec3 d=normalize(vDir);
  vec3 c=mix(vec3(.016,.030,.058),vec3(.002,.006,.018),smoothstep(-.02,.55,d.y));
  float band=exp(-abs(d.y-.015)*10.)*(.65+.55*max(0.,-d.z));
  c+=vec3(.045,.070,.105)*band;
  c+=vec3(.020,.026,.045)*exp(-max(0.,d.y)*4.5);
  vec2 g=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))*64.;
  vec2 id=floor(g),f=fract(g); float h=hash21(id);
  float star=(1.-smoothstep(.02,.10,length(f-vec2(.25+.5*hash21(id+7.),.25+.5*hash21(id+13.)))));
  c+=vec3(.30,.38,.50)*star*step(.972,h)*smoothstep(.06,.30,d.y)*(.55-.35*uBloom);
  vec3 crownDir=normalize(vec3(0.,.40,-1.));
  c+=${GOLD}*pow(max(0.,dot(d,crownDir)),5.)*uBloom*(1.-.55*uFall)*.16;
  gl_FragColor=vec4(c,1.);}`

export const WOOD_V = `attribute vec4 aBark; varying vec3 vP,vN; varying vec4 vB;
void main(){vP=position; vN=normal; vB=aBark; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export const WOOD_F = `varying vec3 vP,vN; varying vec4 vB; uniform float uSap,uBloom,uPulse,uFall;` + NOISE + `
void main(){vec3 n=normalize(vN), view=normalize(cameraPosition-vP);
  float ang=vB.y*6.2831853, path=vB.z, s=vB.x;
  float twist=ang*8.0+1.1*sin(s*16.+vB.w)+.5*sin(ang*3.0+s*27.);
  float crack=pow(.5+.5*sin(twist),9.);
  float furrow=pow(.5+.5*sin(ang*6.+.7*sin(s*13.+vB.w)),5.);
  float grain=.72+.28*sin(s*96.+ang*17.+sin(ang*9.)*2.);
  float skyLight=max(0.,dot(n,normalize(vec3(-.35,.72,.45))));
  float rim=pow(1.-abs(dot(n,view)),2.4);
  vec3 c=(vec3(.007,.009,.015)+vec3(.030,.042,.062)*skyLight)*grain*(1.-.45*furrow);
  c+=vec3(.045,.068,.100)*rim*(.35+.65*skyLight);
  float reached=smoothstep(path-.045,path+.045,uSap);
  float front=exp(-abs(path-uSap)*20.)*smoothstep(.015,.07,uSap)*(1.-smoothstep(.985,1.,uSap));
  c+=${GOLD}*crack*(reached*.30*(1.-.65*uFall)+front*1.25)*(.75+.25*grain);
  c+=vec3(.10,.045,.012)*rim*reached*(1.-smoothstep(.15,.55,path));
  c+=${APRICOT}*uBloom*(1.-.55*uFall)*(max(0.,n.y)*.10+rim*.07)*(.35+.65*smoothstep(.3,.9,path));
  c+=${GOLD}*crack*uPulse*.10*reached;
  gl_FragColor=vec4(haze(c,vP),1.);}`

export const LEAF_V = `attribute vec4 aHome,aLeaf; uniform float uTime,uSap,uBloom,uFall,uPulse,uGather;
varying vec3 vP,vN; varying float vSide,vOpen,vHash,vShade,vBud;
void main(){float h=aLeaf.x, h2=fract(h*7.13), h3=fract(h*13.71);
  float open=smoothstep(aHome.w,aHome.w+.17,uBloom*1.20);
  float stay=step(.94,h3);
  float ft=clamp((uFall-h2*.52)/.46,0.,1.)*(1.-stay);
  vec3 home=aHome.xyz;
  home+=vec3(sin(uTime*.45+h*40.),.35*cos(uTime*.52+h*31.),cos(uTime*.40+h*23.))*.09*(1.-.6*uGather)*open;
  vec3 drift=vec3(sin(h*43.)*.85,0.,.55+.85*h2);
  vec3 p=home+drift*(ft*ft*40.*(.55+.65*h));
  float groundY=2.2*exp(-dot(p.xz,p.xz)/900.)-.00012*dot(p.xz,p.xz)+.07;
  p.y=mix(home.y,groundY,pow(ft,1.65))+sin(ft*9.+h*30.)*1.1*ft*(1.-ft);
  p.x+=sin(ft*5.+h*20.)*2.2*ft;
  float az=h*6.2831+uTime*.05*(h2-.5)+ft*(4.+7.*h2);
  float pitch=mix(-.9,.35+.75*h3,open)+ft*6.*(h-.5);
  vec3 along=normalize(vec3(cos(az)*cos(pitch),sin(pitch),sin(az)*cos(pitch)));
  vec3 across=normalize(cross(along,vec3(.13,1.,.07))+vec3(.0017,.0009,.0013));
  vec3 nrm=normalize(cross(across,along));
  float land=smoothstep(.90,.995,ft);
  along=normalize(mix(along,normalize(vec3(drift.x,.02,drift.z)),land));
  across=normalize(mix(across,normalize(cross(along,vec3(0.,1.,0.))),land));
  nrm=normalize(mix(nrm,vec3(0.,1.,0.),land));
  float sway=.14*sin(uTime*.6+h*47.)*(1.-.5*uGather)*(1.+uPulse*.8)*open;
  float scale=aLeaf.y*mix(.13,1.,open)*(1.-.25*land);
  p+=scale*(across*position.x+along*position.y+nrm*(position.z+sway*position.y*position.y));
  vP=p; vN=nrm; vSide=position.x; vOpen=open; vHash=h; vShade=aLeaf.w;
  vBud=smoothstep(aLeaf.z-.05,aLeaf.z+.05,uSap)*(1.-open);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const LEAF_F = `varying vec3 vP,vN; varying float vSide,vOpen,vHash,vShade,vBud;
uniform float uPulse,uSnare,uFall;` + NOISE + `
void main(){vec3 n=normalize(vN), view=normalize(cameraPosition-vP);
  if(!gl_FrontFacing)n=-n;
  float face=abs(dot(n,view));
  float vein=exp(-abs(vSide)*11.);
  float depth=.38+.62*vShade;
  float shadeLeaf=step(vHash,.16);
  vec3 lit=mix(${GOLD},${APRICOT},fract(vHash*5.37));
  vec3 c=vec3(.010,.012,.018);
  c+=lit*vOpen*depth*(.30+.55*vein+.45*pow(1.-face,1.6))*(1.-.72*shadeLeaf);
  c+=vec3(.55,.20,.035)*vBud*(.25+.75*vein);
  c+=lit*uPulse*.07*vOpen+vec3(.5,.34,.12)*uSnare*.10*step(.93,fract(vHash*9.17))*vOpen;
  c*=1.-.35*uFall*(1.-vOpen);
  gl_FragColor=vec4(haze(c,vP),1.);}`

export const FARWOOD_V = `attribute vec2 aInfo; varying vec3 vP,vN; varying vec2 vI;
void main(){vP=position; vN=normal; vI=aInfo; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export const FARWOOD_F = `varying vec3 vP,vN; varying vec2 vI; uniform float uDiscover,uFall;` + NOISE + `
void main(){vec3 n=normalize(vN);
  float wake=smoothstep(vI.y,vI.y+.14,(uDiscover-.34)*1.85);
  float climb=smoothstep(vI.x-.06,vI.x+.06,wake*1.05);
  vec3 c=vec3(.008,.013,.024)+vec3(.026,.040,.062)*max(0.,dot(n,normalize(vec3(-.3,.7,.5))));
  c+=${GOLD}*climb*wake*.16*(1.-.45*uFall);
  gl_FragColor=vec4(haze(c,vP),1.);}`

export const FARLEAF_V = `attribute vec4 aHome,aLeaf; uniform float uTime,uDiscover;
varying vec3 vP; varying float vOpen,vHash,vShade,vSide;
void main(){float h=aLeaf.x;
  float open=smoothstep(aHome.w,aHome.w+.16,(uDiscover-.34)*1.85+fract(h*3.71)*.05);
  vec3 p=aHome.xyz+vec3(sin(uTime*.4+h*37.),.3*cos(uTime*.46+h*29.),0.)*.16*open;
  float az=h*6.2831, pitch=.2+.8*fract(h*7.13);
  vec3 along=normalize(vec3(cos(az)*cos(pitch),sin(pitch),sin(az)*cos(pitch)));
  vec3 across=normalize(cross(along,vec3(.11,1.,.05))+vec3(.0017,.0009,.0013));
  vec3 nrm=normalize(cross(across,along));
  p+=aLeaf.y*mix(.16,1.,open)*(across*position.x+along*position.y+nrm*position.z);
  vP=p; vOpen=open; vHash=h; vShade=aLeaf.z; vSide=position.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const FARLEAF_F = `varying vec3 vP; varying float vOpen,vHash,vShade,vSide; uniform float uFall;` + NOISE + `
void main(){float vein=exp(-abs(vSide)*9.);
  vec3 lit=mix(${GOLD},${APRICOT},fract(vHash*5.37));
  vec3 c=vec3(.008,.012,.022)+lit*vOpen*(1.-.45*uFall)*(.22+.60*vShade)*(.45+.55*vein);
  gl_FragColor=vec4(haze(c,vP),1.);}`

export const GROUND_V = `varying vec3 vP,vN; void main(){vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal);
gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export const GROUND_F = `varying vec3 vP,vN; uniform float uTime,uSap,uBloom,uDiscover,uFall; uniform vec3 uFar[9];` + NOISE + `
float segDist(vec2 p,vec2 a,vec2 b,out float t){vec2 pa=p-a,ba=b-a;
  t=clamp(dot(pa,ba)/max(dot(ba,ba),.001),0.,1.); return length(pa-ba*t);}
void main(){vec3 n=normalize(vN), view=normalize(cameraPosition-vP);
  float rad=length(vP.xz), ang=atan(vP.z,vP.x);
  float grass=.62+.55*fbm(vP.xz*vec2(.55,.18))+.30*vnoise(vP.xz*vec2(3.1,.8));
  float slope=1.-n.y;
  vec3 c=mix(vec3(.007,.011,.018),vec3(.016,.024,.034),grass*.6)*(.75+.45*max(0.,n.y));
  c+=vec3(.010,.016,.026)*exp(-rad*.012);
  float pool=exp(-rad*rad/850.);
  c+=${GOLD}*pool*uBloom*(1.-.55*uFall)*(.10+.16*grass);
  c+=vec3(.30,.13,.03)*exp(-rad*rad/60.)*uSap*.35;
  float glass=smoothstep(0.,.45,uDiscover);
  float fres=pow(1.-max(0.,dot(view,n)),3.);
  vec3 glassCol=vec3(.004,.008,.016)+vec3(.05,.085,.13)*fres*(.35+.65*exp(-rad*.01));
  glassCol+=${GOLD}*pool*uBloom*.20*(.4+.6*fres);
  float warp=1.25*sin(rad*.13)+.6*sin(rad*.031+1.7);
  float vein1=pow(1.-abs(sin(ang*7.+warp)),26./(1.+rad*.045));
  float vein2=pow(1.-abs(sin(ang*13.-warp*1.4+rad*.05)),34./(1.+rad*.05));
  float veins=max(vein1,vein2*.72)*exp(-rad/52.);
  float pulse=.55+.45*sin(rad*.55-uTime*2.1);
  glassCol+=${GOLD}*veins*(.35+.85*pulse)*1.15*(1.-.40*uFall);
  glassCol+=${APRICOT}*vein1*exp(-rad/10.)*1.3;
  for(int i=0;i<9;i++){
    float t; float d=segDist(vP.xz,vec2(0.),uFar[i].xy,t);
    float run=smoothstep(0.,.22,(uDiscover-.30)*1.7-t*.72-uFar[i].z*.30);
    float line=exp(-d*d*1.15)*smoothstep(.012,.10,t);
    float wave=.45+.55*sin(t*46.-uTime*2.6);
    glassCol+=${GOLD}*line*run*wave*.55;
    float fd=length(vP.xz-uFar[i].xy);
    float wake=smoothstep(uFar[i].z,uFar[i].z+.14,(uDiscover-.34)*1.85);
    glassCol+=${GOLD}*exp(-fd*fd/420.)*wake*.30;
  }
  c=mix(c,glassCol,glass*.92);
  float cell=hash21(floor(vP.xz*2.4));
  float carpet=step(.70,cell)*(1.-smoothstep(16.,30.,rad))*uFall;
  c+=mix(${GOLD},${APRICOT},cell)*carpet*.20*(.5+.5*glass);
  c+=vec3(.02,.03,.045)*slope;
  gl_FragColor=vec4(haze(c,vP),1.);}`

export const PROPS_V = `varying vec3 vP,vN; void main(){vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export const propsFrag = lamp => `varying vec3 vP,vN; uniform float uBloom;` + NOISE + `
void main(){vec3 n=normalize(vN);
  vec3 lamp=vec3(${lamp.x.toFixed(2)},${lamp.y.toFixed(2)},${lamp.z.toFixed(2)});
  float dl=length(vP-lamp);
  vec3 c=vec3(.009,.010,.014)+vec3(.020,.028,.040)*max(0.,dot(n,normalize(vec3(-.3,.7,.5))));
  c+=vec3(1.0,.52,.18)*exp(-dl*1.15)*.20*max(0.,dot(n,normalize(lamp-vP)));
  c+=${APRICOT}*uBloom*max(0.,n.y)*.13;
  gl_FragColor=vec4(haze(c,vP),1.);}`

export const LAMP_V = `uniform float uPulse; varying float vA;
void main(){vec4 mv=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(1100./max(1.,-mv.z),5.,48.); vA=.9+.1*uPulse;}`
export const LAMP_F = `varying float vA; void main(){vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p);
  float core=exp(-r*9.), halo=exp(-r*2.6)*.35;
  gl_FragColor=vec4(vec3(1.9,.95,.34)*(core+halo)*vA,1.);}`
