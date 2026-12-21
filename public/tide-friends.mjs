// The reward is local company only. No gameplay, storage or camera writes.
// Meshes cloned from the pearl borrow its geometry and materials; keep the
// template owner's resources alive until the last friend is gone.
const slots=[
  {side:1, height:.83, depth:1.07, phase:.43, scale:[.88,1.12,.94], speed:.76},
  {side:-1.01, height:-.48, depth:1.04, phase:2.94, scale:[1.24,.74,1.08], speed:1.05},
  {side:.80, height:-1.14, depth:1.73, phase:4.73, scale:[.73,1.29,.82], speed:.58},
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fade=x=>x*x*(3-2*x);
const checked=x=>Number.isFinite(x)&&Math.abs(x)<=1e9;
const vector=v=>v&&checked(v.x)&&checked(v.y)&&checked(v.z);

export function createTideFriends(THREE,scene,template,makeFriend) {
  const root=new THREE.Group();
  root.name="tide-friends";
  scene.add(root);
  const friends=[];
  const right=new THREE.Vector3(), up=new THREE.Vector3(), forward=new THREE.Vector3();
  const eye=new THREE.Vector3(), goal=new THREE.Vector3(), pos=new THREE.Vector3();
  const look=new THREE.Quaternion(), posture=new THREE.Quaternion(), tilt=new THREE.Euler();
  let ended=false;
  function sync(clearedCount,releasePoint=null) {
    if(ended) return;
    const total=Number.isFinite(clearedCount)?Math.max(0,Math.floor(clearedCount)):0;
    const count=Math.min(total,slots.length);
    const offset=makeFriend ? total-count : 0;
    // Carry the latest three. When a fourth is freed the oldest drifts
    // away and only the newcomer swims out from the glass.
    while(friends.length && friends[0].index<offset) friends.shift().node.removeFromParent();
    if(friends.length && friends[0].index!==offset) {
      root.clear();
      friends.length=0;
    }
    while(friends.length>count) friends.pop().node.removeFromParent();
    const first=friends.length;
    for(let i=first;i<count;i++){
      const node=new THREE.Group(), sculpt=new THREE.Group();
      const index=offset+i;
      const jelly=makeFriend?makeFriend(index):template.clone(true);
      // Preserve the source's authored scale/rotation/hierarchy, not its
      // current animated location inside the source glass.
      jelly.position.set(0,0,0);
      node.name="tide-friend-"+(i+1);
      node.visible=false; // Do not render at the origin before the first pose.
      sculpt.add(jelly); node.add(sculpt); root.add(node);
      const origin=vector(releasePoint)?new THREE.Vector3().copy(releasePoint):null;
      friends.push({node,sculpt,index,origin,start:null,delay:(i-first)*.18});
    }
  }
  function update(timeSec,{center,camera,pulse=0,reduced=false,width}={}) {
    if(ended||!friends.length) return;
    if(!vector(center)){root.visible=false;return;}
    root.visible=true;
    const t=checked(timeSec)?timeSec:0;
    const q=camera?.quaternion;
    if(q&&checked(q.x)&&checked(q.y)&&checked(q.z)&&checked(q.w)&&q.lengthSq()>.001)look.copy(q).normalize();
    else look.identity();
    right.set(1,0,0).applyQuaternion(look);
    up.set(0,1,0).applyQuaternion(look);
    forward.set(0,0,-1).applyQuaternion(look);
    let depth=6;
    if(vector(camera?.position)) depth=clamp(eye.subVectors(center,camera.position).dot(forward),2.2,18);
    const fov=checked(camera?.fov)?clamp(camera.fov,24,95):47;
    const aspect=checked(camera?.aspect)?clamp(camera.aspect,.36,2.8):1;
    const field=depth*Math.tan(fov*Math.PI/360);
    const spread=clamp(field*aspect*.58,.71,2.65), height=clamp(field*.39,.44,1.73);
    const beat=!reduced&&checked(pulse)?clamp(pulse,0,1):0;
    for(let i=0;i<friends.length;i++){
      const f=friends[i], s=slots[i], a=s.phase+(reduced?0:t*s.speed);
      // Across a loose diagonal on two depth planes. The school can slip
      // toward the edges, rather than staying pinned like an overlay badge.
      const drift=reduced?0:Math.sin(.69*a+s.phase);
      const float=reduced?0:Math.sin(a);
      goal.copy(right).multiplyScalar(s.side*(spread+.14*drift))
        .addScaledVector(up,s.height*height+float*.15)
        .addScaledVector(forward,s.depth+.19*drift);
      pos.copy(goal);
      let blend=1;
      if(f.origin){
        if(f.start===null){
          f.start=t+f.delay;
          // Bind the release to the first common local frame. After that,
          // translating the floating origin translates center and friend alike.
          f.origin.sub(center);
        }
        if(!reduced&&t<f.start){f.node.visible=false;continue;}
        if(!reduced){
          blend=fade(clamp((t-f.start)/(2.45+.26*i),0,1));
          const bow=Math.sin(blend*Math.PI);
          pos.lerp(f.origin,1-blend).addScaledVector(up,.53*bow)
            .addScaledVector(right,s.side*.32*bow);
        }
      }
      f.node.visible=true;
      f.node.position.copy(center).add(pos);
      // Face into a three-quarter view, not perfectly square to the lens.
      tilt.set(.13+.10*float,.30*s.side+.13*drift,.12*s.side+.19*float);
      f.node.quaternion.copy(look).multiply(posture.setFromEuler(tilt));
      // Measure the projected bell in CSS pixels, using the actual depth
      // along the eye, even while the released swimmer crosses the scene.
      const stroke=reduced?0:Math.pow(.5+.5*Math.sin(a*2.05),3);
      const squeeze=.096*stroke+.028*beat;
      let scale=1;
      if (camera?.isPerspectiveCamera && checked(width) && width>0) {
        const z=eye.subVectors(f.node.position,camera.position).dot(forward);
        if (z<=camera.near) { f.node.visible=false; continue; }
        const px=width*.5*Math.abs(camera.projectionMatrix.elements[0])/z;
        const span=.416*template.scale.x*s.scale[0];
        const target=19+5*(1-blend)+5*Math.sin(blend*Math.PI);
        scale=Math.min(5, 2*(z-camera.near), target/(px*span));
        if (px*span*scale<10) { f.node.visible=false; continue; }
      }
      f.sculpt.scale.set(s.scale[0]*scale*(1-squeeze),
        s.scale[1]*scale*(1+.65*squeeze),s.scale[2]*scale*(1-squeeze));
    }
  }
  function dispose(){
    if(ended) return;
    ended=true;
    root.removeFromParent();
    root.clear();
    friends.length=0;
    // Borrowed assets also belong to the glass and to other clones.
    // Never call geometry/material.dispose() here.
  }
  return {sync,update,dispose};
}
