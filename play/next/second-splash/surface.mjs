import * as T from "/vendor/three-160.module.js";

// Join parametric patches into a single indexed surface. The last
// attribute lets a shader distinguish the parts without extra draws.
export function surface() {
  const vertices = [], uv = [], piece = [], faces = [];
  return {
    patch(id, around, along, at) {
      const first = piece.length;
      for (let j = 0; j <= along; j++) for (let i = 0; i <= around; i++) {
        const u = i / around, v = j / along;
        vertices.push(...at(u, v)); uv.push(u, v); piece.push(id);
        if (i && j) {
          const d = first + j * (around + 1) + i, a = d - around - 2;
          faces.push(a, d - 1, a + 1, a + 1, d - 1, d);
        }
      }
    },
    mesh() {
      const g = new T.BufferGeometry();
      g.setIndex(faces);
      g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      g.setAttribute("piece", new T.Float32BufferAttribute(piece, 1));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    },
  };
}
