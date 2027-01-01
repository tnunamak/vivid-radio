// What the far cloud can be, and with whom. motes-towns.js owns the one cloud, brings it and draws it. This file is its repertoire.
//
// A cloud is a formation (where its two thousand motes go), a body (what each mote is when we are near), sometimes a second formation it
// turns into when the song lets go, and sometimes a host: one of the wonders we look at just then. It winds round the
// stairs, or stands round the rooms like a gown. A crown, a curtain, a river, a wheel and wings were tried too, and nobody could see what they were.
//
// One row = one meeting, as almanac.js wants them. Plain data: a new row, or one that comes from elsewhere, needs only names from here.
//   form     a name in FORMS.   turns   what it may become.   bodies  names in BODIES.   size  metres, or for a host its radius times this
//   host     families that it joins (familyOf). Without one it comes to us alone, out of the dust.
//   mood     "quiet" or "loud": it comes only when the song is so.   share  of the motes that a full cloud has
export const FORMS = {flock: 0, egg: 1, orbits: 2, river: 3, veil: 4, helix: 5, bell: 6, knot: 7, bird: 8, galaxy: 9}
export const BODIES = {moth: 6, swimmer: 7, lantern: 4, spark: 0, petal: 1, seed: 5, paper: 5.25, scale: 5.5, islet: 5.75} // the outline each has in FRAG (motes-dust.js); 5 and a fraction = which matter of the four media
export const MEETINGS = [
  {name: "flock", form: "flock", bodies: ["moth", "petal", "paper"], turns: ["bird", "knot", "egg", "bell"], size: 7.5, share: 1},
  {name: "egg", form: "egg", bodies: ["swimmer", "scale"], turns: ["helix", "bell"], size: 5.5, share: .7},
  {name: "city", form: "orbits", bodies: ["moth", "lantern"], town: true, size: 5.5, share: .3},
  {name: "home", form: "orbits", bodies: ["lantern"], town: "home", size: 6, share: .3, rare: 14, odds: .5, from: 1}, // the listener's own town. It has grown since last time
  {name: "knot", form: "knot", bodies: ["swimmer", "petal", "scale"], turns: ["galaxy", "flock"], size: 6, share: 1},
  {name: "galaxy", form: "galaxy", bodies: ["scale", "islet", "spark"], turns: ["bell", "knot"], size: 7, share: 1},
  {name: "veil", form: "veil", bodies: ["scale", "paper", "petal"], turns: ["river", "flock"], size: 8, share: 1, mood: "quiet"},
  {name: "helix", form: "helix", bodies: ["swimmer", "spark", "paper"], turns: ["knot", "egg"], size: 6.5, share: 1},
  {name: "bird", form: "bird", bodies: ["moth", "paper"], turns: ["flock"], size: 9, share: 1, rare: 70, odds: .06},   // one bird, made of a thousand small ones
  {name: "bell", form: "bell", bodies: ["petal", "swimmer", "spark"], turns: ["flock"], size: 8, share: 1, rare: 90, odds: .06}, // a jellyfish as large as a house, that beats with the drum

  {name: "vine", host: ["stairs"], form: "helix", bodies: ["swimmer", "spark", "islet"], size: 1.15, share: 1},
  {name: "gift", host: ["giant"], form: "orbits", bodies: ["lantern", "moth"], town: "home", size: .45, share: .3, rare: 60, odds: .25, from: 2}, // the giant holds the listener's own town in its hand
  {name: "gown", host: ["rooms"], form: "bell", bodies: ["petal", "swimmer"], size: 1.45, share: 1, rare: 130, odds: .12}, // a wonder inside a bell
]
// Which family a place belongs to, from the numbers the wonders publish as their own (water.places).
export const familyOf = stage => { if (!stage || stage.focus === "lead" || stage.focus === "meet") return null; const id = stage.id; if (typeof id === "string") return id.startsWith("figure") ? "giant" : null
  return id >= 2e11 && id < 6e11 ? [id % 2 ? "stairs" : "rooms", "dream", "portal", null][Math.floor(id / 1e11) - 2] : id >= 0 && stage.radius > 16 ? "world" : null }

// How a formation stands at its host: middle, and three axes in metres. up is up, side and back are as the lens sees them.
export function stand(row, host, side, back, out) {
  const s = host.radius * row.size, tall = host.up, at = out.at.set(host.x, host.y, host.z), [X, Y, Z] = out.axes
  X.copy(side).multiplyScalar(s); Y.set(0, s, 0); Z.copy(back).multiplyScalar(s)
  if (tall) { Y.copy(tall).multiplyScalar(s); Z.copy(host.face).negate().addScaledVector(tall, host.face.dot(tall)).normalize().multiplyScalar(s); X.crossVectors(tall, Z); at.addScaledVector(tall, host.radius * .2); if (row.form === "bird") { const y = Y.clone(); Y.copy(Z); Z.copy(y).negate() } return out } // the giant lies: what it wears goes by its own head
  if (row.form === "bird") { at.addScaledVector(back, host.radius * .4); at.y += host.radius * .3; Y.copy(back).multiplyScalar(s); Z.set(0, -s, 0) } // the span lies across the picture, the feathers point up
  else if (row.form === "bell") at.y += host.radius * .25
  return out
}

// Where each mote is at rest. a, b: its own numbers, 0..1. The result is about one unit wide.
// uDrum: x how hard the last beat was and still is, y seconds since it. uSing: how much the song sings just now.
export const FORMATION = /* glsl */`
uniform vec2 uDrum,uSnare; uniform float uSing,uKind,uNext,uTurned;
vec3 one(float k,vec4 a,vec4 b,float t){
  float th=a.x*6.283;
  if(k<.5){                          // a flock: one twisted band that folds through itself
    th+=t*.3; float tw=th*1.5+t*.21, lane=a.y-.5;
    vec3 c=vec3(cos(th),.34*sin(2.*th+t*.37),.72*sin(th+.6*sin(th*3.+t*.5)));
    return c*(1.+.2*sin(th*3.-t*.7))+vec3(cos(th)*cos(tw),sin(tw),sin(th)*cos(tw))*lane*.5+(b.xyz-.5)*.12;
  }
  if(k<1.5){                         // three spirals round a hollow egg
    float ph=fract(a.y+t*.016), y=ph*2.-1., ang=a.x*3.-floor(a.x*3.)-.5; ang=ang*.42+ph*15.+floor(a.x*3.)*2.094-t*.09;
    float rad=sqrt(max(1.-y*y,0.))*(.78+.22*a.z);
    return vec3(cos(ang)*rad,y*1.15,sin(ang)*rad)+(b.xyz-.5)*.09;
  }
  if(k<2.5){                         // rings of flyers round a world
    float ring=floor(a.x*5.), q=a.y*6.283+t*(.13+.03*ring)*(mod(ring,2.)<.5?1.:-1.);
    vec3 n=normalize(vec3(sin(ring*2.4),cos(ring*1.7),sin(ring*4.1+1.))), u=normalize(cross(n,vec3(.3,.9,.2))), v=cross(n,u);
    return (u*cos(q)+v*sin(q))*(.62+.1*ring)*(1.+(b.x-.5)*.12)+n*(b.y-.5)*.1;
  }
  if(k<3.5){                         // a river from one end to the other: x runs along it. A beat is a swelling that travels down it
    float s=fract(a.y+t*.045), q=(floor(a.x*7.)+.5)/7.*6.283+s*8.+t*.35, front=s-uDrum.y*.45, wide=(.14+.62*sin(s*3.1416)*(.75+.25*a.z))*(1.+1.1*uDrum.x*exp(-front*front*50.));
    return vec3(s*2.-1.,.9*sin(s*3.1416)*sin(s*5.+t*.21)+sin(q)*wide,.7*sin(s*4.4-t*.17)*sin(s*3.1416)+cos(q)*wide);
  }
  if(k<4.5){                         // a curtain of light with folds that wander
    float x=(floor(a.x*34.)+.5)/17.-1., y=fract(a.y+t*.012), fold=sin(x*4.+t*.33)*.32+sin(x*9.5-t*.47)*.13;
    return vec3(x+.10*sin(y*3.+t*.3),(.5-y)*1.5*(.62+.38*sin(x*6.+t*.19)),fold*(.45+.8*y)+(b.x-.5)*.015)+vec3(0.,.05*uDrum.x*sin(x*20.-uDrum.y*9.),0.);
  }
  if(k<5.5){                         // two strands that wind round one another, and the rungs between them
    float y=a.y*2.-1., rung=step(.68,a.z), side=step(.5,a.x)*2.-1.; y=mix(y,(floor(a.y*22.)+.5)/11.-1.,rung);
    float q=y*5.2+t*.22, r=mix(side,b.x*2.-1.,rung)*(.72+.10*uDrum.x*sin(y*9.-uDrum.y*7.));
    return vec3(cos(q)*r,y*1.25,sin(q)*r)+(b.yzw-.5)*mix(.07,.02,rung);
  }
  if(k<6.5){                         // a jellyfish: the bell closes on the drum, the threads follow late
    float shut=.05*sin(t*1.1)+.24*uDrum.x;
    if(a.z<.6){ float f=acos(1.-a.y*1.12); return vec3(cos(th)*sin(f)*(1.-shut*(1.-cos(f))),cos(f)*.72+shut*.2,sin(th)*sin(f)*(1.-shut*(1.-cos(f))))*(1.+.05*cos(th*9.))*.8+(b.xyz-.5)*.03; }
    float q=(floor(a.x*11.)+.5)/11.*6.283, s=a.y, r=.74*(1.-shut*exp(-s*3.))*(1.-.45*s);
    return vec3(cos(q)*r,-.02-s*1.55,sin(q)*r)+.13*s*vec3(sin(s*7.-t*1.1+q*3.),0.,cos(s*6.-t*.9+q*2.))+(b.xyz-.5)*.035;
  }
  if(k<7.5){                        // a rope in a knot that it runs through for ever
    float q=th+t*.13, w=.13+.05*uSing; vec3 p=vec3(sin(q)+2.*sin(2.*q),cos(q)-2.*cos(2.*q),-1.3*sin(3.*q))/3.;
    float e=floor(a.y*5.)/5.*6.283+q*4.; return p+vec3(cos(e),sin(e),cos(e+1.6))*w+(b.xyz-.5)*.02;
  }
  if(k<8.5){                        // one great bird. x the span, y the beat of the wings, z from head to tail
    float x=a.x*2.-1., w=abs(x), beat=sin(t*1.25-w*1.5)*(.26+.16*uSing);
    if(a.z>.88) return vec3((b.x-.5)*.17*(1.-b.y*.6),(b.z-.5)*.13,b.y*1.25-.62);
    float chord=.30*(1.-.75*w*w)+.05, feather=floor(a.y*5.)/5.+(b.x-.5)*.05;
    return vec3(x*1.2,beat*pow(w,1.3)+(b.y-.5)*.03,.5*w*w-.12+feather*chord*1.7*(1.+.35*w));
  }
  float r=pow(a.y,.62), arm=floor(a.x*3.)*2.094+r*4.6-t*.12+(floor(b.x*4.)/4.-.4)*.75*(1.-.5*r)+(b.w-.5)*.05;   // a wheel of three arms, and each beat runs out through it
  return vec3(cos(arm)*r,(b.y-.5)*.05*(1.25-r)+.12*uDrum.x*sin((r-uDrum.y*.7)*14.)*exp(-uDrum.y),sin(arm)*r)*1.05;
}
vec3 formation(vec4 a,vec4 b,float t){
  t*=.55;
  float s=smoothstep(b.x*.5,b.x*.5+.5,uTurned);
  vec3 at=vec3(0.); for(int i=0;i<2;i++){ if(i==0?s>=1.:s<=0.) continue; vec3 o=one(i==0?uKind:uNext,a,b,t); at=i==0||s>=1.?o:mix(at,o,s); } at.xz*=1.-.13*uDrum.x; at.xy=mat2(uSnare.x,uSnare.y,-uSnare.y,uSnare.x)*at.xy; return at;
}
`
