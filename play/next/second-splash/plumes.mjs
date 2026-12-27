import * as T from "/vendor/three-160.module.js";
import { STEP } from "../../kit/run.mjs";
import { R, wrap } from "./water.mjs";
import { coats, night } from "./coats.mjs";

// Follow the fish only as far as the water actually carries it. If
// it takes off, leave the curl breaking at the foot of that flight.
// A missed bite has its own fixed position, even if the gold moves.
export function plumes() {
  const hits = coats.map(() => null);
  const strip = new T.PlaneGeometry(38, 24, 38, 1).translate(-7, 0, 0);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex(strip.index);
  geometry.setAttribute("position", strip.attributes.position);
  function field(name) {
    const a = new T.InstancedBufferAttribute(new Float32Array(hits.length * 4), 4);
    geometry.setAttribute(name, a.setUsage(T.DynamicDrawUsage));
    return a;
  }
  const shore = field("shore"), dyes = field("dyes"), bite = field("bite");
  const material = new T.ShaderMaterial({
    uniforms: { coats: { value: coats }, night },
    transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide,
    vertexShader: `
      attribute vec4 shore, dyes, bite;
      varying vec2 p;
      varying vec4 coat, lost;
      varying float time;
      void main() {
        p = position.xy;
        float angle = shore.x + shore.z * p.x / ${R.toFixed(1)};
        vec2 xy = vec2(sin(angle), -cos(angle)) * (shore.y - p.y);
        time = shore.w;
        coat = dyes;
        lost = bite;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(xy,0.,1.);
      }`,
    fragmentShader: `
      uniform vec3 coats[6];
      uniform float night;
      varying vec2 p;
      varying vec4 coat, lost;
      varying float time;
      float line(float d, float w) {
        return 1. - smoothstep(w*.31, w+.15, abs(d));
      }
      void main() {
        vec3 ink = coats[int(coat.x+.5)];
        vec3 fish = coats[int(coat.y+.5)];
        float open = smoothstep(0.,.117,time);
        float wash = coat.w;
        float reach = 1.53 + (1.46 + wash*.93)*open;
        float angle = mod(atan(p.y,p.x) + 3.05 + .45*time, 6.283185);
        float stroke = clamp(angle/reach,0.,1.);
        float swell = sin(3.14159265*stroke);
        float phase = time*20. - angle*3.;
        float chop = .28*sin(phase*1.8) + .16*sin(phase*3.3) + .11*cos(phase*7.9);
        float fray = .5 + .29*cos(phase*2.6+p.x) + .21*sin(phase*4.9);
        float rim = 6.46 + 1.5*open - 3.4*stroke + chop;
        float edge = length(p) - rim;
        float lip = smoothstep(0.,.39,angle) * (1.-smoothstep(reach-.51,reach,angle));
        float width = .52 + (.84 + wash*.38)*swell;
        // The first seam carries the owner. The torn, inner edge picks
        // up the colour of the fish that went over.
        float cover = line(edge,width+.54)*lip;
        float front = line(edge-.32,width*.77)*lip;
        float foam = line(edge-.66,.47)*lip;
        float fleck = line(edge-1.73-.56*sin(phase*2.6),.34)*lip*smoothstep(.28,.76,fray);
        float back = line(edge+1.17,.62)*lip*(.63+.37*fray);
        // A low tail grows over the actual distance slid on the shore.
        float trail = 1. - smoothstep(3.4,7.5,-p.x-lost.w);
        float track = p.y + 3.2 + .71*sin(1.3*p.x+time*13.);
        trail *= 1. - smoothstep(-4.,-1.,p.x);
        cover = max(cover, line(track,1.65)*trail);
        front = max(front, line(track-.25,1.01)*trail);
        foam = max(foam, line(track+.3,.28)*trail);
        vec3 c = mix(vec3(.005,.043,.10),ink,front);
        c = mix(c,fish,back);
        // At night only his own water is white.
        c = mix(c,mix(vec3(1.,1.,.92),ink,.8*night*step(.5,coat.x)),max(foam*.88,fleck*.94));
        float a = max(max(cover,fleck),back)*coat.z*(1.-smoothstep(.18,.51,time));
        a *= .72 + .28*fray;
        // Only an actual lost bite splits a burst of scales at the food.
        if (lost.z >= 0. && lost.z < .45) {
          float t = lost.z/.45;
          vec2 g = p-lost.xy;
          float start = 1.-(1.-t)*(1.-t);
          float scatter = 0.;
          for (int i=0; i<6; i++) {
            float j = float(i);
            float u = j*1.0472 + .34*sin(j*8.15+1.2) + .57*start;
            vec2 d = vec2(cos(u),sin(u));
            vec2 q = g - (4.4+.95*cos(j*4.6)+start*(4.7+1.9*sin(7.41*j)))*d;
            float s = abs(dot(q,d))*.56 + abs(dot(q,vec2(-d.y,d.x)));
            scatter = max(scatter,1.-smoothstep(.28,.95,s+t*.57));
          }
          vec3 gold = mix(vec3(.55,.13,0.),vec3(1.,.86,.12),smoothstep(.11,.68,scatter));
          gold = mix(gold,vec3(1.,1.,.79),smoothstep(.76,1.,scatter));
          float stars = min(1.,scatter*1.64)*(1.-smoothstep(.47,1.,t));
          c = mix(c,gold,stars);
          a = max(a,stars);
        }
        gl_FragColor = vec4(c,a);
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 31;
  function tick(s) {
    for (const e of s.events) {
      if (e.kind === "wash" || e.kind === "bump") {
        const f = s.players[e.who];
        hits[e.who] = { ...e, tick: s.tick, start: f.a, a: f.a, radius: Math.hypot(f.x, f.y) };
      } else if (e.kind === "spill" && hits[e.who]) {
        hits[e.who].loss = { tick: s.tick, a: e.a, r: Math.hypot(e.x, e.y) };
      }
    }
    for (const h of hits) {
      if (!h) continue;
      const f = s.players[h.who];
      if (f.sweep?.tick === h.tick) {
        h.a = f.a;
        h.radius = Math.hypot(f.x, f.y);
      }
    }
  }
  function draw(s, after) {
    let n = 0;
    for (const h of hits) {
      if (!h) continue;
      const t = (s.tick - h.tick)*STEP + after;
      const loss = h.loss ? (s.tick - h.loss.tick)*STEP + after : -1;
      if (t > .51 && (loss < 0 || loss > .45)) continue;
      if (h.who && h.from && !h.loss) continue;
      const reach = R * wrap(h.a - h.start) * h.side;
      const along = h.loss ? R * wrap(h.loss.a - h.a) * h.side : 0;
      shore.setXYZW(n, h.a, h.radius, h.side, t);
      dyes.setXYZW(n, h.from, h.who, h.from && h.who ? .55 : 1, +(h.kind === "wash"));
      bite.setXYZW(n++, along, h.loss ? h.radius - h.loss.r : 0, loss, reach);
    }
    mesh.visible = n > 0;
    geometry.instanceCount = n;
    shore.needsUpdate = dyes.needsUpdate = bite.needsUpdate = n > 0;
  }
  return { mesh, tick, draw, reset() { hits.fill(null); } };
}
