// The worlds. garden-worlds.js says what floats where and what shape it has, garden-forms.js and garden-growth.js draw up what
// grows on them, garden-between.js what passes between them, garden-skin.js
// gives them pores and polyps. This file raises the worlds nearest the camera, sows them, wakes them, and lets two of them meet.
//
// Waking: every plant has its own delay. It opens when the dial passes that delay, or in the seconds after a wave has gone by.
// The wave's front is a place, so "how long ago did it pass me" is just distance. No plant needs a memory.
import {FORMS as FIRST, buildForm, growPlants, hash} from "./garden-forms.js"
import {crystal, mushroom, house, sapling} from "./garden-growth.js"
import {book, candle, door, lamp, bookDrums} from "./garden-library.js"
import {createDistanceStroke} from "./far-beat.js"
import {createCrossing, createFlights} from "./garden-between.js"
import {createSkin, ROCK, POLYPS, VALLEYS, PORES} from "./garden-skin.js"
import {createSower} from "./garden-sow.js"
import {carve, createAtlas, foldAngle, reserve, rockShadows, rockView, WIDEST} from "./garden-worlds.js"
import {createTurns} from "./garden-turn.js"
import {detailScale, level as detailLevel} from "./life-sight.js"
import {SEASONS} from "./almanac.js"
import {meshUpload} from "./gpu-upload.js"

const mix = (a, b, x) => a + (b - a) * x, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
// Colour families: body, tip, light. Red is set high because the water eats it first.
const FAMILIES = [
  {name: "ember", share: 2.2, body: [1.55, .17, .06], tip: [1.9, .66, .20], light: [2.4, .75, .18]},
  {name: "rose", share: 2, body: [1.4, .06, .28], tip: [1.8, .38, .70], light: [2.2, .28, .85]},
  {name: "violet", share: 1.5, body: [.50, .08, .95], tip: [1.25, .34, 1.35], light: [1.0, .28, 2.2]},
  {name: "gold", share: 1.7, body: [1.6, .55, .03], tip: [1.9, 1.10, .18], light: [2.3, 1.25, .18]},
  {name: "lagoon", share: .8, body: [.04, .42, .48], tip: [.40, 1.10, .85], light: [.15, 1.7, 1.25]},
  {name: "orchid", share: 1.5, body: [1.15, .08, .85], tip: [1.5, .62, 1.35], light: [1.9, .36, 1.9]},
  {name: "lime", share: .6, body: [.20, .42, .07], tip: [.80, .95, .26], light: [.8, 1.6, .35]},
  {name: "pearl", share: 1, body: [1.15, .50, .36], tip: [1.55, 1.05, .78], light: [2.2, 1.15, .7]},
].map((f, i) => ({...f, i, ground: f.body.map(x => x * .42 + .03)}))
const SHARES = FAMILIES.reduce((n, f) => n + f.share, 0)
// Each world wears two families that lie close together, and a third, in small amounts, that sets them off.
const KIN = [[3, 1], [5, 7], [5, 4], [0, 7], [2, 6], [1, 2], [4, 3], [1, 3]], ACCENT = [4, 3, 3, 2, 1, 6, 5, 4]

// size: metres. room: how much floor it needs. reach: how far off it is worth drawing. bend: metres of sway at the tip per metre tall.
// wiggle: each limb's own motion. skin, grain (tiles per metre), rough: surface. fuzz: soft light on the outline. dots: how much the polyps glow.
const FORMS = {...FIRST, crystal, mushroom, house, sapling, book, candle, door, lamp}
// known = made to one true size on every world, so the eye can measure the world by it. upright = stands to the world's down.
const KINDS = {
  book: {size: [1.0, 2.6], room: .52, reach: 66, bend: 0, wiggle: .012, skin: ROCK, grain: 1.2, rough: .04, dots: 0, near: 9, far: 24, paper: 1},
  candle: {size: [.8, 1.8], room: .34, reach: 56, bend: 0, wiggle: 0, skin: ROCK, grain: 1, rough: .05, dots: 0, near: 8, far: 20, paper: 1},
  door: {size: [1.0, 2.4], room: .50, reach: 66, bend: 0, wiggle: 0, skin: ROCK, grain: 1.6, rough: .10, dots: 0, near: 9, far: 24, paper: 1},
  lamp: {size: [1.2, 2.8], room: .40, reach: 70, bend: 0, wiggle: 0, skin: ROCK, grain: 1, rough: .04, dots: 0, near: 8, far: 22, paper: 1},
  lily: {size: [1.6, 2.9], room: .38, reach: 60, bend: .06, wiggle: .008, skin: ROCK, grain: 1.2, rough: .12, dots: 0, near: 10, far: 24},
  crystal: {size: [1.0, 3.6], room: .5, reach: 68, bend: 0, wiggle: 0, skin: ROCK, grain: .5, rough: .10, dots: 0, near: 9, far: 24},
  mushroom: {size: [.8, 2.8], room: .42, reach: 62, bend: .02, wiggle: 0, skin: PORES, grain: .5, rough: .12, dots: 0, near: 9, far: 24},
  house: {size: [1.0, 1.7], room: .52, reach: 95, bend: 0, wiggle: 0, skin: ROCK, grain: 1.4, rough: .22, dots: 0, near: 9, far: 24, known: 1, upright: 1, lit: 1},
  sapling: {size: [.8, 1.9], room: .34, reach: 80, bend: .02, wiggle: .002, skin: ROCK, grain: 2.6, rough: .5, dots: 0, near: 9, far: 24, known: 1, upright: 1},
}
const NAMES = Object.keys(KINDS)
const KEEP_RISE = .25 // the most a world can put back in one second when it returns from the hush
// One world, one growth: a chief kind and a lesser one, how much ground they take, and what the ground between them is.
const CORAL = 0, MOSS = 1, MINERAL = 2, LICHEN = 3, WOVEN = 4, TILLED = 5
const GROWTHS = {
  library: {kinds: ["book", "candle"], cover: .46, ground: MINERAL}, flowers: {kinds: ["lily", "sapling"], cover: .32, ground: MOSS}, crystal: {kinds: ["crystal", "candle"], cover: .34, ground: MINERAL},
  fungus: {kinds: ["mushroom", "lamp"], cover: .44, ground: LICHEN}, street: {kinds: ["door", "lamp"], cover: .42, ground: WOVEN}, town: {kinds: ["house", "sapling"], cover: .42, ground: TILLED},
}
const TAKES = { // which growths each kind of world will carry
  stone: ["library", "crystal", "fungus", "street", "flowers", "town"], planet: ["town", "flowers", "library", "fungus", "town"], towers: ["flowers", "street", "fungus", "crystal"], bridge: ["street", "flowers", "town", "library"], tree: ["flowers", "library", "town", "fungus"], fruit: ["crystal", "fungus", "library", "town"],
  bloom: ["flowers", "town", "street"], hall: ["crystal", "fungus", "library", "street"], cavern: ["town"], folds: ["town", "street", "flowers"], rings: ["town", "crystal", "flowers"], ribbon: ["town", "flowers", "street"],
  doorway: ["street", "town", "flowers"], parasol: ["flowers", "street"], egg: ["flowers", "fungus", "town"], cloud: ["flowers", "town"],
  foam: ["crystal", "fungus"], urchin: ["fungus", "crystal", "flowers"], columns: ["town", "flowers", "crystal", "library"], pagoda: ["flowers", "street", "town"], maze: ["library", "fungus", "street", "flowers"], cascade: ["flowers", "fungus", "crystal"],
}
const SLOTS = 44
const BOW = .6 // how far every plant leans when the drum lets it go: metres at the tip per metre tall

const wakeCode = heart => /* glsl */`#define SLOTS ${SLOTS}
${heart}
uniform float uRoll;
float since(vec4 w,vec3 p,float late){return w.w<0.?0.:max(0.,(w.w-distance(p,w.xyz))/11.-late);}
float spring(float s){return 1.-exp(-2.6*s)*cos(3.6*s);}
float gardenWake(vec3 p,float late){
  float held=smoothstep(late*.6-.02,late*.6+.27,uLife);
  return max(held,spring(since(uWave,p,late*1.1))*uWaveFade);
}
vec3 current(vec3 p){ // one slow current for everything that lives here
  float a=dot(p,vec3(.21,.09,.13)),t=uTime;
  return vec3(.5*sin(t*.43-a),.4*sin(t*.37-a*1.2+1.),.45*sin(t*.31-a*1.3))+uRoll*.8*vec3(sin(t*1.7-a*2.2),.6*sin(t*1.7-a*2.2+2.),.5*cos(t*1.7-a*2.2));
}
uniform highp sampler2D uSlots;                      // one column a world. Rows: middle and presence | turn | radius, fold, side of a meeting (1, 2 or 0), family it catches there | where its growth began, how far that has spread | first shoots, how many plants stay, shyness of the lead's colour, share of the haze
vec4 row(int r,int slot){return texelFetch(uSlots,ivec2(slot,r),0);}
float risen(float here){return here>0.?here*here*(3.-2.*here):1.;} // a world that has just been made swells into its place
// The song grows the worlds. A front leaves one place on a world and runs round it. x: how long ago it passed here. y: how open that leaves things, with a small overshoot.
vec2 grown(vec3 local,vec4 g,float late){ float arc=acos(clamp(dot(local,g.xyz)/max(length(local),.01),-1.,1.))*.3183,x=(g.w-arc)/.36-late; return vec2(x,x<=0.?0.:1.-exp(-2.3*x)*(cos(2.9*x)+.3*sin(2.9*x))); }
float depth(float near,vec3 form,vec3 p){return near*mix(1.,near<.5?2.0:1.25,smoothstep(-.35,.85,dot(form,normalize(p-cameraPosition))));} // its own far side sinks into the haze
uniform vec4 uMeet;                                 // where two worlds touch, and how far their lives have spread from there
vec3 spin(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 join(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
vec4 foldTurn(vec3 p,vec4 shape){ // a flower shuts by turning every point about the middle, more toward the tips. The stalk stays.
  float l=length(p),q=length(p.xz); if(shape.y<.001||q<1e-3)return vec4(0.,0.,0.,1.);
  float a=shape.y*smoothstep(shape.x*.1,shape.x*.6,l)*smoothstep(-.35,-.02,p.y/l);
  return vec4(vec3(-p.z,0.,p.x)/q*sin(a*.5),cos(a*.5));
}
float caught(vec3 p,vec4 shape){float n=.5*sin(p.x*1.3+2.*sin(p.y*.9))*sin(p.z*1.1+p.y); return shape.z<.5?0.:smoothstep(0.,-2.,distance(p,uMeet.xyz)+n*2.-uMeet.w);}`
const SKIN = /* glsl */`
varying float vNear;
uniform mediump vec4 uLampWay; // toward the one light of the picture, and how much it rules here (0 in a white world). It stands so far off that one direction serves every world
mediump float lampSide(vec3 N,vec3 form,mediump float thin){mediump float n=dot(N,uLampWay.xyz),f=.35*mix(n,abs(n),.5*thin)+.65*dot(form,uLampWay.xyz); return mix(1.,mix(.12,1.25,smoothstep(-.15,.65,f)),uLampWay.w);} // the whole world has one bright side, and its small things only a little of their own
mediump float sided=1.; // what shaded() found here, for edges and lamps: they sink into the shade with the rest
float paleAt(vec3 p){return smoothstep(.1,.6,MED(M_far,sideOf(p)).z);} // how white the medium is where the thing itself stands
mediump vec3 shaded(mediump vec3 a,vec3 N,vec3 V,vec3 p,mediump float thin,mediump float ao,mediump float sun,vec3 form){ // form = outward from the world's middle. seaLight has no word for shadow: turn the surface from the sun instead
  a*=mix(1.55,1.,smoothstep(.1,.7,uLife)); // the large lit side and dark side belong to light.js
  return seaLight(a,normalize(N-uSun*(1.-sun)*max(dot(N,uSun)+.24,0.)),V,p,thin*sun,ao)*(sided=lampSide(N,form,thin));
}
mediump vec3 adapt(mediump vec3 c,vec3 p){return c*exp(uAbsorb*min(distance(p,cameraPosition),26.)*.62);} // the eye corrects for some of the red the water takes
precision highp sampler2DArray;
mediump vec3 hazed(mediump vec3 c,vec3 p){mediump float pale=paleAt(p); vec3 d=p-cameraPosition,h=uHeroPos-cameraPosition; p=cameraPosition+(p-cameraPosition)*vNear*(1.-(vNear<.57?.78:.6)*pale); // dark under white haze turns grey: in a pale medium stay richer and take less of it
  float l=dot(c,vec3(.3,.55,.15)),dark=pale*smoothstep(.45,.04,l); c=max(mix(vec3(l),c,1.+.5*dark),0.)*(1.+1.3*dark); 
  // Behind the jellyfish it is a little quieter. Nothing is darkened for being far: a large shape must be seen from where one sets out for it.
  mediump float L=length(d),H=length(h),off=dot(d,h)/max(L*H,.01);
  c=max(seaFog(adapt(c,p),p),0.);
  return c*(1.-.60*uLampWay.w*smoothstep(.93,.99,off)*smoothstep(H+.5,H+5.,L));}
 uniform sampler2DArray uSkin;
mediump vec4 skin(vec3 p,vec3 n,float layer,out mediump vec3 g){ // three flat projections, blended by which way the surface faces
  vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z;
  vec4 x=texture(uSkin,vec3(p.zy,layer)),y=texture(uSkin,vec3(p.xz,layer)),z=texture(uSkin,vec3(p.xy,layer));
  vec2 gx=x.yz*2.-1.,gy=y.yz*2.-1.,gz=z.yz*2.-1.;
  g=w.x*vec3(0.,gx.y,gx.x)+w.y*vec3(gy.x,0.,gy.y)+w.z*vec3(gz.x,gz.y,0.);
  return x*w.x+y*w.y+z*w.z;
}`

import {createGlow} from "./garden-glow.js"
import {FIRM} from "./outline.js"
export function create(ctx) {
  const {THREE, water, camera, quality, seed} = ctx, amount = quality.amount, detail = quality.detail, HEART = water.heartGLSL ?? "float heart(float late){return 0.;}\n", WAKE = wakeCode("")
  const skin = createSkin(ctx), season = water.almanac?.season ?? 0, atlas = createAtlas(seed, season), wears = SEASONS[season].wears.map(n => FAMILIES.findIndex(f => f.name === n)), object = new THREE.Group(), sheet = new Float32Array(SLOTS * 5 * 4), slotSheet = new THREE.DataTexture(sheet, SLOTS, 5, THREE.RGBAFormat, THREE.FloatType)
  const shared = {...water.uniforms, uSkin: {value: skin.texture}, uRoll: {value: 0}, uSlots: {value: slotSheet}, uMeet: {value: new THREE.Vector4()}, uLampWay: {value: new THREE.Vector4(0, 1, 0, 0)}}

  // ---- what the worlds are made of
  const rockVertex = FIRM /* VEIL and UNDER draw the same triangles before, and they must fall on the same depth */ + water.glsl + WAKE + /* glsl */`
attribute vec4 info; uniform float uSlot; varying vec3 vP,vN,vL,vM; varying vec4 vInfo; varying vec4 vWoken; flat varying vec4 vTurn; varying float vNear; varying vec3 vForm;
void main(){
  int slot=int(uSlot); vec4 shape=row(2,slot),fold=foldTurn(position,shape); vTurn=join(row(1,slot),fold);
  vec2 sprung=grown(position,row(3,slot),.35*sin(position.x*1.1+2.*sin(position.y*.7))*sin(position.z*.9)); float opened=min(sprung.y,1.);
  vL=position; vM=normal; vP=row(0,slot).xyz+spin(position*risen(row(0,slot).w),vTurn); vN=spin(normal,vTurn); { float x=(sprung.x-.15)*(1.+shape.x*.03); vP+=vN*min(shape.x*.035,1.1)*exp(-x*x*3.)*smoothstep(0.,.08,row(3,slot).w)*step(shape.y,.5); } // a swell runs through the ground, and things come up behind it
  vInfo=info; vNear=row(4,slot).w; vForm=(vP-row(0,slot).xyz); vForm/=max(length(vForm),shape.x*.55); vNear=depth(vNear,vForm*min(1.,length(position)/shape.x*1.2),vP);
  vWoken=vec4(gardenWake(vP,.4)*mix(.45,1.,opened),caught(vP,shape),opened,sprung.x);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
  const rockFragment = water.glsl + HEART + SKIN + /* glsl */`
uniform float uSlot,uKindA,uKindB,uWindows,uCore,uR,uSeed,uGround,uWear; uniform mediump vec3 uBodyA,uTipA,uLampA,uBodyB,uTipB,uBodyC,uTipC,uLampC;
varying vec3 vP,vN,vL,vM; varying vec4 vInfo; varying mediump vec4 vWoken; flat varying vec4 vTurn; varying mediump vec3 vForm;
vec3 spin(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float line(float x,float w){float f=abs(fract(x)-.5),e=fwidth(x); return smoothstep(w+e,w-e,.5-f)*smoothstep(1.,.3,e);}
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vP),M=normalize(vM); mediump vec3 g=vec3(0.),g1,g2,g3; mediump float wake=clamp(vWoken.x,0.,1.),met=clamp(vWoken.y,0.,1.);
  if(!gl_FrontFacing){N=-N;}
  mediump vec4 big=skin(vL*.13,M,0.,g1),fine=skin(vL*.7,M,0.,g2),dots=vec4(0.); g3=vec3(0.);
  // Both material kinds are constant for the draw, so the texture gradients stay defined.
  bool polypsA=uKindA==0.?uGround<1.5:uKindA<=4.,polypsB=uKindB==0.?uGround<1.5:uKindB<=4.;
  if(polypsA||polypsB){dots=skin(vL*1.9,M,1.,g3); dots.x=mix(.62,dots.x,.30+.25*smoothstep(.35,.7,fine.x)); g3*=.5;}
  mediump float patches=0.;
  if(uKindA==0.||uKindA==3.||uKindA==4.||uKindB==0.||uKindB==3.||uKindB==4.) patches=smoothstep(.40,.60,skin(vL*.031+.3,M,0.,g).x+.5*(big.x-.5)); g=vec3(0.);
  mediump vec3 body=mix(uBodyA,uBodyB,patches),tip=mix(uTipA,uTipB,patches); body=mix(body,uBodyC,met); tip=mix(tip,uTipC,met);
  mediump float ao=clamp(vInfo.x,0.,1.),sun=clamp(vInfo.y,0.,1.),thin=0.,beat=.75+1.3*heart(distance(vP,uHeroPos)/25.);
  float l=length(vL); float kind=vInfo.z>.5?uKindB:uKindA; mediump vec3 a=vec3(0.),glow=vec3(0.);
  mediump float crust=smoothstep(.34,.58,big.x+.25*(fine.x-.5)),pit=mix(.35,1.,smoothstep(.2,.75,fine.x))*mix(.6,1.,big.x);
  if(kind==0.||kind==4.&&l>uCore*1.004){                                        // living rock: crust over stone
    mediump vec3 deep=mix(uBodyB*.10+vec3(.05,.035,.10),mix(uTipB,uBodyA,.4)*.26+vec3(.10,.07,.12),fine.x*big.x*1.3); a=deep; g=g1*.55+g2*.55; // bare stone, tinted by its own world
    if(uGround<.5){ a=mix(a,mix(body,tip,.30*smoothstep(.5,.8,dots.w))*(.42+.30*dots.x),crust*.90); g+=g3*.35*crust*(.4+.6*wake); glow=tip*crust*smoothstep(.66,.80,dots.x)*step(.55,dots.w)*wake*.08*beat; ao*=pit; }
    else if(uGround<1.5){ mediump float m=smoothstep(.36,.60,big.x*.7+patches*.35+.1*M.y); a=mix(a,mix(body*.36,tip*.30,fine.x*fine.x),m); g=mix(g,g2*.25+g3*.12,m); thin=.25*m; ao*=mix(pit,.9,m); }             // moss
    else if(uGround<2.5){ float s=dot(vL,normalize(vec3(.25,1.,.15)))*3.2/sqrt(uR)+big.x*2.6,b=fract(s),lay=floor(s); a=mix(a,mix(uBodyA,uBodyB,h1(vec2(lay,3.)))*(.14+.30*h1(vec2(lay,9.))),.75)*(.72+.45*fine.x); mediump float seam=smoothstep(.10,.02,abs(b-.5))*step(.66,h1(vec2(lay,5.))); a=mix(a,uTipA*.7,seam); glow=uLampA*seam*(.05+.10*wake)*beat; ao*=mix(.7,1.,smoothstep(0.,.12,b)); g=g1*.45+g2*.35; } // strata and seams
    else if(uGround<3.5){ float r=dots.x,m=smoothstep(.50,.56,big.x+.10*(fine.x-.5)),m2=smoothstep(.60,.64,skin(vL*.21+.4,M,0.,g3).x); a=mix(a,body*.34*(.7+.5*fine.x),m); a=mix(a,uTipB*.40*(.6+.6*fine.x),m2*(1.-.5*m)); ao*=pit; }  // lichen in flat stains
    else if(uGround<4.5){ vec3 w=abs(M); vec2 q=w.y>max(w.x,w.z)?vL.xz:w.x>w.z?vL.zy:vL.xy; q*=5.; vec2 fw=fwidth(q); float seen=smoothstep(.7,.2,max(fw.x,fw.y)),odd=mod(floor(q.x)+floor(q.y),2.),th=odd<.5?abs(fract(q.y)-.5):abs(fract(q.x)-.5); a=mix(body*.30,uBodyB*.42,smoothstep(.45,.55,skin(vL*.08,M,0.,g3).x))*mix(1.,mix(1.25,.45,th*2.)*(odd<.5?1.:.82),seen); ao*=mix(1.,1.-th*.7,seen); g=g1*.25; }              // woven
    else{ float t_=length(vL)*1.6+big.x*1.5,m=smoothstep(.42,.62,big.x*.6+patches*.4); a=mix(a*1.25,mix(body*.30,mix(body,uTipB,.35)*.27,step(.5,fract(t_*.5)))*(.75+.4*fine.x),m*.8); ao*=mix(1.,.62,m*smoothstep(.12,.0,abs(fract(t_)-.5))); g=g1*.4+g2*.3; } // fields
    a=mix(vec3(.075,.08,.25)*(.5+.8*fine.x*big.x)+a*vec3(.42,.44,.62),a,wake); if(uGround<.5) glow+=vec3(.05,.12,.42)*crust*smoothstep(.68,.80,dots.x)*step(.72,dots.w)*(1.-wake)*(1.1+.5*sin(uTime*.4+dots.w*60.));
  }else if(kind==1.){                                                           // petal: veins, a deep throat, a bright hem
    float s=clamp(l/uR,0.,1.),th=atan(vL.z,vL.x),wob=(big.x-.5)*.9; mediump vec4 pores=skin(vL*.42,M,3.,g3);
    mediump float vein=line(th*(uR>12.?26.:14.)+wob*2.,.055*(1.15-s))+.6*line(th*(uR>12.?78.:42.)+wob*5.,.10*(1.1-s))*smoothstep(.25,.6,s);
    body=mix(mix(uBodyB,uBodyA,smoothstep(.18,.5,s+wob*.2)),uBodyC,met); tip=mix(uTipA,uTipC,met); mediump vec3 day=mix(mix(body*vec3(.45,.35,.6),body,smoothstep(.12,.45,s)),tip,smoothstep(.45,1.02,s+wob*.18)); day=mix(day,tip*1.15,clamp(vein,0.,1.)*.45)*(.90+.14*pores.x);
    mediump float freckle=smoothstep(.68,.78,dots.x)*smoothstep(.62,.25,s)*step(.45,dots.w); day=mix(day,uLampA*.5,freckle*.8);
    a=mix(mix(vec3(.05,.07,.30),vec3(.20,.10,.44),s)*(.75+.5*pores.x)+vein*vec3(.03,.06,.16),day,wake); thin=.85; g=g1*.35+g2*.18+g3*.10;
    glow=(uLampA*(clamp(vein,0.,1.)*.055*s+smoothstep(.93,1.0,s+wob*.05)*.16+smoothstep(.24,.04,s)*.35)*wake+freckle*uLampA*.18*wake)*beat+(vec3(.05,.20,.62)*(clamp(vein,0.,1.)*.22*s+freckle*.5+smoothstep(.93,1.,s)*.35)+uLampA*(.17+.03*sin(uTime*.35+uSeed))*smoothstep(.85,.1,s))*(1.-wake);
  }else if(kind==2.&&uWear>.5){                                                  // shell in another dress (WEARS). Neighbours never wear the same
    body=mix(uBodyA,uBodyC,met); tip=mix(uTipA,uTipC,met); mediump float face=clamp(dot(N,V),0.,1.),edge=pow(1.-face,2.5); vec3 along=normalize(vec3(.31,.86,.40)); g=vec3(0.);
    if(uWear<1.5){                                                        // ribs: fine round bars that follow one another over the whole form, and one in nine is a lamp
      float x=dot(vL,along)*7./sqrt(uR)+.8*sin(dot(vL,vec3(.5,-.2,.6))/uR*3.),px=fwidth(x),seen=1.-smoothstep(.2,.6,px),bar=.5+.5*cos(6.2832*x),n=floor(x+.5),slow_=.5+.5*sin(n*.45); a=mix(mix(uBodyB,tip,.35)*.34,mix(body,tip,slow_),mix(.6,smoothstep(.0,.6,bar),seen))*.82; g=-along*sin(6.2832*x)*.55*seen;
      ao*=mix(.85,.62+.38*bar,seen); thin=.4; glow=uLampA*step(.89,h1(vec2(n,5.)))*mix(.2,bar*bar,seen)*(.15+.35*wake)*beat;
    }else if(uWear<2.5){                                                        // scales: shields in rows, each lying over the next, with a shade of its own and a lit lip
      vec3 w=abs(M); vec2 q=(w.y>max(w.x,w.z)?vL.xz:w.x>w.z?vL.zy:vL.xy)*3.2/sqrt(uR); float seen=1.-smoothstep(.12,.45,max(fwidth(q.x),fwidth(q.y))),r=floor(q.y)+1.,o=.5*mod(r,2.),under=1.; vec2 c=vec2(floor(q.x-o)+.5+o,r); float d=length(q-c);
      if(d>.8){ under=smoothstep(.78,1.02,d); r-=1.; o=.5*mod(r,2.); c=vec2(floor(q.x-o)+.5+o,r); d=length(q-c); } float t=clamp(d/.8,0.,1.); vec2 k=(q-c)*seen; vec3 e=w.y>max(w.x,w.z)?vec3(k.x,0.,k.y):w.x>w.z?vec3(0.,k.y,k.x):vec3(k,0.);
      a=mix(mix(body,tip,.5)*.6,mix(body,tip,.15+.7*h1(c))*(.40+.45*t),seen)+.14*(.5+.5*cos(6.283*(face*1.2+h1(c+3.)+vec3(0.,.33,.62)))); ao*=mix(.9,.35+.65*under,seen); g=e*.45; thin=.35; glow=mix(tip,uLampA,.5)*smoothstep(.86,.97,t)*seen*(.10+.25*wake)*beat;
    }else{                                                                      // calm: no pattern at all. One slow change of colour from the shadow over the light to the rim, with the open sea lying on it
      float day=.5+.5*dot(N,uSun),x=dot(vL,along)/uR+.13*sin(dot(vL,vec3(.7,.1,-.6))/uR*4.)+.08,side=smoothstep(-.45,.45,x),px=fwidth(x); mediump vec3 warm=mix(body,tip,smoothstep(.35,.95,day)),cool=mix(uBodyB*.45,uTipB,smoothstep(.55,1.,day)); a=mix(warm,cool,side)*mix(.30,.78,smoothstep(.05,.8,day)); thin=.6; g=g2*.03;
      vec3 B=reflect(-V,N); glow=seaScatter(B)*(.10+.75*edge)*mix(vec3(1.),tip*1.4,.35)+uSunColor*pow(max(dot(B,uSun),0.),14.)*.35+mix(uLampA,tip,.4)*(pow(1.-face,4.)*.8+exp(-abs(x)*70.)*.55)*(.25+.6*wake)*beat;
    }
    a=mix(vec3(dot(a,vec3(.3,.5,.2)))*vec3(.55,.62,1.25),a,.25+.75*wake);
  }else if(kind==2.){                                                           // shell: growth lines, and colour that turns as you pass
    body=mix(uBodyA,uBodyC,met); tip=mix(uTipA,uTipC,met); float q=length(vL.xy),turnOf=atan(vL.y,vL.x),grow=log(max(q,.1))*9.+turnOf*1.5+wob_(big.x); mediump float lines=.5+.5*sin(grow*22.+fine.x*3.),bands=smoothstep(.35,.65,.5+.5*sin(grow*2.7+big.x*5.));
    mediump vec3 pearl=.5+.5*cos(6.283*(dot(N,V)*1.15+big.x*.5+vec3(0.,.33,.62)));
    mediump vec3 day=mix(mix(vec3(.62,.44,.40),tip*.55+.12,.55),body*.75+.06,bands*.75)*(.72+.34*lines)+pearl*vec3(.20,.15,.22);
    a=mix(mix(vec3(.10,.12,.32),vec3(.24,.17,.42),bands)*(.7+.4*lines),day,.22+.78*wake); thin=.40; g=g1*.25+g2*.25; ao*=mix(.8,1.,lines);
    a=mix(a,uBodyB*.45*(.5+.5*dots.x),smoothstep(.62,.76,big.x)*wake*.55); glow=uLampA*smoothstep(.55,.2,ao)*.10*wake*beat+vec3(.10,.12,.55)*smoothstep(.93,1.,lines)*.20*(1.-wake);
  }else if(kind==3.){                                                           // masonry, worn, with lamps behind the windows
    mediump vec3 side=normalize(cross(vec3(0.,1.,0.),M)+vec3(1e-4,0.,0.)); float up=1.-smoothstep(.35,.6,abs(M.y)),room=clamp(uR*.05,.34,1.15),fl=vL.y/1.05/room,u=dot(vL,side)/.62/room; vec2 cell=floor(vec2(u,fl)),f=vec2(fract(u),fract(fl));
    vec2 ew=vec2(fwidth(u),fwidth(fl)); mediump float seen=smoothstep(.9,.25,max(ew.x,ew.y));
    float arch=length(vec2((f.x-.5)*1.05,max(f.y-.56,0.)))-.24,hole=smoothstep(ew.x,-ew.x,arch)*smoothstep(.16-ew.y,.16+ew.y,f.y)*up*uWindows; mediump float lit=step(.38,h1(cell)),warm=h1(cell+7.);
    mediump float blocks=1.-.35*max(line(fl*2.5,.03),line(u*.78+.5*floor(fl*2.5),.02))*up;
    mediump vec3 stone=mix(vec3(.34,.27,.36),vec3(.78,.60,.50),fine.x*.7+big.x*.5)*blocks; mediump float moss=smoothstep(.57,.70,big.x+.3*(fine.x-.5)+.12*smoothstep(.2,.9,M.y));
    a=mix(stone*mix(vec3(.38,.42,.85),vec3(1.),.25+.75*wake),mix(vec3(.07,.10,.32),mix(body,tip,.25)*(.4+.6*dots.x),wake),moss*.9); hole*=1.-moss*.75;
    a=mix(a,vec3(.02,.02,.04),hole*seen); g=g1*.35+g2*.4+g3*.6*moss; ao*=mix(.75,1.,fine.x);
    mediump vec3 lampC=mix(vec3(2.6,1.05,.28),vec3(2.2,1.5,.7),warm); if(warm>.86)lampC=uLampA;
    glow=lampC*mix(.17*up*uWindows*(1.-moss*.75),hole*lit*(.55+.45*f.y),seen)*(.75+.35*sin(uTime*.3+warm*40.)*step(.7,warm)+.25*beat)*mix(.55,1.1,wake);
    if(uWindows<.5)glow=tip*moss*smoothstep(.66,.80,dots.x)*step(.55,dots.w)*wake*.10*beat;
  }else if(kind==4.){                                                           // the seas of a small planet: bright shallows, slow weather
    vec3 d=vL/max(l,.01); float w1=sin(d.y*9.+3.*sin(d.x*3.+uTime*.05)+big.x*4.),w2=sin(d.x*7.-d.z*6.+2.*w1+uTime*.07);
    a=mix(mix(vec3(.02,.05,.24),vec3(.05,.12,.36),w1*.5+.5),mix(uBodyB*.35+vec3(0.,.05,.12),uTipB*.55+vec3(0.,.08,.1),smoothstep(-.6,.9,w1*.6+w2*.4)),wake); g=g2*.12; thin=.25;
    glow=(uLampA*.10*wake+vec3(.03,.10,.34)*.25)*smoothstep(.3,1.,w2*w1)*beat; glow+=uLampA*.5*step(.80,dots.w)*smoothstep(.68,.80,dots.x)*(1.-wake);
  }else if(kind==6.){                                                           // cloth: broad stripes across the band, thread close to, a bright hem
    float s=vInfo.w+.02*(big.x-.5),soft=fwidth(s),band=.5+.5*sin(s*31.4+big.x*1.2),pin=.5+.5*sin(s*113.+fine.x); band=mix(.5,smoothstep(.12,.88,band),smoothstep(.10,.03,soft)); pin=mix(.5,pin,smoothstep(.028,.009,soft)); vec3 w=abs(M); vec2 q=(w.y>max(w.x,w.z)?vL.xz:w.x>w.z?vL.zy:vL.xy)*16.; vec2 fw=fwidth(q); float seen=smoothstep(.45,.12,max(fw.x,fw.y)),odd=mod(floor(q.x)+floor(q.y),2.),th=odd<.5?abs(fract(q.y)-.5):abs(fract(q.x)-.5),hem=smoothstep(.84,1.,s);
mediump vec3 c1=mix(uBodyA,uBodyC,met)*.56,c2=mix(uTipB,uTipC,met)*.50; c2=mix(c1,c2,.42); c1=mix(vec3(dot(c1,vec3(.3,.5,.2))),c1,.78); c2=mix(vec3(dot(c2,vec3(.3,.5,.2))),c2,.72); mediump vec3 day=mix(c1,c2,band)*(.93+.10*pin)*(.82+.32*fine.x); day=mix(day,mix(c1,uBodyC*.6,.55),hem*.6); a=mix(day*vec3(.14,.17,.42)+vec3(.03,.035,.12),day,.15+.85*wake)*mix(1.,mix(1.1,.72,th*2.),seen); g=g1*.10; thin=.55;
    mediump float stitch=smoothstep(.83,.85,s)*smoothstep(.89,.87,s); glow=uLampC*stitch*(.10+.30*wake)*beat;
  }else{                                                                        // the seeds of an opened fruit
    mediump vec4 cells=skin(vL*.5,M,3.,g3); mediump float seed_=smoothstep(.50,.62,l/uR)*smoothstep(.735,.70,l/uR); a=mix(uBodyA*.25+vec3(.03,.03,.14),mix(uBodyA,uLampA*.5,seed_),.25+.75*wake)*(.6+.5*cells.x); thin=.9; g=g3*.25;
    glow=mix(uBodyA*.10,uLampA*(.42+.12*sin(uTime*.4+floor(vL.y*2./uR)*2.)),seed_)*(.55+.45*wake)*(.35+.65*ao)*beat*(.6+.5*cells.x);
  }
  a=mix(a*vec3(.62,.60,.78),a,max(clamp(vWoken.z,0.,1.),met)); { float x=(vWoken.w-.1+.25*(big.x-.5))*1.9*(1.+uR*.09); glow+=mix(uTipA,uLampA,.5)*(exp(-x*x*9.)*.20+exp(-abs(x)*1.6)*.05)*step(-9.,vWoken.w)*(.35+.65*ao); } // where the front runs, the ground lights
  { float f=vInfo.z>.5?vInfo.z-1.:vInfo.z; if(f>0.&&f<.26) ao*=mix(1.,1.-f*4.,max(clamp(vWoken.z,0.,1.),met)); } // the dark at a plant's foot comes with the plant
  g=spin(g,vTurn); N=normalize(N-(g-dot(g,N)*N)*.7); ao=mix(ao,1.,.05);
  vec3 c=shaded(a*(.10+.90*ao),N,V,vP,thin,ao,mix(.06,1.,sun),vForm);
  mediump float rim=pow(1.-clamp(dot(N,V),0.,1.),4.); c+=a*rim*(uMid*.9+uShallow*.35)*(.7+.6*uLife)*ao*sided;
  gl_FragColor=vec4(hazed(c+glow*mix(.30,1.,min(sided,1.)),vP),1.);
}`.replace("wob_(big.x)", "big.x*1.2")

  // ---- the plants
  const drum = bookDrums(), bookPlay = new THREE.Vector4()
  const plantVertex = water.glsl + WAKE + /* glsl */`
attribute vec3 p0,p1; attribute vec4 n0,n1,n2,k,iPos,iTurn,iMeta;
uniform float uBend,uWiggle,uReach,uLit,uPaper; uniform vec3 uBody[8],uTip[8],uLamp[8]; const int SHY[8]=int[8](4,2,2,6,4,2,6,4);
varying vec3 vP,vN,vRest,vRestN,vBody,vTip,vLamp; varying vec4 vK; varying vec3 vW; flat varying vec4 vTurn;
varying float vSun,vNear; varying vec2 vPage; varying vec3 vForm;
void main(){
  int slot=int(iMeta.w); vec4 at=row(0,slot),shape=row(2,slot),fold=foldTurn(iPos.xyz,shape),turn=join(row(1,slot),join(fold,iTurn));
  vec3 root=at.xyz+spin(spin(iPos.xyz*risen(at.w),fold),row(1,slot)); vSun=fract(iMeta.w)*1.02;
  vNear=at.w>0.?row(4,slot).w:1.; vForm=root-at.xyz; vForm=vForm/max(length(vForm),shape.x*.55); vNear=depth(vNear,vForm,root);
  bool guest=iMeta.x>9.; float met=caught(root,shape);
  float t=k.x,late=fract(iMeta.z),storey=floor(iMeta.z),away=distance(root,cameraPosition);
  float w=max(gardenWake(root,late),met*min(1.,uLife*3.));
  vec4 lives=row(4,slot); vec2 sprung=guest?vec2(9.,1.):grown(iPos.xyz,row(3,slot),late*.55+storey*.5); float gr=max(sprung.y,met),full=min(gr,1.),shoot=storey>.5||guest?0.:.34*smoothstep(late,late+.25,lives.x*1.25); w=min(w,.2+full);
  float late0=lateAt(root),ow=full*mix(.5,1.,w),o=clamp(ow*1.35-t*.35*(1.-ow)+t*uBuoy*(.45*sparkAt(late0).x-.14),0.,1.12);                         // the root opens first, the tip follows
  vec3 e=vec3(2.*(o-.5)*(o-1.),4.*o*(1.-o),2.*o*(o-.5));
  vec3 q=p0*e.x+p1*e.y+position*e.z,n=n0.xyz*e.x+n1.xyz*e.y+n2.xyz*e.z;
  float size=iPos.w*(1.-smoothstep(uReach*.8,uReach,away))*smoothstep(.35,1.3,away)*at.w*(guest?met:1.+.25*met)*smoothstep(0.,.18,lives.y*1.18-fract(iMeta.y*13.7));
  if(uLit<.5) size*=max(shoot,gr)*(1.+(uPaper>.5?.55:1.25)*step(.80,fract(iMeta.y*5.3))*full); // a few outgrow all the rest
  size*=smoothstep(.8,2.,away/max(size,.001)); /* nothing wider than the picture passes through the lens */
  if(uLit>.5){ float h=max(shoot*.6,full),n=floor(h*3.),up=(n+smoothstep(.25,.95,h*3.-n))/3.; if(q.y>-.05)q.y=max(-.14,q.y-(1.-up)*.95); size*=smoothstep(0.,.06,h); } // a house rises out of the ground floor by floor
  float part=n0.w*6.283,lively=mix(.45,1.,min(w,1.));
  q+=uWiggle*lively*t*vec3(sin(uTime*.9+part*3.+t*3.),.4*sin(uTime*.7+part*5.),cos(uTime*.8+part*4.+t*2.5));
  vec3 r=spin(q*size,turn),axis=spin(vec3(0.,1.,0.),turn); float tall=length(r);
  vec3 flow=current(root+r*.6)*uBend*lively+normalize(root-uHeroPos)*swayAt(late0,0.)*uBuoy*${BOW}; flow=(flow-axis*dot(flow,axis))*tall*smoothstep(0.,1.,length(q)); r+=flow-axis*dot(flow,flow)/(2.*max(tall,.05));
  vP=root+r; vN=spin(normalize(n+1e-5),turn); vTurn=turn; vRest=position*iPos.w; vRestN=n2.xyz;
  int f=int(mod(iMeta.x,10.)+.5); float s=iMeta.y; if(met>.35+.4*fract(s*9.1)&&!guest)f=int(shape.w+.5);
  vec3 body=mix(uBody[f],uBody[SHY[f]],lives.z),tip=mix(uTip[f],uTip[SHY[f]],lives.z); body=mix(body,body.gbr*.8+.1,(s-.5)*.12+.02)*(.82+.36*fract(s*7.3));
  vec3 night=mix(vec3(.045,.075,.30),vec3(.20,.06,.36),fract(s*3.7));
  float flood=smoothstep(t*.7,t*.7+.32,w*1.05);                       // colour climbs from root to tip
  if(uLit>.5){ flood=.35+.65*flood; tip=body; if(t<.5){ body=mix(vec3(.86,.66,.50),vec3(.74,.56,.66),fract(s*5.3)); tip=body; } }
  vPage=k.zw; if(uPaper>.5){ flood=.45+.55*flood; if(t<.7) body=mix(vec3(.56,.45,.33),vec3(.47,.43,.41),fract(s*5.3)); else body=mix(vec3(dot(body,vec3(.3,.5,.2))),body,.62)*.8; tip=body; }
  vBody=mix(night*(.7+.5*t),body,flood); vTip=mix(night*1.6+.04,tip,flood); vLamp=uLit+uPaper>.5?mix(vec3(2.7,1.15,.32),vec3(2.4,1.6,.75),fract(s*11.)):mix(uLamp[f],uLamp[SHY[f]],lives.z);
  float fresh=guest?0.:full*exp(-max(sprung.x,0.)*.42); vBody*=1.+1.1*fresh; vTip*=1.+1.5*fresh; vLamp*=1.+1.2*fresh; // what has just opened is at its brightest
  vK=vec4(t,k.y*2.55,k.z,k.w*mix(.16,1.,smoothstep(0.,.6,length(q*iPos.w)))); if(uPaper>.5&&t>.45&&t<.7)vK.z=.55; vW=vec3(flood,min(w,1.),s);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
  // Only the books' own text knows the drums: every other plant keeps the text that phones have already built.
  const bookVertex = plantVertex.replace("void main(){", "uniform mediump vec4 uBookPlay;\nvoid main(){").replace("  vec3 e=vec3(2.*(o-.5)", "  o*=mix(1.,min(1.,.5+.6*(n0.w<.5?uBookPlay.x:uBookPlay.y)+.6*uBookPlay.z),uBookPlay.w); // the large book opens on the kick, the small one on the snare\n  vec3 e=vec3(2.*(o-.5)")
  const plantFragment = water.glsl + HEART + SKIN + /* glsl */`
uniform float uLayer,uGrain,uRough,uDots,uLit,uPaper; varying vec2 vPage;
varying vec3 vP,vN,vRest,vRestN; varying mediump vec3 vBody,vTip,vLamp; varying vec4 vK; varying mediump vec3 vW; flat varying vec4 vTurn; varying mediump float vSun; varying mediump vec3 vForm;
vec3 spin(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN),g; float face=gl_FrontFacing?1.:-1.; N*=face;
  mediump vec4 d=skin(vRest*uGrain,normalize(vRestN),uLayer,g); g=spin(g,vTurn); N=normalize(N-(g-dot(g,N)*N)*uRough*(1.-.8*min(vK.y,1.))*(1.-.75*uPaper)); d.x=mix(d.x,.8,uPaper*.75);
  mediump float tip=min(vK.y,1.); d.x=mix(d.x,.85,tip*.75); mediump float ao=vK.w*mix(.62,1.08,d.x),rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
  mediump vec3 a=mix(vBody*mix(.5,1.,smoothstep(0.,.55,vK.x)),vTip,max(tip*.85,smoothstep(.3,1.,vK.x)*.4))*mix(.62,1.12,d.x);
  if(uPaper>.5&&vK.x<.7&&vK.x>.45){ float x=(vK.x-.46)/.22,l=vPage.x*25.,w=fwidth(l),id=floor(l),end=.80+.10*sin(id*7.3+vW.z*50.)-.4*step(.8,fract(id*.37+vW.z*9.)),e=fwidth(x)+.012;
    mediump float ink=smoothstep(.20+w,.20-w,abs(fract(l)-.5))*(.72+.28*sin(x*70.+id*9.))*step(2.,id)*step(id,22.)*smoothstep(.12-e,.12+e,x)*smoothstep(end+e,end-e,x)*smoothstep(.8,.3,w); a*=1.-vec3(.46,.50,.46)*ink; } // lines of writing, inside a margin
  if(uLayer==2.) a=mix(a,vTip*.9,smoothstep(.62,.25,d.x)*.75*vW.x);
  mediump vec3 c=shaded(a*(.12+.88*ao),N,V,vP,vK.z,ao,mix(1.,vSun,.9),vForm);
  c+=a*rim*vK.z*(uMid*1.6+uShallow*.7)*(.4+uLife)*sided;                    // soft edge light through fine tissue
  mediump float polyp=smoothstep(.66,.93,d.x)*step(.42,d.w)*uDots; if(uLayer==2.) polyp=smoothstep(.35,.08,d.x)*uDots*.5;
  mediump float beat=.8+.2*uPres+1.1*heart(distance(vP,uHeroPos)/25.)+.12*sin(uTime*.8+vW.z*40.);
  c+=vLamp*(vK.y*vK.y*.52+polyp*(.10+.38*vK.x))*vW.x*vW.x*beat*(.35+.65*ao)*mix(.30,1.,min(sided,1.));
  if(uPaper>.5&&vK.x>.28&&vK.x<.32&&vK.y>1.5){ // another evening beyond each door
    vec2 q=vPage.yx; float s=vW.z,hill=.24+.07*sin(q.x*5.+s*40.)+.03*sin(q.x*13.+s*90.),h=(q.y-hill)/(1.-hill); mediump vec3 low=mix(vec3(2.6,.95,.25),vec3(2.1,.55,.95),fract(s*5.7)),high=mix(vec3(.10,.22,1.05),vec3(.42,.12,.95),fract(s*8.3));
    c=mix(low,high,smoothstep(-.05,.95,h)); mediump float d=length((q-vec2(.3+.4*fract(s*17.),.40+.35*fract(s*23.)))*vec2(.52,1.)); c+=vec3(2.6,2.0,1.2)*smoothstep(.085,.07,d)+low*.5*exp(-d*7.);
    c=mix(c,high*.16,smoothstep(.008,-.008,q.y-hill))*(.25+.75*vW.x)*(.85+.15*beat); }
  else if(uLit>.5) c+=vLamp*step(.9,vK.y)*(.55+.25*sin(uTime*.3+vW.z*60.)*step(.8,vW.z)); else
  c+=vec3(.07,.20,.62)*(vK.y*.42+polyp*.35)*step(vW.z,.45)*(1.-vW.x)*1.9*(.8+.2*sin(uTime*.5+vW.z*50.)); // night lights
  gl_FragColor=vec4(hazed(c,vP),1.);
}`
  const colours = key => ({value: FAMILIES.map(f => new THREE.Vector3(...f[key]))}), uBody = colours("body"), uTip = colours("tip"), uLamp = colours("light")
  const beds = NAMES.map((name, i) => {
    const kind = KINDS[name], material = new THREE.ShaderMaterial({side: THREE.DoubleSide, vertexShader: name === "book" ? bookVertex : plantVertex, fragmentShader: plantFragment,
      uniforms: {...shared, uBody, uTip, uLamp, uBend: {value: kind.bend}, uWiggle: {value: kind.wiggle}, uReach: {value: kind.reach}, uLayer: {value: kind.skin}, uGrain: {value: kind.grain}, uRough: {value: kind.rough}, uDots: {value: kind.dots}, uLit: {value: kind.lit ?? 0}, uPaper: {value: kind.paper ?? 0}, ...(name === "book" && {uBookPlay: {value: bookPlay}})}})
    const looks = [0, 1].flatMap(v => [2, 1, 0].map(q => { const g = buildForm(THREE, FORMS[name], q, v * 3 + i % 3 + 1), mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 2 - q; object.add(mesh)
      const look = {g, mesh, room: 0, n: 0, buffer: null, shadow: null, view: null}; growPlants(THREE, look, 1024)
      if (quality.name === "phone") {
        look.select = plantPicture(look, kind)
        mesh.userData.shadowForm = (_, texel, sees) => look.select("shadow", sees, texel)
      }
      return look }))
    return {name, kind, material, looks}
  })
  function plantPicture(look, kind) {
    const pos = new THREE.Vector3(), turn = new THREE.Quaternion(); let ids = []
    // At o=1.12 the Bernstein-like pose weights can be negative. Their absolute sum is below 2.08
    // on the whole allowed interval. Keep that much reach, including the extra sway of the tips.
    let length = 0
    for (const name of ["p0", "p1", "position"]) {
      const p = look.g.attributes[name].array
      for (let i = 0; i < p.length; i += 3) length = Math.max(length, Math.hypot(p[i], p[i + 1], p[i + 2]))
    }
    const reach = 2.08 * length + 1.5 * kind.wiggle + (kind.lit ? .14 : 0)
    return (picture, sees, slack) => {
      ids.length = 0
      const data = look.buffer.array, drag = kind.bend * (.79 + 1.02 * Math.abs(shared.uRoll.value)) + BOW * 1.1 * drums, swell = 1 + drag + .5 * drag * drag
      let last = -1, centre = 0, form = 0, pole = 0, lit = 0, shown, rose
      for (let i = 0; i < look.n * 12; i += 12) {
        const slot = Math.trunc(data[i + 11]), size = data[i + 3], seed = data[i + 9]
        if (slot !== last) {
          last = slot; centre = slot * 4; form = (2 * SLOTS + slot) * 4; pole = (3 * SLOTS + slot) * 4; lit = (4 * SLOTS + slot) * 4
          shown = sheet[centre + 3]; rose = shown * shown * (3 - 2 * shown)
          turn.fromArray(sheet, (SLOTS + slot) * 4)
        }
        const chance = seed * 13.7 % 1
        if (shown === 0 || size === 0 || chance < 1 - 1e-4 && sheet[lit + 1] * 1.18 + 1e-4 < chance) continue
        const meeting = sheet[form + 2] >= .5, guest = data[i + 8] > 9
        if (guest && !meeting) continue
        pos.fromArray(data, i)
        const length = pos.length(), phase = data[i + 10], storey = Math.floor(phase), late = phase - storey
        if (!meeting && (storey > 0 || late > sheet[lit] * 1.25 + .002)) {
          // An unopened stalk with no early shoot has zero size in both pictures.
          const front = sheet[pole + 3] + .002 - .36 * (.55 * late + .5 * storey)
          const direction = (pos.x * sheet[pole] + pos.y * sheet[pole + 1] + pos.z * sheet[pole + 2]) / Math.max(length, .01)
          if (front < 0 || front < .3183 * Math.PI && direction < Math.cos(front / .3183) - 1e-5) continue
        }
        // Same root as the vertex shader, before adding the plant. Folding preserves its length.
        const fold = sheet[form + 1], side = Math.hypot(pos.x, pos.z)
        if (fold >= .001 && side >= .001) {
          const angle = fold * ss(sheet[form] * .1, sheet[form] * .6, length) * ss(-.35, -.02, pos.y / length), c = Math.cos(angle), s = Math.sin(angle)
          pos.set(pos.x * (c - pos.y / side * s), pos.y * c + side * s, pos.z * (c - pos.y / side * s))
        }
        pos.multiplyScalar(rose).applyQuaternion(turn); pos.x += sheet[centre]; pos.y += sheet[centre + 1]; pos.z += sheet[centre + 2]
        const away = pos.distanceTo(camera.position)
        if (away > kind.reach + .01) continue
        // The opening spring stays below 1.25, even at its overshoot. The few giant plants use the
        // same seeded size multiplier as the shader, with a margin for float arithmetic at its edge.
        const tall = seed * 5.3 % 1
        const over = !kind.lit && (tall <= 1e-4 || tall >= .8 - 1e-4) ? (kind.paper ? 1.55 : 2.25) : 1
        const radius = reach * swell * size * shown * (meeting ? 1.25 : 1) * (kind.lit ? 1 : 1.25 * over)
        if (sees(pos, radius + .02 + slack)) ids.push(i)
      }
      if (ids.length === look.n) return look.g
      let visible = look[picture]
      if (!visible) {
        const original = look.g
        const g = new THREE.InstancedBufferGeometry()
        g.setIndex(original.index)
        for (const [key, attr] of Object.entries(original.attributes)) if (!attr.isInterleavedBufferAttribute) g.setAttribute(key, attr)
        visible = look[picture] = {g, buffer: null, room: 0, ids: [], source: null, version: -1}
      }
      visible.g.instanceCount = ids.length
      if (!ids.length) return visible.g
      const source = look.buffer
      if (visible.source === source && visible.version === source.version && ids.length === visible.ids.length && ids.every((id, i) => id === visible.ids[i])) return visible.g
      if (visible.room < ids.length) growPlants(THREE, visible, Math.max(128, visible.room * 2, ids.length))
      const target = visible.buffer.array
      for (let i = 0; i < ids.length; i++) for (let c = 0; c < 12; c++) target[i * 12 + c] = data[ids[i] + c]
      visible.buffer.clearUpdateRanges(); visible.buffer.addUpdateRange(0, ids.length * 12); visible.buffer.needsUpdate = true
      visible.source = source; visible.version = source.version
      const used = visible.ids; visible.ids = ids; ids = used
      return visible.g
    }
  }
  const lens = new THREE.Frustum(), sight = new THREE.Matrix4()
  const seesLens = (pos, radius) => {
    // The portal can move the near plane of a copy of this camera. The four side planes are shared.
    for (let i = 0; i < 4; i++) if (lens.planes[i].distanceToPoint(pos) < -radius) return false
    return true
  }
  const trimRock = rockView(THREE, water, seesLens)
  const drawPlants = () => {
    const slack = camera.position.length() * 1e-6
    for (const bed of beds) for (const look of bed.looks) {
      const {mesh, n} = look
      mesh.geometry = n ? look.select("view", seesLens, slack) : look.g
      mesh.visible = n > 0 && mesh.geometry.instanceCount > 0
      mesh.userData.casting = n > 0 && !mesh.visible // keep the full seed list for the light's own view
    }
  }


  const betweenStroke=createDistanceStroke(ctx.reduced), crossing = createCrossing(THREE, {shared, glsl: water.glsl, skin: SKIN}), flights = createFlights(THREE, {shared, glsl: water.glsl, skin: SKIN}); object.add(crossing.object, flights.mesh)
  const glow = createGlow({THREE, water, camera, quality, seed, lampWay: shared.uLampWay}); object.add(glow.object); object.userData.glow = glow
  // ---- raising a world: a first rough form and its plants, then a fine form once it is near. A little of the work every step.
  reserve(2.6e6)
  const slots = Array(SLOTS).fill(null), slotOf = new Map(), sunAt = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3()
  const pick = roll => { roll *= SHARES; for (const f of FAMILIES) if ((roll -= f.share) <= 0) return f.i; return 0 }
  // WEARS: what a shell is made of. 0 marbled lines, 1 ribs, 2 scales, 3 calm. By its place in the grid, so that no two beside each other are alike and one in four is marbled
  const wearOf = ([vast, i, j, k]) => ((i + 2 * j + 3 * k + seed + (vast ? 2 : 0)) % 4 + 4) % 4
  const colour = w => { if (w.families) return; w.wear = wearOf(w.cell); const worn = hash(w.seed, 7, 5), a = worn < .3 ? wears[worn < .15 ? 0 : 1] : pick(hash(w.seed, 1, 5)), list = TAKES[w.kind], one = GROWTHS[list[Math.floor(hash(w.seed, 3, 5) * list.length)]], other = GROWTHS[list[Math.floor(hash(w.seed, 4, 5) * list.length)]]; w.families = [a, KIN[a][hash(w.seed, 2, 5) < .5 ? 0 : 1], ACCENT[a]]; w.growth = hash(w.seed, 8, 5) < .45 ? one : {kinds: [one.kinds[0], other.kinds[other === one || hash(w.seed, 9, 5) < .5 ? 1 : 0]], cover: one.cover, ground: other.ground} } // one garden inside another: books among mushrooms, doors in a field of lilies
  const sunFor = w => { if (w.form.spin) return null; q0.set(...w.home).invert(); sunAt.copy(water.uniforms.uSun.value).normalize().applyQuaternion(q0); return [sunAt.x, sunAt.y, sunAt.z] }
  const fineness = (w, fine) => { const h = (fine ? Math.max(.13, w.R / 42) : Math.max(.24, w.R / 17)) / Math.sqrt(detail); return Math.max(w.R / (fine ? 60 : 46), Math.min(h, w.form.thin / (fine ? 1.6 : 1.05))) }
  const spare = [], nothing = new THREE.BufferGeometry()
  // A single hidden triangle with the rock's attributes lets the opening draw the material before a world needs it.
  nothing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, .1, 0, 0, 0, .1, 0], 3))
  nothing.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3))
  nothing.setAttribute("info", new THREE.Float32BufferAttribute(new Float32Array(12), 4)); nothing.setIndex([0, 1, 2])
  const wear = (w, solid, g) => { // the solid takes its place in the world's slot
    // The surface can swell by at most this much. The close fade reaches three metres beyond it.
    g.userData.radius = solid.radius
    g.userData.fadeRadius = solid.radius + Math.min(w.R * .035, 1.1) + 3
    if (quality.name === "phone") g.userData.lightBlocks = solid.lightBlocks
    if (w.mesh) { w.coarse = w.source; w.fine = g; return } // both stay: draw() takes the fine one only near by
    const [a, b, c] = w.families.map(i => FAMILIES[i]), [ka, kb] = w.form.mats
    if (spare.length) { const mesh = w.mesh = spare.pop(), u = mesh.material.uniforms; mesh.geometry = g; u.uSlot.value = w.slot; u.uKindA.value = ka; u.uKindB.value = kb; u.uWindows.value = w.form.windows ?? 0; u.uCore.value = w.form.core ?? 0; u.uR.value = w.R; u.uSeed.value = w.seed % 97; u.uGround.value = w.growth.ground; u.uWear.value = w.wear
      for (const [f, n] of [[a, "A"], [b, "B"], [c, "C"]]) { u["uBody" + n].value.set(...f.body); u["uTip" + n].value.set(...f.tip); u["uLamp" + n]?.value.set(...f.light) } object.add(mesh) }
    else w.mesh = rock(g, w.slot, [a, b, c], ka, kb, w.form, w.R, w.seed, w.growth.ground, w.wear)
    w.source = g
    if (g.userData.uploading) w.mesh.visible = false
    // A mesh from the spare pile now casts at the new world, not at its previous home.
    w.mesh.userData.sift = sees => sees(here.set(...w.at), w.bound + 1.5)
    if (quality.name === "phone") {
      const select = rockShadows(THREE, w)
      w.mesh.userData.shadowForm = (_, texel, sees, picture) => select(w.source, texel, sees, picture)
    }
  }
  function rock(g, slot, [a, b, c], ka, kb, form, R, seed, ground, dress = 0) {
    const v = c => ({value: new THREE.Vector3(...c)}), mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({side: THREE.DoubleSide, vertexShader: rockVertex, fragmentShader: rockFragment, uniforms: {...shared, uSlot: {value: slot}, uKindA: {value: ka}, uKindB: {value: kb}, uWindows: {value: form.windows ?? 0}, uCore: {value: form.core ?? 0}, uR: {value: R}, uSeed: {value: seed % 97}, uGround: {value: ground}, uWear: {value: dress},
      uBodyA: v(a.body), uTipA: v(a.tip), uLampA: v(a.light), uBodyB: v(b.body), uTipB: v(b.tip), uBodyC: v(c.body), uTipC: v(c.tip), uLampC: v(c.light)}}))
    mesh.frustumCulled = false; mesh.renderOrder = 5; object.add(mesh); return mesh
  }
  // Sowing: the large ones of the chief kind first, then its smaller ones, then the lesser kind in what is left. All of it gathers in
  // broad places with bare ground between. guests = another world's plants, near one point.
  const q0v = new THREE.Vector3()
  // what a helper needs to know of the plant kinds, and the planting and shading for where no helper does them
  const seeds = Object.fromEntries(NAMES.map(n => [n, {size: KINDS[n].size, room: KINDS[n].room, known: KINDS[n].known, upright: KINDS[n].upright}])), sower = createSower(THREE, {kinds: seeds, noise: atlas.N, amount})
  // The page has a helper that carves. While it works the step only looks whether the answer is there. Where nobody can wait (a film, the first
  // picture) or no helper stands, the world is carved here in slices, to the same mesh.
  // It has one request at a time: a world dropped meanwhile is still being worked on there, and the next is asked for after it. One that broke says so
  // and is dropped at once. One that only says nothing is given 30 s of the garden's own time (its pictures): a slow phone has to fetch it and may work
  // some seconds on a giant, and the page, carving a giant itself, would take 10 s and more, for the rest of the visit.
  let helper = null, asked_ = 0, answer = null, waits = false, busy = false, since = 0 // since: when the request it works on was sent
  const alone = () => { helper?.terminate(); helper = null; answer = null }
  if (ctx.patient && typeof Worker === "function") try { helper = new Worker(new URL("./garden-carver.js", import.meta.url), {type: "module"}); helper.onmessage = e => { answer = e.data; busy = false }; helper.onerror = helper.onmessageerror = alone } catch { /* carved here then */ }
  function* carved(w, fine) { const fineness_ = fineness(w, fine) * (!fine && run.length() > 6 && away(w, camera.position) > 34 ? 1.7 : 1), sun = sunFor(w) // far off and soon here: a plainer shape, in a quarter of the time. Near by it is cut finely as ever
    if (helper && waits) for (let n = 0; helper && waits;) {
      if (!n && !busy) { n = ++asked_; busy = true; since = now; answer = null
        const grow = {slot: w.slot, families: w.families, growth: w.growth, feet: fine ? w.feet : null, sow: !fine, kinds: seeds, amount}
        try { helper.postMessage({seed, season, n, cell: w.cell, fineness: fineness_, sun: sun && Array.from(sun), grow}) } catch { alone() } }
      yield
      if (n && answer?.n === n) { const {solid} = answer; answer = null; return solid }
      if (busy && now - since > 30) alone() }
    return yield* carve(w.form, fineness_, {sun}) }
  const loadingMeshes = new Map()
  const pourRocks = (immediate = false) => {
    for (const [g, {upload, end, world}] of loadingMeshes) {
      upload.draw(end, immediate)
      if (!upload.ready) continue
      const [position, normal, index, info] = upload.attributes
      g.computeBoundingSphere()
      g.setAttribute("position", position); g.setAttribute("normal", normal); g.setAttribute("info", info); g.setIndex(index)
      delete g.userData.uploading; loadingMeshes.delete(g)
      if (world.mesh?.geometry === g) {
        sheet[world.slot * 4 + 3] = world.drawn ?? world.shown
        slotSheet.needsUpdate = true
      }
    }
  }
  function* finishRock(w, solid, sowFirst) {
    const {position, normal, index, info} = solid
    const source = [new THREE.BufferAttribute(position, 3), new THREE.BufferAttribute(normal, 3), new THREE.BufferAttribute(index, 1), new THREE.BufferAttribute(info, 4)]
    const g = new THREE.BufferGeometry().setAttribute("position", source[0]).setAttribute("normal", source[1]).setAttribute("info", source[3]).setIndex(source[2])
    const upload = ctx.patient && ctx.pace && waits ? meshUpload(ctx, source) : null
    let installed = false
    // These first three arrays are settled. Send them while the gardener is
    // still putting the plants and their shadows on the fourth one.
    if (upload) {
      g.userData.uploading = true
      loadingMeshes.set(g, {upload, end: source.length - 1, world: w})
      g.addEventListener("dispose", function release() {
        g.removeEventListener("dispose", release)
        loadingMeshes.delete(g); upload.dispose()
      })
    }
    try {
      // A helper has planted and shaded already. What it did not do is done here.
      if (sowFirst) { do yield; while (!dressed()); if (solid.plants) { w.plants = solid.plants; w.feet = solid.feet } else w.plants = yield* sower.sow(w, solid) }
      if (!solid.shaded) yield* sower.shadeFeet(w, solid, ctx.patient)
      if (upload) loadingMeshes.get(g).end = source.length
      yield; wear(w, solid, g); installed = true
    } finally { if (!installed) g.dispose() }
  }
  function* raise(w) { const solid = yield* carved(w, false); yield* finishRock(w, solid, true); w.solid = solid; w.state = 1 }
  function* refine(w) { const solid = yield* carved(w, true); if (!w.mesh) return; yield* finishRock(w, solid, false); w.state = 2 }
  function* invite(w, other, spot) { const solid = yield* carve(w.form, fineness(w, false), {sun: sunFor(w)}); const {position: P, normal: M} = solid, near = [], wide = Math.min(16, w.R * .85) // where threads can be sewn on: around the place of the touch, facing the other world
    for (let n = 0; n < 6000 && near.length < crossing.THREADS; n++) { const v = Math.floor(hash(n, w.seed, 41) * P.length / 3) * 3, x = P[v] - spot.x, y = P[v + 1] - spot.y, z = P[v + 2] - spot.z, d = Math.hypot(x, y, z), l = Math.hypot(spot.x, spot.y, spot.z) || 1; if (d < wide * (1 + n / 1500) && (M[v] * spot.x + M[v + 1] * spot.y + M[v + 2] * spot.z) / l > .15 - n / 5000) near.push([P[v], P[v + 1], P[v + 2], M[v], M[v + 1], M[v + 2]]); if (n % 400 === 399) yield }
    while (near.length && near.length < crossing.THREADS) near.push([...near[near.length % 7 % near.length]]); if (near.length) w.ends = near
    yield; w.guests = yield* sower.sow(w, solid, {from: other, ...spot, reach: Math.min(14, w.R * .9 + 3)}); w.solid = null }

  // ---- which worlds are up. known = every world near the camera, refreshed as it travels.
  // VEIL: what is right at the lens dissolves into dots. Only its depth is laid down with those holes, and then the world is coloured where the depth is the same. A second
  // shader of the whole rock with the holes in it made every phone wait twice for the dearest one of the garden, and what is large is thrown out of the browser's store first.
  const veils = [], veil = k => { if (veils[k]) return veils[k]
    const mesh = veils[k] = new THREE.Mesh(nothing, new THREE.ShaderMaterial({side: THREE.DoubleSide, colorWrite: false, vertexShader: rockVertex, uniforms: {...shared, uSlot: {value: 0}}, fragmentShader: /* glsl */`varying vec3 vP;
void main(){ if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(.5,3.,distance(vP,cameraPosition))*1.01) discard; gl_FragColor=vec4(0.); }`}))
    mesh.frustumCulled = mesh.visible = mesh.userData.shadow = false; object.add(mesh); return mesh }
  const stands = m => !!ctx.renderer.properties.get(m.material).currentProgram?.isReady()
  let veilStands = false; const dissolves = () => !!veils[0].layers.mask && (veilStands ||= stands(veils[0])) // may a world at the lens go into dots? Not before the card has the veil and the sea lets it be drawn
  let dressed = () => true // a page hands the worlds' shader to the card while it runs: no world shows itself before it stands
  { const families = [FAMILIES[0], FAMILIES[0], FAMILIES[0]], first = rock(nothing, 0, families, 0, 0, {}, 1, 0, 0), close = rock(nothing, 0, families, 0, 0, {}, 1, 0, 0)
    first.visible = close.visible = false; spare.push(close, first)
    // Planting waits here, before a rock can become visible. The veil is made now, on
    // every card and in a film: linked at the first world that comes to the lens, it would stop the ride there.
    let waiting = false; veil(0)
    const rocks = ctx.prepare?.([first, close, veil(0)], () => waiting ? 0 : 8)
    if (rocks) dressed = () => { waiting = true; return rocks() }
    else if (ctx.patient) dressed = () => stands(first)
  }
  // UNDER: the bare depth of one world, laid down before its colours. In a world of storeys one roof is painted over another many times;
  // with the depth there first, only what is seen gets a colour. For the nearest world only. It costs
  // one more pass over the triangles: a maze, a flower of thin petals, and what is cut very fine, lose by it. Never for a world that is held back (layers 0): its depth alone would be a hole.
  const hides = w => !/maze|bloom/.test(w.recipe) && w.mesh.geometry.index?.count < 2e5
  const under = new THREE.Mesh(nothing, new THREE.ShaderMaterial({side: THREE.DoubleSide, colorWrite: false, vertexShader: rockVertex, fragmentShader: "void main(){gl_FragColor=vec4(0.);}", uniforms: {...shared, uSlot: {value: 0}}}))
  under.frustumCulled = under.visible = under.userData.shadow = false; object.add(under)
  // Several thousand checks a step just need the centre and radius. Keep those together regardless of
  // how much of the world is built. Its centre moves in place, so the same list follows every bob and push.
  const nearby = [], obstacle = w => ({at: w.at, bound: w.bound, fur: w.fur, world: w})
  let known = [], heldAt = new THREE.Vector3(1e9, 0, 0), job = null, jobFor = null, now = 0, changes = 0, lent = false /* to a game: calm.js */; water.atlas = atlas
  // Who swims fast needs the worlds ahead, not the nearest ones: those are behind before they stand. `run` is the way the lens goes, in metres a second, evened out.
  // passing(w): how far from the next seven seconds of that way a world lies, and how far along it. At rest it is the plain distance.
  const run = new THREE.Vector3(), ranAt = new THREE.Vector3(1e9, 0, 0), gait = new THREE.Vector3(), LEAD = 7
  const passing = (w, p) => { const v = run.length(); if (v < 4) return away(w, p); const x = w.at[0] - p.x, y = w.at[1] - p.y, z = w.at[2] - p.z, along = (x * run.x + y * run.y + z * run.z) / v, on = Math.min(v * LEAD, Math.max(0, along)) / v
    return Math.hypot(x - run.x * on, y - run.y * on, z - run.z * on) - w.R + (along < 0 ? -along : Math.max(0, along - w.R) * .35) + (w.vast || along > v * 1.5 ? 0 : 30) } // what would only just stand as one goes by is left
  const AWAY = w => w.vast ? 112 : 72, seen = w => AWAY(w) + Math.min(w.vast ? 50 : 38, run.length() * 3), away = (w, p) => Math.hypot(w.at[0] - p.x, w.at[1] - p.y, w.at[2] - p.z) - w.R
  const look = p => {
    heldAt.copy(p); known.length = nearby.length = 0
    // The reef's home position tells us whether to make its form.
    const close = w => Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z) - w.R < seen(w) + 12
    atlas.each(p.x, p.y, p.z, 172, w => { colour(w); atlas.pose(w, now); known.push(w); nearby.push(obstacle(w)) }, close)
  }
  const drop = w => { if (job && jobFor === w) { job.return(); job = null } if (w.mesh) { object.remove(w.mesh); (w.coarse ?? w.source).dispose(); w.fine?.dispose(); w.source = w.coarse = w.fine = null; w.mesh.geometry = nothing; spare.push(w.mesh) } slots[w.slot] = null; w.slot = undefined; w.kept = false; w.mesh = w.plants = w.solid = w.feet = w.guests = null; w.state = 0; w.shown = 0 }
  const rearrange = () => { changes = atlas.changes; for (const w of known) if (atlas.hidden.has(w.id)) { if (w.slot !== undefined) drop(w); w.push.fill(0); w.aside = undefined } heldAt.set(1e9, 0, 0); for (const e of extras) e.x = 1e9 } // calm.js has left some out, or let them in again
  const next = p => { let best = null, score = 1e9; if (waits) camera.getWorldDirection(eye)
    for (const w of known) { const d = away(w, p), wants = !w.state ? passing(w, p) * (w.vast ? .6 : 1) : w.state === 1 && d < (w.vast ? 44 : 26) ? d * .8 + 14 : null; if (wants === null) continue // it stands, as fine as it need be
      const ahead = waits ? 1.35 - .65 * ((w.at[0] - p.x) * eye.x + (w.at[1] - p.y) * eye.y + (w.at[2] - p.z) * eye.z) / Math.max(1, away(w, p) + w.R) : 1 // what we are swimming towards comes first
      const s = ahead * wants; if (d < (passing(w, p) < AWAY(w) ? seen(w) : AWAY(w)) && s < score && (w.slot !== undefined || slots.includes(null) || slots.some(o => passing(o, p) > passing(w, p) + 12))) { score = s; best = w } }
    if (!best) return false
    if (best.slot === undefined) { let i = slots.indexOf(null); if (i < 0) { const far = slots.reduce((a, b) => passing(a, p) > passing(b, p) ? a : b); i = far.slot; drop(far) } best.slot = i; slots[i] = best; best.haze = best.vast ? .28 : .62; best.front = best.goal = best.sprout = 0; best.keep = 1; best.shy = 0; best.burst = -1; best.pole = null; best.kept = true; best.shown = 0; best.state = 0 }
    jobFor = best; job = best.state ? refine(best) : raise(best); return score }

  // ---- what everyone else reads
  const extras = Array.from({length: 32}, () => ({x: 1e9, y: 0, z: 0, t: -1, used: 0, list: []})); let asked = 0 // far from the lens the crowd asks from many places in turn: each keeps its list
  const shy = w => ({at: w.at, bound: w.form ? w.bound : w.R * WIDEST, fur: w.fur, world: w, unshaped: !w.form})
  const listAt = (x, y, z) => { if ((x - heldAt.x) ** 2 + (y - heldAt.y) ** 2 + (z - heldAt.z) ** 2 < 1300) return nearby
    let e = null, old = extras[0]; for (const o of extras) { if ((x - o.x) ** 2 + (y - o.y) ** 2 + (z - o.z) ** 2 <= 400) { e = o; break } if (o.used < old.used) old = o }
    // Far off, a world is not shaped until a point comes near enough for its shape to matter. Shaping all of them at
    // once held a picture up for a hundredth of a second and more.
    if (!e) { e = old; e.x = x; e.y = y; e.z = z; e.t = now; e.list.length = 0; atlas.centres(x, y, z, 125, now, w => e.list.push(shy(w))) }
    else if (now - e.t > .25) { const stale = now - e.t > 1.9; e.t = now; for (let i = 0; i < e.list.length; i++) { const o = e.list[i], w = stale ? atlas.again(o.world) : o.world; atlas.stir(w, now) /* at once: the next look-up may forget whatever is not of the present */; if (w !== o.world) e.list[i] = shy(w) } /* forgotten meanwhile, and made anew for others */ }
    e.used = ++asked; return e.list }
  water.clear = (x, y, z) => { let best = 60; const list = listAt(x, y, z); for (let i = 0; i < list.length; i++) { const o = list[i], dx = x - o.at[0], dy = y - o.at[1], dz = z - o.at[2], r = o.bound + best + 2; if (dx * dx + dy * dy + dz * dz > r * r) continue
      if (o.unshaped) { const w = o.world; if (!(w.when >= w.stirred)) atlas.pose(w, w.stirred); o.bound = w.bound; o.unshaped = false; i--; continue } // now it matters: shaped where it was last brought to, and asked again
      const d = atlas.distance(o.world, x, y, z) - o.fur; if (d < best) best = d } return best }
  water.places = (x, y, z, reach, out) => { const found = []; atlas.centres(x, y, z, reach, now, w => { const d = Math.hypot(w.at[0] - x, w.at[1] - y, w.at[2] - z); if (d <= reach) found.push([d, w]) }); found.sort((a, b) => a[0] - b[0]); found.forEach(([, w], i) => { const o = out[i] ??= {}; o.id = w.id; o.x = w.at[0]; o.y = w.at[1]; o.z = w.at[2]; o.radius = w.R; o.kind = w.kind; o.seed = w.seed; o.focus = w.focus }); return found.length } // out is never shortened: read the count

  // ---- two worlds meet. The director says who, where and how much: water.meet = {k, a, b, x, y, z}
  const pair = {a: null, b: null, k: 0}, P = [0, 0, 0]
  const joined = ctx.prepare?.(crossing.object, () => pair.sewn ? 0 : water.meet?.k > 0 ? 1 : Infinity)
  const lean = (w, k) => { w.push[0] = w.push[1] = w.push[2] = 0; w.when = -1; atlas.pose(w, now); const m = water.meet, ux = m.x - w.at[0], uy = m.y - w.at[1], uz = m.z - w.at[2], l = Math.hypot(ux, uy, uz) || 1; let go = 0
    for (let n = 0; n < 7; n++) { const d = atlas.distance(w, m.x - ux / l * go, m.y - uy / l * go, m.z - uz / l * go) + .05; go = Math.max(-6, Math.min(l, go + d * .9)) }
    const A = w.aside ?? [0, 0, 0], r = 1 - k; w.push[0] = ux / l * go * k + A[0] * r; w.push[1] = uy / l * go * k + A[1] * r; w.push[2] = uz / l * go * k + A[2] * r; /* it sets off from wherever it had drifted */ w.when = -1; atlas.pose(w, now); return go }
  const meeting = () => { const m = water.meet, u = shared.uMeet.value; if (!m) return
    if (pair.k > 0 && (m.k <= 0 || m.a !== pair.a?.id || m.b !== pair.b?.id)) { for (const [w, n] of [[pair.a, 1], [pair.b, 2]]) if (w) { for (let i = 0; i < 3; i++) w.push[i] = w.aside?.[i] ?? 0; w.side = 0; w.guests = w.ends = null } pair.a = pair.b = null; crossing.object.visible = pair.sewn = false; pair.k = 0; u.w = 0; if (jobFor?.inviting) job = null }
    if (m.k <= 0) return
    if (!pair.a) { pair.a = known.find(w => w.id === m.a) ?? null; pair.b = known.find(w => w.id === m.b) ?? null; if (!pair.a || !pair.b) { pair.a = pair.b = null; return } pair.a.side = 1; pair.b.side = 2; pair.a.catches = pair.b.families[0]; pair.b.catches = pair.a.families[0]; pair.asked = 0
      for (const [w, o] of [[pair.a, pair.b], [pair.b, pair.a]]) if (w.mesh) { const f = FAMILIES[o.families[0]]; w.mesh.material.uniforms.uBodyC.value.set(...f.body); w.mesh.material.uniforms.uTipC.value.set(...f.tip) } }
    pair.k = m.k; lean(pair.a, m.k); lean(pair.b, m.k); u.set(m.x, m.y, m.z, ss(.55, 1, m.k) * Math.min(18, 2 + .8 * Math.min(pair.a.R, pair.b.R)))
    if (pair.a.ends && pair.b.ends) { const {ends, own, THREADS} = crossing, sides = [[pair.a, "uA", "uAn", "uBodyA", "uLampA"], [pair.b, "uB", "uBn", "uBodyB", "uLampB"]]
      if (!pair.sewn) { pair.sewn = true; q0v.set(pair.b.at[0] - pair.a.at[0], pair.b.at[1] - pair.a.at[1], pair.b.at[2] - pair.a.at[2]).normalize(); const e1 = new THREE.Vector3(q0v.y, -q0v.x, .01).normalize(), e2 = new THREE.Vector3().crossVectors(q0v, e1) // neighbours to neighbours, so the threads never tangle
        for (const [w, , , body, lamp] of sides) { q0.set(...w.turn); for (const e of w.ends) { dir.set(e[0], e[1], e[2]).applyQuaternion(q0); dir.x += w.at[0] - m.x; dir.y += w.at[1] - m.y; dir.z += w.at[2] - m.z; e.angle = Math.atan2(dir.dot(e2), dir.dot(e1)) } w.ends.sort((a, b) => a.angle - b.angle); const f = FAMILIES[w.families[0]]; own[body].value.set(...f.body); own[lamp].value.set(...f.light) }
        own.uFat.value = Math.max(.035, Math.min(.11, .007 * Math.min(pair.a.R, pair.b.R))) }
      for (const [w, at, face] of sides) { q0.set(...w.turn); w.ends.forEach((e, i) => { ends[at][i].set(e[0], e[1], e[2]).applyQuaternion(q0); ends[at][i].x += w.at[0]; ends[at][i].y += w.at[1]; ends[at][i].z += w.at[2]; ends[face][i].set(e[3], e[4], e[5]).applyQuaternion(q0) }) }
      own.uK.value = ss(.04, .5, m.k); crossing.object.visible = joined?.() !== false }
    if (!job && pair.asked < 2) { const w = pair.asked ? pair.b : pair.a, o = pair.asked ? pair.a : pair.b; pair.asked++; if (w.state) { const T = w.turn, k = 1 - m.k, go = lean(w, m.k); q0.set(...T).invert(); const ux = m.x - w.at[0] + w.push[0], uy = m.y - w.at[1] + w.push[1], uz = m.z - w.at[2] + w.push[2], l = Math.hypot(ux, uy, uz) || 1; q0v.set(m.x - w.at[0] - ux / l * go * k, m.y - w.at[1] - uy / l * go * k, m.z - w.at[2] - uz / l * go * k).applyQuaternion(q0); jobFor = w; job = invite(w, o, {x: q0v.x, y: q0v.y, z: q0v.z}) } }
  }

  // ---- fill one kind's lists with the plants worth drawing from here, close ones in full detail
  const eye = new THREE.Vector3(), here = new THREE.Vector3(), ahead = new THREE.Vector3(), plantLevels = new WeakMap()
  const gather = bed => {
    const {kind, looks} = bed, p = camera.position; camera.getWorldDirection(eye)
    const v = Math.tan(camera.fov * Math.PI / 360), half = Math.atan(v * Math.hypot(1, camera.aspect)) + .22, edge = Math.cos(half), wide = Math.sin(half), scale = detailScale(ctx) * detail, borders = [1 / kind.near, 1 / kind.far], i = NAMES.indexOf(bed.name)
    for (const l of looks) l.n = 0
    for (const w of slots) { if (!w?.plants || w.front <= 0 && w.sprout <= .01 && !w.guests) continue
      here.set(p.x - w.at[0], p.y - w.at[1], p.z - w.at[2]); const D = here.length(), B = w.bound + 4; if (D - B > kind.reach) continue
      const along = -here.dot(eye); if (D > B && along < D * edge - B * 1.3 && along * edge + Math.sqrt(Math.max(0, D * D - along * along)) * -wide < -B) continue
      q0.set(...w.turn).invert(); here.applyQuaternion(q0); ahead.copy(eye).applyQuaternion(q0); const hx = here.x, hy = here.y, hz = here.z, ax = ahead.x, ay = ahead.y, az = ahead.z, loose = w.form.fold ? w.R * .8 * (1 - w.open) + 2 : 0
      // A kind is gathered again within NAMES.length ticks. Skip only those that would have zero
      // scale in the vertex shader for that whole time, even if the song calls them back now.
      const keepThroughNextGather = (w.keep + KEEP_RISE * NAMES.length / 60) * 1.18 + 1e-4
      for (let part = 0; part < 2; part++) { const a = part ? w.guests?.[i] : w.plants[i]; if (!a) continue
        let levels = plantLevels.get(a); if (!levels) { levels = new Uint8Array(a.length / 13).fill(255); plantLevels.set(a, levels) }
        for (let e = 0; e < a.length; e += 13) {
          if (keepThroughNextGather < 1 - 1e-4) {
            const chance = Math.fround(a[e + 9]) * 13.7 % 1
            if (chance > keepThroughNextGather && chance < 1 - 1e-4) continue
          }
          const dx = a[e] - hx, dy = a[e + 1] - hy, dz = a[e + 2] - hz, d = Math.sqrt(dx * dx + dy * dy + dz * dz), r = a[e + 3] * 2.5 + loose; if (d > kind.reach + loose || d > r + 2 && dx * ax + dy * ay + dz * az < d * edge - r) continue
          const big = .6 + .4 * a[e + 3] / kind.size[1], p = e / 13, before = levels[p]
          const level = levels[p] = detailLevel(before === 255 ? undefined : before, big * scale / Math.max(.1, d), borders), l = looks[a[e + 12] * 3 + level]; if (l.n === l.room) growPlants(THREE, l, l.room * 2)
          const b = l.buffer.array, o = l.n++ * 12; for (let c = 0; c < 12; c++) b[o + c] = a[e + c] } } }
    for (const l of looks) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; l.buffer.clearUpdateRanges(); l.buffer.addUpdateRange(0, l.n * 12); l.buffer.needsUpdate = true }
  }

  // ---- the song grows the worlds. Verse: first shoots, near the lead. Release: a front runs over the whole face. Beats push it on. Gather and hush draw it back.
  const song = {level: .5, slow: .5, was: 0, held: 0, promised: 0, last: -99}, put = (row, slot, x, y, z, w) => { const o = (row * SLOTS + slot) * 4; sheet[o] = x; sheet[o + 1] = y; sheet[o + 2] = z; sheet[o + 3] = w }
  const listen = (frame, dt) => { const m = frame.music, H = frame.lead.position, C = camera.position, stage = water.stage, silent = !m.level && !m.low
    if (dt > 1) { song.level = song.slow = m.level } song.level += (m.level - song.level) * Math.min(1, dt * 1.5); song.slow += (m.level - song.slow) * Math.min(1, dt * .12)
    const opens = (m.release > .05 && song.was <= .05 || song.level - song.slow > .16) && frame.t - song.last > 7; song.was = m.release; song.promised = Math.max(song.promised - dt * .3, m.gather); if (opens) { song.last = frame.t; song.held = Math.max(song.held, mix(.25, 1, ss(.35, .8, song.promised))) } song.held = Math.max(0, song.held - dt * .035) // a release opens as much as its build promised
    const loud = Math.max((water.burst ?? 0) * .9, ss(.56, .80, song.level) * .32, song.held), hold = Math.max(m.gather, m.hush * (m.release > .05 ? 0 : 1)), awake = mix(.42, 1, ss(.04, .4, frame.life))
    const hx = H.x - C.x, hy = H.y - C.y, hz = H.z - C.z, hl = Math.hypot(hx, hy, hz) || 1
    let bloom = null, best = 1e9
    for (const w of slots) { if (!w?.mesh) continue; const d = away(w, H), close = w.vast ? 58 : 34
      if (opens && d < 80) w.burst = frame.t + Math.max(0, d) / 26
      const rank = d * (w.vast ? .5 : 1.4) + w.front * 30; if (rank < best) { best = rank; bloom = w }
      const born = d < close || w.lit > .3 && d < close + 30, bursting = w.burst >= 0 && frame.t >= w.burst && frame.t < w.burst + 6
      if ((born || bursting) && (!w.pole || w.front <= .02)) { q0.set(...w.turn).invert(); dir.set(mix(H.x, C.x, .4) - w.at[0], mix(H.y, C.y, .4) - w.at[1], mix(H.z, C.z, .4) - w.at[2]).applyQuaternion(q0).normalize(); w.pole = [dir.x, dir.y, dir.z] } // it begins on the side we see
      const lit = w.lit ?? 0, cap = awake * mix(.25, 1.60, Math.min(1, loud * 1.25)) * lit; if (w.pole && (born || bursting || w.front > 0)) {
        if (w.goal < cap) w.goal = Math.min(cap, w.goal + dt * (bursting ? .24 : born ? .09 + .05 * loud : .02) * (1 - hold) + (m.beat && born ? .03 + .03 * loud : 0)); else w.goal -= dt * .07 * (w.goal - cap > .02 ? 1 : 0)
        w.goal = Math.max(Math.min(w.goal, .11), w.goal - dt * .75 * ss(.3, .8, hold)) }
      w.front += Math.min((w.goal - w.front) * Math.min(1, dt * 3.2), dt * .36); w.sprout = clamp01(w.sprout + dt * (born || bursting ? .16 : d < close + 25 ? .03 : 0) * (1 - hold) - dt * .12 * hold * (w.sprout > .4 ? 1 : 0))
      if (dt > 1) { w.goal = w.front = born ? Math.min(cap, .22) : 0; w.sprout = born ? .6 : 0 } // the first picture: a world that has only begun
      // thin out around what the camera is looking at
      const keep = !(w.lit > .5) ? 0 : !stage || w.id === stage.id || silent ? 1 : w.vast ? mix(.55, .85, clamp01(stage.crowd)) : mix(.25, .65, clamp01(stage.crowd * 1.4)) * ss(.15, .3, stage.crowd); w.keep += Math.max(-dt * .5, Math.min(dt * KEEP_RISE, (keep - w.keep) * Math.min(1, dt * 1.5))) // in the rest after a release only the world on stage stays dressed
      // never the lead's own colour close behind it
      const bx = w.at[0] - C.x, by = w.at[1] - C.y, bz = w.at[2] - C.z, D = Math.hypot(bx, by, bz) || 1, behind = Math.acos(Math.max(-1, Math.min(1, (bx * hx + by * hy + bz * hz) / D / hl))) < Math.asin(Math.min(1, w.R * 1.2 / D)) + .12 && D < 100, shy = d < (w.vast ? 30 : 14) || behind ? 1 : 0; w.shy += (shy - w.shy) * Math.min(1, dt * (shy ? .9 : .25))
    }
    // small worlds drift out of the line from the lens to its subject, built or not: when a shape is ready depends on the computer
    if (stage && !lent) for (const w of known) { if (w.vast || w.side) continue; const bx = w.at[0] - C.x, by = w.at[1] - C.y, bz = w.at[2] - C.z, to = stage.focus === "lead" ? H : stage, sx = to.x - C.x, sy = to.y - C.y, sz = to.z - C.z, L = Math.hypot(sx, sy, sz) || 1, k = w.id === stage.id ? 0 : Math.max(0, Math.min(1, ((bx * sx + by * sy + bz * sz) / L / L))); let ox = bx - sx * k, oy = by - sy * k, oz = bz - sz * k; const o = Math.hypot(ox, oy, oz) || 1, need = k > .04 && k < .96 ? Math.max(0, w.R * 1.25 + 1.5 - o) : 0; w.aside ??= [0, 0, 0]
      for (let i = 0; i < 3; i++) { const n = [ox, oy, oz][i] / o; w.aside[i] += (need ? n * Math.min(2.2, need) : -w.aside[i] * .05) * dt; w.push[i] = w.aside[i] = Math.max(-7, Math.min(7, w.aside[i])) } }
    const g = water.growing ??= {id: -1, x: 0, y: 0, z: 0, radius: 0, k: 0, front: 0}; if (bloom) { g.id = bloom.id; g.x = bloom.at[0]; g.y = bloom.at[1]; g.z = bloom.at[2]; g.radius = bloom.R; g.front = bloom.front; g.k = bloom.burst >= 0 && frame.t >= bloom.burst ? Math.max(0, 1 - (frame.t - bloom.burst) / 6) : 0 } } // the world whose growth is best worth watching: front 0 = still bare, k = 1 at the moment it opens
  // ---- ONE THING AT A TIME (garden-turn.js says which). One world is awake: it has its colours, its lamps and its plants. The others stand bare and
  // dark in the colour of the water, and are the depth of the picture. What is awake wears two families that go with the light of its medium,
  // and keeps only a little of its own, so that no more than two hues and the jellyfish are ever in view.
  const PAIRS = {night: [[2, 4], [4, 2], [2, 6], [6, 3]], white: [4, 2], gold: [2, 4], violet: [2, 3]} /* none of the reds, pinks and salmons: the lead is red and would sink into them */, KEYS = ["body", "tip", "light"], OWN = FAMILIES.map(f => ["ember", "rose", "orchid", "pearl"].includes(f.name) ? 0 : .5), DIM = .35 /* what is close by is never quite dark, and what fills the picture is awake in any case */
  const palette = [0, 1].map(() => KEYS.map(() => [0, 0, 0])), rest = [0, 0, 0], live = [uBody, uTip, uLamp], turns = createTurns(), inPicture = []; water.turn = turns.turn
  const paint = () => { const m = water.medium, dark = m.dark ?? [1, 0, 0, 0], pale = m.pale ?? 0, mid = water.uniforms.uMid.value, far = [mid.x ?? mid.r, mid.y ?? mid.g, mid.z ?? mid.b]
    const mixed = (s, key, c) => { let sum = 0; for (let i = 0; i < 4; i++) sum += dark[i] * m.night * FAMILIES[PAIRS.night[i][s]][key][c]; for (const n of ["white", "gold", "violet"]) sum += m[n] * FAMILIES[PAIRS[n][s]][key][c]; return sum }
    for (let s = 0; s < 2; s++) for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) palette[s][k][c] = mixed(s, KEYS[k], c)
    live.forEach((u, k) => FAMILIES.forEach((f, i) => { const to = palette[i % 2][k], own = f[KEYS[k]]; u.value[i].set(mix(to[0], own[0], OWN[i]), mix(to[1], own[1], OWN[i]), mix(to[2], own[2], OWN[i])) }))
    for (let c = 0; c < 3; c++) rest[c] = mix(palette[0][0][c] * .10 + [.012, .012, .035][c], far[c] * .85, pale) }
  // where something stands in the picture: half its height there, or 0 if it is not in it
  const inside = (x, y, z, r) => { dir.set(x, y, z).sub(camera.position).applyQuaternion(q1); const far = -dir.z; if (far < 1) return 0; const t = Math.tan(camera.fov * Math.PI / 360) * far, size = r / t; return Math.abs(dir.x / t) < camera.aspect + size * .6 && Math.abs(dir.y / t) < 1 + size * .6 ? size : 0 }
  // It goes by where the worlds are, never by whether their shapes are built yet: that depends on the computer, and the same song must give the same ride.
  const attend = dt => { const s = water.stage; q1.copy(camera.quaternion).invert(); inPicture.length = 0
    for (const w of known) { const far = away(w, camera.position), size = w.large = far < AWAY(w) ? inside(w.at[0], w.at[1], w.at[2], w.R) : 0; if (size) inPicture.push({id: w.id, size, far}) }
    const world = s && known.some(w => w.id === s.id && away(w, camera.position) < AWAY(w)), on = s && (s.id ?? -1) !== -1 && (world || inside(s.x, s.y, s.z, s.radius) > .3) ? {id: s.id, world, size: inside(s.x, s.y, s.z, s.radius)} : null
    const {id} = turns.step(dt > 1 ? 0 : dt, on, inPicture, !!water.passing || !!water.kit?.guests.some(g => g.state === "here"))
    for (const w of known) { const want = w.id === id || w.side ? 1 : Math.max(DIM * (1 - ss(18, 40, away(w, camera.position))), ss(.4, .8, w.large)); w.lit = dt > 1 || w.lit === undefined ? want : w.lit + Math.max(-dt / 2.6, Math.min(dt / 2, want - w.lit)) } }
  const clamp01 = x => Math.min(1, Math.max(0, x))
  const tint = w => { if (!w.mesh) return; const u = w.mesh.material.uniforms, lit = w.lit ?? 0
    for (const [n, i] of [["A", 0], ["B", 1], ["C", 2]]) live.forEach((from, k) => { const to = u[["uBody", "uTip", "uLamp"][k] + n]; if (!to) return; const f = from.value[w.families[i]], r = [1, 1.9, .5][k]; to.value.set(mix(rest[0] * r, f.x, lit), mix(rest[1] * r, f.y, lit), mix(rest[2] * r, f.z, lit)) }) }

  const word = {}, drums = ctx.reduced ? 0 : 1
  const settle = (frame, dt) => { // place every world for this moment
    const wave = water.uniforms.uWave.value, fade = water.uniforms.uWaveFade.value
    attend(dt); paint(); if (frame.music) { listen(frame, dt); crossing.step(betweenStroke.step(frame.t,frame.dt,frame.music,water.cues ?? [])) }
    for (const w of known) atlas.pose(w, frame.t)
    meeting()
    for (const w of slots) if (w) { atlas.pose(w, frame.t)
      const reached = wave.w < 0 ? 0 : fade * ss(0, 12, wave.w - Math.hypot(w.at[0] - wave.x, w.at[1] - wave.y, w.at[2] - wave.z)), want = Math.max(ss(.08, .62, frame.life), reached); w.open += (want - w.open) * Math.min(1, dt * .8)
      if (w.mesh) w.shown = Math.min(1, w.shown + dt * (.4 + .05 * Math.min(12, run.length())))
      // It waits drawn in and the drum lets it go to its full size, which is the one that everybody else keeps clear of. So nothing can grow into the lens.
      const beat = water.pulse?.at?.(water.pulse.late(Math.max(0, away(w, frame.lead?.position ?? camera.position))), word).bow, inward = beat === undefined || !w.shown ? 0 : Math.min(.16, 2.4 / w.R) * Math.min(1, Math.max(0, (1 - beat) / 1.6)) * drums
      w.drawn = w.shown * (1 - Math.sqrt(inward / 3)) // the shader's own curve is flat at the top: this much less there is `inward` less here
      const shown = w.mesh?.geometry.userData.uploading ? 0 : w.drawn
      put(0, w.slot, w.at[0], w.at[1], w.at[2], shown); put(1, w.slot, ...w.turn); put(2, w.slot, w.R, w.form.fold ? (1 - w.open * mix(.35, 1, Math.min(1, w.front))) * .95 : 0, w.side ?? 0, w.catches ?? 0); put(3, w.slot, ...(w.pole ?? [0, 1, 0]), w.front); put(4, w.slot, w.sprout, w.keep, w.shy, w.haze * mix(1.25, 1, w.lit ?? 0)); tint(w); if (w.mesh) w.mesh.visible = shown > 0 }
    slotSheet.needsUpdate = true }

  const vast = [], soar = dt => { vast.length = 0; for (const w of slots) if (w?.vast && w.shown > .5 && w.lit > .5) vast.push(w); vast.sort((a, b) => away(a, camera.position) - away(b, camera.position)); flights.step(vast, dt, w => FAMILIES[w.families[2]].tip, betweenStroke.value) }
  const cull = () => { // nothing behind the lens, and the fine form only close by. What is near the lens stays, for the shadow it throws into the picture
    const p = camera.position; camera.getWorldDirection(eye); const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect)) + .05, scale = detailScale(ctx); let storeys = null, close = 1e9, veiled = 0
    if (quality.name === "phone") lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const w of slots) { if (!w?.mesh) continue; here.set(w.at[0] - p.x, w.at[1] - p.y, w.at[2] - p.z); const D = here.length(), B = w.bound + 1.5
      w.mesh.renderOrder = D / 400; // the nearest first, so what it hides is never coloured
      if (w.fine && !w.fine.userData.uploading) { const d = (D - w.R) / scale, near = w.vast ? 36 : 16; if (d < near) w.source = w.fine; else if (d > near + 4 || w.source !== w.fine) w.source = w.coarse }
      w.mesh.geometry = w.source
      const shown = !w.mesh.geometry.userData.uploading && w.shown > 0
      w.mesh.visible = shown && (D < B + 6 || Math.acos(Math.max(-1, Math.min(1, here.dot(eye) / D))) < half + Math.asin(Math.min(1, B / D))); w.mesh.userData.casting = !w.mesh.visible && shown && !!water.throwsInto?.(here.add(p), B)
      // At this distance every fragment survives the fade, so depth can reject hidden fragments early.
      const radius = w.mesh.geometry.userData.fadeRadius, slack = .01 + Math.max(p.length(), D, radius) * 1e-6
      const near = D <= radius + slack && dissolves() // until then it stands whole: coloured on a veil that is not there, it would be gone
      w.mesh.material.depthFunc = near ? THREE.EqualDepth : THREE.LessEqualDepth
      // While its shader waits, even an empty range must keep its place in the queue. It always casts its full shadow.
      if (w.mesh.visible && quality.name === "phone" && w.mesh.layers.mask) { w.mesh.geometry = trimRock(w.source, w, slack)
        if (!w.mesh.geometry.drawRange.count) { w.mesh.visible = false; w.mesh.userData.casting = true } } // its shader stands: no call for nothing, and the shadow stays
      if (hides(w) && w.mesh.visible && w.mesh.layers.mask && !near && D < Math.min(close, w.R * 5)) { close = D; storeys = w }
      if (near && w.mesh.visible && w.mesh.layers.mask) { const v = veil(veiled++); v.visible = true; v.geometry = w.mesh.geometry; v.material.uniforms.uSlot.value = w.slot; v.renderOrder = w.mesh.renderOrder - 1e-4 }
    }
    for (let k = veiled; k < veils.length; k++) { veils[k].visible = false; veils[k].geometry = nothing }
    under.visible = !!storeys; if (storeys) { under.geometry = storeys.mesh.geometry; under.material.uniforms.uSlot.value = storeys.slot; under.renderOrder = storeys.mesh.renderOrder - 1e-4 } else under.geometry = nothing }
  let turn = 0, first = true, prepared = false
  // Where the light of the picture stands, also while it is outside the frame. It moves to another place now and then, so the shade goes round slowly and never jumps
  const lampWay = shared.uLampWay.value, toLamp = new THREE.Vector4()
  const lampStep = dt => { const S = water.sun, k = first ? 1 : 1 - Math.exp(-dt / 2), p = camera.position; if (!S) return
    const strength = mix(lampWay.w, Math.min(1, (S.level ?? 0) * 1.4) * (1 - .8 * water.medium.pale), k); toLamp.set(S.x - p.x, S.y - p.y, S.z - p.z, 0).normalize(); lampWay.w = 0; lampWay.lerp(toLamp, k).normalize().setW(strength) }
  const fill = (within = 50) => { waits = false; const p = camera.position; if (p.distanceTo(heldAt) > 6) look(p); if (job) { while (!job.next().done); job = null } while (next(p) < within) while (!job.next().done); job = null; for (const w of slots) if (w && !w.mesh) drop(w); pourRocks(true) }
  object.userData.garden = (front = 1.3) => { // inspection only: finish everything that is wanted from where the camera now stands
    camera.updateMatrixWorld(); fill(); for (const w of slots) if (w) { q0.set(...w.turn).invert(); dir.set(camera.position.x - w.at[0], camera.position.y - w.at[1], camera.position.z - w.at[2]).applyQuaternion(q0).normalize(); w.pole = [dir.x, dir.y, dir.z]; w.front = w.goal = front; w.sprout = Math.min(1, front * 4) } const life = water.uniforms.uLife.value; for (const w of slots) if (w) { w.shown = 1; w.open = ss(.08, .62, life) } settle({t: now, life}, 0); for (let n = 0; n < 3; n++) if (job) { while (!job.next().done); job = null; settle({t: now, life}, 0) } soar(9); beds.forEach(gather) }
  object.userData.worlds = () => slots.filter(w => w?.mesh)
  const worldsFirst = function* (frame) { // the worlds of the first picture, in slices
    const p = camera.position; look(p); for (const w of slots) if (w && away(w, p) > seen(w) + 10 && !w.side) drop(w)
    for (const w of known) w.open = ss(.08, .62, frame.life)
    for (let far = next(p); far !== false && far < 26; far = next(p)) while (!job.next().done) yield true
    job = null; for (const w of slots) if (w && !w.mesh) drop(w)
  }
  return {
    object, beds, atlas,
    prepare(frame) { now = frame.t; look(camera.position); for (const w of known) w.open = ss(.08, .62, frame.life); prepared = waits = true; return [] }, // a page opens with the lead alone in the light: the helper raises the worlds meanwhile
    step(frame) {
      now = frame.t; drum.step(frame, ctx.reduced, water.cues); bookPlay.set(drum.kick, drum.snare, drum.big, drum.on); glow.step(frame); shared.uRoll.value += (frame.music.low * (.3 + .7 * frame.life) - shared.uRoll.value) * frame.dt * 1.6
      const p = camera.position; lent = !!water.match?.on
      { const had = ranAt.x < 1e8, dt = Math.max(frame.dt, 1e-3); gait.copy(p).sub(ranAt).divideScalar(dt); ranAt.copy(p); if (had && gait.length() < 60) run.lerp(gait, Math.min(1, dt * 1.5)) } // a jump of the lens is no swimming
      if (atlas.changes !== changes) rearrange()
      if (first && !prepared) for (const _ of worldsFirst(frame)); else if (p.distanceTo(heldAt) > 6) { look(p); for (const w of slots) if (w && away(w, p) > seen(w) + 10 && !w.side) drop(w) }
      lampStep(frame.dt); settle(frame, first ? 9 : frame.dt); soar(first ? 9 : frame.dt)
      if (first) { camera.updateMatrixWorld(); beds.forEach(gather); first = false; waits = true; return }
      for (let n = water.dive?.covered ? 9 : 1; n--;) if (job) { if (job.next().done) job = null } else next(p) // nobody sees the scene while the dive covers it: a good time to build the new place
      gather(beds[turn++ % beds.length])
    },
    draw() { skin.draw(); pourRocks(); cull(); flights.look(camera); if (quality.name === "phone") drawPlants() },
    dispose() { alone(); for (const w of slots) if (w) drop(w); under.material.dispose(); for (const v of veils) v.material.dispose(); for (const m of spare) m.material.dispose(); nothing.dispose(); slotSheet.dispose(); for (const b of beds) { b.material.dispose(); for (const l of b.looks) { l.view?.g.dispose(); l.shadow?.g.dispose(); l.g.dispose() } } glow.dispose(); crossing.dispose(); flights.dispose(); skin.dispose() },
  }
}
