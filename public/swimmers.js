// Physical state for the nearby school. All coordinates are relative to
// the last floating origin. A drawing decision never removes a neighbour.
/** @typedef {{x:number,y:number,z:number}} Point3 */
/** @typedef {Readonly<import("../world/patch.mjs").DriveFrame>} DriveFrame */
/** @typedef {{drives?:DriveFrame|null,recording?:string,reset?:boolean}} SwimMusic */
const STROKE_TURN=2*Math.PI;
const STROKE_SWITCH_MARGIN=Math.log(1.05);
const STROKE_DEPTH_FLOOR=.35, STROKE_RATE_FLOOR=.6;
const SOLO_STROKE_SECONDS=.8, SOLO_LANDING_FRACTION=.28;
// Strokes a second of the pulse a person would tap. The lead takes the counted cycle nearest to it.
const TAP_RATE=1.8;
/** @param {SwimMusic} music */
function songPresence(music){
  const drive=music.drives?.["company.presence"];
  return !drive || drive.source==null || !Number.isFinite(drive.value) ? null : Math.max(0,Math.min(1,drive.value));
}
/** @param {SwimMusic} music */
function swimmingPresence(music){return songPresence(music)??1;}

// The school keeps the body it follows company, by how full the song is. Each swimmer has a place of its own in the
// picture of a view that follows that body from behind: clear of the body, inside the frame, nearer or deeper than it.
// So no swimmer hides behind the body it keeps company. The fuller the song, the more swimmers are at their places.
// The others wait on the same line at the edge of their water, where they fade. They come fast and leave slowly, so a
// short stop does not scatter the company and a rise finds it there. Every song arranges the places anew, and a calm
// song keeps them looser. A crossing wave may still throw a swimmer from its place: it comes back.
// `back` is how far behind the body the view sits. `clear`, `wide` and `high` are measured at the body's own depth.
// Slower than `underWay` the body has all but stopped, and nearer to straight up or down than `upright` it has no side.
const COMPANY=Object.freeze({back:12, clear:2.6, wide:4.2, high:6.2, behind:4, ahead:15, loose:.8, firstJoins:.35, lastJoins:.85, join:.15,
  gather:7, drift:1.4, keep:1.2, underWay:.5, upright:.05});
// Each swimmer has water of its own size round the origin. It fades over the last lengths before the edge, and returns
// on the other side. A place in the company lies inside the fade by the room a swimmer wanders, and a waiting swimmer
// stays inside the edge by that room.
const WATER_FADE=6, WATER_SHUT=.5, WATER_EDGE=2, WATER_CLEAR=WATER_FADE+WATER_EDGE;
/** @param {{seed:number}} b */
function waterOf(b){return 17+5*(b.seed%3);}
/** How much of a swimmer shows where it is in its water: all of it in the clear, none of it at the edge. Where none
 * shows, a swimmer may cross to the other side.
 * @param {{seed:number,x:number,y:number,z:number}} b */
function waterShown(b){
  const u=Math.max(0,Math.min(1,(Math.max(Math.abs(b.x),Math.abs(b.y),Math.abs(b.z))-(waterOf(b)-WATER_FADE))/(WATER_FADE-WATER_SHUT)));
  return 1-u*u*(3-2*u);
}
/** A whole number that belongs to the recording. @param {string|null|undefined} recording */
function songNumber(recording){
  let h=2166136261;
  for(let i=0;i<(recording?.length??0);i++)h=Math.imul(h^/** @type {string} */(recording).charCodeAt(i),16777619);
  return h>>>0;
}
/** @param {number} a @param {number} b */
function mixed(a,b){
  let h=Math.imul(a^0x9e3779b9,0x85ebca6b)^b;
  h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);
  return (h^h>>>15)>>>0;
}
/** Where swimmer `id` keeps company in this song, from the body it follows: along the way, to the side and above, and
 * the fullness at which it joins. Four dice of the swimmer and the song decide its point of the picture and its depth,
 * so no two songs line the school up alike. A looser company lies deeper and nearer the edge of the picture. The depth
 * yields to `room`, the clear water the swimmer has round it. The point of the picture yields to nothing: at every
 * looseness and in any water the place is clear of the followed body and inside the frame.
 * @param {number} id @param {number} song @param {number} loose @param {number} [room] */
function companyPlace(id,song,loose,room=Infinity){
  const own=mixed(id+1,song), dice=/** @param {number} k */k=>mixed(own,k)/4294967296;
  const turn=STROKE_TURN*dice(3), edge=1/Math.hypot(Math.cos(turn)/COMPANY.wide,Math.sin(turn)/COMPANY.high);
  const out=COMPANY.clear+(edge-COMPANY.clear)*dice(2)**(1/loose), slope=out/COMPANY.back;
  // The same point of the picture is farther from the way the deeper it lies. `reach` bounds the depth at which the
  // place, so far from the way, is still within `room` of the followed body.
  const wanted=-COMPANY.behind+(COMPANY.ahead+COMPANY.behind)*dice(1), steep=1+slope*slope, reach=Math.sqrt(room*room*steep-out*out);
  const along=Math.max((-slope*out-reach)/steep,Math.min((-slope*out+reach)/steep,wanted>0?wanted*loose:wanted));
  const aside=out*(COMPANY.back+along)/COMPANY.back;
  return {along,aside:Math.cos(turn)*aside,above:Math.sin(turn)*aside,
    joins:COMPANY.firstJoins+(COMPANY.lastJoins-COMPANY.firstJoins)*dice(4)};
}
/** @param {SwimMusic} music */
function swimDepth(music){return STROKE_DEPTH_FLOOR+(1-STROKE_DEPTH_FLOOR)*swimmingPresence(music);}

// jellyStroke peaks at the patch's landing fraction. The drawing reads
// phase minus its own .45-radian lag, so add it back to the target.
/** @param {number} land */
const strokeLandingAngle=land=>STROKE_TURN*land+.45;
/** @param {DriveFrame["shoal.breath"]} [breath] */
function shoalSpacing(breath){
  if(!breath || !(breath.lock>0))return 0;
  const bar=breath.cycles[0];
  return breath.count>0 && bar?.id==="bar" ? .1*breath.lock*(.5+.5*Math.cos(STROKE_TURN*bar.phase)) : 0;
}
/** @param {number} capacity @param {number} [leadId] */
function createSwimmers(capacity,leadId=-1) {
  const bodies=Array.from({length:capacity},(_,id)=>({
    id, amp:1, age:5, glow:0, seed:id*2.39996, phase:id*2.39996, active:false, radius:1,
    x:0,y:0,z:0,vx:0,vy:0,vz:0, strokeTempo:0, strokePeriod:0,
    strokeCycle:/** @type {DriveFrame["stroke"]["cycles"][number]["id"]|null} */(null),
    strokeRecording:/** @type {string|null} */(null)
  }));
  let rider=-1, quiet=10, relayShade=1, musicRelay=false;
  let soloClock=0, soloLanding=-Infinity, soloLength=SOLO_STROKE_SECONDS, soloFreeAt=-Infinity, soloRejoining=false;
  let sectionCount=-1;
  /** @type {ReturnType<typeof companyPlace>[]} */
  let places=[];
  let placedFor=/** @type {string|null|undefined} */(undefined), placedLoose=0;
  function resetSolo(){
    soloLanding=soloFreeAt=-Infinity;
    soloRejoining=false;
  }
  const relayFade=.18; // A small answer recedes within a beat, without switching off in one frame.
  const offset={x:0,y:0,z:0}, last={x:0,y:0,z:0};
  // The way the followed body was last going, and the side of that. At rest it faces ahead.
  const way={x:0,y:0,z:-1}, side={x:1,z:0};
  /** @param {number} id */
  function body(id){
    const b=bodies[id];
    if(!b)throw RangeError("Unknown swimmer");
    return b;
  }
  /** @param {number} id @param {Point3} point @param {number} radius */
  function spawn(id,point,radius){
    const b=body(id);
    if(id===rider)rider=-1;
    if(id===leadId)resetSolo();
    Object.assign(b,{active:true,radius,age:5,glow:0,phase:b.seed,strokeCycle:null,strokeTempo:0,strokePeriod:0,strokeRecording:null,x:point.x,y:point.y,z:point.z,
      vx:.7*Math.cos(b.seed),vy:.4*Math.sin(b.seed),vz:-.72});
  }
  /** @param {number} id */
  function retire(id){
    body(id).active=false;
    if(rider===id)rider=-1;
  }
  // Consume the remaining transfer as an origin displacement before flight.
  /** @param {number} selected @param {Point3} origin @param {number} dt */
  function prepare(selected,origin,dt){
    if(selected!==rider){
      if(selected!==-1){
        const b=body(selected);
        if(!b.active)throw Error("Cannot ride an absent swimmer");
        offset.x=b.x;offset.y=b.y;offset.z=b.z;
      }
      rider=selected;
    }
    if(rider<0)return null;
    if(!dt)return offset;
    const k=1-Math.exp(-dt*3.2);
    const dx=offset.x*k,dy=offset.y*k,dz=offset.z*k;
    origin.x+=dx;origin.y+=dy;origin.z+=dz;
    offset.x-=dx;offset.y-=dy;offset.z-=dz;
    return offset;
  }
  /** @param {number} x @param {number} half */
  function wrap(x,half){return x-2*half*Math.floor(.5+x/(2*half));}
  // Even a large change of origin must emerge in the dark band. A normal
  // stroke uses its full displacement and does not pause at the crossing.
  /** @param {number} x @param {number} half */
  function cross(x,half){
    if(x>=half)return Math.min(x-2*half,-half+WATER_SHUT);
    if(x< -half)return Math.max(x+2*half,half-WATER_SHUT);
    return x;
  }
  /** @param {number} x @param {number} half */
  function within(x,half){return Math.max(-half,Math.min(half,x));}
  /** @param {(typeof bodies)[number]} b @param {number} dt @param {SwimMusic} music @param {number} rate @param {number} [wanted] strokes a second to prefer over the body's own */
  function swimPhase(b,dt,music,rate,wanted){
    const base=1.95+.41/(.3+b.radius), mid=1+.2*(music.drives?.['swimmers.cruise']?.value??0);
    const free=dt*base*mid*rate; // With no presence input the original rate is unchanged.
    const stroke=music.drives?.stroke;
    if(stroke?.oneShot!==undefined){
      // Let the current contraction and recovery finish, without starting
      // another cycle. The reader keeps isolated landings out of this span.
      if(stroke.finishCycle&&!music.reset&&b.strokePeriod>0){
        const rest=.45+STROKE_TURN*Math.ceil((b.phase-.45)/STROKE_TURN-1e-10);
        b.phase=Math.min(rest,b.phase+dt*STROKE_TURN/b.strokePeriod);
        if(b.phase<rest)return;
      }
      b.strokePeriod=0;
      const phase=STROKE_TURN*(stroke.oneShot?.phase??0)+.45;
      b.phase+=wrap(phase-b.phase,Math.PI);
      return;
    }
    if(!dt || !stroke || !(stroke.lock>0) || !stroke.count){if(dt)b.strokePeriod=0;b.phase+=free;return;}
    const recording=music.recording??null;
    const newRecording=b.strokeRecording!==recording;
    let cycle=null;
    for(let i=0;i<stroke.count;i++){
      const candidate=stroke.cycles[i];
      if(candidate && candidate.id===b.strokeCycle){cycle=candidate;break;}
    }
    const tempoChanged=stroke.tempo>b.strokeTempo*1.1 || stroke.tempo<b.strokeTempo*.9;
    // The lead's wanted rate changes with who leads, so it weighs its choice on every tick.
    if(!cycle || newRecording || tempoChanged || b.id===leadId){
      const frequency=wanted??base*mid/STROKE_TURN;
      // A small margin beyond the midpoint keeps an old choice from
      // bouncing to its neighbour when the tap period wobbles.
      if(newRecording)cycle=null;
      let best=cycle?Math.abs(Math.log(frequency*cycle.period))-STROKE_SWITCH_MARGIN:Infinity;
      for(let i=0;i<stroke.count;i++){
        const candidate=stroke.cycles[i];
        if(!candidate || candidate===cycle)continue;
        const distance=Math.abs(Math.log(frequency*candidate.period));
        if(distance<best){cycle=candidate;best=distance;}
      }
      b.strokeCycle=cycle?.id??null;
      b.strokeTempo=stroke.tempo;
      b.strokeRecording=recording;
    }
    if(!cycle){b.phase+=free;return;}
    b.strokePeriod=cycle.period;
    const offset=stroke.spread==="canon" && b.id!==rider ? (b.id%cycle.taps)/cycle.taps : 0;
    const target=STROKE_TURN*(cycle.phase+offset)+strokeLandingAngle(stroke.land);
    b.phase+=free+(dt*STROKE_TURN/cycle.period-free)*stroke.lock;
    b.phase+=wrap(target-b.phase,Math.PI)*(1-Math.exp(-stroke.pull*stroke.lock*dt));
  }
  /** @param {(typeof bodies)[number]} b @param {number} dt @param {SwimMusic} music @param {number} rate */
  function leadPhase(b,dt,music,rate){
    if(music.reset)resetSolo();
    if(!(dt>0))return;
    const event=music.drives?.["soloist.arrive"];
    if(event?.source!=null && event.part==="pulse" && !music.reset){
      // The played beat leads. The lead body is the one place that carries it at the rate a person would tap,
      // on the same counted cycle as the school, which keeps the slower rates of its sizes.
      soloLanding=-Infinity;soloFreeAt=-Infinity;soloRejoining=false;
      swimPhase(b,dt,music,rate,TAP_RATE);
      return;
    }
    const listening=event?.source!=null;
    if(listening && !music.reset && soloClock>=soloFreeAt){
      const length=SOLO_STROKE_SECONDS/rate;
      const soon=event.until/1000;
      const ago=event.since/1000;
      const landing=event.fresh && ago>=0 && ago<=dt+1e-6 ? soloClock-ago :
        soon>=0 && soon<=SOLO_LANDING_FRACTION*length+1e-6 ? soloClock+soon : Infinity;
      if(Number.isFinite(landing) && landing>=soloLanding+soloLength){
        soloLanding=landing;soloLength=length;
        soloFreeAt=landing+(1-SOLO_LANDING_FRACTION)*length;
      }
    }
    if(soloClock<=soloFreeAt && Number.isFinite(soloLanding)){
      const part=Math.max(0,Math.min(1,SOLO_LANDING_FRACTION+(soloClock-soloLanding)/soloLength));
      b.phase+=wrap(strokeLandingAngle(part)-b.phase,Math.PI);
      soloRejoining=true;
      return;
    }
    if(listening && !music.reset){
      // Neither a repeated nor a crowded-out event starts a second stroke.
      // Swim forward to the open bell and wait there: a stroke that was
      // already under way finishes instead of jumping back to its start.
      const ahead=(strokeLandingAngle(0)-b.phase)%STROKE_TURN, left=ahead<0?ahead+STROKE_TURN:ahead;
      b.phase+=Math.min(left,dt*rate*(1.95+.41/(.3+b.radius)));
      soloRejoining=true;
      return;
    }
    const previous=b.phase;
    swimPhase(b,dt,music,rate);
    if(soloRejoining && !music.reset){
      const change=wrap(b.phase-previous,Math.PI), max=dt*rate*(1.95+.41/(.3+b.radius));
      if(Math.abs(change)>max)b.phase=previous+Math.sign(change)*max;
      else soloRejoining=false;
    }
  }
  // A call runs down the school by proximity. A receiver must recover
  // before it can answer again. Propagation is local, even off screen.
  /** @param {number} dt @param {SwimMusic} music
   * @param {boolean} audience */
  function relay(dt,music,audience){
    if(music.reset || !dt){
      for(const b of bodies){b.age=5;b.glow=0;}
      quiet=10;relayShade=1;musicRelay=false;
      sectionCount=music.drives?.['place.turn']?.count??-1;
      if(!dt)return;
    }
    quiet+=dt;
    let first=null, nearest=64;
    for(const b of bodies){
      if(!b.active)continue;
      b.age=Math.min(5,b.age+dt);
      const d=b.x*b.x+b.y*b.y+b.z*b.z;
      if(d<nearest){nearest=d;first=b;}
    }
    const call=music.drives?.["swimmers.relay"];
    const place=music.drives?.["place.turn"];
    const section=!!(!music.reset && place?.source!=null && place.fresh && place.count!==sectionCount);
    if(section)sectionCount=place.count;
    const hand=audience && quiet>1.6;
    if(hand || section || (quiet>9 && call?.fresh && call.strength>0)){
      const source=rider<0 ? first : body(rider);
      if(source){
        source.age=0;quiet=0;musicRelay=!hand;
        relayShade=hand?1:call?.gain??1;
      }
    }
    if(musicRelay)relayShade+=((call?.gain??1)-relayShade)*(-Math.expm1(-dt/relayFade));
    if(quiet>4.5)return;
    for(const target of bodies){
      if(!target.active || target.age<5 || target.id===rider)continue;
      for(const from of bodies){
        if(!from.active || from.age<.12 || from.age>.56)continue;
        const x=target.x-from.x,y=target.y-from.y,z=target.z-from.z;
        const d2=x*x+y*y+z*z;
        if(d2>Math.min(49,((from.age-.12)*17)**2))continue;
        target.age=0;
        const push=2.7*relayShade/Math.max(.5,Math.sqrt(d2));
        target.vx+=x*push;target.vy+=y*push;target.vz+=z*push;
        break;
      }
    }
  }
  /** @param {Point3} origin @param {Point3} velocity @param {number} t
   * @param {number} dt @param {SwimMusic} music @param {(phase:number)=>number} stroke
   * @param {boolean} audience
   * @param {{wave:Point3 & {w:number},power:number,gather:number}|null} current
   * @param {ReadonlyMap<number,Point3 & {still:boolean}>|null} positions */
  function step(origin,velocity,t,dt,music,stroke,audience=false,current=null,positions=null){
    const dx=origin.x-last.x,dy=origin.y-last.y,dz=origin.z-last.z;
    last.x=origin.x;last.y=origin.y;last.z=origin.z;
    relay(dt,music,audience);
    soloClock+=dt;
    const presence=swimmingPresence(music);
    const rate=STROKE_RATE_FLOOR+(1-STROKE_RATE_FLOOR)*presence;
    const depth=STROKE_DEPTH_FLOOR+(1-STROKE_DEPTH_FLOOR)*presence;
    const ease=1-Math.exp(-dt*2.2);
    // A velocity that is no number leaves the school to itself for the step.
    const going=Math.hypot(velocity.x,velocity.y,velocity.z);
    const company=rider<0||!Number.isFinite(going)?null:songPresence(music), character=music.drives?.["company.drive"];
    const loose=1+COMPANY.loose*(1-(character?.source!=null&&Number.isFinite(character.value)?Math.max(0,Math.min(1,character.value)):.5));
    if(company!==null && (placedFor!==(music.recording??null) || placedLoose!==loose)){
      placedFor=music.recording??null;placedLoose=loose;
      const song=songNumber(placedFor);
      places=bodies.map(b=>companyPlace(b.id,song,loose,waterOf(b)-WATER_CLEAR));
    }
    // The company's frame: the way the followed body is going, the side of that, and above it. A body that has all but
    // stopped keeps the way it had. One that goes straight up or down keeps the side it had.
    if(company!==null){
      if(going>COMPANY.underWay){way.x=velocity.x/going;way.y=velocity.y/going;way.z=velocity.z/going;}
      const level=Math.hypot(way.x,way.z);
      if(level>COMPANY.upright){side.x=-way.z/level;side.z=way.x/level;}
    }
    const wx=way.x,wy=way.y,wz=way.z, sx=side.x,sz=side.z;
    const ux=-sz*wy, uy=sz*wx-sx*wz, uz=sx*wy;
    for(const b of bodies){
      if(!b.active)continue;
      b.glow=b.age<1.35?Math.sin(Math.PI*b.age/1.35)**2*relayShade:0;
      if(b.id===leadId && (dt>0 || music.reset) && (music.drives?.['soloist.arrive']?.source!=null || soloRejoining))leadPhase(b,dt,music,rate);
      else swimPhase(b,dt,music,rate);
      if(b.id===rider){
        b.x=offset.x;b.y=offset.y;b.z=offset.z;
        if(Number.isFinite(going)){b.vx=velocity.x;b.vy=velocity.y;b.vz=velocity.z;}
        else b.vx=b.vy=b.vz=0;
        continue;
      }
      // The two receivers swim to their real places relative to the pilot.
      // Keep their velocity for the trails, avoidance, and release back into
      // the school. The carrier still has right of way.
      const receiving=positions?.get(b.id);
      if(receiving){
        const x=offset.x+receiving.x-b.x,y=offset.y+receiving.y-b.y,z=offset.z+receiving.z-b.z;
        const reach=Math.hypot(x,y,z);
        const share=receiving.still?1:Math.min(-Math.expm1(-dt*16),dt*48/(reach||1));
        const speed=dt>0?share/dt:0;
        b.x+=x*share;b.y+=y*share;b.z+=z*share;
        b.vx=velocity.x+x*speed;b.vy=velocity.y+y*speed;b.vz=velocity.z+z*speed;
        continue;
      }
      const a=b.seed+t*.22+.28*Math.sin(t*.37+b.seed*3), half=waterOf(b);
      const thrust=.66+.89*stroke(b.phase)*depth+.65*b.glow;
      let keepX=0,keepY=0,keepZ=0;
      const place=places[b.id];
      if(company!==null && place){
        const joined=Math.max(0,Math.min(1,(company-place.joins)/COMPANY.join));
        let px=sx*place.aside+ux*place.above+wx*place.along, py=uy*place.above+wy*place.along, pz=sz*place.aside+uz*place.above+wz*place.along;
        // Its place lies in the clear part of its own water. A swimmer that has not joined waits on the same line at the
        // edge of that water, where it fades.
        const waits=(half-WATER_EDGE)/Math.max(Math.abs(px),Math.abs(py),Math.abs(pz));
        const out=waits+(1-waits)*joined*joined*(3-2*joined);
        px*=out;py*=out;pz*=out;
        const x=offset.x+px-b.x,y=offset.y+py-b.y,z=offset.z+pz-b.z, gap=Math.hypot(x,y,z)||1;
        // A swimmer the song has called comes fast. One it has let go drifts out.
        const speed=Math.min(COMPANY.drift+(COMPANY.gather-COMPANY.drift)*joined,gap*COMPANY.keep)/gap;
        // It travels with the body it follows, and closes on its place beside that.
        keepX=velocity.x+x*speed;keepY=velocity.y+y*speed;keepZ=velocity.z+z*speed;
      }
      b.vx+=(Math.cos(a)*1.32*thrust+keepX-b.vx)*ease;
      b.vy+=(.89*Math.sin(.47*t+b.seed)*thrust+keepY-b.vy)*ease;
      b.vz+=((-1.15+Math.sin(a)*1.54)*thrust+keepZ-b.vz)*ease;
      // Move into a current, then ride its expanding edge. A larger bell
      // takes longer to turn. Only the unpiloted animals receive this force.
      if(current && current.power>0){
        const {wave,power,gather}=current;
        const x=b.x-dx-wave.x,y=b.y-dy-wave.y,z=b.z-dz-wave.z;
        const r=Math.hypot(x,y,z), distance=r-wave.w;
        const push=power*13*Math.exp(-.089*distance*distance);
        const impulse=(push-gather*2.2)*dt/(Math.max(1,r)*(.6+.4*b.radius));
        b.vx+=x*impulse;b.vy+=y*impulse;b.vz+=z*impulse;
      }
      // A swimmer on its own returns on the other side of its water. One the company holds stays in it: at the edge it
      // has faded, and it must not cross to come back through the middle. A swimmer let go at the edge crosses unseen.
      const bound=company===null&&waterShown(b)===0?cross:within;
      b.x=bound(b.x-dx+b.vx*dt,half);
      b.y=bound(b.y-dy+b.vy*dt,half);
      b.z=bound(b.z-dz+b.vz*dt,half);
    }
    // Bounded at 34 animals. Only the rider has right of way.
    if(!dt)return;
    const space=shoalSpacing(music.drives?.["shoal.breath"]);
    for(const a of bodies){
      if(!a.active)continue;
      for(let k=0;k<a.id;k++){
        const b=bodies[k];
        if(!b?.active)continue;
        const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z,d2=x*x+y*y+z*z;
        const reach=(a.radius+b.radius)*1.24*(1+space);
        if(d2>reach*reach)continue;
        const d=Math.sqrt(d2), force=(reach-d)*Math.min(1,dt*6);
        const fx=d<.001?force:x/d*force,fy=d<.001?0:y/d*force,fz=d<.001?0:z/d*force;
        if(a.id!==rider){a.vx+=fx;a.vy+=fy;a.vz+=fz;}
        if(b.id!==rider){b.vx-=fx;b.vy-=fy;b.vz-=fz;}
      }
    }
  }
  function snapshot(){
    return {version:1,rider,quiet,offset:{...offset},last:{...last},
      ...(way.z!==-1||side.x!==1?{heading:{way:{...way},side:{...side}}}:{}),
      bodies:bodies.map(({strokePeriod,...b})=>({...b,...(strokePeriod>0?{strokePeriod}:{})}))};
  }
  /** @param {ReturnType<typeof snapshot>} state */
  function restore(state){
    const heading=state.heading;
    // At the pole the horizontal side is retained. Its dot product with
    // the direction can then be at most the width of the upright cone.
    if(heading){
      const w=heading.way,s=heading.side;
      if(![w?.x,w?.y,w?.z,s?.x,s?.z].every(Number.isFinite) ||
        Math.abs(Math.hypot(w.x,w.y,w.z)-1)>1e-8 || Math.abs(Math.hypot(s.x,s.z)-1)>1e-8 ||
        Math.abs(w.x*s.x+w.z*s.z)>(Math.hypot(w.x,w.z)>COMPANY.upright?1e-8:COMPANY.upright))
        throw Error("Invalid swimmer checkpoint heading");
    }
    if(state.version!==1 || !Number.isFinite(state.quiet) || state.bodies.length!==capacity ||
       !(state.rider===-1 || state.bodies[state.rider]?.active) ||
       state.bodies.some((b,i)=>b.id!==i || b.seed!==body(i).seed || typeof b.active!=="boolean" ||
         b.amp!==1 || !(b.age>=0 && b.age<=5) || !(b.glow>=0 && b.glow<=1) ||
         !(b.radius>0) || ![b.x,b.y,b.z,b.vx,b.vy,b.vz,b.phase,b.radius].every(Number.isFinite)) ||
       ![state.offset,state.last].every(p=>[p.x,p.y,p.z].every(Number.isFinite)))
      throw Error("Invalid swimmer checkpoint");
    Object.assign(way,state.heading?.way??{x:0,y:0,z:-1});Object.assign(side,state.heading?.side??{x:1,z:0});
    rider=state.rider;quiet=state.quiet;
    resetSolo();sectionCount=-1;
    Object.assign(offset,state.offset);Object.assign(last,state.last);
    state.bodies.forEach((b,i)=>Object.assign(body(i),b,{strokeCycle:b.strokeCycle??null,
      strokeTempo:b.strokeTempo??0,strokePeriod:b.strokePeriod??0,strokeRecording:b.strokeRecording??null}));
  }
  return {body,spawn,retire,prepare,step,snapshot,restore,depth:swimDepth,shown:waterShown};
}
