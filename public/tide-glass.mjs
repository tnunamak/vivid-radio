/* A pocket of water that carries its own little swimmer. The parent owns
   placement, orientation, scale and the encounter. No screen read or light. */
import {tideTraits} from "./tide-specimen.mjs?v=84";

export function createTideGlass(THREE, seed = 1) {
  const root = new THREE.Group();
  root.name = "tide-glass";
  const body = new THREE.Group();
  root.add(body);
  const tau = 2 * Math.PI, sin = Math.sin, cos = Math.cos;
  let state = (Number.isFinite(seed) ? Math.trunc(seed) : 1) >>> 0;
  function rand() {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  const phase = rand() * tau, tilt = (rand() - .5) * .8;
  const kind = Math.floor(rand() * 3), handed = rand() < .5 ? -1 : 1;
  const palette = [
    [0x4dcdc8, 0xffbb7a], [0x8ea2ff, 0xffa0a4], [0x62b6a7, 0xffde8c],
  ][kind];
  const U = {
    water: {value: new THREE.Color(palette[0])},
    pearl: {value: new THREE.Color(palette[1])},
    clock: {value: 0}, focus: {value: 0}, pulse: {value: 0},
    bloom: {value: 0}, gene: {value: phase},
  };
  const pieces = new Set(), materials = new Set();
  function mesh(name, geometry, material, parent, order) {
    const o = new THREE.Mesh(geometry, material);
    o.name = name;
    o.renderOrder = order;
    parent.add(o);
    pieces.add(geometry);
    materials.add(material);
    return o;
  }
  const vertex = `
    varying vec3 p, n, eye;
    void main() {
      vec4 at = modelViewMatrix * vec4(position, 1.);
      p = position;
      n = normalMatrix * normal;
      eye = -at.xyz;
      gl_Position = projectionMatrix * at;
    }
  `;
  const finish = `
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
  `;
  function shader(fragmentShader, side) {
    return new THREE.ShaderMaterial({
      uniforms: U, vertexShader: vertex, fragmentShader, side,
      transparent: true, depthWrite: false, forceSinglePass: true,
    });
  }
  function outline(a) {
    const asym = .087 * cos(a - .9) + .045 * sin(4 * a + phase);
    const shape = kind === 0 ? .15 * cos(3 * a + phase)
      : kind === 1 ? .16 * cos(2 * a + phase) + .057 * sin(3 * a)
      : .13 * sin(2 * a + phase) - .092 * cos(3 * a - phase);
    return 1 + asym + shape;
  }
  // Cut the silhouette in the actual gel, not with a circular billboard.
  // Three.js's sphere normals are rebuilt after the lobes and the cup deform it.
  const glass = new THREE.SphereGeometry(1, 36, 20);
  const gp = glass.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i);
    const a = Math.atan2(y, x) + tilt;
    const r = 1 + (outline(a) - 1) * (x*x + y*y);
    gp.setXYZ(i, .61*x*r, .59*y*r,
      z * (.292 + .035*x - .02*y) + .073*(x*x - y*y) + .044*x*y);
  }
  glass.computeVertexNormals();
  // Longitude duplicates exist for UVs; do not put a lighting seam there.
  const gn = glass.attributes.normal, weld = new THREE.Vector3();
  for (let row = 0; row <= 20; row++) {
    const a = row*37, b = a+36;
    if (row === 0 || row === 20) {
      weld.set(0,0,0);
      for (let i=a;i<=b;i++) { weld.x+=gn.getX(i); weld.y+=gn.getY(i); weld.z+=gn.getZ(i); }
      weld.normalize();
      for (let i=a;i<=b;i++) gn.setXYZ(i,weld.x,weld.y,weld.z);
    } else {
      weld.set(gn.getX(a)+gn.getX(b), gn.getY(a)+gn.getY(b), gn.getZ(a)+gn.getZ(b)).normalize();
      gn.setXYZ(a,weld.x,weld.y,weld.z);
      gn.setXYZ(b,weld.x,weld.y,weld.z);
    }
  }
  glass.computeBoundingSphere();
  const membrane = (side, rear) => shader(`
    uniform vec3 water, pearl;
    uniform float clock, focus, bloom, gene;
    varying vec3 p, n, eye;
    void main() {
      vec3 N = normalize(n);
      float rim = 1. - abs(dot(N, normalize(eye)));
      float lip = smoothstep(.14, .70, rim);
      float strand = exp(-58.*(rim-.43)*(rim-.43));
      float sheen = .55+.45*cos(atan(p.y,p.x)*9.+clock*.8+gene);
      float upper = smoothstep(-.38, .76, N.y - .38*N.x);
      float bend = p.y + .85*p.x*p.x - .29*p.x + .08*sin(p.x*9.+gene);
      float sweep = sin(bend*38. + .26*sin(clock*.68+gene) + p.z*8.);
      float crease = smoothstep(.84, .99, sweep) * upper * (.25+.75*lip);
      float key = pow(max(0., dot(N, normalize(vec3(-.44,.83,.36)))), 16.);
      float ink = smoothstep(.75,.98,rim) * (1. - .77*upper);
      float gleam = lip*upper*(.75-.53*smoothstep(.91,1.,rim));
      vec3 color = mix(water*.33, mix(water,pearl,.25+.25*bloom), upper);
      color = mix(color, vec3(.011,.023,.055), ink*.93);
      color += (vec3(.42,.67,.69)*gleam + vec3(.77,.73,.62)*key*.24
        + mix(water,pearl,bloom)*crease*.32) * (.84+.16*focus);
      color += strand*(.36+.66*sheen)*mix(vec3(.37,1.1,.94),vec3(1.3,.83,.4),upper*.85)
        + pow(sheen,5.)*lip*vec3(.68,.87,.94);
      ${rear
        ? "gl_FragColor = vec4(mix(vec3(.004,.024,.056), color*.72, lip), .62+.26*lip);"
        : "gl_FragColor = vec4(color, min(.94,.078+.64*lip+.27*key+.15*crease+.27*strand));"}
      ${finish}
    }
  `, side);
  mesh("back membrane", glass, membrane(THREE.BackSide, true), body, 0);

  // Cut a tapered ribbon around a 3D center line. Every width is created
  // once; the tips fold as they turn, so close passes show real parallax.
  function ribbon(pos, ix, segments, fn) {
    const off = pos.length / 3;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      pos.push(...fn(u, -1), ...fn(u, 1));
      if (i) {
        const a = off + 2*i - 2;
        ix.push(a, a+2, a+1, a+1, a+2, a+3);
      }
    }
  }
  function geometry(pos, ix) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  const arms = [], ai = [];
  const origin = phase + (kind === 0 ? -.65 : kind === 1 ? .50 : 2.4);
  const armCount = kind === 1 ? 2 : 3;
  for (let arm = 0; arm < armCount; arm++) {
    const a0 = origin + handed * arm * (.76 + rand()*.34);
    const reach = .82 + rand()*.082;
    const curl = handed * (.73 + rand()*.6);
    const toe = rand()*.11 - .055;
    ribbon(arms, ai, 24, (u, side) => {
      const a = a0 + curl*u*u + handed*.23*sin(u*Math.PI);
      const w = .046 * (1-u) * (.7+.3*sin(u*Math.PI)) + .002;
      const r0 = .555 * outline(a0 + tilt);
      const r = r0+(reach-r0)*sin(u*Math.PI*.75)+side*w*cos(u*3.8+arm);
      return [r*cos(a), r*sin(a), -.084+.19*sin(u*Math.PI)+toe*u+side*w*sin(u*3.8+arm)];
    });
  }
  const ribbonMat = shader(`
    uniform vec3 water, pearl;
    uniform float bloom, focus, pulse;
    varying vec3 p, n, eye;
    void main() {
      vec3 N = normalize(n);
      float edge = 1. - abs(dot(N,normalize(eye)));
      float key = .25 + .75*abs(dot(N, normalize(vec3(-.36,.85,.4))));
      float lit = smoothstep(.61,.87,length(p.xy));
      vec3 c = mix(water*.15, mix(water,pearl,.44+.45*bloom)*.68, key);
      c += lit*lit*(.10+.12*focus)*pearl + .08*pulse*water;
      gl_FragColor = vec4(c, .78+.20*edge);
      ${finish}
    }
  `, THREE.DoubleSide);
  mesh("curled glass ribbons", geometry(arms, ai), ribbonMat, body, 1);

  // A single folded bell and a set of tapered ribbons share one draw.
  // The same pool seed rebuilds these exact vertices in the travelling school.
  function anatomy(key,traits) {
    const {rise,span,folds,threads,bias}=traits;
    const sway=((key>>>0)%997)/997*tau;
    const cap = new THREE.SphereGeometry(1,18,10);
    const cp=cap.attributes.position;
    const jp=[], ji=Array.from(cap.index.array);
    for (let i=0;i<cp.count;i++) {
      const y=cp.getY(i), x=cp.getX(i), z=cp.getZ(i);
      const lower=y<0 ? .059 : rise*.0057;
      const flute=1+.054*cos(folds*Math.atan2(z,x)+sway);
      jp.push(.00675*span*x*flute+.108*bias*y,.03+lower*y,.091*z*flute);
    }
    cap.dispose();
    for (let j=0;j<threads;j++) {
      const a=j/(threads-1)-.5;
      ribbon(jp,ji,14,(u,side)=>[
        a*span*.008+.044*sin(u*4+j*.7+sway)*u+side*(.014*(1-u)+.002),
        -.007-u*(.172+.025*sin(j*2+sway)),
        -.01+a*.066+.085*u*u+.037*sin(u*5+j)*u,
      ]);
    }
    return geometry(jp,ji);
  }
  const tissue = shader(`
    uniform vec3 water, pearl;
    uniform float bloom, focus;
    varying vec3 p, n, eye;
    void main() {
      vec3 N = normalize(n);
      float edge = 1.-abs(dot(N,normalize(eye)));
      float crown = smoothstep(-.04,.14,p.y);
      float spot = exp(-35.*dot(p.xy-vec2(-.055,.082),p.xy-vec2(-.055,.082)));
      float lip = exp(-960.*(p.y-.024)*(p.y-.024));
      vec3 c = mix(water * 1.30, vec3(1.36,1.6,1.34), .09+.04*bloom+.38*crown);
      c = mix(c,c*.32, smoothstep(.76,1.,edge)*(1.-crown)*.64);
      c += vec3(1.,.93,.78)*(.47*spot*crown + .24*lip + .11*focus);
      gl_FragColor = vec4(c, .89+.10*crown);
      ${finish}
    }
  `, THREE.DoubleSide);
  const traits=tideTraits(seed);
  // Only the tissue changes color. The glass keeps its own palette.
  tissue.uniforms={...U,water:{value:new THREE.Color(traits.soft)}};
  const jelly=mesh("swimming pearl",anatomy(seed,traits),tissue,body,2);
  function companion(key) {
    const traits=tideTraits(key);
    const material=tissue.clone(), shape=anatomy(key,traits);
    material.uniforms.water.value.set(traits.soft);
    material.uniforms.focus.value=0;
    material.uniforms.bloom.value=1;
    pieces.add(shape);
    materials.add(material);
    const friend=new THREE.Mesh(shape,material);
    friend.name=jelly.name;
    friend.renderOrder=jelly.renderOrder;
    return friend;
  }

  // A single mesh of tiny, individually tilted octahedra. Two depths
  // make different points cross the swimmer as the current turns.
  const stars = [], si = [];
  for (let i = 0; i < 13; i++) {
    const a = phase + i*2.39996323;
    const r = .26 + rand()*.18, z = (i%2 ? 1 : -1)*(.06+rand()*.074);
    const x = r*cos(a), y = .91*r*sin(a), s = .019+rand()*.022;
    const b = stars.length/3;
    stars.push(x+s,y,z, x,y+s,z, x-s,y,z, x,y-s,z, x,y,z+s, x,y,z-s);
    for(let j=0;j<4;j++) si.push(b+j,b+(j+1)%4,b+4,b+(j+1)%4,b+j,b+5);
  }
  const glints = shader(`
    uniform vec3 water, pearl;
    uniform float bloom, focus;
    varying vec3 p, n, eye;
    void main() {
      float lit = .48+.52*abs(dot(normalize(n),normalize(eye)));
      gl_FragColor = vec4(lit*vec3(1.65,1.21,.56), .95);
      ${finish}
    }
  `, THREE.FrontSide);
  const motes = mesh("current of lights", geometry(stars, si), glints, body, 3);
  mesh("front membrane", glass, membrane(THREE.FrontSide, false), body, 4);

  const unit = x => Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
  let disposed = false;
  function update(timeSec, focus, pulse, progress) {
    if (disposed) return;
    const t = Number.isFinite(timeSec) ? Math.max(-1e9, Math.min(1e9, timeSec)) : 0;
    const near = unit(focus), beat = unit(pulse), earn = unit(progress);
    const grown = earn*earn*(3-2*earn);
    const swim = t*(.76+.09*kind)+phase;
    const fin = .5+.5*sin(swim*2);
    U.clock.value = t;
    U.focus.value = near;
    U.pulse.value = beat;
    U.bloom.value = grown;
    body.rotation.set(.067*sin(t*.28+phase), .083*cos(t*.24+phase), tilt*.20+.059*sin(t*.31+phase));
    jelly.position.set(-.045 + (.076+.031*near)*cos(swim), .044+.092*sin(swim)+.021*fin, .046+.061*cos(swim+.73));
    jelly.rotation.z = -.20*cos(swim)-.08*handed;
    const squeeze = .055*fin + .035*beat;
    jelly.scale.set(1-squeeze, 1+.72*squeeze, 1-squeeze);
    motes.rotation.set(.20*sin(t*.24+phase), .16*cos(t*.33+phase), handed*(.13*t+.28*grown));
    const opening = .88+.12*grown;
    motes.scale.set(opening, opening, opening);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    root.clear();
    for (const g of pieces) g.dispose();
    for (const m of materials) m.dispose();
    pieces.clear();
    materials.clear();
  }
  update(0, 0, 0, 0);
  return {root, update, companion, dispose};
}
