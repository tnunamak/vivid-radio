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
  /** @param {number} d */
  function cell(d){return Math.floor(d/54+.5);}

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
  function step(t,glide,dt,origin,leader,speed,visitor,flow,flowers=[]){
    const rate=.16*(1+flow*.36), decay=Math.exp(-dt*1.65);
    // First locate the undisplaced spine of each ribbon. When a region
    // recycles over the horizon its new occupants have no old wake.
    for(const g of groups){
      const a=g.along+glide*.16+g.lane*2.094, b=2*a+g.lane+t*.13;
      const cos=Math.cos(a),sin=Math.sin(a);
      const x=13*cos-origin.x, y=4.1*Math.sin(b)+3-origin.y, z=(g.lane===0?-18.5:-10)+9*sin-origin.z;
      const cx=cell(x),cy=cell(y),cz=cell(z);
      if(!dt || cx!==g.cellX || cy!==g.cellY || cz!==g.cellZ){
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
      for(const site of flowers){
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
  return {step,centers,headings,pollen,members,lanes,length};
}
