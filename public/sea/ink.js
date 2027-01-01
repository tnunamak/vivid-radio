// THE DRAWN SEA. The same place, the same moment, but all of it is a drawing: outlines, strokes that lie on the forms, and washes.
// Nothing in the scene knows about it. It is made in the last pass from the finished picture and its depth, so whatever joins the sea has a drawn
// self at once. portal.js opens a frame in which it can be seen; when the lead comes near, on a beat, the ink runs out of the frame over
// everything. Later a frame opens with the colours in it, and they flood back the same way.
//
// The song draws: the pen waits thin and still and a kick thickens the contours in one stroke, a snare closes the hatching instead, the strokes stand
// closer when it is loud, and every PAGE beats, or at a release, the page is wiped and drawn anew from the lead outwards.
import {gateGLSL} from "./portal-gate.js"

// The papers. neg = light ink on a dark ground: there the strokes stand for light, not for shade. wash = how much of the world's own colour stays
export const PAPERS = [
  {name: "ink-own", paper: [.97, .94, .88], pen: [.045, .035, .16], neg: 0, wash: .96},
  {name: "ink-night", paper: [.010, .008, .035], pen: [1, .97, .90], neg: 1, wash: .92},
  {name: "ink-cream", paper: [.965, .945, .895], pen: [.055, .065, .20], neg: 0, wash: .42, rare: 25, odds: .12},
  {name: "ink-blue", paper: [.020, .085, .40], pen: [.93, .97, 1], neg: 1, wash: .22, rare: 40, odds: .08},
  {name: "ink-gold", paper: [.075, .012, .075], pen: [1, .77, .34], neg: 1, wash: .20, rare: 60, odds: .08},
]
export const REST = 5, STAY = 24, LEAST = 12, PAGE = 32, ODDS = .26 // songs between two drawings, seconds in one before the way back opens, and at least when somebody asks for another place, beats to a page, and how many of the songs that may have one do
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const held = x => Number.isFinite(x) ? clamp(x) : 0 // a hit that is no number must not stay in the pen for good
// One stroke of the pen: up in `rise` seconds, then gone. A kick peaks at .58, not 1: in the shader that widens the sampling radius by .55 of it
// (+32 %, so the contours thicken) and the darkness by .30 of it (+17 %, so a light paper does not darken as a whole, and no light jumps).
const pen = (age, amp, rise, fall) => age < 0 || age > .6 ? 0 : amp * (age < rise ? smooth(0, rise, age) : Math.exp(-(age - rise) / fall))

export const inkGLSL = /* glsl */`
#define cameraPosition uEyeAt
uniform mat3 uEyeM; uniform vec3 uEyeAt,uPaper,uPen; uniform vec2 uInkPx,uInkKind; uniform vec4 uInkFrom,uInkPage; uniform float uInkWorld,uInkGate,uInkAll,uInkBeat,uInkLoud,uInkSoak; uniform vec4 uBall,uHole; uniform sampler2D uShown; uniform vec3 uFallAt; uniform mat3 uFallM; uniform vec2 uFall; // uInkFrom = where it runs out from, and how far it has come; uInkPage the same for a new page
${gateGLSL}
float inkDeep(vec2 w){return uLens.x*uLens.y/(uLens.y-texture2D(depth,w).r*(uLens.y-uLens.x));}
// A fall (dive.js) lays places of its own over the picture, in a ball (uBall: middle and radius, on or off) with a window at its end (uHole). Its lens writes
// for each dot what it shows (dive-eye.js), and here each is seen the way that lens bent it. The places all grow by one factor, so what is divided by it
// stands still, and the strokes stay on them as well. uFall = metres there to one here, and that factor.
int shows; int showing(){return uBall.w>.5?int(texelFetch(uShown,ivec2(gl_FragCoord.xy),0).a+.5):1;}
vec2 bent(vec2 w){ if(shows<2)return w; vec2 k=vec2(uInkPx.y/uInkPx.x,1.),q=(w*2.-1.-uBall.xy)*k; if(shows<3)return q/k*.5+.5; q-=uHole.xy*k; float h=uHole.z,M=h/pow(1.+h*h*h*h,.25),r=min(length(q)/h,1.); return q/M*(1.-.2*r*r*r*r)/k*.5+.5; }
vec3 inkAt(vec2 w,float z){return vec3((bent(w)*2.-1.)*uView*z,-z);}
float inkTone(vec2 w){float l=dot(texture2D(a,w).rgb,vec3(.3,.55,.15)); return l/(l+.30);}
float ih(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z);}
float in3(vec3 p){vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(ih(i),ih(i+vec3(1,0,0)),f.x),mix(ih(i+vec3(0,1,0)),ih(i+vec3(1,1,0)),f.x),f.y),mix(mix(ih(i+vec3(0,0,1)),ih(i+vec3(1,0,1)),f.x),mix(ih(i+vec3(0,1,1)),ih(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Strokes are planes through the world, so they lie on the forms and stay there. x = where between them, g = how far x runs from one point of the screen to
// the next on this very form: so they stand as close at any distance and slant. Coming nearer, new ones grow between the old ones, which stay.
float strokes(float x,float g,float dark,float vary){ float e=log2(g*mix(8.5,5.2,uInkLoud)),k=floor(e),y=x*exp2(-k),i=floor(y+.5),young=mod(i,2.),w=dark*(.62+.38*vary)*(1.-young*(e-k)),aa=g*exp2(-k)*1.1; return smoothstep(-aa,aa,w*.5-abs(y-i))*smoothstep(0.,.06,dark); }
vec3 drawn(vec2 v,vec3 c,vec3 halo,float d,vec3 W,float mine){
  vec2 e=uInkPx*mix(1.7,.85,smoothstep(6.,70.,d))*(1.+.55*uInkBeat)*(1.+.25*uInkKind.x); float zr=inkDeep(v+vec2(e.x,0.)),zl=inkDeep(v-vec2(e.x,0.)),zu=inkDeep(v+vec2(0.,e.y)),zd=inkDeep(v-vec2(0.,e.y));
  vec3 P=inkAt(v,d),X=abs(zr-d)<abs(d-zl)?inkAt(v+vec2(e.x,0.),zr)-P:P-inkAt(v-vec2(e.x,0.),zl),U=abs(zu-d)<abs(d-zd)?inkAt(v+vec2(0.,e.y),zu)-P:P-inkAt(v-vec2(0.,e.y),zd),n=normalize(cross(X,U)+vec3(0.,0.,1e-9));
  float face=clamp(abs(n.z),.15,1.),line=smoothstep(.012,.045,max(abs(zr+zl-2.*d),abs(zu+zd-2.*d))/d*face),solid=1.-smoothstep(170.,200.,d),haze=exp(-pow(d/95.,1.4))*solid;
  float t=inkTone(v),neg=uInkKind.x,mark=smoothstep(mix(.10,.035,neg),mix(.30,.15,neg),length(vec2(inkTone(v+vec2(e.x,0.))-inkTone(v-vec2(e.x,0.)),inkTone(v+vec2(0.,e.y))-inkTone(v-vec2(0.,e.y)))));
  float l=dot(c,vec3(.299,.587,.114)),dark=max(clamp(1.-pow(l,.55)*1.25,0.,1.),(1.-face)*.55); dark=mix(dark,smoothstep(.04,.60,sqrt(l)),neg)*(1.+.30*uInkBeat);
  // The new page: in front of its edge the old drawing is wiped away, behind it the lines are wet and heavy.
  float wiped=0.,wet=0.; if(uInkPage.w>0.){float edge=uInkPage.w-distance(W,uInkPage.xyz)+5.*in3(W*.13); wiped=smoothstep(-26.,-14.,edge)*smoothstep(1.,-1.,edge); wet=step(0.,edge)*exp(-max(edge,0.)*.12);} dark=clamp(dark*(1.+.8*wet),0.,1.);
  // g for each of three directions. A form that faces one of them would get bands instead of strokes, so there another takes over.
  float one=d*uView.y*2.*uInkPx.y; bool fall=shows==2; float grow=fall?uFall.x*uFall.y:1.; one*=grow; mat3 turn=fall?uFallM:uEyeM; vec3 Q=fall?(uFallAt+uFallM*P*uFall.x)*uFall.y:mine>.5?uEyeM*(P-uLead):W,xs=turn*X*grow/(e.x/uInkPx.x),us=turn*U*grow/(e.y/uInkPx.y); const vec3 A=vec3(.621,.751,.220),B=vec3(-.716,.461,.563),C=vec3(.100,.350,-.931);
  vec3 g=vec3(length(vec2(dot(A,xs),dot(A,us))),length(vec2(dot(B,xs),dot(B,us))),length(vec2(dot(C,xs),dot(C,us))))/one,fit=smoothstep(.30,.62,g); g=clamp(g,.30,3.)*one;
  float vary=in3(Q*.7),off=1.5*in3(Q*.11)+.35*in3(Q*.6+9.),sa=strokes(dot(Q,A)+off,g.x,dark*.75,vary),sb=strokes(dot(Q,B)+off,g.y,dark*.75,vary),sc=strokes(dot(Q,C)+off,g.z,dark*.75,vary);
  float hatch=mix(mix(sc,sb,fit.y),sa,fit.x),over=mix(sc,sb,fit.x*fit.y)*smoothstep(.42,.85,dark),ink=max(max(line,mark*.75),max(hatch*.82,over*mix(.72,.40,neg))*solid*(fall?smoothstep(.30,.42,uBall.z):1.)); ink*=mix(mix(.55,.85,neg),1.,haze); ink=max(ink,mark*.16*(1.-solid))*(1.-wiped);
  float grain=in3(vec3(v/uInkPx*.4,2.)),top=max(c.r,max(c.g,c.b)),sat=(top-min(c.r,min(c.g,c.b)))/max(top,.05); vec3 hue=c/max(top,.05);
  // The world's own colour, laid on in washes: full in the shade, open in the light, never grey.
  float wash=uInkKind.y*uInkSoak*mix(.66,1.,haze)*smoothstep(.06,.40,sat)*(.80+.30*grain)*(1.-.7*wiped); vec3 dye=mix(hue*hue,hue,.55+.35*l); dye=mix(dye*(.80+.26*t),mix(dye,vec3(1.),.30*l),smoothstep(.15,.6,t));
  // The wash draws back round the jellyfish, as from wax, and its own colour lies deeper: so it stands clear in a sea of its very tone. Measured where it swims, and never wider than a third of the picture.
  if(neg<.5){float z=max(-uLead.z,.5); vec2 arm=(uTail-uLead).xy,at=(v*2.-1.)*uView*z-uLead.xy; float r=distance(at,arm*clamp(dot(at,arm)/max(dot(arm,arm),1e-4),0.,.6))/min(3.4,.34*uView.y*z);
    wash*=1.-.82*exp(-r*r*(.7+.6*vary))*(1.-mine)*smoothstep(z*.8,z*1.3,d); dye=mix(dye,dye*mix(hue*hue,vec3(1.),.35),mine*.8);}
  vec3 page=uPaper*(.965+.05*grain); if(neg<.5)return mix(mix(page,dye,clamp(wash*(.72+.20*uInkLoud),0.,1.)),uPen,clamp(ink*(.86+.25*grain),0.,1.));
  vec3 lit=mix(uPen,mix(hue,vec3(1.),.24+.22*line),clamp(wash,0.,1.)); return page+dye*pow(l,.6)*.46*wash+lit*ink*(.95+.25*grain)*(1.+.3*uInkBeat)+hue*min(dot(halo,vec3(.4)),1.)*.45*wash; }
vec3 inked(vec2 v,vec3 c,vec3 halo,float d,float mine){
  shows=showing(); vec3 P=inkAt(v,d),W=uEyeAt+uEyeM*P; float D=length(P),L=uInkGate>.5?gateHit(uEyeM*P/D):-1.,way=uInkFrom.w>0.?(uInkFrom.w-distance(W,uInkFrom.xyz)*(.88+.24*in3(W*.10)))/(.4+uInkFrom.w*.03):-1.,k=max(L>=0.&&D>L?1.:0.,smoothstep(0.,1.,way)),m=mix(uInkWorld,1.-uInkWorld,k)*uInkAll;
  if(m<=0.)return c; vec3 to=drawn(v,c,halo,d,W,mine); float rim=way>0.&&way<1.?4.*way*(1.-way):0.; return mix(mix(c,to,m),uPen,rim*.55*uInkAll); }
`

export function createInk(ctx, gate) {
  const {THREE, water, post, camera, renderer} = ctx, V = THREE.Vector3
  const u = {uEyeM: {value: new THREE.Matrix3()}, uEyeAt: {value: new V()}, uPaper: {value: new V(1, 1, 1)}, uPen: {value: new V()}, uInkPx: {value: new THREE.Vector2()}, uInkKind: {value: new THREE.Vector2()}, uInkFrom: {value: new THREE.Vector4()}, uInkPage: {value: new THREE.Vector4()},
    uInkWorld: {value: 0}, uInkGate: {value: 0}, uInkAll: {value: 1}, uInkBeat: {value: 0}, uInkLoud: {value: .5}, uInkSoak: {value: 1}, uBall: {value: new THREE.Vector4()}, uHole: {value: new THREE.Vector4()}, uFallAt: {value: new V()}, uFallM: {value: new THREE.Matrix3()}, uFall: {value: new THREE.Vector2(1, 1)}, uShown: {value: null}}
  const made = post.another?.({glsl: inkGLSL, call: "c=inked(v,c,near,d,own);", uniforms: {...gate.uniforms, ...u}}); if (made) { post.fit((w, h) => u.uInkPx.value.set(1 / w, 1 / h)); ctx.aside?.(ctx.late, post.scene, [made]) }
  if (made) made.onBeforeRender = () => { // the last moment before it is drawn: only now does a fall know what stands in its ball
    const f = post.fall; u.uBall.value.w = f ? 1 : 0; u.uShown.value = f?.shown ?? null; if (!f) return
    u.uBall.value.set(f.x, f.y, f.h0, 1); u.uHole.value.set(f.wx, f.wy, f.h1, 0); u.uFallAt.value.setFromMatrixPosition(f.eye.matrixWorld); u.uFallM.value.setFromMatrix4(f.eye.matrixWorld); u.uFall.value.set(1.9 / f.reach, 1e3 * Math.exp(-f.Z)) }
  let beats = null, page = 0, clock = 0, kickAt = -9, kick = 0, snareAt = -9, snare = 0, snareWas = 0, loud = .5, wasRelease = 0, waited = 0
  const ink = {
    uniforms: u, material: made, paper: PAPERS[0], world: 0, age: 0, run: 0, pages: 0, // world: 1 all is drawn. run: how far the change has come (metres), 0 none is on its way
    get on() { return ink.world === 1 || ink.run > 0 },
    get ready() { const p = made && renderer?.properties?.get(made).currentProgram; return !p || p.isReady() },
    // Does this listener's journal want a drawing now, and on which paper?
    // Asked once for each song, some time into it (seconds), so that it does not come at the same moment each time.
    wish(into) { const a = water.almanac; if (!made || !a || ink.on || a.songs < 2 || a.ago("drawn") < REST || a.ago("temple") < 1 || a.chance("drawn") > ODDS || into < 14 + 50 * a.chance("drawn at")) return null; return a.pick(PAPERS, "paper") },
    choose(row) { ink.paper = row; u.uPaper.value.set(...row.paper); u.uPen.value.set(...row.pen); u.uInkKind.value.set(row.neg, row.wash) },
    // It runs out from here over everything: ink over a coloured sea, colour over a drawn one.
    flood(at) { if (ink.run) return; ink.run = 1; u.uInkFrom.value.set(at.x, at.y, at.z, 1); if (!ink.world) { water.almanac?.note("drawn"); water.almanac?.note(ink.paper.name) } },
    leapt() { if (ink.run) ink.land(); u.uInkPage.value.w = 0 }, // another place in the same sea: the drawing goes along, what was running has arrived
    land() { ink.world ^= 1; ink.run = ink.age = page = 0; u.uInkFrom.value.w = 0; if (!ink.world) u.uInkPage.value.w = 0 },
    step({dt, music, lead}, turned) {
      clock += dt; const heart = water.heart, gentle = .3 + .7 * smooth(.2, .8, held(music.level)) // a quiet song is drawn gently, however hard its drums are hit
      // The pen waits for a real kick, at most one every .43 s, and answers it once: up in .05 s, back at rest in .35 s. No drums, no stroke.
      if (!ctx.reduced && music.beat && held(music.hitKick) > .12 && clock - kickAt >= .43) { kickAt = clock; kick = .58 * gentle * (.35 + .65 * held(music.hitKick)) }
      u.uInkBeat.value = pen(clock - kickAt, kick, .05, .09)
      // A snare answers in the hatching: uInkLoud stands the strokes closer, so it rises for a snare and falls again, quicker than a kick.
      // The slow loudness stops at .8 to leave it room; at the top the spacing is what it was, and only for the snare's moment.
      const hit = held(music.hitSnare); if (!ctx.reduced && hit > .35 && hit > snareWas + .1 && clock - snareAt >= .25) { snareAt = clock; snare = .22 * gentle * (.4 + .6 * hit) } snareWas = hit
      loud += (smooth(.35, .95, held(music.level)) * .8 - loud) * Math.min(1, dt * 1.6); u.uInkLoud.value = clamp(loud + pen(clock - snareAt, snare, .03, .06))
      if (ink.run) { ink.run += dt * (5 + ink.run * .95); u.uInkFrom.value.w = ink.run; if (ink.run > 420) ink.land() }
      if (ink.world) ink.age += dt
      const soak = u.uInkSoak; if (ink.on) soak.value += (1 - soak.value) * Math.min(1, dt * .7); else soak.value = .42 // in the frame it is a pale sheet; the colour soaks in when it has run out
      if (heart && heart.count !== beats) { beats = heart.count; page++ }
      // A page turns on the song's big moment when one comes, not only after its count of beats; a count that falls due while the song
      // gathers waits for that moment, but not for ever. music.release is where water.cues land in the song, so it carries them here.
      const release = held(music.release), big = release > .08 && wasRelease <= .08; wasRelease = release
      const P = u.uInkPage.value
      if (P.w > 0) { P.w += dt * (24 + P.w * .5); if (P.w > 330) P.w = 0; waited = 0 }
      else if (ink.world && !ink.run && ink.age > 4) {
        const gathering = held(music.gather) > .15 && !big; if (page >= PAGE && gathering) waited += dt; else waited = 0
        if ((big || turned) && page > 8 || page >= PAGE && !gathering || waited > 3) { page = 0; waited = 0; ink.pages++; P.set(lead.position.x, lead.position.y, lead.position.z, .5) }
      }
    },
    // gated: the frame stands in the picture and shows the other one
    draw(gated) {
      u.uInkWorld.value = ink.world; u.uInkGate.value = gated ? 1 : 0; u.uEyeM.value.setFromMatrix4(camera.matrixWorld); u.uEyeAt.value.setFromMatrixPosition(camera.matrixWorld)
      if (made) post.drawing = gated || ink.on ? made : null
    },
    dispose() { if (made) { if (post.drawing === made) post.drawing = null; made.dispose() } },
  }
  return ink
}
