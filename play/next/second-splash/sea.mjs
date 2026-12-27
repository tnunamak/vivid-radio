import { coats, worn } from "./coats.mjs";
import * as T from "/vendor/three-160.module.js";
import { clamp, mix, random } from "../../kit/run.mjs";
import { R, HALF, WIDTH, CUP, LIFE, front, wrap } from "./water.mjs";
import { lightMap, skylight } from "./sky.mjs";
import { whale } from "./whale.mjs";
import { BAND, whitecap } from "./wake.mjs";
import { silver } from "./silver.mjs";
import { serpent } from "./serpent.mjs";
import { reef } from "./reef.mjs";
import { surfSpray } from "./spray.mjs";
import { pool, POOL } from "./pool.mjs";
import { bright, mood, TURN, water as tideWater } from "./tides.mjs";
import { beacon, BEACON } from "./beacon.mjs";

// Even if every fish could leap again on tick nine, all its waves fit.
const LIMIT = coats.length * (1 + Math.floor(LIFE / 9));

const vertex = `
  uniform highp sampler2D wakes;
  uniform vec4 cups[6];
  uniform int count;
  uniform vec3 coats[6];
  varying vec3 p, slope;
  varying vec2 foam;
  varying vec3 hue;
  varying float flank, curl;
  void main() {
    p = normalize(position);
    float h = 0.;
    slope = vec3(0.);
    foam = vec2(0.); hue = vec3(0.);
    flank = curl = 0.;
    for (int i = 0; i < ${LIMIT}; i++) {
      if (i >= count) break;
      vec4 w = texelFetch(wakes, ivec2(0,i), 0);
      vec4 cap = texelFetch(wakes, ivec2(1,i), 0);
      float cosArc = clamp(dot(w.xy, p.xy),-1.,1.);
      if (abs(cosArc - cap.x) > ${BAND}) continue;
      float edge = acos(-cosArc) * ${R.toFixed(1)};
      float k = min(1., edge / ${CUP.toFixed(1)});
      float d = ${HALF} - edge * k * (2. - k);
      float x = (d - abs(w.z)) / ${WIDTH};
      if (abs(x) >= 1.) continue;
      float y = 1. - x*x;
      float beach = 1. - smoothstep(.02,.39,abs(p.z));
      float exposed = mix(cap.y,cap.w,beach);
      float crest = y*y*y * min(1., w.w * 3.) * exposed;
      if (crest > max(foam.x,foam.y)) hue = coats[int(cap.z)] * crest;
      h += w.w * y*y*y;
      vec3 direction = (p * cosArc - vec3(w.xy,0.)) * inversesqrt(max(.0001, 1. - cosArc*cosArc));
      slope += direction * (-6. * x * y*y * w.w * k * (4. - 3. * k) / ${WIDTH});
      if (w.z < 0.) foam.y = max(foam.y, crest);
      else foam.x = max(foam.x, crest);
      flank += x * crest;
      curl = max(curl, max(0., 1. - 5.1 * abs(x + .53)) * min(1., w.w * 3.) * exposed);
    }
    for (int i = 0; i < 6; i++) {
      vec4 cup = cups[i];
      float r = length(p - vec3(cup.xy,0.)) * ${R.toFixed(1)};
      float dip = 1. - smoothstep(0.,5.,r);
      float rim = 1. - smoothstep(0.,1.77,abs(r - 5.));
      h += cup.z * (-.53 * dip + .35 * rim);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p * (${R.toFixed(1)} - h), 1.);
  }`;

const paint = TURN + POOL + BEACON + `
  varying vec3 p, slope;
  varying vec2 foam;
  varying vec3 hue;
  varying float flank, curl;
  uniform sampler2D currents, behind;
  uniform vec2 resolution;
  uniform vec3 swimmers[6], coats[6];
  uniform float worn;
  uniform float time;
  uniform vec3 sun, moon;
  uniform vec4 cups[6];
  uniform float hush, tame, quiet;
  uniform float thrown[6];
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
    float chop = (pool.g - .5) * .061 + (salt.g - .5) * .021;
    chop += .017 * sin(15. * p.y - 5. * p.x + .91 * time + 2.7 * flow.x);
    // The shore is one continuous fold, even overhead. Submerged
    // reefs show through the blue face. A fringe of white water and
    // short, bent wind crests give both beaches a readable direction.
    float beach = p.z + chop;
    float cascade = smoothstep(.13,.91,.63 * swell.g + .48 * pool.b);
    float height = abs(beach);
    float lip = 1. - smoothstep(.0,.13,height);
    float peak = .013 * (salt.r - .5);
    float line = 1. - smoothstep(.001,.020,abs(beach + peak));
    vec3 green = mix(vec3(.012,.49,.63),vec3(.39,.99,.83),sheen);
    float shoal = smoothstep(-.15,-.013,beach) * (1. - smoothstep(-.012,.066,beach));
    float crest = smoothstep(.34,.92,pool.g * .46 + .91 * salt.r + .27 * salt.g);
    float birth = .31 + .79 * cascade;
    float trench = smoothstep(-.046,.014,beach) * (1. - smoothstep(.015,.116,beach));
    c *= 1. - .52 * trench * (.41 + .71 * cascade);
    c = mix(c,green * (.60 + .38 * salt.g),shoal * (.18 + .39 * salt.b));
    c += green * (.19 * lace + .19 * line * birth + .125 * lip);
    c = mix(c,vec3(.85,1.,.93),clamp(birth * crest * (.99 * line + .78 * shoal),0.,.89));

    // A crossing wind. Lean the long crests in two directions, so
    // the white tips wrap up the side of the sea and back overhead.
    vec3 north = normalize(vec3(sun.x * .53,.97,-.058));
    float arc = acos(clamp(dot(p,north),-1.,1.));
    float t = 26. * arc + 1.23 * time + 2.13 * flow.x + 2.16 * warp.y;
    float grain = .42 * sin(t + 2.1) + 1.93 * salt.b;
    float high = cos(t + grain);
    float shortWind = sin(1.83 * t - .82 * time + 2.53 * pool.g + 4.3 * salt.g);
    float caps = smoothstep(.69,1.,high) * smoothstep(.5,.95,pool.b + .27 * salt.r);
    float tooth = smoothstep(.74,1.,shortWind) * smoothstep(.52,.93,pool.g + .27 * salt.b);
    float clear = .061 + .94 * smoothstep(.19,.81,abs(p.y) + .74 * abs(p.x) + .68 * p.z);
    c = mix(c,vec3(.002,.072,.19),clear * .14 * smoothstep(.3,.85,-high));
    c += clear * mix(vec3(.11,.52,.68),vec3(.51,.97,.86),sheen) *
      (.049 * smoothstep(-.52,.89,high) + .217 * caps + .094 * tooth);

    // Out beyond the breaking edge the wind draws crests out of
    // the deep troughs. A crest only breaks where two sets meet.
    float run = p.z + .085 * sin(3.7 * p.x + 2.16 * p.y + 2.3 * warp.y);
    float swellT = 29. * run - 1.7 * time + 2.7 * flow.x + 1.03 * salt.g;
    float fold = sin(swellT);
    float breaking = smoothstep(.38,.93,.67 * swell.b + .49 * pool.g + .41 * salt.r);
    float close = smoothstep(-.13,.18,p.z) * (1. - smoothstep(.51,.79,p.z));
    c *= 1. - close * .3 * smoothstep(.01,.93,-fold);
    c += vec3(.13,.67,.79) * close * smoothstep(.0,.62,fold) * (.09 + .23 * breaking);
    c = mix(c,vec3(.85,.98,.91),close * smoothstep(.80,1.,fold) * breaking * .58);
    c += nearWall * vec3(.019,.112,.116) * warp.x;
    // The high light scatters into a long trail across the closest
    // water. Dark troughs cut it into a thousand passing mirrors.
    vec2 horizon = normalize(p.xy + .00001);
    float reach = smoothstep(-.023,.29,p.z) * smoothstep(.13,.87,-horizon.y);
    float streak = abs(horizon.x - sun.x * .57 + .43 * warp.x + .095 * (salt.g - .5));
    float sunlit = 1. - smoothstep(.0,.17 + .15 * p.z,streak);
    float fleck = smoothstep(.51,.92,salt.g * .5 + .6 * pool.g + .39 * salt.r);
    c += vec3(.125,.285,.21) * reach * sunlit;
    c = mix(c,vec3(1.,.92,.63),min(.95,reach * sunlit * fleck * (1.11 + .31 * salt.a)));
    float shine = max(0., dot(normalize(p + slope + vec3(warp * .29,0.)), sun));
    float glint = smoothstep(.52,.92,pool.g + .32 * salt.a) * smoothstep(.17,.89,shine);
    c += vec3(.87,.84,.48) * glint * (.22 + .44 * pool.r) * nearWall;

    c = turned(c);
    if (glow > 0.) {
      // The full moon, seen from below. It is placed on the glass, where the
      // wide lens cannot stretch it. What swims in front of it is dark.
      vec2 to = (gl_FragCoord.xy - moon.xy) / moon.z + warp * .05;
      float away = length(to);
      float clearSky = smoothstep(.16,.5,dot(texture2D(behind,screen).rgb,vec3(.33)));
      float seas = smoothstep(.47,.66,texture2D(currents,to * .17 + .23).g);
      vec3 pearl = mix(vec3(1.,1.,.965),vec3(.66,.74,.88),seas * .8) * (1. - .13 * away * away);
      c += glow * vec3(.27,.36,.60) * (.62 * exp(-1.5 * max(0.,away - 1.)) + .2 * exp(-.45 * away)) * (.35 + .65 * clearSky);
      c = mix(c,pearl,glow * clearSky * (1. - smoothstep(.96,1.02,away)));
    }

    // The moving face stands proud of the darker trough behind it.
    // Light through the broken edge is strongest on the leading slope.
    // Keep the light coming through the fins dark enough to see
    // both silhouettes when two or three breaking faces cross.
    float distanceToFish = 100., soon = 0.;
    for (int j = 0; j < 6; j++) {
      float d = length(gl_FragCoord.xy - swimmers[j].xy) * swimmers[j].z;
      distanceToFish = min(distanceToFish, d);
      soon = max(soon, thrown[j] * (15. - d));
    }
    float free = smoothstep(1.2,10.7,distanceToFish);
    c *= .77 + .23 * free;
    // While a catch is counted the water sinks, but the shore keeps its light.
    c *= 1. - hush * (1. - .75 * lip);
    if (lagoon.w > 0.) c = pooled(c, p, coats[0], pool, salt, warp, free);
    float strength = max(foam.x, foam.y) * (0.16 + 0.84 * free);
    // With homes a wave only throws. It is a quiet fold in the water, and lights up beside the fish it is about to throw.
    // No branch: a slow graphics card works out both sides of one, for every pixel.
    strength *= quiet * mix(1., mix(.34 * smoothstep(.2,1.,strength), 1., smoothstep(0.,8.,soon)), tame);
    float red = foam.y / max(.001, foam.x + foam.y);
    float rough = (salt.b - .5) * .30 + (pool.b - .5) * .23;
    float face = smoothstep(.078,.73,strength);
    float jet = smoothstep(.64,.94,strength + rough + .48 * flank * free);
    float spill = smoothstep(.85,1.025,strength + rough);
    float broken = smoothstep(.25,.82,curl * free * (.40 + pool.g + .32 * salt.r));
    float theirs = red;
    red = max(red, max(worn, glow));
    vec3 pigment = hue/max(.001,max(foam.x,foam.y));
    vec3 ink = mix(vec3(.0,.11,.21),pigment*.22,red);
    vec3 sea = mix(vec3(.02,.58,.67),pigment*.90,red);
    vec3 flash = mix(vec3(.9,1.,.98),mix(pigment,vec3(1.),.41),red);
    vec3 dark = c;
    c = mix(c,ink,face * clamp(.53 - 2. * flank,.05,.79));
    c = mix(c,sea,clamp(.45 * jet + .31 * face + .28 * broken,0.,1.));
    c = mix(c,flash,clamp(spill * (.52 + .48 * salt.a) + .37 * broken,0.,1.));
    c += flash * (.086 * jet + .42 * face * salt.r);
    if (glow > 0.) {
      // At night a wave is living light in dark water: one torn crest,
      // sparks that stay behind it, and a shine that dies away. The own one
      // is broad and has a warm rim. A rival's is a thread in his colour.
      float mine = 1. - theirs;
      float x = flank / max(.02, max(foam.x,foam.y)) + .34 * (salt.g - .5) + .2 * (pool.b - .5);
      float crest = strength * (1. - smoothstep(.0,mix(.03 + .10 * strength,.10 + .26 * strength,mine),abs(x - .12)));
      float sparks = smoothstep(.42,.86,.62 * salt.r + .5 * pool.r + .2 * salt.a) * smoothstep(.02,.4,strength) * (1. - smoothstep(-.1,.5,x));
      vec3 own = mix(pigment * pigment, vec3(.56,.68,.92), mine);
      dark = dark * (1. - .5 * face) + own * (.30 * strength + .34 * face * smoothstep(-.9,.2,x));
      dark += pigment * sparks * mix(.3,.85,mine) + mix(pigment,vec3(1.),.5 * mine) * crest * (.62 + .75 * salt.r) * mix(.62,1.2,mine);
      dark += vec3(1.,.74,.52) * mine * strength * (1. - smoothstep(.03,.17,abs(x + .24))) * (.42 + .6 * salt.r);
      c = mix(c,dark,glow);
    }
    c = rested(c, p, pool, salt, warp, free);
    for (int i = 0; i < 6; i++) {
      vec4 cup = cups[i];
      vec3 offset = p - vec3(cup.xy,0.);
      float d = length(offset) * ${R.toFixed(1)};
      if (cup.w < .0 && d < 16.) {
        float t = -cup.w - 1.;
        float d0 = d + .55 * warp.x;
        float r = 3.4 + 11.6 * sqrt(t);
        float loop = 1. - smoothstep(.03,.44,abs(d0 - r));
        float fan = 1. - smoothstep(.2,2.6,abs(d0 - r + .74));
        float shiver = sin(3.14159 * min(1.,t * 1.67 + .18));
        c += mix(vec3(.38,.95,1.),coats[0],glow) * (.43 * loop + .19 * fan) * shiver;
      } else if (d < 10.) {
        float r = d + .73 * warp.y;
        float rim = 1. - smoothstep(.06,.73,abs(r - 1.7 - 3.4 * cup.z - .91 * cup.w));
        float halo = 1. - smoothstep(1.,6.,d);
        vec3 pearl = i == 0 ? mix(vec3(.65,.98,1.),coats[0],glow) : coats[i];
        c *= 1. - .36 * halo;
        c += (i == 0 ? 1. : 1. - .7 * tame) * pearl * (rim * (.17 + .58 * cup.z + .32 * salt.r) + .44 * cup.w * halo);
      }
    }
    c *= 1. - .27 * pow(length((screen - .5) * 1.41), 3.);
    gl_FragColor = vec4(c, 1.);
  }`;

// How close the wave of somebody else is to a fish on the shore, 0 to 1.
const NEAR = 20;
const smooth = x => x * x * (3 - 2 * x);
function thrown(s, f, i) {
  let k = 0;
  for (const w of s.waves) {
    const gap = Math.abs(wrap(f.a - w.a)) * R - front(s.tick - w.tick, w.swell).arc;
    if (w.who !== i && gap > -3 && gap < NEAR) k = Math.max(k, 1 - Math.max(0, gap) / NEAR);
  }
  return k;
}

export function ocean() {
  const backdrop = new T.Scene(), target = new T.WebGLRenderTarget(1, 1);
  // Two texels per wave keep all 180 possible records within the
  // WebGL 2 minimum uniform budget. The dye never changes the surface.
  const data = new Float32Array(LIMIT * 8);
  const wakes = new T.DataTexture(data, 2, LIMIT, T.RGBAFormat, T.FloatType);
  const cups = coats.map(() => new T.Vector4());
  const swimmers = coats.map(() => new T.Vector3());
  const tide = mood(), lit = pool();
  let own = tideWater(1), high = 0;
  const common = { ...tide.uniforms,
    currents: { value: lightMap() }, time: { value: 0 }, sun: { value: new T.Vector3() },
  };
  const resolution = new T.Vector2(), moon = new T.Vector3(), rests = beacon();
  const spray = surfSpray(wakes, resolution, LIMIT);
  const uniforms = { ...common, ...lit.uniforms, ...rests.uniforms, moon: { value: moon }, tame: { value: 0 }, quiet: { value: 1 }, thrown: { value: [0, 0, 0, 0, 0, 0] }, coats: { value: coats }, worn, wakes: { value: wakes },
    swimmers: { value: swimmers }, cups: { value: cups }, count: { value: 0 },
    behind: { value: target.texture }, resolution: { value: resolution }, hush: { value: 0 } };
  const material = new T.ShaderMaterial({
    side: T.BackSide, uniforms, vertexShader: vertex, fragmentShader: paint,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 224, 144), material);
  mesh.frustumCulled = false;
  mesh.add(spray.points);
  const giant = whale(common), banks = reef(common), shoal = silver(common);
  const passer = serpent(); let known = false, due = false;
  backdrop.add(skylight(common), giant.mesh, banks.mesh, shoal.mesh, passer.mesh);
  return { mesh,
    prepare(renderer, camera) {
      known = false;
      renderer.setRenderTarget(target);
      const ready = renderer.compileAsync(backdrop, camera);
      renderer.setRenderTarget(null);
      return ready;
    },
    // One picture of whoever may come by, without any light, and one of the whale, which the deep
    // covers at once, for the graphics card to know them (firsts.mjs).
    first() { if (!known) { known = due = true; passer.first(); } },
    visit(it, camera, aspect) { passer.draw(it, camera, aspect); },
    size(renderer, detail) {
      renderer.getDrawingBufferSize(resolution);
      target.samples = detail.density > 1.3 ? Math.min(2, renderer.capabilities.maxSamples || 0) : 0;
      target.setSize(Math.ceil(resolution.x * detail.distant), Math.ceil(resolution.y * detail.distant));
      spray.density(detail.spray);
    },
    reset(s, coming, turn) {
      const rand = random(s.seed ^ 0xa1be41ce);
      own = tideWater(turn);
      tide.set(own); lit.reset();
      common.sun.value.set(rand.in(-.38,.38), rand.in(...own.high), -.68).normalize();
      high = common.sun.value.y;
      giant.reset(s.seed);
      banks.reset(s, coming);
      shoal.reset(s);
      passer.reset(s.seed);
      // Only one thing swims in front of the moon, and it is seen whole.
      shoal.mesh.visible = !own.glow;
      rests.reset();
    },
    // The tide is over. seconds: since the end of the race.
    leave(next, seconds) {
      const k = clamp((seconds - .5) / 5, 0, 1), to = tideWater(next);
      tide.leave(own, to, k);
      if (own.glow < to.glow) common.sun.value.setY(high - .62 * k * k);
      if (own.glow > to.glow) common.sun.value.setY(high - .62 * (k < .5 ? 4 * k * k : (2 - 2 * k) ** 2));
    },
    tick(s) { lit.tick(s); rests.tick(s); },
    draw(s, time, renderer, camera, waiting, aim, soon = null, hush = 0, raids = null) {
      uniforms.hush.value = hush;
      lit.draw();
      common.time.value = time;
      rests.draw(s.tick, s.home ? 0 : 1);
      if (due) { due = false; giant.first(camera); renderer.setRenderTarget(target); renderer.clear(); renderer.render(giant.mesh, camera); }
      giant.draw(s, time, camera);
      banks.draw(s);
      shoal.draw(s);
      for (let i = 0; i < cups.length; i++) {
        const f = s.players[i];
        const centre = swimmers[i];
        if (f) {
          centre.set(f.x, -f.y, i ? -.88 - .13 * i : .78).applyMatrix4(camera.matrixWorldInverse);
          const size = -.5 * resolution.y * camera.projectionMatrix.elements[5] / centre.z;
          centre.applyMatrix4(camera.projectionMatrix);
          centre.set((1 + centre.x) * .5 * resolution.x, (1 + centre.y) * .5 * resolution.y, 1 / size);
        } else centre.set(-200, -200, 1);
        if (f?.wet) {
          const pulse = !i && !s.tick ? -1 - (.12 + waiting / 2.76) % 1 : f.kick / 36;
          // His own wave lifts the water under him as soon as it would throw him.
          cups[i].set(Math.sin(f.a), -Math.cos(f.a), i ? .35 * f.pressure : Math.max(f.pressure, .85 * lit.lift), pulse);
        }
        else cups[i].set(0,0,0,0);
      }
      moon.copy(common.sun.value).multiplyScalar(100).add(camera.position).project(camera);
      moon.set((1 + moon.x) * .5 * resolution.x, (1 + moon.y) * .5 * resolution.y, .058 * resolution.y);
      uniforms.count.value = s.waves.length;
      uniforms.tame.value = +!!s.home;
      uniforms.quiet.value = s.home ? 1 - .85 * smooth(clamp(2 * hush, 0, 1)) : 1;
      if (s.home) s.players.forEach((f, i) => { uniforms.thrown.value[i] = f.wet ? thrown(s, f, i) : 0; });
      spray.draw(s.waves.length);
      const latest = s.waves.findLast(w => !w.who);
      for (let i = 0; i < s.waves.length; i++) {
        const w = s.waves[i], f = front(s.tick - w.tick, w.swell);
        const newest = w === latest, mine = !w.who && (own.glow || newest || w.swell > .25);
        // White can follow the own ring until it closes, also where nobody can reach it.
        const usable = mine ? +(f.arc > 0 && f.arc < HALF) : whitecap(s, w, f.arc);
        const raid = raids?.get(w) ?? 0, hot = w.who ? soon?.wave === w || raid === 1 : aim?.face?.wave === w && aim.face.peak >= 11.5;
        const light = usable * bright({ age: s.tick - w.tick, who: w.who, newest, mine, hot, raid, players: s.players.length, glow: own.glow, hush });
        const j = i * 8;
        data[j] = Math.sin(w.a); data[j + 1] = -Math.cos(w.a);
        data[j + 2] = w.who ? -f.arc : f.arc; data[j + 3] = f.height;
        // Where gold is carried home a wave only matters at the shore, so nothing of it is seen out in the lagoon.
        data[j + 4] = Math.cos(f.arc / R); data[j + 5] = s.home ? 0 : light;
        data[j + 6] = w.who; data[j + 7] = Math.max(light, usable * .39 * (1 - own.glow));
      }
      if (s.waves.length) wakes.needsUpdate = true;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(backdrop, camera);
      renderer.setRenderTarget(null);
    },
  };
}
