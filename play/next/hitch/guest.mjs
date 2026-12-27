// Hitch's serpent as a guest in the picture of another game: its own body and
// colours, reared up out of the deep with the face to whoever is there. It
// draws into the picture that is just being made, over what is there.
import { COUNT } from "./body.mjs";
import { sculpt } from "./sculpt.mjs";
import { fragment, vertex } from "./skin.mjs";
import { currents, sea, surface } from "./water.mjs";

// Its lower body melts into the water there is, between two heights of the glass.
const melting = fragment.replace("color=vec4(rgb,1.);", "color=vec4(rgb,smoothstep(melt.x,melt.y,gl_FragCoord.y));").replace(".08-.176*world.z", ".02-.06*world.z").replace("out vec4 color;", "out vec4 color;\nuniform vec2 melt;");
const SPAN = .3, THICK = .34, ROW = 4 * (COUNT + 1);
const unit = ([x, y, z]) => { const k = 1 / (Math.hypot(x, y, z) || 1); return [x * k, y * k, z * k]; };
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const less = (a, b, k) => a.map((v, i) => v - k * b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The way through the water, in metres from the place where the nose waits: out
// of the deep, over a bow of the neck, and on past whoever looks into the deep
// again. The whole body follows it, as a snake goes through its own track.
// face: where the nose points while it waits. to: 1 or -1, the side of the neck.
const FINE = 48;
function track(face, to, time) {
  const sway = .16 * Math.sin(time * 1.1), f = face;
  const before = [[-1.5 * f[0], -1.5 * f[1], -1.5 * f[2]], [to * (.75 + sway), -.05, -2.5],
    [to * (1.75 + sway), 1.6, -2.2], [to * 1.25, 3.7, -1.5], [to * -.5, 5.6, -1.7], [to * -1.3, 7.8, -2.6], [to * .4, 10.6, -3.4], [to * 2.6, 14, -4], [to * 1, 24, -5], [0, 40, -6], [0, 56, -6]];
  const past = [[1.3 * f[0], 1.3 * f[1], 1.5 * f[2]], [to * -.9, 2.2, 2.4], [to * -.7, 5, 1.8], [to * .3, 9, .6], [to * .5, 14, -.6], [0, 24, -2], [0, 60, -4], [0, 76, -4]];
  // The parts of the way with their lengths, from the nose in both directions.
  const walk = points => {
    const all = [[0, 0, 0]], long = [0]; let last = all[0];
    for (let i = 0; i < points.length - 2; i++) {
      const a = i > 1 ? points[i - 2] : i ? [0, 0, 0] : less([0, 0, 0], points[0], 1), b = i ? points[i - 1] : [0, 0, 0], c = points[i], d = points[i + 1];
      for (let k = 1; k <= FINE; k++) {
        const u = k / FINE, p = b.map((v, j) => v + u * .5 * (c[j] - a[j] + u * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + u * (3 * v - 3 * c[j] + d[j] - a[j]))));
        long.push(long.at(-1) + Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2])); all.push(last = p);
      }
    }
    let i = 1;
    return s => { while (i > 1 && long[i - 1] > s) i--; while (i < long.length - 1 && long[i] < s) i++; const u = (s - long[i - 1]) / (long[i] - long[i - 1]); return all[i - 1].map((v, j) => v + u * (all[i][j] - v)); };
  };
  const down = walk(before), on = walk(past);
  return s => s >= 0 ? down(s) : on(-s);
}

// The water it comes from, which rises over the glass up to an edge.
const flood = sea.replace("color=vec4(rgb,1.);", "color=vec4(rgb,smoothstep(edge,edge+.35,uv.y+.09*sin(uv.x*5.+time*1.7)));").replace("out vec4 color;", "out vec4 color;\nuniform float edge;");

export function createGuest(gl, seed = 7) {
  const parallel = gl.getExtension("KHR_parallel_shader_compile"), all = [];
  const program = (first, second) => {
    const id = gl.createProgram(), names = {};
    for (const [kind, text] of [[gl.VERTEX_SHADER, first], [gl.FRAGMENT_SHADER, second]]) { const it = gl.createShader(kind); gl.shaderSource(it, text); gl.compileShader(it); gl.attachShader(id, it); gl.deleteShader(it); }
    gl.linkProgram(id); all.push(id);
    return { id, loc: name => names[name] ??= gl.getUniformLocation(id, name) };
  };
  const { id, loc } = program(vertex, melting), deep = program(surface, flood), bare = gl.createVertexArray();
  const { vertices, indices } = sculpt(seed), spine = new Float32Array(3 * ROW);
  const skin = gl.createVertexArray(), target = gl.TEXTURE_2D, bones = gl.createTexture(), shade = gl.createTexture(), waves = gl.createTexture();
  gl.bindVertexArray(skin);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  let from = 0;
  for (const [i, many] of [3, 3, 4, 2].entries()) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, many, gl.FLOAT, false, 48, from); from += 4 * many; }
  gl.bindVertexArray(null);
  // Whoever drew before may have left other habits for pictures.
  const plain = () => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); };
  plain();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(target, bones);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texImage2D(target, 0, gl.RGBA32F, COUNT + 1, 3, 0, gl.RGBA, gl.FLOAT, null);
  // Nothing throws a shadow here, but the shader wants a picture of one.
  gl.bindTexture(target, shade);
  gl.texImage2D(target, 0, gl.DEPTH_COMPONENT16, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.bindTexture(target, waves);
  gl.texImage2D(target, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, currents()); gl.generateMipmap(target);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  const LEVEL = .22;
  // lag: how far the nose still has to its place, or, below 0, how far it is past it.
  function pose(face, to, time, lag, heat) {
    const at = track(face, to, time), p = Array.from({ length: COUNT + 1 }, (_, i) => at(lag + i * SPAN));
    // From the tail on, so that the head carries its horns upright.
    let back = [0, 0, -1];
    for (let i = COUNT; i >= 0; i--) {
      const ahead = unit(less(i ? p[i - 1] : at(lag - .1), p[Math.min(COUNT, i + 1)], 1));
      back = [back[0], back[1] - LEVEL * Math.max(0, 1 - Math.abs(ahead[1]) * 1.2), back[2]];
      back = unit(less(back, ahead, dot(back, ahead)));
      const across = cross(back, ahead), k = 4 * i, t = i / COUNT;
      const r = THICK * (i < 4 ? [.94, 1.36, 1.43, 1.13][i] : (.92 + .16 * Math.sin(5 * t)) * (1 - .79 * t ** 6));
      spine.set([...p[i], r * (1 + .032 * Math.sin(i * .34 - time * 5.4))], k);
      spine.set([...across, heat * Math.exp(-i * .02)], k + ROW);
      spine.set([...back, 0], k + 2 * ROW);
    }
  }
  return {
    // Whether it can be drawn without making anybody wait. It throws if it never can.
    ready() {
      if (parallel && all.some(it => !gl.getProgramParameter(it, parallel.COMPLETION_STATUS_KHR))) return false;
      for (const it of all) if (!gl.getProgramParameter(it, gl.LINK_STATUS)) throw Error("The serpent cannot be drawn: " + gl.getProgramInfoLog(it));
      return true;
    },
    // edge: how far down the glass the water of the other game begins, from 1 to -.5.
    flood(edge, time, w, h) {
      const { id, loc } = deep, wide = 11.2;
      gl.useProgram(id); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(target, waves); gl.uniform1i(loc("waves"), 2);
      gl.uniform1f(loc("edge"), edge); gl.uniform1f(loc("time"), time); gl.uniform1f(loc("tier"), 2);
      gl.uniform4f(loc("camera"), 0, 14 * Math.max(0, edge) ** 2, 2 / wide, 2 * w / (h * wide)); gl.uniform4f(loc("axis"), 1, 0, 0, 1);
      gl.uniform4f(loc("sun"), 0, 90, 0, 0); gl.uniform4f(loc("glint"), 0, 0, 0, 0); gl.uniform3f(loc("tide"), .5, .5, .5);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      // Above the edge there is nothing to paint.
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, Math.ceil(h * Math.min(1, Math.max(0, 1.09 - edge))));
      gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
    },
    // at: where the face is, in shares of the glass from its middle. wide: how
    // many metres the glass is wide. face: where it points. w, h: the glass.
    draw({ x, y, wide, face, to, time, bite = 0, blink = 1, keen = .5, turn = 0, lag = 0, heat = .5, melt = [0, .0001] }, w, h) {
      pose(unit(face), to, time, lag, heat);
      const tall = wide * h / w;
      gl.useProgram(id); plain();
      gl.uniform2f(loc("melt"), melt[0] * h, melt[1] * h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(target, bones); gl.texSubImage2D(target, 0, 0, 0, COUNT + 1, 3, gl.RGBA, gl.FLOAT, spine);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(target, shade); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(target, waves);
      gl.uniform1i(loc("spine"), 0); gl.uniform1i(loc("shadows"), 1); gl.uniform1i(loc("waves"), 2);
      gl.uniform1f(loc("links"), COUNT); gl.uniform1f(loc("time"), time); gl.uniform1f(loc("tier"), 3); gl.uniform1i(loc("lightPass"), 0);
      gl.uniform4f(loc("camera"), -x * wide, -y * tall, 2 / wide, 2 / tall); gl.uniform4f(loc("axis"), 1, 0, 0, 1);
      gl.uniform4f(loc("sun"), -.6, 1.2, 3.2, .4);
      const eye = [0, .4, 9]; gl.uniform3f(loc("aim"), ...eye); gl.uniform4f(loc("focus"), ...eye, 1);
      gl.uniform3f(loc("eyeLight"), 0, 0, 9); gl.uniform1f(loc("gulp"), 0);
      gl.uniform4f(loc("face"), bite, blink, 0, 0); gl.uniform4f(loc("urge"), turn, THICK / .263, keen, 0);
      gl.uniform4f(loc("route"), -90, 0, 0, 0); gl.uniform1f(loc("deep"), 0); gl.uniform3f(loc("scars"), -4, -4, -4);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(skin); gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
    },
  };
}
