// One medium. Every material in the scene takes its light and haze from here, so a fish, a flower and a jellyfish at the
// same spot are lit by the same light. Nothing here says what the medium is: it may be a deep night, a bright white
// endlessness, a gold and rose haze, a violet electric dark, or any mix of them, and it drifts without a cut.
//
// Colours are linear and may exceed 1. Only post.js turns them into screen colours.
// In a material: uniforms: {...water.uniforms, own}, and put water.glsl before main().
//
//   seaScatter(rd)                 colour of the open distance when looking along rd
//   seaFog(col, p)                 an opaque surface colour seen through the medium from the camera
//   seaFade(col, p)                the same loss without added haze, for additive light
//   seaGlow(light)                 light as premultiplied colour, for blending ONE, ONE_MINUS_SRC_ALPHA. Plain adding vanishes on white
//   caustic(p)                     0..~3 rippling light at a point, mean about 1 everywhere
//   wakeAt(p)                      0..1 how awake this spot is. Life everywhere, plus the travelling wave
//   seaLight(albedo,N,V,p,thin,ao) light leaving a surface. thin 0 = rock, 1 = petal lit from behind
//
//   water.setMedium(night, white, gold, violet)   weights, set every step by whoever owns the mood
//   water.setMedium(target, seconds)              or a target, eased here. target = weights, or mediumFrom(seed, mood)
//   water.setPlane(normal, d, amount, target)     another medium wherever dot(normal, p) + d < 0. amount 0 = no plane
import * as THREE from "/vendor/three-160.module.js"

// The numbers of each medium: awake, then asleep where they differ. This table is the whole of its art direction.
const ROWS = ["deep", "mid", "bright", "nightDeep", "nightMid", "nightBright", "sun", "moon", "absorb", "sunAbsorb", "low", "high", "beam", "air", "far", "wall", "crest", "heart"] // heart = the other hue, that waits in the depth behind the holes
export const MEDIA = {
  night: {deep: [.001, .005, .034], mid: [.006, .085, .215], bright: [.17, .92, 1.08], nightDeep: [.003, .005, .026], nightMid: [.010, .040, .135], nightBright: [.10, .33, .66],
    sun: [2.5, 2.05, 1.5], moon: [.50, .66, 1.02], absorb: [.050, .018, .012], sunAbsorb: [.016, .010, .009], low: [.05, .10, .20], high: [.16, .46, .60], beam: [1.5, 2.1, 1.75],
    air: [.030, 1., .16], far: [1., 1., 0.], wall: [.07, .22, .34], crest: [.17, .98, .80], heart: [.80, .24, 1.10]},              // air = haze per metre, how sharply it closes in, how much light ripples
  white: {deep: [.62, .70, .92], mid: [1.12, 1.14, 1.24], bright: [2.3, 2.2, 2.1], nightDeep: [.62, .42, 1.12], nightMid: [.94, .76, 1.14], nightBright: [1.90, 1.62, 1.60], // hushed, it is a white room at dawn, never a grey one
    sun: [1.55, 1.38, 1.15], moon: [1.06, .94, 1.00], absorb: [.004, .003, .002], sunAbsorb: [.004, .004, .004], low: [.44, .42, .54], high: [.58, .60, .64], beam: [.35, .30, .20],
    air: [.026, 1.55, .10], far: [.9, .25, 1.], wall: [.98, 1.00, 1.12], crest: [1.42, 1.33, 1.28], heart: [1.10, .74, .70]}, // far = how much is painted there, how dark its dark quarters are, how pale the medium is. wall and crest = what the far is made of, in shade and in light
  gold: {deep: [.055, .009, .062], mid: [.46, .105, .190], bright: [1.75, .98, .46], nightDeep: [.022, .006, .030], nightMid: [.085, .024, .060], nightBright: [.60, .29, .24],
    sun: [2.6, 1.75, 1.05], moon: [.92, .60, .62], absorb: [.012, .020, .030], sunAbsorb: [.006, .010, .016], low: [.20, .05, .17], high: [.55, .28, .24], beam: [2.0, 1.15, .45],
    air: [.030, 1.15, .14], far: [1., .9, .12], wall: [.52, .13, .34], crest: [1.30, .74, .24], heart: [1.05, .14, .62]},
  violet: {deep: [.005, .002, .021], mid: [.070, .012, .200], bright: [1.25, .46, 1.55], nightDeep: [.004, .002, .018], nightMid: [.026, .006, .080], nightBright: [.34, .12, .62],
    sun: [1.95, 1.45, 2.5], moon: [.62, .48, 1.10], absorb: [.022, .036, .012], sunAbsorb: [.010, .014, .006], low: [.09, .03, .24], high: [.34, .16, .72], beam: [1.7, .7, 2.7],
    air: [.027, 1.1, .16], far: [1., 1.1, 0.], wall: [.30, .10, .50], crest: [.66, .52, 1.30], heart: [1.50, .66, .34]},
}
// The dark is not always blue. A song has one of these four nights: water.dark = 0 blue and jade, 1 plum and ember, 2 ink and
// rose, 3 moss and gold. Each has a dark body, a light of its own on the crests, and a third hue in the depth.
export const DARKS = [MEDIA.night,
  {...MEDIA.night, deep: [.022, .003, .022], mid: [.150, .020, .100], bright: [1.40, .52, .24], nightDeep: [.015, .003, .017], nightMid: [.070, .013, .055], nightBright: [.52, .17, .16],
    sun: [2.15, 1.85, 2.0], moon: [.82, .62, .80], absorb: [.013, .026, .020], low: [.15, .04, .15], high: [.46, .20, .34], beam: [2.1, 1.0, .50], wall: [.24, .05, .21], crest: [.66, .11, .70], heart: [1.60, .44, .07]},
  {...MEDIA.night, deep: [.004, .004, .011], mid: [.036, .032, .060], bright: [1.35, .50, .72], nightDeep: [.003, .003, .009], nightMid: [.022, .019, .040], nightBright: [.34, .24, .36],
    sun: [2.1, 2.0, 2.05], moon: [.70, .68, .76], absorb: [.020, .024, .018], low: [.07, .05, .10], high: [.34, .29, .40], beam: [2.0, 1.15, 1.35], wall: [.085, .075, .125], crest: [.47, .47, .60], heart: [1.40, .24, .42]},
  {...MEDIA.night, deep: [.008, .011, .003], mid: [.066, .076, .014], bright: [1.45, 1.05, .30], nightDeep: [.006, .008, .003], nightMid: [.036, .040, .010], nightBright: [.38, .31, .10],
    sun: [2.1, 2.1, 1.55], moon: [.72, .76, .54], absorb: [.016, .014, .030], low: [.10, .08, .04], high: [.38, .37, .15], beam: [2.1, 1.55, .55], wall: [.13, .15, .035], crest: [.27, .74, .16], heart: [1.55, .62, .07]}]
const NAMES = Object.keys(MEDIA), COUNT = ROWS.length

// light.js puts the real shadows here. Without it nothing is in shade.
const SHADE = `float seaShade(vec3 p,vec3 N){return 1.;}
float seaShadeAir(vec3 p){return 1.;}
vec3 seaLamp(vec3 p,vec3 N){vec3 h=uHeroPos-p; float r2=dot(h,h); return uHeroGlow*max((dot(N,h)/sqrt(r2+1e-4)+.4)/1.4,0.)/(1.+r2*.35);}`

// light.js also swaps this for its own: the light of each medium, and the soft key on the subject.
const KEY = `void seaSet(inout mediump vec3 sun,inout mediump vec3 sky,mediump float lit,vec3 p){sky*=mix(mix(vec3(.36,.38,.60),vec3(.46,.44,.70),uPale),vec3(1.),lit);}
struct Lit{vec3 plain,rich,wet,glow; float ink,sung;}; // see seaLit
Lit seaRim(vec3 N,vec3 V,vec3 p,float thin,float lit){return Lit(vec3(0.),vec3(0.),vec3(0.),vec3(0.),0.,0.);}
float seaStage(vec3 p){return 1.;}
`

export function createWater() {
  const u = {
    uTime: {value: 0},
    uLife: {value: .4},          // the dial after the music has moved it
    uWave: {value: new THREE.Vector4(0, 0, 0, -1)}, // origin, radius of the wave of waking. radius<0 = none
    uWaveFade: {value: 0},       // strength of what the wave leaves behind
    uSun: {value: new THREE.Vector3(.35, .9, .25).normalize()}, // toward the light
    uTable: {value: Array.from({length: COUNT * 4}, () => new THREE.Vector3())}, // the same rows for each pure medium
    uShare: {value: [new THREE.Vector4(1, 0, 0, 0), new THREE.Vector4(1, 0, 0, 0)]}, // how much of each, this side and the other
    uPlane: {value: new THREE.Vector4(0, 1, 0, 0)}, uPlaneOn: {value: 0},
    // The medium at the camera under its older names, for parts that read single colours.
    uSunColor: {value: new THREE.Color()}, uMoonColor: {value: new THREE.Color()},
    uDeep: {value: new THREE.Color()}, uMid: {value: new THREE.Color()}, uShallow: {value: new THREE.Color()},
    uNightDeep: {value: new THREE.Color()}, uNightMid: {value: new THREE.Color()}, uNightShallow: {value: new THREE.Color()},
    uAbsorb: {value: new THREE.Vector3()}, uSunAbsorb: {value: new THREE.Vector3()},
    uHaze: {value: .030}, uPale: {value: 0},    // uPale 0..1: how close to white the open distance is
    uSurfaceY: {value: 16},      // no surface any more, nothing here reads it. Kept so older parts still compile
    uCaustic: {value: null}, uAirMap: {value: null},
    uDawn: {value: 1e4},         // metres round the lead that have come out of the light so far. Only while a page opens is it small
    uHeroPos: {value: new THREE.Vector3()},
    uHeroGlow: {value: new THREE.Color(0, 0, 0)},  // light the lead throws on its surroundings
    uKick: {value: 0}, uLow: {value: 0}, uAir: {value: 0}, uPres: {value: 0}, uSwell: {value: 0},
  }
  // uMedium holds the rows above, for this side of the plane and the other. It is the same for every program and changes once a
  // step, so it goes to the card once a picture as a block (createMedium). Not enumerable: a material made with
  // {...water.uniforms} does not take it, and three.js does not send it once for each program that draws.
  Object.defineProperty(u, "uMedium", {value: {value: Array.from({length: COUNT * 2}, () => new THREE.Vector3())}})
  const glsl = /* glsl */`
#define AIR_IN ${(.5 - 2 / AIR).toFixed(6)}
// Places, times and directions are exact. Colours, shares and what the music says are half as fine (mediump): a phone's card has room for few
// exact numbers at once, and spills the rest to its slow memory. The distance alone waited 100 cycles a dot for it.
uniform highp float uDawn,uTime,uSurfaceY; uniform mediump float uLife,uWaveFade,uHaze,uPale,uPlaneOn,uKick,uLow,uAir,uPres,uSwell;
uniform highp vec4 uWave,uPlane; layout(std140) uniform seaMedium {mediump vec3 uMedium[${COUNT * 2}];}; uniform mediump vec3 uTable[${COUNT * 4}]; uniform mediump vec4 uShare[2];
uniform highp vec3 uSun,uHeroPos; uniform mediump vec3 uSunColor,uMoonColor,uDeep,uMid,uShallow,uNightDeep,uNightMid,uNightShallow,uAbsorb,uSunAbsorb,uHeroGlow;
uniform sampler2D uCaustic;
${ROWS.map((name, i) => `#define M_${name} ${i}`).join("\n")}
#define ROWS ${COUNT}
#define MED(row,side) uMedium[row+(side)*${COUNT}]
int sideOf(vec3 p){return uPlaneOn>0.&&dot(p,uPlane.xyz)+uPlane.w<0.?1:0;}
// Media are never averaged in the distance. Each holds its own quarter of the sky, white by the light, and as its share grows
// it pushes a wide folded front of colour across, so a mix shows two whole colours meeting. Shares of 1 fill everything.
mediump vec4 frontOf(int s,vec3 rd){
  vec4 w=uShare[s]; if(max(max(w.x,w.y),max(w.z,w.w))>.997)return w; // exact until the shares add up to one: before that all four can be too small for half precision
  vec3 q=rd+.30*sin(rd.yzx*2.7+vec3(.4,2.1,4.)+uTime*.011),f=sin(q.zxy*5.3+q.yzx*2.2+uTime*.017); q+=.13*f+.06*sin(q.yzx*13.+f*2.);
  const mat4x3 home=mat4x3(-.62,-.45,-.64, .75,.38,.54, -.70,.10,.70, .62,-.22,-.75);
  w=smoothstep(0.,.08,w)*exp(9.*(w-1.)+5.*(q*home)); /* the front moves in step with the share */ return w/(w.x+w.y+w.z+w.w);
}
mediump vec3 rowOf(int row,mediump vec4 w){return uTable[row]*w.x+uTable[row+ROWS]*w.y+uTable[row+2*ROWS]*w.z+uTable[row+3*ROWS]*w.w;}
mediump float inPale=0.; // how pale the distance was that scatterOf last looked at
vec3 scatterNow(int s,vec3 rd){
  vec4 w=frontOf(s,rd); vec3 look=rowOf(M_far,w); inPale=look.z;
  float toward=dot(rd,uSun),day=smoothstep(0.,.85,uLife),pale=look.z;
  // Slow folds of light and shadow, wide as a hillside, lie across every direction, so any view holds a true dark and a true light.
  vec3 k=rd+.17*sin(rd.zxy*5.3+vec3(1.,3.,5.))+.07*sin(rd.yzx*11.+vec3(2.,0.,4.)); float fold=sin(k.x*4.1+k.y*1.7+1.6*sin(k.y*2.6+.6)+1.3*sin(k.z*3.1+2.)+uTime*.006)*.5+.5; fold=mix(fold,fold*fold*(3.-2.*fold),.5);
  float up=clamp((toward*.5+.5)*.62+(fold-.36)*.46*mix(1.,.72,pale),0.,1.);
  float side=clamp(dot(rd,vec3(.77,-.36,.53)),-1.,1.);      // one flank leans to rose, the other to green
  vec3 mid=mix(rowOf(M_nightMid,w),rowOf(M_mid,w),day)*mix(vec3(1.),mix(vec3(1.25,.72,1.06),mix(vec3(.8,1.08,1.),vec3(.92,1.02,1.),pale),side*.5+.5),1.-.35*pale);
  vec3 c=mix(mix(rowOf(M_nightDeep,w),rowOf(M_deep,w),day),mid,smoothstep(.10,.72,up));
  float hi=smoothstep(.50,1.,up);
  c=mix(c,mix(rowOf(M_nightBright,w),rowOf(M_bright,w),day),hi*mix(hi,1.,pale)*.72);
  c+=mix(vec3(.004,.003,.016),vec3(.020,.004,.034),day)*smoothstep(.45,0.,up)*(1.-pale); // in the shadow: a breath of violet, never dead black
  c*=1.+look.y*.22*sin(rd.x*2.6+1.7*sin(rd.y*2.1+.6))*sin(rd.z*2.9-1.3*rd.y+.9);
  float q=max(toward,0.),s2=q*q,s4=s2*s2;
  return c+mix(rowOf(M_moon,w),rowOf(M_beam,w),day)*(s4*s2*.022+s4*s4*s4*s4*.10);
}
// Everything in the picture stands before this air and asks for it, some of it many times a point. So it is worked out once a picture for every
// direction (createAir): a sphere opened into a square, this side of the plane on the left and the other on the right.
uniform highp sampler2D uAirMap;
mediump vec3 scatterOf(int s,vec3 rd){
  vec3 a=rd/(abs(rd.x)+abs(rd.y)+abs(rd.z)); vec2 e=a.y>=0.?a.xz:(1.-abs(a.zx))*vec2(a.x<0.?-1.:1.,a.z<0.?-1.:1.);
  mediump vec4 c=textureLod(uAirMap,vec2((e.x*AIR_IN+(s==0?.5:1.5))*.5,e.y*AIR_IN+.5),0.); inPale=c.a; return c.rgb;
}
mediump float hazeOf(int s,float L){vec3 a=MED(M_air,s); return 1.-exp(-pow(a.x*L*1.25,a.y));}
// White is rich: it lays a thin veil over what stands in it, dyed by the thing itself, and never more than a part of it, so far
// things keep their form and their colour. A full haze would leave them as blank paper in front of a painted distance.
mediump vec3 through(int s,mediump vec3 col,vec3 rd,float L){
  mediump vec3 air=scatterOf(s,rd),left=exp(-(MED(M_absorb,s)+MED(M_air,s).x*.6)*L); float h=hazeOf(s,L),k=smoothstep(.08,.60,inPale);
  mediump vec3 dye=clamp((col+.03)/(dot(col,vec3(.2126,.7152,.0722))+.03),0.,2.5);
  h*=1.-.62*k; return col*mix(left,vec3(1.-h),k)+air*mix(vec3(1.),.62*mix(vec3(1.),dye,.6),k)*h;
}
// Metres along rd from the camera to the plane between the two media, or -1.
float toPlane(vec3 rd){float a=dot(rd,uPlane.xyz),L=-(dot(cameraPosition,uPlane.xyz)+uPlane.w)/(abs(a)<1e-4?1e-4:a); return uPlaneOn>0.&&L>0.?L:-1.;}
// How much of the distance along rd is the other medium's. Close to the plane its horizon is wide and soft, never a line, and the
// two sides always add up to one as the camera goes through.
mediump float beyondPlane(int s,vec3 rd){
  if(uPlaneOn<=0.)return 0.; float at=dot(cameraPosition,uPlane.xyz)+uPlane.w,h=abs(at),a=dot(rd,uPlane.xyz)*(at<0.?1.:-1.)+.05*sin(rd.x*5.+rd.z*3.)*sin(rd.y*6.-rd.z*4.)*(at<0.?1.:-1.),w=max(.18*exp(-h*h/8.),.001);
  return smoothstep(-w,w,a)*(1.-hazeOf(s,min(h/max(a+w,1e-3),1e5)))*uPlaneOn;
}
mediump vec3 seaScatter(vec3 rd){
  int s=sideOf(cameraPosition); mediump vec3 c=scatterOf(s,rd); mediump float k=beyondPlane(s,rd);
  return k<=0.?c:mix(c,scatterOf(1-s,rd),k);
}
// While a page opens, the world comes out of the light round the lead: what lies further than uDawn is still only light.
float seaDawn(vec3 p){return uDawn>999.?0.:smoothstep(uDawn*.72,uDawn,distance(p,uHeroPos)+.06*uDawn*sin(p.x*.9+2.*sin(p.y*.7))*sin(p.z*.8+p.y*.5));}
mediump vec3 seaFade(mediump vec3 col,vec3 p){return col*exp(-(uAbsorb+uHaze)*distance(p,cameraPosition))*(1.-seaDawn(p));}
mediump vec3 seaFog(mediump vec3 col,vec3 p){
  vec3 d=p-cameraPosition; float L=length(d); d/=max(L,1e-4); int s=sideOf(cameraPosition);
  float X=toPlane(d); if(X>0.&&X<L){col=mix(col,through(1-s,col,d,L-X),uPlaneOn); L=X;}
  mediump float hid=seaDawn(p); return hid<=0.?through(s,col,d,L):mix(through(s,col,d,L),seaScatter(d),hid);
}
mediump vec4 seaGlow(vec3 e){mediump float m=max(e.r,max(e.g,e.b)); return vec4(e*mix(1.,.8,uPale),uPale*m/(m+.30));}
mediump float caustic(vec3 p){
  vec2 q=p.xz-vec2(.389,.278)*p.y; mediump float ripple=MED(M_air,sideOf(p)).z;
  // One net bent by a slow swell, and a second at another scale and turn that brightens and hides it, so no tile repeats.
  vec2 bend=vec2(sin(q.y*.31+uTime*.10),sin(q.x*.27-uTime*.08))*.35;
  float a=texture2D(uCaustic,(q+bend)*.082).r;
  float b=texture2D(uCaustic,mat2(.80,.60,-.60,.80)*q*.033+.37).r;
  mediump float net=a*(.45+.55*b);
  net=max(net-.30,0.)*1.45; net=net*4.2/(net+3.2);                   // soft top: the brightest folds stay near 3
  // Wide slow pools of light and shade, metres across.
  mediump float pool=.5+.25*sin(q.x*.36+1.3*sin(q.y*.21+uTime*.05)+uTime*.11)+.25*sin(q.y*.43-1.1*sin(q.x*.17-uTime*.04)-uTime*.09+2.);
  pool=mix(1.,mix(.42,1.5,smoothstep(.22,.80,pool)),min(.55+.7*ripple,1.));
  return mix(1.,net,min(ripple,1.)*.91*(.45+.55*smoothstep(0.,.7,uLife)))*pool;
}
mediump float wakeAt(vec3 p){
  float d=distance(p,uWave.xyz);
  float behind=uWave.w<0.?0.:smoothstep(uWave.w,uWave.w-3.,d)*uWaveFade;
  return clamp(max(uLife,behind),0.,1.);
}
${SHADE}
${KEY}// The light of a place, before anybody asks for its colour: plain (times the colour), rich (times the colour and its root), wet (as it is), ink for pale edges; and what the song adds over the ink (pulse.js): glow, and sung through the colour.
// All of it changes slowly over a surface, so a body of tiny triangles may ask at their corners.
Lit seaLit(vec3 N,vec3 V,vec3 p,mediump float thin,mediump float ao){
  mediump float wake=mix(uLife,wakeAt(p),.7),day=smoothstep(0.,.9,wake); int s=sideOf(p);
  // Antialiasing reads a normal just outside each triangle, so at the very edge of a shape it may flip.
  // There both sides are averaged, which makes the light continuous and keeps outlines free of sparkle.
  float nv=dot(N,V),edge=.5+.5*smoothstep(0.,.14,abs(nv)),nl=dot(N,uSun);
  mediump float lit=seaShade(p,N);
  // The net falls on what faces the light. Turned away, a form gets only soft light, so undersides stay calm.
  mediump vec3 sun=mix(MED(M_moon,s),MED(M_sun,s),day)*exp(-MED(M_sunAbsorb,s)*16.)*mix(.8,caustic(p),smoothstep(-.25,.30,nl*(edge*2.-1.)))*lit;
  mediump float front=mix(max((.22-nl)/1.22,0.),max((nl+.22)/1.22,0.),edge); front*=1.-exp(-front*6.); // a soft shoulder, so night comes on gently round a form
  mediump float back=mix(max(nl,0.),max(-nl,0.),edge),toward=max(.5-.5*dot(V,uSun),0.);
  mediump float passed=thin*(back*.9+.30)*(.35+1.5*toward*toward)*(.72+.5*(1.-min(abs(nv),1.)));
  float ny=nl*(edge*2.-1.); // the fill comes from where the distance is bright, which is around the light
  mediump vec3 sky=mix(mix(MED(M_nightMid,s)*1.6,MED(M_nightBright,s)*1.5,ny*.5+.5),mix(MED(M_low,s),MED(M_high,s),ny*.5+.5),day);
  seaSet(sun,sky,lit,p); // the hour of this medium, its shade, and who the picture is about: light-keys.js
  mediump vec3 lamp=seaLamp(p,N*(edge*2.-1.))*mix(1.,ao,.6)*(.25+.75*lit); // the lead must not wash out its own shadow
  // Wet sheen: a broad glint of the light and a thin film of sky at grazing angles.
  float shine=max(dot(N,normalize(V+uSun)),0.),graze=1.-clamp(abs(nv),0.,1.); shine*=shine; shine*=shine; shine*=shine; shine*=shine*shine;
  mediump float pale=MED(M_far,s).z,film=graze*graze*graze*.22*edge*(1.-pale);
  mediump vec3 wet=(sun*shine*.16*step(0.,nl)+sky*film)*(.5+.5*thin)*ao;
  Lit o=seaRim(N,V,p,thin,lit); mediump float held=mix(1.,ao,.7); // light that crossed a petal comes out richer
  return Lit(sun*front*mix(1.,ao,.35)+sky*ao+lamp+o.plain*held,sun*passed+o.rich*held,wet+o.wet*held,vec3(0.),pale*graze*graze*edge,0.);
}
mediump vec3 seaDyed(Lit l,mediump vec3 albedo){
  mediump vec3 root=sqrt(max(albedo,0.)),c=albedo*(l.plain+root*l.rich)+l.wet;
  // In a pale medium an edge turns to its own deep tone, as if drawn in coloured ink.
  return c*mix(vec3(1.),mix(vec3(.62,.50,.78),vec3(1.),root),l.ink)+l.glow+albedo*uSunColor*l.sung;
}
mediump vec3 seaLight(mediump vec3 albedo,vec3 N,vec3 V,vec3 p,mediump float thin,mediump float ao){return seaDyed(seaLit(N,V,p,thin,ao),albedo);}
`
  const weights = [[1, 0, 0, 0], [1, 0, 0, 0]], spice = {turn: 0, haze: 1, ripple: 1}, clock = {t: 0}, table = NAMES.map(n => ROWS.map(r => MEDIA[n][r])), darks = [1, 0, 0, 0]
  const plain = t => Array.isArray(t) ? t : NAMES.map(n => t?.[n] ?? 0), lerp = (a, b, k) => a + (b - a) * k
  const tidy = w => { const s = w.reduce((a, b) => a + Math.max(0, b), 0) || 1; return w.map(x => Math.max(0, x) / s) }
  const medium = {night: 1, white: 0, gold: 0, violet: 0, pale: 0, now: {...spice}, next: null, k: 1}
  let from = null, target = null, length = 0
  // The hue lean and the haze of this song, applied to the pure media. Direct light keeps its own colour.
  // Over a song each medium also wanders to a second palette and back: night to jade, violet to crimson, gold to rose, so no song stays navy.
  const WANDER = [-.85, -.32, -.40, .95], DARK_WANDER = [-.85, .22, -.30, -.22], wander = () => .5 - .5 * Math.cos(clock.t * .066 + .9)
  let dark = -1, begun = false
  const night = dt => { // the song's own dark, at once when a run begins and over four seconds after that
    const want = Math.min(DARKS.length - 1, Math.max(0, water.dark ?? 0)), quick = !begun; if (dt > 0) begun = true
    if (dark === want && darks[want] === 1) return
    dark = want; let sum = 0; darks.forEach((w, i) => { const to = i === want ? 1 : 0; darks[i] = quick ? to : w + Math.max(-dt / 4, Math.min(dt / 4, to - w)); sum += darks[i] }); darks.forEach((w, i) => { darks[i] = w / sum })
    ROWS.forEach((r, k) => { table[0][k] = [0, 1, 2].map(c => darks.reduce((a, w, i) => a + w * DARKS[i][r][c], 0)) }); WANDER[0] = darks.reduce((a, w, i) => a + w * DARK_WANDER[i], 0)
  }
  const paint = () => table.forEach((rows, m) => rows.forEach(([x, y, z], r) => {
    const v = u.uTable.value[m * COUNT + r]; v.set(x, y, z)
    if (r < 6 || r > 9 && r < 13 || r === 15) { const lean = spice.turn + WANDER[m] * wander(), c = Math.cos(lean), s = Math.sin(lean) * .57735, o = (1 - c) * (x + y + z) / 3
      v.set(Math.max(0, x * c + o + (z - y) * s), Math.max(0, y * c + o + (x - z) * s), Math.max(0, z * c + o + (y - x) * s)) }
    if (ROWS[r] === "air") { v.x *= spice.haze; v.z *= spice.ripple }
  }))
  // The mean medium, for light on surfaces. Mixing gives back the colour that averaging takes away.
  const fill = side => { const w = weights[side], rich = 1.1 * (1 - w.reduce((a, b) => a + b * b, 0)); u.uShare.value[side].set(...w)
    ROWS.forEach((row, r) => { const v = u.uMedium.value[side * COUNT + r].set(0, 0, 0); w.forEach((k, m) => v.addScaledVector(u.uTable.value[m * COUNT + r], k))
      if (r < 6 || r > 9 && r < 13) { const g = (v.x + v.y + v.z) / 3; v.set(Math.max(0, v.x + (v.x - g) * rich), Math.max(0, v.y + (v.y - g) * rich), Math.max(0, v.z + (v.z - g) * rich)) } }) }
  const singles = ["uDeep", "uMid", "uShallow", "uNightDeep", "uNightMid", "uNightShallow", "uSunColor", "uMoonColor", "uAbsorb", "uSunAbsorb"]
  medium.dark = darks
  const water = {uniforms: u, glsl, shadeStub: SHADE, medium, darks: DARKS.length,
    // Numbers: weights that somebody else has already eased. An object or list: a target this eases toward over some seconds.
    setMedium(a, b, c, d) {
      if (typeof a === "number") { target = null; weights[0] = tidy([a, b, c, d]); medium.k = 1; medium.next = null; return }
      if (medium.next === a) return
      from = {w: [...weights[0]], ...spice}; target = medium.next = a; length = Math.max(b ?? 30, 1e-3); medium.k = 0
    },
    setPlane(n, d, amount, other) { u.uPlane.value.set(n.x, n.y, n.z, d); u.uPlaneOn.value = amount; if (other) weights[1] = tidy(plain(other)) },
    // Called once a step by sea.js, after the parts have moved the camera and the mood.
    stepMedium(dt, eye) {
      if (eye) water.eye = eye
      clock.t += dt
      if (target) {
        medium.k = Math.min(1, medium.k + dt / length); const k = medium.k * medium.k * (3 - 2 * medium.k), to = tidy(plain(target))
        weights[0] = from.w.map((x, i) => lerp(x, to[i], k)); for (const n of ["turn", "haze", "ripple"]) spice[n] = lerp(from[n], target[n] ?? (n === "turn" ? 0 : 1), k)
        if (medium.k >= 1) target = null
      }
      NAMES.forEach((n, i) => { medium[n] = weights[0][i] }); Object.assign(medium.now, spice)
      night(dt); paint(); fill(0); if (u.uPlaneOn.value > 0) fill(1)
      // Near the plane the single colours cross over within two metres, so nothing that reads them jumps.
      const n = u.uPlane.value, M = u.uMedium.value, h = eye ? eye.x * n.x + eye.y * n.y + eye.z * n.z + n.w : 9
      const k = u.uPlaneOn.value > 0 ? Math.min(1, Math.max(0, .5 - h / 4)) * u.uPlaneOn.value : 0
      singles.forEach((name, r) => { const p = M[r], q = M[r + COUNT], v = u[name].value, x = lerp(p.x, q.x, k), y = lerp(p.y, q.y, k), z = lerp(p.z, q.z, k); v.isColor ? v.setRGB(x, y, z) : v.set(x, y, z) })
      u.uHaze.value = lerp(M[13].x, M[13 + COUNT].x, k); medium.pale = u.uPale.value = lerp(M[14].z, M[14 + COUNT].z, k)
    },
  }
  water.stepMedium(0)
  return water
}

// A medium for a song. mood = {warm, bright, wild}, each 0..1. The seed adds a lean nobody chose: a turn of hue, thinner or
// thicker haze, stiller or busier light. Most songs get a clear character with a trace of a second one.
export function mediumFrom(seed, mood = {}) {
  const r = k => { const x = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
  const {warm = .5, bright = .5, wild = .5} = mood, sharp = (x, k) => Math.pow(Math.max(x + (r(k) - .5) * .35, 0), 3) + 1e-4
  const w = [sharp(1.15 - bright * .8 - warm * .35 - wild * .15, 1), sharp(bright * 1.15 - .12 - wild * .2, 2), sharp(warm * .85 + .12 - Math.abs(bright - .5) * .3, 3), sharp(wild + .10 - bright * .45 - warm * .1, 4)]
  const sum = w.reduce((a, b) => a + b, 0), out = {turn: (r(5) - .5) * .7, haze: .8 + .5 * r(6), ripple: .6 + .7 * r(7) * (.4 + .6 * wild)}
  NAMES.forEach((n, i) => { out[n] = w[i] / sum }); return out
}

// The card's copy of uMedium. A program reads its blocks from binding point 0 unless told otherwise, so no program has to be
// told. Call draw once a picture, before anything that uses water.glsl is drawn. Only uMedium: a phone's card keeps loose
// uniforms at hand and fetches a block's from memory, which made the far distance a third dearer when uTable was in too.
export function createMedium(renderer, water) {
  const gl = renderer.getContext(), list = water.uniforms.uMedium.value, data = new Float32Array(list.length * 4) // std140: each place takes four numbers
  let buffer = null
  const draw = () => {
    list.forEach((v, i) => { data[i * 4] = v.x; data[i * 4 + 1] = v.y; data[i * 4 + 2] = v.z })
    gl.bindBuffer(gl.UNIFORM_BUFFER, buffer); gl.bufferData(gl.UNIFORM_BUFFER, data, gl.DYNAMIC_DRAW) // a new store each time: the last picture may still be reading the old one
  }
  const make = () => { buffer = gl.createBuffer(); draw(); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, buffer) }
  make()
  renderer.domElement?.addEventListener("webglcontextrestored", make)
  return {draw, dispose() { renderer.domElement?.removeEventListener("webglcontextrestored", make); gl.deleteBuffer(buffer) }}
}

// The colour of the open medium in every direction, for scatterOf. Two points beyond each edge of the square belong to the other side of the fold, so it can be read softly up to the edge.
const AIR = 96
export function createAir(renderer, water) {
  const target = new THREE.WebGLRenderTarget(AIR * 2, AIR, {type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false}), blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true
  const mat = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {...water.uniforms, uAirMap: {value: blank}}, vertexShader: "void main(){gl_Position=vec4(position.xy*2.,0.,1.);}",
    fragmentShader: water.glsl + `void main(){ vec2 at=gl_FragCoord.xy; int s=at.x<${AIR}.?0:1; at.x-=float(s)*${AIR}.; vec2 e=(at/${AIR}.-.5)/AIR_IN;
  if(abs(e.x)>1.)e=vec2(sign(e.x)*2.-e.x,-e.y); if(abs(e.y)>1.)e=vec2(-e.x,sign(e.y)*2.-e.y);
  vec3 d=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(d.y<0.)d.xz=(1.-abs(d.zx))*vec2(d.x<0.?-1.:1.,d.z<0.?-1.:1.);
  vec3 c=scatterNow(s,normalize(d)); gl_FragColor=vec4(c,inPale); }`})
  water.uniforms.uAirMap.value = target.texture
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat), cam = new THREE.Camera(); quad.frustumCulled = false
  return {
    material: mat, // for sea.js, which has its shader built early
    draw() { const old = renderer.getRenderTarget(); target.scissorTest = true; target.scissor.set(0, 0, water.uniforms.uPlaneOn.value > 0 ? AIR * 2 : AIR, AIR); renderer.setRenderTarget(target); renderer.render(quad, cam); renderer.setRenderTarget(old) },
    dispose() { target.dispose(); blank.dispose(); mat.dispose(); quad.geometry.dispose() },
  }
}

// Real caustics: a sheet of water bends a grid of light onto the floor, and light gathers where the grid folds.
// Drawn once a frame into a small repeating texture whose mean is 1.
export function createCaustics(renderer, water, size = 512) {
  // The sheet measures one intensity. Every ray and surface reads only red, including the blurred copies.
  // A device with just half-float colour buffers may only be able to draw to all four channels.
  const cells = Math.round(size * .44), format = renderer.extensions.has("EXT_color_buffer_float") ? THREE.RedFormat : THREE.RGBAFormat
  const target = new THREE.WebGLRenderTarget(size, size, {type: THREE.HalfFloatType, format, generateMipmaps: true, anisotropy: 4,
    minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false})
  water.uniforms.uCaustic.value = target.texture
  const mat = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: {uTime: water.uniforms.uTime},
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    vertexShader: /* glsl */`varying vec2 from,to; uniform float uTime;
// Whole numbers of waves across the tile, so it repeats without a seam. Short waves run faster, as in water.
vec2 w(vec2 p,vec2 k,float a,float o){return k*a*cos(dot(p,k)*6.2831853+uTime*.62*sqrt(length(k))+o);}
void main(){
  from=position.xy*1.16; // a margin, for light bent in from the next tile
  vec2 p=from,s=w(p,vec2(1.,2.),.0078,0.)+w(p,vec2(-2.,1.),.0070,1.7)+w(p,vec2(3.,-1.),.0046,4.1)+w(p,vec2(-2.,-3.),.0034,2.2)
   +w(p,vec2(4.,3.),.0017,5.3)+w(p,vec2(-4.,4.),.0014,.6)+w(p,vec2(1.,-6.),.0012,3.3)+w(p,vec2(7.,2.),.00075,2.9)+w(p,vec2(-6.,6.),.00055,1.1);
  to=from+s; gl_Position=vec4(to*2.,0.,1.);}`,
    fragmentShader: /* glsl */`varying vec2 from,to;
void main(){vec2 a=dFdx(from),b=dFdy(from); float gain=abs(a.x*b.y-a.y*b.x)*${(size * size).toFixed(1)};
  gl_FragColor=vec4(vec3(min(gain,9.)),1.);}`})
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, cells, cells), mat), cam = new THREE.Camera()
  quad.frustumCulled = false; let last = Infinity
  const again = () => { last = Infinity } // a card that was lost and came back holds an empty picture
  renderer.domElement?.addEventListener("webglcontextrestored", again)
  return {
    // Of one picture to the next the net moves by less than a tenth of its own dots, so every second one is enough: the one in which the
    // light's near picture rests (`busy`: it is drawn now), so that both do not come together. n: the step of the world.
    draw(n, busy = false) {
      if (n >= last && n - last < (busy ? 3 : 2)) return
      const old = renderer.getRenderTarget(); last = Infinity; renderer.setRenderTarget(target); renderer.clear(); renderer.render(quad, cam); renderer.setRenderTarget(old); last = n // only now: it may have been interrupted
    },
    dispose() { renderer.domElement?.removeEventListener("webglcontextrestored", again); target.dispose(); mat.dispose(); quad.geometry.dispose() },
  }
}
