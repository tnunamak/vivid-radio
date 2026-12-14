// The renderer uses a floating origin. Only the pilot travels with it.
// Everyone else integrates water-relative motion, then changes coordinate
// frames by the exact distance travelled, including transfers between riders.
window.createShoal = function(THREE, animals) {
  const V=THREE.Vector3, up=new V(0,1,0), dir=new V(), offset=new V();
  const last=new V(), shift=new V(), aim=new THREE.Quaternion();
  const bodies=animals.map(({j},i)=>({
    j, p:j.group.position, v:new V(), phase:i*2.39996,
    swim:{seed:i*2.39996,phase:i*2.39996,amp:1,vx:0,vy:0,vz:0}, active:false,
  }));
  let rider=null;
  function prepare(selected,origin,dt) {
    if(selected!==rider) {
      rider=selected;
      if(selected)offset.copy(selected.group.position);else offset.set(0,0,0);
    }
    if(!rider || !dt)return;
    shift.copy(offset).multiplyScalar(1-Math.exp(-dt*3.2));
    origin.add(shift);
    offset.sub(shift);
  }
  function update(origin,velocity,selected,t,dt,music,stroke,look) {
    shift.subVectors(origin,last);
    last.copy(origin);
    for(const b of bodies) {
      const {j,p,swim,phase,v}=b;
      if(!j.group.visible){b.active=false;continue;}
      if(!b.active){
        b.active=true;
        v.set(.7*Math.cos(phase),.4*Math.sin(phase),-.72);
      }else p.sub(shift);
      swim.phase+=dt*(1.95+.41/(.3+j.group.scale.x))*(1+.2*music.mid);
      if(j===selected){
        p.copy(offset);
        v.copy(velocity);
      }else{
        // Three diverging currents. Each body can leave the player behind.
        const a=phase+t*.22+.28*Math.sin(t*.37+phase*3);
        dir.set(Math.cos(a)*1.32,.89*Math.sin(.47*t+phase),-1.15+Math.sin(a)*1.54);
        dir.multiplyScalar(.66+.89*stroke(swim.phase));
        v.lerp(dir,1-Math.exp(-dt*2.2));
        p.addScaledVector(v,dt);
        // Fold the finite population only beyond its complete fade.
        const half=17+5*(phase%3);
        p.x-=2*half*Math.floor(.5+p.x/(2*half));
        p.y-=2*half*Math.floor(.5+p.y/(2*half));
        p.z-=2*half*Math.floor(.5+p.z/(2*half));
      }
    }
    // Resolve close encounters symmetrically. The pilot has right of way.
    for(let i=0;i<bodies.length && dt>0;i++){
      const a=bodies[i]; if(!a.active)continue;
      for(let k=0;k<i;k++){
        const b=bodies[k]; if(!b.active)continue;
        const d2=a.p.distanceToSquared(b.p);
        const reach=(a.j.group.scale.x+b.j.group.scale.x)*1.24;
        if(d2>reach*reach)continue;
        const d=Math.sqrt(d2);
        if(d<.001)dir.set(1,0,0);else dir.subVectors(a.p,b.p).divideScalar(d);
        const impulse=(reach-d)*Math.min(1,dt*6);
        if(a.j!==selected)a.v.addScaledVector(dir,impulse);
        if(b.j!==selected)b.v.addScaledVector(dir,-impulse);
      }
    }
    for(const {j,p,v,swim,active} of bodies){
      if(!active)continue;
      const control=j===selected;
      const half=17+5*(swim.seed%3);
      j.range=control?1:1-THREE.MathUtils.smoothstep(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z)),half-6,half-.5);
      if(control && look || v.lengthSq()>.025){
        if(control && look)dir.set(0,0,-1).applyQuaternion(look);
        else dir.copy(v).normalize();
        aim.setFromUnitVectors(up,dir);
        j.group.quaternion.slerp(aim,1-Math.exp(-dt*(control?9:4)));
      }
      swim.vx=v.x;swim.vy=v.y;swim.vz=v.z;
    }
  }
  return {prepare,update,bodies};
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
