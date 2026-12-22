// One recorder, shared across programmes. Only dispatch owns the recorder.
function createRenderLane({now=()=>performance.now()}={}) {
  let occupied = false, serial=0;
  const waiting = [], last = new Map(), takes = [];
  const choose = options => options.slice().sort((a,b)=>
    a.ready()-b.ready() ||
    (last.get(a.programme)||0)-(last.get(b.programme)||0));
  function pump() {
    if (occupied || !waiting.length) return;
    const job = choose(waiting)[0];
    waiting.splice(waiting.indexOf(job),1);
    job.signal.removeEventListener('abort',job.drop);
    if (job.signal.aborted || !job.wanted()) {
      if (job.signal.aborted) job.reject(job.signal.reason);
      else job.resolve(null);
      return pump();
    }
    occupied = true;
    last.set(job.programme,++serial);
    while (last.size>1024) {
      const oldest=[...last].reduce((a,b)=>a[1]<b[1]?a:b)[0];
      last.delete(oldest);
    }
    const at=now();
    const row={seconds:0,busyMs:0};
    Promise.resolve().then(()=>{
      job.signal.throwIfAborted();
      return job.start();
    }).then(value=>{
      if (value && !job.signal.aborted) {
        row.seconds=job.seconds;
        job.observe?.(seconds=>{if(Number.isFinite(seconds)&&seconds>0) row.seconds=seconds;});
      }
      return value;
    }).finally(()=>{
      const elapsed=now()-at;
      // A take its listener walked away from says nothing about the pace.
      if (elapsed>0 && !job.signal.aborted && (job.seconds>0 || job.observe)) {
        row.busyMs=elapsed;
        takes.push(row);
        if(takes.length>20) takes.shift();
      }
      occupied=false;
      pump();
    }).then(job.resolve,job.reject);
  }
  return {
    get busy() { return occupied; },
    // A ready public draft must not crowd out private writing.
    get privateWaiting() { return waiting.some(job=>job.programme!=='live'); },
    get ratio() {
      if(!takes.length) return 1.45;
      return 1000*takes.reduce((sum,row)=>sum+row.seconds,0)/takes.reduce((sum,row)=>sum+row.busyMs,0);
    },
    choose,
    run(signal,start,{programme='live',ready=()=>0,wanted=()=>true,seconds=0,observe}={}) {
      return new Promise((resolve,reject)=>{
        signal.throwIfAborted();
        const job={signal,start,resolve,reject,programme,ready,wanted,seconds,observe,drop(){
          const i=waiting.indexOf(job);
          if(i>=0) waiting.splice(i,1);
          reject(signal.reason);
        }};
        signal.addEventListener('abort',job.drop,{once:true});
        waiting.push(job);
        pump();
      });
    }
  };
}
module.exports = {createRenderLane};
