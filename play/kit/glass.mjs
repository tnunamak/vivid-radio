// Queue every link before asking the card for an answer. The games keep
// their own shader text and uniforms; only the readiness gate lives here.
const batches = new WeakMap();
export const WAIT_LIMIT = 5, FINISH_MS = 3;
export function queueProgram(gl, name, vertex, fragment, finish = () => {}) {
  let batch = batches.get(gl);
  if (!batch) batches.set(gl, batch = []);
  const id = gl.createProgram(), shaders = [];
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const sh = gl.createShader(kind);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    gl.attachShader(id, sh);
    gl.deleteShader(sh);
    shaders.push(sh);
  }
  gl.linkProgram(id);
  batch.push({ name: name ?? "program " + (batch.length + 1), id, shaders, finish });
  return id;
}

// Asked once in every shown picture: "ready", "waiting", or "late" after five
// seconds of shown pictures. Late is not failed: a slow phone may still get there, so asking goes
// on and the game decides what to show meanwhile. A game with nothing to play yet may insist:
// then the card has to finish one program in this picture, however long that takes. A browser
// that can't say which are done always works like that.
export function finishPrograms(gl) {
  const pending = batches.get(gl) ?? [];
  batches.delete(gl);
  const wide = gl.getExtension("KHR_parallel_shader_compile");
  gl.flush();
  let shown = 0;
  return (dt = 0, insist = false) => {
    shown += Math.min(dt, 1 / 12);
    const end = performance.now() + FINISH_MS, polite = wide && !insist;
    for (let i = 0; i < pending.length;) {
      const { name, id, shaders, finish } = pending[i];
      if (polite && !gl.getProgramParameter(id, wide.COMPLETION_STATUS_KHR)) { i++; continue; }
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
        throw new Error(name + ": " + [gl.getProgramInfoLog(id), ...shaders.map(s => gl.getShaderInfoLog(s))].join("\n"));
      }
      finish(id);
      pending.splice(i, 1);
      if (!polite || performance.now() >= end) break;
    }
    if (!pending.length) return "ready";
    return shown + 1e-9 >= WAIT_LIMIT ? "late" : "waiting";
  };
}
