// Structural subset of the math library used by flight. No renderer,
// camera, scene graph, browser or WebGL types enter the simulation.
interface FlightPoint { x:number; y:number; z:number }
interface FlightVector extends FlightPoint {
  set(x:number,y:number,z:number):this
  copy(p:FlightPoint):this
  add(v:FlightPoint):this
  sub(v:FlightPoint):this
  addScaledVector(v:FlightPoint,k:number):this
  subVectors(a:FlightPoint,b:FlightPoint):this
  multiplyScalar(k:number):this
  divideScalar(k:number):this
  clampLength(min:number,max:number):this
  normalize():this
  negate():this
  length():number
  lengthSq():number
  lerp(v:FlightPoint,k:number):this
  dot(v:FlightPoint):number
  applyQuaternion(q:FlightRotation):this
}
interface FlightRotation extends FlightPoint { w:number }
interface MutableRotation extends FlightRotation {
  copy(q:FlightRotation):this
  invert():this
  setFromEuler(e:unknown):this
}
interface FlightMath {
  Vector3:new (x?:number,y?:number,z?:number)=>FlightVector
  Euler:new ()=>{set(x:number,y:number,z:number):unknown}
  Quaternion:new ()=>MutableRotation
  MathUtils:{smoothstep(x:number,min:number,max:number):number}
}
