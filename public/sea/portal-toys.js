// THE ROOM: blocks from thumb size to cathedral size hang in towers, stairs, arches and tumbles with no common down, for ever.
// On a release every heap springs apart and comes together again, one after another. The song decides what they are made of:
//   play   painted wood in a white morning, plump stars and hearts, clouds of butterflies, one unicorn
//   exact  carved stones, jade and lapis, rose and amber, with edges of worn gold and veins that light up with the song
//   white  see portal-white.js
//   dark   black stone at night with a light in every other window, lanterns, glowing moths
import {gateGLSL} from "./portal-gate.js"
import {ROOMS, roomText} from "./portal-room.js"
import {createWings} from "./portal-wings.js"
import {createUnicorn} from "./portal-unicorn.js"
import {createWhite, wallOutlines, whiteGLSL} from "./portal-white.js"
import {detailScale, level as detailLevel} from "./life-sight.js"

const M = 96, TAU = Math.PI * 2, SQUARE = 0, ROUND = 1, WEDGE = 2, ARCH = 3, STAR = 4, HEART = 5, MOON = 6
export function toyGrid(step, caps, bend) {
  const H = Math.PI / 2, n = M / step, p = [], ix = []
  // The two f=0 rows had identical positions and attributes. Their strip could never cover a pixel.
  const rows = [...caps.map(c => [c, -H]), ...bend.map(b => [1, -b * H]), ...bend.filter(b => b > 0).reverse().map(b => [1, b * H]), ...caps.slice().reverse().map(c => [c, H])]
  for (const [c, f] of rows) for (let i = 0; i < n; i++) p.push(c, f, i * step)
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i, b = a + n, next = r * n + (i + 1) % n
    ix.push(a, next, b, b, next, next + n)
  }
  return {p, ix}
}
// Each outline is a closed line round a spine. A piece is that outline, thick, with soft edges, its two faces drawn in to the spine.
function outlines() {
  const from = (f, spine) => Array.from({length: M}, (_, i) => { const p = f(i / M); return [...p, ...spine(p, i / M)] }), mid = () => [0, 0]
  const poly = (pts, soft) => { // a polygon with round corners, walked at even speed
    const n = pts.length, line = []; for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), s = Math.min(soft, la * .45, lc * .45), p = [b[0] + (a[0] - b[0]) / la * s, b[1] + (a[1] - b[1]) / la * s], q = [b[0] + (c[0] - b[0]) / lc * s, b[1] + (c[1] - b[1]) / lc * s]
      for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; line.push([p[0] * u * u + 2 * b[0] * u * t + q[0] * t * t, p[1] * u * u + 2 * b[1] * u * t + q[1] * t * t]) } }
    const at = [0]; for (let i = 1; i <= line.length; i++) { const a = line[i - 1], b = line[i % line.length]; at.push(at[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])) }
    return u => { const want = u * at[line.length]; let i = 1; while (at[i] < want) i++; const k = (want - at[i - 1]) / Math.max(1e-6, at[i] - at[i - 1]), a = line[i - 1], b = line[i % line.length]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] }
  }
  const arc = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; arc.push([.52 * Math.cos(a), -.1 + .52 * Math.sin(a)]) }
  const star = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .56 : 1; star.push([Math.cos(a) * r, Math.sin(a) * r]) }
  const moon = []; for (let i = 0; i <= 16; i++) { const a = .75 + i / 16 * (TAU - 1.5); moon.push([Math.cos(a) * .95, Math.sin(a) * .95]) } for (let i = 1; i < 12; i++) { const a = -.98 - (i / 12) * (TAU - 1.96) * .62 - .62; moon.push([.36 + Math.cos(a) * .72, Math.sin(a) * .72]) }
  const walls = wallOutlines({poly})
  const lines = [
    from(poly([[1, -1], [1, 1], [-1, 1], [-1, -1]], .16), mid),
    from(u => [Math.cos(u * TAU), Math.sin(u * TAU)], mid),
    from(poly([[1, -.8], [0, .95], [-1, -.8]], .16), () => [0, -.25]),
    from(poly([[1, -1], [1, 1], [-1, 1], [-1, -1], [-.52, -1], ...arc.slice().reverse(), [.52, -1]], .07), ([x, y]) => y < -.1 ? [Math.sign(x) * .76, Math.max(-.86, y)] : (a => [Math.cos(a) * .74, -.1 + Math.sin(a) * .76])(Math.atan2(y + .1, x))),
    from(poly(star, .34), mid),
    from(u => { const a = u * TAU, s = Math.sin(a); return [s * s * s * .98, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16.5 + .1] }, () => [0, .12]),
    from(poly(moon, .1), ([x, y]) => { const a = Math.atan2(y, x), s = Math.sign(a) * Math.max(.95, Math.abs(a)); return [Math.cos(s) * .62 - .06, Math.sin(s) * .66] }),
  ].map(line => line.map((p, i) => { const a = line[(i + M - 1) % M], b = line[(i + 1) % M], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [p[0], p[1], ty / l, -tx / l, p[2], p[3]] })).map(line => { // all outlines run the same way round
    let area = 0; line.forEach((p, i) => { const q = line[(i + 1) % M]; area += p[0] * q[1] - p[1] * q[0] }); return area < 0 ? line.map(p => [p[0], p[1], -p[2], -p[3], p[4], p[5]]) : line
  })
  return {lines: [...lines, ...walls.lines], reach: walls.all}
}
const VERT = /* glsl */`
uniform highp sampler2D uOutline; attribute vec4 iAt,iSize,iTurn,iLook,iOcc,iNear; // place, soft edge | half size, shape | turn | paint, chance, picture, - | what stands toward the sun | what stands nearest
varying vec3 vP,vN,vL,vM,vX; varying vec4 vLook; varying vec3 vSize; varying vec2 vForm; varying vec4 vOcc,vNear;
vec3 turn(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  int k=int(iSize.w+.5),i=int(position.z+.5)%${M}; vec4 o=texelFetch(uOutline,ivec2(i*2,k),0),s=texelFetch(uOutline,ivec2(i*2+1,k),0); vec3 h=iSize.xyz; float b=iAt.w,cap=position.x,f=position.y;
  vec2 n=normalize(o.zw/h.xy),rim=o.xy*h.xy-n*b*(1.-cos(f)),core=s.xy*h.xy; float plump=k>=${STAR}&&k<7?1.:.0; vec3 p,N;
  float edge=h.z*mix(1.,.30,plump),z=(edge-min(b,edge))+min(b,edge)*abs(sin(f)); p=vec3(rim,z*sign(f+1e-6)); N=vec3(n*cos(f),sin(f));
  if(cap<1.){p.xy=mix(core,rim,cap); float up=sqrt(1.-cap*cap*.98); p.z=sign(f)*(edge+plump*(h.z-edge)*up); N=normalize(vec3(n*plump*cap*.9/up*(h.z-edge)/max(length(rim-core),.01),sign(f)));}
  else if(plump>.5)N=normalize(N+vec3(n*.6,0.));
  vL=p; vM=N; vX=turn(vec3(1.,0.,0.),iTurn); vN=turn(N,iTurn); vP=turn(p,iTurn)+iAt.xyz; vLook=iLook; vSize=h; vForm=vec2(cap<1.?0.:cos(f)*sin(abs(f))*2.,float(k)); vOcc=vec4(iOcc.xyz+iAt.xyz,iOcc.w); vNear=vec4(iNear.xyz+iAt.xyz,iNear.w); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
export const softGLSL = /* glsl */`
float hh(vec3 p){uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334673U,3812015801U,2798796415U); uint n=(q.x^q.y^q.z)*1597334673U; return float(n^(n>>16))*2.3283064e-10;}
// The eight corners are worked out together: asked for one by one, a phone's compiler copied the corner two hundred times into one program.
float vn(vec3 p){vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); highp uvec3 K=uvec3(1597334673U,3812015801U,2798796415U),a=uvec3(ivec3(i))*K,b=a+K; highp uvec4 n=uvec4(a.x,b.x,a.x,b.x)^uvec4(a.yy,b.yy),l=(n^a.z)*K.x,m=(n^b.z)*K.x; vec4 h=mix(vec4(l^(l>>16)),vec4(m^(m>>16)),f.z)*2.3283064e-10; vec2 g=mix(h.xz,h.yw,f.x); return mix(g.x,g.y,f.y);}
// how much of a wide sun is hidden from p by a ball, and how much of the sky
float dim(vec3 p,vec3 rd,vec4 s){vec3 o=p-s.xyz; float b=dot(o,rd),h=b*b-dot(o,o)+s.w*s.w,d=sqrt(max(s.w*s.w-h,0.))-s.w,t=-b; return t<0.?1.:smoothstep(-.35,1.,d/max(t,.01)*2.2+.35);}
float shut(vec3 p,vec3 n,vec4 s){vec3 r=s.xyz-p; float l=length(r); return clamp(.5+.5*dot(n,r)/l,0.,1.)*min(s.w*s.w/(l*l),1.);}
// A thing in the room: a wide sun, light from all the walls, and light that has been inside the paint
vec3 roomLit(vec3 c,vec3 N,vec3 rd,float sun,float open,float thin){
  if(uWhite>.5){float d=smoothstep(-.35-.4*thin,1.,dot(N,sunDir()))*sun; return c*(vec3(1.35,1.16,.88)*d+vec3(.15,.18,.28)*(.35+.65*open)*(.80+.35*N.y));}
  float nl=dot(N,sunDir()),day=smoothstep(-.35-.4*thin,1.,nl)*sun; vec3 sky=roomFar(N)*.19,back=vec3(.16,.09,.07)*max(-N.y*.5+.5,0.)+c*.16;
  vec3 light=mix(mix(vec3(.86,.72,.62),vec3(.92,.84,.70),uPlay),vec3(.10,.16,.34),uDark)*day+(sky+back)*(.30+.70*open); vec3 deep=c*mix(vec3(1.),c,.55*(1.-day)*(1.-.4*thin)); return deep*light+c*vec3(.30,.10,.06)*smoothstep(-.5,.15,nl)*smoothstep(.65,.1,nl)*sun*(.4+thin)*(1.-.9*uDark);
}
`
const FRAG = /* glsl */`
varying vec3 vP,vN,vL,vM,vX; varying vec4 vLook; varying vec3 vSize; varying vec2 vForm; varying vec4 vOcc,vNear;
const vec3 PAINT[9]=vec3[9](vec3(.90,.10,.085),vec3(.98,.50,.035),vec3(.035,.29,.80),vec3(.05,.55,.36),vec3(.95,.27,.42),vec3(.40,.20,.78),vec3(.12,.64,.80),vec3(.93,.86,.74),vec3(.98,.76,.16));
const vec3 STONE[9]=vec3[9](vec3(.62,.085,.14),vec3(.92,.40,.06),vec3(.035,.11,.46),vec3(.05,.42,.31),vec3(.90,.36,.42),vec3(.30,.07,.36),vec3(.05,.44,.52),vec3(.90,.80,.66),vec3(.10,.07,.16));
float picture(vec2 p,float k){ k=floor(k+.5); // below 0 inside
  if(k<1.)return length(p)-.40;
  if(k<2.){float a=mod(atan(p.x,p.y)+.6283,1.2566)-.6283,r=length(p); vec2 q=r*vec2(cos(a),abs(sin(a))); vec2 A=vec2(.52,0.),B=vec2(.21,.153),e=B-A,w=q-A; return (w.x*e.y-w.y*e.x)/length(e)*-1.;}
  if(k<3.){p.y+=.08; p.x=abs(p.x); float t=length(p-vec2(.19,.17))-.235; vec2 d=vec2(p.x+p.y*-1.,p.x+p.y); float v=dot(p,normalize(vec2(1.,-1.)))-.245; return p.y>.10+0.*d.x?t:max(v,p.y-.26);}
  if(k<4.)return max(length(p)-.44,.33-length(p-vec2(.20,.10)));
  return abs(fract(p.x*1.5+p.y*1.5)-.5)*.5-.13;
}
void main(){
  if(worldOf(vP)<.5)discard;
  vec3 d=vP-cameraPosition; float D=length(d),burst_=clamp(uRoomBurst*1.7-.7*min(D/170.,1.),0.,1.); vec3 rd=d/D,N=normalize(vN); float In=uWorld<.5?max(D-gateHit(rd),0.):D; /* metres of the room's own air */ if(!gl_FrontFacing)N=-N; vec3 m=abs(vM),L=vL; float k=vForm.y,px=D*.0016,fine=smoothstep(60.,12.,D);
  float white=uWhite*step(8.5,vLook.x); bool plump_=k>3.5&&k<6.5; vec3 c=PAINT[int(clamp(vLook.x,0.,8.)+.5)]; c=mix(c,c.zxy,.06*(vLook.y-.5)); c=mix(c,vec3(.93,.955,.93),white); vec3 cream=vec3(1.5,1.38,1.12),wood=vec3(.86,.60,.36),gilt=vec3(1.05,.62,.18); bool stone=uPlay<.5&&uDark<.5; float seam=0.,metal=0.; if(stone){c=STONE[int(clamp(vLook.x,0.,8.)+.5)]; cream=gilt; wood=gilt;}
  // which face, and where on it
  vec2 f,h; if(m.z>m.x&&m.z>m.y){f=L.xy;h=vSize.xy;}else if(m.x>m.y){f=L.zy;h=vSize.zy;}else{f=L.xz;h=vSize.xz;} float s=min(h.x,h.y),flat_=smoothstep(.80,.97,max(m.x,max(m.y,m.z))),ao=1.;
  if(k<.5){ // blocks: a sunk border, and a picture let into the face in pale wood
    vec2 e=h-abs(f); float in_=min(e.x,e.y)/s-.20,w=px/s+.012,line=smoothstep(.035+w,.018,abs(in_)); c=mix(c,c*c*.8,line*flat_*.75); ao*=1.-.35*line*flat_;
    if(max(h.x,h.y)/s<1.7&&vLook.z>-.5){float g=picture(f/s*.92,vLook.z),pic=smoothstep(w,-w,g); c=mix(c,vLook.x>6.5&&vLook.x<7.5?PAINT[2]:cream,pic*flat_); ao*=1.-.4*flat_*smoothstep(.05+w,.0,abs(g));}
  }else if(k<3.5){float band=smoothstep(px/s+.02,.0,abs(abs(L.z)/vSize.z-.62)-.06)*step(m.z,.5); c=mix(c,cream,band*step(.5,fract(vLook.y*7.)));}
  float wear=vForm.x*vForm.x*smoothstep(.62,.80,vn(L*1.7/s+vLook.y*50.)+.22*vn(L*14.)*fine)*step(k,3.5)*(1.-white); c=mix(c,wood,wear*.6);
  if(stone){ // clouded like marble, with veins; the gold has rubbed through along the edges
    float z=.55/max(s,.5); vec3 q=L*z+vLook.y*40.; q+=.8*vec3(vn(q*1.7),vn(q*1.7+5.),vn(q*1.7+11.)); float a=vn(q*1.3)*.74+vn(q*3.1)*.20+vn(q*9.)*.06,w=max(fwidth(a)*1.2,.004); seam=smoothstep(w*1.8,w*.3,abs(a-.5))*smoothstep(.05,.012,w); c*=.55+.80*a;
    metal=clamp(wear+smoothstep(.80,.98,vForm.x)*.55*step(k,3.5),0.,1.); c=mix(c,gilt*(.8+.4*vn(L*9.)),metal); seam*=(1.-metal)*smoothstep(130.,30.,D); }
  if(uDark>.5){float cloud=vn(L*.7/max(s,.5)+vLook.y*30.); c=mix(mix(vec3(.030,.045,.17),vec3(.10,.028,.17),vLook.y),c*c*.22,.35)*(.65+.8*cloud); metal=smoothstep(.74,.98,vForm.x)*.5*step(k,3.5); c=mix(c,vec3(.95,.40,.13),metal*(.35+.65*vn(L*2.3))); wear=0.;}
  float grain=vn(vec3(L.x*1.2,L.y*16.,L.z*16.)+vLook.y*30.)*.5+vn(L*vec3(5.,60.,60.))*.5; c*=mix(1.,1.+.16*(grain-.5)*fine*(1.-.7*white),step(k,3.5));
  if(plump_){float fuzz=vn(L*38./max(s,.3)); c*=.93+.14*fuzz*fine;}
  vec3 H=normalize(uRoomDeep),out_=vP-uGateAt,fire=normalize(uGateAt+H*(max(dot(out_,H),0.)+42.)-vP); bool toy=uPlay>.5&&uWhite<.5; // the playroom: the fire is its only light
  vec3 from=toy?fire:sunDir(); float sun=dim(vP,from,vOcc),open=(1.-.85*shut(vP,N,vNear))*(1.-.5*shut(vP,N,vOcc)); vec4 lead=vec4(uHeroPos,1.3); sun*=dim(vP,from,lead);
  float plump=plump_?1.:0.; vec3 glow=vec3(0.);
  if(uDark>.5){ // windows: every face has floors and rooms, whatever its size, so a large block is a city
    vec3 warm=mix(vec3(3.1,1.45,.36),vec3(2.5,1.75,.95),fract(vLook.y*13.)); float beat=.75+.5*uRoomPulse+.3*uLife;
    if(k<3.5&&flat_>.01){ float g=clamp(s*.30,.34,1.25); vec2 q=f/vec2(g,g*1.45),id=floor(q),w=(fract(q)-.5)*vec2(g,g*1.45); float r=hh(vec3(id,floor(vLook.y*97.)+dot(floor(vM*1.5+.5),vec3(3.,5.,7.)))),top=max(abs(w.x)-g*.24,w.y>g*.12?length(vec2(w.x,w.y-g*.12))-g*.24:-w.y-g*.44),pane=smoothstep(px,-px,top),bar=smoothstep(.02+px,.012,abs(w.x))+smoothstep(.02+px,.012,abs(w.y));
      float on=smoothstep(.52,.48,r-.12*uLife)*(.35+.65*fract(r*17.))*(.82+.18*sin(uTime*(.3+r)+r*50.)),inside=smoothstep(-.6,.5,w.y/g+.3); vec2 e=h-abs(f); float in_=smoothstep(g*.25,g*.45,min(e.x,e.y)),fade=clamp(px*3.4/g-.15,0.,1.);
      vec3 pane_=warm*on*(.45+.8*inside)*(1.-.7*clamp(bar,0.,1.)*(1.-fade)); glow+=mix(pane_*pane+warm*on*.10*exp(-max(top,0.)*7./g),warm*.17,fade)*in_*flat_*beat; }
    if(k>3.5)glow+=c*0.+PAINT[int(clamp(vLook.x,0.,8.)+.5)]*vec3(1.5,1.1,.9)*(.40+.55*pow(clamp(-dot(N,rd),0.,1.),1.5))*beat;
  }
  float face=clamp(-dot(N,rd),0.,1.); if(stone)glow+=seam*vec3(1.55,.72,.20)*(.30+.40*uRoomPulse+2.0*burst_);
  if(plump_&&uDark<.5&&white<.5){ float rib=abs(fract(atan(L.y,L.x)*2.8648)-.5),line=smoothstep(.16+px*3.,.02,abs(rib-.25))*smoothstep(0.,.3,length(L.xy)/s)*fine; glow+=c*(.10+.22*uRoomPulse+.95*burst_)*(toy?.45:1.)*(.35+.75*pow(face,1.6))*(1.+1.1*line); c*=1.-.22*line; } // the plump ones are lanterns
  float ember=clamp(dot(N,fire)*.72+.28,0.,1.); ember*=ember*(.6+.4*ember); if(toy)ember*=1.9*sun*mix(.45,1.15,smoothstep(-50.,110.,dot(out_,H))); vec3 lit=glow+(c+.05)*ember*open*(.80+.25*uRoomPulse+.15*uLife+1.05*burst_)*mix(mix(vec3(2.1,.92,.36),vec3(1.25,.55,.28),uPlay),vec3(4.2,1.7,.75),uDark)+roomLit(c,N,rd,toy?0.:sun,open*ao,plump*.7)*(toy?1.:1.-.62*smoothstep(30.,130.,In)); float nv=clamp(-dot(N,rd),0.,1.),fr=pow(1.-nv,4.);
  // Against the fire: the further in, the darker the body and the brighter its edge
  float against=smoothstep(.72,.985,dot(rd,roomHeart())); lit+=mix(mix(vec3(1.9,.78,.26),vec3(2.0,.70,.42),uPlay),vec3(1.9,.50,.12),uDark)*against*(pow(1.-nv,3.)*mix(.07,.40,plump)+smoothstep(.86,1.,vForm.x)*.42*step(k,3.5))*smoothstep(15.,60.,In)*(.55+.25*uRoomPulse+.75*burst_)*open;
  if(uWhite>.5){ // white on white
    float pick_=fract(vLook.y*7.13); vec3 hue=pick_<.38?vec3(1.7,.50,.36):pick_<.70?vec3(1.7,1.0,.30):pick_<.86?vec3(1.6,.42,.80):vec3(.30,1.35,1.05); float way=.62+.35*uRoomPulse+.5*burst_,inlay=0.,edge_=0.,wall_=0.,u=1.;
    if(k>6.5){ vec2 p=L.xy,hh2=vSize.xy; wall_=1.; u=hand_(hh2); int kind=int(k-6.5); float dh=holeAt(p/hh2,kind,hh2),hand=fract(vLook.y*3.7),near_=smoothstep(230.*u,90.*u,D),e=max(.05*u,px*1.2); vec2 b=(hh2-abs(p))/u;
      if(m.z>.6&&near_>.0){ vec3 at=vec3(0.); for(int i=0;i<3;i++){vec2 o=p+e*vec2(i==1,i==2); at[i]=plaster(o,hh2,holeAt(o/hh2,kind,hh2),hand,u);} float h0=at.x,hx=at.y,hy=at.z;
        vec3 Yv=normalize(cross(N,vX))*sign(vM.z); N=normalize(N-near_*(vX*(hx-h0)+Yv*(hy-h0))/e*.8); ao*=mix(1.,hand<.36?clamp(1.+h0/u*.80,.55,1.):clamp(.84+.45*h0/u,.6,1.),near_);
        if(hand<.36){vec2 n=max(floor(hh2/(1.7*u)+.5),1.),s2=hh2/n,id=floor((p+hh2)/(2.*s2)),q=(s2-abs(mod(p+hh2,2.*s2)-s2))/u; float r=hh(vec3(id,floor(vLook.y*511.))); glow+=hue*smoothstep(.84,1.,min(q.x,q.y))*step(r,.035)*step(3.6,dh/u)*way*.7*near_;} // a few of them are lit from behind
      }
      ao*=(1.-.34*exp(-max(b.x-.8,0.)/2.6))*(1.-.34*exp(-max(b.y-.8,0.)/2.6)); edge_=exp(-max(dh,0.)/(1.1*u)); if(m.z<.6)edge_=1.;
      inlay=max(smoothstep(.93,1.,vForm.x)*.55,smoothstep(.075*u+px,.035*u,abs(dh-.62*u))*step(.6,m.z)); c=mix(c,c*hue/1.55,.16*exp(-max(dh,0.)/(.9*u))*(.7+.6*burst_)); } // a thin bright line round the way through
    // The plaster itself: worked by hand, never quite even.
    if(white>.5&&D<70.){vec3 q=vP*1.7; float a0=vn(q)+.4*vn(vP*7.); vec3 bump=vec3(vn(q+vec3(.35,0.,0.))+.4*vn(vP*7.+vec3(.6,0.,0.)),vn(q+vec3(0.,.35,0.))+.4*vn(vP*7.+vec3(0.,.6,0.)),vn(q+vec3(0.,0.,.35))+.4*vn(vP*7.+vec3(0.,0.,.6)))-a0; N=normalize(N-bump*.16*smoothstep(70.,15.,D));}
    float facing=dot(N,sunDir()); vec3 s_=vec3(0.); float nl=smoothstep(-.06-.5*plump,.85,facing); if(nl>0.)s_=whiteSun(vP,normalize(vN)*(gl_FrontFacing?1.:-1.))*sun;
    vec3 body=mix(c*c*.35+c*.65,c,nl),shade_=whiteShade(vP,N,In); float hold=mix(1.,open*ao,.82); shade_*=mix(shade_*1.15,vec3(1.),clamp(hold*1.2,0.,1.))*hold;
    lit=glow+body*(vec3(1.66,1.57,1.38)*nl*s_+shade_)+c*vec3(.60,.20,.12)*4.*s_.g*(1.-s_.g)*nl*.14; lit=mix(lit,hue*way*.45,inlay*.7); }
  vec3 R=reflect(rd,N);
  lit+=roomFar(R)*(vec3((.010+.14*fr)*(1.-white)+.10*uDark*(.3+fr))+.55*metal*gilt)*open+vec3(1.6,1.45,1.2)*(1.-.75*uDark)*pow(max(dot(R,from),0.),plump>.5?14.:26.)*(plump>.5?.22:.16)*sun*(1.-white); lit+=c*fr*.35*plump; // a skin of varnish; a bloom of fluff on the soft ones
  lit+=c*uRoomPulse*(.05+.25*plump)+c*c*uHeroGlow*.25/(1.+dot(uHeroPos-vP,uHeroPos-vP)*.04);
  vec3 col=roomSeen(lit,rd,In); if(uWorld<.5)col=toRoom(col,rd,gateHit(rd)); gl_FragColor=vec4(col,1.);
}`

export function createToys(ctx, gate, own, roomGLSL) {
  const {THREE, water, quality} = ctx, phone = quality.name === "phone", S = 38, REACH = phone ? 2 : 3, object = new THREE.Group(), V = THREE.Vector3, {lines, reach} = outlines()
  const data = new Float32Array(M * 2 * lines.length * 4); lines.forEach((l, k) => l.forEach((p, i) => data.set([p[0], p[1], p[2], p[3], p[4], p[5], 0, 0], (k * M * 2 + i * 2) * 4)))
  const table = new THREE.DataTexture(data, M * 2, lines.length, THREE.RGBAFormat, THREE.FloatType); table.needsUpdate = true
  own.uOutline = {value: table}; const settle = parts => join(parts), white = createWhite(ctx, own, reach, {settle: p => settle(p)}), uniforms = {...water.uniforms, ...gate.uniforms, ...own, uOutline: {value: table}}, head = water.glsl + gateGLSL + roomGLSL + softGLSL, NAMES = ["iAt", "iSize", "iTurn", "iLook", "iOcc", "iNear"], MAX = 3200
  const materials = Object.fromEntries(Object.keys(ROOMS).map(as => [as, new THREE.ShaderMaterial({uniforms, vertexShader: VERT, fragmentShader: water.glsl + gateGLSL + roomText(as) + softGLSL + whiteGLSL + FRAG, side: THREE.DoubleSide})]))
  const level = (step, caps, bend) => {
    const {p, ix} = toyGrid(step, caps, bend)
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix)
    const b = NAMES.map(x => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(x, a); return a }), of = Object.fromEntries(Object.entries(materials).map(([as, material]) => { const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = -60; mesh.userData.shadow = false; mesh.visible = false; object.add(mesh); return [as, mesh] }))
    return {g, b, of, mesh: of.play, n: 0}
  }
  const levels = [level(phone ? 2 : 1, phone ? [0, .5, .9] : [0, .5, .8, .96], phone ? [1, .5, 0] : [1, .66, .33, 0]), level(2, [0, .55, .92], [1, .5, 0]), level(4, [0], [1, 0])]
  const wings = createWings(ctx, gate, own, head); object.add(wings.object)
  const unicorn = createUnicorn(ctx, uniforms, head), ride = {at: new V(), a: 0, t: -1, lift: 0, want: 0, n: 0, R: 50, miss: 0, on: false}, ball_ = new THREE.Sphere(); object.add(unicorn.mesh)

  const O = new V(), X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1), base = new THREE.Quaternion(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p = new V(), c = new V(), e = new V(), ax = new V()
  let mood = "play", seed = 1, cells = new Map(); const bursts = []
  const hash = (i, j, k, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683) ^ Math.imul(s + seed, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
  const VAST = 3.4, FAR = 152, vast = i => i > 2000 // cells counted from 4000 belong to the second lattice, the same heaps at cathedral size
  const place = (i, j, k, out) => { const w = vast(i) ? FAR : S; return out.copy(O).addScaledVector(X, ((vast(i) ? i - 4000 : i) + .5) * w).addScaledVector(Y, (j + .5) * w).addScaledVector(Z, (k + .5) * w) }
  const cellOf = (at, out) => { c.subVectors(at, O); return out.set(Math.floor(c.dot(X) / S), Math.floor(c.dot(Y) / S), Math.floor(c.dot(Z) / S)) }
  // What hangs in one cell. Made when first asked for.
  function cell(i, j, k) {
    const key = (i + 5000) * 1e8 + (j + 5000) * 1e4 + k + 5000; let made = cells.get(key); if (made) { cells.delete(key); cells.set(key, made); return made }
    if (cells.size > 2600) for (const old of cells.keys()) { cells.delete(old); if (cells.size <= 1300) break } // the longest unseen half goes, never what hangs around us
    let n = 10; const R = () => hash(i, j, k, n++), pick = (...a) => a[Math.floor(R() * a.length)], parts = [], add = (x, y, z, sx, sy, sz, shape, paint, turnY = 0, tilt = 0) => parts.push({p: new V(x, y, z), s: [sx, sy, sz], shape, paint: paint ?? Math.floor(R() * 9), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * (R() - .5), turnY, tilt * (R() - .5))), h: R(), pic: Math.floor(R() * 5.99) - (R() < .25 ? 9 : 0)})
    const loose = (many, r0, r1, size) => { for (let a = 0; a < many; a++) { const u = R() * 2 - 1, w = R() * TAU, r = r0 + (r1 - r0) * R(), l = Math.sqrt(1 - u * u), z = size * (.5 + R() * R() * 2), shape = mood === "exact" ? pick(SQUARE, ROUND, WEDGE, ARCH, MOON, SQUARE) : mood === "dark" ? pick(STAR, MOON, SQUARE, ROUND) : pick(STAR, STAR, STAR, HEART, SQUARE, MOON, ROUND); add(r * l * Math.cos(w), r * u, r * l * Math.sin(w), z, z, z * (shape > 3 ? .42 : shape ? .5 : 1), shape, undefined, R() * TAU, 5) } }
    const big = vast(i) ? VAST : 1, type = big > 1 ? R() * .9 : R()
    if (type < .25) { // a tower that no hand built
      const many = 5 + Math.floor(R() * 4), w = 2 + R() * 1.6; let y = -many * w * .98
      for (let a = 0; a < many; a++) { const s = w * (.72 + .5 * R()), tall = pick(1, 1, .5, .62), shape = pick(SQUARE, SQUARE, SQUARE, ROUND, ARCH); y += s * tall; if (shape === ROUND) { add(0, y, 0, s * .9, s * .9, s * tall, ROUND); parts[parts.length - 1].q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)) } else add((R() - .5) * w * .5, y, (R() - .5) * w * .5, s, s * tall, s * (shape === ARCH ? .5 : 1), shape, undefined, R() * TAU, .06); y += s * tall + .12 * w }
      add(0, y + w * .8, 0, w * .95, w * .9, w * .9, mood === "exact" ? WEDGE : pick(WEDGE, WEDGE, STAR), undefined, R() * TAU); if (parts[parts.length - 1].shape === STAR) parts[parts.length - 1].s[2] *= .45; loose(5, w * 2.4, 13, .5)
    } else if (type < .42) { // one block as large as a house, tossed, with its small company
      const s = 6.5 + 3.2 * R(); add(0, 0, 0, s, s, s, SQUARE, undefined, R() * TAU, 1.6); loose(13, s * 1.75, s * 2, .55)
    } else if (type < .60) { // arch on arch
      const w = 2.8 + R() * .8, rows = 3; for (let r = 0; r < rows; r++) for (let a = 0; a < rows - r; a++) { const x = (a - (rows - r - 1) / 2) * w * 2.12, y = (r - 1) * w * 2.12; add(x, y, 0, w, w, w * .62, ARCH, undefined, 0, .03); if (R() < .6) add(x, y - w * .35, 0, w * .34, w * .34, w * .16, mood === "play" ? pick(STAR, HEART) : MOON, undefined, 0, .3) }
      add(0, w * 3.7, 0, w * .9, w * .8, w * .6, WEDGE); loose(4, w * 3.8, 13.5, .5)
    } else if (type < .76) { // a stair that winds round nothing
      const many = 15, r = 5.2 + R() * 2; for (let a = 0; a < many; a++) { const w = a * .5; add(Math.cos(w) * r, (a - many / 2) * 1.35, Math.sin(w) * r, 2.1, .52, 1.1, SQUARE, a % 9, -w, .02); parts[parts.length - 1].pic = -1 } const s = 2.6; add(0, 0, 0, s, s, s * .42, mood === "play" ? pick(STAR, HEART, MOON) : MOON, pick(8, 4, 1), R() * 6)
    } else if (type < .90) { loose(6, 4, 13, 2.1); loose(12, 3, 15, .6) } // plump ones
    else loose(16, 2, 17, .42)
    // stand it on any of its sides
    const lie = new THREE.Quaternion().setFromAxisAngle(ax.set(pick(0, 1), 0, pick(0, 1) + .001).normalize(), pick(0, 1, 2, 3) * Math.PI / 2).multiply(q2.setFromAxisAngle(new V(0, 1, 0), R() * TAU)).premultiply(base)
    if (big > 1) parts.splice(0, parts.length, ...parts.filter(o => Math.max(...o.s) > .9)); for (const o of parts) { o.p.multiplyScalar(big); o.s = o.s.map(x => x * big) }
    const at = place(i, j, k, new V()); if (big === 1) { const I = Math.floor((i + .5) * S / FAR), J = Math.floor((j + .5) * S / FAR), K = Math.floor((k + .5) * S / FAR); if (place(I + 4000, J, K, ax).distanceTo(at) < 52) parts.length = 0 } // room for the vast ones
    for (const o of parts) { o.p.applyQuaternion(lie); o.q.premultiply(lie) }
    made = {at, parts, r: join(parts)}; cells.set(key, made); return made
  }
  // What each piece needs to know of its neighbours: which one stands before the sun and which one stands nearest. Returns how far they reach.
  function join(parts) {
    const light = mood === "white" ? own.uWhiteSun.value : mood === "play" ? own.uRoomDeep.value : ctx.water.uniforms.uSun.value; let reach = 0
    for (const o of parts) { o.ball = Math.hypot(...o.s) * (o.shape ? .78 : .86); o.edge = Math.min(...o.s) * (o.shape >= STAR ? .55 : .17); reach = Math.max(reach, o.p.length() + o.ball); o.spin = o.h * 57 % 1 < .5 ? 1 : -1 }
    for (const o of parts) { let a = 0, b = 0; o.occ = [0, 0, 0, .001]; o.near = [0, 0, 0, .001]
      for (const x of parts) { if (x === o) continue; ax.subVectors(x.p, o.p); const D = ax.length(), along = ax.dot(light), r = x.ball * .86, side = Math.sqrt(Math.max(0, D * D - along * along)), k1 = along > 0 ? r / (side + r * .3 + .1 * o.ball) / (1 + along * .03) : 0, k2 = r * r / (D * D); if (k1 > a) { a = k1; o.occ = [ax.x, ax.y, ax.z, r] } if (k2 > b) { b = k2; o.near = [ax.x, ax.y, ax.z, r] } } }
    return reach
  }
  // THE AVENUE: two strands wind round the way in and go on winding, wider and larger, toward the burning blossom at the end.
  // It turns about the opening toward whoever looks in, so that one looks straight down it from every side.
  let avenue = [], sway = 0; const LINKS = 9, bend = new THREE.Quaternion(), goal = new THREE.Quaternion() , roll = new THREE.Quaternion(), ahead = new V(), side1 = new V(), axis = new V(0, 0, -1)
  function wind() {
    let n = 1; const R = () => hash(77, 5, 9, n++), dir = new V(), out = new V(), across = new V(), light = mood === "play" ? dir.copy(Z).negate().clone() : ctx.water.uniforms.uSun.value; avenue = []; let z = 15, w = R() * TAU
    for (let l = 0; l < LINKS; l++) { const parts = [], from = z, half = 9 + l * 2.6, at = new V().copy(O).addScaledVector(Z, -(z + half))
      while (z < from + half * 2) { const deep = z / 120, size = 1.5 + 1.5 * deep; w += .33 + .09 * R(); z += .85 + .75 * deep
        for (let side = 0; side < 2; side++) { const a = w + side * Math.PI + .25 * R(), r = 15.5 + 5 * deep + 2.6 * Math.sin(z * .045 + side * 2) + 1.6 * R(), soft = side && R() < .5, tall = R() < .16, s = size * (.7 + .75 * R())
          dir.copy(X).multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)); across.copy(X).multiplyScalar(-Math.sin(a)).addScaledVector(Y, Math.cos(a)); out.copy(dir).multiplyScalar(r).addScaledVector(Z, -(z + side * .6) + from + half)
          const shape = soft ? (mood !== "dark" ? [STAR, STAR, HEART, MOON][Math.floor(R() * 4)] : (mood === "dark" ? [STAR, MOON, STAR, HEART] : [MOON, ROUND, WEDGE, ARCH])[Math.floor(R() * 4)]) : tall ? ARCH : R() < .22 ? ROUND : R() < .2 ? WEDGE : SQUARE, q0 = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(across, dir, ax.crossVectors(across, dir))).multiply(q2.setFromEuler(new THREE.Euler((R() - .5) * .5, (R() - .5) * .6, (R() - .5) * .35)))
          parts.push({p: out.clone(), a, r, z: z + side * .6, q0, o0: null, n0: null, s: soft ? [s, s, s * .42] : tall ? [s * 1.5, s * 1.5, s * .8] : [s * 1.45, s * (.36 + .5 * R() * R()), s * .85], shape, paint: Math.floor(R() * 9), q: q0, h: R(), pic: Math.floor(R() * 5.99) - 5}) } }
      let reach = 0; for (const o of parts) { o.ball = Math.hypot(...o.s) * (o.shape ? .78 : .86); o.edge = Math.min(...o.s) * (o.shape >= STAR ? .55 : .17); reach = Math.max(reach, o.p.length() + o.ball); o.spin = R() < .5 ? 1 : -1; o.occ = [0, 0, 0, .001]; o.near = [0, 0, 0, .001]; let a = 0, b = 0
        for (const x of parts) { if (x === o) continue; ax.subVectors(x.p, o.p); const D = ax.length(), along = ax.dot(light), r = x.ball * .8, off = Math.sqrt(Math.max(0, D * D - along * along)), k1 = along > 0 ? r / (off + r * .3 + .1 * o.ball) / (1 + along * .05) : 0, k2 = r * r / (D * D); if (k1 > a) { a = k1; o.occ = [ax.x, ax.y, ax.z, r] } if (k2 > b) { b = k2; o.near = [ax.x, ax.y, ax.z, r] } } }
      for (const o of parts) { o.o0 = new V(...o.occ); o.n0 = new V(...o.near) } avenue.push({at, parts, r: reach + 9, z: from + half, link: true}) }
  }
  // Where every piece of it stands now. want = which way its far end should lie; spread = how far the song has blown it open
  function swing(t, want, k, spread, close = 1, rest = false) { // close: seen from far off the strands draw together, so that they stand well inside the opening
    ahead.copy(Z).negate(); const most = .42, along = want.dot(ahead); side1.copy(want); if (along < most) side1.addScaledVector(ahead, most - along).normalize()
    goal.setFromUnitVectors(ahead, side1); bend.slerp(goal, k); own.uRoomDeep.value.copy(ahead).applyQuaternion(bend); sway = t * .045
    axis.copy(own.uRoomDeep.value); roll.setFromAxisAngle(ahead, -sway).premultiply(bend); if (mood === "white" && !rest) white.face(bend)
    for (const l of avenue) { l.at.copy(axis).multiplyScalar(l.z).add(O)
      for (const o of l.parts) { const a = o.a + sway, r = o.r * close * (1 + spread * (.16 + .30 * o.h)); o.p.copy(ahead).multiplyScalar(o.z).addScaledVector(X, Math.cos(a) * r).addScaledVector(Y, Math.sin(a) * r).applyQuaternion(bend).add(O).sub(l.at)
        o.q.copy(roll).multiply(o.q0); side1.copy(o.o0).applyQuaternion(roll); o.occ[0] = side1.x; o.occ[1] = side1.y; o.occ[2] = side1.z; side1.copy(o.n0).applyQuaternion(roll); o.near[0] = side1.x; o.near[1] = side1.y; o.near[2] = side1.z } }
  }
  const room_ = (at, ball) => { if (mood === "white") return 1; side1.subVectors(at, O); const D = side1.length(); if (D > 285) return 1; const along = side1.dot(axis); if (along < -12) return 1; const off = Math.sqrt(Math.max(0, D * D - along * along)) - ball; return Math.min(1, Math.max(0, (off - 21 - D * .035) / 6)) } // heaps shrink out of its way
  // In the white room the unicorn runs far off, along the walls of other rooms. Left behind, or come too near, it moves on, but only where nobody sees it.
  const spot = new V(), ray = new V(), sees = (from, to) => { ray.subVectors(to, from); const L = ray.length(); ray.divideScalar(L); let t = 1; for (let n = 0; n < 16; n++) { const r = white.clear(from.x + ray.x * t, from.y + ray.y * t, from.z + ray.z * t); if (r < .5) return false; t += Math.max(1, r * .9); if (t >= L) return true } return false }
  const ringAt = (a, out) => out.copy(spot).addScaledVector(Z, -Math.cos(a) * 24).addScaledVector(X, Math.sin(a) * 24).addScaledVector(Y, 4)
  const glimpse = eye => { let k = 0; for (const a of [-.9, -.4, .1, .6]) if (sees(eye, ringAt(a, side1))) k++; return k } // how much of its next run can be seen from here
  const settleRide = () => { ride.at.copy(spot); ride.R = 24; ride.a = -1; ride.lift = ride.want = 0; ride.miss = 0 }
  const enter = () => { let best = -1, x = 0, y = 0, z = 0; const eye = p.copy(O).addScaledVector(Z, -3).clone() // where one sees it from the opening, far down between the walls
    for (let n = 0; n < 24; n++) { const w = ((n * .618) % 1 - .5) * .85, u = ((n * .383) % 1 - .5) * .55, far = 62 + (n * .27 % 1) * 40; spot.copy(O).addScaledVector(Z, -Math.cos(w) * far + 24).addScaledVector(X, Math.sin(w) * far).addScaledVector(Y, u * far); const k = glimpse(eye); if (k > best) { best = k; x = spot.x; y = spot.y; z = spot.z } if (k > 3) break }
    spot.set(x, y, z); settleRide() }
  const stray = (eye, lens) => { const D = unicorn.at.distanceTo(eye); if (!ride.n || D > 45 && D < 170 || D < 240 && lens.containsPoint(unicorn.at)) return; ride.miss++
    for (let n = 0; n < 4; n++) { const w = (n + ride.miss * 4) * 2.4 + D, u = Math.sin((n + ride.miss) * 1.7) * .4, l = Math.sqrt(1 - u * u); spot.copy(eye).addScaledVector(X, Math.cos(w) * l * 88).addScaledVector(Z, Math.sin(w) * l * 88).addScaledVector(Y, u * 88); ringAt(-1, side1); ball_.center.copy(side1); ball_.radius = 9; if (lens.intersectsSphere(ball_) || white.clear(side1.x, side1.y, side1.z) < 4) continue; if (ride.miss > 60 || glimpse(eye) > 1) return settleRide() } }
  const aside = at => { const d = at.distanceTo(gate.at) - gate.R; return d > 9 ? 1 : 1 - gate.uniforms.uGateOpen.value * Math.min(1, Math.max(0, (9 - d) / 4)) }
  // The small and middle ones tumble with the drum: they hang still and turn one step on each kick, quick, then hold again. The kicks of a song
  // come unevenly, so none is guessed; each is read from the room's pulse as it rises. With no drum for a while, or less motion, the small
  // ones turn slowly on and the middle ones rest, as they always did.
  const drum = {was: 0, at: -9, last: -9, t: -1, from: 0, to: 0, kicked: 0, slow: 0}
  function tumble(t, pulse) {
    const d = drum, dt = d.t < 0 ? 0 : Math.min(.1, Math.max(0, t - d.t)); d.t = t; pulse = Number.isFinite(pulse) ? pulse : d.was
    if (!ctx.reduced && pulse - d.was > .035 && pulse > .08 && t - d.last > .22) { d.last = d.at = t; d.from = d.kicked; d.to = Math.max(d.to, d.kicked) + 1 }
    d.was = pulse; const k = Math.min(1, (t - d.at) / .1); d.kicked = d.from + (d.to - d.from) * k * k * (3 - 2 * k)
    if (ctx.reduced || t - d.last > 2.5) d.slow += dt * .4
    return d
  }
  // A snare blows up the plump ones, stars, hearts and moons, like balloons: within .06 s, and they sink back. Never with less motion.
  const puff = {was: 0, last: -9, t: -1, aim: 0, k: 0}
  function swell(t, snare) {
    const d = puff, gap = d.t < 0 ? 0 : Math.max(0, t - d.t), dt = Math.min(.1, gap); d.t = t; snare = Number.isFinite(snare) ? snare : 0; d.aim *= Math.exp(-gap / .12); if (gap > .5) d.k = d.aim // nobody saw the room meanwhile
    if (!ctx.reduced && snare > .35 && snare > d.was + .1 && t - d.last > .25) { d.last = t; d.aim = .6 + .6 * Math.min(1, snare) } d.was = snare
    return d.k += (d.aim - d.k) * (1 - Math.exp(-dt / .03))
  }
  const spread = (t, at) => { let k = 0; for (const b of bursts) { const a = (t - b.t - at.distanceTo(b.at) / 40) / 4.5; if (a > 0 && a < 1) k = Math.max(k, Math.sin(Math.PI * Math.pow(a, .55)) ** 2) } return k }
  // How far apart a heap will stand at that time, as lay() draws it: the great moment that is due runs out from the lead
  const opened = (o, when, due, lead) => { const a = (when - due - o.at.distanceTo(lead) / 40) / 4.5, next = a > 0 && a < 1 ? Math.sin(Math.PI * Math.pow(a, .55)) ** 2 : 0, blown = when > due ? Math.max(.85 * Math.exp(-(when - due) * .5), own.uRoomBurst.value) : own.uRoomBurst.value
    return Math.max(next, spread(when, o.at), .11 + .5 * blown + .11 * Math.sin(when * .42 + (o.at.x + o.at.y * .7 + o.at.z * .4) * .05)) * (o.parts[0]?.s[0] && o.r > 40 ? .3 : 1) }
  return {
    object, S, unicorn: unicorn.mesh, of: as => levels.map(l => l.of[as]),
    swing,
    align(s, as) { mood = as; for (const l of levels) { l.mesh.visible = false; l.mesh = l.of[ROOMS[as] ? as : "exact"] } seed = s | 0; cells = new Map(); O.copy(gate.at); X.copy(gate.X); Y.copy(gate.Y); Z.copy(gate.N);
      base.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); bend.identity(); if (mood === "white") { avenue = []; white.align(s, O, X, Y, Z) } else wind(); swing(0, ahead.copy(Z).negate().clone(), 1, 0); wings.align(); ride.on = false },
    // The unicorn runs a wide ring round the lead, across the view to begin with, and climbs over what is in its way.
    run(t, lead) {
      const dt = ride.on ? Math.min(.05, Math.max(0, t - ride.t)) : 0; ride.t = t; if (!ride.on) { ride.on = true; ride.a = -.62; ride.at.copy(lead); ride.n = 0 }
      const pale = mood === "white", glad = pale || mood === "play"; if (!pale) { ride.at.copy(ride.n ? ride.at : lead).lerp(lead, 1 - Math.exp(-dt * .5)); ride.R = 50 } else if (!ride.n) enter()
      ride.a += dt * 3.75 / ride.R; const R = ride.R, a = ride.a, at = unicorn.at
      const put = (a, lift) => at.copy(ride.at).addScaledVector(Z, -Math.cos(a) * R).addScaledVector(X, Math.sin(a) * R).addScaledVector(Y, 4 + 3 * Math.sin(a * 2.3) + lift)
      if (glad && ride.n++ % 15 === 0) { // it looks four seconds ahead at several heights and takes the nearest one that is free
        let best = -1e9; for (let i = -4; i <= 4; i++) { const lift = i * 5; let free = 7; for (let s = 0; s < 5; s++) { put(a + s * .075, lift); free = Math.min(free, this.clear(at.x, at.y, at.z)) } const good = free - Math.abs(lift - ride.want) * .06 - Math.abs(lift) * .03; if (good > best) { best = good; ride.want = lift } }
        if (ride.n === 1) ride.lift = ride.want }
      ride.lift += Math.max(-5 * dt, Math.min(5 * dt, (ride.want - ride.lift) * dt * 1.3)); put(a, ride.lift)
      unicorn.way.copy(Z).multiplyScalar(Math.sin(a)).addScaledVector(X, Math.cos(a)).addScaledVector(Y, .17 * Math.cos(a * 2.3)); if (!pale && !unicorn.visits) unicorn.size.value = 4.6; unicorn.mesh.visible = glad
      if (pale) { side1.subVectors(ride.at, lead); const D = at.distanceTo(lead); if (D < 70) ride.at.addScaledVector(side1.normalize(), dt * 7 * Math.min(1, (70 - D) / 25)) } // it keeps its distance
      if (glad && unicorn.gallop(t, lead, (x, y, z, when, due) => this.clear(x, y, z, pale ? null : o => 1 + .75 * opened(o, when, due, lead)), water.portal.cam)) { c.copy(at); side1.subVectors(at, lead); ride.a = Math.atan2(side1.dot(X), -side1.dot(Z)); put(ride.a, ride.lift); ride.at.add(c.sub(at)); at.add(c) } // after a visit its ring goes on from there
    },
    release(t, at) { bursts.push({t, at: at.clone()}); if (bursts.length > 5) bursts.shift() },
    clear(x, y, z, wide /* how far a heap is blown open, where it is asked for as it is drawn; else as it rests */) { if (mood === "white") return white.clear(x, y, z); p.set(x, y, z); c.subVectors(p, O); const I = Math.floor(c.dot(X) / S + .5), J = Math.floor(c.dot(Y) / S + .5), K = Math.floor(c.dot(Z) / S + .5); let best = 99
      const i0 = 4000 + Math.floor(c.dot(X) / FAR), j0 = Math.floor(c.dot(Y) / FAR), k0 = Math.floor(c.dot(Z) / FAR)
      for (let n = 0; n < 9; n++) { const o = n < 8 ? cell(I - (n & 1), J - (n >> 1 & 1), K - (n >> 2)) : cell(i0, j0, k0), dx = x - o.at.x, dy = y - o.at.y, dz = z - o.at.z, g = wide ? wide(o) : 1, far = Math.sqrt(dx * dx + dy * dy + dz * dz) - o.r * g; if (far > best || far > 12) { best = Math.min(best, Math.max(far, 1)); continue } for (const a of o.parts) { const u = dx - a.p.x * g, v = dy - a.p.y * g, w = dz - a.p.z * g, d = Math.sqrt(u * u + v * v + w * w) - a.ball; if (d < best && room_(ax.copy(a.p).add(o.at), a.ball) > .05) best = d } }
      for (const o of avenue) { const dx = x - o.at.x, dy = y - o.at.y, dz = z - o.at.z, far = Math.sqrt(dx * dx + dy * dy + dz * dz) - o.r; if (far > Math.min(best, 0)) continue; for (const a of o.parts) { const u = dx - a.p.x, v = dy - a.p.y, w = dz - a.p.z, d = Math.sqrt(u * u + v * v + w * w) - a.ball; if (d < best) best = d } } return best },
    places(x, y, z, reach, out) { const list = []; let big = null; if (mood === "white") white.near(x, y, z, reach, list); else { p.set(x, y, z); cellOf(p, e); const [a, b, d] = [e.x, e.y, e.z]
      c.subVectors(p, O); big = cell(4000 + Math.floor(c.dot(X) / FAR), Math.floor(c.dot(Y) / FAR), Math.floor(c.dot(Z) / FAR)); const bigD = big.at.distanceTo(p); if (bigD < reach) list.push([bigD - 40, big, 4.8e11 + Math.abs(Math.round(big.at.x * 7 + big.at.y * 1e4 + big.at.z * 1e7))])
      for (let k = -2; k <= 2; k++) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const o = cell(a + i, b + j, d + k); if (!o.parts.length) continue; const D = o.at.distanceTo(p); if (D < reach) list.push([D, o, 4.7e11 + (a + i + 500) * 1e6 + (b + j + 500) * 1e3 + d + k + 500]) } }
      list.sort((u, v) => u[0] - v[0]); const many = Math.min(24, list.length); for (let n = 0; n < many; n++) { const [, o, id] = list[n], t = out[n] ??= {}; t.x = o.at.x; t.y = o.at.y; t.z = o.at.z; t.radius = o === big ? 34 : Math.min(13, o.r * .85); t.id = id; t.kind = "world"; t.seed = 0; t.focus = .6; t.through = t.hold = undefined } return many },
    lay(camera, lens, ball, through, t, pulse, snare) {
      const eye = camera.position, scale = detailScale(ctx), beat = tumble(t, pulse), blown = swell(t, snare); cellOf(eye, e); const [a, b, d] = [e.x, e.y, e.z]; for (const l of levels) l.n = 0
      const wallDetail = [1 / 45, 1 / 120], toyDetail = [.20, .075]
      const gd = eye.distanceTo(gate.at), gr = gate.R * 1.35, gx = (gate.at.x - eye.x) / gd, gy = (gate.at.y - eye.y) / gd, gz = (gate.at.z - eye.z) / gd, wide = gd > gr ? Math.asin(gr / gd) : 9
      const hidden = (o, r, D) => through && wide < 3 && Math.acos(Math.min(1, Math.max(-1, ((o.x - eye.x) * gx + (o.y - eye.y) * gy + (o.z - eye.z) * gz) / Math.max(D, .1)))) > wide + Math.asin(Math.min(1, r / D))
      const put = (o, ex, whole, link) => {
        for (const s of o.parts) {
          const g = s.still ? 1 : 1 + .75 * ex; p.copy(s.p).multiplyScalar(g).add(o.at); const bob = .12 * Math.min(2, s.ball) * Math.sin(t * (.5 + .4 * s.h) + s.h * 40); if (!s.still) p.addScaledVector(Y, bob)
          const far = p.distanceTo(eye); if (far > 70 && s.ball / far < .008) continue; ball.center.copy(p); ball.radius = s.ball * 1.3; if (!lens.intersectsSphere(ball) || hidden(p, s.ball * 1.3, far)) continue
          const size = s.wall ? 1 : (link ? 1 : whole * room_(p, s.ball)) * aside(p) * (1 + (s.still ? 0 : .05) * pulse * (s.shape >= STAR ? 1.8 : .4) + (s.still || s.shape < STAR || s.shape > MOON ? 0 : blown * (s.ball < 4.5 ? .42 : .16))); if (size < .02) continue
          s.detail = s.wall ? detailLevel(s.detail, scale / Math.max(.1, far - s.ball * .75), wallDetail) : detailLevel(s.detail, scale * size * s.ball / Math.max(.1, far), toyDetail)
          const l = levels[s.detail]; if (l.n >= MAX) continue; const at = l.n++ * 4, small = s.ball < 1.6, middle = !small && s.ball < 4.5
          q.copy(s.q); if (!s.still && (small || middle && beat.kicked || ex > .001)) q.premultiply(q2.setFromAxisAngle(ax.set(s.h - .5, .8, .5 - s.h).normalize(), s.spin * ((small ? (beat.kicked + beat.slow) * (.25 + .35 * s.h) : middle ? beat.kicked * (.16 + .2 * s.h) : 0) + ex * 1.6)))
          const B = l.b; let A = B[0].array; A[at] = p.x; A[at + 1] = p.y; A[at + 2] = p.z; A[at + 3] = s.edge * size; A = B[1].array; A[at] = s.s[0] * size; A[at + 1] = s.s[1] * size; A[at + 2] = s.s[2] * size; A[at + 3] = s.shape; A = B[2].array; A[at] = q.x; A[at + 1] = q.y; A[at + 2] = q.z; A[at + 3] = q.w
          A = B[3].array; A[at] = s.paint; A[at + 1] = s.h; A[at + 2] = s.pic; B[4].array.set(s.occ, at); B[5].array.set(s.near, at); if (g > 1) for (let x = 0; x < 3; x++) { B[4].array[at + x] *= g; B[5].array[at + x] *= g }
        }
      }
      if (mood === "white") {
        if (!unicorn.visits) stray(eye, lens), unicorn.size.value = Math.min(3.4, .094 * 2 / (2.35 * camera.projectionMatrix.elements[5]) * unicorn.at.distanceTo(eye)) // never taller than a tenth of the picture
        white.each(eye, phone, o => {
          if (!o.parts.length || through && gate.N.dot(ax.subVectors(o.at, gate.at)) > o.r + 8) return; const D = o.at.distanceTo(eye); if (D - o.r > white.SEE) return
          ball.center.copy(o.at); ball.radius = o.r * (o.wall ? 1 : 1.7) + 1; if (!lens.intersectsSphere(ball) || hidden(o.at, ball.radius, D)) return
          put(o, Math.max(spread(t, o.at), .06 + .40 * own.uRoomBurst.value + .06 * Math.sin(t * .42 + (o.at.x + o.at.y * .7) * .05)), Math.min(1, Math.max(0, (white.SEE - 130 - D) / 20)), null) })
      } else {
      c.subVectors(eye, O); const a2 = 4000 + Math.floor(c.dot(X) / FAR), b2 = Math.floor(c.dot(Y) / FAR), d2 = Math.floor(c.dot(Z) / FAR), n1 = REACH * 2 + 1, n2 = 5
      const all = n1 ** 3 + n2 ** 3
      for (let n = 0; n < all + avenue.length; n++) {
        const link = n < all ? null : avenue[n - all], m = n - n1 ** 3, great = m >= 0, N = great ? n2 : n1, x = great ? m : n, i = x % N - (N >> 1), j = Math.floor(x / N) % N - (N >> 1), k = Math.floor(x / N / N) - (N >> 1), I = (great ? a2 : a) + i, J = (great ? b2 : b) + j, K = (great ? d2 : d) + k, wideR = link ? link.r : great ? 62 : 19, limit = great ? 330 : REACH * S
        if (link) p.copy(link.at); else place(I, J, K, p); if (through && gate.N.dot(ax.subVectors(p, gate.at)) > wideR) continue
        const D = p.distanceTo(eye); if (D > limit) continue; ball.center.copy(p); ball.radius = wideR; if (!lens.intersectsSphere(ball) || hidden(p, wideR, D)) continue
        const o = link ?? cell(I, J, K), ex = Math.max(spread(t, o.at), .11 + .5 * own.uRoomBurst.value + .11 * Math.sin(t * .42 + (o.at.x + o.at.y * .7 + o.at.z * .4) * .05)) * (link ? 0 : great ? .3 : 1), whole = Math.min(1, Math.max(0, (limit - D) / 14))
        put(o, ex, whole, link)
      }
      }
      for (const l of levels) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; for (const x of l.b) { x.clearUpdateRanges?.(); x.addUpdateRange?.(0, l.n * 4); x.needsUpdate = true } }
      wings.lay(eye, lens, ball)
    },
    dispose() { table.dispose(); white.dispose(); for (const m of Object.values(materials)) m.dispose(); levels.forEach(l => l.g.dispose()); wings.dispose(); unicorn.dispose() },
  }
}
