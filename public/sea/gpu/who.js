// Who draws the sea through WebGPU. Small, and without the layer: every page asks, and only few need the rest.
/** A phone may have to be started again when its chip hangs, and its owner does not know why. */
export const isPhone = (n = navigator) => !!n.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/.test(n.userAgent) || /Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1

/** "" is WebGL 2. "1" and "careful" are the ways into open.js.
 * A computer draws through WebGPU: it builds its shaders beside the pictures, where WebGL 2 lets the pictures wait. ?gpu=0 turns that off.
 * A phone does not, whatever the address says: Chrome on a Pixel 8 Pro draws nothing while it builds a shader, there too (measured Dec 28), and a chip that hangs may take the phone with it. Only a page from this very computer may try. */
export function wayOf(search, host, n = navigator) {
  const asked = new URLSearchParams(search).get("gpu"), here = ["localhost", "127.0.0.1"].includes(host)
  if (asked === "0") return ""
  if (here && (asked === "1" || asked === "careful")) return asked
  return !here && !isPhone(n) && n.gpu ? "1" : "" // tests and measurements at home say which way they want
}
