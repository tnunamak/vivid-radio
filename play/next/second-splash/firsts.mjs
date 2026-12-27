import * as T from "/vendor/three-160.module.js";
import { R } from "./water.mjs";

// Some phones make a shader ready only when something is drawn with it for the
// first time, and the picture stands still meanwhile. So whatever comes only later
// in a race is drawn once before the first touch: one thing in each picture,
// and then the sea is painted over it. scenes: where all things are.
const CORNERS = [[-9, -9], [9, -9], [0, 9]], FEW = 6;
export function firsts(renderer, scenes) {
  // An eye that sees the whole lagoon from above.
  const eye = new T.OrthographicCamera(-2 * R, 2 * R, 2 * R, -2 * R, -200, 200);
  let drawn = null, due = [];
  const shader = it => renderer.properties.get(it.material).currentProgram;
  const all = work => scenes.forEach(scene => scene.traverse(it => { if (it.material) work(it); }));
  // What has never been used is empty: every number in it is 0.
  function fill({ attributes }) {
    for (const [name, it] of Object.entries(attributes)) {
      const n = it.isInstancedBufferAttribute ? 1 : FEW, { itemSize: size, array } = it;
      if (array.subarray(0, n * size).some(q => q)) continue;
      if (it.isInstancedBufferAttribute) array.fill(1, 0, size); else if (name === "position") for (let i = 0; i < n; i++) it.setXY(i, ...CORNERS[i % 3]); else continue;
      it.needsUpdate = true;
    }
  }
  function show(it) {
    const { geometry: g, visible } = it, { start, count } = g.drawRange, many = g.instanceCount;
    fill(g); it.userData.first?.();
    it.visible = true; if (!count) g.setDrawRange(0, FEW); if (many === 0) g.instanceCount = 1;
    renderer.render(it, eye);
    it.visible = visible; g.setDrawRange(start, count); if (many === 0) g.instanceCount = 0;
  }
  return {
    // The next picture shows what is drawn anyway.
    watch() {
      drawn = new Set(); due = []; let before;
      all(it => { it.onBeforeRender = () => { before = renderer.info.render.calls; }; it.onAfterRender = () => { if (renderer.info.render.calls > before) drawn.add(shader(it)); }; });
    },
    // One more thing, if there is one.
    next() {
      if (drawn) {
        all(it => { delete it.onBeforeRender; delete it.onAfterRender; const now = shader(it); if (now && !drawn.has(now)) { drawn.add(now); due.push(it); } });
        drawn = null;
      }
      if (due.length) show(due.shift());
    },
  };
}
