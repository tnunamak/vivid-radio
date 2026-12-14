// Measure transients from the unclipped FFT. Byte averages compress a
// mastered bass line into a nearly flat plateau. Positive changes in each
// bin still reveal the attacks above it. Times are from the audio clock.
window.createRhythm = function() {
  const env={beat:false,kick:0,snare:0,shimmer:0,swell:0,strength:0};
  let bins,previous,clock=-1,track,lastHit=-1,mean=.03;
  function clear(){
    env.kick=env.snare=env.shimmer=env.swell=env.strength=0;
    mean=.03;
    return env;
  }
  function update(analyser,t,dt,playing,id){
    env.beat=false;
    if(!playing || !analyser){
      clock=-1;
      return clear();
    }
    const n=analyser.frequencyBinCount;
    if(bins?.length!==n){
      bins=new Float32Array(n);
      previous=new Float32Array(n);
      clock=-1;
    }
    const reset=clock<0 || t<clock || t-clock>.4 || track!==id;
    track=id;
    clock=t;
    analyser.getFloatFrequencyData(bins);
    const hz=analyser.context.sampleRate/analyser.fftSize;
    let low=0,mid=0,air=0,power=0,bassPeak=-Infinity,topPeak=-Infinity;
    for(let i=1;i<n && i*hz<11000;i++){
      const value=Math.max(0,Math.min(1,(bins[i]+78)/66));
      const rise=Math.max(0,value-previous[i]);
      power+=value*value;
      previous[i]=value;
      if(i*hz<155){
        bassPeak=Math.max(bassPeak,bins[i]);
        low+=rise*hz/130;
      }else if(i*hz<4200){
        mid+=rise*hz/4045;
      }else{
        topPeak=Math.max(topPeak,bins[i]);
        air+=rise*hz/6800;
      }
    }
    if(reset){lastHit=t;return clear();}
    // A sharp high note can leak across the entire analysis window.
    // It should light the fringe without setting off another bass wave.
    const flux=low+.32*mid+.12*air;
    const bassAttack=bassPeak>topPeak-2 && bassPeak>-60 && low>.012;
    if(bassAttack && t-lastHit>.24 && flux>Math.max(.023,mean*2.35)){
      lastHit=t;
      env.beat=true;
      env.strength=Math.min(1,.52+flux*4.5);
      env.kick=env.strength;
    }else env.kick*=Math.exp(-dt*7);
    mean+=(flux-mean)*(1-Math.exp(-dt*1.8));
    env.snare=Math.max(env.snare*Math.exp(-dt*10),Math.min(1,Math.max(0,mid-.023)*13));
    env.shimmer=Math.max(env.shimmer*Math.exp(-dt*9),Math.min(1,air*9));
    env.swell+=(Math.min(1,power*hz/1000)-env.swell)*(1-Math.exp(-dt*1.35));
    return env;
  }
  return {update};
};
