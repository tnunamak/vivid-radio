// Shaders for night-answer.js: sky and round dawn, the shells and their sleepers,
// the lit earth with its shadow blades, and the mist between the rows.
const NOISE = /* glsl */`
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`

export const SKY_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uT, uDawn, uBuild, uDark, uKick, uSunSet;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  // cold air: deep blue-grey overhead, pale mist at the horizon, calm and dark below it
  vec3 col = mix(vec3(0.030, 0.042, 0.062), vec3(0.004, 0.008, 0.020), smoothstep(0.0, 0.55, h));
  col = mix(vec3(0.010, 0.014, 0.024), col, smoothstep(-0.16, 0.02, h));
  float belt = exp(-abs(h - 0.012) * 13.0);
  col += vec3(0.038, 0.052, 0.072) * belt;                       // the pale band behind the stones
  col += vec3(0.020, 0.028, 0.042) * exp(-abs(h - 0.10) * 6.0);  // a second, higher veil of mist
  float toward = clamp(dot(normalize(vec3(d.x, 0.0, d.z)), vec3(0.0, 0.0, -1.0)) * 0.5 + 0.5, 0.0, 1.0);
  // before the release: a small pale promise low at the far end, seen from the first second
  float pre = exp(-pow(length(vec2(d.x * 1.6, h - 0.035)) * 7.0, 2.0));
  col += vec3(0.16, 0.11, 0.055) * pre * (0.16 + 0.30 * uBuild) * (1.0 - uDawn);
  col *= 1.0 - uDark * 0.28;                                     // the breath dims, never blacks
  // the round dawn: centre rising a little, radius growing from a tenth of the width
  // to fill the upper half over about ten seconds, then held. Edge always soft.
  float sunY = mix(0.030, 0.205, uDawn)-.07*uSunSet;
  vec3 sunDir = normalize(vec3(0.0, sunY, -1.0));
  float ang = acos(clamp(dot(d, sunDir), -1.0, 1.0));
  float rad = mix(.026,.265,pow(uDawn,1.22))*(1.-.55*uSunSet);
  float disc = 1.0 - smoothstep(rad * 0.987, rad*1.014, ang);
  float heart = 1.0 - smoothstep(0.0, rad * 0.72, ang);
  float halo = exp(-max(0.,ang-rad) * mix(12.,8.2,uDawn));
  float lit = smoothstep(0.0, 0.10, uDawn);
  col += vec3(.12,.046,.06) * halo * lit * (.35 + .43*uDawn);
  col += mix(vec3(1.18,.55,.16), vec3(2.15,1.26,.47), heart) * disc * lit;
  // gold spills into the mist round it, strongest low and toward the far end
  col += vec3(.07,.035,.052) * belt * toward * toward * uDawn * .76;
  // sparse faint stars overhead, gone as the dawn takes the sky
  vec2 g = vec2(atan(d.x, -d.z), asin(clamp(h, -1.0, 1.0))) * 61.0;
  vec2 id = floor(g), f = fract(g);
  float star = (1.0 - smoothstep(0.02, 0.10, length(f - vec2(0.3 + 0.4 * hash(id), 0.3 + 0.4 * hash(id + 7.0)))))
    * step(0.978, hash(id + 3.0)) * smoothstep(0.16, 0.42, h);
  col += vec3(0.10, 0.13, 0.18) * star * (1.0 - uDawn) * (1.0 - uDark * 0.5);
  gl_FragColor = vec4(col, 1.0);
}`

export const STONE_VERT = /* glsl */`
attribute vec3 aPos; attribute vec2 aScale; attribute vec3 aSeed; // half-width,height / seed,tilt,near-two flag
varying vec3 vW; varying vec3 vN; varying vec3 vSeed; varying vec2 vLocal;
varying float vDist; varying float vWake; varying float vNearGlow;varying vec3 vCenter;varying float vWidth;
uniform float uT, uDawn, uNear, uKick, uDark,uReleaseAge;
void main(){
  float seed = aSeed.x;
  float yn = clamp(position.y, 0.0, 1.0);
  float ang = atan(position.z, position.x);
  float family=floor(seed*7.0);
  // hand-made, not turned: slow lobes round the body, each stone its own
  float tw=ang+yn*(.38+family*.065)+seed*7.;
  float wob=(1.+(.08+.014*family)*sin(tw*3.+seed*21.)+.036*sin(tw*5.-yn*2.3))*(1.+.24*sin(yn*3.14159)*(family/6.-.3));
  float open=smoothstep(4.+seed*4.,7.+seed*4.,uReleaseAge)*(1.-smoothstep(12.,17.,uReleaseAge));
  float slit=exp(-pow(atan(sin(tw),cos(tw))/.22,2.))*sin(yn*3.14159);
  wob*=1.-slit*(.12+.16*open);
  vec3 local = vec3(position.x*wob*aScale.x*(1.65+.14*family), position.y * aScale.y,
                    position.z * wob * aScale.x * (1.35+.07*family));
  float ca = cos(aSeed.y), sa = sin(aSeed.y);
  local.xz = mat2(ca, -sa, sa, ca) * local.xz;
  // a heavy, barely-there sway; the kick does not move them, only the light inside
  local.x += (seed-.5)*yn*yn*aScale.y*.16;
  local.x += sin(uT * (0.07 + seed * 0.05) + seed * 31.0) * 0.008 * yn * yn * aScale.y;
  vec3 base = aPos + local;
  vW = base;
  vec3 n = vec3(normal.x * ca - normal.z * sa, normal.y, normal.x * sa + normal.z * ca);
  vN = normalize(vec3(n.x, n.y * 0.8, n.z));
  vSeed = aSeed;vCenter=aPos;vWidth=aScale.x;
  vLocal = vec2(position.x * 2.0, yn);          // across the face, up the body
  vDist = length(base - cameraPosition);
  // the sleepers wake far first, nearer later, the nearest two beside her last of all
  float dist0 = length(aPos.xz - vec2(0.0, 14.0));
  float thr = clamp(1.0 - log(max(dist0, 13.0) / 13.0) / log(520.0 / 13.0), 0.0, 1.0);
  thr=mix(thr*.76,.76,aSeed.z);
  vWake=smoothstep(thr,thr+.13,uDawn*1.04);
  // before the dawn, only the nearest breathe a little warmth; the kick is a heartbeat there
  float nearK = exp(-dist0 * dist0 / 420.0);
  vNearGlow = (nearK*uNear*.07 + exp(-pow((dist0-106.)/15.,2.))*step(.995,seed)*.30)*(1.-uDark*.65)*(1.-vWake);
  gl_Position = projectionMatrix * viewMatrix * vec4(base, 1.0);
}`

export const STONE_FRAG = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vSeed; varying vec2 vLocal;
varying float vDist; varying float vWake; varying float vNearGlow;varying vec3 vCenter;varying float vWidth;
uniform float uT, uDawn, uDark, uBreathe,uReleaseAge;
${NOISE}
float seg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * t);
}
void main(){
  vec3 N = normalize(vN);
  vec3 rd = normalize(vW - cameraPosition);
  float mu = clamp(dot(-rd, N), 0.0, 1.0);
  float seed = vSeed.x;
  // charcoal blue-grey shell, mottled; a clear dark outline against the pale mist
  float mottle = noise(vW.xz * 1.4 + seed * 29.0) * 0.6 + noise(vW.xy * 3.6 + seed * 9.0) * 0.4;
  vec3 col = vec3(.009,.013,.025)*(.55+.78*mottle);
  col *= 0.45 + 0.75 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0);         // cold sky on the shoulders
  col += vec3(0.030, 0.042, 0.058) * pow(1.0 - mu, 3.0) * (1.0 - uDawn * 0.55); // cold rim
  float ve=pow(.5+.5*cos(atan(N.z,N.x)*21.+vLocal.y*2.4+seed*50.),14.);
  col+=vec3(.09,.037,.012)*pow(1.-mu,3.3)*uDawn*.52;col+=vec3(.025,.020,.031)*ve*pow(1.-mu,.8)*(.65+.35*mottle);            // gold rim, backlit
  col *= 1.0 - uDark * 0.30;
  // the sleeper: a smooth figure of light in the thickness of the shell, no face, no eyes.
  // Head bowed a little, shoulders, a long body, arms resting down. Each stone's figure
  // sits and tilts a little differently; some shells are empty.
  float has=mix(step(.18,fract(seed*7.31)),1.,vSeed.z);
  float sc = mix(0.82, 1.12, fract(seed * 3.77)) * mix(1.0, 1.22, vSeed.z);
  vec2 direction=normalize(cameraPosition.xz-vCenter.xz+vec2(.0001));vec2 right=vec2(direction.y,-direction.x);float faceX=dot(vW.xz-vCenter.xz,right)/max(.2,vWidth);
  vec2 p=vec2(faceX*.68-(fract(seed*5.13)-.5)*.07,(vLocal.y-.06)/sc);
  float bow = (fract(seed * 9.17) - 0.5) * 0.10;
  float head=length((p-vec2(.085+bow,.62))*vec2(1.,1.10))-.078;
  float body=min(seg(p,vec2(.075,.55),vec2(-.075,.42)),seg(p,vec2(-.075,.42),vec2(.075,.30)))-.092;
  float armL=seg(p,vec2(.04,.48),vec2(.15,.37))-.04;
  float armR=seg(p,vec2(-.05,.28),vec2(.15,.32))-.060;
  float fig=min(min(head,body),min(armL,armR));float curl=exp(-pow(length((p-vec2(.13,.43))*vec2(1.3,.9))/.083,2.));
  float through = 0.30 + 0.70 * mu;                              // seen through the shell's face
  float breathe = 0.82 + 0.30 * uBreathe;
  float glowAmt=vWake*has*breathe;float foldDark=.70+.30*smoothstep(.20,.85,mu);
  col+=vec3(.65,.27,.076)*exp(-max(fig,0.)*7.)*glowAmt*through*.42;
  col+=vec3(.61,.29,.10)*exp(-abs(fig)*20.)*glowAmt*through*.62*foldDark;
  col+=vec3(.31,.13,.045)*exp(-max(fig,0.)*7.)*glowAmt*through*.15; // halo in the shell
  // the whole shell turns translucent where it is thin, once its sleeper wakes
  float interior=1.-smoothstep(-.018,.036,fig);col*=1.-interior*glowAmt*through*.70;col*=1.-curl*glowAmt*.36;col+=vec3(.40,.16,.055)*exp(-abs(head)*20.)*glowAmt*through*vSeed.z*.48;
  float thin = pow(1.0 - mu, 2.5) * exp(-pow((vLocal.y - 0.42) * 2.2, 2.0));
  col += vec3(.11,.045,.017)*thin*vWake*(.25+.75*has)*breathe*.47;
  col+=vec3(.52,.22,.075)*(thin+.16)*vNearGlow*.34;
  float seamP=faceX+.085*sin(vLocal.y*3.+seed*6.);float seam=exp(-pow(seamP/(.045+.12*smoothstep(4.+seed*4.,7.+seed*4.,uReleaseAge)),2.))*smoothstep(.32,.45,vLocal.y)*(1.-smoothstep(.85,.98,vLocal.y));col*=1.-seam*.55;col+=vec3(.16,.07,.022)*seam*vWake*.24;       // the nearest, before the dawn
  // mist between the rows: far stones pale into it, near ones stand clear and dark.
  // Toward the dawn the mist itself is gold, so far shells stay silhouettes in the light.
  float fog = 1.0 - exp(-pow(vDist / 430.0, 2.0));
  vec3 mist = mix(vec3(0.040, 0.055, 0.078), vec3(.085,.039,.046), uDawn * 0.75);
  col = mix(col, mist * (1.0 - uDark * 0.30), clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`

export const GROUND_FRAG = /* glsl */`
varying vec3 vW;
uniform float uT, uDawn, uDark, uBuild;
uniform vec4 uShadows[28];
${NOISE}
void main(){
  float dist = length(vW.xz - vec2(0.0, 14.0));
  float grain=noise(vW.xz*.15)*.64+noise(vW.xz*.55)*.26+noise(vW.xz*2.6)*.10;
  // cold dark earth, readable near her, never bright at the bottom edge
  vec3 col = vec3(0.014, 0.018, 0.026) * (0.55 + 0.85 * grain);
  // sheets of cold mist lying on the plain, drifting almost imperceptibly
  float sheet = noise(vec2(vW.x * 0.030, vW.z * 0.075) + vec2(uT * 0.004, 0.0));
  col += vec3(0.026, 0.036, 0.052) * smoothstep(0.38, 0.82, sheet) * (1.0 - uDawn * 0.6);
  col *= 1.0 - uDark * 0.30;
  // dawn light on the ground: strongest far away toward the light, held once it comes
  float toward = clamp(0.5 - vW.z / 260.0, 0.0, 1.0);
  float lit=uDawn*(.03+.44*toward*toward)*exp(-abs(vW.x)/42.)+.15*uDawn*exp(-pow(vW.x/(1.8+max(0.,-vW.z)*.075),2.));
  vec3 gold = vec3(.105,.047,.024)*(.63+.37*grain);
  // the stones' shadows: long dark blades running toward us, shortening and swinging
  // a little as the round light rises. Analytic, from the nearest rows only.
  float shade = 0.0;
  float elev = mix(0.055, 0.34, uDawn);
  for (int i = 0; i < 28; i++) {
    vec4 s = uShadows[i];                                        // x, z, half-width, height
    float len = s.w / max(tan(elev), 0.045);
    vec2 dir = normalize(vec2(s.x * 0.0035, 1.0));               // away from the dawn, toward us
    vec2 pa = vW.xz - s.xy;
    float along = clamp(dot(pa, dir) / len, 0.0, 1.0);
    float side = length(pa - dir * (along * len));
    float wid = s.z * (1.15 - 0.55 * along) + along * len * 0.012;
    float blade = (1.0 - smoothstep(wid * 0.55, wid, side))
      * smoothstep(0.0, 0.05, along) * (1.0 - smoothstep(0.72, 1.0, along));
    shade = max(shade, blade);
  }
  col += gold * lit * (1.0 - shade * 0.92);
  col = mix(col, vec3(0.012, 0.013, 0.018), shade * uDawn * 0.45);
  // far ground drowns in the same mist as the stones
  float fog = 1.0 - exp(-pow(dist / 460.0, 2.0));
  vec3 mist = mix(vec3(0.040, 0.055, 0.078), vec3(.085,.039,.046), uDawn * 0.75);
  col = mix(col, mist * (1.0 - uDark * 0.30), clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`

export const MIST_FRAG = /* glsl */`
varying vec3 vW; varying vec2 vUv;
uniform float uT, uDawn, uDark, uMistA;
${NOISE}
void main(){
  // a curtain of cold mist between the rows: denser low, torn slowly by noise
  float n = noise(vec2(vW.x * 0.016 + uT * 0.0035, vW.y * 0.045)) * 0.65
          + noise(vec2(vW.x * 0.055 - uT * 0.002, vW.y * 0.11)) * 0.35;
  float low = exp(-max(vW.y, 0.0) * 0.16);
  float edge = 1.0 - smoothstep(0.62, 1.0, abs(vUv.x - 0.5) * 2.0);
  float a = smoothstep(0.34, 0.85, n) * low * edge * uMistA;
  vec3 col = mix(vec3(0.052, 0.070, 0.098), vec3(.074,.040,.057), uDawn * 0.8);
  col *= 1.0 - uDark * 0.25;
  gl_FragColor = vec4(col, a);
}`

export const SIMPLE_VERT = /* glsl */`
varying vec3 vW; varying vec2 vUv;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w; }`

export const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

