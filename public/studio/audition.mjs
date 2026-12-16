// Play short passages of the finished mix, with context before each rough match.
// Use a single media element, including across a pair, to keep mobile permission.
export function audition(audio) {
  let current;
  function stop(message='') {
    if (!current) return;
    const {button,label,status}=current;
    current=null;
    audio.pause();
    button.textContent=label;
    button.setAttribute('aria-pressed','false');
    status.textContent=message;
  }
  function next() {
    const run=current;
    if (!run) return;
    if (run.index===run.starts.length) return stop();
    const start=run.starts[run.index++];
    run.end=start+6;
    run.status.textContent='Playing '+run.index+' of '+run.starts.length+' · full mix';
    audio.currentTime=Math.max(0,start-2);
    audio.play().catch(()=>{
      if (current===run) stop('Could not play this recording. Try again.');
    });
  }
  audio.addEventListener('timeupdate',()=>{
    if (current && !audio.seeking && audio.currentTime>=current.end) next();
  });
  audio.addEventListener('ended',()=>{ if(audio.ended) next(); });
  audio.addEventListener('error',()=>{ if(audio.error) stop('Recording unavailable.'); });
  function play(id,starts,button,status) {
    const same=current?.button===button;
    stop();
    if (same || !/^[a-f0-9]{16}$/.test(id) || !starts.length || starts.some(n=>!Number.isFinite(n)||n<0)) return;
    const url='/audio/'+id+'?replay=1';
    if (audio.getAttribute('src')!==url) audio.src=url;
    current={starts,index:0,button,label:button.textContent,status};
    button.textContent='■ Stop';
    button.setAttribute('aria-pressed','true');
    next();
  }
  return {play,stop};
}
