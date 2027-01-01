// Frost shaders: sky, mountains, shore, the being, the layered ice, mist and snow.
// Linear light throughout; every pattern is made by rule, no textures.

export const NOISE = `
uniform float uSeed;
float hash21(vec2 p){vec2 q=fract(p*vec2(123.34,456.21)+uSeed);q+=dot(q,q+45.32);return fract(q.x*q.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
`

export const VERT_WORLD = `
varying vec3 vW; varying vec2 vUv; varying vec3 vN;
void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);
 vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}
`

export const SKY_FRAG = NOISE + `
    varying vec3 vW; uniform float uGlow,uReveal,uDark; uniform vec2 uBeingAz;
    void main(){
      vec3 d=normalize(vW-cameraPosition);
      float h=max(d.y,0.);
      vec3 col=mix(vec3(.010,.020,.042),vec3(.002,.005,.016),smoothstep(0.,.55,h));
      // thin high cloud, barely there, catching nothing yet
      float cloud=fbm(vec2(atan(d.x,-d.z+.0001)*3.1,d.y*9.));
      col+=vec3(.010,.016,.030)*smoothstep(.52,.85,cloud)*exp(-h*2.6);
      // sparse fixed stars, dimmed where the glow washes the sky
      vec2 g=vec2(atan(d.x,-d.z+.0001),asin(clamp(d.y,-1.,1.)))*64.;
      vec2 id=floor(g),f=fract(g),k=vec2(hash21(id),hash21(id+7.31));
      float star=1.-smoothstep(.02,.09,length(f-mix(vec2(.25),vec2(.75),k)));
      col+=vec3(.20,.27,.38)*star*step(.972,k.x)*smoothstep(.06,.30,d.y)*(.55-.35*uReveal);
      // horizon mist: the lake's light thrown up, strongest toward the being
      vec2 az=d.xz/max(length(d.xz),.001);
      float toward=pow(max(dot(az,uBeingAz),0.),3.);
      float band=exp(-abs(d.y-.012)*15.);
      col+=band*(vec3(.016,.030,.052)+vec3(.10,.30,.16)*uGlow*(.18+.82*toward)*.55);
      col+=exp(-abs(d.y-.05)*7.)*vec3(.05,.13,.07)*uGlow*toward*.35;
      gl_FragColor=vec4(col*(1.-.35*uDark),1.);
    }`

export const MOUNTAIN_FRAG = NOISE + `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uReveal,uGlow,uDark; uniform vec2 uBeingAz;
    void main(){
      float dist=length(vW-cameraPosition);
      float grain=fbm(vec2(vUv.x*2.6,vUv.y*3.2));
      vec3 col=mix(vec3(.004,.008,.018),vec3(.008,.014,.028),vUv.y);
      // snow faces catch the light from below only once the lake is lit
      float snow=smoothstep(.38,.82,vUv.y+grain*.34-.16);
      vec2 az=normalize(vW.xz-cameraPosition.xz+vec2(.001));
      float toward=.35+.65*pow(max(dot(az,uBeingAz),0.),2.);
      col+=vec3(.30,.42,.52)*snow*uReveal*.30*toward;
      col+=vec3(.10,.34,.18)*exp(-vUv.y*3.6)*uGlow*.30*toward;   // glow at their feet
      col+=vec3(.16,.24,.34)*pow(vUv.y,7.)*uReveal*.22;          // a lit crest line
      float fog=1.-exp(-dist*.0016);
      col=mix(col,vec3(.010,.020,.040)+vec3(.03,.09,.05)*uGlow,fog*.82);
      gl_FragColor=vec4(col*(1.-.3*uDark),1.);
    }`

export const SHORE_FRAG = NOISE + `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uGlow,uReveal,uDark;
    void main(){
      float r=length(vW.xz);
      float snow=smoothstep(.5,.8,fbm(vW.xz*.02));
      vec3 col=mix(vec3(.003,.006,.012),vec3(.020,.030,.046),snow);
      col+=vec3(.06,.20,.11)*uGlow*exp(-max(r-238.,0.)*.012)*.5;  // light spills onto the shore
      col+=vec3(.05,.08,.12)*uReveal*snow*.35;
      float fog=1.-exp(-length(vW-cameraPosition)*.0022);
      col=mix(col,vec3(.008,.016,.034),fog*.85);
      gl_FragColor=vec4(col*(1.-.3*uDark),1.);
    }`

export const TREE_FRAG = `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uGlow,uReveal,uDark;
    void main(){
      vec3 col=vec3(.002,.004,.009);
      col+=vec3(.05,.16,.09)*uGlow*.16;                  // rim of lake-light on bark
      col+=vec3(.04,.06,.10)*uReveal*.30;
      float fog=1.-exp(-length(vW-cameraPosition)*.0022);
      col=mix(col,vec3(.008,.016,.034),fog*.8);
      gl_FragColor=vec4(col*(1.-.3*uDark),1.);
    }`

export const HOUSE_FRAG = `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uGlow,uReveal,uDark;
    void main(){
      vec3 col=mix(vec3(.004,.006,.012),vec3(.012,.016,.026),vUv.y);
      col+=vec3(.05,.15,.08)*uGlow*.12+vec3(.03,.05,.08)*uReveal*.25;
      gl_FragColor=vec4(col*(1.-.3*uDark),1.);
    }`

export const WINDOW_FRAG = `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uWindow,uDark;
    void main(){
      vec2 c=abs(vUv-.5);
      float mullion=smoothstep(.015,.03,min(c.x,c.y));
      float warm=.82+.18*sin(vUv.y*9.);
      vec3 col=vec3(2.3,1.15,.36)*warm*uWindow*(.25+.75*mullion);
      col*=1.-.55*uDark;                                 // even the window holds its breath
      gl_FragColor=vec4(col,1.);
    }`

export const BODY_VERT = `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uT,uSwim;
    void main(){
      vUv=uv;
      vec3 p=position;
      float wave=sin(uv.x*11.-uT*1.15)*uSwim*(.25+uv.x*1.5);
      p.y+=wave*2.2; p.z+=cos(uv.x*8.-uT*.9)*uSwim*(.2+uv.x)*1.6;
      vN=normalize(mat3(modelMatrix)*normal);
      vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`

export const BODY_FRAG = NOISE + `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uBeing,uT,uDark;
    void main(){
      vec3 V=normalize(cameraPosition-vW);
      float fres=pow(clamp(1.-abs(dot(V,normalize(vN))),0.,1.),2.4);
      // slow light flowing along the body, head to tail, like a river under skin
      float flow=.5+.5*sin(vUv.x*26.-uT*1.3+sin(vUv.y*6.2832)*1.6+fbm(vUv*vec2(9.,3.))*4.);
      float belly=smoothstep(-.4,.9,vN.y);
      vec3 deep=vec3(.05,.55,.30), gold=vec3(1.55,1.02,.30), pale=vec3(.75,1.55,.95);
      vec3 col=mix(deep,gold,smoothstep(.05,.75,vUv.x));
      col=mix(col,pale,flow*.45);
      float head=exp(-vUv.x*7.);
      float bright=uBeing*(.34+.85*flow+.9*fres+.75*head)*(0.45+.55*belly);
      col*=bright;
      // two kind dark eyes near the head, seen only when it is near and lit
      vec2 e1=vec2((vUv.x-.055)*9.,(vUv.y-.30)*2.6), e2=vec2((vUv.x-.055)*9.,(vUv.y-.70)*2.6);
      float eyeSpot=min(length(e1),length(e2));
      col*=mix(.30,1.,smoothstep(.10,.20,eyeSpot));
      float dist=length(vW-cameraPosition);
      float fog=1.-exp(-dist*.0028);
      col=mix(col,vec3(.006,.020,.026),fog*.88);
      float alpha=(.92-.55*fog)*(1.-.75*uDark);
      gl_FragColor=vec4(col,alpha);
    }`

export const FIN_VERT = `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uT,uSwim;
    void main(){
      vUv=uv; vN=vec3(0.,1.,0.);
      vec3 p=position;
      float s=uv.x, t=uv.y;
      p.y+=sin(s*11.-uT*1.15)*uSwim*(.25+s*1.5)*2.2;                 // rides the body's wave
      p.y+=sin(s*17.-uT*1.7+t*3.4)*t*t*(1.1+uSwim*1.6);             // the veil itself
      p.z+=cos(s*8.-uT*.9)*uSwim*(.2+s)*1.6;
      vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`

export const FIN_FRAG = `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uBeing,uT,uDark;
    void main(){
      float rays=.5+.5*sin(vUv.x*150.-uT*2.2+vUv.y*5.);
      float edge=(1.-vUv.y)*(1.-vUv.y);
      vec3 col=mix(vec3(.10,.85,.42),vec3(1.35,.92,.30),vUv.x);
      float dist=length(vW-cameraPosition);
      float fog=exp(-dist*.0028);
      float a=edge*(.10+.30*rays)*clamp(uBeing,0.,2.2)*fog*(1.-.8*uDark);
      gl_FragColor=vec4(col*a,a);
    }`

export const HALO_FRAG = `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uBeing,uDark;
    void main(){
      vec2 c=(vUv-.5)*vec2(2.,2.6);
      float g=exp(-dot(c,c)*2.6);
      vec3 col=mix(vec3(.08,.62,.30),vec3(.95,.66,.22),vUv.x);
      float a=g*.30*clamp(uBeing,0.,2.4)*(1.-.85*uDark);
      gl_FragColor=vec4(col*a,a);
    }`

export const ICE_FRAG = NOISE + `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uGlow,uDark,uKick,uSnare,uCrack,uCrackGlow,uSigma,uDetail,uT;
    uniform vec3 uHead,uTail;
    // distance to the nearest cell edge: fine white cracks
    float crackWeb(vec2 p){
      vec2 ip=floor(p),fp=fract(p);
      float f1=8.,f2=8.;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 g=vec2(float(i),float(j));
        vec2 o=vec2(hash21(ip+g),hash21(ip+g+19.7));
        float d=length(g+o-fp);
        if(d<f1){f2=f1;f1=d;}else if(d<f2){f2=d;}
      }
      return f2-f1;
    }
    // frozen bubbles in one layer: still discs with a bright rim
    float bubbles(vec2 p,float density){
      vec2 ip=floor(p),fp=fract(p);
      float h=hash21(ip+3.7);
      if(h>density)return 0.;
      vec2 c=vec2(.28+.44*hash21(ip+8.1),.28+.44*hash21(ip+13.9));
      float r=.05+.13*hash21(ip+23.3);
      float d=length(fp-c);
      float disc=1.-smoothstep(r*.72,r,d);
      float rq=(d-r*.86)/max(r*.20,.012); float rim=exp(-rq*rq);
      return disc*.45+rim*.85;
    }
    float segDist(vec2 p,vec2 a,vec2 b){
      vec2 pa=p-a,ba=b-a;
      float h=clamp(dot(pa,ba)/max(dot(ba,ba),.001),0.,1.);
      return length(pa-ba*h);
    }
    void main(){
      vec3 toCam=cameraPosition-vW;
      float dist=max(length(toCam),.001);
      vec3 V=toCam/dist;
      // parallax: each depth slides along the eye's direction by its own amount
      vec2 par=V.xz/max(.16,V.y);
      float pl=length(par); par*=min(1.,2.6/max(pl,.001));
      vec2 p0=vW.xz;                       // surface
      vec2 p1=p0-par*.38;                  // white cracks just under the skin
      vec2 p2=p0-par*1.05;                 // first bubbles
      vec2 p3=p0-par*2.1;                  // deep bubbles
      float nearFade=exp(-dist*.010);      // fine detail dies with distance, no shimmer
      float midFade=exp(-dist*.004);

      // blown snow lying in long drifts, and the black ice between
      float drift=fbm(vec2(p0.x*.028,p0.y*.30)+4.7);
      float patchN=fbm(p0*.045+9.2);
      float snow=smoothstep(.54,.80,patchN*.62+drift*.48);
      vec3 col=mix(vec3(.005,.013,.020),vec3(.030,.052,.072),snow);
      col+=vec3(.05,.075,.10)*snow*smoothstep(.6,.95,drift)*.6;

      // cracks: a fine web, and a few long pressure ridges of light-catching ice
      float web=1.-smoothstep(.0,.055,crackWeb(p1*.52));
      float webFine=(1.-smoothstep(.0,.04,crackWeb(p1*1.65+31.)))*nearFade;
      float ridgeLine=pow(1.-abs(2.*fbm(p2*.085+2.3)-1.),9.)*midFade;
      float crackAmt=clamp(web*.85+webFine*.5+ridgeLine*.8,0.,1.);

      // bubbles at two depths, the deep ones greener and slower to slide
      float bubA=bubbles(p2*1.35,.62)*nearFade;
      float bubB=bubbles(p3*.62+47.,.5)*midFade;
      float bubC=uDetail>.45?bubbles(p3*2.6+91.,.4)*nearFade:0.;

      // the light below: distance to the being's body, head to tail
      float dBody=segDist(p0,uHead.xz,uTail.xz);
      float glow=uGlow*exp(-dBody*dBody/(2.*uSigma*uSigma));
      float dHead=length(p0-uHead.xz);
      glow+=uGlow*.55*exp(-dHead*dHead/(2.*uSigma*uSigma*.36));
      vec3 lamp=mix(vec3(.12,.85,.40),vec3(1.25,.86,.30),clamp(dBody/(uSigma*2.4),0.,1.));

      // quiet ice still reads: faint cracks, a sheen of sky at grazing angles
      col+=vec3(.10,.16,.22)*crackAmt*.16*(1.-snow*.7);
      col+=vec3(.16,.24,.34)*(bubA*.20+bubB*.13+bubC*.10);
      float graze=pow(1.-clamp(V.y,0.,1.),3.);
      col+=vec3(.020,.040,.070)*graze*(1.-snow*.55);

      // lit from below: the whole lake glows, cracks and bubbles throw the light
      col+=lamp*glow*(.16+.30*snow);
      col+=lamp*glow*crackAmt*1.55;
      col+=vec3(.55,1.05,.70)*glow*(bubA*.75+bubB*.5+bubC*.4)*(0.8+.7*uSnare);
      col+=lamp*glow*ridgeLine*.9;
      // a kick runs a shiver of light through the near cracks, nothing more
      col+=vec3(.30,.55,.42)*uKick*crackAmt*exp(-dist*.02)*.35;

      // the one long crack: a line of light running away to the horizon
      vec2 cA=vec2(7.,-26.),cB=vec2(-38.,-640.);
      vec2 cDir=normalize(cB-cA);
      float along=dot(p0-cA,cDir)/length(cB-cA);
      float wob=sin(along*46.)*1.6+sin(along*13.+1.7)*3.2;
      float dCrack=abs(dot(p0-cA,vec2(-cDir.y,cDir.x))-wob*(1.-along*.7));
      float crackOn=step(along,uCrack)*step(0.,along);
      float core=exp(-dCrack*dCrack*2.4)*crackOn;
      float haloLine=exp(-dCrack*.55)*crackOn;
      float tq=(along-uCrack)*22.; float tip=exp(-tq*tq)*step(.001,uCrack)*step(uCrack,.999);
      col+=vec3(.45,1.25,.68)*(core*1.5+haloLine*.20)*uCrackGlow;
      col+=vec3(.8,1.7,.9)*tip*exp(-dCrack*.8)*uCrackGlow*1.4;
      col+=vec3(.35,.9,.5)*web*core*uCrackGlow*.8;   // branches lit along the break

      // mist and distance take the far ice into the horizon band
      float fog=1.-exp(-dist*.0038);
      vec3 fogCol=vec3(.009,.019,.038)+vec3(.04,.13,.07)*uGlow*.6;
      col=mix(col,fogCol,fog*.88);
      col*=1.-.38*uDark;
      float alpha=clamp(.90+.07*snow-.30*clamp(glow,0.,1.2),.52,.97);
      gl_FragColor=vec4(col,alpha);
    }`

export const MIST_FRAG = NOISE + `
    varying vec3 vW; varying vec2 vUv; varying vec3 vN;
    uniform float uGlow,uMist,uDark,uT,uSigma;
    uniform vec3 uHead,uTail;
    void main(){
      vec2 p=vW.xz;
      vec2 pa=p-uHead.xz,ba=uTail.xz-uHead.xz;
      float h=clamp(dot(pa,ba)/max(dot(ba,ba),.001),0.,1.);
      float dBody=length(pa-ba*h);
      float glow=uGlow*exp(-dBody*dBody/(2.*uSigma*uSigma*1.9));
      // streaks stretched away from the body, as if cracks projected upward
      float streak=fbm(vec2(p.x*.05,p.y*.012)+vec2(0.,uT*.008));
      float veil=fbm(p*.016+vec2(uT*.01,0.));
      float a=uMist*(.16+.5*veil)*(.25+glow)*(0.55+.75*streak);
      a*=1.-smoothstep(90.,300.,length(p-vec2(0.,-150.)));
      vec3 col=mix(vec3(.05,.10,.16),vec3(.22,.75,.40),clamp(glow,0.,1.));
      gl_FragColor=vec4(col*a,a*.55*(1.-.6*uDark));
    }`

export const SNOW_VERT = `
    varying float vA;
    uniform float uT,uKick,uGlow;
    void main(){
      vec3 box=vec3(170.,6.,170.);
      vec3 p=position;
      p.x+=uT*(2.2+uKick*7.); p.z+=sin(uT*.7+position.y*3.)*1.5;
      p.y+=sin(uT*1.3+position.x*.4)*.25;
      vec3 rel=mod(p-cameraPosition+box*.5,box)-box*.5;
      vec3 w=cameraPosition+rel; w.y=max(w.y,.12);
      vec4 mv=viewMatrix*vec4(w,1.);
      float dist=max(-mv.z,.1);
      gl_PointSize=clamp(90./dist,1.,4.5);
      vA=exp(-dist*.016)*(.35+.65*uGlow);
      gl_Position=projectionMatrix*mv;
    }`

export const SNOW_FRAG = `
    varying float vA;
    uniform float uDark;
    void main(){
      vec2 c=gl_PointCoord-.5;
      float a=(1.-smoothstep(.12,.5,length(c)))*vA*.5*(1.-.5*uDark);
      gl_FragColor=vec4(vec3(.35,.48,.62)*a,a);
    }`
