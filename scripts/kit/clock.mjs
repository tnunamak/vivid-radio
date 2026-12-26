// The graphics chip's own clock, read so that a wrong number is never taken for a right one. It runs in the page (kit.mjs hands it over as text), so it uses nothing from outside itself.
/** createClock(gl) -> async (n, draw, after, before) -> {ms: [n numbers]} or {why}: a chip whose clock was disturbed, or gave no answer, gives no number at all. Every question asked of the card is given back. */
export function createClock(gl, pause = ms => new Promise(r => setTimeout(r, ms))) {
  const X = gl.getExtension("EXT_disjoint_timer_query_webgl2")
  return async (n, draw, after, before) => { if (!X) return {why: "this browser gives no clock of the chip"}
    const asked = [], ms = []; gl.getParameter(X.GPU_DISJOINT_EXT) // asking wipes away what happened before
    try {
      for (let k = 0; k < n; k++) { before?.(k); const q = gl.createQuery(); asked.push(q); gl.beginQuery(X.TIME_ELAPSED_EXT, q); try { draw(k) } finally { gl.endQuery(X.TIME_ELAPSED_EXT) } after?.(k) }
      for (const q of asked) { let k = 0; while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { if (++k > 200) return {why: "the chip's clock gave no answer"}; await pause(4) } ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6) }
      if (gl.getParameter(X.GPU_DISJOINT_EXT)) return {why: "the chip's clock was disturbed"}
      return ms.every(x => x > 0) ? {ms} : {why: "the chip's clock stood still"}
    } finally { for (const q of asked) gl.deleteQuery(q) } }
}
