// The painted wings of the moth tower: four kinds (crimson, saffron, violet, moon green) in one picture, and their outlines in another.
// A wing lies in its square with the body at the left edge: a runs from the body to the tip (0..1), b from the tail (-1) to the head (1).
const KINDS = [
  {fore: [[0, .27], [.22, .46], [.54, .80], [.82, .99], [.99, .95], [.97, .80], [.83, .58], [.78, .36], [.84, .12], [.58, .07], [0, .02]], hind: [[0, .12], [.52, .06], [.78, -.06], [.82, -.22], [.74, -.34], [.76, -.48], [.64, -.56], [.60, -.72], [.44, -.72], [.34, -.84], [.22, -.66], [.08, -.48], [0, -.24]],
    hue: ["#3a0512", "#c20a2a", "#ff2b3c", "#ffb27a", "#7a0620", "#ff6a3a", "#2a0410"], eye: [.44, -.30, .078]},
  {fore: [[0, .32], [.26, .58], [.62, .84], [.93, .86], [.98, .66], [.95, .36], [.84, .06], [.50, -.02], [0, .0]], hind: [[0, .14], [.52, .10], [.86, -.06], [.90, -.36], [.72, -.66], [.42, -.74], [.16, -.60], [0, -.26]],
    hue: ["#4a1402", "#e06a04", "#ffb21c", "#fff0a8", "#a83204", "#ffd650", "#3a0d04"], eye: [.58, .40, .060]},
  {fore: [[0, .30], [.34, .56], [.74, .80], [1, .98], [.94, .66], [.80, .34], [.66, .04], [.40, -.02], [0, .0]], hind: [[0, .14], [.44, .08], [.74, -.10], [.78, -.44], [.60, -.72], [.50, -.94], [.36, -.70], [.14, -.56], [0, -.24]],
    hue: ["#150532", "#4a1690", "#8a3ad0", "#ffc2f0", "#2e0a60", "#d860c8", "#12042c"], eye: null},
  {fore: [[0, .34], [.28, .66], [.66, .92], [.94, .84], [.96, .70], [.80, .44], [.74, .14], [.66, .0], [.36, .02], [0, .02]], hind: [[0, .16], [.44, .10], [.70, -.06], [.70, -.32], [.52, -.52], [.44, -.72], [.56, -.97], [.42, -.98], [.28, -.74], [.20, -.50], [0, -.24]],
    hue: ["#06301e", "#1fae78", "#7dffbc", "#f4ffd8", "#0a6a58", "#c8ffd0", "#0a3a34"], eye: [.48, .40, .05]}]
// a closed line through the points, rounded, drawn k times as large out of the wing's root
function outline(g, points, k) { const at = points.map(([a, b]) => [a * k, .08 + (b - .08) * k]), n = at.length; g.beginPath(); g.moveTo(at[0][0], at[0][1])
  for (let i = 0; i < n - 1; i++) { const p = at[Math.max(0, i - 1)], q = at[i], r = at[i + 1], s = at[Math.min(n - 1, i + 2)]; g.bezierCurveTo(q[0] + (r[0] - p[0]) / 6, q[1] + (r[1] - p[1]) / 6, r[0] - (s[0] - q[0]) / 6, r[1] - (s[1] - q[1]) / 6, r[0], r[1]) } g.closePath() }
export function* paintWings(THREE, random, renderer, kept, size = 1024) {
  const half = size / 2, canvas = () => { const c = document.createElement("canvas"); c.width = c.height = size; return [c, c.getContext("2d")] }, [colour, g] = canvas(), [shape, m] = canvas(); m.fillStyle = "#000"; m.fillRect(0, 0, size, size); yield "wing canvases"
  for (let i = 0; i < KINDS.length; i++) { const kind = KINDS[i], x0 = (i % 2) * half, y0 = (i >> 1) * half, [root, deep, main, pale, band, warm, hem] = kind.hue
    for (const c of [g, m]) { c.save(); c.beginPath(); c.rect(x0, y0, half, half); c.clip(); c.translate(x0, y0 + half / 2); c.scale(half * .97, -half / 2 * .97) }
    g.fillStyle = hem; g.fillRect(-.1, -1.1, 1.3, 2.2); m.fillStyle = "#fff"
    for (const part of ["hind", "fore"]) { const line = kind[part], fore = part === "fore", up = fore ? 1 : -1; outline(m, line, 1); m.fill()
      if (fore) { outline(g, line, 1.01); g.strokeStyle = "#08020c"; for (const [w, k] of [[.20, .22], [.12, .35], [.05, .7]]) { g.lineWidth = w; g.globalAlpha = k; g.stroke() } g.globalAlpha = 1 } // the back wing lies in the shade of the front one
      g.save(); outline(g, line, 1.03); g.fillStyle = hem; g.fill(); outline(g, line, 1); g.clip()
      for (const [k, fill] of [[.965, hem], [.865, band], [.82, deep], [.78, main]]) { outline(g, line, k); g.fillStyle = fill; g.fill() }
      const glow = g.createRadialGradient(0, .06, .03, .05, .06, .92); glow.addColorStop(0, root); glow.addColorStop(.28, deep); glow.addColorStop(.62, main); glow.addColorStop(.86, warm); glow.addColorStop(1, main); outline(g, line, .76); g.fillStyle = glow; g.fill()
      g.setLineDash([.001, fore ? .085 : .070]); g.lineCap = "round"; g.lineWidth = fore ? .042 : .036; outline(g, line, .915); g.strokeStyle = pale; g.globalAlpha = .95; g.stroke(); g.setLineDash([]); g.lineCap = "butt"; g.globalAlpha = 1
      g.lineWidth = fore ? .034 : .022; outline(g, line, .62); g.strokeStyle = pale; g.globalAlpha = fore ? .85 : .55; g.stroke(); g.lineWidth = .05; outline(g, line, .55); g.strokeStyle = band; g.globalAlpha = .65; g.stroke(); g.globalAlpha = 1
      // veins fan out of the root
      g.strokeStyle = root; g.lineWidth = .009; for (let v = 0; v < 9; v++) { const a = up * (.02 + v * .155) + (fore ? .0 : -.02); g.globalAlpha = .5; g.beginPath(); g.moveTo(0, .08); g.quadraticCurveTo(.4 * Math.cos(a), .08 + .5 * Math.sin(a), 1.2 * Math.cos(a * 1.12), .08 + 1.45 * Math.sin(a * 1.12)); g.stroke() }
      for (let n = 0; n < 1500; n++) { if (n % 125 === 0) yield "wings"; const a = random(), b = random() * 2 - 1, l = .012 + random() * .03; g.globalAlpha = .05 + random() * .13; g.strokeStyle = random() < .5 ? "#fff" : root; g.lineWidth = .004; g.beginPath(); g.moveTo(a, b); g.lineTo(a + l * .8, b + l * b); g.stroke() }
      g.globalAlpha = 1; if (fore) { const edge = g.createLinearGradient(0, .3, .25, .1); edge.addColorStop(0, root); edge.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = edge; g.fillRect(0, -1, 1, 2) } g.restore()
      if (fore) { outline(g, line, 1); g.strokeStyle = hem; g.globalAlpha = .6; g.lineWidth = .02; g.stroke(); g.globalAlpha = 1 } }
    if (kind.eye) { const [a, b, r] = kind.eye, disc = (k, fill, da = 0) => { g.beginPath(); g.ellipse(a + da, b, r * k, r * k * 1.25, 0, 0, 7); g.fillStyle = fill; g.fill() }; disc(1.25, hem); disc(1.05, pale); disc(.80, i === 0 ? "#1c2a8c" : band); disc(.52, "#05030a"); disc(.16, "#fff", -r * .16) }
    for (const c of [g, m]) c.restore() }
  const made = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t }
  // The two 1024-square canvases are four MiB each. Keep their exact full-resolution atlas, but give the card one 256-square page per picture. A render-target texture allocates its storage without uploading an empty four-MiB buffer; Three's public copyTextureToTexture writes raw pages into that storage. Mipmaps are made only after the last page, so filtering across the page edges is unchanged. Both canvases are opaque: shape starts with a full black fill, and every clipped colour quadrant is covered by the hem fill before source-over painting. getImageData therefore doesn't lose partially premultiplied colours.
  if (typeof renderer.copyTextureToTexture !== "function") { const c=made(colour,true),s=made(shape,false); kept.push(c,s); return {colour:c,shape:s,owned:[c,s]} } // the CPU-only paper renderer has no texture transfer
  const pages = function* (context,srgb) { const to=new THREE.WebGLRenderTarget(size,size,{depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,colorSpace:srgb?THREE.SRGBColorSpace:THREE.NoColorSpace,anisotropy:4}); kept.push(to); const was=renderer.getRenderTarget(); try { renderer.setRenderTarget(to) } finally { renderer.setRenderTarget(was) } yield false;
    for(let y=0;y<size;y+=256)for(let x=0;x<size;x+=256){const w=Math.min(256,size-x),h=Math.min(256,size-y),page=context.getImageData(x,y,w,h),tex=new THREE.DataTexture(new Uint8Array(page.data.buffer,page.data.byteOffset,page.data.byteLength),w,h);tex.flipY=false;to.texture.generateMipmaps=x+w===size&&y+h===size;renderer.copyTextureToTexture(new THREE.Vector2(x,y),tex,to.texture);tex.dispose();yield false}return to }
  const c=yield* pages(g,true),s=yield* pages(m,false);return {colour:c.texture,shape:s.texture,owned:[c,s]}
}
// two wings of across x along squares, and the body between them: x is side times a, y is b, z tells the body
export function mothGeometry(THREE, across, along, body) { const p = [], f = []
  for (const s of [-1, 1]) { const from = p.length / 3; for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) p.push(s * (i / across + (i ? 0 : .0001)), 1 - 2 * j / along, 0)
    for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const a = from + j * (across + 1) + i, b = a + across + 1; f.push(a, b, a + 1, a + 1, b, b + 1) } }
  if (body) { const from = p.length / 3; for (let j = 0; j <= 2; j++) for (const x of [-1, 0, 1]) p.push(x, 1 - j, 1); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = from + j * 3 + i; f.push(a, a + 3, a + 1, a + 1, a + 3, a + 4) } }
  return {position: new THREE.Float32BufferAttribute(p, 3), index: f} }
