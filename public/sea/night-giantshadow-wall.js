// The wall of night-giantshadow: blue-black plaster, one rose-gold pool, the component shadows
// sliding into a crane, and the sky with moonlit land that opens behind the wall on the release.
export const NOISE = `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03+11.7; a *= .5; } return s; }`
export const WALL_FRAG = `varying vec3 vP,vN,vL; varying vec2 vUv;
    uniform float uT,uGlow,uJoin,uBuild,uGather,uSky,uAway,uWing,uRest,uSeed;
    uniform vec3 uLamp; uniform vec4 uBird;
    ${NOISE}
    float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-5),0.,1.); return length(pa-ba*h); }
    vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c)*p; }
    float ell(vec2 p, vec2 c, vec2 r, float a){ vec2 q = rot(p-c, a)/r; return (length(q)-1.)*min(r.x,r.y); }
    // a scallop shell fan, opening upward before rotation; ribs returned for light inside the shadow
    float shellFan(vec2 p, vec2 c, float r, float a, float w, float st, out float rib){
      vec2 q = rot(p-c, a); q.y /= st; float ang = atan(q.y, q.x), rad = length(q);
      float open = 1.-smoothstep(w, w+.35, abs(ang - 1.5708));
      float rim = r * (1. + .045*sin(ang*22. + uSeed));
      rib = .5 + .5*sin(ang*18. + uSeed);
      float d = max(rad - rim, (abs(ang-1.5708)-w) * rad * .55);
      return mix(9., d, open) + (1.-open)*2.; }
    float cupShape(vec2 p, vec2 c, vec2 s, float a){
      vec2 q = rot(p-c, a) / s;
      float body = max(abs(q.x) - mix(.34,.52,clamp(q.y+.5,0.,1.)), abs(q.y) - .5);
      float lip = length(vec2(q.x, (q.y-.52)*3.2)) - .55;
      float handle = max(abs(length(q - vec2(.72,.02)) - .34) - .085, .40 - q.x);
      return min(min(body, lip), handle) * min(s.x, s.y); }
    // one wide wing: a covert mass along the arm and seven single primary feathers fanning from it.
    // dir is +1 when the feathers trail clockwise from the arm, -1 the other way.
    float wing(vec2 p, vec2 root, float ang, float len, float wid, float dir, out float line){
      vec2 arm = vec2(cos(ang), sin(ang)), q = rot(p-root, -ang);
      float d = ell(p, root + arm*len*.34, vec2(len*.40, wid*.46), ang);       // coverts
      d = min(d, seg(p, root, root + arm*len*.86) - wid*.20);                  // the arm itself
      for(int i=0;i<7;i++){ float fi = float(i);
        float fa = ang + dir*(.42 + fi*.17);                                   // feathers fan back
        vec2 base = root + arm*len*(.30 + fi*.085);
        float fl = len*(.52 + .34*sin(3.1416*(fi+1.5)/8.5));                  // longest mid-fan
        vec2 tip = base + vec2(cos(fa), sin(fa))*fl;
        d = min(d, seg(p, base, tip) - mix(wid*.17, wid*.055, fi/6.)); }
      line = .5 + .5*sin(atan(q.y, max(q.x,.001))*20. + uSeed);                // separations
      return d; }
    // the crane, side-on and from below, facing right; q is bird-local, distances scaled back by uBird.z
    float bird(vec2 p, out float line){
      vec2 q = (p - uBird.xy) / uBird.z; float l1, l2;
      float d = ell(q, vec2(-.1,0.), vec2(1.75,.54), -.10);                    // body
      d = min(d, ell(q, vec2(.85,-.18), vec2(.85,.46), -.35));                 // breast
      d = min(d, seg(q, vec2(1.05,.18), vec2(1.85,.85)) - .30);                // neck, rising in an S
      d = min(d, seg(q, vec2(1.85,.85), vec2(2.15,1.62)) - .24);
      d = min(d, seg(q, vec2(2.15,1.62), vec2(2.62,2.02)) - .20);
      d = min(d, ell(q, vec2(2.78,2.08), vec2(.34,.20), -.15));                // head
      d = min(d, seg(q, vec2(3.02,2.04), vec2(4.05,1.86)) - .045);             // long beak
      d = min(d, seg(q, vec2(-.75,-.28), vec2(-2.85,-1.02)) - .085);           // legs trailing
      d = min(d, seg(q, vec2(-.45,-.38), vec2(-2.45,-1.42)) - .075);
      d = min(d, seg(q, vec2(-2.85,-1.02), vec2(-3.30,-.88)) - .04);           // feet
      d = min(d, seg(q, vec2(-2.45,-1.42), vec2(-2.88,-1.30)) - .04);
      for(int i=0;i<5;i++){ float fi = float(i);                               // tail fan
        float ta = 2.72 + fi*.24;
        d = min(d, seg(q, vec2(-1.55,.22), vec2(-1.55,.22) + vec2(cos(ta),sin(ta))*1.25) - .13); }
      float nearAng = 2.42 + uWing*.52;                                        // near wing, up and back
      float farAng = 1.12 - uWing*.46;                                         // far wing, up and forward
      d = min(d, wing(q, vec2(.28,.42), farAng, 3.5, .95, -1., l2));
      d = min(d, wing(q, vec2(-.15,.38), nearAng, 4.9, 1.25, 1., l1));
      line = max(l1, l2*.7);
      return d * uBird.z; }
    void main(){
      vec2 p = vP.xy;
      float tremble = sin(uT*2.1+uSeed)*.5 + sin(uT*3.7+uSeed*2.)*.3;
      vec2 slide = vec2(-uLamp.x, 0.) * (1.0 + uBuild*1.5);                    // shadows flee the lamp
      float climb = uGather*1.6 + uBuild*.5;
      float f = uJoin, rib = 0., rib2 = 0., line = 0.;
      float kShell = smoothstep(.02,.72,f), kCup = smoothstep(.14,.84,f);
      float kTwig = smoothstep(.24,.96,f), kCloth = smoothstep(.08,.78,f);
      vec2 bc = uBird.xy; float bs = uBird.z;
      // the shell opens into the near wing; the cup into the far wing
      vec2 shC = mix(vec2(-2.3,2.6)+slide+vec2(0.,climb), bc + vec2(-.15,.38)*bs, kShell);
      float dShellFan = shellFan(p, shC, mix(1.8,3.4,kShell), mix(.5,1.5708-(2.42+uWing*.52),kShell)+tremble*.012*(1.-kShell),
        mix(1.85,.95,kShell), mix(1.,1.3,kShell), rib);
      float wl; float dNear = wing(p, bc + vec2(-.15,.38)*bs, 2.42 + uWing*.52, 4.9*bs, 1.25*bs, 1., wl);
      float dShell = mix(dShellFan, dNear, smoothstep(.45,1.,kShell));
      vec2 cuC = mix(vec2(2.0,3.5)+slide*.85+vec2(0.,climb*1.1), bc + vec2(.28,.42)*bs, kCup);
      float dCupA = cupShape(p, cuC, mix(vec2(1.55,1.55), vec2(2.6,1.9), kCup), mix(-.35,.2,kCup)+tremble*.01*(1.-kCup));
      float wl2; float dFar = wing(p, bc + vec2(.28,.42)*bs, 1.12 - uWing*.46, 3.5*bs, .95*bs, -1., wl2);
      float dCup = mix(dCupA, dFar, smoothstep(.4,1.,kCup));
      // the twig straightens into neck and legs; the cloth swells into the body
      vec2 twOff = slide*.7 + vec2(0., climb*.9);
      vec2 t0 = mix(vec2(-.9,.7)+twOff, bc + vec2(-.75,-.28)*bs, kTwig);
      vec2 t1 = mix(vec2(-.2,2.6)+twOff, bc + vec2(1.05,.18)*bs, kTwig);
      vec2 t2 = mix(vec2(.55,3.9)+twOff, bc + vec2(1.85,.85)*bs, kTwig);
      vec2 t3 = mix(vec2(1.15,4.9)+twOff, bc + vec2(2.62,2.02)*bs, kTwig);
      float dTwig = min(seg(p,t0,t1)-mix(.10,.30,kTwig)*bs, seg(p,t1,t2)-mix(.085,.26,kTwig)*bs);
      dTwig = min(dTwig, seg(p,t2,t3)-mix(.07,.20,kTwig)*bs);
      dTwig = min(dTwig, ell(p, t3 + vec2(.16,.06)*bs, vec2(.34,.20)*bs, -.15) * kTwig + (1.-kTwig)*9.);
      dTwig = min(dTwig, seg(p, t0, mix(vec2(-1.9,.1)+twOff, bc + vec2(-2.85,-1.02)*bs, kTwig)) - mix(.05,.085,kTwig)*bs);
      vec2 clC = mix(vec2(3.3,1.1)+slide*.6+vec2(0.,climb*.5), bc + vec2(-.1,0.)*bs, kCloth);
      float dCloth = ell(p, clC, mix(vec2(1.15,.45), vec2(1.75,.54)*bs, kCloth), mix(0.,-.10,kCloth));
      float dPeb = 9.;
      for(int i=0;i<3;i++){ float fi = float(i);
        vec2 pc = mix(vec2(-3.6+fi*3.6, .55+fi*.75)+slide*.5, bc + vec2(-2.6+fi*.35, .75-fi*.3)*bs, f);
        dPeb = min(dPeb, length(p-pc) - mix(.34,.10,f)); }                     // pebbles become tail tips, then gone
      float dComp = min(min(dShell,dCup), min(dTwig, min(dCloth,dPeb)));
      float bl; float dBird = bird(p, bl);
      float d = mix(dComp, dBird, smoothstep(.86,1.,f));
      line = max(mix(rib, wl, kShell), mix(rib2, wl2, kCup)*.7);
      line = mix(line, bl, smoothstep(.86,1.,f));
      // plaster: broad undulation, grain, stains, hair cracks — blue-black, never orange
      float broad = fbm(p*.16+uSeed), grain = fbm(p*2.6+uSeed*3.), fine = vnoise(p*14.);
      float streak = fbm(vec2(p.x*1.4, p.y*.14)+uSeed*7.);
      float crack = (1.-smoothstep(0.,.035,abs(fbm(p*.55+uSeed*5.)-.5))) * smoothstep(.4,.75,broad);
      vec3 albedo = mix(vec3(.045,.065,.105), vec3(.085,.105,.155), broad) * (.72+.5*grain) * (.9+.2*fine);
      albedo *= .78 + .38*streak; albedo *= 1.-.5*crack;
      // the one light: rose-gold, low, falling off fast — two thirds of the wall lie in the dark
      vec2 poolC = vec2(uLamp.x*1.5, mix(.7, 3.6, f));
      float poolR = mix(5.4, 9.5, f) + uBuild*1.6;
      float pool = exp(-dot(p-poolC,p-poolC)/(poolR*poolR));
      pool = pool*pool*(3.-2.*pool);
      vec3 lampCol = mix(vec3(1.,.36,.40), vec3(1.,.60,.27), .45+.35*min(uGlow,1.4));   // rose into gold
      vec3 col = albedo * lampCol * (pool*2.6 + .015) * uGlow;
      col += vec3(.010,.016,.030) * (1.-pool);                                 // cold ambient, readable dark
      float moonTop = exp(-max(15.5-p.y,0.)*.20);                              // moon tone at the top edge
      col += vec3(.10,.16,.27) * moonTop * .30 * (.75+.25*broad);
      // the sky behind the wall: an opening that grows from where the bird was, over the release
      vec2 oc = mix(vec2(0.,8.6), vec2(1.5,7.5), uSky);
      vec2 orad = mix(vec2(1.5,1.2), vec2(30.,22.), pow(uSky,1.35));
      vec2 oq = (p-oc)/orad;
      float open = (1.-smoothstep(.82,1.05,length(oq))) * smoothstep(0.,.06,uSky);
      float hor = 1.1 + fbm(vec2(p.x*.05+uSeed, 3.7))*2.6;                     // far ridge line
      float hor2 = -.6 + fbm(vec2(p.x*.09+uSeed*2., 8.1))*1.7;                 // nearer ridge
      vec3 sky = mix(vec3(.030,.055,.105), vec3(.006,.012,.038), smoothstep(0.,16.,p.y));
      sky += vec3(.05,.075,.11) * exp(-max(p.y-hor,0.)*.30);                   // horizon afterglow of moonlight
      vec2 sg = p*vec2(2.6,2.6), sid = floor(sg), sf = fract(sg);
      vec2 sp = vec2(hash(sid), hash(sid+19.7));
      float star = (1.-smoothstep(.02,.10,length(sf-mix(vec2(.18),vec2(.82),sp)))) * step(.93, hash(sid+4.3));
      sky += vec3(.55,.65,.85) * star * .8 * smoothstep(hor+1.,hor+5.,p.y);
      vec2 mp = p - vec2(-4.2,13.8);                                           // the moon, small and far
      float moon = 1.-smoothstep(.85,.98,length(mp));
      sky += vec3(.75,.85,1.05)*moon*.85 + vec3(.16,.22,.38)*exp(-dot(mp,mp)*.55)*.5;
      sky *= .82+.36*fbm(p*.11+uSeed*3.);                                      // slow cloud veils
      float river = exp(-pow(abs(p.x - sin(p.y*.55+uSeed)*2.2 + 1.5),2.)*.30) * (1.-smoothstep(hor2,hor,p.y));
      vec3 land = mix(vec3(.016,.030,.052), vec3(.045,.070,.105), fbm(p*.22+uSeed*5.));
      land += vec3(.30,.42,.62) * river * .55;                                 // a river catching the moon
      land = mix(land, vec3(.010,.020,.038), (1.-smoothstep(hor2-2.5,hor2,p.y)));
      vec3 beyond = mix(sky, land, (1.-smoothstep(hor-.25,hor+.25,p.y)));
      beyond = mix(beyond, land*.8, (1.-smoothstep(hor2-.2,hor2+.2,p.y)));
      col = mix(col, beyond, open);
      col += lampCol * open*(1.-open) * pool * .35;                           // warm rim where wall meets sky
      col *= 1. - .38*open*(1.-open)*4.*.25;                                  // and a soft shadow just outside it
      // the shadow itself: sharp near the pool, soft far up the wall; a clean silhouette against sky
      float pen = mix(.10 + .030*length(p-poolC) + .10*uGather, .05, open);
      float shadow = 1.-smoothstep(-pen, pen, d);
      shadow *= .90 + .10*line;                                                // feather separations let light through
      shadow *= 1. - .85*smoothstep(.90,1.,uAway);                             // flown beyond seeing
      shadow *= 1. - .9*uRest;
      col *= 1. - .92*shadow*(1.-open*.35);
      col = mix(col, vec3(.004,.007,.016), shadow*open*.94);                   // bird against the sky
      float rim = (1.-smoothstep(0.,pen*3.,abs(d))) * open;
      col += vec3(.20,.30,.48) * rim * .35 * shadow;                           // moonlight on its edge
      gl_FragColor = vec4(col, 1.); }`
