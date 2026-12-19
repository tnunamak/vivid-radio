// The movement and contact protocol uses math objects only. The world
// supplies the same commands whether or not a frame will be drawn.
// The stride of the journey by the song. `glide` is the speed of the middle song in an empty passage, and `reach` is
// what a full passage adds. `gentle` and `driving` scale both for the gentlest and the most driving song.
const STRIDE=Object.freeze({glide:1.6, reach:3.08, gentle:.62, driving:1.38});
/** @param {FlightMath} math
 * @param {{guide:(p:FlightVector,out:FlightVector)=>void,contact:(p:FlightVector,v:FlightVector,r:number)=>number}} [terrain] */
function createPilot(math,terrain) {
  const V=math.Vector3, smoothstep=math.MathUtils.smoothstep;
  const origin=new V(), velocity=new V(0,0,-2.65), forward=new V();
  const course=new V(), destination=new V(), approach=new V(), transfer=new V();
  const stagedOrigin=new V(), incoming=new V();
  let free=false, hovering=false, glide=0, boost=0, distance=0;
  let time=0, impact=0, collision=-1, bodyRadius=1, staged=false;
  /** @type {null | "moth" | "whale"} */
  let rider=null;
  function resumeTour(){free=false;hovering=false;}
  function brake(){free=true;hovering=true;}
  function toggleHover(){if(free)hovering=!hovering;}
  /** @param {FlightRotation} aim */
  function aimCourse(aim){course.set(0,0,-1).applyQuaternion(aim);}
  /** @param {null | "moth" | "whale"} next @param {FlightPoint} from */
  function ride(next,from){
    if(next!==null && next!=="moth" && next!=="whale")throw RangeError("Unknown mount");
    if(rider===next)return;
    rider=next;
    if(next)approach.copy(from);
    else approach.set(0,0,0);
  }

  /** @param {number} n */
  function seed(n){const k=Math.sin(n*35.13+7.01)*46131.72;return k-Math.floor(k);}
  /** @param {number} x @param {number} length */
  function wrap(x,length){return x-length*Math.floor(x/length+.5);}
  /** @param {number} i @param {number} x @param {number} y @param {number} z */
  function landmark(i,x,y,z){
    return {i,x,y,z,cellX:0,cellY:0,cellZ:0,variation:0,active:false,position:new V(),scale:1,yaw:0,roll:0};
  }
  const citySite=landmark(1,-2.7,1,-67);
  const sites=[landmark(0,3.6,10.4,-27),citySite,landmark(2,1,6.2,-108),
    landmark(3,-3.9,8.3,-149),landmark(4,0,8,-191)];
  function place(){
    const origin=stagedOrigin, t=time;
    for(const site of sites){
      const {i,x,y,z}=site;
      const sx=Math.round((origin.x-x)/112), sy=Math.round((origin.y-y)/112);
      const sz=Math.round((origin.z-z)/208);
      const id=sx*1723+sy*677+sz*59;
      const roll=i===0 ? .31 : i===2 || i===4 ? .9 : 5.8;
      const turn=id ? (seed(id+i)-.5)*roll : 0;
      const px=wrap(x-origin.x,112),py=wrap(y-origin.y,112),pz=wrap(z-origin.z,208);
      const border=Math.min(56-Math.abs(px),56-Math.abs(py),86-Math.abs(pz));
      site.active=border>.01;
      if(!site.active)continue;
      // The original placement seed aliases distant cells. Keep that layout,
      // but identify a visit by all three coordinates. Mix them independently
      // for visual variations without consuming a shared random sequence.
      site.cellX=sx; site.cellY=sy; site.cellZ=sz;
      let hash=Math.imul(i+1,0x9e3779b1);
      hash=Math.imul(hash^sx,0x85ebca6b);
      hash=Math.imul(hash^sy,0xc2b2ae35);
      hash=Math.imul(hash^sz,0x27d4eb2d);
      site.variation=((hash^(hash>>>16))>>>0)/4294967296;
      site.scale=smoothstep(border,0,13)*(id ? .72+seed(id+5)*.55 : 1);
      site.position.set(px,py,pz);
      // Subsequent sectors can trade neighboring encounters. The first
      // passage stays authored, with a clear flight through the city.
      if(id){
        if(i>0 && seed(id+Math.ceil(i/2)*21)>.52)
          site.position.z+=(i%2 ? -40 : 40);
        site.position.x+=(seed(id+18)-.5)*12;
        site.position.y+=i===0 ? seed(id+34)*1.4 : (seed(id+34)-.5)*7;
        site.position.z+=(seed(id+56)-.5)*14;
      }
      if(i===3)site.yaw=.28+.22*Math.cos(t*.17);
      if(i===4){
        site.position.x+=Math.sin(t*.22)*7.;
        site.position.y+=Math.sin(t*.35)*2.;
        site.yaw=.54*Math.cos(t*.22);
      }
      site.roll=turn+.10*Math.sin(t*.19+i);
      if(i===2) {
        site.position.x+=Math.sin(t*.39)*4.2;
        site.position.y+=Math.sin(t*.47)*1.8;
        site.yaw=.48*Math.sin(t*.42);
      }
    }
  }

  // Resolve only the solid portion of each landmark. The rotating city is
  // a circular bore through a cylinder, so the entire tunnel stays usable.
  const contact=new V(), normal=new V(), inverse=new math.Quaternion();
  const rotation=new math.Quaternion(), angles=new math.Euler();
  /** @param {typeof sites[number]} body @param {number} contactBass */
  function deflect(body,contactBass){
    const {i:kind,scale,position}=body;
    if(!body.active)return;
    if(scale<.4 || position.lengthSq()>1600)return;
    rotation.setFromEuler(angles.set(0,body.yaw,body.roll));
    inverse.copy(rotation).invert();
    contact.copy(position).negate().applyQuaternion(inverse).divideScalar(scale);
    const radius=(rider!==null?1.9:bodyRadius)/scale;
    let depth;
    if(kind===1){
      const a=.22*Math.sin(contact.z*.07+time*.06)+contactBass*.22*Math.sin(contact.z*.11-time*.3);
      const x=contact.x-4*Math.cos(a), y=contact.y-4*Math.sin(a);
      const outer=14+radius-Math.hypot(contact.x,contact.y);
      const inner=Math.hypot(x,y)-9.94+radius;
      const end=22+radius-Math.abs(contact.z);
      depth=Math.min(outer,inner,end);
      if(depth===inner)normal.set(-x,-y,0);
      else if(depth===outer)normal.set(contact.x,contact.y,0);
      else normal.set(0,0,Math.sign(contact.z));
    }else{
      if(kind===3)contact.y+=8.65;
      const r=(kind===3?5:4)+radius, h=kind===3?1.25+radius:r;
      normal.set(contact.x/r,contact.y/h,contact.z/r);
      const len=normal.length();
      if(len>=1)return;
      normal.set(normal.x/r,normal.y/h,normal.z/r);
      depth=(1-len)*h;
    }
    if(depth<=0)return;
    if(normal.lengthSq()<1e-6)normal.set(0,1,0);
    normal.normalize().applyQuaternion(rotation);
    collision=kind;
    origin.addScaledVector(normal,depth*scale);
    const inward=velocity.dot(normal);
    if(inward<0){
      velocity.addScaledVector(normal,-inward*1.18);
      impact=Math.max(impact,Math.min(1,-inward*.16));
    }
  }

  /** @param {number} t @param {number} dt @param {number} contactBass
   * @param {{axis:FlightVector, aim:FlightRotation, sprint:boolean, thrust:number, radius:number, current?:FlightPoint|null}} command
   * @param {boolean} steering @param {{known:boolean,value:number}} [pace]
   * @param {{known:boolean,value:number,weight?:number}} [height]
   * @param {{known:boolean,value:number}} [character] how driving the song is, from gentle to driving */
  function step(t,dt,contactBass,command,steering,pace,height,character) {
    const {axis,aim,sprint,thrust:stroke,radius}=command;
    time=t;
    bodyRadius=radius;
    collision=-1;
    impact*=Math.exp(-dt*4);
    const manual=axis.lengthSq()>.001;
    const goal=manual?(sprint?1.85:.86):steering?1:0;
    boost+=(goal-boost)*(1-Math.exp(-3.4*dt));
    // Pace owns propulsion; the existing local contact kick still uses bass.
    const paceBass=pace?pace.value:contactBass;
    // A song of known character sets the stride of the journey. A driving song flies and a gentle one drifts, and
    // either slows to a glide when the song empties. The middle song at its fullest travels as fast as before.
    const cruise=character?.known&&Number.isFinite(character.value)
      ? (STRIDE.glide+paceBass*STRIDE.reach)*(STRIDE.gentle+(STRIDE.driving-STRIDE.gentle)*Math.max(0,Math.min(1,character.value)))
      : 2.77+paceBass*1.91;
    const speed=cruise+boost*7.4;
    glide+=dt*(1+paceBass*.36);
    if(manual && dt>0){
      course.copy(axis).clampLength(0,1).applyQuaternion(aim);
      free=true; hovering=false;
    }else if(steering && dt>0){
      aimCourse(aim);
      free=true; hovering=false;
    }
    const guidedHeight=!manual && !steering && !free && !hovering && height ? .7*(height.weight===undefined?(height.known?height.value-.5:0):height.value-.5*height.weight) : 0;
    if(free) forward.copy(course);
    else if(terrain) {
      terrain.guide(origin,destination);
      if(guidedHeight)destination.y+=guidedHeight;
      forward.subVectors(destination,origin).normalize();
    }
    else {
      // Approach the landmarks on a curve. Aim through the open heart of
      // each palace, including when a later sector trades it with the moth.
      const city=citySite;
      const d=-origin.z;
      const x=112*Math.round(origin.x/112), y=112*Math.round(origin.y/112);
      destination.set(x+4.6*Math.sin(d*.064),y+2.5-2.5*Math.cos(d*.099),origin.z-9);
      if(guidedHeight)destination.y+=guidedHeight;
      if(city.active && city.position.z<26 && city.position.z>-34){
        const pull=(1-smoothstep(-city.position.z,6,34))*(1-smoothstep(city.position.z,12,26));
        destination.x+=(origin.x+city.position.x-destination.x)*pull;
        destination.y+=(origin.y+city.position.y-destination.y)*pull;
        destination.z=origin.z-Math.max(2.4,Math.min(9,-city.position.z*.54));
      }
      forward.subVectors(destination,origin);
      forward.z=Math.min(forward.z,-1.65*Math.hypot(forward.x,forward.y));
      forward.normalize();
    }
    const thrust=rider!==null ? 1+.12*Math.sin(glide*1.9) : stroke;
    forward.multiplyScalar(hovering?0:speed*thrust);
    // A pass rides the guided swim. Change its actual velocity before
    // contact, with no permanent course or acceleration left on release.
    const current=command.current;
    if(current)forward.add(current);
    velocity.lerp(forward,1-Math.exp(-dt*(current?8:manual?5.4:3.1)));
    incoming.copy(velocity);
    if(rider){
      transfer.copy(approach).multiplyScalar(1-Math.exp(-dt*2.25));
      approach.sub(transfer);
      origin.add(transfer);
    }
    origin.addScaledVector(velocity,dt);
    distance+=dt*velocity.length();
    // Both the contact solve and this frame's image use the pre-correction
    // placement. The next guided tick steers toward that exact city.
    stagedOrigin.copy(origin);
    staged=true;
    if(terrain){
      if(dt>0)impact=Math.max(impact,terrain.contact(origin,velocity,radius));
      return manual;
    }
    place();
    if((free||current) && dt>0)for(const site of sites){
      if(site.i===0 || site.i===1 || site.i===3)deflect(site,contactBass);
    }
    return manual;
  }

  /** @param {FlightPoint} v */
  function point({x,y,z}){return {x,y,z};}
  function snapshot(){
    return {version:1,origin:point(origin),velocity:point(velocity),course:point(course),
      stagedOrigin:point(stagedOrigin),incoming:point(incoming),approach:point(approach),
      free,hovering,glide,boost,distance,time,impact,collision,staged,rider};
  }
  /** @param {ReturnType<typeof snapshot>} s */
  function restore(s){
    if(!s || s.version!==1 || ![s.free,s.hovering,s.staged].every(v=>typeof v==="boolean") ||
       (s.hovering && !s.free) || ![null,"moth","whale"].includes(s.rider) ||
       ![-1,0,1,3].includes(s.collision) || s.impact>1 || s.boost>1.85 ||
       ![s.glide,s.boost,s.distance,s.time,s.impact].every(n=>Number.isFinite(n) && n>=0) ||
       ![s.origin,s.velocity,s.course,s.stagedOrigin,s.incoming,s.approach].every(p=>p && [p.x,p.y,p.z].every(Number.isFinite)))
      throw RangeError("Invalid flight checkpoint");
    ({free,hovering,glide,boost,distance,time,impact,collision,staged,rider}=s);
    origin.copy(s.origin);velocity.copy(s.velocity);course.copy(s.course);
    stagedOrigin.copy(s.stagedOrigin);incoming.copy(s.incoming);approach.copy(s.approach);
    if(staged)place();
    else for(const site of sites)site.active=false;
  }
  return {origin,velocity,sites,approach,incoming,stagedOrigin,step,snapshot,restore,ride,
    resumeTour,brake,toggleHover,aimCourse,get free(){return free;},get hovering(){return hovering;},
    get glide(){return glide;},get distance(){return distance;},get impact(){return impact;},
    get collision(){return collision;}};
}
