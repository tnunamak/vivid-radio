// The canyon itself: two walls of shelves, galleries, posts, rails and ladders, the polished street and the sky above. As a place in the sea it is closed: the walls are books on their outer side too,
// a facade of books stands over the gate, a wall of books behind the reader, and dark wood closes the foot, the rim and the corners. uOwn: 1 with its own lens, 0 with the sea's. uPlace: 0 only its walls, 1 its ground and sky too.
import {HER} from "./night-her.js"
// Everything is measured in metres along the street: z runs from the eye (about +8) to the far end at END.
export const W = 4.4, H = 64, END = -54, ROW = 1.05, BAY = 5.25, GALLERY = 6.3, LAMP = [.95, 3.55, -52.5]
export const COMMON = `
uniform float uT,uStir,uF,uOpen,uRest,uLamp,uReach,uKick,uSeed,uFront,uOwn,uPlace,uGate;
const float W=4.4,H=64.,ROW=1.05,BAY=5.25,GAL=6.3; const vec3 LAMP=vec3(.95,3.55,-52.5);
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// When a book leaves: the far end first, then a wave toward us that climbs a little.
float leaves(float z,float h,float r){return .45+.058*(z+54.)+.022*h+1.3*r;}
vec3 lampOn(vec3 p){float d=distance(p,LAMP);return vec3(1.,.50,.16)*uLamp*2.9/(1.+pow(max(d/(5.+9.*uReach),0.),1.75))*(.12+.88*exp(-max(0.,p.y-7.)/13.));}
// The light of the flock runs along the shelves with it, and stays as pale gold from the open roof.
vec3 waveOn(vec3 p){float e=(p.z+54.-uFront)/10.;return vec3(1.,.56,.22)*.55*exp(-e*e)*smoothstep(.6,2.2,uF)*(1.-smoothstep(6.,10.,uF))*(.35+.65*exp(-abs(p.y-9.)/14.));}
vec3 goldOn(vec3 p){return vec3(1.,.56,.20)*uOpen*.58*smoothstep(6.,58.,p.y)*(.45+.55*(1.-smoothstep(-30.,12.,p.z)));}
vec3 air(vec3 col,vec3 p,float d){float f=1.-exp(-d/95.*mix(.07,1.,uOwn));float hi=uOpen*smoothstep(16.,60.,p.y);vec3 a=vec3(.010,.021,.064)*(1.+.5*p.y/H)*(1.-.75*hi)+vec3(.11,.045,.012)*uLamp*exp(-distance(p,LAMP)/9.)+vec3(.150,.066,.014)*hi;return mix(col,a,f);}
`
const WORLD = `varying vec3 vP;varying vec2 vUv;varying float vD;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);
#ifdef USE_INSTANCING
p=modelMatrix*instanceMatrix*vec4(position,1.);
#endif
vP=p.xyz;vec4 m=viewMatrix*p;vD=-m.z;gl_Position=projectionMatrix*m;}`
const WALL = `varying vec3 vP;varying float vD;
vec3 leather(float h){return h<.34?vec3(.185,.030,.026):h<.56?vec3(.050,.078,.032):h<.78?vec3(.020,.040,.088):vec3(.165,.082,.034);}
float band(float x,float c,float w,float a){return (1.-smoothstep(w-a*.2,w+a,abs(x-c)));}
void main(){
 float face=step(17.9,vP.z)+step(vP.z,-53.9),z=mix(vP.z,vP.x*1.7+9.,face),h=vP.y,side=mix(sign(vP.x),1.,face),dv=fwidth(h)+1e-4,dz=fwidth(z)+1e-4;vec3 n=face>.5?vec3(0.,0.,1.):vec3(-side,0.,0.);
 float row=floor(h/ROW),y=h-row*ROW,rs=row*2.+step(0.,side)+uSeed;
 // Books stand in sets: a few volumes of one height and one leather, then the next.
 float s=z/1.45+hash(vec2(rs,3.))*7.,set=floor(s),hs=hash(vec2(set,rs)),ht=hash(vec2(set+9.3,rs+4.));
 float lean=step(.80,ht)*(.10+.14*hs)*(hs<.5?1.:-1.);
 float w=mix(.17,.33,hash(vec2(set,rs+17.))),u=(z-lean*y)/w,c=floor(u),f=fract(u),hb=hash(vec2(c,rs+31.)),du=dz/w;
 float far=smoothstep(.28,.85,du),farSet=smoothstep(.30,.95,dz/1.45);
 float top=ROW*mix(.60+.22*hs+.07*(hb-.5)*(1.-far),.70,farSet);
 vec3 one=leather(fract(ht*3.7+step(.82,hb)*hb*5.))*(.75+.5*hb),many=leather(fract(ht*3.7))*.95,ink=mix(mix(one,many,far),vec3(.098,.058,.050),farSet);
 // Gone: the gaps that the flock leaves. Near, book by book; far off, as a darker tone.
 float go=step(.44,hash(vec2(c,rs+77.)))*step(.30,hs),when=leaves(z,h,hash(vec2(c,rs+5.))),gone=go*smoothstep(0.,.35,uF-when)*(1.-smoothstep(hash(vec2(c,rs+61.))-.04,hash(vec2(c,rs+61.))+.04,uRest*.53-.04));
 float goneFar=.40*smoothstep(0.,1.2,uF-leaves(z,h,.5))*(1.-uRest*.45);gone=mix(gone,goneFar,far);
 float book=(1.-smoothstep(top-dv,top+dv,y))*(1.-gone);
 float round=mix(.30+1.05*pow(max(sin(3.14159*clamp(f,0.,1.)),0.),.7)*(.72+.5*f),.92,far);
 float gilt=step(.55,ht)*(band(y,top-.13,.014,dv)+band(y,top-.19,.008,dv)+band(y,.20,.014,dv))*(1.-.6*far);
 vec3 p=vP,lamp=lampOn(p),wave=waveOn(p),gold=goldOn(p);
 // Grazing light: every post and every gallery throws its long shadow away from the lamp.
 float gone2=max(0.,z-LAMP.z),q=mod(z+54.,BAY),reach=.085*gone2,a1=.05+.012*gone2;float post=smoothstep(reach-a1,reach+a1,q);
 float g=mod(h,GAL),gh=h-g,lift=max(0.,gh-LAMP.y)*.245,led=gh<1.?1.:smoothstep(lift-.25,lift+.25,g);
 float under=smoothstep(0.,1.5,GAL-g);
 vec3 warm=lamp*(.18+.82*post)*(.22+.78*led)*herShade(p,normalize(LAMP-p)),sky=vec3(.090,.165,.420)*(.65+.8*h/H)*(.35+.65*under)*mix(.35,1.,uOwn);
 float deep=smoothstep(top-.02,ROW,y);
 vec3 light=warm+wave*(.4+.6*post)+gold*mix(.6,1.,uOwn)*(.35+1.25*under)*(.6+.4*post)+sky;
 vec3 col=ink*round*light*1.9*book+ink*.10*light*(1.-book)*(1.-deep*.6);
 col+=vec3(1.,.62,.24)*gilt*book*(warm*1.3+wave*1.2+gold*.9+sky*.16)*(.55+.9*uKick*(1.-smoothstep(-40.,-8.,z)));
 // Now and then a book breathes: its covers part a little, and there is light between them.
 float stir=step(.978,hb)*book*(1.-far)*exp(-pow(abs((f-.5)*mix(13.,5.,far)),2.))*(.25+.75*smoothstep(.1,top,y))*smoothstep(.09,.16,y)*(1.-smoothstep(top-.05,top,y))*(.5+.5*sin(uT*.9+hash(vec2(c,rs))*60.));col+=vec3(.62,.25,.055)*stir*(uStir+2.*length(her(p,n)));
 // The board: a long calm line, its edge takes the light.
 float board=(1.-smoothstep(.085-dv,.085+dv,y)),edge=band(y,.075,.012,dv);
 col=mix(col,vec3(.115,.068,.040)*light*1.25,board);col+=vec3(.34,.20,.11)*edge*(light*.9+gold*1.3);
 col+=(ink*book+vec3(.115,.068,.040)*board)*her(p,n)+vec3(1.,.55,.20)*uGate*exp(-distance(p,vec3(0.,3.4,18.))*.16)*(.3+.7*book);
 gl_FragColor=vec4(air(col,p,vD),1.);}`
const WOOD = `varying vec3 vP;varying vec2 vUv;varying float vD;uniform float uKind;
void main(){vec3 p=vP,n=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(n,cameraPosition-vP)<0.)n=-n;
 vec3 l=normalize(LAMP-p);float face=max(0.,dot(n,l)),g=max(0.,n.y);
 vec3 lamp=lampOn(p)*(face*1.5+.05),wave=waveOn(p)*(.30+.5*max(0.,-n.y)),gold=goldOn(p)*(.10+2.2*g+.5*max(0.,-n.z));
 vec3 wood=vec3(.100,.066,.046)*(.85+.3*noise(vec2(p.z*.7+p.x*3.,p.y*.35)));
 vec3 col=wood*(lamp*1.5+wave+gold+vec3(.050,.105,.300)*(.55+.6*p.y/H)*(.45+.55*abs(n.z)))*1.5;
 gl_FragColor=vec4(air(col,p,vD),1.);}`
// Rails and ladders are hair thin: drawn on clear strips, and averaged to a veil in the distance.
const THIN = `varying vec3 vP;varying vec2 vUv;varying float vD;
float line(float x,float w){float a=fwidth(x)+1e-5;return clamp((w-abs(x))/a+.5,0.,1.)*min(1.,2.*w/a+.0);}
void main(){vec3 p=vP;float a;
 if(vUv.y<2.){float y=vUv.y*1.05,z=p.z;float pale=fwidth(z/.42);a=max(line(y-1.,.035),line(y-.12,.018));float q=abs(fract(z/.42)-.5)*.42;a=max(a,mix(line(q,.014)*step(y,1.),.07*step(y,1.),smoothstep(.3,.9,pale)));a=max(a,line(mod(z+54.+BAY*.5,BAY)-BAY*.5,.05)*step(y,1.06));}
 else{vec2 q=vec2(vUv.x,vUv.y-10.);a=max(line(abs(q.x)-.40,.040),line(abs(fract(q.y/.42)-.5)*.42,.026)*step(abs(q.x),.40));}
 if(a<.02)discard;vec3 light=lampOn(p)*.9+waveOn(p)+goldOn(p)*2.2+vec3(.05,.095,.25)*.7;
 gl_FragColor=vec4(air(vec3(.24,.145,.075)*light,p,vD)*a,a);}`
const SKYLIGHT = `
vec3 heaven(vec3 d){
 float up=d.y;vec3 col=mix(vec3(.022,.050,.150),vec3(.006,.014,.052),smoothstep(0.,.55,up))*mix(.25,1.,smoothstep(0.,.16,up));
 // Low behind the reader the lamp warms the air.
 col+=vec3(.62,.245,.045)*uLamp*exp(-max(0.,up-.005)*17.)*.62;
 vec2 q=vec2(d.x*1.25,up-.90);float r=length(q);
 float veil=uOpen<.01?0.:noise(vec2(d.x*9.+uT*.05,up*7.-uT*.16))*.6+noise(vec2(d.x*21.-uT*.04,up*15.-uT*.27))*.4;
 float gate=smoothstep(0.,.42,uOpen)*exp(-r*r*mix(34.,5.2,smoothstep(.1,1.,uOpen)));
 float g=clamp(gate*(.80+.45*veil),0.,1.);col*=1.-.25*uOpen;col=mix(col*(1.-.8*smoothstep(0.,.30,g)),mix(vec3(.34,.110,.014),vec3(1.05,.60,.19),smoothstep(.15,.95,g)),smoothstep(.03,.85,g));col+=vec3(.60,.45,.22)*uOpen*exp(-r*r*30.)*.8;
 return col;}
vec3 stars(vec3 d){vec2 g=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))*64.,i=floor(g),f=fract(g);float k=hash(i+uSeed),s=length(f-.25-.5*vec2(hash(i+3.1),hash(i+7.7)));return vec3(.55,.68,1.)*smoothstep(.05+.11*hash(i+1.7),.0,s)*step(.86,k)*(.12+1.1*pow(max(hash(i+1.7),0.),3.))*(.8+.2*sin(uT*(.5+k)+k*40.))*(1.-.8*uOpen*smoothstep(.2,.8,d.y));}
`
const SKY = SKYLIGHT + `varying vec3 vP;void main(){vec3 d=normalize(vP-cameraPosition);gl_FragColor=vec4((heaven(d)+stars(d)*smoothstep(.03,.12,d.y))*uPlace,uPlace);}`
// The street mirrors: the same walls, softened, the slit of sky, and the lamp as one thin line.
const FLOOR = SKYLIGHT + `uniform vec3 uEye;varying vec3 vP;varying float vD;
void main(){if(uEye.y<0.)discard;vec3 p=vP,v=normalize(p-cameraPosition),r=vec3(v.x,-v.y,v.z);float wob=(noise(p.xz*vec2(1.6,.9))-.5)*.006;r.x+=wob;
 float t=(W-sign(r.x)*p.x)/max(1e-4,abs(r.x)),z=p.z+r.z*t,h=r.y*t;vec3 m;
 if(z<-54.||h>H){m=heaven(normalize(r));}
 else{vec3 q=vec3(sign(r.x)*W,h,z);float b=.5+.5*cos(6.28318*h/ROW),far=smoothstep(8.,50.,t);b=mix(.35+.65*b,.62,far);
  float reach=.085*max(0.,z-LAMP.z),post=smoothstep(reach-.4,reach+.4,mod(z+54.,BAY));
  m=vec3(.105,.060,.048)*b*1.5*(lampOn(q)*(.2+.8*post)+waveOn(q)+goldOn(q)+vec3(.06,.11,.30)*.7);m=air(m,q,t+vD);}
 float fres=.10+.75*pow(max(1.-max(0.,-v.y),0.),4.);
 vec2 tile=vec2(p.x/2.2,p.z/2.2),e=abs(fract(tile)-.5),aw=fwidth(tile);float seam=max(smoothstep(.5-.006-aw.x,.5,e.x)*min(1.,.02/aw.x),smoothstep(.5-.006-aw.y,.5,e.y)*min(1.,.02/aw.y));
 vec3 col=vec3(.0050,.0095,.027)*(1.+.25*(hash(floor(tile+.5))-.5))*(1.-.4*seam)+m*fres;
 // One thin reflection of the lamp, drawn long by the polish.
 vec3 L=LAMP-p;float ax=(r.x/max(.01,-r.z))-(L.x/max(.01,-L.z)),near=exp(-abs(ax)*165.)+.16*exp(-abs(ax)*34.);
 float dist=distance(p.xz,LAMP.xz);col+=vec3(1.,.47,.14)*uLamp*near*(.30*exp(-dist/42.)+.9*exp(-dist/9.))*smoothstep(-54.,-50.,p.z)*herShade(p,normalize(LAMP-p));
 col+=vec3(.50,.20,.055)*uLamp*exp(-dist*dist/46.)*.55*herShade(p,normalize(LAMP-p));
 // The open book that stays below.
 float bd=length((p.xz-vec2(-1.9,-11.))*vec2(.62,.34));col+=vec3(1.,.47,.13)*.26*uRest*uRest*exp(-bd*bd*1.5);
 col+=waveOn(vec3(0.,6.,p.z))*.035+vec3(.10,.06,.028)*uOpen*.16+vec3(.10,.09,.08)*her(p,vec3(0.,1.,0.))+vec3(1.,.55,.20)*uGate*exp(-distance(p.xz,vec2(0.,18.))*.22)*.6;
 gl_FragColor=vec4(air(col,p,vD*.6),1.);}`
export function* createShelves({THREE, scene, u, random}) {
  const owned = [], make = (geo, frag, more = {}) => { const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: WORLD, fragmentShader: COMMON + frag, toneMapped: false, ...more}); owned.push(geo, mat); const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh); return mesh }
  const long = 72, mid = END + long / 2
  let wallMat; for (const s of [-1, 1]) { const wall = make(new THREE.PlaneGeometry(long, H), HER + WALL, {side: THREE.DoubleSide}); wallMat = wall.material; wall.position.set(s * W, H / 2, mid); wall.rotation.y = -s * Math.PI / 2 }
  const face = (w, h, x, y, z) => { const g = new THREE.PlaneGeometry(w, h), m = new THREE.Mesh(g, wallMat); owned.push(g); m.frustumCulled = false; m.position.set(x, y, z); scene.add(m) }
  face(W * 2, H - 12, 0, (H + 12) / 2, END + long); face(W * 2, H, 0, H / 2, END) // over the gate, and behind the reader
  yield; const floor = make(new THREE.PlaneGeometry(W * 2, long), HER + FLOOR); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, mid)
  yield; const dome = make(new THREE.SphereGeometry(300, 32, 20), SKY, {side: THREE.BackSide, depthWrite: false}); dome.renderOrder = 1 // last of all that is solid: only the sky that is seen is drawn
  // Galleries and posts stand out of the wall.
  yield; const box = new THREE.BoxGeometry(1, 1, 1), wood = new THREE.ShaderMaterial({uniforms: u, vertexShader: WORLD, fragmentShader: COMMON + WOOD, toneMapped: false}); owned.push(box, wood)
  const floors = Math.floor((H - 1) / GALLERY), posts = Math.floor(long / BAY) + 1, solid = new THREE.InstancedMesh(box, wood, 2 * (floors * 2 + posts) + 11), m = new THREE.Matrix4(); let n = 0
  const put = (x, y, z, sx, sy, sz) => { m.makeScale(sx, sy, sz).setPosition(x, y, z); solid.setMatrixAt(n++, m) }
  for (const s of [-1, 1]) {
    for (let k = 1; k <= floors; k++) { put(s * (W - .42), k * GALLERY - .07, mid, .84, .14, long); put(s * (W - .15), k * GALLERY - .25, mid, .30, .22, long) }
    for (let k = 0; k < posts; k++) put(s * (W - .17), H / 2, END + k * BAY, .34, H, .26)
  }
  put(0, -.35, mid, W * 2 + .9, .7, long + .9); put(0, 12, END + long, W * 2 + .9, .7, .95) // the foot it stands on, and the lintel over the gate
  for (const s of [-1, 1]) { put(s * W, H + .15, mid, .95, .5, long + .9); put(s * W, H / 2, END + long, .9, H, .9); put(s * W, H / 2, END, .9, H, .9) }
  put(0, H + .15, END + long, W * 2 + .9, .5, .95); put(0, H + .15, END, W * 2 + .9, .5, .95)
  yield; solid.frustumCulled = false; solid.renderOrder = -1; scene.add(solid)
  // Thin things in one piece: uv.y in 0..1 is a rail, from 10 on a ladder.
  const pos = [], uv = [], idx = [], quad = (a, b, c, d, ua, ub, uc, ud) => { const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d); uv.push(...ua, ...ub, ...uc, ...ud); idx.push(i, i + 1, i + 2, i, i + 2, i + 3) }
  for (const s of [-1, 1]) {
    for (let k = 1; k <= floors; k++) { const x = s * (W - .80), y = k * GALLERY; quad([x, y, END], [x, y, END + long], [x, y + 1.15, END + long], [x, y + 1.15, END], [0, 0], [1, 0], [1, 1.1], [0, 1.1]) }
    for (let k = 0; k < 7; k++) { const z = (k < 2 ? [-12, -25][k] : -6 - random() * 40) + s * 3, g = k < 2 ? (s > 0 ? k : 1 - k) : Math.floor(random() * 6), y0 = g * GALLERY, y1 = y0 + GALLERY - .1, a = s * (W - .78), b = s * (W - .12), up = random() * .6 - .3
      quad([a, y0, z - .55], [a, y0, z + .55], [b, y1, z + .55 + up], [b, y1, z - .55 + up], [-.55, 10], [.55, 10], [.55, 10 + GALLERY], [-.55, 10 + GALLERY]) }
  }
  yield; const thin = new THREE.BufferGeometry(); thin.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); thin.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); thin.setIndex(idx)
  make(thin, THIN, {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}).renderOrder = 2
  return {sky: dome, follow(eye) { dome.position.copy(eye.position) }, dispose() { solid.dispose(); for (const x of owned) x.dispose() }}
}
