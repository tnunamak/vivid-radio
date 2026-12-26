import { program, screen, optics, sample } from "./gl.mjs";
import { weather } from "./sky.mjs";
import { END, SEA } from "./fall.mjs";
import { SIDE, limit, shoreLight } from "./light.mjs";

const water = optics + weather + `
in vec2 uv, at;
uniform sampler2D scene, light;
uniform float clock, sea, exposure;
uniform vec2 key;
uniform vec2 home;
uniform vec4 sun;
uniform vec3 amber, violet;
uniform vec3 splash[4];
uniform vec2 current;
out vec4 pixel;

float ripple(vec2 p,vec3 wave) {
  vec2 d=vec2(p.x-wave.x,p.y*4.+2.);
  float amp=wave.y;
  float dist=length(d)-wave.z;
  return amp*sin(dist*.48)*soft(dist*.051);
}
vec3 tide(float depth){
  float z=depth/136.;
  float close=1./(.3+z);
  vec2 plane=vec2(.014*(at.x-200.)*close,24.*close)+key;
  float set=current.x*sin((at.x-200.)*.018);
  plane.x-=clock*set*.35;
  vec2 swell=noise2(plane*vec2(.7,.82)+clock*vec2(.31,-.62));
  vec2 wave=noise2(plane*vec2(1.6,2.52)+swell*.91-clock*.61);
  vec2 chop=noise2(plane*vec2(4.2,6.2)+wave*.75+clock*.67);
  vec2 bubbles=noise2(at*vec2(.24,.56)+swell*2.);
  vec2 p=vec2(at.x,depth);
  float ring=ripple(p,splash[0])+ripple(p,splash[1])+ripple(p,splash[2])+ripple(p,splash[3])+ripple(p,vec3(sun.x,sun.y*.77,38.));
  vec2 slope=(swell-.5)*.67+(wave-.5)*.75+(chop-.5)*.45+(bubbles-.5)*.2;
  slope.y+=ring*.145;
  vec2 distort=slope*vec2(28.+48.*z,40.+172.*z)*smoothstep(0.,9.,depth);
  vec2 mirror=vec2(at.x,sea-depth*3.6)+distort;
  mirror.y=min(mirror.y,sea-.5);
  vec3 reflected=texture(scene,coord(mirror)).rgb;
  vec3 lightFog=texture(light,coord(mirror)).rgb;
  vec3 base=vec3(.003,.029,.047)+vec3(.012,.11,.097)*(.62*wave.x+.38*swell.y);
  float silver=smoothstep(.33,.53,slope.y+.11*ring);
  float crest=smoothstep(.22,.58,slope.x+.32*slope.y+.15*chop.x);
  vec3 c=mix(base,reflected,.67-.48*z+.15*slope.y);
  c+=(vec3(.08,.26,.29)+lightFog*.23)*crest;
  c+=vec3(.06,.15,.14)*soft(depth*.12)*(.25+wave.y);
  float width=6.+depth*.29;
  // At the dividing line a difference of one point is invisible.
  // The light runs along its shore before breaking across the chop.
  float closeCall=1.-smoothstep(12.,87.,abs(sun.x-200.));
  float pull=(2.*sun.z-1.)*closeCall;
  float runOut=1.-exp2(-depth*.043);
  float dx=at.x-sun.x-pull*runOut*79.+.71*distort.x;
  float bloom=soft(dx/(width*2.1));
  float path=soft(dx/width);
  float glint=soft(slope.y*8.)+.61*silver+.47*crest;
  vec3 color=mix(amber,violet,sun.z);
  c+=color*(.17*bloom+.63*path*glint)*sun.y*(1.-.64*z);
  c+=mix(color,vec3(1.,.9,.66),.56)*sun.y*path*path*pow(sat(glint),3.)*(.93-.62*z);
  float lineUp=soft(dx/(width*1.35));
  float whiteCap=soft((slope.y-.076)*5.);
  float glow=closeCall*lineUp*sun.y*(1.-.91*z);
  c+=color*glow*(.58+.37*whiteCap+.22*silver);
  c+=vec3(.42,.66,.65)*silver*(.22+.5*ring);
  c+=vec3(.34,.68,.59)*sat(ring)*(.28+chop.y*.46);
  float coast=smoothstep(.0,.27,abs(at.x-200.)/200.);
  vec3 shore=at.x<200.?amber:violet;
  float call=at.x<200.?home.x:home.y;
  c+=shore*coast*(.15*wave.x+.2*silver+.08*crest)*smoothstep(3.,60.,depth);
  c+=shore*coast*call*soft((depth-19.)*.061)*(.28+.23*wave.x+.4*silver);
  float strand=depth-10.-.56*wave.x-1.58*chop.y;
  c+=shore*coast*call*soft(strand*.38)*(.17+.31*swell.x);
  float cut=soft((at.x-200.+distort.x*.09)*1.13);
  c+=vec3(.62,.83,.81)*cut*soft(depth*.067)*(.45+.51*chop.y);
  float line=soft(depth*1.3);
  c+=line*(vec3(.12,.32,.26)*(.28+chop.y)+sun.y*color*.41*bloom);
  c+=line*shore*coast*(.22+.51*call);
  // Stitch faint runs of foam to the tide. They stream away from
  // the centre in an ebb and towards it in a flood.
  vec2 run=vec2(.026*at.x-clock*set,.48*depth)+key;
  float lace=noise(run+vec2(.4,.73)*wave.x);
  float lace2=noise(2.7*run+.57*chop);
  c+=vec3(.16,.41,.44)*smoothstep(.74,1.,.72*lace+.28*lace2)*soft((depth-12.)*.059);
  c+=vec3(.021,.065,.065)*current.y*soft(depth*.041);

  c*=1.-.89*smoothstep(.19,1.09,z);
  return c;
}

// The closest black rock is fixed in the surf. Wet facets face the star
// and hold strips of reflected light even when the water is moving.
vec3 shore(vec3 c,float depth) {
  float side=abs(at.x-200.)/200.;
  vec2 q=vec2(at.x,.71*at.y)+key*51.;
  float ridge=noise(q*.032);
  vec2 crack=noise2(q*.102);
  float chip=noise(q*.28);
  float planes=ridge*26.+crack.x*11.+chip*3.;
  float contour=depth*.57+pow(min(side,1.7),2.8)*120.+planes-125.;
  float wet=smoothstep(-2.,2.,contour);
  float edge=soft((contour-3.)*.29);
  float facing=clamp(1.4*crack.y-.25+.31*chip,0.,1.);
  vec3 tone=at.x<200.?amber:violet;
  float power=soft((at.x-sun.x)*.013)*sun.y;
  vec3 skyLight=vec3(.048,.17,.17);
  vec3 heat=skyLight+tone*(.095+power*.34+(at.x<200.?home.x:home.y)*.27);
  vec3 rock=vec3(.003,.013,.022)+heat*facing*(.15+edge*.61);
  rock+=tone*(.28+.7*power)*sq(facing)*smoothstep(.57,.89,crack.x+.28*chip)*(.04+.93*edge);
  return mix(c,rock,wet);
}
void main(){
  float d=at.y-sea;
  vec3 c;
  if(d<0.) c=texture(scene,uv).rgb;
  else c=tide(d);
  if(d> -45. && abs(at.x-200.)>87.) c=shore(c,d);
  if(d>=0.){
    vec4 under=texture(scene,uv);
    vec2 cell=noise2(.12*at+vec2(.31,-.64)*clock+key);
    vec3 refraction=mix(under.rgb,under.rgb*vec3(.64,.95,1.38),smoothstep(0.,21.,d));
    vec3 haze=texture(light,uv).rgb*vec3(.076,.16,.23);
    c=c*(1.-.81*sat(under.a))+refraction*(.9+.26*cell.x)+haze;
  }
  float vignette=1.-.26*smoothstep(.84,1.48,length((uv-.5)*vec2(1.8,1.8)));
  c*=vignette;
  c+=grain(gl_FragCoord.xy)*(.011+.014*sat((.38-c.g)*3.));
  pixel=vec4(c*exposure,1.);
}`;

export function reflection(gl, noise) {
  const shader = program(gl, screen, water, "sea 1");
  const wakes = new Float32Array(12);
  return (s, across, scene, light, key) => {
    const p = s.path, end = limit(s);
    const u = shader.use();
    gl.uniform1f(u.across, across);
    gl.uniform1f(u.clock, s.cursor / 120);
    gl.uniform1f(u.sea, SEA);
    // Leave the eye and the flight of the point in full light.
    gl.uniform1f(u.exposure, s.phase === "point" ? .54 : s.phase === "over" ? .72 : 1);
    gl.uniform2f(u.current, s.world.wind / 200, s.world.swell);
    const turn = shoreLight(s);
    const urgent = s.grab || (!s.moves.length && s.phase === "ready");
    const call = (urgent ? 1.12 : .69) + .19 * Math.sin(s.tick / 23);
    gl.uniform2f(u.home, turn ? .06 : call, turn ? call : .06);
    gl.uniform2f(u.key, key[0], key[1]);
    gl.uniform3fv(u.amber, SIDE[0]);
    gl.uniform3fv(u.violet, SIDE[1]);
    gl.uniform4f(u.sun, p.x[END], end === END ? 1 : 0, p.side, 0);
    let n = 0;
    wakes.fill(0);
    for (const hit of p.hits) {
      if (hit.vx == null || hit.t > end) continue;
      const age = Math.max(0, (s.cursor - hit.t) / 120);
      wakes[n++] = hit.x;
      wakes[n++] = .45 + .46 * Math.exp(-age * 2);
      wakes[n++] = 17 + 46 * Math.min(.92, age);
    }
    gl.uniform3fv(u.splash, wakes);
    sample(gl, 0, scene, u.scene);
    sample(gl, 1, noise, u.lattice);
    sample(gl, 2, light, u.light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
