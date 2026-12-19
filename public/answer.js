// One quiet answer per recognised act. The table is independent of the
// geometry, recording clock and the devices that can play the answer.
(function(){
  const row=(gain,seconds,hz,slide,vibration,weight)=>Object.freeze({gain,seconds,hz,slide,vibration,weight});
  const answers=Object.freeze({
    press:   row(.012,.022,1550,.94,2,0.25),
    tap:     row(.035,.038,1250,.84,5,1),
    choose:  row(.066,.053, 930,.80,9,0.75),
    leave:   row(.032,.039,1060,.88,4,0.4),
    fly:     row(.049,.051, 820,.81,7,0.8),
    contact: row(.084,.062, 540,.73,12,1),
    reset:   row(.041,.046, 880,.90,6,0.6),
    lens:    row(.025,.032,1450,.93,4,0.45),
    refuse:  row(.018,.029, 460,.92,3,0.4),
    orbit:   row(.026,.033,1360,.88,4,.5),
    pinch:   row(.025,.032,1450,.93,4,.45),
    react:   row(.035,.038,1250,.84,5,.3),
  });
  const weightFor=kind=>answers[kind]?.weight;
  const attackSeconds=.0025;
  const minGapMs=70;
  const minWeight=.24, refusedGain=.42, refusedPitch=.62, refusedDuration=.78, refusedTouch=.5;
  const bandwidthQ=.7, decayFloor=.01;
  const unit=n=>Math.max(0,Math.min(1,n));

  function answerFor(detail,{volume=0,muted=false,quiet=false}={}){
    if(quiet||!detail||typeof detail.kind!=="string"||!Object.hasOwn(answers,detail.kind)||!Number.isFinite(detail.weight)||typeof detail.ok!=="boolean")return null;
    const row=answers[detail.kind], scale=minWeight+(1-minWeight)*unit(detail.weight), success=detail.ok;
    return {
      gain:muted?0:row.gain*scale*(success?1:refusedGain)*(Number.isFinite(volume)?unit(volume):0),
      shape:{seconds:row.seconds*(success?1:refusedDuration),hz:row.hz*(success?1:refusedPitch),slide:row.slide},
      vibration:detail.pointer==="touch"?Math.round(row.vibration*scale*(success?1:refusedTouch)):0,
    };
  }

  function quietSetting(search,prefs){
    const choice=new URLSearchParams(search).get("touch");
    if(choice==="quiet"||choice==="on"){
      const quiet=choice==="quiet";
      try {prefs?.set("touchQuiet",quiet);} catch { /* the URL still works */ }
      return quiet;
    }
    try {return prefs?.get("touchQuiet",false)===true;} catch {return false;}
  }

  function play(context,{gain,shape},canResume){
    if(!context||context.state==="closed")return false;
    if(context.state!=="running"){
      if(!canResume()||typeof context.resume!=="function")return false;
      context.resume()?.catch(()=>{});
      if(context.state!=="running")return false;
    }
    const at=context.currentTime, end=at+shape.seconds;
    const buffer=context.createBuffer(1,Math.ceil(shape.seconds*context.sampleRate),context.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    const noise=context.createBufferSource(), filter=context.createBiquadFilter(), level=context.createGain();
    noise.buffer=buffer;
    filter.type="bandpass";filter.Q.value=bandwidthQ;
    filter.frequency.setValueAtTime(shape.hz,at);
    filter.frequency.exponentialRampToValueAtTime(shape.hz*shape.slide,end);
    level.gain.setValueAtTime(gain*decayFloor,at);
    level.gain.exponentialRampToValueAtTime(gain,at+attackSeconds);
    level.gain.exponentialRampToValueAtTime(gain*decayFloor,end);
    noise.connect(filter);filter.connect(level);level.connect(context.destination);
    noise.onended=()=>{noise.disconnect();filter.disconnect();level.disconnect();};
    noise.start(at);
    return true;
  }

  function install({target,getContext,state,prefs,search="",nav,now=()=>performance.now(),canResume=()=>true}){
    const quiet=quietSetting(search,prefs);
    let lastPress=-Infinity,lastOutcome=-Infinity;
    target.addEventListener("jam:act",event=>{
      const at=now();
      const press=event.detail?.kind==="press";
      if(quiet||at-(press?Math.max(lastPress,lastOutcome):lastOutcome)<minGapMs)return;
      const answer=answerFor(event.detail,state());
      if(!answer)return;
      let sounded=false,touched=false;
      if(answer.gain>0)try {sounded=play(getContext(),answer,canResume);} catch { /* the visual answer still works */ }
      if(answer.vibration>0&&typeof nav?.vibrate==="function"){
        try {touched=nav.vibrate(answer.vibration)===true;} catch { /* no touch output here */ }
      }
      if(sounded||touched){if(press)lastPress=at;else lastOutcome=at;}
    });
  }
  window.jamAnswer=Object.freeze({answers,weightFor,answerFor,quietSetting,install,minGapMs});
})();
