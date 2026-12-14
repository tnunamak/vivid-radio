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
        j.group.quaternion.slerp(aim,1-Math.exp(-dt*(control?13:4)));
      }
      swim.vx=v.x;swim.vy=v.y;swim.vz=v.z;
    }
  }
  return {prepare,update,bodies};
};
