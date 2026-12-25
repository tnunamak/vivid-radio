import * as THREE from "/vendor/three-160.module.js";
import { WIDE, LONG, DEEP, BALL, SUN, height, mouth, ahead } from "../games/bowl.mjs";
export function createView(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false }); if (!gl) throw new Error("No WebGL 2");
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, .5, 1, 300);
  scene.background = new THREE.Color("#333"); const v = (r, c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshLambertMaterial({ color: c })); m.castShadow = true; scene.add(m); return m; };
  const N = 48, M = 96, p = [], idx = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) { const a = i / M * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = j / N, e = (c ** 4 + s ** 4) ** -.25, x = c * e * f * WIDE, z = s * e * f * LONG; p.push(x, height(x, z), z); if (j < N && i < M) { const k = j * (M + 1) + i; idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  const tex = document.createElement("canvas"); const wall = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: "#999", side: THREE.DoubleSide })); wall.receiveShadow = true; scene.add(wall);
  const grid = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ wireframe: true, color: "#777" })); grid.position.y = .02; scene.add(grid);
  renderer.shadowMap.enabled = true; const lamp = new THREE.DirectionalLight("#fff", 2.4); lamp.position.set(3, 30, 4); lamp.castShadow = true; Object.assign(lamp.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 }); scene.add(lamp, new THREE.AmbientLight("#fff", 1));
  const you = v(BALL, "#0aa"), foe = v(BALL, "#c33"), sun = v(SUN, "#fd2");
  const lips = [1, -1].map(w => { const m = new THREE.Mesh(new THREE.BoxGeometry(6.6, .15, .3), new THREE.MeshBasicMaterial({ color: w > 0 ? "#f66" : "#0ff" })); m.position.set(0, height(0, LONG), w * LONG); scene.add(m); return m; });
  return { size(w, h, k) { renderer.setPixelRatio(k); renderer.setSize(w, h, false); camera.aspect = w / h; fit(camera, w, h); }, draw({ s }) { for (const [m, b, r] of [[you, s.you, BALL], [foe, s.foe, BALL], [sun, s.sun, SUN]]) m.position.set(-b.x, height(b.x, b.z) + r, b.z); renderer.render(scene, camera); } };
}
// Stand back just far enough that the whole rim fits, between the score above and the thumb below.
export function fit(camera, w, h, pitch = .98, top = .12, foot = .17) {
  const rim = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = (c ** 4 + s ** 4) ** -.25; rim.push(new THREE.Vector3(-c * e * (WIDE + .35), DEEP, s * e * (LONG + .35))); }
  camera.clearViewOffset(); let far = 20; for (; far < 90; far += .5) { camera.position.set(0, Math.sin(pitch) * far, -Math.cos(pitch) * far); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); const q = rim.map(v => v.clone().project(camera)), xs = q.map(v => Math.abs(v.x)), ys = q.map(v => v.y); const tall = (Math.max(...ys) - Math.min(...ys)) / 2; if (Math.max(...xs) < .99 && tall < 1 - top - foot) { const mid = (Math.max(...ys) + Math.min(...ys)) / 2, want = foot - top; camera.setViewOffset(w, h, 0, (want - mid) / 2 * h, w, h); break; } }
  camera.updateProjectionMatrix();
}
