// The place itself: sunrise sky behind the stone, plain, the thinning
// wall, lamp-bearer, cave mouth rock and pigment dust.
import {NOISE_GLSL, ANIMAL_GLSL} from "./night-cave-animals.js"
export const SKY = NOISE_GLSL + `
uniform float uT,uOpen,uSeed; varying vec3 vDir;
void main(){vec3 d=normalize(vDir);
 vec3 sunDir=normalize(vec3(.22,.085,-1.));
 float toward=max(dot(d,sunDir),0.);
 float h=clamp(d.y,-.2,1.);
 // cave dark first; sunrise is behind the stone the whole time
 vec3 cave=mix(vec3(.010,.008,.007),vec3(.003,.004,.008),smoothstep(-.1,.6,h));
 vec3 dawn=mix(vec3(.42,.13,.045),vec3(.10,.10,.20),smoothstep(0.,.55,h));
 dawn=mix(vec3(.75,.30,.10),dawn,smoothstep(-.02,.30,h));
 vec3 col=mix(cave,dawn,uOpen);
 col+=vec3(1.15,.42,.13)*pow(toward,7.)*.55*uOpen;
 col+=vec3(1.5,.62,.20)*pow(toward,42.)*1.1*uOpen;
 float disc=1.-smoothstep(.9993,.99975,toward);
 col+=vec3(4.6,1.9,.62)*disc*uOpen;
 // far hill line, hazed, only declared once the rock thins
 float az=atan(d.x,-d.z);
 float ridge=.015+.045*cfbm(vec2(az*3.1+uSeed,4.7))+.02*sin(az*2.3+1.2);
 float hill=1.-smoothstep(ridge-.004,ridge+.004,d.y);
 vec3 hillCol=mix(vec3(.16,.07,.045),vec3(.30,.13,.07),exp(-abs(d.y-ridge)*9.));
 col=mix(col,hillCol,hill*uOpen*smoothstep(-.25,-.02,d.y));
 // thin dawn cloud bands catching first light
 float band=exp(-pow((d.y-.16-.05*sin(az*3.+uSeed))*14.,2.));
 col+=vec3(.55,.20,.09)*band*uOpen*(.35+.65*pow(toward,3.))*(.5+.5*cfbm(vec2(az*9.-uT*.01,d.y*40.)));
 gl_FragColor=vec4(col,1.);}`


export const PLAIN = NOISE_GLSL + `
uniform float uT,uOpen,uLampI,uSeed; uniform vec3 uLamp;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm;
void main(){vec2 q=vWorld.xz; float dist=length(vWorld.xz-vec2(0.,14.));
 float grain=cfbm(q*.55+uSeed);
 float reveal=uOpen*(1.-smoothstep(-46.,26.,vWorld.z));
 // cave floor: dark stone, lamp pool, damp sheen near the bearer
 vec3 floorCol=vec3(.030,.026,.022)*(.6+.8*grain);
 float ld=length(vWorld-uLamp);
 float pool=uLampI/(1.+ld*ld*.045);
 floorCol+=vec3(.85,.48,.20)*pool*.30*(.7+.5*grain);
 // dry gold plain with red earth, grass streaks running to the horizon
 float streak=cnoise(vec2(q.x*2.6,q.y*.16)+uSeed);
 float patchN=cfbm(q*.035+uSeed*2.);
 vec3 grass=mix(vec3(.30,.19,.06),vec3(.48,.32,.11),streak);
 grass=mix(grass,vec3(.38,.15,.07),smoothstep(.55,.8,patchN));
 grass*=.75+.5*grain;
 vec3 plain=grass*(.35+.85*uOpen);
 plain+=vec3(.9,.38,.12)*pow(streak,6.)*.18*uOpen;      // sun catching seed heads
 float mist=exp(-abs(sin(vWorld.z*.045-uT*.03+cfbm(q*.02)*2.))*2.2);
 plain=mix(plain,vec3(.55,.26,.14),mist*.20*uOpen*smoothstep(20.,140.,dist));
 plain=mix(plain,vec3(.62,.30,.15),smoothstep(60.,320.,dist)*.75*uOpen);
 vec3 col=mix(floorCol,plain,reveal);
 col=mix(col,vec3(.50,.24,.12),smoothstep(180.,420.,dist)*uOpen);
 gl_FragColor=vec4(col,1.);}`


export const WALL = NOISE_GLSL + ANIMAL_GLSL + `
uniform float uT,uOpen,uLampI,uLow,uSeed; uniform vec3 uLamp;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm;
void main(){vec2 q=vWorld.xy;
 float grain=cfbm(q*1.35+uSeed);
 float fine=cnoise(q*14.+uSeed);
 float strata=.5+.5*sin(q.y*1.15+cfbm(q*.22)*5.);
 float ridge=1.-abs(2.*cfbm(q*.30+7.)-1.);
 float crack=smoothstep(.93,.995,ridge);
 float calcite=smoothstep(.62,.95,cnoise(vec2(q.x*3.2,q.y*.35)+uSeed));
 vec3 stone=mix(vec3(.40,.345,.27),vec3(.58,.51,.42),grain);
 stone=mix(stone,vec3(.66,.60,.50),calcite*.45);
 stone*=.88+.18*strata; stone*=1.-crack*.45; stone*=.92+.14*fine;
 // bulges of the rock, lit by the one lamp; the pool breathes with low notes
 vec3 n=normalize(vNorm+vec3(cnoise(q*2.1)-.5,cnoise(q*2.1+31.)-.5,0.)*.55);
 vec3 toLamp=uLamp-vWorld; float ld=length(toLamp);
 float pool=uLampI/(1.+ld*ld*.016);
 float diff=max(dot(n,toLamp/max(ld,.001)),0.);
 vec3 col=stone*(vec3(.022,.019,.016)+vec3(1.05,.58,.26)*pool*(.25+.95*diff));
 col+=stone*vec3(.9,.36,.13)*uOpen*.38;                  // sunrise wash
 // older, fainter paintings behind the herd, and the red hand by the lamp
 vec2 hp=(q-vec2(-10.5,6.8))/1.15;
 if(length(hp)<1.15){
  float hd=handPrint(hp)+ (cnoise(q*9.)-.5)*.05;
  float ha=(1.-smoothstep(-.02,.03,hd))*(.35+.65*pool);
  col=mix(col,vec3(.46,.15,.06)*(.25+pool),ha*.85);
 }
 vec2 gp=(q-vec2(15.,15.5))/7.5;
 if(abs(gp.x)<.75&&abs(gp.y)<.6){
  float gd=animal(gp,1.,0.,0.,0.,0.,0.)+(cnoise(q*7.)-.5)*.012;
  float ga=(1.-smoothstep(-.006,.010,gd))*(.30+.70*pool);
  col=mix(col,vec3(.10,.085,.07)*(.3+pool),ga*.55);
 }
 // the rock grows thin: an opening eats outward from the herd's heart,
 // its rim burning with the sunrise behind it
 vec2 c=vec2(3.,11.);
 float r=length((q-c)*vec2(.052,.072));
 float thresh=r+(cfbm(q*.13+uSeed)-.5)*.60+smoothstep(19.,29.,q.y)*.38;
 float edge=uOpen*1.28;
 if(thresh<edge) discard;
 col+=vec3(1.25,.46,.14)*exp(-abs(thresh-edge)*7.)*uOpen*.8;
 col+=vec3(.5,.2,.08)*exp(-abs(thresh-edge)*2.2)*uOpen*.25;
 gl_FragColor=vec4(col,1.);}`


export const FIGURE = NOISE_GLSL + `
uniform float uT,uLampI; varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm;
void main(){
 vec2 p=(vUv-.5)*vec2(.62,1.);
 float sway=.012*sin(uT*.6);
 float d=cell(p,vec2(sway,.34),vec2(.075,.085));                    // head
 d=min(d,cseg(p,vec2(sway,.27),vec2(-.015,-.08),.085));             // torso
 d=min(d,cell(p,vec2(-.01,-.20),vec2(.13,.20)));                    // robe
 d=min(d,cseg(p,vec2(-.05,-.30),vec2(-.085,-.5),.038));             // legs
 d=min(d,cseg(p,vec2(.035,-.30),vec2(.075,-.5),.038));
 d=min(d,cseg(p,vec2(.03,.20),vec2(.20,.30),.032));                 // raised arm
 d=min(d,cseg(p,vec2(-.04,.18),vec2(-.15,-.06),.030));
 float alpha=1.-smoothstep(-.006,.008,d);
 if(alpha<.004) discard;
 float lampSide=exp(-length(p-vec2(.23,.32))*4.5);
 vec3 col=vec3(.012,.010,.009)+vec3(.85,.44,.17)*lampSide*uLampI*.55;
 col+=vec3(.9,.46,.18)*exp(-abs(d)*30.)*lampSide*uLampI*.8;
 gl_FragColor=vec4(col,alpha);
}`


export const GLOW = `
uniform float uLampI,uKick; varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm;
void main(){vec2 p=vUv-.5; float r=length(p)*2.;
 float core=exp(-r*r*22.),halo=exp(-r*r*4.5);
 vec3 col=vec3(3.6,1.9,.75)*core+vec3(1.1,.5,.16)*halo*.55;
 gl_FragColor=vec4(col*uLampI*(1.+.25*uKick),1.);}`


export const ROCK = NOISE_GLSL + `
uniform float uOpen,uLampI,uSeed; uniform vec3 uLamp;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm;
void main(){
 float grain=cfbm(vWorld.xy*1.2+vWorld.z+uSeed);
 vec3 stone=mix(vec3(.16,.13,.105),vec3(.30,.25,.20),grain);
 vec3 n=normalize(vNorm);
 float ld=length(vWorld-uLamp);
 float pool=uLampI/(1.+ld*ld*.02);
 float diff=max(dot(n,normalize(uLamp-vWorld)),0.);
 vec3 col=stone*(vec3(.008,.008,.009)+vec3(1.05,.58,.26)*pool*(.2+diff));
 col+=stone*vec3(.95,.40,.15)*uOpen*.5*max(n.z,0.);
 gl_FragColor=vec4(col,1.);}`


export const DUST_VERT = `
attribute vec4 aSeed;
uniform float uT,uRun,uOpen;
varying float vA; varying float vSeed;
void main(){
 float s=clamp(uRun*1.28-aSeed.w*.30,0.,1.);
 vec3 home=vec3((aSeed.x-.5)*44.,5.+aSeed.y*14.,-15.+aSeed.z*3.);
 vec3 farPos=vec3((aSeed.x-.5)*130.,1.+aSeed.y*7.,-40.-aSeed.z*150.);
 vec3 pos=mix(home,farPos,smoothstep(.1,.95,s));
 pos.x+=sin(uT*.4+aSeed.x*40.)*1.6;
 pos.y+=sin(uT*.3+aSeed.y*51.)*.8+s*2.;
 vec4 mv=viewMatrix*vec4(pos,1.);
 float dist=max(-mv.z,1.);
 gl_PointSize=clamp((2.2+aSeed.z*3.5)*26./dist,1.,9.);
 vSeed=aSeed.x;
 vA=(.10+.9*smoothstep(.03,.3,s)*(1.-smoothstep(.85,1.,s)))*(.25+.75*uOpen+.2);
 gl_Position=projectionMatrix*mv;
}`
export const DUST_FRAG = `
varying float vA; varying float vSeed;
void main(){vec2 p=gl_PointCoord-.5; float a=exp(-dot(p,p)*14.)*vA*.5;
 vec3 col=vSeed<.5?vec3(.55,.22,.09):vec3(.62,.40,.16);
 gl_FragColor=vec4(col*(.4+vA),a);}`


