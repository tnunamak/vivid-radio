// A soft room round her and the lens. Move the whole thing, never its corners alone.
// Give aside the middle in world metres and a sphere that holds the whole thing.
// Put the returned xyz on every corner, and its w on the corner's offset from the middle.
export const ASIDE = /* glsl */`uniform highp vec4 uAsideEye,uAsideLine;
uniform highp vec3 uAsideRoom;
vec4 aside(highp vec3 middle,highp float size){
  if(uAsideEye.w<=0.)return vec4(0.,0.,0.,1.);
  highp vec3 p=middle-uAsideEye.xyz;
  highp float along=clamp(dot(p,uAsideLine.xyz),0.,uAsideLine.w);
  highp vec3 side=p-uAsideLine.xyz*along;
  highp float d=length(side),room=uAsideEye.w+along*uAsideRoom.x;
  highp float k=.65*room*(1.-smoothstep(0.,2.*(room+size),d))/max(d,.75*room);
  highp vec3 shift=side*k;
  highp float body=max(size,1e-6),push=d*k;
  highp float free=min(d+push-room,length(p)*uAsideRoom.y);
  return vec4(shift,min(smoothstep(0.,uAsideRoom.z*body,free),max(0.,1.-push/body)));
}`

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const x = clamp((v-a)/(b-a),0,1); return x*x*(3-2*x) }

// Call step in see(), after the eye and her place have been laid out. The same vectors are kept.
// Her radius is half her breadth, not her light's reach. Keep that radius while she is visible; zero is the off switch.
// The bound on size pays for the whole move, so two disjoint balls never meet merely by moving aside.
export function createAside(THREE) {
  const eye = new THREE.Vector4(), line = new THREE.Vector4(0, 0, 1, 1), room = new THREE.Vector3(), answer = new THREE.Vector4(0, 0, 0, 1)
  const u = {uAsideEye: {value: eye}, uAsideLine: {value: line}, uAsideRoom: {value: room}}
  return {
    u,
    step(lens, she, radius) {
      const p = lens.position, dx = she.x-p.x, dy = she.y-p.y, dz = she.z-p.z, far = Math.hypot(dx,dy,dz)
      const near = Number.isFinite(radius) && radius > 0 && Number.isFinite(far) && far > 1e-4 ? Math.max(1.05, radius*.65) : 0
      eye.set(p.x,p.y,p.z,near)
      if (!near) return
      line.set(dx/far,dy/far,dz/far,far)
      // A small solid thing cannot cross her outline or grow large on the glass.
      const m=lens.projectionMatrix.elements, tan=Math.min(1/Math.max(Math.abs(m[0]),1e-4),1/Math.max(Math.abs(m[5]),1e-4))
      const h=radius/far, slope=Math.max(1.3*h,h/Math.sqrt(Math.max(1-h*h,1e-4)))
      room.set(slope,Math.min(.43*tan,.105),1.25*Math.hypot(1,slope))
    },
    aside(middle,size,out=answer) {
      if (eye.w <= 0) return out.set(0,0,0,1)
      const px=middle.x-eye.x,py=middle.y-eye.y,pz=middle.z-eye.z
      const along=clamp(px*line.x+py*line.y+pz*line.z,0,line.w)
      const x=px-line.x*along,y=py-line.y*along,z=pz-line.z*along
      const d=Math.hypot(x,y,z),r=eye.w+along*room.x
      const k=.65*r*(1-smooth(0,2*(r+size),d))/Math.max(d,.75*r)
      const body=Math.max(size,1e-6),push=d*k
      const free=Math.min(d+push-r,Math.hypot(px,py,pz)*room.y)
      return out.set(x*k,y*k,z*k,Math.min(smooth(0,room.z*body,free),Math.max(0,1-push/body)))
    }
  }
}
