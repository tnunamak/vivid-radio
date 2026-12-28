// The opening itself: where it is, its outline, and the one question every pixel asks: which world is this point in?
//
// Going through is a change of state and not of place. World 0 is outside, world 1 the room. The normal N points to the outside.
// A ray changes world only where it passes the opening from the proper side, so from behind there is only an empty frame.
export const gateGLSL = /* glsl */`
uniform vec3 uGateAt; uniform mat3 uGate; uniform vec4 uRim; uniform float uGateR,uGateOpen,uWorld; // uGate = columns across, up, N
float rimAt(float a){return uGateR*(1.+uRim.x*cos(2.*a)+uRim.y*sin(a)+uRim.z*cos(3.*a+uRim.w));}
// Metres along rd from the eye to the opening, or -1 when this ray does not go through.
float gateHit(vec3 rd){
  vec3 o=(cameraPosition-uGateAt)*uGate,d=rd*uGate; float side=uWorld<.5?1.:-1.;
  if(uGateOpen<.004||o.z*side<0.||d.z*side>=-1e-5)return -1.;
  float L=-o.z/d.z; vec2 q=o.xy+d.xy*L; q.x/=uGateOpen; return length(q)<rimAt(q==vec2(0.)?0.:atan(q.y,q.x))?max(L,0.):-1.;
}
// 0 outside, 1 the room, for a point seen from the eye.
float worldOf(vec3 p){vec3 d=p-cameraPosition; float D=length(d),L=gateHit(d/max(D,1e-5)); return L>=0.&&L<D?1.-uWorld:uWorld;}
`
export const rimAt = (rim, R, a) => R * (1 + rim.x * Math.cos(2 * a) + rim.y * Math.sin(a) + rim.z * Math.cos(3 * a + rim.w))

export function createGate(THREE) {
  const V = THREE.Vector3, at = new V(0, 0, -1e4), X = new V(1, 0, 0), Y = new V(0, 1, 0), N = new V(0, 0, 1), d = new V()
  const uniforms = {uGateAt: {value: at}, uGate: {value: new THREE.Matrix3()}, uRim: {value: new THREE.Vector4(0, 0, 0, 0)}, uGateR: {value: 8}, uGateOpen: {value: 0}, uWorld: {value: 0}}
  const write = () => uniforms.uGate.value.set(X.x, Y.x, N.x, X.y, Y.y, N.y, X.z, Y.z, N.z)
  write()
  return {
    at, X, Y, N, uniforms, get R() { return uniforms.uGateR.value }, get open() { return uniforms.uGateOpen.value }, set open(x) { uniforms.uGateOpen.value = x },
    // face this way. The top keeps to the world's up as far as it can.
    face(n) { N.copy(n).normalize(); d.set(0, 1, 0); if (Math.abs(N.y) > .96) d.set(0, 0, 1); X.crossVectors(d, N).normalize(); Y.crossVectors(N, X); write() },
    local(p, out) { d.subVectors(p, at); return out.set(d.dot(X), d.dot(Y), d.dot(N)) },
    within(x, y, margin = 0) { const q = x / Math.max(this.open, 1e-3); return Math.hypot(q, y) < rimAt(uniforms.uRim.value, this.R, Math.atan2(y, q)) - margin },
  }
}
