// The long dark hill of the orrery: path, three lamps, somebody small with a lantern, and the observatory whose copper dome slides apart.
import {share} from "./night-join.js"
import {AIR} from "./night-orrery-kit.js"
import {HER} from "./night-her.js"
import {Numbers, normals} from "./night-pieces.js"
export const DOOR = {x: -19, z: -122}
export const pathX = z => { const k = Math.max(0, (z - DOOR.z) / 122); return DOOR.x + 1.2 + 27 * (1 - Math.exp(-k * 3.1)) + 1.7 * Math.sin(k * 11) * Math.min(1, k * 4) }
export const hillY = (x, z) => {
  const crest = 20 * Math.exp(-(((x + 26) / 150) ** 2)), d = (-z - 133) / (z < -133 ? 90 : 56)
  return crest * Math.exp(-d * d) + .35 * Math.sin(x * .11 + z * .05) + .22 * Math.sin(x * .23 - z * .17)
}
const PLAIN = `varying vec3 vP,vN,vO; void main(){vO=position;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`
const KINDS = `attribute float aKind; varying vec3 vP,vN,vO; varying float vKind; void main(){vO=position;vKind=aKind;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`
// Several simple bodies as one mesh; each keeps a number that says what it is made of.
function* join(THREE, parts) {
  const p = new Numbers(), n = new Numbers(), k = new Numbers(); let some = 0
  for (const [geometry, kind] of parts) { const g = geometry.index ? geometry.toNonIndexed() : geometry; for (const v of g.attributes.position.array) p.push(v); for (const v of g.attributes.normal.array) n.push(v); for (let i = 0; i < g.attributes.position.count; i++) k.push(kind); if (g !== geometry) g.dispose(); geometry.dispose(); if ((some += g.attributes.position.count) > 700) { some = 0; yield "parts" } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); g.setAttribute("normal", new THREE.BufferAttribute(yield* n.array(), 3)); g.setAttribute("aKind", new THREE.BufferAttribute(yield* k.array(), 1)); yield "parts"; return g
}
export function* createHill({THREE, scene, u, detail}) {
  const made = [], lights = Array.from({length: 5}, () => new THREE.Vector4()), hu = {...u, uLights: {value: lights}, uGap: {value: 0}, uShellGap: {value: .65}, uBlink: {value: 1}}
  const mesh = (g, vertexShader, fragmentShader, parent = scene, more = {}) => { const m = new THREE.ShaderMaterial({uniforms: hu, vertexShader, fragmentShader, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...more}), x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = -3; parent.add(x); made.push(g, m); return x }
  // --- the ground ---
  const ground = new THREE.PlaneGeometry(700, 330, Math.round(90 * detail), Math.round(100 * detail)); ground.rotateX(-Math.PI / 2); ground.translate(0, 0, -150)
  { const p = ground.attributes.position; yield "hill"; for (let i = 0; i < p.count; i++) { p.setY(i, hillY(p.getX(i), p.getZ(i))); if (i % 2500 === 2499) yield "hill" } yield* normals(THREE, ground) }
  const groundM=mesh(ground, PLAIN, AIR + HER + `
varying vec3 vP,vN,vO; uniform vec4 uLights[5]; uniform float uLow;
float pathX(float z){float k=max(0.,(z-(${DOOR.z.toFixed(1)}))/122.);return ${(DOOR.x + 1.2).toFixed(1)}+27.*(1.-exp(-k*3.1))+1.7*sin(k*11.)*min(1.,k*4.);}
void main(){vec3 P=nat(vP),V=normalize(nat(cameraPosition)-P),N=normalize(vN);float far=length(nat(cameraPosition)-P),px=fwidth(P.x)+fwidth(P.z)*.3;
 // grass that the night wind lays over in long slow waves
 float wind=noise(vec2(P.x*.050+uT*.10,P.z*.085-uT*.17)),blades=noise(vec2(P.x*1.7,P.z*.55))*(1.-smoothstep(.4,1.5,px)),graze=pow(max(1.-max(dot(N,V),0.),0.),2.5);
 vec3 c=vec3(.0042,.0090,.0270)*(.62+.45*wind+.40*(blades-.3))+vec3(.012,.026,.066)*graze*(.45+.75*wind);
 float off=abs(P.x-pathX(P.z)),wide=.75+.35*noise(P.xz*.7),path=(1.-smoothstep(wide*.6,wide+px,off))*smoothstep(-122.,-119.,P.z);
 c=mix(c,vec3(.020,.030,.060)*(.8+.4*noise(P.xz*2.3)),path*.8);
 vec3 tint=mix(vec3(.34,.33,.27),vec3(.52,.44,.36),path)*(.55+.75*blades);
 for(int i=0;i<5;i++){vec3 l=uLights[i].xyz-P;float d=dot(l,l);c+=tint*vec3(1.,.50,.165)*uLights[i].w*(.25+.75*max(dot(N,l)/sqrt(d),0.))/(1.6+d)*(1.-smoothstep(200.,900.,d));}
 // the open dome warms the brow of the hill about it
 vec3 l=uLamp-P;float d=dot(l,l);c+=vec3(.95,.46,.15)*uOpen*(.045+.05*wind)*exp(-d/900.)*1.6;c+=vec3(.50,.24,.09)*uOpen*graze*.07*exp(-d/5200.);
 c=mix(c,air(vec3(-V.x,.02,-V.z)),smoothstep(70.,420.,far)*.62);
 c+=her(vP,N)*vec3(.55,.48,.42);
 float disc=1.-smoothstep(23.,24.5,length(vP.xz-vec2(0.,-18.))),a=uPlace*mix(disc,1.,uPlace*uPlace)*mix(smoothstep(-.4,1.2,cameraPosition.y-vP.y),1.,uPlace); if(a<.004)discard; gl_FragColor=vec4(c*a,a);}`)
  yield "hill" // --- the observatory ---
  const at = new THREE.Group(); at.position.set(DOOR.x - 1.5, hillY(DOOR.x, -130) + .5, -130); at.rotation.y = .30; scene.add(at)
  const cyl = (a, b, h, y, s = 48) => new THREE.CylinderGeometry(a, b, h, s, 1).translate(0, y, 0), box = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), parts = [[cyl(5.3, 5.5, 5.4, 2.7), 0], [cyl(6.1, 6.3, .7, .35), 0], [cyl(5.75, 5.45, .35, 5.2), 2], [cyl(5.9, 5.9, .30, 5.55), 1]]
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * Math.PI * 2; parts.push([new THREE.BoxGeometry(.5, 5, .35).translate(0, 2.6, 5.42).rotateY(a), 0]) }
  for (const s of [-1, 1]) parts.push([box(0, 5.60, s * 3.4, 15.6, .20, .26), 1], [box(s * 6.6, 5.0, s * 0, .22, 1.3, 6.9), 1]) // the rails the halves run out on
  for (let i = 0; i < 5; i++) parts.push([box(0, 1.15 - i * .28, 6.0 + i * .55, 2.5 + i * .30, .28, .75), 0])
  parts.push([box(-.95, 2.6, 5.62, .28, 3, .5), 0], [box(.95, 2.6, 5.62, .28, 3, .5), 0], [new THREE.TorusGeometry(.95, .17, 6, 16, Math.PI).translate(0, 4.1, 5.66), 0])
  const doorShape = new THREE.Shape(); doorShape.moveTo(-.82, 1.25); doorShape.lineTo(.82, 1.25); doorShape.lineTo(.82, 4.1); doorShape.absarc(0, 4.1, .82, 0, Math.PI, false); parts.push([new THREE.ShapeGeometry(doorShape, 10).translate(0, 0, 5.72), 3])
  const WALL = AIR + HER + `varying vec3 vP,vN,vO; varying float vKind; uniform vec4 uLights[5]; uniform float uGap,uBlink;
void main(){vec3 P=nat(vP),N=normalize(vN),V=normalize(nat(cameraPosition)-P);float up=N.y*.5+.5;
 if(vKind>2.5){float y=(vO.y-1.25)/3.6,a=mix(.8,1.,uPlace);gl_FragColor=vec4(vec3(3.1,1.50,.46)*(.55+.75*exp(-sq((y-.62)/.32))+.10*sin(vO.x*3.+1.))*uBlink*a,a);return;}
 float a=atan(vO.x,vO.z)*5.4,row=floor(vO.y/.52),course=abs(fract(vO.y/.52)-.5),joint=abs(fract(a/1.3+mod(row,2.)*.5)-.5);
 float stone=.72+.5*hash(vec2(row,floor(a/1.3+mod(row,2.)*.5)));stone*=1.-.35*smoothstep(.43,.49,max(course,joint));
 vec3 base=vKind<.5?vec3(.40,.40,.42)*stone:vKind<1.5?vec3(.22,.20,.19):vec3(.34,.32,.33);
 vec3 c=base*(vec3(.018,.036,.092)*(.35+.9*up)+vec3(.012,.028,.075)*sq(1.-max(dot(N,V),0.))*2.);
 for(int i=0;i<5;i++){vec3 l=uLights[i].xyz-P;float d=dot(l,l);c+=base*vec3(1.,.50,.165)*uLights[i].w*max(dot(N,l)/sqrt(d)+.15,0.)/(1.6+d)*.8;}
 vec3 l=uLamp-P;float d=dot(l,l);c+=base*vec3(1.,.50,.17)*uOpen*(max(dot(N,l)/sqrt(d),0.)+.12)*9./(6.+d)*step(5.3,vO.y);c+=her(vP,N)*base;
 if(uPlace<.004)discard; gl_FragColor=vec4(c*uPlace,uPlace);}`
  const house = mesh(yield* join(THREE, parts), KINDS, WALL, at)
  // --- the dome: two halves with a deep cut edge, one mesh; the shader slides them apart ---
  yield "observatory"; const halves = []
  for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(5.55, 40, 22, 0, Math.PI, 0, Math.PI / 2).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2); halves.push([g, s]); halves.push([new THREE.TorusGeometry(5.5, .24, 8, 40, Math.PI).rotateY(Math.PI / 2).translate(s * .2, 0, 0), s * 2]) }
  const dome = mesh(yield* join(THREE, halves), `attribute float aKind; uniform float uGap,uShellGap; varying vec3 vP,vN,vO; varying float vKind;
void main(){vO=position;vKind=aKind;vec3 p=position;p.x+=sign(aKind)*((abs(aKind)>2.5&&abs(aKind)<4.5)?uShellGap:abs(aKind)<2.5?uGap:0.);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`, AIR + HER + `varying vec3 vP,vN,vO; varying float vKind; uniform float uGap,uBlink;
void main(){vec3 P=nat(vP),N=normalize(vN),V=normalize(nat(cameraPosition)-P);bool in_=dot(N,V)<0.;if(in_)N=-N;float a=atan(vO.z,abs(vO.x)),rib=abs(fract(a*24./6.2831853+.25)-.5)*2.,seam=smoothstep(.80,.97,rib),h=vO.y/5.55;
 if(vKind>4.5||vKind<.5){float al2=1.-uOwn;if(al2<.004)discard;vec3 c2;float up2=N.y*.5+.5,fres2=pow(max(1.-max(dot(N,V),0.),0.),2.);
  if(vKind<.5)c2=vec3(.030,.038,.055)*(.5+.5*noise(vO.xz*3.))+vec3(.10,.05,.02)*exp(-dot(vO.xz,vO.xz)*.08); // the disc floor, dark: no pale square in the gate
  else if(vKind<5.5){float th=atan(vO.x,vO.z),dx=abs(fract(th*10./6.2831853)-.5)*6.2831853/10.*5.68;float r2=length(vec2(dx,vO.y-.12));if(abs(length(vO.xz)-5.68)<.025&&r2<.135)discard;c2=mix(vec3(.10,.16,.15),vec3(.24,.20,.13),up2)*(.35+.65*up2)+vec3(1.,.68,.29)*(.06+.20*fres2)+vec3(.50,.20,.06)*exp(-abs(r2-.17)*24.);} // gallery band, brass trim towards her light
  else if(vKind<6.5){float th=atan(vO.x,vO.z),da=atan(sin(th),cos(th));float dx=abs(fract(da*10./6.2831853)-.5)*6.2831853/10.*5.55,dy=vO.y-.12;float r2=length(vec2(dx,dy));c2=vec3(.18,.075,.025)+vec3(1.7,.68,.19)*exp(-r2*r2*135.)*uBlink;} // recessed amber glass
  else if(vKind<7.5){float row2=floor((vO.y+1.)/.24),st2=.65+.55*hash(vec2(row2,floor(a*7.6+mod(row2,2.)*.5)));c2=vec3(.30,.30,.32)*st2*(vec3(.05,.09,.20)*(.3+.7*up2)+vec3(.04,.07,.16)*fres2);} // stone drum
  else if(vKind<8.5)c2=vec3(.16,.19,.24)*(.35+.65*noise(vec2(a*13.,vO.y*2.6)))*(vec3(.04,.07,.16)*(.25+.75*up2)+vec3(.05,.08,.17)*fres2)*mix(.35,1.,smoothstep(-1.,0.,N.y)); // rock, dark underneath
  else if(vKind<9.5)c2=vec3(.34,.33,.31)*(.7+.4*noise(vO.xz*4.))*(vec3(.05,.09,.20)*(.3+.7*up2)+vec3(.05,.08,.16)*fres2); // threshold steps
  else if(vKind<10.5)c2=vec3(.10,.065,.035)+vec3(.95,.40,.095)*(.24+.6*fres2)*(1.-smoothstep(.4,.8,up2)); // deep window frames
  else if(vKind<11.5){float d=.38+.62*max(0.,dot(N,normalize(vec3(-.5,.6,.5))));float grain=1.-smoothstep(1.5,3.14,fwidth(vO.y*40.));c2=vec3(.26,.13,.055)*d*(.78+.17*sin(vO.y*5.+vO.x*.9)+.05*sin(vO.y*40.)*grain)+vec3(.95,.49,.13)*fres2*.7;} // brass telescope and arms
  else if(vKind<12.5)c2=vec3(3.0,1.25,.35)*(.9+.1*sin(uT*.7)); // lamp and lens glow
  else {float d=.22+.78*max(0.,dot(N,normalize(vec3(-.5,.6,.5))));c2=mix(vec3(.17,.30,.48),vec3(.75,.39,.13),fract(vKind*.37))*d*(.85+.15*sin(vO.y*2.4+vO.x*.47))+vec3(.16,.14,.10)*fres2;} // small solid worlds
  c2+=her(vP,N)*vec3(.45,.40,.34);gl_FragColor=vec4(c2*al2,al2);return;}
 float old=noise(vec2(a*9.,vO.y*.7))*.6+noise(vec2(a*31.,vO.y*.35))*.4;vec3 copper=mix(vec3(.46,.22,.12),vec3(.20,.34,.34),smoothstep(.35,.7,old));
 N=normalize(N+vec3(-sin(a)*sign(vO.x),0.,cos(a))*seam*(fract(a*3.8197+.25)>.5?.5:-.5));
 vec3 r=reflect(-V,N),l=uLamp-P;float d2=dot(l,l),q=dot(N,l)/sqrt(d2);
 vec3 c=copper*(vec3(.030,.055,.135)*(.25+.75*max(N.y,0.))+vec3(.05,.095,.22)*pow(max(1.-max(dot(N,V),0.),0.),3.)*1.4+vec3(.03,.055,.13)*smoothstep(.2,.9,r.y));
 c*=1.-.45*seam*(1.-smoothstep(.0,.3,fwidth(a*3.8)));
 float warm=min(1.,max(uOpen+uGap*.12,abs(vKind)>2.5||vKind<.5?1.-uOwn:0.));
 if(in_)c=vec3(.95,.44,.14)*(.30+.9*max(q,0.))*warm*1.15*(.7+.3*rib)*mix(1.,.45,h);
 else c+=copper*vec3(1.,.5,.2)*uOpen*.10*sq(1.-max(dot(N,V),0.));
 if(abs(abs(vKind)-2.)<.5||abs(abs(vKind)-4.)<.5){c=vec3(.10,.07,.05)*(vec3(.05,.09,.2)+.02)+vec3(1.,.56,.20)*warm*(.16+1.5*max(-sign(vO.x)*normalize(vN).x,0.))*uBlink;} // cut edge: the tori only, never the shell halves
 if(abs(vKind)>2.5&&abs(vKind)<3.5&&!in_){float pa=a*24./6.2831853;vec2 cell=vec2(fract(pa),fract(h*7.)),edge=min(cell,1.-cell);float seamLine=1.-smoothstep(.015,.055,min(edge.x,edge.y));
  float rivet=exp(-sq((min(min(length(cell-vec2(.11,.11)),length(cell-vec2(.89,.11))),min(length(cell-vec2(.11,.89)),length(cell-vec2(.89,.89))))-.045)/.028));
  float plateHash=hash(vec2(floor(pa),floor(h*7.)));vec3 plate=mix(vec3(.18,.34,.30),vec3(.44,.25,.13),plateHash*.75)*(.55+.65*old);
  float fres=pow(max(1.-max(dot(N,V),0.),0.),2.);float key=.3+.7*max(dot(N,normalize(vec3(-.7,.38,.48))),0.);float detail=1.-smoothstep(.22,.72,max(fwidth(pa),fwidth(h*7.)));vec3 lit=plate*(vec3(.09,.13,.20)*(.25+.75*max(N.y,0.))+.20*key)+vec3(1.,.68,.29)*(.26*fres*(.35+.65*max(N.y,0.))+.17*seamLine*detail*(.4+.6*fres)+.12*rivet*detail);
  c=mix(c,lit,.93);c+=her(vP,N)*plate*1.5;} // riveted copper plates gone green, brass ribs and edges towards her light
 c+=her(vP,N)*copper; float al=abs(vKind)>2.5||vKind<.5?1.-uOwn:abs(vKind)>1.5?mix(.8,1.,uPlace):uPlace; if(al<.004)discard; gl_FragColor=vec4(c*al,al);}`, at, {side: THREE.DoubleSide}); dome.position.y = 5.7
  // the same dome as large as a hill, round the whole place: its slit is the gate, and it slides apart and is gone as she comes in. Kinds 3 and 4, and 0 for the disc that closes it below
  const shellParts = []
  for (const s of [-1, 1]) { shellParts.push([new THREE.SphereGeometry(5.55, 56, 28, 0, Math.PI, 0, Math.PI / 2).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2), s * 3]); shellParts.push([new THREE.TorusGeometry(5.5, .24, 8, 48, Math.PI).rotateY(Math.PI / 2).translate(s * .2, 0, 0), s * 4]) }
  shellParts.push([new THREE.CircleGeometry(5.55, 56).rotateX(Math.PI / 2), 0])
  shellParts.push([new THREE.CylinderGeometry(5.68, 5.68, .38, 56, 1, true, .13, Math.PI * 2 - .26).translate(0, .12, 0), 5]) // ring gallery, gap at the slit
  shellParts.push([new THREE.TorusGeometry(5.68, .07, 6, 56).rotateX(Math.PI / 2).translate(0, .31, 0), 5], [new THREE.TorusGeometry(5.68, .07, 6, 56).rotateX(Math.PI / 2).translate(0, -.07, 0), 5])
  for (let i=0;i<10;i++){const th=(i+.5)/10*Math.PI*2, x=Math.sin(th),z=Math.cos(th);shellParts.push([new THREE.CircleGeometry(.145,20).rotateY(th).translate(x*5.50,.12,z*5.50),6],[new THREE.TorusGeometry(.16,.043,8,20).rotateY(th).translate(x*5.70,.12,z*5.70),10],[new THREE.CylinderGeometry(.145,.145,.20,20,1,true).rotateX(Math.PI/2).rotateY(th).translate(x*5.60,.12,z*5.60),10]) } // deep frames, recessed warm panes
  shellParts.push([new THREE.CylinderGeometry(5.55, 5.72, .95, 56).translate(0, -.475, 0), 7]) // stone drum
  const rock = new THREE.CylinderGeometry(5.5, 2.3, 1.55, 48, 3).translate(0, -1.675, 0)
  { const rp = rock.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), th = Math.atan2(z, x), k = 1 + (.055 * Math.sin(th * 7 + y * 3.1) + .04 * Math.sin(th * 13 - y * 5.)) * Math.min(1, Math.max(0, (-.9 - y) / 1.55)); rp.setX(i, x * k); rp.setZ(i, z * k) } }
  shellParts.push([rock, 8]) // rock closing it from below
  for (let i = 0; i < 4; i++) shellParts.push([box(0, -.20 - i * .25, 5.30 + i * .25, 1.30, .22, .34), 9]) // threshold steps under the slit
  yield "shell"; const shell = new THREE.Mesh(yield* join(THREE, shellParts), dome.material); shell.frustumCulled = false; shell.renderOrder = 4; shell.position.set(0, -2.857, -51.429); shell.scale.setScalar(12.355); scene.add(shell); made.push(shell.geometry)
  // A small complete machine in the doorway and around the returning dome; it uses the same solid shell material.
  const preview=new THREE.Group();preview.scale.setScalar(1/.35);scene.add(preview);const addOutside=(g,parent=preview)=>{const x=new THREE.Mesh(g,dome.material);x.frustumCulled=false;x.renderOrder=5;parent.add(x);made.push(g);return x};
  const tube=(a,b,r,s=r)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dir=B.clone().sub(A),g=new THREE.CylinderGeometry(s,r,dir.length(),12);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));g.translate(...A.add(B).multiplyScalar(.5).toArray());return g};
  const ba=[-1.6,1,-4.5],end=[-1.6,6,-9],front=[-1.6,3.2,-2.5],pieces=[[tube(front,end,.72,.58),11],[tube([-1.6,3.2,-2.45],[-1.6,3.38,-2.72],.89,.89),11],[new THREE.SphereGeometry(.60,16,12).translate(...front),12],[tube(ba,[-1.6,3.6,-5.0],.30),11]];
  for(const x of [-2.7,-.5])pieces.push([tube([x,.1,-4.5],ba,.14),11]);pieces.push([tube([2.0,-.5,-4],[2.0,3.5,-4],.12),11],[new THREE.SphereGeometry(.36,12,10).translate(2.0,3.5,-4),12],[new THREE.ConeGeometry(.55,.32,12).translate(2,3.88,-4),11]);
  addOutside(yield* join(THREE,pieces));yield "the gate";const first=addOutside(yield* join(THREE,[[new THREE.SphereGeometry(1.7,24,16),13]]));first.position.set(0,8,-10);yield "the first world";
  const orbit=new THREE.Group();orbit.position.set(0,9,-18);preview.add(orbit);const arms=[[new THREE.TorusGeometry(25,.28,8,96).rotateX(Math.PI/2),11]];
  for(let i=0;i<4;i++){const a=i*Math.PI*.5+.28,x=25*Math.cos(a),z=25*Math.sin(a),y=1.5*Math.sin(a*2);arms.push([tube([0,0,0],[x,y,z],.17),11],[new THREE.SphereGeometry(1.45+i*.17,20,14).translate(x,y,z),13+i]);yield "small worlds"}
  addOutside(yield* join(THREE,arms),orbit);preview.visible=orbit.visible=false;
  // --- the telescope in the gap, and the lamp behind it ---
  const scope = mesh(yield* join(THREE, [[new THREE.CylinderGeometry(.62, .62, 5.2, 20).translate(0, 1.5, 0), 0], [new THREE.CylinderGeometry(.80, .80, .6, 20).translate(0, 4.2, 0), 1], [new THREE.CylinderGeometry(.74, .74, .22, 20).translate(0, 1.2, 0), 1], [new THREE.CylinderGeometry(.36, .40, 1.3, 14).translate(0, -1.6, 0), 1]]), KINDS, AIR + `varying vec3 vP,vN,vO; varying float vKind;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP),r=reflect(-V,N);float rim=sq(1.-max(dot(N,V),0.));vec3 c=vec3(.05,.03,.015)*(vKind>.5?2.:1.)*(.15+uOpen)+vec3(1.,.55,.2)*uOpen*(rim*1.5+.25*(1.-smoothstep(-.8,.1,N.y))+.5*pow(max(-r.y,0.),6.));if(uPlace<.004)discard; gl_FragColor=vec4(c*uPlace,uPlace);}`, at); scope.position.y = 6.0
  const lampAt = new THREE.Vector3(0, 7.2, -.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), at.rotation.y).add(at.position)
  // --- three lamps on posts, and the walker; the glows of all small lights are one set of points ---
  const posts = [], zs = [-98, -68, -39], glow = new Float32Array(15)
  zs.forEach((z, i) => { const x = pathX(z) + 1.7, y = hillY(x, z); lights[i].set(x, y + 2.75, z, 2.9); posts.push([new THREE.CylinderGeometry(.055, .10, 2.6, 7).translate(x, y + 1.3, z), 0], [new THREE.ConeGeometry(.34, .26, 8).translate(x, y + 3.12, z), 0], [new THREE.SphereGeometry(.19, 10, 8).translate(x, y + 2.8, z), 1]) })
  lights[3].set(DOOR.x - .6 + Math.sin(.3) * 1.5, at.position.y + 2.6, -122.6, 7)
  yield "lamps"; const LIT = AIR + HER + `varying vec3 vP,vN,vO; varying float vKind; uniform float uBlink; uniform vec4 uLights[5];
void main(){if(vKind>.5){float a=mix(.8,1.,uPlace);gl_FragColor=vec4(vec3(4.4,2.3,.72)*uBlink*a,a);return;}vec3 P=nat(vP),N=normalize(vN),V=normalize(nat(cameraPosition)-P);vec3 c=vec3(.004,.007,.018)+vec3(.012,.022,.05)*sq(1.-max(dot(N,V),0.));
 for(int i=0;i<5;i++){vec3 l=uLights[i].xyz-P;float d=dot(l,l);c+=vec3(.16,.07,.025)*uLights[i].w*max(dot(N,l)/sqrt(d),0.)/(.5+d);}c+=her(vP,N)*vec3(.3,.28,.26);if(uPlace<.004)discard;gl_FragColor=vec4(c*uPlace,uPlace);}`
  const poles = mesh(yield* join(THREE, posts), KINDS, LIT)
  const cloak = new THREE.LatheGeometry([[.01, 1.34], [.13, 1.32], [.20, 1.18], [.27, .8], [.40, .12], [.36, .08]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 14)
  const walker = mesh(yield* join(THREE, [[cloak, 0], [new THREE.SphereGeometry(.155, 12, 10).translate(0, 1.50, .03), 0], [new THREE.ConeGeometry(.19, .30, 12).translate(0, 1.68, 0), 0], [new THREE.CylinderGeometry(.03, .03, .5, 6).rotateX(1.3).translate(.24, 1.08, .24), 0], [new THREE.SphereGeometry(.085, 8, 8).translate(.24, .82, .48), 1]]), KINDS, LIT); walker.scale.setScalar(1.18)
  yield "small things"; share([house, scope, poles, walker].map(x => x.material)); yield "small things" // one shader for these, for most phones stop for every one
  const points = new THREE.BufferGeometry(); points.setAttribute("position", new THREE.BufferAttribute(glow, 3)); points.setAttribute("aSize", new THREE.Float32BufferAttribute([5.0, 5.0, 5.0, 6.5, 2.2], 1))
  const halo = new THREE.Points(points, new THREE.ShaderMaterial({uniforms: hu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute float aSize; uniform float uTall; void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(aSize*.35*uTall*projectionMatrix[1][1]/-v.z*.5,4.,uTall*.3);v.z+=.28;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform float uBlink,uPlace; void main(){float r=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-r);gl_FragColor=vec4(vec3(1.,.47,.14)*(a*a*a*.34+a*a*.05)*uBlink*mix(.45,1.,uPlace),0.);}`})); halo.frustumCulled = false; halo.renderOrder = 7; scene.add(halo); made.push(points, halo.material)
  for (let i = 0; i < 4; i++) { glow[i * 3] = lights[i].x; glow[i * 3 + 1] = lights[i].y; glow[i * 3 + 2] = lights[i].z }
  let stepping = 0,walkerOn=true
  return {lampAt, shell, hu, halo, exterior(own,open,k,scale,T){const inside=open>.002;at.visible=groundM.visible=poles.visible=halo.visible=inside;walker.visible=inside&&walkerOn;preview.visible=own<.998;preview.scale.setScalar(scale/.35);orbit.visible=k>.002;first.visible=k<.998;first.rotation.y=T*.14;first.position.x=.55*Math.sin(T*.17);first.position.y=8+.22*Math.sin(T*.12);orbit.rotation.y=T*.075;shell.position.set(0,-2.857*scale,-51.429*scale);shell.scale.setScalar(12.355*scale);shell.material.depthWrite=own<.002||own>.998;},
    step({t, dt, gap, tip, turn, way, pace}) { // way 0..1 up the path to the door
      hu.uGap.value = gap; hu.uBlink.value = .96 + .025 * Math.sin(t * 5.3) * Math.sin(t * 2.1) + .015 * Math.sin(t * 9.7)
      scope.rotation.set(-.25, 0, -.50 + tip); dome.rotation.y = turn
      stepping += dt * pace * 2.1
      const z = -72 + (DOOR.z + 1.2 + 72) * way, x = pathX(z), y = hillY(x, z) + Math.abs(Math.sin(stepping)) * .06 + .9 * Math.max(0, (way - .955) / .045), ahead = pathX(z - 1) - x, face = Math.atan2(ahead, -1), inside = Math.max(0, (way - .985) / .015)
      walker.position.set(x, y, z); walker.rotation.set(0, face, Math.sin(stepping) * .035); walkerOn = inside < .9;walker.visible=walkerOn
      const c = Math.cos(face), s = Math.sin(face), lx = x + (.24 * c + .48 * s) * 1.18, lz = z + (-.24 * s + .48 * c) * 1.18
      lights[4].set(lx, y + .97, lz, 1.0 * (1 - inside)); glow[12] = lx; glow[13] = y + .97 - inside * 40; glow[14] = lz; points.attributes.position.needsUpdate = true
    },
    dispose() { for (const m of made) m.dispose() }}
}
