// A bird is a book: two dark covers for wings, and its pages spread behind them as white feathers that let the light through.
// Thousands fly by themselves in the vertex shader; a few great ones are led by hand, close enough to see the lines on their pages.
import {COMMON, W} from "./night-books-shelves.js"
const WING = `
attribute vec4 aPart; // leaf (-2 the back, -1 a cover, 0.. a page), place along the wing, side, place along the page
varying vec3 vP;varying vec3 vPart;varying vec2 vPage;varying float vD,vGlow,vInk;
// Quick down, slow up: the beat of something heavy.
float beat(float x){x=fract(x);return x<.34?cos(x/.34*3.14159):-cos((x-.34)/.66*3.14159);}
vec3 wing(float x,float leaf,float side,float ph,float glide,float open){
 float a=mix(.16+.62*beat(ph-.10*x),.20,glide);a+=leaf<0.?0.:.045+.050*leaf*(1.-.5*glide)+.05*x*sin(uT*9.+leaf*2.+ph*6.)*(1.-glide*.6);
 a=mix(1.50-.03*max(0.,leaf),a,open);float b=a*(.62+.38*x);return vec3(side*x*cos(b),x*sin(b),0.);}
void place(vec3 pos,vec3 dir,float bank,float size,float ph,float glide,float open){
 vec3 f=normalize(dir),r=normalize(cross(f,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)),n=cross(r,f);vec3 r2=r*cos(bank)+n*sin(bank);n=n*cos(bank)-r*sin(bank);r=r2;
 vec3 q=wing(aPart.y,aPart.x,aPart.z,ph,glide,open);q.y-=.07*beat(ph+.05)*(1.-glide)*open;if(aPart.x<-1.5)q=vec3(position.x,-.02+q.y,0.);
 vP=pos+(r*q.x+n*q.y-f*position.z)*size;vPart=aPart.xyz;vPage=vec2(aPart.y,aPart.w);
 vec4 m=viewMatrix*vec4(vP,1.);vD=-m.z;gl_Position=projectionMatrix*m;}
`
const MANY = `attribute vec4 aSeed;attribute vec3 aHome;
float climb(float T){return mod(aHome.y+2.5+T*(2.0+.4*aSeed.y)+24.*fract(aSeed.x*13.7)*smoothstep(0.,7.,T),76.);}
vec3 path(float T,float t){
 float y=climb(T),stray=step(.86,aSeed.x),s=y/76.;
 float a=6.28318*y/19.+t*.17+(aSeed.y-.5)*.35+stray*(aSeed.w*6.3+t*.2);
 float n1=aSeed.z+fract(aSeed.w*7.3)-1.,n2=fract(aSeed.y*9.1)+fract(aSeed.z*5.7)-1.;
 float R=(3.3+.6*n1)*(1.-.35*s*s)*(1.-.45*stray*aSeed.y);
 vec3 far=vec3(cos(a)*R,y+n2*(1.5+5.*stray),-15.-13.*s*s+sin(a)*R*1.35);
 float back=step(aSeed.z,.20)*smoothstep(.1+.3*aSeed.w,.55+.45*aSeed.w,uRest);
 float p=smoothstep(0.,3.4,T)*(1.-back);vec3 o=aHome;o.x-=sign(o.x)*1.5*smoothstep(0.,.9,T)*(1.-smoothstep(.85,1.,back));
 vec3 q=mix(o,far,p);q.y+=sin(p*3.14159)*(1.+3.*aSeed.y);return q;}
void main(){
 float T=uF-leaves(aHome.z,aHome.y,aSeed.w);
 if(T<=0.){gl_Position=vec4(2.,2.,2.,1.);vP=vec3(0.);vPart=vec3(0.);vPage=vec2(0.);vD=1.;vGlow=0.;vInk=0.;return;}
 vec3 p=path(T,uT),b=path(max(0.,T-.12),uT-.12),c=path(T+.12,uT+.12),dir=c-b+vec3(-sign(aHome.x)*.02,.012,0.),turn=(c-p)-(p-b);
 float y=climb(T),early=smoothstep(0.,2.4,T);
 float size=(.50+.34*aSeed.x*aSeed.x)*smoothstep(0.,.5,T)*mix(1.,smoothstep(0.,4.,y)*(1.-smoothstep(62.,76.,y)),early)*(1.-.35*uRest);
 float glide=smoothstep(.35,.75,sin(uT*.55+aSeed.y*40.)*.5+.5)*smoothstep(1.5,3.,T);
 vInk=aSeed.z;vGlow=.75+.25*aSeed.y;
 place(p,dir,clamp(dot(turn,normalize(cross(dir,vec3(0.,1.,0.))+1e-4))*9.,-.7,.7),size,uT*(1.25+.5*aSeed.x)+aSeed.w*17.,glide,smoothstep(0.,.55,T));}`
const GREAT = `attribute vec3 aPos,aDir;attribute vec4 aHow;attribute vec2 aLook;
void main(){if(aHow.x<=0.){gl_Position=vec4(2.,2.,2.,1.);vP=vec3(0.);vPart=vec3(0.);vPage=vec2(0.);vD=1.;vGlow=0.;vInk=0.;return;}vInk=aLook.x;vGlow=aLook.y;place(aPos,aDir,aHow.w,aHow.x,aHow.y,aHow.z,clamp(aHow.x*2.,0.,1.)*clamp(aLook.y*1.5,0.,1.));}`
const BIRD = `varying vec3 vP,vPart;varying vec2 vPage;varying float vD,vGlow,vInk;
void main(){
 vec3 lamp=lampOn(vP),wave=waveOn(vP),gold=goldOn(vP);vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));vec3 col;
 float up=clamp(n.y*.5+.5,0.,1.),high=smoothstep(8.,60.,vP.y);
 if(vPart.x<-.5){vec3 ink=vInk<.45?vec3(.150,.020,.020):vInk<.6?vec3(.030,.050,.026):vInk<.82?vec3(.020,.036,.090):vec3(.125,.056,.024);
  float a=abs(vPage.y),x=vPage.x,rim=smoothstep(.385,.415,a)+smoothstep(.45,.48,x),frame=max((1.-smoothstep(.004,.012,abs(a-.33)))*step(.09,x)*step(x,.41),(1.-smoothstep(.004,.012,min(abs(x-.41),abs(x-.09))))*step(a,.33))*(1.-smoothstep(.01,.03,fwidth(vPage.y)));
  col=ink*(.45+.55*abs(n.y))*(lamp*.6+wave*.8+gold*.5+vec3(.06,.11,.30))+vec3(1.,.55,.18)*(.30*clamp(rim,0.,1.)+.20*frame)*(lamp*.6+wave+gold*.8+.05);
  if(vPart.x<-1.5)col*=.5;}
 else{float k=vPart.x,x=vPage.x,y=vPage.y;
  // Light comes through paper: deep amber at the root, where many lie on each other, pale gold at the tips and edges.
  float thin=smoothstep(.12,1.,x),lay=smoothstep(0.,.75,y);vec3 paper=mix(vec3(.50,.155,.035),vec3(1.,.66,.33),thin*.75+.25*lay);
  float w=fwidth(y*17.)+1e-4,row=floor(y*17.),l=abs(fract(y*17.)-.5),word=step(.16,hash(vec2(floor(x*26.+row*3.7),row+k*9.)));
  float text=(1.-smoothstep(.20-w,.20+w,l))*word*step(.16,x)*step(x,.88-.25*hash(vec2(row,k)))*step(.10,y)*step(y,.90)*(1.-smoothstep(.35,.9,w));
  col=paper*(.20+.55*thin)*(.42+.58*lay)*vGlow*(.6+.4*abs(n.y))*(1.-.55*text)*(.30+lamp*.45+wave*.75+gold*.85+.45*high);}
 col=mix(col,air(col,vP,vD),.8);gl_FragColor=vec4(col,1.);}`
const PAGE = `attribute vec4 aSeed;varying vec3 vP;varying vec2 vUv;varying float vD,vShow;uniform vec3 uEye;
void main(){vUv=uv;float near=step(aSeed.w,-.5),t=uF-2.2-5.*aSeed.y,fall=(.95+.5*aSeed.z);float y=3.+34.*aSeed.x-mod(t*fall,36.);
 vec3 c=vec3((aSeed.z*2.-1.)*3.4,y,-3.-26.*fract(aSeed.w*3.7));vShow=smoothstep(0.,1.2,t)*smoothstep(.03,1.5,y);
 if(near>.5){float s=uF-6.2;c=uEye+vec3(-.62+.42*sin(s*1.1),3.9-.62*s,-4.3);vShow=smoothstep(0.,.8,s)*smoothstep(.05,1.2,c.y);}
 float a=uT*(1.1+aSeed.z)+aSeed.x*40.,b=uT*.7+aSeed.y*30.;c.x+=.55*sin(a*.8);c.z+=.3*cos(a*.8);
 vec3 r=vec3(cos(b),.45*sin(a),sin(b)*.8),up=normalize(cross(r,vec3(.3*sin(b),cos(a)*.6,1.)));r=normalize(r);
 vec3 nn=cross(r,up);float curl=.42*sin(a*.6+aSeed.y*9.);vP=c+(r*position.x*.52+up*position.y*.74+nn*curl*position.y*position.y*1.6)*.82*vShow;vec4 m=viewMatrix*vec4(vP,1.);vD=-m.z;gl_Position=projectionMatrix*m;}`
const PAPER = `varying vec3 vP;varying vec2 vUv;varying float vD,vShow;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float y=vUv.y*19.,w=fwidth(y)+1e-4,row=floor(y);
 float text=(1.-smoothstep(.2-w,.2+w,abs(fract(y)-.5)))*step(.13,vUv.x)*step(vUv.x,.87-.3*step(.8,hash(vec2(row,2.))))*step(1.5,row)*step(row,17.)*step(.14,hash(vec2(floor(vUv.x*17.+row*.37),row)))*(1.-smoothstep(.35,.9,w));
 vec3 col=vec3(1.,.62,.30)*(.10+.34*abs(n.y))*(1.-.5*text)*(.45+lampOn(vP)*.5+goldOn(vP));gl_FragColor=vec4(air(col,vP,vD),1.);}`
// fine: how many leaves and how many steps along the wing
function book(THREE, leaves, steps) {
  const pos = [], part = [], idx = []
  const strip = (leaf, side, n, at) => { const o = pos.length / 3; for (let i = 0; i <= n; i++) { const [x, z0, z1, place] = at(i / n); pos.push(x, 0, z0, x, 0, z1); part.push(leaf, place, side, leaf < 0 ? z0 : 0, leaf, place, side, leaf < 0 ? z1 : 1) } for (let i = 0; i < n; i++) idx.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2) }
  for (const side of [-1, 1]) {
    strip(-1, side, steps, k => { const x = .02 + .47 * k; return [x, -.42, .42, x] })
    for (let l = 0; l < leaves; l++) { const f = l / (leaves - 1), long = 1 - .30 * f * f, sweep = -.10 + .80 * f
      // A page turns about the back of the book: its tip swings toward the tail.
      strip(l * 4 / leaves, side, steps, k => { const r = .02 + long * k, half = .13 + .11 * k - .07 * k * k * k, c = -.28 + .44 * f; return [r * Math.cos(sweep), c + r * Math.sin(sweep) - half, c + r * Math.sin(sweep) + half, r * Math.cos(sweep)] }) }
  }
  { const o = pos.length / 3; for (const [x, z] of [[-.045, -.44], [.045, -.44], [.045, .44], [-.045, .44]]) { pos.push(x, 0, z); part.push(-2, 0, 1, z) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 4)); g.setIndex(idx); return g
}
// The ways of the great ones: seconds after the release, then a place. Each passes once, slowly, through the upper half.
const WAYS = [
  {ink: .1, size: 1.25, way: [[-3, 3.9, 4.6, -47], [-.6, 2.3, 4.9, -47], [.6, .6, 6.6, -46], [1.8, -1.6, 9.5, -38], [3, .5, 12, -27], [4.3, 2.3, 13, -14], [5.6, 1.2, 13, -3.5], [7, -.5, 13.9, -1.2], [8.6, -2.0, 17, -2.5], [10.5, -1.6, 24, -7], [13, 1.5, 36, -13], [17, 1, 56, -22]]},
  {ink: .7, size: 1.2, way: [[2.6, 3.8, 9, -20], [3.9, 2.2, 11, -16], [5.6, .4, 15, -10], [7.3, -1.8, 18.5, -7], [9, -2.2, 21, -7], [11, -.6, 25, -9], [13, 1.8, 31, -12], [15, 0, 34, -18], [18, 1, 60, -24]]},
  {rest: true, ink: .9, size: 1.3, way: [[0, 2.2, 15, -17], [1.5, 1.2, 10.5, -16], [3, -1, 6, -13.5], [4.4, -2.3, 2.4, -11.6], [5.6, -2.0, .55, -11], [6.5, -1.9, .22, -11], [8, -1.9, .22, -11.1]]},
  {ink: .5, size: 1.15, way: [[3.4, 3.8, 6, -9], [4.8, 2.9, 8, -7.5], [6.6, 2.4, 10.4, -6], [8.4, 1.3, 12.6, -3.6], [10, -.4, 13.2, -2.6], [11.6, -1.7, 13.6, -4], [13.4, -1.4, 15, -9], [16, .8, 20, -16], [20, 0, 34, -22]]}]
export function* createFlock({THREE, scene, u, quality, random}) {
  const owned = [], count = Math.floor(480 + 620 * Math.max(.3, Math.min(1, quality?.detail ?? .6))), make = (geo, vs, fs) => { const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: COMMON + vs, fragmentShader: COMMON + fs, side: THREE.DoubleSide, toneMapped: false}), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = -2; scene.add(mesh); owned.push(geo, mat); return mesh }
  const many = book(THREE, 4, 2), seed = new Float32Array(count * 4), home = new Float32Array(count * 3)
  yield; for (let i = 0; i < count; i++) { home.set([(random() < .5 ? -1 : 1) * (W - .1), 1 + Math.pow(random(), 1.25) * 52, -53 + random() * 55], i * 3); seed.set([random(), random(), random(), random()], i * 4) }
  many.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4)); many.setAttribute("aHome", new THREE.InstancedBufferAttribute(home, 3)); many.instanceCount = count; const mass = make(many, WING + MANY, BIRD)
  yield; const great = book(THREE, 9, 7), N = WAYS.length, at = new Float32Array(N * 3), dir = new Float32Array(N * 3), how = new Float32Array(N * 4), look = new Float32Array(N * 2), attrs = [["aPos", at, 3], ["aDir", dir, 3], ["aHow", how, 4], ["aLook", look, 2]].map(([name, list, n]) => { const a = new THREE.InstancedBufferAttribute(list, n); a.setUsage(THREE.DynamicDrawUsage); great.setAttribute(name, a); return a })
  great.instanceCount = N; const giants = make(great, WING + GREAT, BIRD)
  yield; const sheet = new THREE.PlaneGeometry(1, 1, 1, 5), pages = new THREE.InstancedBufferGeometry(); pages.index = sheet.index; pages.attributes.position = sheet.attributes.position; pages.attributes.uv = sheet.attributes.uv
  const ps = new Float32Array(20 * 4); for (let i = 0; i < 20; i++) ps.set([random(), random(), random(), i ? random() : -1], i * 4); pages.setAttribute("aSeed", new THREE.InstancedBufferAttribute(ps, 4)); pages.instanceCount = 20; const loose = make(pages, PAGE, PAPER)
  yield; const a = [0, 0, 0], b = [0, 0, 0], spline = (way, t, o) => { let i = 0; while (i < way.length - 2 && way[i + 1][0] < t) i++; const p1 = way[i], p2 = way[i + 1], p0 = way[i ? i - 1 : 0], p3 = way[Math.min(way.length - 1, i + 2)], h = p2[0] - p1[0], k = Math.max(0, Math.min(1, (t - p1[0]) / h)), k2 = k * k, k3 = k2 * k
    for (let j = 1; j < 4; j++) { const m1 = (p2[j] - p0[j]) / Math.max(.1, p2[0] - p0[0]) * h, m2 = (p3[j] - p1[j]) / Math.max(.1, p3[0] - p1[0]) * h; o[j - 1] = (2 * k3 - 3 * k2 + 1) * p1[j] + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * p2[j] + (k3 - k2) * m2 } }
  const bank = new Float32Array(N), glide = new Float32Array(N), phase = new Float32Array(N)
  return {
    // first: how far the first book has come out of its shelf before the release, 0..1
    step(dt, F, first, t, rest) {
      mass.visible = loose.visible = F > .4
      for (let i = 0; i < N; i++) { const w = WAYS[i], s = i === 0 && F <= 0 ? -3 + 2.4 * first : i === 0 ? Math.max(F - .6 * Math.exp(-F * 2.2), -.6) : w.rest ? rest * 8 : F, begun = s - w.way[0][0]
        spline(w.way, s, a); spline(w.way, s + .15, b); const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], still = Math.hypot(vx, vy, vz)
        const g = w.rest ? s > 2.6 ? 1 : 0 : Math.sin(t * .62 + i * 2.1) > .1 && F > 2 ? 1 : 0; glide[i] += (g - glide[i]) * Math.min(1, dt * 2.2); phase[i] += dt * (1.02 - .1 * i) * (1 - .55 * glide[i]); bank[i] += (Math.max(-1, Math.min(1, vx * 1.1)) - bank[i]) * Math.min(1, dt * 1.6)
        at[i * 3] = a[0]; at[i * 3 + 1] = a[1]; at[i * 3 + 2] = a[2]
        dir[i * 3] = vx + (i === 0 ? -.05 : 0); dir[i * 3 + 1] = vy * .7 + .02; dir[i * 3 + 2] = vz + (still < .02 ? .05 : 0)
        const open = i === 0 ? Math.max(0, Math.min(1, first * 1.1 - .1)) : Math.max(0, Math.min(1, begun / .8))
        how[i * 4] = open > 0 ? w.size * (.35 + .65 * open) : 0; how[i * 4 + 1] = phase[i]; how[i * 4 + 2] = glide[i]; how[i * 4 + 3] = -bank[i]; look[i * 2] = w.ink; look[i * 2 + 1] = .05 + .95 * open + (i === 0 ? 1.5 * first * Math.max(0, 1 - Math.max(0, F) / 4) : 0) + (w.rest ? 1.3 * rest * rest * open : 0) }
      for (const x of attrs) x.needsUpdate = true
    }, dispose() { sheet.dispose(); for (const x of owned) x.dispose() }}
}
