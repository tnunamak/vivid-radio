// What the three dreamt things share: smooth surfaces from a rule, one small picture of grain, and one way of taking light.
const {abs, max, min, hypot, floor, sqrt} = Math
export const mix = (a, b, x) => a + (b - a) * x, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }

// A pile of triangles. sheet() adds a surface f(u, v) -> [x, y, z] with true smooth normals; tag is carried to the shader.
export function pile() {
  const P = [], N = [], T = [], I = []
  const me = {P, N, T, I,
    sheet(f, us, vs, tag = [0, 0, 0, 0], flip = false) {
      if (typeof us === "number") us = Array.from({length: us + 1}, (_, i) => i / us); if (typeof vs === "number") vs = Array.from({length: vs + 1}, (_, i) => i / vs)
      const s = P.length / 3, e = 1e-3, w = vs.length
      for (const u of us) for (const v of vs) {
        const p = f(u, v), a = f(u + e, v), b = f(u - e, v), c = f(u, v + e), d = f(u, v - e), ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], bx = c[0] - d[0], by = c[1] - d[1], bz = c[2] - d[2]
        let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = (hypot(x, y, z) || 1) * (flip ? -1 : 1)
        P.push(...p); N.push(x / l, y / l, z / l); T.push(...(typeof tag === "function" ? tag(u, v) : tag)) }
      for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = s + i * w + j; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) }
      return me },
    // turned on a lathe: line = [[radius, height], ...], rounded by a smooth curve through the points
    lathe(line, round, along, tag, bend) { const c = curve(line); return me.sheet((u, v) => { const [r, y] = c(u), a = v * Math.PI * 2, k = bend ? bend(u, a, y, r) : 1; return [Math.cos(a) * r * k, y, Math.sin(a) * r * k] }, along, round, tag, true) },
    // a tube along a line of points
    tube(line, radius, along, round, tag) { const c = curve(line), up = [0, 1, 0]; return me.sheet((u, v) => { const p = c(u), a = c(u + .004), b = c(u - .004), t = unit(a.map((x, i) => x - b[i])), s = unit(cross(t, abs(t[1]) > .97 ? [1, 0, 0] : up)), n = cross(s, t), r = typeof radius === "function" ? radius(u) : radius, A = v * Math.PI * 2, C = Math.cos(A) * r, S = Math.sin(A) * r; return p.map((x, i) => x + s[i] * C + n[i] * S) }, along, round, tag, true) },
    // a box -1..1 with rounded edges. Sizes in half metres, so the rounding stays round when the shader stretches nothing
    box(hx, hy, hz, r, nx = 1, ny = 1, nz = 1, tag = [0, 0, 0, 0], at = [0, 0, 0]) {
      const line = (h, n) => { const o = [-h, -h + r * .35, -h + r]; for (let i = 1; i < n; i++) o.push(mix(-h + r, h - r, i / n)); o.push(h - r, h - r * .35, h); return o }, H = [hx, hy, hz], L = [line(hx, nx), line(hy, ny), line(hz, nz)]
      for (let ax = 0; ax < 3; ax++) for (const side of [-1, 1]) { const b = (ax + 1) % 3, c = (ax + 2) % 3, s = P.length / 3, w = L[c].length
        for (const y of L[b]) for (const z of L[c]) { const p = []; p[ax] = side * H[ax]; p[b] = y; p[c] = z; const q = p.map((x, i) => clamp(x, -H[i] + r, H[i] - r)), n = unit(p.map((x, i) => x - q[i])); P.push(...q.map((x, i) => x + n[i] * r + at[i])); N.push(...n); T.push(...tag) }
        for (let i = 0; i < L[b].length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = s + i * w + j; side > 0 ? I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) : I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) } }
      return me },
    done(THREE, extra = {}, count) { const g = count ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("tag", new THREE.Float32BufferAttribute(T, 4)); g.setIndex(I)
      for (const [k, [data, size]] of Object.entries(extra)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(data), size)); if (count) g.instanceCount = count; return g },
  }
  return me
}
export const unit = v => { const l = hypot(...v) || 1; return v.map(x => x / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export function curve(pts) { const n = pts.length - 1; return u => { const x = clamp(u, 0, 1) * n, i = min(n - 1, floor(x)), t = x - i, a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(n, i + 2)], over = u < 0 ? u * n : u > 1 ? (u - 1) * n : 0
  return b.map((_, k) => { const m = (c[k] - a[k]) / 2, o = (d[k] - b[k]) / 2, t2 = t * t, t3 = t2 * t; return b[k] * (2 * t3 - 3 * t2 + 1) + m * (t3 - 2 * t2 + t) + c[k] * (3 * t2 - 2 * t3) + o * (t3 - t2) + over * (over < 0 ? m : o) }) } }

// Grain: r fine cloud, g long fibres, b wide cloud, a cracks. Repeats without a seam.
export function grain(THREE, random) {
  const S = 256, data = new Uint8Array(S * S * 4), table = Float32Array.from({length: 4096}, random)
  const at = (x, y, w, h, o) => table[(((x % w + w) % w) * 57 + ((y % h + h) % h) * 131 + o) & 4095]
  const noise = (u, v, w, h, o) => { const x = u * w, y = v * h, i = floor(x), j = floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return mix(mix(at(i, j, w, h, o), at(i + 1, j, w, h, o), a), mix(at(i, j + 1, w, h, o), at(i + 1, j + 1, w, h, o), a), b) }
  const cloud = (u, v, w, h, o, n) => { let s = 0, k = .5, t = 0; for (let i = 0; i < n; i++) { s += k * noise(u, v, w << i, h << i, o + i * 97); t += k; k *= .55 } return s / t }
  const cells = (u, v, n, o) => { const x = u * n, y = v * n, i = floor(x), j = floor(y); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const d = hypot(i + p + at(i + p, j + q, n, n, o) - x, j + q + at(i + p, j + q, n, n, o + 999) - y); if (d < a) { b = a; a = d } else if (d < b) b = d } return b - a }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = i / S, v = j / S, e = (j * S + i) * 4, warp = (cloud(u, v, 4, 4, 50, 3) - .5) * .12
    data[e] = 255 * cloud(u, v, 8, 8, 0, 5); data[e + 1] = 255 * cloud(u, v, 64, 3, 300, 2); data[e + 2] = 255 * cloud(u, v, 3, 3, 700, 4); data[e + 3] = 255 * clamp(cells(u + warp, v + warp, 7, 1200) * 5) }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
}

// One way of taking light. Everything here is lit by water's own seaLight, and shiny things mirror the medium itself.
export const LIGHT = /* glsl */`uniform sampler2D uGrain; uniform vec3 uAt; uniform float uSize,uWake,uPulse,uAside;
vec4 skin(vec3 x,vec3 n){vec3 w=abs(n); w*=w; w*=w; w/=w.x+w.y+w.z; return texture2D(uGrain,x.zy)*w.x+texture2D(uGrain,x.xz)*w.y+texture2D(uGrain,x.xy)*w.z;}
vec3 rough(vec3 N,vec3 p,float h,float k){vec3 a=dFdx(p),b=dFdy(p),r=cross(b,N),s=cross(N,a); float d=dot(a,r); return normalize(abs(d)*N-sign(d)*(dFdx(h)*r+dFdy(h)*s)*k);}
vec3 mirror(vec3 N,vec3 V,float tight){ vec3 R=reflect(-V,N); float s=max(dot(R,uSun),0.); // the open distance, seen in the surface, with a clear window of light
  return seaScatter(R)*1.15+uSunColor*(pow(s,tight)*2.6+pow(s,6.)*.35)*smoothstep(-.1,.2,dot(N,uSun)); }
float fresnel(vec3 N,vec3 V,float least){float f=1.-clamp(abs(dot(N,V)),0.,1.); f*=f*f*f*f; return least+(1.-least)*f*.8;}
// Vast things need one lit side and one deep shadow: the whole form shades itself, not only each surface.
vec3 whole(vec3 L,vec3 N,vec3 p){ float over=smoothstep(-.9,.5,dot((p-uAt)/uSize,uSun)+.3*dot(N,uSun)); return L*mix(mix(vec3(.34,.26,.50),vec3(.55,.52,.72),uPale),vec3(1.),over); }
// uAside 0..1: another thing has the stage, so this one stands paler and deeper in the haze
vec4 finish(vec3 c,vec3 p){ c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(.62,.62,.80),.5*uAside); float d=min(distance(p,cameraPosition),75.); return vec4(seaFog(c*exp((uAbsorb-uAbsorb.z*.6)*d*.86),mix(cameraPosition,p,.55+.75*uAside)),1.); }
vec3 warm(float x){ return x<.5?mix(vec3(1.9,.72,.16),vec3(1.9,.30,.34),x*2.):mix(vec3(1.9,.30,.34),vec3(.85,.42,2.1),x*2.-1.); }
`

// The one light of the picture falls on a great sight from the side where it stands (uLamp: the way to it, and how much it rules here).
// The near side takes its colour, the far side sinks. It works on what has come through the mist, or nobody would see it from afar.
// The shade is deep before the bright side of the picture and lighter before the dark one, so the whole outline can always be read.
// whole_: how much the form shades itself as one, against each surface by itself. deep 1: always the deep shade.
export const ONE = /* glsl */`uniform vec4 uLamp; uniform mediump vec3 uLampHue;
vec4 finishOne(mediump vec3 c,mediump vec3 alb,vec3 N,vec3 V,vec3 p,float whole_,float deep){ mediump vec3 o=finish(c,p).rgb; if(uLamp.w<=0.) return vec4(o,1.); float nl=dot(N,uLamp.xyz); mediump float lit=smoothstep(-.35,.50,mix(nl*.8,dot((p-uAt)/uSize,uLamp.xyz),whole_)),e=1.-min(abs(dot(N,V)),1.);
  return vec4(mix(o,o*mix(mix(vec3(.50,.47,.64),vec3(.20,.18,.30),max(deep,smoothstep(-.2,.7,-dot(V,uLamp.xyz)))),vec3(1.12),lit)+(alb*uLampHue*(lit*(.25+.75*max(nl,0.))*1.3)+seaScatter(uLamp.xyz)*(.45*e*e*e))*exp(-.007*distance(p,cameraPosition))*(1.-.6*uAside),uLamp.w),1.); }
`
