import * as T from "/vendor/three-160.module.js";
import { random } from "../../kit/run.mjs";
import { R, HALF, WIDTH, CUP, LIFE, front } from "./water.mjs";
import { lightMap, skylight } from "./sky.mjs";
import { whale } from "./whale.mjs";
import { reef } from "./reef.mjs";
import { surfSpray } from "./spray.mjs";

// Both fish would have to land on the ninth tick of every leap to fill this.
const LIMIT = 2 * (1 + Math.floor(LIFE / 9));

const vertex = `
  uniform vec4 waves[${LIMIT}];
  uniform vec4 cups[2];
  uniform int count;
  varying vec3 p, slope;
  varying vec2 foam;
  varying float flank, curl;
  void main() {
    p = normalize(position);
    float h = 0.;
    slope = vec3(0.);
    foam = vec2(0.);
    flank = curl = 0.;
    for (int i = 0; i < ${LIMIT}; i++) {
      if (i >= count) break;
      vec4 w = waves[i];
      float cosArc = clamp(dot(w.xy, p.xy),-1.,1.);
      float edge = acos(-cosArc) * ${R.toFixed(1)};
      float k = min(1., edge / ${CUP.toFixed(1)});
      float d = ${HALF} - edge * k * (2. - k);
      float x = (d - abs(w.z)) / ${WIDTH};
      if (abs(x) >= 1.) continue;
      float y = 1. - x*x;
      float crest = y*y*y * min(1., w.w * 3.);
      h += w.w * y*y*y;
      vec3 direction = (p * cosArc - vec3(w.xy,0.)) * inversesqrt(max(.0001, 1. - cosArc*cosArc));
      slope += direction * (-6. * x * y*y * w.w * k * (4. - 3. * k) / ${WIDTH});
      if (w.z < 0.) foam.y = max(foam.y, crest);
      else foam.x = max(foam.x, crest);
      flank += x * crest;
      curl = max(curl, max(0., 1. - 5.1 * abs(x + .53)) * min(1., w.w * 3.));
    }
    for (int i = 0; i < 2; i++) {
      vec4 cup = cups[i];
      float r = length(p - vec3(cup.xy,0.)) * ${R.toFixed(1)};
      float dip = 1. - smoothstep(0.,5.,r);
      float rim = 1. - smoothstep(0.,1.77,abs(r - 5.));
      h += cup.z * (-.53 * dip + .35 * rim);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p * (${R.toFixed(1)} - h), 1.);
  }`;

const paint = `
  varying vec3 p, slope;
  varying vec2 foam;
  varying float flank, curl;
  uniform sampler2D currents, behind;
  uniform vec2 resolution;
  uniform float time;
  uniform vec3 sun;
  uniform vec4 cups[2];
  void main() {
    vec2 screen = gl_FragCoord.xy / resolution;
    vec2 plane = p.xy + p.z * vec2(.33,-.47);
    vec4 swell = texture2D(currents, plane * .84 + time * vec2(.013,-.004));
    vec2 flow = swell.gb - .5;
    vec2 fine = .86 * p.xy + p.z * vec2(-.66,.48) + flow * .14;
    vec4 pool = texture2D(currents, fine * vec2(1.9,2.42) - time * vec2(.013,.027));
    vec4 salt = texture2D(currents, plane * 6.54 + flow * .27 + time * vec2(.023,-.048));
    vec2 warp = flow + .36 * (pool.gb - .5);
    vec2 deflect = warp * .009 + (slope.xy - slope.z * plane) * .037;
    vec3 c = texture2D(behind, clamp(screen + deflect, vec2(.001), vec2(.999))).rgb;
    float nearWall = smoothstep(-.67,.18,p.z);
    float fringe = smoothstep(-.09,.095,p.z);
    vec3 surface = mix(vec3(.012,.083,.17), vec3(.005,.28,.38), .5 + .5 * p.y);
    c = mix(c, surface, fringe * .58);
    float sheen = smoothstep(-.3,.84,p.y) * .62 + .26;
    float lace = (.25 + .76 * nearWall) * (pool.r * swell.g + .35 * swell.r * pool.b);
    float chop = (pool.g - .5) * .042 + (salt.g - .5) * .012;
    // The shore is one continuous fold, even overhead. Submerged
    // reefs show through the blue face. A fringe of white water and
    // short, bent wind crests give both beaches a readable direction.
    float beach = p.z + chop;
    float edge = abs(beach);
    float lip = 1. - smoothstep(.0,.11,edge);
    float line = 1. - smoothstep(.001,.016,abs(beach + .019 * (salt.r - .5)));
    vec3 green = mix(vec3(.04,.43,.56),vec3(.43,.98,.81),sheen);
    float shoal = smoothstep(-.15,-.018,beach) * (1. - smoothstep(.0,.05,beach));
    float surf = smoothstep(.22,.91,pool.g * .68 + .78 * salt.r + .27 * salt.g);
    c *= 1. - .21 * smoothstep(.0,.039,beach) * lip;
    c = mix(c,green * (.83 + .27 * salt.g),shoal * (.37 + .33 * salt.b));
    c += green * (.23 * lace + .37 * line + .17 * lip);
    c = mix(c,vec3(.85,1.,.93),clamp(surf * (line + .57 * shoal),0.,.92));
    float latitude = asin(clamp(abs(p.y),0.,1.));
    float wind = sin(latitude * 39. - .94 * time + 4.8 * warp.y + 1.8 * salt.g);
    float whitecap = smoothstep(.62,1.,wind) * smoothstep(.46,.88,pool.b + .36 * salt.r);
    float curlLight = smoothstep(.43,1.26,latitude) * (.46 + .54 * nearWall);
    c += vec3(.44,.94,.84) * whitecap * curlLight * .43;
    c += nearWall * vec3(.019,.112,.116) * warp.x;
    float shine = max(0., dot(normalize(p + slope + vec3(warp * .29,0.)), sun));
    float glint = smoothstep(.52,.92,pool.g + .32 * salt.a) * smoothstep(.17,.89,shine);
    c += vec3(.87,.84,.48) * glint * (.22 + .44 * pool.r) * nearWall;

    // The moving face stands proud of the darker trough behind it.
    // Light through the broken edge is strongest on the leading slope.
    float strength = max(foam.x, foam.y);
    float red = foam.y / max(.001, foam.x + foam.y);
    float rough = (salt.b - .5) * .30 + (pool.b - .5) * .23;
    float face = smoothstep(.045,.57,strength);
    float jet = smoothstep(.58,.92,strength + rough + .48 * flank);
    float spill = smoothstep(.85,1.025,strength + rough);
    float broken = smoothstep(.25,.82,curl * (.40 + pool.g + .32 * salt.r));
    vec3 ink = mix(vec3(.0,.11,.21),vec3(.27,.016,.14),red);
    vec3 sea = mix(vec3(.02,.58,.67),vec3(.88,.066,.21),red);
    vec3 flash = mix(vec3(.9,1.,.98),vec3(1.,.55,.47),red);
    c = mix(c,ink,face * clamp(.53 - 2. * flank,.05,.79));
    c = mix(c,sea,clamp(.54 * jet + .36 * face + .36 * broken,0.,1.));
    c = mix(c,flash,clamp(spill * (.68 + .49 * salt.a) + .44 * broken,0.,1.));
    c += flash * (.086 * jet + .42 * face * salt.r);
    for (int i = 0; i < 2; i++) {
      vec4 cup = cups[i];
      vec3 offset = p - vec3(cup.xy,0.);
      float d = length(offset) * ${R.toFixed(1)};
      if (d < 10.) {
        float r = d + .73 * warp.y;
        float rim = 1. - smoothstep(.06,.73,abs(r - 1.7 - 3.4 * cup.z - .91 * cup.w));
        float halo = 1. - smoothstep(1.,6.,d);
        vec3 pearl = i == 0 ? vec3(.65,.98,1.) : vec3(1.,.37,.21);
        c *= 1. - .36 * halo;
        c += pearl * (rim * (.17 + .58 * cup.z + .32 * salt.r) + .44 * cup.w * halo);
      }
    }
    c *= 1. - .27 * pow(length((screen - .5) * 1.41), 3.);
    gl_FragColor = vec4(c, 1.);
  }`;

export function ocean() {
  const backdrop = new T.Scene(), target = new T.WebGLRenderTarget(1, 1);
  const waves = Array.from({ length: LIMIT }, () => new T.Vector4());
  const cups = [new T.Vector4(), new T.Vector4()];
  const common = {
    currents: { value: lightMap() }, time: { value: 0 }, sun: { value: new T.Vector3() },
  };
  const resolution = new T.Vector2();
  const spray = surfSpray(waves, resolution);
  const uniforms = { ...common, waves: { value: waves }, cups: { value: cups }, count: { value: 0 },
    behind: { value: target.texture }, resolution: { value: resolution } };
  const material = new T.ShaderMaterial({
    side: T.BackSide, uniforms, vertexShader: vertex, fragmentShader: paint,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 224, 144), material);
  mesh.frustumCulled = false;
  mesh.add(spray.points);
  const giant = whale(common), banks = reef(common);
  backdrop.add(skylight(common), giant.mesh, banks.mesh);
  return { mesh,
    prepare(renderer, camera) {
      renderer.setRenderTarget(target);
      const ready = renderer.compileAsync(backdrop, camera);
      renderer.setRenderTarget(null);
      return ready;
    },
    size(renderer, detail) {
      renderer.getDrawingBufferSize(resolution);
      target.samples = detail.density > 1.3 ? Math.min(2, renderer.capabilities.maxSamples || 0) : 0;
      target.setSize(Math.ceil(resolution.x * detail.distant), Math.ceil(resolution.y * detail.distant));
      spray.density(detail.spray);
    },
    reset(s, coming) {
      const rand = random(s.seed ^ 0xa1be41ce);
      common.sun.value.set(rand.in(-.38,.38), rand.in(.64,.93), -.68).normalize();
      giant.reset(s.seed);
      banks.reset(s, coming);
    },
    draw(s, time, renderer, camera) {
      common.time.value = time;
      giant.draw(s, time);
      banks.draw(s);
      for (let i = 0; i < cups.length; i++) {
        const f = s.players[i];
        if (f?.wet) cups[i].set(Math.sin(f.a), -Math.cos(f.a), f.pressure, f.kick / 36);
        else cups[i].set(0,0,0,0);
      }
      uniforms.count.value = s.waves.length;
      spray.draw(s.waves.length);
      for (let i = 0; i < s.waves.length; i++) {
        const w = s.waves[i], f = front(s.tick - w.tick);
        waves[i].set(Math.sin(w.a), -Math.cos(w.a), (w.who ? -1 : 1) * f.arc, f.height);
      }
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(backdrop, camera);
      renderer.setRenderTarget(null);
    },
  };
}
