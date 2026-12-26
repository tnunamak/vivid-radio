// A link is the serve and both fingers. Each stroke gives the instant
// caught and one signed byte per axis per sample. Omit the still tail.
import { Math } from "../../kit/maths.mjs";
import { END, SPAN } from "./fall.mjs";
import { restore, TO_WIN } from "./rules.mjs";

const PREFIX = "#u2-", LIMIT = Math.floor(END / SPAN) * (2 * TO_WIN - 1);

export function link(s) {
  const moves = [...s.past, ...s.moves];
  if (s.plan?.recorded) moves.push(s.plan.move);
  const bytes = [s.seed >>> 24, s.seed >>> 16 & 255, s.seed >>> 8 & 255, s.seed & 255, moves.length];
  for (const { at, hand } of moves) {
    let n = SPAN;
    while (n > 1 && hand[2 * n - 2] === hand[2 * n - 4] && hand[2 * n - 1] === hand[2 * n - 3]) n--;
    const raw = [], small = [];
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) {
      const dx = hand[2 * i] - x, dy = hand[2 * i + 1] - y;
      x += dx; y += dy;
      raw.push(x & 255, y & 255);
      if (Math.abs(dx) <= 7 && Math.abs(dy) <= 7) small.push((dx + 7) * 15 + dy + 7);
      else small.push(225, x & 255, y & 255);
    }
    const compact = small.length < raw.length;
    bytes.push(at & 255, at >> 8 | n << 1 | (compact ? 128 : 0), ...(compact ? small : raw));
  }
  return PREFIX + btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function openLink(hash, { show = false } = {}) {
  if (!hash.startsWith(PREFIX) || hash.length > 6000 || !/^[\w-]+$/.test(hash.slice(PREFIX.length))) return null;
  try {
    const bytes = atob(hash.slice(PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    let pos = 0;
    function byte() {
      if (pos >= bytes.length) throw new Error("Short recording");
      return bytes.charCodeAt(pos++);
    }
    const signed = () => byte() << 24 >> 24;
    const seed = (byte() << 24 | byte() << 16 | byte() << 8 | byte()) >>> 0;
    const count = byte(), strokes = [];
    if (count > LIMIT) return null;
    for (let j = 0; j < count; j++) {
      const low = byte(), high = byte(), at = low + (high & 1) * 256, n = high >> 1 & 63;
      if (n < 1 || n > SPAN || at + SPAN > END) return null;
      const hand = new Int8Array(SPAN * 2);
      let x = 0, y = 0;
      for (let i = 0; i < SPAN; i++) {
        if (i < n) {
          const delta = high & 128 ? byte() : 225;
          if (delta > 225) return null;
          if (delta === 225) { x = signed(); y = signed(); }
          else { x += Math.floor(delta / 15) - 7; y += delta % 15 - 7; }
          if (Math.abs(x) > 127 || Math.abs(y) > 127) return null;
        }
        hand[2 * i] = x;
        hand[2 * i + 1] = y;
      }
      strokes.push({ at, hand, length: n });
    }
    return pos === bytes.length ? restore(seed, strokes, show) : null;
  } catch { return null; }
}
