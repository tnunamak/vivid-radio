// Listeners share song time. Cameras, flight paths and replays stay local.
(() => {
  const icons={heart:"❤️",fire:"🔥",tears:"🥹",wow:"🤯"};
  const labels={heart:"Love",fire:"Fire",tears:"Moved",wow:"Mind blown"};
  const colors={heart:"#ff889e",fire:"#ffb367",tears:"#71ebeb",wow:"#ccadff"};
  const dialog=$("roomDialog"),tray=$("reactions"),rail=$("momentRail");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let stream,airing="",moments=[],lastRail="",lastEvent=0;
  const seen=new Set(),ownActions=new Map();
  const reactionHistory=180;
  function flag(code){
    return /^[A-Z]{2}$/.test(code)?String.fromCodePoint(...Array.from(code,c=>127397+c.charCodeAt(0))):"";
  }
  function setupPlaces(){
    const select=$("country");
    select.add(new Option("Off",""));
    const codes="AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW".split(" ");
    const names=Intl.DisplayNames && new Intl.DisplayNames(navigator.language,{type:"region"});
    for(const [name,code] of codes.map(c=>[names?.of(c)||c,c]).sort(([a],[b])=>a.localeCompare(b)))
      select.add(new Option(flag(code)+" "+name,code));
    select.value=LS.get("country","");
    select.onchange=()=>{LS.set("country",select.value);fetchState();};
  }
  function showRoom(){
    if(!$("country").options.length)setupPlaces();
    dialog.showModal();
    dialog.scrollTop=0;
    refreshDialog();
  }
  function refreshDialog(){
    if(!dialog.open)return;
    const a=state.audience||{},current=currentTrack();
    $("roomTitle").textContent=mode==="live"?"Listening together":"Private replay";
    $("places").textContent=mode==="live"?[(a.listeners||0)+" listening",...(a.countries||[]).map(c=>flag(c.code)+" "+c.count)].join("  ·  "):"Everyone else stays live.";
    $("countryLabel").hidden=$("countryNote").hidden=mode!=="live";
    const list=$("momentsList");
    const sig=JSON.stringify([current?.id,moments]);
    if(list.dataset.sig===sig)return;
    list.dataset.sig=sig;
    const total=moments.reduce((n,m)=>n+m.count,0);
    $("momentsTitle").textContent=total?total+" reaction"+(total===1?"":"s")+" · replay privately":"No reactions yet";
    list.replaceChildren();
    if(!total)list.textContent=mode==="live"?"Tap the smile beside the request box to leave one at the moment you hear it.":"Reactions appear here when people hear this song live.";
    for(const m of moments){
      const b=document.createElement("button");
      b.textContent=mmss(m.second)+"　"+icons[m.kind]+"　"+labels[m.kind]+(m.count>1?" × "+m.count:"");
      b.onclick=()=>{dialog.close();window.jamLibrary?.stop();window.jamReplay(current,Math.max(0,m.second-3));};
      list.append(b);
    }
  }
  function drawRail(){
    const duration=currentTrack()?.durationSec;
    rail.hidden=!duration||!moments.length;
    const sig=JSON.stringify([duration,moments]);
    if(sig===lastRail)return;
    lastRail=sig;
    rail.replaceChildren();
    if(!rail.hidden){
      const bins=new Map();
      for(const m of moments){
        const x=Math.min(99,Math.round(m.second/duration*100));
        const prev=bins.get(x);
        if(!prev||prev.count<m.count)bins.set(x,m);
      }
      for(const [x,m] of bins){
        const dot=document.createElement("span");
        dot.style.left=x+"%"; dot.style.background=colors[m.kind];
        dot.style.height=Math.min(15,6+2*m.count)+"px";
        rail.append(dot);
      }
    }
    refreshDialog();
  }
  function receive(e,ownReply=false){
    if(!icons[e.kind] || mode!=="live" || e.id!==state?.current?.id || e.startedAt!==state.current.startedAt)return;
    const key=[e.seq,e.second,e.kind].join("/");
    if(seen.has(key))return;
    seen.add(key);
    if(seen.size>reactionHistory)seen.delete(seen.values().next().value);
    const m=moments.find(m=>m.second===e.second && m.kind===e.kind);
    if(m)m.count++;
    else moments.push({second:e.second,kind:e.kind,count:1});
    drawRail();
    const local=ownActions.get(e.clientAction);
    if(local && e.id===local.id && e.startedAt===local.startedAt && e.kind===local.kind)local.confirm();
    else if(!ownReply)floatReaction(e);
  }
  let replaySecond=-1;
  audio.addEventListener("timeupdate",()=>{
    if(mode==="live" || audio.paused || audio.seeking)return;
    const second=Math.floor(audio.currentTime);
    if(second===replaySecond)return;
    replaySecond=second;
    for(const m of moments)if(m.second===second)floatReaction(m);
  });
  function floatReaction(e,immediate=false){
    if(!immediate) {
      const now=performance.now();
      if(now-lastEvent<170 && !e.group)return;
      lastEvent=now;
    }
    const spark=document.createElement("span");
    spark.textContent=icons[e.kind]+flag(e.country);
    spark.style.setProperty("--drift",(Math.random()*65-46)+"px");
    if(e.group)spark.classList.add("together");
    $("rising").append(spark);
    setTimeout(()=>spark.remove(),2600);
    if(!immediate)chorus(e);
    return spark;
  }
  function chorus(e){
    if(!reduced.matches)window.dispatchEvent(new CustomEvent("jam:chorus",{detail:e}));
  }
  function withdraw(spark){
    // Fade only its opacity. The original rise keeps its position and speed.
    spark.animate?.([{opacity:getComputedStyle(spark).opacity},{opacity:0}],{duration:150,fill:"forwards"});
    setTimeout(()=>spark.remove(),150);
  }
  function closeTray(){tray.hidden=true;$("reactNow").setAttribute("aria-expanded","false");}
  for(const [kind,symbol] of Object.entries(icons)){
    const b=document.createElement("button");
    b.textContent=symbol;b.setAttribute("aria-label",labels[kind]);
    b.onclick=async e=>{
      closeTray();
      if(mode!=="live" || !state?.current) {jamToast("Join live to react to this song");return;}
      const {id,startedAt}=state.current;
      let clientAction;
      try {
        const random=window.crypto?.getRandomValues(new Uint8Array(16));
        if(random) clientAction=Array.from(random,b=>b.toString(16).padStart(2,"0")).join("");
      } catch { /* On a restricted page the POST still de-duplicates its own response. */ }
      const spark=floatReaction({kind},true);
      const fromKey=e?.detail===0;
      const pointer=fromKey?"key":(["touch","pen","mouse"].includes(e?.pointerType)?e.pointerType:"mouse");
      const emit=(kind,ok)=>window.dispatchEvent(new CustomEvent("jam:act",{detail:{kind,
        weight:window.jamAnswer?.weightFor?.(kind)??0,ok,pointer,
        x:fromKey?null:e?.clientX??null,y:fromKey?null:e?.clientY??null}}));
      let answered=false;
      const confirm=()=>{if(!answered){answered=true;chorus({kind});emit("react",true);}};
      const refuse=message=>{if(!answered){answered=true;withdraw(spark);emit("refuse",false);jamToast(message);}};
      if(clientAction) {
        ownActions.set(clientAction,{id,startedAt,kind,confirm});
        if(ownActions.size>reactionHistory)ownActions.delete(ownActions.keys().next().value);
      }
      emit("press",true);
      try{
        const r=await fetch("/api/reactions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({listener,id,startedAt,kind,clientAction})});
        if(!r.ok){refuse(r.status===429?"Give it a beat":"Join live to react to this song");return;}
        receive(await r.json(),true);
        confirm();
      }catch{refuse("Couldn’t confirm that reaction.");}
    };
    tray.append(b);
  }
  $("reactNow").onclick=()=>{
    if(!tray.hidden)return closeTray();
    tray.hidden=false;$("reactNow").setAttribute("aria-expanded","true");
  };
  document.addEventListener("pointerdown",e=>{if(!tray.contains(e.target)&&!$("reactNow").contains(e.target))closeTray();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeTray();});
  $("roomCount").onclick=rail.onclick=showRoom;
  $("closeRoom").onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog) {
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }};
  $("nudge").onsubmit=async e=>{
    e.preventDefault();
    const input=$("nudgeText"),text=input.value.trim();
    if(!text || retunePending)return;
    retunePending=true;
    const button=$("nudge").querySelector("button");
    button.disabled=true;
    input.blur();
    try{
      if(await tuneStation(text)){
        if(input.value.trim()===text)input.value="";
        jamToast("Request sent · the current song keeps playing");
      }else jamToast("Couldn’t send your request. Try again.");
    }finally{retunePending=false;button.disabled=false;}
  };
  function disconnect(){stream?.close();stream=null;}
  window.addEventListener("pagehide",disconnect);
  function render(st){
    if(!joined)return;
    const live=mode==="live",cur=currentTrack(),a=st.audience||{};
    $("crowdBar").hidden=!cur || !live;
    const count=$("roomCount");
    count.hidden=!cur;
    const flags=(a.countries||[]).slice(0,3).map(c=>flag(c.code)).join("");
    count.textContent=live?(a.listeners||0)+" listening "+flags:"Song reactions";
    const key=live?"air/"+cur?.id+"/"+cur?.startedAt:"replay/"+cur?.id;
    if(key!==airing){
      airing=key;replaySecond=-1;seen.clear();moments=[];closeTray();
      if(!live && cur)fetch("/api/moments/"+cur.id).then(r=>r.json()).then(data=>{
        if(airing===key){moments=data.moments||[];drawRail();}
      }).catch(()=>{});
    }
    if(live){
      moments=(a.moments||[]).map(m=>({...m}));
    }
    drawRail();refreshDialog();
    const connected=live && wantsAudio && !audio.muted && !slept;
    $("reactNow").disabled=!connected;
    if(!connected)disconnect();
    else if(!stream && window.EventSource){
      stream=new EventSource("/api/room");
      stream.addEventListener("reaction",e=>receive(JSON.parse(e.data)));
    }
  }
  window.jamCrowd={render};
  if(state)render(state);
})();
