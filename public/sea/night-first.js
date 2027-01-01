// The smallest night world, to show the form of one: a slow veil of light in deep water that opens on the release. Copy the form, not the picture.
export const about = {name: "first", says: "a veil of light that opens"}
export function create({THREE, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / height, .05, 400), u = {uT: {value: 0}, uOpen: {value: 0}, uLow: {value: 0}, uView: {value: new THREE.Vector2(width / height, 1)}, uSeed: {value: seed % 97}}
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: u, depthTest: false, depthWrite: false, vertexShader: "varying vec2 v; void main(){v=position.xy; gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader: `varying vec2 v; uniform float uT,uOpen,uLow,uSeed; uniform vec2 uView;
void main(){vec2 p=v*uView; float a=p.y*1.4+uSeed; for(int i=0;i<4;i++) a+=sin(p.x*(2.+float(i))+uT*.13*float(i+1)+a)*.35; float fold=pow(.5+.5*sin(a*3.),6.); vec3 deep=vec3(.004,.010,.030);
gl_FragColor=vec4(deep+mix(vec3(.05,.16,.5),vec3(1.5,.62,.22),uOpen)*fold*(.25+.5*uLow+2.2*uOpen)*exp(-dot(p,p)*1.2),1.);}`}))
  veil.frustumCulled = false; scene.add(veil); let open = 0
  return {scene, eye, step({t, dt, music}) { u.uT.value = t; open += ((music.after || 0) - open) * Math.min(1, dt * 1.6); u.uOpen.value = open; u.uLow.value += (music.low - u.uLow.value) * dt * 2 },
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix(); u.uView.value.set(w / h, 1) }, dispose() { veil.geometry.dispose(); veil.material.dispose() }}
}
