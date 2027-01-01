// Shaders for the umbrellas part. One transform, shared by canopy, people,
// rim drops and ground shadows, so a person never leaves their umbrella.
export const COMMON = /* glsl */`
uniform float uTime,uFlow,uPulse,uLow,uKick,uGather,uClock,uAfter,uWarm,uFogDen;
uniform vec3 uCamPos,uFogCol;
attribute vec4 aPos;   // x, z, scale, phase
attribute vec4 aMisc;  // lining palette (9 = the red one), pattern, rise delay, height
attribute vec4 aDir;   // stream direction x,z, stream speed, tilt azimuth
attribute vec4 aRise;  // rise target x,z, tilt amount, converge
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal;
float wrap176(float v){ return mod(v+88.,176.)-88.; }
mat3 rotAxis(vec3 ax,float a){
  float c=cos(a),s=sin(a),t=1.-c;
  return mat3(t*ax.x*ax.x+c, t*ax.x*ax.y+s*ax.z, t*ax.x*ax.z-s*ax.y,
              t*ax.x*ax.y-s*ax.z, t*ax.y*ax.y+c, t*ax.y*ax.z+s*ax.x,
              t*ax.x*ax.z+s*ax.y, t*ax.y*ax.z-s*ax.x, t*ax.z*ax.z+c);
}
// hang: 0 = rigid with the canopy, 1 = hangs plumb from the handle whatever
// the canopy does. People hang most of the way; drops and cloth do not.
vec3 place(vec3 local,vec3 nrm,float hang,out vec3 wn){
  float red=step(8.5,aMisc.x);
  vec2 p=aPos.xy+aDir.xy*(uFlow*aDir.z);
  p=vec2(wrap176(p.x),wrap176(p.y));
  p.x+=sin(p.y*.055+aPos.w*17.)*1.7*abs(aDir.y);
  p.y+=sin(p.x*.050+aPos.w*23.)*1.7*abs(aDir.x);
  float rp=clamp((uClock-aMisc.z)/mix(5.2,4.0,red),0.,1.);
  float rise=rp*rp*(3.-2.*rp);
  vRise=rise;
  float eddy=(1.-uGather)*(1.-rise);
  p+=vec2(sin(uTime*.11+aPos.w*40.),cos(uTime*.09+aPos.w*31.))*.55*eddy;
  p=mix(p,aRise.xy,rise*aRise.w);
  float yT=15.+aMisc.w*29.;
  float y=mix(2.08,yT,rise)+max(0.,uClock-aMisc.z-5.2)*.5*rise;
  // jellyfish pulse: close a little on the low notes, open again after
  float pulse=pow(.5+.5*sin(6.28318*(uPulse-aPos.w)),3.)*(.30+.70*uLow);
  float opn=1.-.15*pulse*(1.-rise)-.05*uKick*(1.-rise)+.04*rise;
  opn*=1.-.10*uGather;
  vec3 lp=local;
  lp.xz*=opn*aPos.z;
  lp.y*=aPos.z*(1.+(1.-opn)*1.6);
  float yawFull=aPos.w*6.28318+uTime*.015*(1.-uGather)+rise*(.6+aPos.w*1.4);
  // people keep their faces turned south, toward the companion
  float yaw=mix(yawFull,(aPos.w-.5)*.7+rise*.25,hang);
  float cy=cos(yaw),sy=sin(yaw);
  lp=vec3(cy*lp.x+sy*lp.z,lp.y,-sy*lp.x+cy*lp.z);
  vec3 ln=vec3(cy*nrm.x+sy*nrm.z,nrm.y,-sy*nrm.x+cy*nrm.z);
  // tilt: the top leans toward aDir.w's azimuth, so the lining faces back
  // toward the companion. In the breath they only tilt up a little.
  float tilt=aRise.z*rise+.13*uGather+.05*sin(uTime*.23+aPos.w*29.)*eddy;
  tilt*=1.-.82*hang;
  vec2 td=vec2(sin(aDir.w),cos(aDir.w));
  vec3 axis=normalize(vec3(td.y,0.,-td.x));
  mat3 rot=rotAxis(axis,tilt);
  lp=rot*lp; ln=rot*ln;
  wn=ln;
  return vec3(p.x,0.,p.y)+vec3(0.,y,0.)+lp;
}
`
// The top colour rides in a fifth instanced attribute, read only here.
export const CANOPY_VERT_TOP = /* glsl */`
attribute vec3 aTop;
void main(){
  vUv=uv; vMisc=aMisc; vPhase=aPos.w; vLocal=position; vTop=aTop;
  vec3 wn; vec3 wp=place(position,normal,0.,wn);
  vWorld=wp; vNrm=wn;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const PERSON_VERT = /* glsl */`
void main(){
  vUv=uv; vMisc=aMisc; vPhase=aPos.w; vLocal=position; vTop=vec3(0.);
  vec3 lp=position;
  // coat hem and scarf ends blow sideways, more on the kick and while rising
  float flut=uv.y;
  float sway=sin(uTime*2.6+aPos.w*43.)*.5+sin(uTime*4.1+aPos.w*71.)*.5;
  lp.x+=flut*(.05*sway+.10*uKick+.13*uAfter);
  lp.z+=flut*.06*cos(uTime*2.2+aPos.w*37.);
  vec3 wn; vec3 wp=place(lp,normal,.82,wn);
  vWorld=wp; vNrm=wn;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const CANOPY_FRAG = /* glsl */`
uniform float uTime,uKick,uWarm,uGather;
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal;
uniform vec3 uCamPos,uFogCol; uniform float uFogDen;
float hash21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 palette(float id,out vec3 accent,out vec3 cream){
  cream=vec3(.52,.44,.30);
  if(id<.5){ accent=vec3(.48,.13,.05); return vec3(.55,.27,.035); }       // saffron
  if(id<1.5){ accent=vec3(.50,.34,.12); return vec3(.58,.17,.09); }        // coral
  if(id<2.5){ accent=vec3(.30,.08,.20); return vec3(.54,.16,.23); }        // rose
  if(id<3.5){ accent=vec3(.42,.36,.14); return vec3(.045,.34,.21); }       // jade
  accent=vec3(.55,.40,.16); cream=vec3(.58,.50,.36); return vec3(.50,.045,.03); // the red one
}
void main(){
  float th=vUv.x*6.28318, r=vUv.y;
  vec3 V=normalize(uCamPos-vWorld);
  vec3 N=normalize(vNrm);
  vec3 L=normalize(vec3(-.35,.82,-.28));
  float red=step(8.5,vMisc.x);
  vec3 col;
  if(gl_FrontFacing){
    // the dark wet top: slate, ink, moss; eight ribs, cloth sagging between
    float panel=floor(vUv.x*8.);
    float ribD=min(fract(vUv.x*8.),1.-fract(vUv.x*8.));
    float rib=1.-smoothstep(0.,.055,ribD);
    float sag=.5-.5*cos(th*8.);
    col=vTop*(.82+.30*mod(panel,2.))*(1.-.28*sag*sin(3.14159*min(r*1.12,1.)));
    col*=1.-.45*rib*(.35+.65*r);
    float dif=max(dot(N,L),0.);
    col*= .35+.95*dif;
    col+=vec3(.10,.14,.20)*pow(1.-max(dot(N,V),0.),3.)*.55;               // sky on the wet cloth
    vec3 H=normalize(L+V);
    col+=vec3(.55,.62,.72)*pow(max(dot(N,H),0.),64.)*.38;                 // wet sheen
    col+=vec3(.45,.30,.14)*pow(max(dot(N,H),0.),18.)*.10*uWarm;           // lamp warmth
    float drop=step(.986,hash21(vec2(floor(vUv.x*160.),floor(r*26.))));
    col+=vec3(.35,.42,.50)*drop*(.25+.75*uKick)*r;                         // beads glint on the kick
    col+=vec3(.30,.05,.03)*red*.35*pow(max(dot(N,H),0.),24.);
  } else {
    // the lining: silk, another pattern for each, light coming through it
    vec3 accent,cream;
    vec3 base=palette(vMisc.x,accent,cream);
    float pat=vMisc.y;
    float m=0., line=0.;
    if(pat<.5){                                                            // rings
      float b=fract(r*7.);
      m=smoothstep(.42,.5,b)*(1.-smoothstep(.84,.92,b));
      line=1.-smoothstep(0.,.035,abs(b-.5));
    } else if(pat<1.5){                                                     // petals
      float pet=.5+.5*cos(th*8.);
      float band=r-(.30+.34*pet);
      m=1.-smoothstep(.10,.20,abs(band));
      line=1.-smoothstep(0.,.03,abs(abs(band)-.16));
      m=max(m,(1.-smoothstep(.05,.11,abs(r-.78)))*.8);
    } else if(pat<2.5){                                                     // dots
      vec2 cell=vec2(vUv.x*28.,r*8.);
      vec2 f=fract(cell)-.5;
      float d=length(vec2(f.x*(.35+.65*r),f.y));
      m=1.-smoothstep(.16,.24,d);
      line=1.-smoothstep(.24,.30,d);
    } else if(pat<3.5){                                                     // spokes
      float s=fract(vUv.x*16.);
      m=smoothstep(.44,.5,s)*(1.-smoothstep(.90,.96,s));
      line=max(1.-smoothstep(0.,.03,abs(r-.62)),1.-smoothstep(0.,.025,abs(r-.30)));
    } else {                                                                // lattice
      float lat=sin(th*12.+r*22.)*sin(th*12.-r*22.);
      m=smoothstep(.25,.75,lat);
      line=1.-smoothstep(0.,.12,abs(lat));
    }
    col=mix(base,accent,m*.85);
    col=mix(col,cream,line*.75);
    col=mix(col,accent,1.-smoothstep(.10,.16,r));                           // centre medallion
    col=mix(col,accent,smoothstep(.90,.965,r));                             // rim band
    col=mix(col,cream,(1.-smoothstep(0.,.018,abs(r-.895)))*.8);
    float ribD=min(fract(vUv.x*8.),1.-fract(vUv.x*8.));
    col*=1.-.55*(1.-smoothstep(0.,.045,ribD))*(.25+.75*r);                 // dark ribs under the silk
    vec3 Nb=-N;
    float through=clamp(dot(N,L),0.,1.);                                    // daylight through the cloth
    float bounce=clamp(dot(Nb,vec3(0.,-1.,0.)),0.,1.);
    col*=.42+.85*through+.55*uWarm*bounce;
    col+=base*through*.35*(1.-r);                                          // glow toward the crown
    col+=vec3(.20,.12,.05)*pow(1.-max(dot(Nb,V),0.),2.)*.5;                // silk edge light
  }
  float d=length(vWorld-uCamPos);
  float f=1.-exp(-d*uFogDen);
  col=mix(col,uFogCol,clamp(f,0.,.92));
  gl_FragColor=vec4(col,1.);
}
`
export const PERSON_FRAG = /* glsl */`
uniform float uTime,uKick,uWarm;
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal;
uniform vec3 uCamPos,uFogCol; uniform float uFogDen;
vec3 coatCol(float h){
  if(h<.16) return vec3(.30,.16,.035);   // mustard
  if(h<.32) return vec3(.03,.20,.20);    // teal
  if(h<.48) return vec3(.26,.045,.07);   // burgundy
  if(h<.62) return vec3(.38,.32,.24);    // cream
  if(h<.76) return vec3(.05,.09,.24);    // ink blue
  if(h<.88) return vec3(.16,.22,.08);    // moss
  return vec3(.30,.10,.20);              // plum
}
void main(){
  float part=vUv.x;
  vec3 V=normalize(uCamPos-vWorld);
  vec3 N=normalize(vNrm);
  vec3 L=normalize(vec3(-.35,.82,-.28));
  float red=step(8.5,vMisc.x);
  vec3 col;
  if(part<.5) col=coatCol(fract(vPhase*7.31));
  else if(part<1.5) col=vec3(.36,.23,.16);                                  // face
  else if(part<2.5) col=mix(vec3(.035,.025,.02),vec3(.10,.06,.04),fract(vPhase*3.7)); // hair
  else if(part<3.5) col=vec3(.030,.035,.050);                               // legs
  else if(part<4.5) col=coatCol(fract(vPhase*7.31))*.9;                     // arms
  else if(part<5.5) col=vec3(.05,.04,.035);                                // shaft and finial
  else col=mix(vec3(.48,.40,.28),vec3(.52,.06,.04),red);                    // scarf; red one's is red
  if(part>.5&&part<1.5){
    // she looks south, toward the companion: face turned that way, eyes dark
    float face=smoothstep(.1,.75,N.z);
    col=mix(vec3(.20,.12,.09),col,face);
    vec2 e1=vLocal.xy-vec2(-.038,-.365), e2=vLocal.xy-vec2(.078,-.365);
    float eyes=(1.-smoothstep(.012,.02,length(e1)))+(1.-smoothstep(.012,.02,length(e2)));
    col*=1.-.75*clamp(eyes,0.,1.)*smoothstep(.55,.85,N.z);
  }
  float dif=max(dot(N,L),0.);
  float bounce=clamp(dot(N,vec3(0.,-1.,0.)),0.,1.);
  col*=.30+1.0*dif+.65*uWarm*bounce;
  col+=vec3(.30,.18,.07)*pow(1.-max(dot(N,V),0.),3.)*.35*uWarm;
  float d=length(vWorld-uCamPos);
  float f=1.-exp(-d*uFogDen);
  col=mix(col,uFogCol,clamp(f,0.,.92));
  gl_FragColor=vec4(col,1.);
}
`
