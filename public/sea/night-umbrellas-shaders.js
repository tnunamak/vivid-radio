// Shaders for the umbrellas part. One transform, shared by canopy, people,
// dogs, rim drops and ground shadows, so nobody leaves their umbrella.
// The camera always looks down: on the release the umbrellas turn inside
// out, lining up like flowers, and rise toward and past the eye.
export const COMMON = /* glsl */`
uniform float uTime,uFlow,uPulse,uLow,uKick,uGather,uClock,uAfter,uWarm,uFogDen;
uniform vec3 uCamPos,uFogCol;
attribute vec4 aPos;   // x, z, scale, phase
attribute vec4 aMisc;  // lining palette (9 = the red one), pattern, rise delay, height
attribute vec4 aDir;   // walk direction x,z, walk speed, tilt azimuth
attribute vec4 aRise;  // rise target x,z, tilt amount, converge
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal; varying float vInv;
float wrapRange(float v,float lo,float hi){ return mod(v-lo,hi-lo)+lo; }
mat3 rotAxis(vec3 ax,float a){
  float c=cos(a),s=sin(a),t=1.-c;
  return mat3(t*ax.x*ax.x+c, t*ax.x*ax.y+s*ax.z, t*ax.x*ax.z-s*ax.y,
              t*ax.x*ax.y-s*ax.z, t*ax.y*ax.y+c, t*ax.y*ax.z+s*ax.x,
              t*ax.x*ax.z+s*ax.y, t*ax.y*ax.z-s*ax.x, t*ax.z*ax.z+c);
}
// Inside out, complete about three seconds after the release: the red one
// first (its delay is nought), then a wave through the street.
float invertAmt(){
  float k=clamp((uClock-aMisc.z)/1.35,0.,1.);
  return k*k*(3.-2.*k);
}
float liftAmt(){
  float k=clamp((uClock-aMisc.z-.25)/3.4,0.,1.);
  return k*k*(3.-2.*k);
}
// hang: 0 = rigid with the canopy, 1 = hangs plumb from the handle whatever
// the canopy does. People and dogs hang most of the way; cloth does not.
vec3 place(vec3 local,vec3 nrm,float hang,out vec3 wn){
  float inv=invertAmt();
  float lift=liftAmt();
  vInv=inv; vRise=lift;
  // walking in slow rows on the wet street; the far crowd barely stirs
  vec2 p=aPos.xy;
  p.x+=aDir.x*uFlow*aDir.z;
  p.y+=aDir.y*uFlow*aDir.z;
  if(aDir.z>.25){
    p.y=wrapRange(p.y,-38.,18.);
    p.x+=sin(uFlow*.9+aPos.w*40.)*.22*abs(aDir.y);
  }
  float eddy=(1.-uGather)*(1.-lift);
  p+=vec2(sin(uTime*.11+aPos.w*40.),cos(uTime*.09+aPos.w*31.))*.4*eddy;
  p=mix(p,aRise.xy,lift*aRise.w);
  // rise: a first great lift as it turns, then on up past the eye for as
  // long as the song stays full. Softly capped so nobody leaves the world.
  float yTop=20.+aMisc.w*62.;
  float y=2.12+lift*(yTop-2.12)
        +max(0.,uClock-aMisc.z-3.6)*(2.4+aMisc.w*3.4)*lift;
  y=min(y,128.);
  y+=sin(uFlow*2.4+aPos.w*43.)*.05*(1.-lift)*step(.25,aDir.z);   // walking bob
  // they breathe a little on the low notes, close in the breath, then open
  // wide as they turn inside out
  float pulse=pow(.5+.5*sin(6.28318*(uPulse-aPos.w)),3.)*(.30+.70*uLow);
  float opn=1.-.10*pulse*(1.-inv)-.04*uKick*(1.-inv)-.09*uGather*(1.-inv)+.24*inv;
  vec3 lp=local;
  lp.xz*=opn*aPos.z;
  lp.y*=aPos.z*(1.+(1.-opn)*1.4);
  // turning as they rise, each at its own slow rate; people keep some of
  // their face toward the companion below
  float spin=inv*(.8+aPos.w*1.6)+max(0.,uClock-3.)*.10*lift*(.5+aPos.w);
  float yawFull=aPos.w*6.28318+uTime*.012*(1.-uGather)+spin;
  float yaw=mix(yawFull,(aPos.w-.5)*.8+spin*.35,hang);
  float cy=cos(yaw),sy=sin(yaw);
  lp=vec3(cy*lp.x+sy*lp.z,lp.y,-sy*lp.x+cy*lp.z);
  vec3 ln=vec3(cy*nrm.x+sy*nrm.z,nrm.y,-sy*nrm.x+cy*nrm.z);
  // only a lean, never a jump to sideways: the lining stays turned up to us
  float tilt=aRise.z*lift+.10*uGather+.05*sin(uTime*.23+aPos.w*29.)*eddy
            +.06*sin(uTime*.5+aPos.w*37.)*lift;
  tilt*=1.-.78*hang;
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
  float inv=invertAmt();
  float th=uv.x*6.28318, r=uv.y;
  float sag=.5-.5*cos(th*8.);
  // inside out: the centre is pulled down, the rim lifts into eight petals,
  // and the cloth becomes a shallow bowl with its lining to the sky
  vec3 lp=position;
  float petal=.16*pow(.5+.5*cos(th*8.),3.)*smoothstep(.55,1.,r);
  float yInv=-.24+.92*pow(r,2.1)+petal-.10*sag*sin(3.14159*min(r*1.1,1.));
  lp.y=mix(lp.y,yInv,inv);
  lp.xz*=1.+.16*inv;
  vec3 nInv=normalize(vec3(-cos(th)*1.55*r,1.,-sin(th)*1.55*r));
  vec3 nrm=normalize(mix(normal,nInv,inv));
  vec3 wn; vec3 wp=place(lp,nrm,0.,wn);
  vWorld=wp; vNrm=wn;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const PERSON_VERT = /* glsl */`
void main(){
  vUv=uv; vMisc=aMisc; vPhase=aPos.w; vLocal=position; vTop=vec3(0.);
  vec3 lp=position;
  float inv=invertAmt();
  float lift=liftAmt();
  lp.y-=.30*inv;                                   // the shaft lengthens down
  // coat hem and scarf ends blow, more on the kick and while rising
  float flut=uv.y;
  float sway=sin(uTime*2.6+aPos.w*43.)*.5+sin(uTime*4.1+aPos.w*71.)*.5;
  lp.x+=flut*(.05*sway+.09*uKick+.14*lift);
  lp.z+=flut*.07*cos(uTime*2.2+aPos.w*37.)+flut*.10*lift;
  // legs walk in the street, then trail and kick softly in the air
  if((uv.x>2.5&&uv.x<3.5)||(uv.x>6.5&&uv.x<7.5)){
    float side=sign(position.x+.001);
    float walk=sin(uFlow*2.4+aPos.w*43.+side*3.14159);
    float depth=clamp((-position.y-1.1)/.8,0.,1.);
    lp.z+=depth*(walk*.13*(1.-lift)*step(.25,aDir.z)
                +sin(uTime*1.7+aPos.w*53.+side*2.)*.06*lift);
    lp.y+=depth*max(walk,0.)*.05*(1.-lift);
  }
  vec3 wn; vec3 wp=place(lp,normal,.82,wn);
  vWorld=wp; vNrm=wn;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const DOG_VERT = /* glsl */`
void main(){
  vUv=uv; vMisc=aMisc; vPhase=aPos.w; vLocal=position; vTop=vec3(0.);
  vec3 lp=position;
  float inv=invertAmt();
  float lift=liftAmt();
  lp.y-=.30*inv;
  // legs paddle, ears and tail stream, the whole dog bobs on its lead
  float pad=uv.y;
  lp.x+=pad*.05*sin(uTime*3.1+aPos.w*61.+position.z*9.);
  lp.y+=pad*.035*cos(uTime*2.7+aPos.w*47.)+.05*sin(uTime*1.3+aPos.w*29.)*lift;
  lp.z+=pad*.04*sin(uTime*2.3+aPos.w*71.)+.08*lift*pad;
  vec3 wn; vec3 wp=place(lp,normal,.7,wn);
  vWorld=wp; vNrm=wn;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const CANOPY_FRAG = /* glsl */`
uniform float uTime,uKick,uWarm,uGather;
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal; varying float vInv;
uniform vec3 uCamPos,uFogCol; uniform float uFogDen;
float hash21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 palette(float id,out vec3 accent,out vec3 cream){
  cream=vec3(.55,.46,.32);
  if(id<.5){ accent=vec3(.50,.30,.10); return vec3(.42,.07,.14); }        // deep rose
  if(id<1.5){ accent=vec3(.52,.12,.05); return vec3(.58,.30,.04); }        // saffron
  if(id<2.5){ accent=vec3(.06,.30,.34); return vec3(.05,.42,.40); }        // turquoise
  if(id<3.5){ accent=vec3(.44,.38,.16); return vec3(.16,.34,.10); }        // moss
  if(id<4.5){ accent=vec3(.48,.20,.10); cream=vec3(.60,.52,.38);
              return vec3(.56,.48,.34); }                                  // cream
  accent=vec3(.56,.42,.18); cream=vec3(.58,.50,.36); return vec3(.52,.05,.035); // the red one
}
void main(){
  float th=vUv.x*6.28318, r=vUv.y;
  vec3 V=normalize(uCamPos-vWorld);
  vec3 N=normalize(vNrm);
  vec3 L=normalize(vec3(-.35,.82,-.28));
  float red=step(8.5,vMisc.x);
  float ribD=min(fract(vUv.x*8.),1.-fract(vUv.x*8.));
  float rib=1.-smoothstep(0.,.05,ribD);
  // the dark wet top, lit by the street: slate, ink, moss, one red
  float panel=floor(vUv.x*8.);
  float sag=.5-.5*cos(th*8.);
  vec3 top=vTop*(.85+.28*mod(panel,2.))*(1.-.26*sag*sin(3.14159*min(r*1.12,1.)));
  top*=1.-.42*rib*(.35+.65*r);
  float dif=max(dot(N,L),0.);
  top*=.55+1.15*dif;
  top+=vec3(.10,.15,.22)*pow(1.-max(dot(N,V),0.),3.)*.7;                  // sky on wet cloth
  vec3 H=normalize(L+V);
  top+=vec3(.60,.66,.76)*pow(max(dot(N,H),0.),64.)*.42;                   // wet sheen
  top+=vec3(.55,.34,.14)*pow(max(dot(N,H),0.),14.)*.22*uWarm;             // lamp warmth
  top+=vec3(.38,.16,.05)*red*pow(max(dot(N,H),0.),20.);
  float drop=step(.986,hash21(vec2(floor(vUv.x*160.),floor(r*26.))));
  top+=vec3(.40,.48,.58)*drop*(.3+.7*uKick)*r;                            // beads glint on the kick
  // the lining, turned up to us like a flower: silk with light through it
  vec3 accent,cream;
  vec3 base=palette(vMisc.x,accent,cream);
  float pat=vMisc.y;
  float m=0., line=0.;
  if(pat<.5){                                                              // rings
    float b=fract(r*7.);
    m=smoothstep(.42,.5,b)*(1.-smoothstep(.84,.92,b));
    line=1.-smoothstep(0.,.035,abs(b-.5));
  } else if(pat<1.5){                                                      // petals
    float pet=.5+.5*cos(th*8.);
    float band=r-(.30+.34*pet);
    m=1.-smoothstep(.10,.20,abs(band));
    line=1.-smoothstep(0.,.03,abs(abs(band)-.16));
    m=max(m,(1.-smoothstep(.05,.11,abs(r-.78)))*.8);
  } else if(pat<2.5){                                                      // dots
    vec2 cell=vec2(vUv.x*28.,r*8.);
    vec2 f=fract(cell)-.5;
    float d=length(vec2(f.x*(.35+.65*r),f.y));
    m=1.-smoothstep(.16,.24,d);
    line=1.-smoothstep(.24,.30,d);
  } else if(pat<3.5){                                                      // spokes
    float s=fract(vUv.x*16.);
    m=smoothstep(.44,.5,s)*(1.-smoothstep(.90,.96,s));
    line=max(1.-smoothstep(0.,.03,abs(r-.62)),1.-smoothstep(0.,.025,abs(r-.30)));
  } else {                                                                 // lattice
    float lat=sin(th*12.+r*22.)*sin(th*12.-r*22.);
    m=smoothstep(.25,.75,lat);
    line=1.-smoothstep(0.,.12,abs(lat));
  }
  vec3 lining=mix(base,accent,m*.85);
  lining=mix(lining,cream,line*.75);
  lining=mix(lining,accent,1.-smoothstep(.10,.16,r));                      // centre medallion
  lining=mix(lining,accent,smoothstep(.90,.965,r));                        // rim band
  lining=mix(lining,cream,(1.-smoothstep(0.,.018,abs(r-.895)))*.8);
  lining*=1.-.52*rib*(.25+.75*r);                                          // ribs as darker lines
  // light through the cloth: brightest toward the lamp side and the crown,
  // so the bowl glows from inside rather than merely being coloured
  float lampSide=clamp(dot(normalize(vec3(N.x,0.,N.z)+vec3(.001)),normalize(vec3(-.6,0.,-.45)))*.5+.5,0.,1.);
  float through=clamp(dot(N,L),0.,1.);
  lining*=.48+.75*through+.45*uWarm*lampSide;
  lining+=base*(.30*lampSide+.38*(1.-r))*uWarm;                           // glow through the silk
  lining+=vec3(.55,.40,.20)*pow(r,6.)*.28*uWarm;                          // lit rim
  lining+=vec3(.30,.22,.12)*drop*(.3+.7*uKick)*smoothstep(.7,1.,r);       // drops on the rim
  vec3 col=mix(top,lining,vInv);
  float d=length(vWorld-uCamPos);
  float f=1.-exp(-d*uFogDen);
  col=mix(col,uFogCol,clamp(f,0.,.9));
  gl_FragColor=vec4(col,1.);
}
`
export const PERSON_FRAG = /* glsl */`
uniform float uTime,uKick,uWarm;
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal; varying float vInv;
uniform vec3 uCamPos,uFogCol; uniform float uFogDen;
vec3 coatCol(float h){
  if(h<.16) return vec3(.34,.18,.04);   // mustard
  if(h<.32) return vec3(.04,.24,.24);   // teal
  if(h<.48) return vec3(.30,.05,.08);   // burgundy
  if(h<.62) return vec3(.42,.36,.27);   // cream
  if(h<.76) return vec3(.06,.11,.28);   // ink blue
  if(h<.88) return vec3(.19,.26,.09);   // moss
  return vec3(.34,.12,.24);             // plum
}
vec3 dogCol(float h){
  if(h<.34) return vec3(.48,.36,.22);   // sandy
  if(h<.62) return vec3(.30,.17,.09);   // chestnut
  if(h<.84) return vec3(.10,.09,.10);   // black
  return vec3(.52,.48,.42);             // pale
}
void main(){
  float part=vUv.x;
  vec3 V=normalize(uCamPos-vWorld);
  vec3 N=normalize(vNrm);
  vec3 L=normalize(vec3(-.35,.82,-.28));
  float red=step(8.5,vMisc.x);
  vec3 col;
  if(part<.5) col=coatCol(fract(vPhase*7.31));
  else if(part<1.5) col=vec3(.40,.26,.18);                                  // face and hands
  else if(part<2.5) col=mix(vec3(.04,.03,.025),vec3(.13,.08,.05),fract(vPhase*3.7)); // hair
  else if(part<3.5) col=vec3(.045,.05,.07);                                // trousers
  else if(part<4.5) col=coatCol(fract(vPhase*7.31))*.92;                   // sleeves
  else if(part<5.5) col=vec3(.06,.05,.04);                                 // shaft and finial
  else if(part<6.5) col=mix(vec3(.52,.44,.30),vec3(.56,.07,.045),red);     // scarf
  else if(part<7.5) col=vec3(.16,.09,.05);                                 // shoes
  else if(part<8.5) col=dogCol(fract(vPhase*5.17));                        // dog body
  else if(part<9.5) col=dogCol(fract(vPhase*5.17))*1.25+vec3(.05);         // muzzle, paws, tail tip
  else if(part<10.5) col=vec3(.05,.04,.04);                                // ears and nose
  else if(part<11.5) col=vec3(.50,.06,.04);                                // collar
  else col=vec3(.45,.36,.24);                                              // lead
  if(part>.5&&part<1.5){
    float face=smoothstep(.1,.75,N.z);
    col=mix(vec3(.24,.15,.11),col,face);
  }
  float dif=max(dot(N,L),0.);
  float bounce=clamp(dot(N,vec3(0.,-1.,0.)),0.,1.);
  col*=.42+1.05*dif+.55*uWarm*bounce;
  col+=vec3(.34,.20,.08)*pow(1.-max(dot(N,V),0.),3.)*.4*uWarm;
  float d=length(vWorld-uCamPos);
  float f=1.-exp(-d*uFogDen);
  col=mix(col,uFogCol,clamp(f,0.,.9));
  gl_FragColor=vec4(col,1.);
}
`
