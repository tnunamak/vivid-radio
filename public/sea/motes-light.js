// Where the sun's beams are. The march and every particle use this one function, so a mote brightens
// where a shaft is drawn. It repeats the net and the slow pools of caustic() in water.js, read blurred,
// so shafts and the light on solid things agree. If caustic() changes there, change it here.
export const BEAM = /* glsl */`
float beam(vec3 p){
  vec2 q=p.xz-vec2(.389,.278)*p.y; // the same fixed slope as caustic() in water.js
  vec2 bend=vec2(sin(q.y*.31+uTime*.10),sin(q.x*.27-uTime*.08))*.35;
  float a=textureLod(uCaustic,(q+bend)*.082,3.1).r;
  float b=textureLod(uCaustic,mat2(.80,.60,-.60,.80)*q*.033+.37,3.1).r;
  float ray=smoothstep(.75,2.0,a*(.45+.55*b));
  float pool=.5+.25*sin(q.x*.36+1.3*sin(q.y*.21+uTime*.05)+uTime*.11)+.25*sin(q.y*.43-1.1*sin(q.x*.17-uTime*.04)-uTime*.09+2.);
  float group=smoothstep(.3,.85,pool);
  return ray*(.05+2.2*group*group);
}
`
