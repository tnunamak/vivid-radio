// Shared FIFO. The public engine and private scheduler each submit at most
// one recording at a time. Writing and mastering can overlap the next take.
function createRenderLane() {
  let occupied = false;
  const waiting = [];
  function pump() {
    if (occupied || !waiting.length) return;
    occupied = true;
    const job = waiting.shift();
    job.signal.removeEventListener('abort',job.drop);
    Promise.resolve().then(()=>{
      job.signal.throwIfAborted();
      return job.start();
    }).then(job.resolve,job.reject).finally(()=>{ occupied=false; pump(); });
  }
  return {
    get busy() { return occupied; },
    run(signal,start) {
      return new Promise((resolve,reject)=>{
        signal.throwIfAborted();
        const job = {signal,start,resolve,reject,drop(){
          waiting.splice(waiting.indexOf(job),1);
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
