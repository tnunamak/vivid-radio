// The scene is drawn once into a floating point picture, then turned into screen colour here and nowhere else.
// layers: half-size light (such as sun shafts) other modules draw; each is added before the glow.
import * as THREE from "/vendor/three-160.module.js"
import {createBench} from "./bench.js"

const VERT = "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}"
// The light in the air (motes-shafts.js) laid over a picture. Above nothing it is light: it lifts the colours that are there and adds a little
// of its own, or it lies over the picture as milk, and it has a ceiling. Below nothing it is a shadow in that air, and a cool one: peach in the shade is plum, not brown.
// What it lifts keeps its own hue for the same reason: champagne light would turn a purple form brown.
const SOFT = "vec3 soft(vec3 c){c=max(c,0.); return c/(1.+3.5*max(c.r,max(c.g,c.b)));}"
export const AIR_OVER = SOFT + "\nvec3 airOver(vec3 c,vec3 air,float pale){vec3 beam=soft(air)*(1.-.85*pale); return c*(1.-clamp(-air.g,0.,.85)*vec3(1.,1.04,.58)+4.8*mix(beam.ggg,beam,.3))+.14*beam;}"

// On a phone the last pass lifts both small pictures against the same depth it uses to grade the colour.
const CONTACT = "vec3 contactAt(vec2 v,float z,vec3 c){return texture2D(shade,v).rgb;}"
const SHAFT = `vec3 shaftAt(vec2 v,float z){
 vec2 size=vec2(textureSize(layer,0)),at=v*size-.5,f=fract(at),base=(floor(at)+.5)/size;
 vec3 sum=vec3(0.); float total=0.;
 for(int x=0;x<2;x++) for(int y=0;y<2;y++){vec4 t=texture2D(layer,base+vec2(x,y)/size); float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*(1./(abs(t.a-z)/(z*.04+.03)+1.)+1e-4); sum+=t.rgb*w; total+=w;}
 return sum/total;}`

export function createPost(renderer, width, height, quality) {
  const phone = quality.name === "phone", half = {type: THREE.HalfFloatType, depthBuffer: false}
  // Glow and the opaque sea need only positive light. A renderable format
  // may still lack four samples, so ask once before choosing the scene.
  const packed = phone && renderer.extensions?.has("EXT_color_buffer_float")
  const light = packed ? {format: "RGB", type: "UNSIGNED_INT_10F_11F_11F_REV", internalFormat: "R11F_G11F_B10F", depthBuffer: false} : half
  const gl = packed && renderer.getContext?.()
  const colour = gl && (!quality.samples || gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)?.includes(quality.samples)) ? light : half
  const scene = new THREE.WebGLRenderTarget(width, height, {...colour, depthBuffer: true, samples: quality.samples})
  scene.depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType)
  // Graded light fits in ten bits. Its two remaining alpha bits cannot carry brightness for edge
  // detection, so the phone takes brightness from the filtered RGB, which is the same linear sum.
  const toned = new THREE.WebGLRenderTarget(width, height, phone ? {type: "UNSIGNED_INT_2_10_10_10_REV", internalFormat: "RGB10_A2", depthBuffer: false} : half)
  const mips = []
  for (let i = 0, w = width >> 1, h = height >> 1; i < quality.glowMips && Math.min(w, h) > 8; i++, w >>= 1, h >>= 1)
    mips.push({down: new THREE.WebGLRenderTarget(w, h, light)})
  // On the phone the three smallest sizes make one picture at eighth size. Grading reads the
  // other two directly. A short chain on a small canvas and the longer film chain rise as before.
  const joined = phone && mips.length === 5
  for (const [i, m] of mips.entries()) if (joined ? i === 2 : i < mips.length - 1) m.up = new THREE.WebGLRenderTarget(m.down.width, m.down.height, light)
  const fitted = [] // who else keeps pictures of this size
  const bench = createBench(THREE, renderer)
  const cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false})
  // The first step keeps light in proportion to how far it passes ordinary surfaces, with no cut-off to pop at,
  // so open water stays clear and only real light glows.
  const down = pass(`varying vec2 v; uniform sampler2D a,layer; uniform vec2 px; uniform float first;
${SOFT}
vec3 s(vec2 o){vec3 c=texture2D(a,v+o*px).rgb; if(first<.5)return c;
 c=clamp(c+soft(texture2D(layer,v+o*px).rgb),0.,40.); float m=max(c.r,max(c.g,c.b)); return c*(m*m/(m*m+1.1))/(1.+m*.10);}
void main(){vec3 c=s(vec2(0.))*.25; c+=(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125;
c+=(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625; gl_FragColor=vec4(c,1.);}`,
  {a: {value: null}, layer: {value: null}, px: {value: new THREE.Vector2()}, first: {value: 0}})
  // Four bilinear samples half a texel away give the 1:2:1 tent. The smaller two sizes spread
  // a little further to include the blur they used to pick up on the way back up.
  const up = joined ? pass(`varying vec2 v; uniform sampler2D a,b,c;
vec3 tent(sampler2D t,float r){vec2 e=r/vec2(textureSize(t,0)),f=vec2(e.x,-e.y);
 return .25*(texture2D(t,v+e).rgb+texture2D(t,v-e).rgb+texture2D(t,v+f).rgb+texture2D(t,v-f).rgb);}
void main(){gl_FragColor=vec4(mix(tent(a,.5),mix(tent(b,.72),tent(c,.8),.68),.68),1.);}`,
  {a: {value: mips[2].down.texture}, b: {value: mips[3].down.texture}, c: {value: mips[4].down.texture}}) :
  pass(`varying vec2 v; uniform sampler2D a,b; uniform vec2 px; uniform float mixUp;
vec3 s(vec2 o){return texture2D(b,v+o*px).rgb;}
void main(){vec3 c=s(vec2(0.))*4.+(s(vec2(1.,0.))+s(vec2(-1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))*2.+s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.));
gl_FragColor=vec4(mix(texture2D(a,v).rgb,c/16.,mixUp),1.);}`,
  {a: {value: null}, b: {value: null}, px: {value: new THREE.Vector2()}, mixUp: {value: .62}})
  // uGlow is the wide halo, uTight the narrow one. Light hugs its source: a wide halo any stronger lays fog over the whole picture.
  // uContrast stretches the picture, uApart prints down what lies behind the lead, uRank keeps full colour for the lead and
  // the thing on stage, uStand clears the ground round the lead. 0 turns any of them off. uMood is the song's slow energy, 0 hushed to 1 loud: cooler and softer to warmer and richer.
  const grade = {uExposure: {value: 1.}, uGlow: {value: .07}, uTight: {value: .20}, uSaturation: {value: 1.06}, uContrast: {value: 1}, uApart: {value: 1.3}, uRank: {value: 1}, uStand: {value: 1}, uMood: {value: .5}, uVignette: {value: .35}, uLife: {value: .4}, uPale: {value: 0}} // uPale: a white medium already fills the frame, so halos and overlaid light step back
  const lens = {value: new THREE.Vector3(.05, 220, 7)} // near, far, metres to the lead
  // Seen from the camera, in metres: the lead, the end of its trailing arms, and the thing on stage with its radius.
  const acts = [0, 1].map(() => ({id: null, x: 0, y: 1e4, z: 0, r: 1})), spot = new THREE.Vector3(); acts.t = null
  const seen = {uView: {value: new THREE.Vector2(.83, .47)}, uLead: {value: new THREE.Vector3(0, 0, -7)}, uTail: {value: new THREE.Vector3(0, -5, -7)}, uStage: {value: [0, 1].map(() => new THREE.Vector4(0, 0, 1e4, 1))}, uStaged: {value: new THREE.Vector2()}, uAir: {value: new THREE.Vector3(1, 1, 1)}, uViolet: {value: 0}}
  // What a colour leans to as it loses strength: a little of its medium, never grey.
  const AIR = {night: [.72, 1.02, 1.45], white: [1.04, 1, .97], gold: [1.3, .96, .62], violet: [1.15, .9, 1.5]}
  let clock = null
  const finish = pass(`varying vec2 v; uniform sampler2D a,glow,tight,quarter,layer,shade,side; uniform highp sampler2D depth; uniform vec3 uLens,uLead,uTail,uAir; uniform vec4 uStage[2]; uniform vec2 uView,uStaged;
uniform float uExposure,uGlow,uTight,uSaturation,uVignette,uLife,uPale,uContrast,uApart,uRank,uStand,uMood,uViolet;
const vec3 Y=vec3(.2126,.7152,.0722);
${AIR_OVER}
// The house curve, chosen by eye over Khronos neutral, AgX and a Tony McMapface-like curve on one frame. The strongest channel is compressed and the others follow in ratio, so the hue holds. Very bright
// light opens toward a paler tint of itself, and stops short of white.
// The shoulder climbs slowly for a long way, so a lamp or a bright petal keeps the form inside it.
vec3 reef(vec3 c){float x=min(c.r,min(c.g,c.b)); c-=x<.08?x-6.25*x*x:.04; float p=max(c.r,max(c.g,c.b)); if(p<1e-5)return c; vec3 r=c/p;
 float hot=max(p-.42,0.)/.56,n=p<.42?p:.42+.56*mix(1.-exp(-hot*.82),hot/(hot+1.3),.55),over=max(p-.9,0.),open=.45*over/(over+3.2);
 return n*mix(r,sqrt(r),open);}
${CONTACT}
${phone ? SHAFT : ""}
void main(){
 float d=uLens.x*uLens.y/(uLens.y-texture2D(depth,v).r*(uLens.y-uLens.x));
 vec3 scene=texture2D(a,v).rgb,wide=texture2D(glow,v).rgb,air=${phone ? "shaftAt(v,d)" : "texture2D(layer,v).rgb"};
 vec3 c=airOver(scene*contactAt(v,d,scene),air,uPale);
 vec3 near=texture2D(tight,v).rgb;
 ${joined ? "vec3 qLight=texture2D(quarter,v).rgb; near=mix(near,qLight,.5); wide=mix(qLight,wide,.68);" : ""}
 c+=near*uTight*(1.-.70*uPale)+wide*uGlow*(1.-.85*uPale);
 // Lit walls must not bloom, or white turns to milk; what burns far brighter than any wall must, or it is orange paint and no light.
 c+=uPale*(max(near-1.15,0.)*.42+max(wide-.95,0.)*.34);
 // 0 at the lead and nearer, 1 from about nine times as far. Whatever writes no depth counts as far away.
 float away=(1.-smoothstep(.10,.46,uLens.z/(uLens.z+d)))*uApart;
 // Who may be loud. 1 on the lead and its arms; 1 on the thing on stage; and how far a colour belongs to a large area of the same colour.
 vec3 P=vec3((v*2.-1.)*uView*d,-d),arm=uTail-uLead; float own=1.-smoothstep(1.3,2.8,distance(P,uLead+arm*clamp(dot(P-uLead,arm)/dot(arm,arm),0.,1.)));
 float star=max(uStaged.x*(1.-smoothstep(1.05,1.45,distance(P,uStage[0].xyz)/uStage[0].w)),uStaged.y*(1.-smoothstep(1.05,1.45,distance(P,uStage[1].xyz)/uStage[1].w))),large=1.-smoothstep(.15,.7,distance(c/max(max(c.r,max(c.g,c.b)),1e-4),wide/max(max(wide.r,max(wide.g,wide.b)),1e-4)));
 float keep=mix(1.,mix(mix(mix(.84,.96,away),1.04,star)*(1.-.06*large),1.,own),uRank);
 float day=smoothstep(0.,.8,uLife),l=dot(c,Y),lift=l/(l+.35);
 // Asleep: indigo shadows and pearl light. Awake: ultramarine shadows and gold light.
 c*=mix(mix(vec3(1.10,.96,1.12),vec3(1.02,1.,1.03),lift),mix(vec3(.92,.99,1.08),vec3(1.07,1.01,.93),lift),day);
 // Violet has two families, plum and blue. Distant greens turn to azure there: as strong as before, but no longer a third voice.
 c=mix(c,vec3(c.r*.9,c.g*.58,c.b*1.05+c.g*.36),uViolet*uRank*away*(1.-star)*smoothstep(.0,.25,(c.g-c.r)/max(max(c.g,c.b),1e-4)));
 // The song's slow energy: pearl when hushed, honey when loud.
 c*=mix(vec3(.93,1.,1.13),mix(vec3(1.10,1.,.88),vec3(1.02,1.,1.),(1.-uPale)*smoothstep(.0,.35,(c.b-c.r)/max(max(c.r,c.b),1e-4))),uMood);
 c=max(mix(l*mix(vec3(1.),uAir,.10),c,(uSaturation+.08*day)*keep*mix(mix(1.,1.12,uMood),1.12,own)),0.);
 // A white medium is a white room: whatever is light and leans to blue is paper, rose in the half light and cream in the full. Blue stays in the shade.
 // Only faint tints turn, so a thread of the lead keeps its red and the water seen through it still matches the room, and a truly blue thing stays blue.
 float high=max(max(c.r,max(c.g,c.b)),1e-4),paper=uPale*(1.-.85*star)*(1.-.8*own)*smoothstep(.34,.66,l)*smoothstep(-.22,.06,(c.b-c.r)/high)*(1.-smoothstep(.26,.54,(high-min(c.r,min(c.g,c.b)))/high)); // the lead and the thing on stage are never paper
 c=mix(c,l*mix(vec3(1.10,.965,1.03),vec3(1.09,1.,.87),smoothstep(.40,.85,l+.36*(uMood-.6)))*1.34,paper*.55);
 vec2 q=v-.5; c*=1.-uVignette*(1.-.85*uPale)*smoothstep(.12,.8,dot(q,q)*2.); c*=uExposure;
 // What lies behind the lead is printed down, its lights hardest, so nothing far away outshines the lead.
 c*=1.+(1.-own)*mix(mix(-.22,-.08,away),mix(.38,-.05,smoothstep(.05,.5,l)),star)*(1.-uPale)*uRank; // Dark gold is khaki and dark orange is brown, so warm colours are let off lightly, and the thing on stage almost wholly.
 c*=1.-away*(1.-uPale)*(1.-.75*star)*mix(1.,.42,smoothstep(.1,.6,(c.r-c.b)/max(c.r,1e-4)))*mix(.18,.52+.06*large,smoothstep(.14,.9,l));
 // Whoever looks for the lead must find it in the first half second, also with the colour taken away. So the ground just behind it, out to a few
 // bells round it, sinks a little, the thing on stage too, and the lead comes up. How much has been measured (weigh). What stands before the lead is left alone.
 vec2 mark=uLead.xy/max(-uLead.z,1.),drift=uTail.xy/max(-uTail.z,1.)-mark,gaze=(v*2.-1.)*uView-mark; drift*=min(1.,2.5/max(-uLead.z*length(drift),1e-3)); // half the length of its arms
 float push=uStand*step(uLead.z,-1.)*texture2D(side,vec2(.5)).y,reach=length(gaze-drift*clamp(dot(gaze,drift)/max(dot(drift,drift),1e-6),0.,1.))*max(-uLead.z,1.);
 float ground=push*(1.-smoothstep(1.,4.2,reach))*(1.-own)*smoothstep(-1.5,.5,d+uLead.z),bell=push*(1.-smoothstep(1.,1.6,distance(P,uLead)));
 l=dot(c,Y); c=mix(c,vec3(l),.25*ground)*(1.-.66*ground*smoothstep(.02,.32,l)+.85*bell);
 // A print has range: the picture is stretched about the middle tone of its medium, up to "top", where lights go on unstretched.
 // Half of the stretch acts on each colour by itself, as film dye does, so shade grows richer as it darkens. The other half
 // acts on brightness alone, which holds the hue.
 float mid=mix(.072,.40,uPale),k=1.+uContrast*mix(.42,.80,uPale)*mix(.78,1.14,uMood),top=mix(.9,1.6,uPale);
 c*=pow(1.+pow(max(c.r,max(c.g,c.b))/top,3.),(1.-k)/(3.*k)); float y=max(dot(c,Y),1e-5);
 c=mix(c*pow(y/mid,k-1.),mid*pow(max(c,1e-5)/mid,vec3(k)),.5)*1.12*(1.+.16*(1.-away)*(1.-uPale));
 c*=pow(clamp(y/mid,.05,1.),-.42*(k-1.)*uPale*(1.-own)); // in a white room shade is light too: it keeps the richer dye and gives most of the darkness back
 c=reef(c);
 c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
 gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`,
  {a: {value: scene.texture}, depth: {value: scene.depthTexture}, uLens: lens, ...seen, glow: {value: null}, tight: {value: null}, quarter: {value: joined ? mips[1].down.texture : null}, layer: {value: null}, shade: {value: null}, side: {value: null}, ...grade})
  // How far the lead stands out in the picture that was just shown, in grey: 72 looks at it, 24 on the lead and 48 on the ground round it. x is the gap, y the push
  // the grading gives, 0 to 1. It grows over two seconds while the gap is too small. Where the lead stands out by itself nothing is done, nor where it is a dark shape before
  // a bright ground: to lift it there would hide it. Played over six worlds, 4 minutes: lost in its ground 7 % of the time, where it was 31 %. A rule that also
  // darkened the lead did no better, and went back and forth.
  const sides = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false})); let turn = 0, owed = -1, tonedOrdinary = false // seconds since it last looked. It looks at every third picture: a pass costs a phone 0.15 ms
  const weigh = pass(`uniform sampler2D a,was; uniform highp sampler2D depth; uniform vec3 uLens,uLead; uniform vec2 uView; uniform float uStep,uPale;
void main(){ vec4 o=texture2D(was,vec2(.5)); vec2 g=vec2(0.),b=vec2(0.); if(uStep<0.){gl_FragColor=vec4(0.);return;} // no picture has been shown yet; w says so
 for(int i=0;i<72;i++){ float f=float(i),w=f*2.39996,r=i<24?.9*sqrt((f+.5)/24.):1.2+1.3*(f-23.5)/48.; vec2 at=(uLead.xy+r*vec2(cos(w),sin(w)))/max(-uLead.z,1.)/uView*.5+.5;
  if(at!=clamp(at,0.,1.))continue; float l=dot(texture2D(a,at).rgb,vec3(.299,.587,.114)),past=uLens.x*uLens.y/(uLens.y-texture2D(depth,at).r*(uLens.y-uLens.x))+uLead.z;
  if(i<24){if(abs(past)<1.3)b+=vec2(l,1.);} else if(past>-1.)g+=vec2(l,1.); } // of the lead only what is as near as it, of the ground nothing that stands before it
 if(uStep<=0.||b.y<4.||g.y<12.||uLead.z>-1.){gl_FragColor=o;return;}
 float now=b.x/b.y-g.x/g.y,gap=o.w<.5?now:mix(o.x,now,1.-exp(-uStep/1.5)),bare=gap-mix(.17,.32,uPale)*o.y; // about what the gap would be without the push
 if(isnan(bare)||isinf(bare)){gl_FragColor=vec4(0.);return;} // one broken point of light must not stay in here for the whole visit
 float want=smoothstep(-.24,-.10,bare)*(1.-smoothstep(.24,.36,gap));
 gl_FragColor=vec4(gap,o.y+clamp(want-o.y,-.5*uStep,.5*uStep),0.,1.); }`, {a: {value: toned.texture}, was: {value: null}, depth: {value: scene.depthTexture}, uLens: lens, uLead: seen.uLead, uView: seen.uView, uPale: grade.uPale, uStep: {value: -1}})
  // Samples are averaged before the curve, so an edge between bright and dark is still a stair afterwards. This pass
  // smooths along such edges on the screen colours, then adds the dither. Light ink on dark paper
  // can reach twice white. Store it at half strength in another() and restore it before judging edges.
  const clean = pass(`varying vec2 v; uniform sampler2D a; uniform vec2 px; uniform float uSeed;
uniform float uRange;
vec4 printAt(vec2 p){vec4 s=texture2D(a,p); ${phone ? "s.rgb*=uRange; s.a=dot(s.rgb,vec3(.299,.587,.114));" : ""} return s;}
float L(vec2 o){return printAt(v+o*px).a;}
float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z);}
void main(){vec4 m=printAt(v); vec3 c=m.rgb;
 float nw=L(vec2(-.5,.5)),ne=L(vec2(.5,.5)),sw=L(vec2(-.5,-.5)),se=L(vec2(.5,-.5));
 float lo=min(m.a,min(min(nw,ne),min(sw,se))),hi=max(m.a,max(max(nw,ne),max(sw,se)));
 if(hi-lo>max(.035,hi*.09)){
  vec2 d=vec2((sw+se)-(nw+ne),(nw+sw)-(ne+se)); float small=1./(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03,.008));
  d=clamp(d*small,-6.,6.);
  vec3 A=.5*(printAt(v+d*px*(-1./6.)).rgb+printAt(v+d*px*(1./6.)).rgb),B=A*.5+.25*(printAt(v-d*px*.5).rgb+printAt(v+d*px*.5).rgb);
  float b=dot(B,vec3(.299,.587,.114)); c=b<lo||b>hi?A:B;}
 vec3 g=vec3(gl_FragCoord.xy,uSeed); c+=(vec3(h(g),h(g+57.3),h(g+113.1))+vec3(h(g+171.7),h(g+231.9),h(g+297.1))-1.)/255.; gl_FragColor=vec4(c,1.);}`,
  {a: {value: toned.texture}, uRange: {value: 1}, px: {value: new THREE.Vector2(1 / width, 1 / height)}, uSeed: {value: 0}})
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true
  const clear = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); clear.needsUpdate = true
  const run = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quad, cam) }
  const rise = (i, src, mixUp) => {
    up.uniforms.a.value = mips[i].down.texture; up.uniforms.b.value = src.texture; up.uniforms.mixUp.value = mixUp
    up.uniforms.px.value.set(1 / src.width, 1 / src.height); run(up, mips[i].up); return mips[i].up
  }
  return {
    // Once a picture, from sea.js: where the lead and the thing on stage are, the medium, and the song. Every word but camera and lead may be left out.
    look({near, far, lead, camera, medium, stage, frame}) {
      const see = (v, x, y, z) => v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse), at = see(seen.uLead.value, lead.x, lead.y, lead.z), f = frame?.lead?.forward
      lens.value.set(near, far, Math.min(30, Math.max(3, -at.z)))
      const tan = Math.tan(camera.fov * Math.PI / 360); seen.uView.value.set(tan * camera.aspect, tan)
      if (f) see(seen.uTail.value, lead.x - f.x * 5, lead.y - f.y * 5, lead.z - f.z * 5); else seen.uTail.value.copy(at).x += .01
      // The subject changes at once, its place in the picture's order does not: the old one steps back while the new one comes forward.
      const who = stage && stage.focus !== "lead" ? stage.focus + stage.id : null, t = frame?.t ?? 0, w = seen.uStaged.value, begun = acts.t !== null, ease = begun ? Math.min(1, Math.max(0, t - acts.t) / .9) : 1; owed = begun && owed >= 0 ? Math.min(.1, owed + Math.max(0, t - acts.t)) : -1; acts.t = t
      let on = who === null ? -1 : acts.findIndex(a => a.id === who); if (who !== null && on < 0) { on = w.x <= w.y ? 0 : 1; w.setComponent(on, 0); acts[on].id = who }
      if (on >= 0) { const a = acts[on]; a.x = stage.x; a.y = stage.y; a.z = stage.z; a.r = Math.max(.5, stage.radius) }
      acts.forEach((a, i) => { w.setComponent(i, i === on ? Math.min(1, w.getComponent(i) + ease) : Math.max(0, w.getComponent(i) - ease)); const p = see(spot, a.x, a.y, a.z); seen.uStage.value[i].set(p.x, p.y, p.z, a.r) })
      if (medium) { seen.uViolet.value = medium.violet ?? 0; const c = [0, 0, 0]; let sum = 0; for (const m in AIR) { const w = medium[m] ?? 0; sum += w; AIR[m].forEach((x, i) => { c[i] += w * x }) }
        const y = (c[0] * .2126 + c[1] * .7152 + c[2] * .0722) || 1; if (sum > 0) seen.uAir.value.set(c[0] / y, c[1] / y, c[2] / y) }
      if (frame?.music) { // about five seconds to follow the song, whatever the display's rate, so no beat can flash the picture
        const m = frame.music, x = Math.min(1, Math.max(0, ((m.level ?? .6) - .25 * (m.intimacy ?? 0) - .2) / .65)), goal = x * x * (3 - 2 * x), dt = clock === null ? 1e3 : Math.max(0, frame.t - clock)
        grade.uMood.value += (goal - grade.uMood.value) * (1 - Math.exp(-dt / 5)); clock = frame.t }
    },
    // Every picture that has to be as large as this one is made in fit(use): called at once, and again whenever the size changes.
    fit(use) { fitted.push(use); use(scene.width, scene.height) },
    smooth(job) { bench.add(job) }, // a small picture to be made and blurred before this one is graded (bench.js)
    smoothed() { bench.run() }, // once a picture, when all are asked for and before anything reads them
    resize(w, h) { scene.setSize(w, h); toned.setSize(w, h); tonedOrdinary = false; mips.forEach((m, i) => { for (const t of [m.down, m.up]) t?.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1)) }); clean.uniforms.px.value.set(1 / w, 1 / h); for (const use of fitted) use(w, h) },
    passes: [down, up, finish], gauge: weigh, last: clean, // for sea.js, which has their shaders built early
    scene, grade, layer: null, shade: null, contact: null, // shade: multipliers, or the little depth picture on phone
    contactLift(glsl, uniforms) {
      // A dive looks through a bent window. There the sample can be anywhere in the scene.
      this.contact = {uniforms: {...uniforms, uContactDepth: {value: scene.depthTexture}, uContactScene: {value: scene.texture}}, glsl: glsl + `
uniform highp sampler2D uContactDepth; uniform sampler2D uContactScene;
vec3 contactAt(vec2 v){
 float raw=texture2D(uContactDepth,v).r,z=uContactLens.z*uContactLens.w/(uContactLens.w-raw*(uContactLens.w-uContactLens.z));
 return contactAt(v,z,texture2D(uContactScene,v).rgb);
}`}
      Object.assign(finish.uniforms, uniforms)
      finish.fragmentShader = finish.fragmentShader.replace(CONTACT, glsl)
      finish.needsUpdate = true
    },
    fall: null, drawing: null, // stands in for the last curve while it is set: made with another()
    // The same curve with something more done to the finished colour. call = one line of GLSL that may use v, c, near, d, own and star
    another({glsl, call, uniforms}) { const s = finish.fragmentShader, at = s.lastIndexOf(" gl_FragColor="), main = s.lastIndexOf("void main(){"); return pass(s.slice(0, main) + glsl + s.slice(main, at) + " " + call + (phone ? " c*=.5;" : "") + s.slice(at), {...finish.uniforms, ...uniforms}) },
    draw(frameNumber) {
      const layer = this.layer ?? black
      let src = scene
      down.uniforms.layer.value = layer
      for (let i = 0; i < mips.length; i++) {
        const radius = joined && i === 1 ? 1.625 : 1 // spread the quarter-size light here instead of blurring it again at half size
        down.uniforms.a.value = src.texture; down.uniforms.px.value.set(radius / src.width, radius / src.height); down.uniforms.first.value = i ? 0 : 1
        src = mips[i].down; run(down, src)
      }
      let tight = mips[0].down
      if (joined) { src = mips[2].up; run(up, src) }
      else {
        for (let i = mips.length - 2; i >= 1; i--) src = rise(i, src, .68)
        tight = rise(0, mips[1].down, .5)
      }
      // Ink or a resized empty target cannot teach the gauge; keep the owed time and its last push.
      if (owed < 0 || tonedOrdinary && !this.drawing && owed > 0 && frameNumber % 3 === 0) { weigh.uniforms.uStep.value = owed; weigh.uniforms.was.value = sides[turn].texture; turn ^= 1; run(weigh, sides[turn]); finish.uniforms.side.value = sides[turn].texture; owed = 0 }
      finish.uniforms.glow.value = src.texture; finish.uniforms.tight.value = tight.texture; finish.uniforms.layer.value = layer; finish.uniforms.shade.value = this.shade ?? clear
      if (this.contact) this.contact.uniforms.uContactOn.value = this.shade ? 1 : 0
      clean.uniforms.uRange.value = phone && this.drawing ? 2 : 1
      run(this.drawing ?? finish, toned); tonedOrdinary = !this.drawing; clean.uniforms.uSeed.value = frameNumber % 64; run(clean, null)
    },
    dispose() { bench.dispose(); scene.dispose(); toned.dispose(); mips.forEach(m => { m.down.dispose(); m.up?.dispose() }); for (const t of sides) t.dispose(); for (const m of [down, up, weigh, finish, clean]) m.dispose(); quad.geometry.dispose(); black.dispose(); clear.dispose() },
  }
}
