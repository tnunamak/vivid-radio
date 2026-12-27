import { END, SEA } from "./fall.mjs";
import { mesh, program, projection, target } from "./gl.mjs";

export const AMBER = [1, .47, .095], VIOLET = [.6, .31, 1];
export const SIDE = [AMBER, VIOLET], STAR = [1, .8, .41];
export const limit = s => s.phase === "fall" && !s.moves.length ? s.cursor : END;

// Time on the phone since a replayed catch. Keep it legible for a real
// half second, including the time after a fast replay reaches the shore.
export function sinceCatch(s, h) {
  if (s.grab) {
    const old = s.grab.memory.find(a => a.at === h.at);
    return old?.flash >= 0 ? s.tick - old.flash : -1;
  }
  if (s.cursor < h.when) return -1;
  return (s.cursor - h.when) / s.rate + (s.phase === "fall" ? 0 : s.age);
}

// The light reaches the winning shore before passing to the next hand.
export const shoreLight = s => s.point >= 0 || (s.phase === "fall" && s.moves.length) ? s.path.side : s.turn;

// Whoever pulled last without bringing the star over, once it has come down: their side, and how far the middle still was. Else null.
export function short(s) {
  const by = s.moves.at(-1)?.side; if (s.phase !== "point" && s.phase !== "over" || s.point < 0 || by == null || by === s.point) return null;
  return { side: by, x: s.path.x[END], far: 200 - s.path.x[END] };
}

// Keep the last hand in view until the star reaches the old catch
// that changed the result. A sleeping hand never gets the credit.
export function replay(s) {
  const last = s.moves.at(-1);
  if (!last || s.grab || s.offer != null || s.phase === "wind") return;
  const settled = s.phase === "point" || s.phase === "over";
  const strength = s.phase === "fall" || settled ? 1 : Math.max(0, 1 - s.age / 108);
  if (!strength) return;
  const saved = s.save == null ? null : s.path.pulls.find(h => h.at === s.save);
  const lead = saved && s.cursor >= saved.when ? saved : last;
  return { last, lead, saved, strength, settled };
}

// A narrow, bright strand and a broad, dim glow need different scales.
// The low resolution field is also sampled on the glass and the water.
export function radiance(gl) {
  const map = target(gl);
  const lamp = program(gl, projection + `
  layout(location=0) in vec2 pos;
  layout(location=1) in vec2 loc;
  layout(location=2) in vec3 rgb;
  out vec2 p;
  out vec3 c;
  void main(){gl_Position=project(pos);p=loc;c=rgb;}`, `
  in vec2 p; in vec3 c;
  out vec4 light;
  void main(){
    float d=dot(p,p), fade=max(0.,1.-d);
    light=vec4(c*fade*fade/(1.+d*10.),0.);
  }`, "radiance");
  const { data, draw } = mesh(gl, [2, 2, 3], 128 * 6);
  let n;
  function point(x, y, a, b, radius, rgb, amount) {
    data[n++] = x + radius * a;
    data[n++] = y + radius * b;
    data[n++] = a; data[n++] = b;
    data[n++] = amount * rgb[0];
    data[n++] = amount * rgb[1];
    data[n++] = amount * rgb[2];
  }
  function add(x, y, r, c, a) {
    point(x, y, -1, -1, r, c, a); point(x, y, 1, -1, r, c, a); point(x, y, -1, 1, r, c, a);
    point(x, y, 1, 1, r, c, a); point(x, y, 1, -1, r, c, a); point(x, y, -1, 1, r, c, a);
  }
  return { texture: map.texture, paint(s, w, h, across, level) {
    const spacing = level < 2 ? 5 : 6;
    map.begin(Math.ceil(w / spacing), Math.ceil(h / spacing));
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(lamp.use().across, across);
    const p = s.path, t = s.cursor, end = limit(s);
    n = 0;
    for (let i = 0; i < end; i += 12) {
      const j = Math.min(i + 12, end);
      const size = Math.hypot(p.x[j] - p.x[i], p.y[j] - p.y[i]);
      const energy = (s.phase === "fall" && i > t ? .0012 : .0026) * Math.min(60, size);
      const y = (p.y[j] + p.y[i]) / 2;
      add((p.x[j] + p.x[i]) / 2, y, 132, y > SEA ? [.37, .92, 1] : STAR, energy);
    }
    for (const hit of p.hits) {
      if (hit.t > end || hit.kind === "bank") continue;
      add(hit.x, hit.y, 96, hit.kind === "bell" ? [1, .43, .31] : [.34, .69, .92], .21);
    }
    for (const h of p.pulls) {
      if (h.power > 28) add(p.x[h.when], p.y[h.when], 135, SIDE[h.side], .08 + h.power / 2550);
    }
    if (t < END) add(p.x[t], p.y[t], 156, STAR, .38);
    if (s.grab) add(s.grab.x, s.grab.y, 114, SIDE[s.turn], .3);
    if (end === END) add(p.x[END], SEA, 192, SIDE[p.side], .61);
    draw(n);
    gl.disable(gl.BLEND);
  } };
}
