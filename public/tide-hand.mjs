// The host sets touch-action:none and makes the canvas focusable. The
// handler owns hints and capture, not the canvas, game clock or turn state.
const RIM=.46, TAP_POWER=.64, FULL_PULL=.47, MIN_POWER=.035;
const HEADINGS={ArrowRight:0,ArrowUp:Math.PI/2,ArrowLeft:Math.PI,ArrowDown:-Math.PI/2};
const pointerKinds=new Set(["touch","mouse","pen"]);
const finite=Number.isFinite;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

export function bindTideHand(canvas,{player,aim,launch,ready,target}) {
  const win=canvas.ownerDocument?.defaultView, doc=canvas.ownerDocument;
  let stroke=null, keyShot=null, keyRect=null, off=false, revision=0, blockedDown=null;
  let heading=0, strength=TAP_POWER, fireHeld=null;
  const playable=()=>!off && doc?.visibilityState!=="hidden" && ready();
  function bounds(){
    const {left,top,width,height}=canvas.getBoundingClientRect();
    return finite(left)&&finite(top)&&finite(width)&&finite(height)&&width>0&&height>0
      ? {left,top,width,height,r:RIM*Math.min(width,height)} : null;
  }
  function matches(a,b){
    return a&&b&&Math.abs(a.left-b.left)<.25&&Math.abs(a.top-b.top)<.25
      &&Math.abs(a.width-b.width)<.25&&Math.abs(a.height-b.height)<.25;
  }
  function detach(){
    const s=stroke;
    stroke=null; keyShot=null; keyRect=null;
    if(!s) return;
    win?.removeEventListener("pointerdown",otherDown,true);
    try {
      if(canvas.hasPointerCapture(s.id)) canvas.releasePointerCapture(s.id);
    } catch { /* The browser may already have retired the pointer. */ }
  }
  function cancel(){
    const had=!!(stroke||keyShot);
    revision++;
    detach();
    if(had) aim(null);
  }
  function commit(shot){
    const stamp=++revision;
    detach();
    aim(null);
    if(shot&&playable()&&revision===stamp) launch(shot);
  }
  function otherDown(e){
    if(stroke && e.pointerId!==stroke.id){blockedDown=e;cancel();}
  }
  function tap(s) {
    const p=player();
    if(!p||!finite(p.x)||!finite(p.y)) return null;
    const x=(s.x-s.rect.left-s.rect.width/2)/s.rect.r-p.x;
    const y=(s.rect.top+s.rect.height/2-s.y)/s.rect.r-p.y;
    const d=Math.hypot(x,y);
    if(d<Math.max(.10,7/s.rect.r)||!finite(d)) return null;
    return {x:x/d,y:y/d,power:TAP_POWER,pointer:s.type};
  }
  function sample(s,e){
    const dx=s.x-e.clientX, dy=e.clientY-s.y;
    const d=Math.hypot(dx,dy)/s.rect.r;
    const dead=Math.max(.046,(s.type==="touch"?8:4)/s.rect.r);
    if(d>=dead) s.pulled=true;
    if(!s.pulled) return s.tap;
    if(d<=dead) return null;
    const dPx=Math.hypot(dx,dy);
    const u=clamp((d-dead)/(Math.max(FULL_PULL,dead+.12)-dead),0,1);
    const power=u*u*(3-2*u);
    return power>=MIN_POWER ? {x:dx/dPx,y:dy/dPx,power,pointer:s.type} : null;
  }
  const coordinates=e=>finite(e.clientX)&&finite(e.clientY);
  function down(e){
    if(blockedDown===e){blockedDown=null;return;}
    blockedDown=null;
    if(stroke){if(stroke.id!==e.pointerId) cancel();return;}
    if(!playable()){cancel();return;}
    if(!coordinates(e)||!Number.isInteger(e.pointerId)||e.pointerId<0||e.button!==0||e.isPrimary===false||!pointerKinds.has(e.pointerType)) return;
    if(keyShot) cancel();
    if(!playable()) return;
    const rect=bounds();
    if(!rect) return;
    e.preventDefault();
    canvas.focus?.({preventScroll:true});
    if(!playable()||!matches(rect,bounds())) return;
    try {
      canvas.setPointerCapture(e.pointerId);
      if(!canvas.hasPointerCapture(e.pointerId)) return;
    } catch { return; } // No release outside the element without capture.
    const s={rect,id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,pulled:false,tap:null};
    stroke=s;
    win?.addEventListener("pointerdown",otherDown,true);
    s.tap=tap(s);
    if(stroke===s) aim(s.tap?{...s.tap}:null);
  }
  function drag(e,release){
    const s=stroke;
    if(!s||e.pointerId!==s.id) return;
    if(!playable()||!coordinates(e)||!matches(s.rect,bounds())||
      !canvas.hasPointerCapture(s.id)||
      (release ? e.button!==0 :
        s.type==="mouse"&&finite(e.buttons)&&(e.buttons&1)===0)){
      cancel(); return;
    }
    e.preventDefault();
    const shot=sample(s,e);
    if(release) commit(shot); else aim(shot===s.tap&&shot?{...shot}:shot);
  }
  const move=e=>drag(e,false), up=e=>drag(e,true);
  function lost(e){if(stroke?.id===e.pointerId) cancel();}
  function changed(){
    const rect=stroke?.rect??keyRect;
    if(rect&&!matches(rect,bounds())) cancel();
  }
  function visibility(){if(doc?.visibilityState==="hidden") cancel();}
  function consumeKey(e){e.preventDefault();e.stopPropagation();}
  function key(e){
    if(e.repeat&&e.key===fireHeld){consumeKey(e);return;}
    if(e.key==="Escape"){cancel();return;} // The parent may also leave the game.
    if(!playable()){cancel();return;}
    if(stroke||e.altKey||e.ctrlKey||e.metaKey) return;
    if(keyRect&&!matches(keyRect,bounds())){cancel();return;}
    const cycle=(e.key==="]"||e.key==="[") && target;
    if(Object.hasOwn(HEADINGS,e.key)||cycle){
      const rect=bounds();
      if(!rect) return;
      consumeKey(e);
      if(cycle){
        const star=target(e.key==="]"?1:-1);
        if(!star) return;
        heading=star.angle;
      }else if(!e.shiftKey) heading=HEADINGS[e.key];
      else if(e.key==="ArrowLeft") heading+=Math.PI/36;
      else if(e.key==="ArrowRight") heading-=Math.PI/36;
      else strength=clamp(strength+(e.key==="ArrowUp"?.05:-.05),.10,1);
      keyShot={x:Math.cos(heading),y:Math.sin(heading),power:strength,pointer:"key"};
      keyRect=rect;
      aim({...keyShot});
    }else if((e.key==="Enter"||e.key===" "||e.key==="Spacebar")&&keyShot){
      consumeKey(e);
      if(!e.repeat){fireHeld=e.key;commit(keyShot);}
    }
  }
  function keyup(e){if(e.key===fireHeld){fireHeld=null;consumeKey(e);}}
  function blur(){fireHeld=null;cancel();}
  const listeners=[
    ["pointerdown",down],["pointermove",move],["pointerup",up],
    ["pointercancel",lost],["lostpointercapture",lost],["blur",blur],["keydown",key],["keyup",keyup],
  ];
  for(const [type,fn] of listeners) canvas.addEventListener(type,fn);
  win?.addEventListener("blur",blur);
  win?.addEventListener("resize",cancel);
  doc?.addEventListener("visibilitychange",visibility);
  const observer=typeof win?.ResizeObserver==="function"?new win.ResizeObserver(changed):null;
  observer?.observe(canvas);
  function dispose(){
    if(off) return;
    off=true;
    observer?.disconnect();
    for(const [type,fn] of listeners) canvas.removeEventListener(type,fn);
    win?.removeEventListener("blur",blur);
    win?.removeEventListener("resize",cancel);
    doc?.removeEventListener("visibilitychange",visibility);
    blockedDown=null;
    cancel();
  }
  return {cancel,dispose};
}
