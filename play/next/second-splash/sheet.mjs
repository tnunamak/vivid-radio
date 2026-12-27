// Everything that lies flat on the picture in one place, as one thing to draw.
// A phone is held back by how many things it is asked to draw, and hardly by
// how large they are. So glow, rings, gold and its light share one shape, which
// is written anew for each picture. What is laid first lies lowest.
import * as T from "/vendor/three-160.module.js";
import { LAMP, WIDE } from "./fry.mjs";
import { night } from "./coats.mjs";
import { FACES } from "./minnow.mjs";

const TURN = 2 * Math.PI;
const GOLD = FACES.flatMap(([tone, ...corners]) => { const { r, g, b } = new T.Color(tone); return corners.map(at => [...at, r, g, b]); });
const SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

const material = new T.ShaderMaterial({
  uniforms: { night, slim: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide,
  // corner: where on a lamp this is. Its third number is 1 on a lamp, and 0 where the colour is simply laid on.
  vertexShader: `
    attribute vec4 tint;
    attribute vec3 corner;
    uniform float night, slim;
    varying vec4 paint;
    varying vec3 spot;
    void main() {
      paint = tint; spot = corner;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      gl_Position.xy += corner.z * corner.xy * projectionMatrix[1][1] * ${WIDE} * vec2(slim, 1.);
    }`,
  fragmentShader: `
    uniform float night;
    varying vec4 paint;
    varying vec3 spot;
    ${LAMP}
    void main() {
      if (spot.z > .5) { gl_FragColor = lamp(.5 * spot.xy, vec3(paint.rg, 0.), vec3(1.,.59,.0), night); return; }
      gl_FragColor = paint;
      #include <colorspace_fragment>
    }`,
});
material.forceSinglePass = true;

// corners, faces: the most there can be of them. What is more is left out.
export function sheet(corners, faces) {
  const shape = new T.BufferGeometry(), field = size => new T.BufferAttribute(new Float32Array(size * corners), size).setUsage(T.DynamicDrawUsage);
  const position = field(3), tint = field(4), corner = field(3), index = new T.BufferAttribute(new Uint16Array(3 * faces), 1).setUsage(T.DynamicDrawUsage);
  shape.setAttribute("position", position); shape.setAttribute("tint", tint); shape.setAttribute("corner", corner); shape.setIndex(index);
  const mesh = new T.Mesh(shape, material);
  mesh.frustumCulled = false;
  let n = 0, m = 0;
  const fits = (more, face) => n + more <= corners && m + 3 * face <= 3 * faces;
  function put(x, y, z, r, g, b, a, u = 0, v = 0, lit = 0) {
    position.setXYZ(n, x, y, z); tint.setXYZW(n, r, g, b, a); corner.setXYZ(n++, u, v, lit);
  }
  const face = (a, b, c) => { index.array[m++] = a; index.array[m++] = b; index.array[m++] = c; };
  return {
    mesh,
    clear() { n = m = 0; },
    // So many pieces across, each with the same points along it. at(a, b, put) lays point b of the edge a.
    strip(pieces, points, at) {
      if (!fits((pieces + 1) * points, 2 * pieces * (points - 1))) return;
      for (let a = 0; a < pieces; a++) for (let b = 0; b < points - 1; b++) {
        const p = n + points * a + b;
        face(p, p + 1, p + points); face(p + 1, p + points + 1, p + points);
      }
      for (let a = 0; a <= pieces; a++) for (let b = 0; b < points; b++) at(a, b, put);
    },
    ring(x, y, z, inner, outer, { r, g, b }, alpha, pieces) {
      this.strip(pieces, 2, (i, edge) => { const a = TURN * i / pieces, far = edge ? outer : inner; put(x + far * Math.cos(a), y + far * Math.sin(a), z, r, g, b, alpha); });
    },
    // One gold fish, as in the school.
    gold(x, y, z, turn, size, glow) {
      if (!fits(GOLD.length, GOLD.length / 3)) return;
      const c = size * Math.cos(turn), s = size * Math.sin(turn);
      for (const [px, py, pz, r, g, b] of GOLD) { index.array[m++] = n; put(x + px * c - py * s, y + px * s + py * c, z + size * pz, r * glow, g * glow, b * glow, 1); }
    },
    // The light of one gold fish, always as large as that of the school.
    lamp(x, y, z, glow, spark) {
      if (!fits(4, 2)) return;
      face(n, n + 1, n + 2); face(n, n + 2, n + 3);
      for (const [u, v] of SQUARE) put(x, y, z, glow, spark, 0, 1, u, v, 1);
    },
    // What was laid since clear() is what the picture shows. slim: how high the picture is for its width.
    done(slim) {
      mesh.visible = m > 0; material.uniforms.slim.value = slim; shape.setDrawRange(0, m);
      for (const [it, size] of [[position, 3], [tint, 4], [corner, 3]]) { it.clearUpdateRanges(); it.addUpdateRange(0, size * n); it.needsUpdate = true; }
      index.clearUpdateRanges(); index.addUpdateRange(0, m); index.needsUpdate = true;
    },
  };
}
