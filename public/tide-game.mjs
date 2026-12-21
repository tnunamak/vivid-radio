import {createTideRound} from "./tide-round.mjs?v=84";
import {drawTide} from "./tide-art.mjs?v=84";
import {bindTideHand} from "./tide-hand.mjs?v=84";
import {drawReserve, describeReserve} from "./tide-reserve.mjs?v=84";
import {cycleStar, describeAim} from "./tide-aim.mjs?v=84";
import {poolFor} from "./tide-log.mjs?v=84";
import {tideSpecimen,tideTraits} from "./tide-specimen.mjs?v=84";
import {TIDE_POOL} from "./tide-pool.mjs?v=84";

const shots = n => n+" shot"+(n===1?"":"s");
const star = '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="m12 1 3.2 7.2 7.8.9-5.8 5.3 1.6 7.5-6.8-3.8-6.8 3.8 1.6-7.5L1 9.1l7.8-.9Z"/></svg>';
const turn = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/></svg>';
const shell = `
  <header>
    <button data-leave><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg>Listen</button>
    <button data-school hidden aria-expanded="false" aria-controls="tide-school">Your school</button>
    <button data-help aria-expanded="false" aria-controls="tide-guide" aria-label="How to play">?</button>
  </header>
  <main>
    <div class="tide-heading">
      <div class="tide-eyebrow" data-name id="tide-name"></div>
      <h2 data-title></h2>
      <div class="tide-status">
        <span class="tide-stars">${star}<span data-stars></span></span>
        <span class="tide-count" data-count></span>
        <canvas data-reserve width="312" height="36" aria-hidden="true"></canvas>
      </div>
    </div>
    <div class="tide-cup">
      <canvas tabindex="0" id="tide-water" role="application" aria-label="Aim a jellyfish" aria-describedby="tide-tip tide-keys"></canvas>
      <div data-freed hidden aria-hidden="true"></div>
    </div>
    <div class="tide-bottom">
      <div id="tide-tip"></div>
      <span id="tide-speech" role="status" aria-atomic="true"></span>
      <div class="tide-buttons">
        <button data-retry>${turn}<span>Retry</span></button>
        <button data-extra hidden aria-label="Retry with 25% more glow">+25% glow</button>
        <button class="primary" data-next hidden>Next pool</button>
      </div>
    </div>
  </main>
  <footer>
    <button data-music><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor"/></svg><span></span></button>
    <small data-save></small>
  </footer>
  <section id="tide-school" hidden aria-labelledby="tide-journal-title">
    <div class="tide-school-bar">
      <h2 id="tide-journal-title">Your school</h2>
      <button data-close-school aria-label="Close your school">Close</button>
    </div>
    <p data-history></p>
    <button data-current class="primary"></button>
    <ol data-list></ol>
  </section>
  <section id="tide-guide" hidden aria-label="How to play">
    <h2>Free the jelly</h2>
    <p>Swim through every gold star before your glow runs out. You can take as long as you like to aim.</p>
    <p>Tap a star to swim toward it. For more control, press anywhere in the pool and pull <b>away</b> from your target. Long pulls go farther. Short pulls save glow. Release to swim.</p>
    <p>The dots show the first part of your path. Rings mark the stars you’ll catch along it. Bounce off the rim or pink flowers to collect several stars in one go. Swirls bend your path.</p>
    <p>Out of glow? You can retry with 25% more. The jelly still joins your school. A regular finish always takes priority in your records.</p>
    <p id="tide-keys">Use [ and ] to aim at a star, or the arrow keys to pick a direction. Hold Shift with left or right to turn a little, up or down to change power. Press Enter to shoot.</p>
    <p data-memory></p>
    <button class="primary" data-resume>Back to pool</button>
  </section>`;

export function createTideGame({book,transport,audioAction,motion,toggle,song,pulse,onLeave}) {
  const dialog = document.createElement("dialog");
  dialog.id = "tidepool";
  dialog.setAttribute("aria-labelledby","tide-name");
  dialog.innerHTML = shell;
  const get = s => dialog.querySelector(s);
  const canvas = get("#tide-water"), ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No drawing surface");
  const guide = get("#tide-guide"), tip=get("#tide-tip"), reset=get("[data-retry]");
  const shelf=get("#tide-school"), school=get("[data-school]"), freed=get("[data-freed]");
  const music=get("[data-music]"), advance=get("[data-next]"), help=get("[data-help]");
  const reserve = get("[data-reserve]"), meter = reserve.getContext("2d");
  let pointed, traits;
  const round = createTideRound(book);
  let view, plan, charge=0, pointer, frameId=0, prev, time=0, wonAt=0;
  let hits=[], lastChain=0, active=false, size=0;
  const hand = bindTideHand(canvas,{
    player:()=>view.position,
    target(dir) {
      return pointed = cycleStar(view,pointed?.id,dir);
    },
    ready:()=>active && guide.hidden && shelf.hidden && view.phase==="aim",
    aim(shot) {
      plan=round.preview(shot);
      charge=plan?.power??0;
      if(!shot || shot.pointer!=="key") pointed=null;
      if (shot) pointer=shot.pointer;
      describe();
      render();
    },
    launch(shot) {
      if (!round.launch(shot)) return show(round.snapshot());
      pointer=shot.pointer;
      hits=[];
      lastChain=0;
      window.emitSeaAct?.(window,"tap",.58,shot);
      show(round.snapshot());
    }
  });
  function describe() {
    const {phase,index,chain,result,longest,won,strokes} = view;
    const left = result.total-result.captured;
    const remaining = view.remaining/view.limit, cost=(plan?.cost??0)/view.limit;
    const glow = Math.round((remaining-cost)*100);
    get("[data-count]").textContent = view.won ? shots(strokes) : (plan ? "Glow "+Math.round(remaining*100)+" → "+glow+"%" : glow+"% glow");
    reserve.hidden=!!view.won;
    if (meter && !reserve.hidden) {
      meter.clearRect(0,0,reserve.width,reserve.height);
      drawReserve(meter,{width:reserve.width,height:reserve.height,remaining,cost,reduced:motion.matches});
    }
    const status = text => {
      if (tip.textContent!==text) tip.textContent=text;
      const line = (plan && pointer==="key"
        ? [pointed?.label,describeAim(view,plan),text] : [text,left+(left===1?" star left.":" stars left.")]).filter(Boolean);
      if(!won) line.push(describeReserve({remaining,cost}));
      const speech = get("#tide-speech"), say=line.join(" ");
      if (speech.textContent!==say) speech.textContent=say;
    };
    if (phase==="won") {
      const news = view.extra ? "Freed with extra glow." : won.first ? "A jelly joins you outside." :
        "Best here · "+shots(won.best?.shots??strokes);
      return status(news+"  Longest chain · "+longest);
    }
    if (phase==="spent" && view.practice) return status("Replay this pool or continue with your school.");
    if (phase==="spent") return status(left+" star"+(left===1?"":"s")+" left. Retry with regular or extra glow.");
    if (plan) return status((plan.cost===view.remaining?"Last shot":"Power "+Math.round(charge*100)+"%")+"  ·  "+
      (pointer==="key"?"Enter to shoot":"Release to swim"));
    if (phase==="glide" && chain) return status(chain===1?"One star!":chain+" stars in one shot!");
    if (pointer==="key") return status("[ ] to aim at stars · Enter to shoot");
    if (!strokes && !index) return status("Tap a gold star to send the jelly toward it.");
    if (phase==="aim" && view.remaining<73) return status("Low glow. Short pulls save it.");
    if (phase==="aim" && !index && !chain) return status("Tap a star to try again. A short pull saves glow.");
    if (!index && left>1) return status("Hold to see your path. Pull back for more power.");
    if (index===1 && !strokes) return status("Bounce off the rim or the pink flower. Hold to aim.");
    if (view.currents.length && !strokes) return status("Swirls bend your path. Aim for a chain.");
    if (chain>=2) return status(chain+" in one! "+(left===1?"One to go.":"Line up the next shot."));
    if (phase==="aim" && !chain && strokes) return status("Missed. Pull back to see where you’ll go.");
    if (left===1) return status("One star to go.");
    return status("Long pulls go farther. Short pulls save glow.");
  }
  function show(s) {
    if (view?.seed!==s.seed || !traits) traits=tideTraits(s.seed);
    view=s;
    const won=s.phase==="won", spent=s.phase==="spent";
    dialog.dataset.phase=s.phase;
    get("[data-name]").textContent=(s.practice?"Replay · Pool ":"Tidepool ")+(s.index+1)+(s.extra?" · Extra glow":"");
    school.hidden=!s.recent.length;
    freed.hidden=!won;
    if (won) {
      // Follow the last impact into a full-size portrait of this swimmer.
      freed.style.setProperty("--catch-x",s.position.x*46+"%");
      freed.style.setProperty("--catch-y",-s.position.y*46+"%");
      freed.innerHTML=tideSpecimen(s.seed);
    }
    get("[data-title]").textContent=won?"Jelly freed!":spent?"Out of glow":"Gather the stars";
    get("[data-stars]").textContent=s.result.captured+" / "+s.result.total;
    get("[data-save]").textContent=!s.stored?"This visit only":s.next?s.next+" freed":"";
    reset.hidden=!s.strokes;
    reset.classList.toggle("primary",spent);
    get("[data-extra]").hidden = !spent || s.practice;
    get("[data-retry] span").textContent=spent?"Try again":won?"Replay":"Retry";
    advance.hidden=!won;
    if (won) advance.textContent=s.practice?"Pool "+(s.next+1):"Next pool";
    describe();
    if (spent || won) {
      wonAt=time;
      if (document.activeElement===canvas) (won?advance:reset).focus({preventScroll:true});
    }
    render();
  }
  function render() {
    if (!active || !size || !view || !guide.hidden || !shelf.hidden) return;
    const s=view, {captured,total}=s.result, reduced=motion.matches, won=s.phase==="won";
    drawTide(ctx,{
      size, time, seed:s.seed, reduced, won, chain:s.chain,
      release:reduced?1:Math.min(1,(time-wonAt)/1.4),
      pulse:reduced?0:pulse(), progress:captured/total, power:charge,
      player:won ? null : {...s.position,traits,r:TIDE_POOL.jellyRadius,vx:s.velocity.x,vy:s.velocity.y},
      lights:s.plankton.filter(p=>!p.taken).map(p=>({...p,r:.066})),
      bumpers:s.bumpers.map(b=>({...b,r:b.radius})), currents:s.currents,
      trail:reduced?[]:s.trail,hits:hits.map(h=>({...h,age:time-h.at})),
      preview:plan?.points, captures:plan?.captures
    });
  }
  function resize() {
    if (!active) return;
    const side=canvas.getBoundingClientRect().width;
    if (!side) return;
    const pixels=Math.min(1500,Math.round(side*Math.min(2.5,devicePixelRatio||1)));
    if (size===side && canvas.width===pixels) return;
    hand.cancel();
    size=side;
    canvas.width=canvas.height=pixels;
    ctx.setTransform(pixels/side,0,0,pixels/side,0,0);
    render();
  }
  const bounds=new ResizeObserver(resize);
  function songLabel() {
    const title=song()||"Jellyfish Jam";
    if (music.lastElementChild.textContent!==title) music.lastElementChild.textContent=title;
    // The main station mutes the live stream. A replay pauses instead.
    // Never change a receiver's state from a local game.
    const label=audioAction();
    music.hidden=!label;
    if (!label || music.getAttribute("aria-label")===label) return;
    music.setAttribute("aria-label",label);
    music.title=label;
    const speaker="M3 9h4l5-4v14l-5-4H3Z";
    const commands={
      Play:"M7 4l13 8-13 8Z", Pause:"M6 5h4v14H6zm8 0h4v14h-4z",
      Mute:speaker+"M15 8q4 4 0 8m3-11q7 7 0 14",
      Unmute:speaker+"M16 9l6 6m0-6-6 6"
    };
    const path=music.querySelector("path");
    path.setAttribute("d",commands[label]);
    path.setAttribute("fill",label.endsWith("mute")||label==="Mute"?"none":"currentColor");
    path.setAttribute("stroke-width","1.75");
  }
  // Mute/volume changes do not necessarily change the playback session.
  const transportChanges = new MutationObserver(songLabel);
  function animate(now) {
    frameId=0;
    if (!active || document.hidden) return;
    const dt=prev==null?0:Math.min(.12,(now-prev)/1000);
    prev=now;
    if (guide.hidden && shelf.hidden) {
      time+=dt;
      hits=hits.filter(h=>time-h.at<.4);
      if (view.phase==="glide") {
        const events=round.advance(dt,motion.matches);
        const s=round.snapshot();
        for (const e of events) {
          if (e.type==="capture") {
            hits.push({...s.plankton[e.id],at:time});
            window.emitSeaAct?.(window,"contact",Math.min(1,.5+.14*lastChain++),{pointer});
          }
        }
        if (s.phase!=="glide" || view.chain!==s.chain) show(s);
        else { view=s; render(); }
      } else if (!motion.matches) render();
    }
    frameId=requestAnimationFrame(animate);
  }
  function visibility() {
    cancelAnimationFrame(frameId);
    prev=null;
    if (active && !document.hidden) frameId=requestAnimationFrame(animate);
  }
  function focus() { canvas.focus({preventScroll:true}); }
  function schoolView(on) {
    hand.cancel();
    shelf.hidden=!on;
    school.setAttribute("aria-expanded",String(on));
    get("main").inert=on;
    if (!on) { render(); focus(); return; }
    guide.hidden=true;
    help.setAttribute("aria-expanded","false");
    const {next,recent,stored}=book.read();
    get("[data-history]").textContent = next+" freed. "+(next===1?"It swims with you outside. ":next<=3?"They swim with you outside. ":"Your latest three swim with you outside. ")+
      (next>recent.length?"Your last "+recent.length+" pools are here. ":"")+
      (stored?"Replay a pool without losing your place.":"Progress lasts for this visit.");
    get("[data-current]").textContent=(view.practice||view.won?"Continue to pool ":"Back to pool ")+(next+1);
    const list=get("[data-list]");
    list.replaceChildren();
    for(const best of recent){
      const li=document.createElement("li"), row=document.createElement("button");
      row.dataset.replay=best.index;
      row.innerHTML=tideSpecimen(poolFor(best.index).seed)+"<span><b></b><small></small></span>";
      row.querySelector("b").textContent="Replay pool "+(best.index+1);
      row.querySelector("small").textContent=(best.extra?"Extra glow · ":"Best · ")+shots(best.shots)+" · Chain of "+best.chain;
      row.onclick=()=>{ schoolView(false); restart(false,best.index); };
      li.append(row);
      list.append(li);
    }
    shelf.scrollTop=0;
    get("[data-current]").focus({preventScroll:true});
  }
  function explain(on) {
    hand.cancel();
    shelf.hidden=true;
    school.setAttribute("aria-expanded","false");
    guide.hidden=!on;
    help.setAttribute("aria-expanded",String(on));
    get("main").inert=on;
    if (on) {
      get("[data-memory]").textContent=view.stored
        ? "You can leave at any time. This browser remembers your shots."
        : "This browser can’t save your progress. You can still play.";
      get("[data-resume]").focus({preventScroll:true});
    } else { render(); focus(); }
  }
  function restart(next,index,extra=false) {
    hand.cancel(); hits=[]; charge=lastChain=0; plan=pointed=null;
    pointer=null;
    show(index!=null ? round.start(index) : next ? round.next() : round.retry(extra));
    if(view.phase==="aim") focus();
  }
  function leave() {
    if (!active) return;
    active=false;
    hand.cancel(); bounds.disconnect(); transportChanges.disconnect();
    cancelAnimationFrame(frameId);
    document.removeEventListener("visibilitychange",visibility);
    window.removeEventListener("jam:playback",songLabel);
    dialog.close();
    dialog.remove();
    onLeave();
  }
  music.onclick=()=>{ toggle(); songLabel(); };
  help.onclick=()=>explain(guide.hidden);
  school.onclick=()=>schoolView(shelf.hidden);
  get("[data-close-school]").onclick=()=>schoolView(false);
  get("[data-current]").onclick=()=>{
    schoolView(false);
    if (view.practice || view.won) restart(true);
  };
  get("[data-resume]").onclick=()=>explain(false);
  get("[data-leave]").onclick=leave;
  dialog.oncancel=event=>{
    event.preventDefault();
    if (!shelf.hidden) schoolView(false);
    else if (!guide.hidden) explain(false);
    else leave();
  };
  advance.onclick=()=>restart(true);
  reset.onclick=()=>restart(false);
  get("[data-extra]").onclick=()=>restart(false,null,true);
  canvas.addEventListener("keydown",e=>{
    if (e.key.startsWith("Arrow")) {pointer="key";pointed=null;describe();}
  });
  function open() {
    if (active) return;
    const first=round.start();
    active=true; time=0; prev=null; hits=[]; lastChain=0; pointer=null; charge=0; plan=null;
    document.body.append(dialog);
    try {
      dialog.showModal();
      shelf.hidden=guide.hidden=true;
      school.setAttribute("aria-expanded","false");
      help.setAttribute("aria-expanded","false");
      get("main").inert=false;
      show(first);
      bounds.observe(canvas); resize(); songLabel();
      transportChanges.observe(transport,{attributes:true,attributeFilter:["aria-label"]});
      document.addEventListener("visibilitychange",visibility);
      window.addEventListener("jam:playback",songLabel);
      visibility();
      if (view.phase==="spent") reset.focus(); else if(view.phase==="won")advance.focus(); else focus();
    } catch (error) { leave(); throw error; }
  }
  return {open,leave,snapshot:() => structuredClone({...view,preview:plan?.points??[],power:charge})};
}
