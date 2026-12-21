// Optional Tideglass paint layers. No physics, timing, canvas clear or DPR.
// Call currents inside the playfield paint, before lights and bumpers.
// Call release after the main membrane (with its inner clip restored).
const TAU=2*Math.PI, {sin,cos,min,max}=Math;
const finite=Number.isFinite;
const smooth=x=>x*x*(3-2*x);
const unit=x=>max(0,min(1,x));
const sizeOK=s=>finite(s)&&s>=1&&s<=4096;
function stroke(c,color,width,alpha) {
  c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=alpha;c.stroke();
}
function dot(c,x,y,r,color,alpha){
  c.globalAlpha=alpha;c.fillStyle=color;
  c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function seedAngle(seed){
  const n=(finite(seed)?Math.trunc(seed):0)>>>0;
  let x=Math.imul(n^(n>>>16),0x45d9f3b);
  x=Math.imul(x^(x>>>16),0x45d9f3b);
  return ((x^(x>>>16))>>>0)/4294967296*TAU;
}

export function drawTideCurrents(ctx, view) {
  const {size,currents,reduced}=view;
  if(!sizeOK(size)||!Array.isArray(currents)||!currents.length)return;
  const m=size/2, board=.46*size;
  const clock=!reduced&&finite(view.time)?(view.time%(TAU/.78))*.78:0;
  const gene=seedAngle(view.seed);
  ctx.save();
  try {
    ctx.globalCompositeOperation="source-over";
    ctx.lineJoin="round";ctx.lineCap="round";
    ctx.beginPath();ctx.arc(m,m,board,0,TAU);ctx.clip();
    for(let i=0;i<min(8,currents.length);i++){
      const p=currents[i];
      if(!p||!finite(p.x)||!finite(p.y)||p.x*p.x+p.y*p.y>1||
        !finite(p.radius)||p.radius<=0||p.radius>1||
        !finite(p.strength)||p.strength<=0||(p.swirl!==1&&p.swirl!==-1))continue;
      const x=m+p.x*board,y=m-p.y*board,r=p.radius*board, spin=p.swirl;
      if(r<1)continue;
      const strength=unit(p.strength/1.65), width=min(1.36,max(.62,r*.033));
      const dye=spin===1?"#76d3ca":"#b5a3da", tip=spin===1?"#c6f4df":"#f2d6eb";
      const start=gene+2.31*i, sweep=2.81;
      ctx.save();
      try {
        // The mask is the physical disc, independently of the other eddy.
        ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.clip();
        for(let j=0;j<3;j++){
          const a=start+j*TAU/3;
          ctx.beginPath();
          for(let k=0;k<=14;k++){
            const u=k/14,d=r*(.16+.73*u),th=a+spin*sweep*u;
            // +angle is CCW in world Y-up, not in Canvas Y-down.
            if(k)ctx.lineTo(x+d*cos(th),y-d*sin(th));
            else ctx.moveTo(x+d*cos(th),y-d*sin(th));
          }
          stroke(ctx,"#112743",width*2,.22+.12*strength);
          stroke(ctx,dye,width,.27+.26*strength);

          // A tiny split wake points along the same spiral, including when
          // motion is disabled. Both arms point back from the bright tip.
          const end=.78, before=end-.14;
          const A=a+spin*sweep*end,B=a+spin*sweep*before;
          const X=x+r*(.16+.73*end)*cos(A),Y=y-r*(.16+.73*end)*sin(A);
          const bx=x+r*(.16+.73*before)*cos(B),by=y-r*(.16+.73*before)*sin(B);
          const wing=min(2.4,r*.071), tangentX=-spin*sin(A),tangentY=-spin*cos(A);
          ctx.beginPath();ctx.moveTo(bx-wing*tangentY,by+wing*tangentX);
          ctx.lineTo(X,Y);ctx.lineTo(bx+wing*tangentY,by-wing*tangentX);
          stroke(ctx,tip,width,.42+.27*strength);

          const u=reduced?.56:.20+.54*(.5+.5*sin(clock-j*1.33+i*.77));
          const pearl=a+spin*sweep*u,d=r*(.16+.73*u);
          dot(ctx,x+d*cos(pearl),y-d*sin(pearl),min(1.6,max(.61,r*.046)),tip,.55+.24*strength);
        }
      } finally {ctx.restore();}
    }
  } finally {ctx.restore();}
}

export function drawTideRelease(ctx, view) {
  const {size,release,reduced,won}=view;
  if(won!==true||!sizeOK(size)||!finite(release)||release<=0||release>=1)return;
  const u=reduced?.43:release,m=size/2,r=.46*size,gene=seedAngle(view.seed);
  // One open-and-settle envelope. Its phase is supplied by the game.
  const w=smooth(unit(u/.28))*(1-smooth(unit((u-.36)/.64)));
  const spread=smooth(u);
  ctx.save();
  try {
    ctx.globalCompositeOperation="source-over";
    ctx.lineCap="round";
    for(let j=0;j<3;j++){
      const a=gene+j*TAU/3+.19*spread, reach=1.01+.067*spread;
      ctx.beginPath();
      for(let i=0;i<=24;i++){
        const f=i/24,th=a+(f-.5)*(1.08+.62*spread);
        const d=r*(1+(reach-1)*sin(3.141592653589793*f)+.017*sin(6*th+gene)*sin(3.141592653589793*f));
        const x=m+d*cos(th),y=m-d*sin(th);
        if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      }
      stroke(ctx,"#174053",max(1.4,r*.024),w*.48);
      stroke(ctx,j===1?"#d9f6e8":"#ebc896",max(.84,r*.011),w*.80);
      // Two warm seeds escape up each fold instead of lighting the whole
      // screen. They stay close to the silhouette and decay with the fold.
      for(let k=0;k<2;k++){
        const a2=a+(k?.34:-.26)+(k?.17:-.14)*spread;
        const d=r*(.967+(.054+.030*k)*spread);
        dot(ctx,m+d*cos(a2),m-d*sin(a2),r*(.009+.003*k)+.38,"#fff1cc",w*(.62+.18*k));
      }
    }
  } finally {ctx.restore();}
}
