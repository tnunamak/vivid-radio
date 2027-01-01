// A teacup wide as a square, with weather in it. In the hush it is only tea, and the cream turns slowly on it.
// As the song builds the cream lifts off the tea and climbs into a thunderhead that turns above the rim. Strikes in the song light it from
// inside, and the light comes through the porcelain as it does through real bone china. A small boat has been out on the tea all along.
// The cup hangs a little above its saucer until the kick sets it down: the tea jumps at the rim and a swelling runs up the cloud. The spoon leans
// out of the tea and falls against the rim with the snare, and the boat skips at the clink. Before the song's big moment the storm is drawn down into the cup. Exactly on the
// moment the whole cup of tea leaps out as a crown, throws the boat over the rim, and the thunderhead stands at its full height, as at no other time.
import {pile, mix, clamp, ss, curve, LIGHT, ONE} from "./dream-kit.js"
const {sin, cos, PI} = Math, TAU = PI * 2, RIM = 5.2, TEA = 2.9, BASE = -8.6, SPOON = 3.6

export function createCup({THREE, water, quality, random, reduced}, share) {
  const object = new THREE.Group(), phone = quality.detail < 1, q = phone ? .6 : 1, seg = n => Math.max(3, Math.round(n * q))
  const bolts = Array.from({length: 3}, () => new THREE.Vector4(0, 6, 0, 0)), own = {uTick: {value: 0}, uTurn: {value: 0}, uStorm: {value: 0}, uBolt: {value: bolts}, uFork: {value: new THREE.Vector4()}, uRide: {value: new THREE.Vector3()}, uPunch: {value: new THREE.Vector4()}, uCrown: {value: new THREE.Vector4(0, 10, 0, 0)}, uToss: {value: new THREE.Vector3()}, uTap: {value: 0}, uFling: {value: 0}}, uniforms = {...water.uniforms, ...share, ...own}
  const add = (g, m) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; object.add(mesh); return mesh }
  const BOLT = /* glsl */`uniform vec4 uBolt[3]; uniform float uTick,uTurn,uStorm; varying vec3 l;
vec3 flash(vec3 a,float soft){ vec3 s=vec3(0.); for(int i=0;i<3;i++){ vec3 d=uBolt[i].xyz-a; s+=mix(vec3(1.5,1.15,2.3),vec3(2.4,1.0,.75),float(i)*.5)*uBolt[i].w/(1.+dot(d,d)/soft); } return s; }
`
  // All that stands in the cup goes with it: uRide is how far it leans (x, z) and how high it hangs (y) over the saucer.
  const RIDE = /* glsl */`uniform vec3 uRide; vec3 ride(vec3 a){ float up=a.y+${(-BASE).toFixed(1)}; return a+vec3(-uRide.x*up,uRide.y+dot(a.xz,uRide.xz),-uRide.z*up); }
`
  // ---- porcelain. tag.x: 0 cup, 1 saucer, 2 handle; tag.y: 1 = the painted outside
  const china = pile(), wave = (n, k) => (u, a, y, r) => 1 + k * cos(a * n) * ss(9, 17, r)
  china.lathe([[.02, BASE + 1.0], [3.2, BASE + 1.0], [4.4, BASE + .9], [4.7, BASE + .2], [5.0, BASE], [5.35, BASE + .15], [5.45, BASE + .8], [6.3, BASE + 1.5], [8.3, BASE + 3.4], [9.9, BASE + 6.2], [10.8, BASE + 9.2], [11.4, BASE + 11.6], [12.0, RIM - .25], [12.12, RIM - .02], [11.98, RIM + .1], [11.78, RIM - .03], [11.6, RIM - .4], [11.0, BASE + 11.5], [10.4, BASE + 9.2], [9.4, BASE + 6.3], [7.9, BASE + 3.8], [5.8, BASE + 2.0], [.02, BASE + 1.5]], seg(104), seg(150), u => [0, u < .62 ? 1 : 0, 0, 0])
  china.lathe([[.02, BASE - .15], [4.2, BASE - .15], [5.6, BASE - .2], [6.0, BASE + .02], [6.4, BASE], [9.5, BASE + .5], [13.5, BASE + 1.7], [17.1, BASE + 3.3], [17.35, BASE + 3.36], [17.3, BASE + 3.1], [13.6, BASE + 1.25], [9.6, BASE + .05], [7.2, BASE - .35], [6.9, BASE - 1.0], [6.4, BASE - 1.0], [6.2, BASE - .5], [.02, BASE - .5]], seg(132), seg(100), u => [1, u < .53 ? 1 : 0, Math.exp(-(((u - .443) * 30) ** 2)), 0], wave(12, .018))
  { const line = curve([[10.9, 3.5, 0], [12.6, 4.6, 0], [15.4, 4.7, 0], [17.4, 2.7, 0], [17.0, -.4, 0], [14.6, -2.7, 0], [11.8, -3.6, 0], [9.6, -4.0, 0]]); china.sheet((u, v) => { const p = line(u), a = line(u + .004), b = line(u - .004), tx = a[0] - b[0], ty = a[1] - b[1], l = Math.hypot(tx, ty), A = v * TAU, w = .62 + .55 * Math.exp(-(((u - .02) * 9) ** 2)) + .7 * Math.exp(-(((u - 1) * 8) ** 2)), t = .42 + .5 * Math.exp(-(((u - .02) * 11) ** 2)) + .35 * Math.exp(-(((u - 1) * 10) ** 2)) + .55 * Math.exp(-(((u - .27) * 15) ** 2)) * Math.max(0, cos(A)), c = cos(A) * t, s = sin(A) * w; return [p[0] - ty / l * -c, p[1] + tx / l * -c, s] }, seg(72), seg(20), [2, 1, 0, 0], false) }
  const PAINT = /* glsl */`
float leaf(vec2 q,vec2 at,float turn,float s){ q-=at; float C=cos(turn),S=sin(turn); q=vec2(C*q.x+S*q.y,-S*q.x+C*q.y)/s; float w=.30*sin(3.14159*clamp(q.x*.5+.5,0.,1.)); return max(abs(q.y)-w,abs(q.x)-1.)*s; }
float rose(vec2 q,vec2 at,float s){ q-=at; float a=atan(q.y,q.x),r=length(q)/s; float d=min(abs(r-.62-.16*abs(cos(a*2.5)))-.09,abs(r-.30-.08*abs(cos(a*2.5+1.)))-.07); return min(d,r-.13)*s; }
// Blue brushwork that runs round the bowl: a vine, its leaves, its roses. x repeats every 1, y is 0..1 up the band.
float vine(vec2 q,out float wash){ float x=fract(q.x)*2.-1.; vec2 a=vec2(x,(q.y-.5)*1.25); float y0=.24*sin(a.x*3.14159),d=abs(a.y-y0)-.018; d=min(d,rose(a,vec2(.02,.0),.34)); d=min(d,rose(a,vec2(.62,-.30),.19)); d=min(d,rose(a,vec2(-.62,.32),.19)); wash=min(length(a-vec2(.02,0.))-.30,min(length(a-vec2(.62,-.30))-.17,length(a-vec2(-.62,.32))-.17));
  for(int i=0;i<7;i++){ float f=float(i),u=-.93+f*.31; float v=.24*sin(u*3.14159),up=mod(f,2.)*2.-1.; vec2 at=vec2(u,v+up*.13); if(abs(u)<.32) at.y=v+up*.42; d=min(d,leaf(a,at,up*1.0+.3,.145)); wash=min(wash,leaf(a,at,up*1.0+.3,.13)); } return d; }
`
  const glaze = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + BOLT + RIDE + /* glsl */`attribute vec4 tag; varying vec3 p,n,m; varying vec4 g; void main(){ vec4 at=modelMatrix*vec4(abs(tag.x-1.)<.5?position:ride(position),1.); p=at.xyz; l=position; m=normal; n=mat3(modelMatrix)*normal; g=tag; gl_Position=projectionMatrix*viewMatrix*at; }`,
    fragmentShader: water.glsl + LIGHT + ONE + BOLT + PAINT + /* glsl */`varying vec3 p,n,m; varying vec4 g;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n),M=normalize(m); if(dot(N,V)<0.){N=-N;M=-M;} float kind=floor(g.x+.5),ang=atan(l.z,l.x)/6.2831853,r=length(l.xz),far=smoothstep(.03,.25,length(fwidth(l))); vec4 A=skin(l*.045,M),B=skin(l*.5,M);
  float d=9.,wash=9.,gold=0.,px=length(fwidth(l))*.7,outside=kind<.5?smoothstep(-.2,.2,dot(M.xz,l.xz)/max(r,.1)+step(l.y,-7.)):1.;
  if(kind<.5){ float s=5.1; if(outside>.5){ float y=(l.y+5.6)/7.6; d=vine(vec2(ang*7.,y),wash)*s; if(y<-.03||y>1.03){d=9.;wash=9.;} d=min(d,min(abs(l.y+6.0)-.10,min(abs(l.y+6.4)-.04,abs(l.y-2.55)-.05))); float zig=abs(fract(ang*64.)-.5)*.75; d=min(d,abs(l.y-3.3-zig*.9)-.055); d=min(d,abs(l.y-4.2)-.09); }
    else { float y=(l.y-3.4)/1.6; float beads=length(vec2((fract(ang*72.)-.5)*1.0,(l.y-4.15)))-.14; d=min(beads,abs(l.y-3.75)-.04); } gold=smoothstep(-.02,.04,l.y-${(RIM - .22).toFixed(2)}); }
  else if(kind<1.5){ if(g.y>.5||l.y>${(BASE + 2.6).toFixed(1)}){ float y=(r-9.4)/6.2; d=vine(vec2(ang*9.+.5,y),wash)*4.; if(y<0.||y>1.){d=9.;wash=9.;} d=min(d,min(abs(r-9.0)-.09,abs(r-16.1)-.07)); } gold=smoothstep(.55,.75,g.z); }
  else { float y=abs(l.z); d=abs(y-.30)-.05; gold=0.; if(M.x*0.+abs(l.z)>9.)d=9.; }
  float brush=.55+.45*A.g+.25*(B.r-.5),line=smoothstep(px+.03,-px,d),fill=smoothstep(px+.05,-.10-px,wash); 
  vec3 alb=mix(vec3(.93,.92,.90),vec3(.86,.88,.93),A.b); alb=mix(alb,vec3(.34,.50,.86),fill*(.45+.35*A.r)); alb=mix(alb,vec3(.035,.075,.42),line*clamp(brush,0.,1.)*.96);
  // broken once, and mended with gold
  vec3 c=vec3(1.,.66,.22); float a1=ang*6.2831853-1.05,w1=A.b*2.6+A.r*.25,mend=9.; if(kind<.5){ mend=abs(a1*r*.9-(l.y-5.)*.30-w1*2.2+1.2); float b2=abs((l.y+.6)*.9+a1*r*.45-w1*2.); if(a1*r>.2-(l.y+.6)*.0) mend=min(mend,b2+max(0.,a1*r-7.)); if(abs(a1)>1.5)mend=9.; } if(kind>.5&&kind<1.5){ mend=abs((ang*6.2831853+2.2)*r-w1*3.+1.5)+step(1.2,abs(ang*6.2831853+2.2))*9.; }
  float seam=smoothstep(.15+px,.07,mend)*(kind<1.5?1.:0.); gold=max(gold,seam);
  float craze=smoothstep(.05,.0,A.a)*.35*(1.-far)*smoothstep(.4,.7,A.b); alb*=1.-craze; alb=mix(alb,vec3(.55,.36,.18),(1.-outside)*smoothstep(3.55,2.9,l.y)*.35*(kind<.5?1.:0.)); // tea has stained it
  float ao=kind<.5?mix(.55,1.,smoothstep(-8.4,-5.,l.y))*mix(1.,.65,(1.-outside)):mix(.45,1.,smoothstep(5.2,8.5,r)); N=rough(N,p,seam*.4+A.r*.2,.10*(1.-far));
  vec4 leaf=skin(l*.17,M); vec3 G=rough(N,p,leaf.r,.10*(1.-far)); float low=kind<.5?dot(N,uSun):1.; vec3 sp=p+N*(.35+1.9*smoothstep(.45,0.,low)); /* where the light only grazes the bowl its own shadow would show the grid of the shadow map: there the bowl darkens by itself */ vec3 L=whole(seaLight(alb,N,V,sp,.42*smoothstep(-.22,.15,low),ao),N,p); float thin=(1.-line*.75)*(1.-fill*.35)*(1.-gold); L+=alb*thin*(kind<.5?1.:.45)*(flash(l,26.)*1.5+vec3(1.5,.55,.30)*uStorm*(.05+.16*uWake)*smoothstep(-6.,3.,l.y)*(kind<.5?1.:.25));
  L=mix(L,c*mix(vec3(.88,.78,.62),vec3(1.12,1.14,1.),smoothstep(.30,.60,leaf.b*.6+leaf.r*.4))*(seaLight(vec3(.08),G,V,sp,0.,ao)+mirror(G,V,45.)*1.2+flash(l,20.)*.6),gold); vec3 R=mirror(N,V,240.); L+=R*fresnel(N,V,.05)*(1.-gold)*mix(.5,1.,ao);
  gl_FragColor=finishOne(L,mix(alb,c,gold)*ao,N,V,p,.4,0.); }`})
  const parts = [add(china.done(THREE), glaze)]

  // ---- the tea, with cream on it. It thickens into cloud from the middle outward
  const tea = pile(); tea.sheet((u, v) => [cos(v * TAU) * u * 11.02, 0, sin(v * TAU) * u * 11.02], seg(50), phone ? 154 : 220, [0, 0, 0, 0], true)
  const SWELL = /* glsl */`float swell(vec2 a){ float r=length(a),t=atan(a.y,a.x); return (.10+.75*uStorm)*(sin(r*1.5-uTick*1.1+t*2.)*.35+.22*sin(a.x*1.3+uTick*1.3)+.2*sin(a.y*1.7-uTick*1.5+a.x*.6))*smoothstep(11.2,9.5,r)-uStorm*1.5*exp(-r*r*.10); }
`
  // The tea leaps: a ring of it stands up in fifteen fingers, no two alike, that lean outward. uCrown: how high, how far from the middle, how far it leans, where the fingers are
  const CROWN = /* glsl */`uniform vec4 uCrown; vec2 leap(vec2 a){ float r=length(a),t=atan(a.y,a.x),x=(r-uCrown.y)*1.15,k=exp(-x*x),f=.5+.5*cos(t*15.+uCrown.w+1.5*sin(t*4.+uCrown.w)+.9*sin(t*3.)); k*=.40+.60*f*f*f*(.62+.25*sin(t*5.+uCrown.w*5.)+.18*sin(t*8.+1.)); return vec2(uCrown.z*k*k,uCrown.x*k); }
float high(vec2 a){ return swell(a)+leap(a).y; }
`
  const brew = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + BOLT + RIDE + SWELL + CROWN + /* glsl */`varying vec3 p,n; void main(){ vec3 a=position; vec2 e=vec2(.05,0.); float h=high(a.xz); vec3 b=normalize(vec3(h-high(a.xz+e.xy),.05,h-high(a.xz+e.yx))); a.xz*=1.+leap(a.xz).x/max(length(a.xz),1.); a.y=${TEA.toFixed(1)}+h; l=a; vec4 at=modelMatrix*vec4(ride(a),1.); p=at.xyz; n=mat3(modelMatrix)*b; gl_Position=projectionMatrix*viewMatrix*at; }`,
    fragmentShader: water.glsl + LIGHT + BOLT + /* glsl */`varying vec3 p,n;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; float r=length(l.xz),a=atan(l.z,l.x); float t=a+uTurn*.8+4.6*log(r+1.2); vec2 s=vec2(cos(t),sin(t)); vec4 A=texture2D(uGrain,s*r*.030+.5),B=texture2D(uGrain,s*r*.11+A.rb*.12+.2);
  float arm=.5+.5*cos(t*2.+A.r*5.),cream=smoothstep(.42,.92,arm*.62+A.r*.55+B.r*.28-r*.030+uStorm*.12); float up=clamp((l.y-${(TEA + 1).toFixed(1)})*.3,0.,1.); cream=max(max(cream,smoothstep(1.9,.6,r+B.r*1.2)),up*clamp(A.r*3.-.9,0.,1.)); float rim=max(smoothstep(10.2,10.95,r)*.25,up*.5);
  vec3 alb=mix(vec3(.30,.075,.018),vec3(.52,.17,.035),min(rim*4.,1.)); alb=mix(alb,vec3(.95,.80,.62),cream); N=rough(N,p,cream*.8+B.r*.12,.35); float ao=mix(.6,1.,smoothstep(11.,7.,r))*mix(1.,.38,uStorm*smoothstep(10.,3.,r));
  vec3 L=whole(seaLight(alb,N,V,p,.4,ao),N,p)+alb*flash(l,16.)*1.1+vec3(.55,.16,.03)*rim; L+=mirror(N,V,140.)*fresnel(N,V,.045)*mix(1.,.3,cream); gl_FragColor=finish(L,p); }`})
  parts.push(add(tea.done(THREE), brew)); parts[1].userData.shadow = false // in the cup nobody sees its shadow, and thrown on itself it would show the grid of the shadow map

  // ---- the storm: a true volume. A block of billows (round heads crowded together, at three sizes) is looked up along each ray.
  const S = phone ? 32 : 48, block = new Uint8Array(S * S * S), sizes = [4, 8, 16], share3 = [.60, .27, .13], spots = sizes.map(n => Float32Array.from({length: n * n * n * 3}, random))
  sizes.forEach((n, o) => { const near = new Float32Array(27 * 3), W = share3[o], P = spots[o], cell = S / n; if (cell < 2) return // one cell at a time, so its 27 neighbours are gathered once
    for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let c = 0; for (let r = -1; r < 2; r++) for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const e = (((k + r + n) % n) * n * n + ((j + q + n) % n) * n + (i + p + n) % n) * 3; near[c++] = p + P[e]; near[c++] = q + P[e + 1]; near[c++] = r + P[e + 2] }
      for (let z = 0; z < cell; z++) for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) { const X = x / cell, Y = y / cell, Z = z / cell; let m = 9; for (let c = 0; c < 81; c += 3) { const a = near[c] - X, b = near[c + 1] - Y, d = near[c + 2] - Z, l = a * a + b * b + d * d; if (l < m) m = l } block[((k * cell + z) * S + j * cell + y) * S + i * cell + x] += 255 * W * Math.max(0, 1 - m * 1.1) } } })
  const heap = new THREE.Data3DTexture(block, S, S, S); heap.format = THREE.RedFormat; heap.wrapS = heap.wrapT = heap.wrapR = THREE.RepeatWrapping; heap.minFilter = heap.magFilter = THREE.LinearFilter; heap.unpackAlignment = 1; heap.needsUpdate = true; uniforms.uHeap = {value: heap}
  const REACH = 15, HIGH = 20.5, STEPS = phone ? 18 : 40, hull = new THREE.CylinderGeometry(REACH * 1.04, REACH * 1.04, HIGH, 24, 1); hull.translate(0, TEA + HIGH / 2, 0)
  const cloud = new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: water.glsl + "varying vec3 p; varying mat3 back; varying mat4 lens; void main(){ vec4 at=modelMatrix*vec4(position,1.); p=at.xyz; back=transpose(mat3(modelMatrix)); lens=projectionMatrix*viewMatrix; gl_Position=lens*at; }",
    fragmentShader: water.glsl + LIGHT + BOLT.replace("varying vec3 l;", "") + /* glsl */`uniform highp sampler3D uHeap; uniform vec3 uRide; uniform vec4 uPunch; varying vec3 p; varying mat3 back; varying mat4 lens;
// how thick the cloud is at a: a stem that rises from the tea, narrows and spreads into an anvil, all of it winding
float shape(vec3 a,out float h){ h=(a.y-${TEA.toFixed(1)})/(17.*uStorm+.6); float w=mix(8.2,4.3,smoothstep(0.,.38,h))+7.8*smoothstep(.42,.80,h)*uStorm; w=min(w*(1.+dot(uPunch.yw,max(1.-abs(h-uPunch.xz)*4.5,0.))),15.6); /* inside the hull, or the hull would cut it off */ /* two swellings may be on their way up */ float r=length(a.xz)/w; r*=r; return (1.-r)*clamp((1.10-h-.30*r)*2.2,0.,1.)*clamp((h+.02)*16.,0.,1.)*1.15; }
vec2 way; // the last turn of the wind: the light just outside a place asks with the same one
vec3 wind(vec3 a,float h,bool anew){ if(anew){ float t=h*(1.+.5*sin(uTurn*.6))-1.5*uTurn; /* wound a little more, a little less: wound on and on it would draw the billows out into flat streaks */ way=vec2(cos(t),sin(t)); } return vec3(way.x*a.x-way.y*a.z,a.y-uTick*.35,way.y*a.x+way.x*a.z); }
float thick(vec3 a,float fine,bool anew){ float h,s=shape(a,h); if(s<=0.||s*1.30+.24<=0.)return 0.; vec3 q=wind(a,h,anew); float n=textureLod(uHeap,q*.066,0.).r; if(fine>.5) n=n*.76+textureLod(uHeap,q*.23+.3,0.).r*.30; return clamp((s*1.30+n*1.45-1.34)*3.6,0.,1.); }
void main(){ vec3 ray=normalize(p-cameraPosition),o=back*(cameraPosition-uAt)-vec3(0.,uRide.y,0.),d=back*ray,sun=back*uSun; float top=${TEA.toFixed(1)}+17.*uStorm*1.06+.7;
  float A=max(dot(d.xz,d.xz),1e-5),B=dot(o.xz,d.xz),C=dot(o.xz,o.xz)-${(REACH * REACH).toFixed(1)},D=B*B-A*C; if(D<=0.||uStorm<.03)discard; D=sqrt(D); float from=(-B-D)/A,to=(-B+D)/A,y=abs(d.y)<1e-4?1e-4:d.y,y0=(${TEA.toFixed(1)}-o.y)/y,y1=(top-o.y)/y; from=max(max(from,min(y0,y1)),0.); to=min(to,max(y0,y1)); if(to<=from)discard;
  float gap=max((to-from)/${STEPS}.,.22),jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),wide=gap,left=0.,t=from+gap*jit,pass=1.,first=-1.,far=0.; vec3 L=vec3(0.),day=mix(uMoonColor,uSunColor,smoothstep(0.,.9,uWake)),above=seaScatter(uSun)*.55,below=seaScatter(normalize(vec3(ray.x,-.6,ray.z)))*.45+vec3(.03,.012,.07); float glow=pow(max(dot(ray,uSun),0.),5.);
  for(int i=0;i<${STEPS};i++){ if(t>to||pass<.05)break; vec3 a=o+d*t; float k=thick(a,1.,true); if(k>.01&&left<=0.){ left=1.; gap=wide*${phone ? '.5' : '.42'}; t-=wide-gap*jit; continue; } if(k>.01) left=1.; else { left-=gap/wide; if(left<=0.) gap=wide; } if(k>.01){ float h=clamp((a.y-${TEA.toFixed(1)})/(17.*uStorm+.6),0.,1.);
      if(pass>.12) far=thick(a+sun*(.95+.2*jit),0.,false)*1.7+thick(a+sun*(3.9+.8*jit),0.,false)*3.6; /* what lies deep behind the skin keeps the last light found */ float lit=exp(-far*1.25)*1.05+exp(-far*.30)*.16, edge=1.-exp(-k*3.5); // edges are thin, so they are darker toward us and bright against the light
      vec3 e=day*lit*mix(.40,1.,edge)*.62*(1.+2.6*glow*(1.-k))+mix(below,above,h*h)*mix(.8,.32,k); e*=mix(vec3(.40,.34,.74),vec3(1.,.95,.92),clamp(h*1.1+lit*.5-.1,0.,1.));
      vec3 r0=a-vec3(0.,a.y,0.); e+=flash(a,7.)*1.15+vec3(1.25,.26,.34)*exp(-dot(r0,r0)*.05)*(1.-h)*(.10+.40*uWake)*uStorm; if(first<0.&&k>.12)first=t; float gone=1.-exp(-k*gap*2.3); L+=pass*gone*e; pass*=1.-gone; }
    t+=gap; }
  float cover=1.-pass; if(cover<.01)discard; if(first<0.)first=t; vec3 q=cameraPosition+ray*first; vec4 z=lens*vec4(q,1.); gl_FragDepth=clamp(z.z/z.w*.5+.5,0.,1.); gl_FragColor=vec4(finish(L/cover,q).rgb*cover,cover); }`})
  parts.push(add(hull, cloud))

  // ---- the bolt, the boat and the spoon
  const wire = pile(); wire.sheet((u, v) => [u, v, 0], seg(26), 5, [0, 0, 0, 0]); for (const [a, b] of [[.35, 1], [.55, 2]]) wire.sheet((u, v) => [u, v, 0], 9, 4, [0, a, b, 0])
  const spark = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + BOLT + /* glsl */`uniform vec4 uFork; attribute vec4 tag; float h1(float a){return fract(sin(a*91.7+uFork.y*7.1)*4375.85);}
vec3 at0(float u){ float a=uFork.y*6.28,k=u*9.,i=floor(k),f=k-i; vec3 j=mix(vec3(h1(i),0.,h1(i+31.)),vec3(h1(i+1.),0.,h1(i+32.)),f)-vec3(.5,0.,.5); float r=mix(7.5,11.5+3.*h1(77.),u); return vec3(cos(a+.3*u)*r,mix(12.,${(BASE + 2.4).toFixed(1)},u),sin(a+.3*u)*r)+j*2.6*smoothstep(0.,.1,u); }
void main(){ float u=position.x,A=position.y*6.2831853; vec3 c=at0(u); if(tag.y>.0){ vec3 o=at0(tag.y); float k=u*4.,i=floor(k); c=o+vec3(h1(tag.z)-.5,-.75,h1(tag.z+9.)-.5)*u*6.+(mix(vec3(h1(i+tag.z*50.),0.,h1(i+tag.z*60.)),vec3(h1(i+1.+tag.z*50.),0.,h1(i+1.+tag.z*60.)),k-i)-vec3(.5,0.,.5))*1.3*smoothstep(0.,.2,u); }
  float r=(tag.y>0.?.045:.085)*(1.-.6*u)*smoothstep(0.,.25,uFork.x); l=c+vec3(cos(A),0.,sin(A))*r; gl_Position=uFork.x<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*modelMatrix*vec4(l,1.); }`,
    fragmentShader: water.glsl + BOLT + "uniform vec4 uFork; void main(){gl_FragColor=vec4(mix(vec3(2.2,.8,2.6),vec3(5.,4.4,5.5),uFork.x),1.);}"})
  parts.push(add(wire.done(THREE), spark)); parts[3].userData.shadow = false
  const ship = pile() // about two metres long. tag.x 0 hull, 1 sail, 2 lantern, 3 spoon
  ship.sheet((u, v) => { const x = u * 2 - 1, w = .36 * Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 2.4)) + .004, a = v * PI; return [x * 1.15 + .12 * (sin(a) - 1) * x, .30 + .20 * x * x - sin(a) * .42 * (1 - .35 * x * x), cos(a) * w] }, 14, 9, [0, 0, 0, 0]); ship.sheet((u, v) => { const x = u * 2 - 1, w = .33 * Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 2.4)); return [x * 1.08, .24 + .2 * x * x, (v * 2 - 1) * w] }, 12, 3, [0, 0, 0, 0], true)
  ship.tube([[.12, .1, 0], [.12, 1.2, 0], [.10, 2.5, 0]], .025, 3, 5, [0, 0, 0, 0]); ship.sheet((u, v) => { const h = .55 + u * 1.75, w = (1 - u) * 1.1 + .02; return [.08 - v * w, h - .12 * v, .30 * sin(v * PI) * (1 - u * .6)] }, 8, 6, [1, 0, 0, 0]); ship.sheet((u, v) => { const h = .55 + u * 1.5, w = (1 - u) * .8 + .02; return [.16 + v * w, h - .1 * v * (1 - u), .16 * sin(v * PI)] }, 6, 5, [1, 0, 0, 0]); ship.lathe([[.01, .62], [.09, .66], [.10, .8], [.01, .9]], 8, 6, [2, 0, 0, 0])
  const boat = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + BOLT + RIDE + SWELL + /* glsl */`attribute vec4 tag; uniform vec3 uToss; uniform float uTap; varying vec3 p,n; varying vec4 g;
void main(){ g=tag; vec3 a=position,b=normal; if(tag.x<2.5){ if(tag.x>1.5) a+=vec3(-.75,-.05,0.); a*=1.4; float f=uTurn*.42+1.; vec2 c=vec2(cos(f),sin(f))*8.9; float h=swell(c),hx=(swell(c+vec2(cos(f),sin(f))*.5)-swell(c-vec2(cos(f),sin(f))*.5)),hz=swell(c+vec2(-sin(f),cos(f))*.8)-swell(c-vec2(-sin(f),cos(f))*.8); float r=clamp(hx,-.6,.6)+.10*sin(uTick*1.3),t=clamp(hz*.6,-.5,.5)+uToss.z; a.yz=mat2(cos(r),sin(r),-sin(r),cos(r))*a.yz; b.yz=mat2(cos(r),sin(r),-sin(r),cos(r))*b.yz; a.xy=mat2(cos(t),sin(t),-sin(t),cos(t))*a.xy; vec2 T=vec2(-sin(f),cos(f)),R=vec2(cos(f),sin(f)); c+=R*uToss.y; h+=uToss.x; a=vec3(T.x*a.x+R.x*a.z+c.x,a.y+${TEA.toFixed(1)}+h,T.y*a.x+R.y*a.z+c.y); b=vec3(T.x*b.x+R.x*b.z,b.y,T.y*b.x+R.y*b.z); }
  else { float s=uTurn*.42+${SPOON.toFixed(1)},P=.91+.17*uTap,C=cos(P),S=sin(P); a.xy=vec2(C*a.x-S*a.y+7.6,S*a.x+C*a.y-1.45); b.xy=vec2(C*b.x-S*b.y,S*b.x+C*b.y); C=cos(s); S=sin(s); a.xz=vec2(C*a.x-S*a.z,S*a.x+C*a.z); b.xz=vec2(C*b.x-S*b.z,S*b.x+C*b.z); } // it goes round half a turn behind the boat
  l=a; vec4 at=modelMatrix*vec4(ride(a),1.); p=at.xyz; n=mat3(modelMatrix)*b; gl_Position=projectionMatrix*viewMatrix*at; }`,
    fragmentShader: water.glsl + LIGHT + BOLT + /* glsl */`varying vec3 p,n; varying vec4 g; void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; float k=floor(g.x+.5); vec4 A=skin(l*.35,N); vec3 L;
  if(k<.5) L=seaLight(mix(vec3(.30,.11,.05),vec3(.55,.24,.10),A.g),N,V,p,.0,.9)+vec3(.5,.2,.05)*uWake; else if(k<1.5) L=seaLight(vec3(.95,.45,.30),N,V,p,.8,1.)+vec3(1.1,.35,.10)*(.25+.35*uWake); else if(k<2.5) L=vec3(4.,1.9,.6)*(.5+.5*uWake);
  else { vec3 s=vec3(.92,.90,.95); N=rough(N,p,A.r,.03); L=whole(s*mirror(N,V,30.)*.95+seaLight(s*.2,N,V,p,0.,1.),N,p); } gl_FragColor=finish(L+flash(l,14.)*.1,p); }`})
  { // the spoon, lying along x from the middle of its bowl. The shader stands it in the tea and leans it on the rim
    const s = ship.P.length, bowl = (u, v) => { const x = u * 2 - 1, w = 1.35 * Math.sqrt(Math.max(0, 1 - x * x)) * (1 - .16 * x), z = v * 2 - 1, d = (1 - x * x) * (1 - z * z); return [x * 2.1, -.62 * d, z * w] }; for (const k of [0, .10]) ship.sheet((u, v) => { const a = bowl(u, v); return [a[0], a[1] - k, a[2]] }, seg(22), seg(12), [3, 0, 0, 0])
    const neck = curve([[1.95, -.02, 0], [3.4, .35, 0], [6.5, .75, 0], [9.5, .85, 0], [11.4, .55, 0]]); ship.sheet((u, v) => { const a = neck(u), A = v * TAU, w = mix(.34, .95, ss(.30, .95, u)) * Math.sqrt(Math.max(.001, 1 - ss(.94, 1, u))); return [a[0], a[1] + sin(A) * .2, cos(A) * w] }, seg(36), 10, [3, 0, 0, 0])
for (let i = s; i < ship.P.length; i++) ship.P[i] *= 1.4 }
  parts.push(add(ship.done(THREE), boat))

  // rain made of light, from the spreading top down past the rim into the saucer
  const drops = new THREE.InstancedBufferGeometry(); drops.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); drops.setIndex([0, 1, 2, 2, 1, 3]); drops.instanceCount = phone ? 150 : 420; drops.setAttribute("seed", new THREE.InstancedBufferAttribute(Float32Array.from({length: drops.instanceCount * 4}, random), 4))
  const rain = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: water.glsl + BOLT + /* glsl */`attribute vec4 seed; uniform float uFling; varying vec3 p,g; void main(){ float a=seed.x*6.2831853+uTurn*.75,r=mix(8.,15.8,sqrt(seed.y)),top=mix(9.,17.,uStorm),low=r>11.4?${(BASE + 2).toFixed(1)}:${TEA.toFixed(1)}; float s=fract(seed.z+uTick*(.30+.12*seed.w)),y=mix(top,low,s); vec3 c=vec3(cos(a)*r,y,sin(a)*r); l=c; float len=mix(.7,1.7,seed.w),wide=.016; if(uFling>0.){ float T=uFling,v=11.+11.*seed.w; r=9.5+(1.5+5.*seed.y)*T; c=vec3(cos(a)*r,${(TEA + 1).toFixed(1)}+v*T-7.5*T*T,sin(a)*r); l=c; wide=.10+.20*seed.y*seed.y; len=2.4*wide; } vec4 w=modelMatrix*vec4(c+vec3(0.,len*position.y,0.),1.); vec3 side=normalize(cross(mat3(modelMatrix)*vec3(0.,1.,0.),cameraPosition-w.xyz)); w.xyz+=side*position.x*max(wide,distance(cameraPosition,w.xyz)*.0007); p=w.xyz; g=vec3(position.y,smoothstep(.35,.8,uStorm-.25*seed.w)*smoothstep(0.,.12,s)*smoothstep(1.,.96,s),position.x); if(uFling>0.) g.y=smoothstep(0.,.12,uFling)*(1.-smoothstep(1.7,2.3,uFling)); gl_Position=g.y<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + BOLT + "uniform float uFling; varying vec3 p,g; void main(){ float k=clamp(g.x,0.,1.); if(uFling>0.){ float r=length(vec2(g.z,k*2.-1.)); gl_FragColor=vec4(seaFade(mix(vec3(1.5,.42,.10),vec3(2.1,1.15,.62),smoothstep(.1,.9,k+.25*g.z)),mix(cameraPosition,p,.6)),1.)*(1.-smoothstep(.7,1.,r))*g.y; return; } gl_FragColor=seaGlow(seaFade((mix(vec3(1.4,.75,.35),vec3(.7,.6,1.2),k)*(.35+.4*uLife)+flash(l,30.)*.8)*(1.-k)*g.y,mix(cameraPosition,p,.6))); }"})
  parts.push(add(drops, rain))

  const still = !!reduced, LIFT = .8, LEAN = .05, LONG = 2.4, toss = own.uToss.value, ride = own.uRide.value, punch = own.uPunch.value, crown = own.uCrown.value
  let tick = 0, turn = 0, storm = .15, wait = 0, fork = 0, next = 0, quick = 0, slow = 0, loud = 0
  let cup = 0, falling = false, idle = 9, way = 1, kicks = 0, spoon = 0, tapping = false, quiet = 9, slosh = 9, clink = 9, force = 0, was = 0, last = 0, big = 99, size = 0 // cup, spoon: 0 down, 1 held ready. idle, quiet, slosh, big: seconds since a kick, a snare, the cup came down, the song's big moment
  const strike = (power, where) => { wait = .5; const a = random() * TAU, r = 3 + 5 * random(), b = bolts[next++ % 3]; b.set(cos(a) * r, TEA + 1 + 12 * storm * where, sin(a) * r, power * (.4 + .8 * storm)) }
  // The cup comes down: the tea jumps and a swelling starts up the cloud
  const land = f => { cup = 0; falling = false; slosh = 0; force = f; way += 2.4; kicks++; punch.z = punch.x; punch.w = punch.y; punch.x = -.25; punch.y = .34 * f }
  return {
    object, size: 19, name: "cup",
    step({music: M, t, dt, life}) {
      const number = x => Number.isFinite(x) ? x : 0, release = number(M.release), hush = number(M.hush), kick = number(M.hitKick), snare = number(M.hitSnare), aside = 1 - .6 * share.uAside.value
      quick += (number(M.level) - quick) * Math.min(1, dt * 2.4); slow += (number(M.level) - slow) * Math.min(1, dt * .3); loud += (clamp(number(M.level) * 1.3) - loud) * dt * 1.2
      // ---- the big moment is known before it comes. A song without a plan shows it by its release alone
      let ahead = 99, now = 0; for (const c of water.cues ?? []) { const d = c.t - t; if (d > 1e-6) ahead = Math.min(ahead, d); else if (d > -.1 && c.t > last) now = number(c.size) } if (!now && !water.cues?.length && release > .3 && was <= .3) now = .8
      if (now && big > 5) { big = 0; size = (.65 + .35 * now) * aside; fork = 1; own.uFork.value.y = random(); strike(2.2, .6); if (!still) falling = true } else big += dt
      last = t; was = release; const draw = ss(1.9, .2, ahead)
      // ---- the storm breathes with the phrase, sinks into the cup before the big moment and stands at its full height only after it
      const usual = clamp(1.3 * (slow - .17) + 1.1 * (quick - slow) + .12 * (life - .4) - .35 * hush, 0, .82), after = big < 6 ? 1 : Math.exp((6 - big) / 4), aim = mix(mix(usual, 1, after * size), usual * .34, draw)
      storm += (aim - storm) * Math.min(1, dt * (big < 1.5 ? 4.5 : draw > 0 ? 2.6 : aim > storm ? .55 : .3)); tick += dt * (.4 + .8 * loud); turn += dt * (.06 + .36 * storm + .5 * draw); wait -= dt; idle += dt; quiet += dt; slosh += dt; clink += dt
      for (const b of bolts) b.w *= Math.exp(-dt * (b.w > .8 ? 5 : 2.6)); fork *= Math.exp(-dt * 5.5)
      const held = ahead < .5 // nothing strikes in the last breath before it
      if (kick > .34 && !held) { idle = 0; if (wait <= 0 && storm > .12 && !falling) { strike(1 + 1.2 * kick, random()); if (storm > .55 && random() < .3 && fork < .02) { fork = 1; own.uFork.value.y = random() } } if (cup > .86) falling = true }
      if (snare > .34 && !held) { quiet = 0; if (spoon > .88) tapping = true }
      if (still) return
      // ---- held ready, however long the drums wait; down in three steps with the hit; without drums they are set down gently
      if (falling) { cup -= dt * 20; if (cup <= 0) land(.45 + .55 * loud) } else cup += (idle < 2.2 || draw > .1 ? 1 - cup : -cup) * Math.min(1, dt * (idle < 2.2 || draw > .1 ? 8 : 1.6))
      if (tapping) { spoon -= dt * 17; if (spoon <= 0) { spoon = 0; tapping = false; clink = 0 } } else spoon += (quiet < 2.2 || draw > .1 ? 1 - spoon : -spoon) * Math.min(1, dt * (quiet < 2.2 || draw > .1 ? 7 : 1.6))
      punch.x += dt * 2.3; punch.z += dt * 2.3
    },
    draw() {
      own.uTick.value = tick; own.uTurn.value = turn; own.uStorm.value = storm; own.uFork.value.x = fork; if (still) return
      const reach = .5 + .5 * loud, lean = LEAN * reach * cup; ride.set(cos(way) * lean, LIFT * reach * cup + lean * 5.4, sin(way) * lean); own.uTap.value = spoon
      const leapt = big < LONG, x = leapt ? Math.max(0, big < .5 ? 1 - (1 - big / .5) ** 2 : 1 - ((big - .5) / 1.6) ** 2) : 0, small = slosh < .28 ? sin(PI * slosh / .28) * force : 0
      if (leapt) crown.set(11.5 * size * x, 8 + Math.min(1.7, big), 3.4 * clamp(big / .6), 1.3); else crown.set(4 * small, 9.9, .7 * small, kicks * 2.1)
      const u = clamp(big / LONG), up = leapt ? 4 * u * (1 - u) : 0; toss.set(13 * size * up + (clink < .36 ? 1.5 * sin(PI * clink / .36) : 0), 7 * size * up, leapt ? TAU * ss(.05, .95, u) : 0); own.uFling.value = leapt && big > 0 ? big : 0
    },
    clear(x, y, z) { const r = Math.hypot(x, z), cup = Math.max(r - (12.2 + Math.min(0, y - RIM) * .32), Math.abs(y + 1.7) - 7.8), dish = Math.max(r - 17.4, Math.abs(y + 7) - 2), top = Math.max(r - mix(6, 14, clamp((y - 6) / 9)), y - TEA - 17 * storm, TEA - y), ear = Math.hypot(x - 14, y - .6, z) - 5
      const s = turn * .42 + SPOON, a = cos(s) * x + sin(s) * z, k = clamp(((a - 11.5) * 5.6 + (y - 5.6) * 7.9) / 93.8), stick = Math.hypot(a - 11.5 - 5.6 * k, y - 5.6 - 7.9 * k, cos(s) * z - sin(s) * x) - 1.6; return Math.min(cup, dish, top, ear, stick) },
    dispose() { for (const m of parts) { m.geometry.dispose(); m.material.dispose() } heap.dispose() },
  }
}
