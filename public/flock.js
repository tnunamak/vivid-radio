// Twelve animals share a steering decision. Store displacement from the
// migrating stream, so a camera turn never becomes an acceleration.
/** @typedef {{x:number,y:number,z:number}} FlockPoint */
function createFlockMotion() {
  const lanes=3, length=60, members=12;
  const groups=Array.from({length:lanes*length},(_,i)=>({
    i, lane:Math.floor(i/length), along:(i%length+.5)/length*1.8,
    x:0,y:0,z:0, vx:0,vy:0,vz:0, ax:0,ay:0,az:0, alarm:0,
    pollen:0, rx:0,ry:0,rz:0, tx:0,ty:0,tz:0, cellX:0,cellY:0,cellZ:0
  }));
  const centers=new Float32Array(groups.length*4);
  const pollen=new Float32Array(groups.length);
  const headings=new Float32Array(groups.length*4);
  const homes=new Uint32Array(groups.length);
  /** @param {number} d */
  function cell(d){return Math.floor(d/54+.5);}

  // An escort belongs to the water it swims through, not the song playing.
  // A returning visitor sees the same build, gait and nursery in each cell.
  /** @param {number} x @param {number} y @param {number} z @param {number} id */
  function ancestry(x,y,z,id){
    let n=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^id;
    n=Math.imul(n^(n>>>16),0x7feb352d);
    n=Math.imul(n^(n>>>15),0x846ca68b);
    return (n^(n>>>16))>>>0;
  }
  /** @param {number} x @param {number} y @param {number} z @param {number} id */
  function nursery(x,y,z,id){
    return {x,y,z,id,seed:0,kind:0,px:0,py:0,pz:0,dx:0,dy:0,dz:0,bank:0,fade:0,rate:0,stroke:0};
  }
  const families=[nursery(-4,9,-19,187),nursery(8,-5,11,79),nursery(-18,-14,2,87),nursery(17,17,-6,17)];

  // Family groups range farther than the feeding ribbons. The turn fits
  // the propulsor: a banking sail, a weaving spine or a pulsing hood.
  // Use the tangent of the actual track, even on a seek or dropped frame.
  /** @param {typeof families[number]} f @param {number} glide @param {FlockPoint} origin */
  function range(f,glide,origin){
    const x=cell(origin.x-f.x), y=cell(origin.y-f.y), z=cell(origin.z-f.z);
    const ax=f.x+54*x-origin.x, ay=f.y+54*y-origin.y, az=f.z+54*z-origin.z;
    const edge=Math.min(1,(27-Math.max(Math.abs(ax),Math.abs(ay),Math.abs(az)))/9);
    f.fade=edge*edge*(3-2*edge);
    const seed=f.seed=ancestry(x,y,z,f.id);
    const kind=f.kind=seed%3;
    const reach=(seed&255)/255, rise=((seed>>>8)&255)/255;
    const turn=((seed>>>16)&255)*Math.PI/128;
    const c=Math.cos(turn),s=Math.sin(turn);
    const phase=(seed>>>24)*Math.PI/128;
    f.rate=(kind===0?.21:kind===1?.31:.26)*(.84+.32*rise);
    const a=glide*f.rate+phase;
    // Pulse propulsion has a fast push and a long coast. Reparameterise
    // the whole path so the body never darts away from its attendants.
    f.stroke=4*a;
    const u=kind===2?a+.17*Math.sin(f.stroke):a;
    const sin=Math.sin(u), cos=Math.cos(u);
    const width=4.6+3.6*reach, depth=2+3.2*rise;
    const lobe=kind===1?2:1;
    const swell=kind===2?3:kind===1?1:2;
    const height=(kind===2?3.5:kind===1?2.1:1)*(.7+.6*reach);
    const cross=lobe*u+rise*.6-(kind===1?Math.PI/2:0);
    const along=width*sin, across=depth*Math.cos(cross);
    const da=width*cos, db=-lobe*depth*Math.sin(cross);
    f.px=ax+c*along-s*across;
    f.py=ay+height*Math.sin(swell*u+turn);
    f.pz=az+s*along+c*across;
    f.dx=c*da-s*db;
    f.dy=swell*height*Math.cos(swell*u+turn);
    f.dz=s*da+c*db;
    f.bank=(kind===0?.56:kind===1?.34:.17)*Math.sin(lobe*u+phase);
  }

  /** @param {typeof groups[number]} g
   * @param {number} x @param {number} y @param {number} z
   * @param {number} radius @param {number} force */
  function scatter(g,x,y,z,radius,force){
    const d2=x*x+y*y+z*z;
    if(d2>=radius*radius)return;
    // If a head-on pass has no preferred side, break the tie by lane.
    if(d2<.0001)x=g.lane===1?-.01:.01;
    const d=Math.max(.01,Math.sqrt(d2)), near=1-d/radius;
    const push=force*near*near/d;
    g.ax+=push*x; g.ay+=push*y; g.az+=push*z;
    g.alarm=Math.max(g.alarm,near);
  }

  /** @param {number} t @param {number} glide @param {number} dt
   * @param {FlockPoint} origin @param {FlockPoint} leader @param {FlockPoint} speed
   * @param {FlockPoint} visitor @param {number} flow
   * @param {{position:FlockPoint,size:number,open:number,nectar:number,visits:number,gene:number,visible:boolean}[]} [flowers] */
  function step(t,glide,dt,origin,leader,speed,visitor,flow,flowers){
    for(const family of families)range(family,glide,origin);
    const rate=.16*(1+flow*.36), decay=Math.exp(-dt*1.65);
    // First locate the undisplaced spine of each ribbon. When a region
    // recycles over the horizon its new occupants have no old wake.
    for(const g of groups){
      const a=g.along+glide*.16+g.lane*2.094, b=2*a+g.lane+t*.13;
      const cos=Math.cos(a),sin=Math.sin(a);
      const x=13*cos-origin.x, y=4.1*Math.sin(b)+3-origin.y, z=(g.lane===0?-18.5:-10)+9*sin-origin.z;
      const cx=cell(x),cy=cell(y),cz=cell(z);
      // Keep the ribbons' IDs disjoint from the nursery IDs.
      const crossed=cx!==g.cellX || cy!==g.cellY || cz!==g.cellZ;
      if(crossed||!homes[g.i])homes[g.i]=ancestry(cx,cy,cz,g.i+256);
      if(!dt || crossed){
        g.x=g.y=g.z=g.vx=g.vy=g.vz=g.pollen=g.alarm=0;
      }
      g.cellX=cx; g.cellY=cy; g.cellZ=cz;
      g.rx=x-54*cx; g.ry=y-54*cy; g.rz=z-54*cz;
      g.tx=-13*sin*rate;
      g.ty=4.1*Math.cos(b)*(2*rate+.13);
      g.tz=9*cos*rate;
    }
    // Read all neighbours before moving any. Pressure travels in both
    // directions, with free ends and no link across a periodic seam.
    for(const g of groups){
      const i=g.i;
      g.ax=-10*g.x-4.4*g.vx; g.ay=-10*g.y-4.4*g.vy; g.az=-10*g.z-4.4*g.vz;
      for(let j=i-1;j<=i+1;j+=2){
        const n=groups[j];
        if(!n || n.lane!==g.lane || n.cellX!==g.cellX || n.cellY!==g.cellY || n.cellZ!==g.cellZ)continue;
        g.ax+=68*(n.x-g.x); g.ay+=68*(n.y-g.y); g.az+=68*(n.z-g.z);
      }
      if(!dt)continue;
      g.alarm*=decay;
      const x=g.rx+g.x,y=g.ry+g.y,z=g.rz+g.z;
      // Curl round a feeding site on approach. Full groups carry
      // colour away and rejoin their stream rather than circling forever.
      g.pollen*=Math.exp(-dt*.65)
      if(flowers)for(const site of flowers){
        if(!site.visible || site.size<.1)continue
        const dx=site.position.x-x,dy=site.position.y-y,dz=site.position.z-z
        const d2=dx*dx+dy*dy+dz*dz, reach=site.size+9
        if(d2>=reach*reach)continue
        const d=Math.max(.1,Math.sqrt(d2)),edge=1-d/reach
        const pull=4.8*edge*site.nectar*site.open*(1-g.pollen)
        const swirl=(site.gene-.5)*2*pull
        g.ax+=dx*pull-dz*swirl;g.ay+=dy*pull;g.az+=dz*pull+dx*swirl
        const visit=Math.max(0,1-d/(site.size+1.4))
        if(visit>0){
          site.visits+=visit
          g.pollen+=visit*site.nectar*(1-g.pollen)*(1-Math.exp(-dt*12))
          scatter(g,-dx,-dy,-dz,site.size*.62,84)
        }
      }
      scatter(g,x-leader.x-speed.x*.22,y-leader.y-speed.y*.22,z-leader.z-speed.z*.22,5.4,112);
      scatter(g,x-visitor.x,y-visitor.y,z-visitor.z,8.5,148);
    }
    for(const g of groups){
      const k=g.i*4;
      g.vx+=dt*g.ax; g.vy+=dt*g.ay; g.vz+=dt*g.az;
      g.x+=dt*g.vx; g.y+=dt*g.vy; g.z+=dt*g.vz;
      pollen[g.i]=g.pollen;
      centers[k]=g.rx+g.x; centers[k+1]=g.ry+g.y; centers[k+2]=g.rz+g.z;
      centers[k+3]=g.alarm;
      headings[k]=g.tx+g.vx;
      headings[k+1]=g.ty+g.vy;
      headings[k+2]=g.tz+g.vz;
      headings[k+3]=Math.min(1,(g.vx*g.vx+g.vy*g.vy+g.vz*g.vz)*.045);
    }
  }
  return {step,centers,headings,pollen,members,lanes,length,homes,families};
}
