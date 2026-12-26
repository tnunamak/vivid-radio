// THE LEADED SEA. The same place, the same moment, but all of it is a window: many-sided pieces of glass in lead, with the light behind them.
// Like the drawing (ink.js) it is made in the last pass from the finished picture and its depth, so whatever joins the sea has a glass self at once, and
// portal.js opens the frame it runs out of. The two share one rarity: together they come no oftener than the drawing alone did, and by turns.
//
// The song is in the light: on a beat it swells behind the glass and some pieces flare, others each time; loud, the colours deepen; and every PAGE beats, or
// at a release, the window is cut anew from the lead outwards, with the solder still glowing at the edge.
// It reads the depth five times, the picture once and the dive's lens once for each dot; the drawing reads ten times.
import {gateGLSL} from "./portal-gate.js"
import {PAGE, REST, ODDS} from "./ink.js"

// The windows. lead = what holds the pieces, glow = how much light stands behind them, deep = how far their colour is pushed, milk = how much of it is white
export const GLASSES = [
  {name: "glass-own", lead: [.022, .018, .035], glow: 1.05, deep: .45},
  {name: "glass-gold", lead: [.86, .52, .13], glow: .62, deep: .8, rare: 30, odds: .12},
  {name: "glass-milk", lead: [.15, .10, .26], glow: .74, deep: .35, milk: .55, rare: 40, odds: .10},
]
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

export const glassGLSL = /* glsl */`
#define cameraPosition uEyeAt
uniform mat3 uEyeM; uniform vec3 uEyeAt,uLeadCol; uniform vec2 uGlassPx,uGlassTick; uniform vec3 uGlassKind; uniform vec4 uGlassFrom,uGlassPage; uniform float uGlassWorld,uGlassGate,uGlassAll,uGlassBeat,uGlassLoud; uniform vec4 uBall,uHole; uniform sampler2D uShown; uniform vec3 uFallAt; uniform mat3 uFallM; uniform vec2 uFall;
${gateGLSL}
// Some dots leave before these reads and their neighbours do not, so every read says its level itself.
float glassDeep(vec2 w){return uLens.x*uLens.y/(uLens.y-textureLod(depth,w,0.).r*(uLens.y-uLens.x));}
int gshows; int gshowing(){return uBall.w>.5?int(texelFetch(uShown,ivec2(gl_FragCoord.xy),0).a+.5):1;}
vec2 gbent(vec2 w){ if(gshows<2)return w; vec2 k=vec2(uGlassPx.y/uGlassPx.x,1.),q=(w*2.-1.-uBall.xy)*k; if(gshows<3)return q/k*.5+.5; q-=uHole.xy*k; float h=uHole.z,M=h/pow(1.+h*h*h*h,.25),r=min(length(q)/h,1.); return q/M*(1.-.2*r*r*r*r)/k*.5+.5; }
vec3 glassAt(vec2 w,float z){return vec3((gbent(w)*2.-1.)*uView*z,-z);}
float gh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z);}
vec3 gh3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx);}
float gn3(vec3 p){vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Panes are the cells round points strewn through the world: a form cuts them into many-sided pieces that lie on it and stay there when
// the camera moves. site = the middle of the piece, id = its own number, seam = how far the nearest lead is, in pieces.
struct Pane{vec3 site,lean; float id,seam;};
Pane paned(vec3 Q,float size,float cut){
  vec3 x=Q/size,b=floor(x-.5),s1=vec3(0.),s2=vec3(0.); float d1=9.,d2=9.,id=0.;
  for(int i=0;i<8;i++){vec3 c=b+vec3(i&1,(i>>1)&1,i>>2),h=gh3(c+cut*17.),r=c+.5+(h-.5)*.86-x; float q=dot(r,r); if(q<d1){d2=d1;s2=s1;d1=q;s1=r;id=h.x*7.31+h.y;}else if(q<d2){d2=q;s2=r;}}
  vec3 to=normalize(s2-s1+1e-5); return Pane((x+s1)*size,to,fract(id*5.17),dot(.5*(s1+s2),to)); }
// How wide a lead looks depends on how it cuts the form: measured along the form, all are equally wide.
float along(vec3 lean,vec3 n){float k=dot(lean,n); return sqrt(max(1.-k*k,.16));}
vec3 leaded(vec2 v,vec3 c,vec3 halo,float d,vec3 W,float mine){
  vec2 e=uGlassPx*mix(1.7,.85,smoothstep(6.,70.,d));
  float zr=glassDeep(v+vec2(e.x,0.)),zl=glassDeep(v-vec2(e.x,0.)),zu=glassDeep(v+vec2(0.,e.y)),zd=glassDeep(v-vec2(0.,e.y));
  vec3 P=glassAt(v,d),X=abs(zr-d)<abs(d-zl)?glassAt(v+vec2(e.x,0.),zr)-P:P-glassAt(v-vec2(e.x,0.),zl),U=abs(zu-d)<abs(d-zd)?glassAt(v+vec2(0.,e.y),zu)-P:P-glassAt(v-vec2(0.,e.y),zd),n=normalize(cross(X,U)+vec3(0.,0.,1e-9));
  float face=clamp(abs(n.z),.15,1.),solid=1.-smoothstep(150.,190.,d),rough=gshows==2?2.5:1.,line=smoothstep(.016*rough,.05*rough,max(abs(zr+zl-2.*d),abs(zu+zd-2.*d))/d*face)*solid*(1.-.65*mine);
  bool fall=gshows==2,sky=d>170.; float grow=fall?uFall.x*uFall.y:1.,one=min(d,170.)*uView.y*2.*uGlassPx.y*grow;
  vec3 Q=fall?(uFallAt+uFallM*P*uFall.x)*uFall.y:mine>.5?uEyeM*(P-uLead):sky?uEyeM*normalize(P)*170.:W;
  // The next cut runs out from the lead: behind its edge the pieces are new, on it the lead still glows.
  float edge=uGlassPage.w>0.?uGlassPage.w-distance(W,uGlassPage.xyz)+5.*gn3(W*.13):99.,cut=uGlassTick.y-(edge<0.?1.:0.),hot=uGlassPage.w>0.?exp(-abs(edge)*.35):0.;
  // A piece is as large at any distance. Coming nearer it breaks into smaller ones: their leads grow in it and take its colour over, one by one, before its own lead goes.
  float o=log2(one*mix(46.,30.,step(.5,mine))),k=floor(o),soon=1.-smoothstep(.05,.45,o-k),size=exp2(k+1.); Pane p=paned(Q,size,cut+k*3.+3.); float wide=.042+.018*uGlassBeat,aa=one/size*.9,seam;
  vec3 N=(fall?uFallM:uEyeM)*n; p.seam/=along(p.lean,N); float old=wide*(1.-smoothstep(.55,1.,soon)); seam=(1.-smoothstep(old-aa,old+aa,p.seam))*(1.-smoothstep(.8,1.,soon));
  if(soon>0.){Pane q=paned(Q,size*.5,cut+k*3.); q.seam/=along(q.lean,N); float w=wide*smoothstep(0.,.6,soon),a2=aa*2.; seam=max(seam,(1.-smoothstep(w-a2,w+a2,q.seam))*smoothstep(0.,.3,soon)); if(gh(vec3(q.id*91.,k,3.))<soon){p.site=q.site;p.id=q.id;p.seam=q.seam;p.lean=q.lean;}}
  // One piece has one colour: that of the picture at its middle, if the same form is there.
  vec3 back=mine>.5?uLead:-uEyeAt*uEyeM,m=p.site*uEyeM+back; vec2 at=m.xy/max(-m.z,.05)/uView*.5+.5; vec3 hue=c; float same=0.;
  if(!fall&&!sky&&m.z<-.05){at=clamp(at,uGlassPx,1.-uGlassPx); float z=glassDeep(at); same=1.-smoothstep(size*.8,size*2.2,abs(z+m.z)); vec3 h=textureLod(a,at,0.).rgb; h/=dot(h,vec3(.3,.55,.15))+.30; hue=mix(c,h,.86*same);}
  float top=max(hue.r,max(hue.g,hue.b)),low=min(hue.r,min(hue.g,hue.b)),l=clamp(dot(hue,vec3(.3,.55,.15)),0.,1.),own=gh(vec3(p.id*77.,3.,8.)),turn=gh(vec3(p.id*31.,uGlassTick.x,5.));
  vec3 dye=hue/max(top,.04); dye=mix(vec3(dot(dye,vec3(.33))),dye,1.+uGlassKind.y*(.5+.5*uGlassLoud)); dye=clamp(mix(dye,dye.gbr,.16*smoothstep(.72,1.,own)),0.,1.); dye=mix(dye,dye*dye,.55); dye=mix(dye,vec3(1.),uGlassKind.z*(.45+.4*own));
  // Light behind it: every piece a little different, brighter to its middle, with the streaks of blown glass. On the beat some pieces, others each time, flare up.
  float streak=gn3(Q/size*vec3(2.1,.7,2.1)*3.+p.id*40.),lamp=uGlassKind.x*(1.+.45*mine)*(.16+1.18*pow(l,.55))*mix(.72,1.22,own)*(.80+.34*smoothstep(0.,.42,p.seam))*(.86+.28*streak),flare=smoothstep(.66,.72,turn)*uGlassBeat;
  float bevel=(1.-smoothstep(wide,wide+.13,p.seam))*dot(p.lean*uEyeM,normalize(vec3(-.5,.75,.4)));
  vec3 lit=dye*lamp*(1.+.30*uGlassBeat+1.1*flare)+mix(dye,vec3(1.),.5)*(max(bevel,0.)*.34*(.25+l)+.16*flare)+dye*min(dot(halo,vec3(.4)),1.)*.4; lit*=1.+min(bevel,0.)*.45;
  float shut=clamp(max(seam,line),0.,1.)*(fall?smoothstep(.30,.42,uBall.z):1.); vec3 lead=uLeadCol*(.7+.9*max(bevel,0.)+.5*streak)+dye*.10*l+vec3(1.,.72,.36)*hot*.9;
  // Behind the brightest pieces there is more light than a screen has: it bends to the full, and keeps its colour, instead of being cut off as white.
  vec3 out_=mix(lit,lead,shut)+dye*hot*.25; return out_/(1.+max(max(out_.r,max(out_.g,out_.b))-1.,0.)*.5); }
vec3 glassed(vec2 v,vec3 c,vec3 halo,float d,float mine){
  gshows=gshowing(); vec3 P=glassAt(v,d),W=uEyeAt+uEyeM*P; float D=length(P),L=uGlassGate>.5?gateHit(uEyeM*P/D):-1.,way=uGlassFrom.w>0.?(uGlassFrom.w-distance(W,uGlassFrom.xyz)*(.88+.24*gn3(W*.10)))/(.4+uGlassFrom.w*.03):-1.,kk=max(L>=0.&&D>L?1.:0.,smoothstep(0.,1.,way)),m=mix(uGlassWorld,1.-uGlassWorld,kk)*uGlassAll;
  if(m<=0.)return c; vec3 to=leaded(v,c,halo,d,W,mine); float rim=way>0.&&way<1.?4.*way*(1.-way):0.; return mix(mix(c,to,m),uLeadCol,rim*.55*uGlassAll); }
`

export function createGlass(ctx, gate) {
  const {THREE, water, post, camera, renderer} = ctx, V = THREE.Vector3
  const u = {uEyeM: {value: new THREE.Matrix3()}, uEyeAt: {value: new V()}, uLeadCol: {value: new V(.03, .028, .045)}, uGlassPx: {value: new THREE.Vector2()}, uGlassKind: {value: new V(1, .55, 0)}, uGlassTick: {value: new THREE.Vector2()} /* the beat, and how often it has been cut anew */, uGlassFrom: {value: new THREE.Vector4()}, uGlassPage: {value: new THREE.Vector4()},
    uGlassWorld: {value: 0}, uGlassGate: {value: 0}, uGlassAll: {value: 1}, uGlassBeat: {value: 0}, uGlassLoud: {value: .5}, uBall: {value: new THREE.Vector4()}, uHole: {value: new THREE.Vector4()}, uFallAt: {value: new V()}, uFallM: {value: new THREE.Matrix3()}, uFall: {value: new THREE.Vector2(1, 1)}, uShown: {value: null}}
  const made = post.another?.({glsl: glassGLSL, call: "c=glassed(v,c,near,d,own);", uniforms: {...gate.uniforms, ...u}}); if (made) { post.fit((w, h) => u.uGlassPx.value.set(1 / w, 1 / h)); ctx.aside?.(ctx.late, post.scene, [made]) }
  if (made) made.onBeforeRender = () => {
    const f = post.fall; u.uBall.value.w = f ? 1 : 0; u.uShown.value = f?.shown ?? null; if (!f) return
    u.uBall.value.set(f.x, f.y, f.h0, 1); u.uHole.value.set(f.wx, f.wy, f.h1, 0); u.uFallAt.value.setFromMatrixPosition(f.eye.matrixWorld); u.uFallM.value.setFromMatrix4(f.eye.matrixWorld); u.uFall.value.set(1.9 / f.reach, 1e3 * Math.exp(-f.Z)) }
  let beats = null, page = 0
  const glass = {
    uniforms: u, material: made, paper: GLASSES[0], pane: GLASSES[0], world: 0, age: 0, run: 0, pages: 0,
    get on() { return glass.world === 1 || glass.run > 0 },
    get ready() { const p = made && renderer?.properties?.get(made).currentProgram; return !p || p.isReady() },
    // Same gate as ink.wish (shared odds/rest via "drawn"); portal.js asks it once for both and picks the kind.
    wish(into) { const a = water.almanac; if (!made || !a || glass.on || a.songs < 2 || a.ago("drawn") < REST || a.ago("temple") < 1 || a.chance("drawn") > ODDS || into < 14 + 50 * a.chance("drawn at")) return null; return a.pick(GLASSES, "glass") },
    choose(row) { glass.paper = glass.pane = row; u.uLeadCol.value.set(...row.lead); u.uGlassKind.value.set(row.glow, row.deep, row.milk ?? 0) },
    flood(at) { if (glass.run) return; glass.run = 1; u.uGlassFrom.value.set(at.x, at.y, at.z, 1); if (!glass.world) { water.almanac?.note("drawn"); water.almanac?.note("glass"); water.almanac?.note(glass.pane.name) } },
    leapt() { if (glass.run) glass.land(); u.uGlassPage.value.w = 0 },
    land() { glass.world ^= 1; glass.run = glass.age = page = 0; u.uGlassFrom.value.w = 0; if (!glass.world) u.uGlassPage.value.w = 0 },
    step({dt, music, lead}, turned) {
      const heart = water.heart, pulse = heart?.pulse ?? music.hitKick; u.uGlassBeat.value += (Math.max(pulse * .8, music.hitKick) - u.uGlassBeat.value) * Math.min(1, dt * 14); u.uGlassLoud.value += (smooth(.35, .95, music.level) - u.uGlassLoud.value) * Math.min(1, dt * 1.6)
      if (glass.run) { glass.run += dt * (5 + glass.run * .95); u.uGlassFrom.value.w = glass.run; if (glass.run > 420) glass.land() }
      if (glass.world) glass.age += dt
      if (heart && heart.count !== beats) { beats = heart.count; page++; u.uGlassTick.value.x = beats % 1024 }
      const P = u.uGlassPage.value; if (P.w > 0) { P.w += dt * (24 + P.w * .5); if (P.w > 330) P.w = 0 } else if (glass.world && !glass.run && glass.age > 4 && (page >= PAGE || turned && page > 8)) { page = 0; u.uGlassTick.value.y = ++glass.pages; P.set(lead.position.x, lead.position.y, lead.position.z, .5) }
    },
    draw(gated) {
      u.uGlassWorld.value = glass.world; u.uGlassGate.value = gated ? 1 : 0; u.uEyeM.value.setFromMatrix4(camera.matrixWorld); u.uEyeAt.value.setFromMatrixPosition(camera.matrixWorld)
      if (made) post.drawing = gated || glass.on ? made : null
    },
    dispose() { if (made) { if (post.drawing === made) post.drawing = null; made.dispose() } },
  }
  return glass
}
