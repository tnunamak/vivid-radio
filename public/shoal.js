// Adapter between logical swimmers and their visible rigs. Only orientation,
// range fade and trailing anatomy live here. Hidden rigs can keep swimming.
const SOLO_LIFT_RADII=.10;
window.createShoal = function(THREE, animals, simulate=createSwimmers, lead=null) {
  const up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3(),aim=new THREE.Quaternion();
  const ids=new Map(animals.map(({j},i)=>[j,i]));
  const sim=simulate(animals.length,ids.get(lead)??-1);
  const bodies=animals.map(({j},i)=>{
    if(j.group.visible)sim.spawn(i,j.group.position,j.group.scale.x);
    const swim=sim.body(i);
    return {j,swim,phase:swim.seed};
  });
  function spawn(j){
    sim.spawn(ids.get(j),j.group.position,j.group.scale.x);
    j.resetMotion?.();
    j.group.quaternion.identity();
  }
  function state(j){return sim.body(ids.get(j));}
  function size(j,radius){
    state(j).radius=radius;
    j.group.scale.setScalar(radius);
  }
  function retire(j){sim.retire(ids.get(j));}
  function prepare(selected,origin,dt){
    return sim.prepare(selected ? ids.get(selected) : -1,origin,dt);
  }
  function update(origin,velocity,selected,t,dt,music,stroke,look,audience,current,leadHeld=false,positions=null,flow=null){
    sim.step(origin,velocity,t,dt,music,stroke,audience,current,positions);
    for(const {j,swim:b} of bodies){
      if(!b.active)continue;
      const swell=music.drives?.["soloist.swell"];
      const lift=j===lead&&!leadHeld&&dt>0&&swell?.source!=null&&Number.isFinite(swell.value)
        ? b.radius*SOLO_LIFT_RADII*Math.max(0,Math.min(1,swell.value)) : 0;
      j.group.position.set(b.x,b.y+lift,b.z);
      const control=j===selected;
      j.range=control?1:sim.shown(b);
      dir.set(b.vx,b.vy,b.vz);
      // A receiver banks to face the arriving light. Keep the bell and its
      // trailing arms legible, even on a course directly away from the eye.
      if(positions&&(control||positions.has(b.id)))dir.normalize().multiplyScalar(.54).add(up);
      if(control&&flow)dir.addScaledVector(flow,.086);
      if(control && look || dir.lengthSq()>.025){
        if(control && look)dir.set(0,0,-1).applyQuaternion(look);
        else dir.normalize();
        aim.setFromUnitVectors(up,dir);
        j.group.quaternion.slerp(aim,1-Math.exp(-dt*(control?9:4)));
      }
    }
  }
  // How deep a stroke is in this passage of the song; the simulation owns the rule.
  const depth=music=>sim.depth?.(music)??1;
  return {prepare,update,bodies,spawn,retire,size,state,depth};
};

// Secondary motion. Each segment of an arm or thread follows the segment above
// it with its own delay, so a turn travels down the tail and the tip keeps its
// old heading a little longer. Knots are in the body's local frame, as a
// fraction of tail length, and the shaders interpolate between them.
window.createTrail = function(THREE, segments=4) {
  const V=THREE.Vector3, rest=new V(0,-1,0), inv=new THREE.Quaternion(), rel=new THREE.Quaternion();
  const lag=Array.from({length:segments},()=>new THREE.Quaternion());
  const knots=Array.from({length:segments},()=>new V());
  const rates=Array.from({length:segments},(_,i)=>8/(1+1.15*i));
  const sum=new V();
  let primed=false;
  function settle(body) {
    for(const q of lag)q.copy(body);
    for(const k of knots)k.set(0,0,0);
    primed=true;
  }
  function step(body, dt, live=true) {
    if(!primed || !live || !(dt>0)){ if(!primed||!live)settle(body); return knots; }
    let above=body;
    for(let i=0;i<segments;i++){
      lag[i].slerp(above,1-Math.exp(-dt*rates[i]));
      above=lag[i];
    }
    inv.copy(body).invert();
    sum.set(0,0,0);
    for(let i=0;i<segments;i++){
      rel.copy(inv).multiply(lag[i]);
      sum.addScaledVector(dir(rel),1/segments);
      knots[i].copy(sum);
    }
    return knots;
  }
  const out=new V();
  function dir(q){ return out.copy(rest).applyQuaternion(q).sub(rest); }
  return {step,knots,reset(){primed=false;}};
};

// A floating thumb stick. The base stays where the finger landed until the
// thumb reaches the rim, then the base follows, so reversing is always one
// short thumb movement away instead of a trip back across a dead rim.
window.createStick = function({radius=46, dead=.14}={}) {
  const base={x:0,y:0}, out={x:0,z:0,mag:0};
  function begin(x,y){base.x=x;base.y=y;out.x=out.z=out.mag=0;return out;}
  function move(x,y){
    let dx=x-base.x, dy=y-base.y;
    const d=Math.hypot(dx,dy);
    if(d>radius){
      base.x+=dx/d*(d-radius); base.y+=dy/d*(d-radius);
      dx=x-base.x; dy=y-base.y;
    }
    const m=Math.min(1,Math.hypot(dx,dy)/radius);
    const eased=m<dead?0:Math.pow((m-dead)/(1-dead),1.35);
    const n=m>0?eased/m:0;
    out.x=dx*n/radius; out.z=dy*n/radius; out.mag=eased;
    return out;
  }
  return {base,begin,move,radius};
};

// Tells when flight has been abandoned. Any input, or any reason the person
// may be mid-action, restarts the clock. It fires once per quiet spell.
window.createIdleGuide = function(delay=35) {
  let last=0, fired=false;
  function touch(t){last=t;fired=false;}
  function update(t,busy,engaged) {
    if(busy){touch(t);return false;}
    if(!engaged){last=t;fired=false;return false;}
    if(fired||t-last<delay)return false;
    fired=true;
    return true;
  }
  return {touch,update};
};
