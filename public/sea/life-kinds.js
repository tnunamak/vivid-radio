// The bodies of the three schools. None is a fish, and none has a name: a lopsided folded leaf that flashes, a scrap of torn silk that twists as
// it goes, a drop drawn along by one long fin. No eyes, no scales. Each is a shape, a skin and a way of swimming.
const hump = (k = .5, p = 1) => u => Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, u ** k)))) ** p
const weave = seg => seg > 9 ? [14, 8] : seg > 5 ? [7, 4] : [3, 2], ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }

export const silver = {
  spec: {cloth: (out, seg) => { const [n, m] = weave(seg)
    out.sheet(n, m, (u, w) => { const W = w * 2 - 1, h = .235 * hump(.72, .85)(Math.min(1, u / .9)) * (W > 0 ? 1 : .62) + .006, open = .62 + .3 * u, a = Math.abs(W) * h, curl = .10 * u ** 3 - .05 * Math.sin(u * 3.1)
      return [.5 - .98 * u - .10 * a / .235, Math.sign(W) * a * Math.cos(open), a * Math.sin(open) + curl, u, W, Math.abs(W) ** 3, Math.abs(W) * 2.2 + u * 6] }, 5) }},
  skin: `
vec3 skin(float s,float v,float seed,inout float shine){ return vec3(.6,.7,.75); }
vec3 finskin(float part,float s,float u,float edge,float seed){ vec3 a=mix(vec3(.07,.22,.42),vec3(.62,.74,.8),smoothstep(-.7,.6,u+.3*sin(s*5.+seed*6.))); a=mix(a,vec3(.75,.55,.92),edge*.7); return mix(a,vec3(.9,.95,1.),smoothstep(.09,.02,abs(u))*.6); }
vec3 eyeskin(float seed){return vec3(.9,.85,.6);}`,
  gait: [.05, .8, .3, .035], fold: .75, scales: 44, silver: .7,
}

// Hot coloured scraps of silk, a cloud of embers.
export const ember = {
  spec: {cloth: (out, seg) => { const [n, m] = weave(seg), tongues = [[-.78, .5, .4], [-.12, 1, .48], [.66, .72, .42]]
    out.sheet(n, m, (u, w) => { const W = w * 2 - 1, tear = Math.max(...tongues.map(([c, l, wide]) => l * Math.max(0, 1 - Math.abs((W - c) / wide) ** 1.6))), len = .52 + .58 * tear, h = .03 + .2 * ease(0, .34, u) * (1 - .22 * u)
      const y = W * h, z = (W * W - .3) * h * (1.1 - .5 * u) + .022 * Math.sin(W * 6 + u * 4) * ease(.1, .6, u), tw = 1.5 * u - .5, c = Math.cos(tw), k = Math.sin(tw)
      return [.5 - u * len, y * c - z * k, y * k + z * c + .05 * Math.sin(u * 3.4), u * len, W, Math.max(Math.abs(W) ** 4, u ** 5), W * 4.5] }, 5) }},
  skin: `
vec3 skin(float s,float v,float seed,inout float shine){ return vec3(1.2,.35,.2); }
vec3 finskin(float part,float s,float u,float edge,float seed){ vec3 a=mix(vec3(1.3,.46,.13),vec3(1.2,.13,.34),clamp(s*1.1+seed*.35-.15,0.,1.)); return mix(a,vec3(.95,.2,.85),edge*.65); }
vec3 eyeskin(float seed){return vec3(.55,.35,.95);}`,
  gait: [.06, .85, .2, .06], fold: .9, scales: 34, silver: .2,
}
// Violet drops with a pale heart, quick, each drawn along by a single scythe of a fin.
export const lime = {
  spec: {long: .62, square: 1, body: [[0, .008, .008, .008], [.05, .05, .05, .046], [.2, .098, .1, .09], [.4, .088, .092, .08], [.68, .042, .044, .036], [1, .005, .005, .005]],
    sail: (out, seg) => { const [n, m] = weave(seg); out.sheet(n, Math.max(1, m >> 2), (u, w) => { const chord = .15 * (1 - u) ** .75 + .008, arch = Math.sin(u * 2.15), lean = -.35 - 1.1 * u
      return [.26 - 1.12 * u - (w - .5) * chord * Math.cos(lean) * 1.2, .05 + .36 * arch + (w - .5) * chord * Math.sin(lean) * .9, .05 * Math.sin(u * 4), .24 + 1.12 * u, w * 2 - 1, Math.max(u ** 3, w ** 3), w * 3] }, 5) }},
  skin: `
vec3 skin(float s,float v,float seed,inout float shine){ vec3 a=mix(vec3(.42,.3,.98),vec3(.2,.07,.7),smoothstep(-.5,.7,v)); a=mix(a,vec3(.7,.95,1.1),exp(-pow(abs((s-.3)/.13),2.))*.75); shine*=.8; return a; }
vec3 finskin(float part,float s,float u,float edge,float seed){ return mix(vec3(.4,.26,1.),vec3(.55,.9,1.),edge*.9); }
vec3 eyeskin(float seed){return vec3(.95,.9,.3);}`,
  gait: [.05, .8, .12, .03], fold: 0, plain: true, scales: 50, silver: .42,
}
