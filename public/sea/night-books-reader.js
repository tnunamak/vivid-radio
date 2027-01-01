// Somebody who reads: a wing chair, a round table, a lamp with a shade, small at the far end of the street.
// Flat dark shapes with one warm edge toward the lamp; from so far away that is all an eye can see.
import {share} from "./night-join.js"
import {COMMON, END} from "./night-books-shelves.js"
export function* createReader({THREE, scene, u}) {
  const owned = [], group = new THREE.Group(), S = 2.05; group.position.set(-.1, 0, END + 1.5); group.scale.setScalar(S); scene.add(group)
  const flat = (r, g, b) => { const m = new THREE.MeshBasicMaterial({color: new THREE.Color(r, g, b), side: THREE.DoubleSide, toneMapped: false}); owned.push(m); return m }
  const dark = flat(.0045, .0050, .0125), cloth = flat(.011, .008, .014), edge = flat(.95, .40, .11), paper = flat(1.5, .95, .46)
  const shape = list => { const s = new THREE.Shape(); s.moveTo(...list[0]); for (const p of list.slice(1)) p.length === 2 ? s.lineTo(...p) : s.quadraticCurveTo(...p); const g = new THREE.ShapeGeometry(s, 8); owned.push(g); return g }
  const add = (geo, mat, z = 0, to = group) => { const m = new THREE.Mesh(geo, mat); m.position.z = z; to.add(m); return m }
  // The same shape in warm colour a finger's width nearer to the lamp: its lit edge.
  const lit = (geo, mat, z, to = group, dx = .016, dy = .009) => { add(geo, mat, z, to); const e = add(geo, edge, z - .02, to); e.position.x = dx; e.position.y = dy }
  const circle = (r, x, y, sy = 1) => { const g = new THREE.CircleGeometry(r, 24); g.scale(1, sy, 1); g.translate(x, y, 0); owned.push(g); return g }
  yield; const chair = shape([[-1.17, .12], [-1.28, 1.30], [-1.25, 1.50, -1.10, 1.50], [-.94, 1.49, -.90, 1.33], [-.84, 1.12, -.90, .92], [-.90, .72], [-.50, .72], [-.40, .72, -.40, .62], [-.40, .12], [-.46, 0], [-.52, .10], [-1.06, .10], [-1.12, 0]])
  lit(chair, dark, 0)
  // The one who reads sits in profile, knees toward the table, the book in both hands.
  yield; const body = shape([[-1.00, .62], [-1.00, 1.00], [-.98, 1.20, -.82, 1.20], [-.68, 1.19, -.66, 1.04], [-.60, .90], [-.38, .90], [-.38, .97], [-.60, .99], [-.66, .80], [-.34, .78], [-.20, .76, -.17, .62], [-.13, .10], [.02, .07], [.02, .01], [-.27, .01], [-.31, .52], [-.60, .56]])
  lit(body, cloth, .06)
  yield; const head = new THREE.Group(); head.position.set(-.80, 1.19, .08); group.add(head)
  const skull = shape([[-.06, -.06], [-.15, .04, -.14, .16], [-.11, .29, .02, .29], [.13, .28, .13, .16], [.17, .09], [.13, .08], [.13, .00, .06, .00], [.05, -.06]]); lit(skull, cloth, 0, head)
  const bun = circle(.065, -.14, .22); add(bun, cloth, 0, head)
  yield; const book = new THREE.Group(); book.position.set(-.37, .97, .1); group.add(book)
  add(shape([[0, 0], [.15, .13], [.16, .115], [.01, -.02]]), paper, 0, book); add(shape([[0, 0], [-.08, .18], [-.095, .175], [-.015, -.01]]), paper, 0, book)
  // Table and lamp.
  add(circle(.58, .52, .735, .085), dark, .10); add(shape([[-.06, .735], [1.10, .735], [1.08, .69], [-.04, .69]]), dark, .11)
  yield; const top = circle(.55, .52, .752, .06); add(top, flat(.50, .215, .065), .105)
  add(shape([[.47, .70], [.57, .70], [.56, .12], [.84, .03], [.84, 0], [.20, 0], [.20, .03], [.48, .12]]), dark, .09)
  add(shape([[.42, .75], [.62, .75], [.56, .81], [.535, .90], [.53, 1.36], [.51, 1.36], [.505, .90], [.48, .81]]), dark, .12)
  yield; const shade = shape([[.22, 1.30], [.38, 1.66], [.66, 1.66], [.82, 1.30], [.52, 1.25, .22, 1.30]])
  const glow = new THREE.ShaderMaterial({uniforms: u, toneMapped: false, vertexShader: "varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 v;uniform float uLamp;void main(){float y=(v.y-1.25)/.42,x=(v.x-.52)/.30;gl_FragColor=vec4(mix(vec3(5.2,2.9,1.05),vec3(1.9,.70,.17),smoothstep(0.,1.,y))*(1.-.35*x*x)*uLamp,1.);}"}); owned.push(glow); add(shade, glow, .14)
  add(shape([[.80, .75], [.80, .79], [1.03, .79], [1.03, .75]]), cloth, .13); add(shape([[.83, .79], [.83, .825], [1.01, .825], [1.01, .79]]), dark, .13)
  // Warm air around the lamp, behind everything and a little in front.
  yield; const airy = (w, h, gain, z, order) => { const g = new THREE.PlaneGeometry(w, h), m = new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, depthTest: order < 3, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: "varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 v;uniform float uLamp,uPlace;void main(){float d=length(v);gl_FragColor=vec4(vec3(1.,.44,.125)*${gain}*uLamp*uPlace*(exp(-d*d*9.)+.35*exp(-d*3.2))*(1.-smoothstep(.6,1.,d)),0.);}`}); owned.push(g, m); const a = new THREE.Mesh(g, m); a.position.set(.52, 1.4, z); a.renderOrder = order; group.add(a); return a }
  airy(7.5, 7.5, ".62", -.4, 1); airy(5, 5, ".16", .5, 4)
  share(owned.filter(m => m.isShaderMaterial && m.transparent)) // one shader for both, for most phones stop for every one
  return {step(turn, look, t) { head.rotation.z = .02 * Math.sin(t * .5) - .24 + .78 * look; head.position.x = -.80 - .05 * look; book.rotation.z = -.5 * look; book.position.y = .97 - .10 * look + .006 * Math.sin(t * .8); book.scale.x = 1 - .5 * turn },
    dispose() { for (const x of owned) x.dispose() }}
}
