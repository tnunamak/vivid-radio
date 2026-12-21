// A strand of glass, with three material states: continuous light is
// retained, crossed grain is the pending pull, and pores are spent.
// Neither painting nor speech owns game costs, limits, or timing.
const finite=Number.isFinite;
const unit=x=>finite(x)?Math.max(0,Math.min(1,x)):0;
export function reserveState(remaining,cost) {
  const left=unit(remaining), asked=unit(cost), pending=Math.min(left,asked);
  return {left,asked,pending,retained:left-pending,spent:1-left,short:asked>left};
}
function percent(x){
  if(x>0&&x<.01)return "less than 1%";
  if(x<1&&x>.99)return "more than 99%";
  return Math.round(x*100)+"%";
}
export function describeReserve({remaining,cost}={}) {
  const s=reserveState(remaining,cost), left=percent(s.left)+" glow left.";
  if(s.short)return left+" Not enough for this shot.";
  if(s.pending===0)return left;
  return left+" Shot uses "+percent(s.pending)+", leaving "+percent(s.retained)+".";
}

function stroke(c,color,width,alpha=1){
  c.strokeStyle=color;c.globalAlpha=alpha;c.lineWidth=width;c.stroke();
}
function shell(c,a,b,m,h) {
  const span=b-a,x=f=>a+span*f;
  c.beginPath();c.moveTo(a,m);
  c.bezierCurveTo(x(.06),m-h*.74,x(.18),m-h*1.04,x(.36),m-h*.82);
  c.bezierCurveTo(x(.61),m-h*.71,x(.78),m-h*.84,b,m-h*.05);
  c.bezierCurveTo(x(.81),m+h*.79,x(.56),m+h*.68,x(.38),m+h*.71);
  c.bezierCurveTo(x(.19),m+h*.98,x(.052),m+h*.62,a,m);
  c.closePath();
}
function clipSpan(c,a,b,height) {
  c.beginPath();c.rect(a,0,b-a,height);c.clip();
}
function filament(c,a,b,m,offset) {
  const d=b-a;
  c.beginPath();c.moveTo(a,m);
  c.bezierCurveTo(a+.17*d,m-offset,a+.42*d,m+offset,a+.61*d,m);
  c.bezierCurveTo(a+.77*d,m-offset*.31,a+.94*d,m+offset*.48,b,m);
}
export function drawReserve(ctx,{width,height,remaining,cost,pulse=0,reduced=false}={}) {
  if(!finite(width)||!finite(height)||width<1||height<1||width>2048||height>512)return;
  const {retained,left}=reserveState(remaining,cost);
  const inset=Math.min(height*.18,width*.16), a=inset,b=width-inset,span=b-a,m=height*.51;
  const h=Math.min(height*.31,span*.21), first=a+span*retained,end=a+span*left;
  const edge=Math.min(1.55,h*.36);
  const intensity=reduced?0:unit(pulse);
  ctx.save();
  try {
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation="source-over";
    ctx.lineCap="round";ctx.lineJoin="round";
    ctx.shadowColor="transparent";ctx.shadowBlur=0;ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;
    if("filter" in ctx)ctx.filter="none";
    ctx.setLineDash?.([]);
    shell(ctx,a,b,m,h);
    ctx.fillStyle="rgba(10,26,44,.81)";ctx.fill();
    stroke(ctx,"#10243b",edge*2.08);
    stroke(ctx,"#a3c6c7",edge,.69);
    ctx.save();
    try{
      shell(ctx,a,b,m,h);ctx.clip();
      if(first>a) {
        ctx.save();
        try{
          clipSpan(ctx,a,first,height);
          ctx.fillStyle="#337a81";ctx.fillRect(a,0,span,height);
          filament(ctx,a,b,m,h*.88);stroke(ctx,"#081e36",h*.84,.63);
          filament(ctx,a,b,m,h*.61);stroke(ctx,"#95dfd2",h*.57,.82+.10*intensity);
          filament(ctx,a,b,m-h*.11,h*.34);stroke(ctx,"#e5fff0",edge,.89);
        }finally{ctx.restore();}
      }
      if(end>first) {
        ctx.save();
        try{
          clipSpan(ctx,first,end,height);
          ctx.fillStyle="#765e58";ctx.fillRect(a,0,span,height);
          const step=Math.max(4,height*.35,span/56);
          let x=a+Math.floor((first-a-h)/step)*step;
          ctx.beginPath();
          for(;x<=end+h;x+=step){
            ctx.moveTo(x-h*.47,m+h);ctx.quadraticCurveTo(x+.04*h,m,x+h*.62,m-h);
          }
          stroke(ctx,"#2a2434",edge*2.25,.91);
          stroke(ctx,"#ffe0a8",edge*.88,.90);
        }finally{ctx.restore();}
      }
      if(end<b) {
        ctx.save();
        try{
          clipSpan(ctx,end,b,height);
          // Hollow seed-pits rather than a filled cord or a striped cut.
          const step=Math.max(5,height*.43,span/50);
          let x=a+Math.floor((end-a)/step)*step;
          const bead=Math.min(1.27,h*.17);
          ctx.beginPath();
          for(;x<=b;x+=step){ctx.moveTo(x+bead,m);ctx.arc(x,m,bead,0,Math.PI*2);}
          stroke(ctx,"#accbc9",edge*.57,.54);
        }finally{ctx.restore();}
      }
      // True resource boundaries do not shift with pulse or narrow layout.
      for(const x of (first===end?[end]:[first,end])){
        if(x<=a||x>=b)continue;
        ctx.beginPath();ctx.moveTo(x,m-h);ctx.lineTo(x,m+h);
        stroke(ctx,"#0b2236",edge*1.6);
        stroke(ctx,"#f4f6df",edge*.65,.87);
      }
    }finally{ctx.restore();}
  }finally{ctx.restore();}
}
