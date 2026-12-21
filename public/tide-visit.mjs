// Discover a pool on the current voyage. The station owns the music and
// its clock throughout. Opening the glass takes over input, never playback.
import {createTideSight} from "./tide-sight.mjs?v=84";
import {createTideGlass} from "./tide-glass.mjs?v=84";
import {createDrift} from "./tide-drift.mjs?v=84";
import {createTideFriends} from "./tide-friends.mjs?v=84";
import {createTideLog, poolFor} from "./tide-log.mjs?v=84";

const approachMs = 460;
function gameStyle(doc) {
  return new Promise((resolve,reject) => {
    const link = doc.createElement("link");
    link.rel = "stylesheet";
    link.href = "/tide-game.css?v=84";
    link.onload = resolve;
    link.onerror = () => { link.remove(); reject(new Error("Tidepool style unavailable")); };
    doc.head.append(link);
  });
}

export function createTideVisit(player,rig) {
  const {$,jamToast} = player;
  let storage;
  try { storage = window.localStorage; } catch { /* Private browsing. */ }
  const book = createTideLog(storage);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let state = book.read();
  let glass, friends, drift, active, approach, game, styles, sight;
  let cooling = 0, leaving, discovered = !!(state.next || state.active);
  const hint = document.createElement("button");
  hint.className = "tide-hint";
  hint.type = "button";
  hint.tabIndex = -1;
  hint.setAttribute("aria-label","Free the jelly in this tidepool");
  hint.onclick = e => visit({pointer:e.pointerType});
  hint.hidden = true;
  hint.textContent = "Free the jelly";
  document.body.append(hint);

  function loseWorld() {
    cancel();
    hint.hidden = true;
    sight?.dispose();
    friends?.dispose();
    glass?.dispose();
    friends = glass = drift = null;
    rig = null;
  }
  function plant() {
    if (!rig) return;
    const {seed} = poolFor(state.active?.index ?? state.next);
    const {THREE} = window;
    const fresh = createTideGlass(THREE,seed);
    const pearl = fresh.root.getObjectByName("swimming pearl");
    const school = createTideFriends(THREE,rig.scene,pearl,index => fresh.companion(poolFor(index).seed));
    school.sync(state.next);
    sight?.dispose();
    sight = discovered ? null : createTideSight(rig.renderer,pearl);
    friends?.dispose();
    glass?.dispose();
    friends = school;
    glass = fresh;
    drift = createDrift(THREE,rig.camera,seed);
    rig.scene.add(glass.root);
    glass.root.visible = false;
  }
  try { plant(); } catch { loseWorld(); }

  const clear = () => player.joined && !player.resting() && !document.hidden && $("console").hidden
    && $("sheet").hidden && !document.querySelector("dialog[open]");
  function wake() {
    window.dispatchEvent(new Event("jam:world-wake"));
  }
  function cancel() {
    if (!approach) return;
    approach = null;
    player.diving(false);
    wake();
  }
  window.addEventListener("keydown",event => { if (event.key === "Escape") cancel(); });
  document.addEventListener("visibilitychange",() => { if (document.hidden) cancel(); });
  function leave() {
    active = null;
    const before = state.next;
    state = book.read();
    if (drift && state.next > before) {
      friends.sync(state.next,drift.local);
      // Stay with the freed swimmer before a new pool comes into view.
      leaving = {time:null};
    }
    cooling = performance.now()+2000;
    wake();
  }
  async function visit(act = {}) {
    if (active || approach || !clear()) return;
    rig?.clearInput();
    const glide = !motion.matches && drift?.screen.visible && !leaving;
    const token = approach = {start:performance.now(),glide};
    hint.hidden = true;
    player.diving(true);
    window.emitSeaAct?.(window,"choose",.7,act);
    let timeout;
    try {
      styles ??= gameStyle(document).catch(e => { styles = null; throw e; });
      const [module] = await Promise.race([
        Promise.all([import("./tide-game.mjs?v=84"),styles,
          new Promise(resolve => setTimeout(resolve,glide ? approachMs : 0))]),
        new Promise((_,reject) => { timeout = setTimeout(reject,7000); }),
      ]);
      if (approach !== token || !clear()) return;
      game ??= module.createTideGame({
        book, motion, transport:$("playBtn"), audioAction:player.gameAudio,
        toggle:() => { if(player.gameAudio()) $("playBtn").click(); },
        song:() => player.currentTrack()?.title, pulse:() => rig?.tidePulse() ?? 0,
        onLeave:leave
      });
      game.open();
      active = game;
      discovered = true;
      sight?.dispose();
      sight = null;
    } catch {
      if (approach === token) jamToast("Couldn’t open the tidepool. If retrying fails, reopen the page.");
    } finally {
      clearTimeout(timeout);
      if (approach === token) cancel();
    }
  }

  function frame(pose) {
    if (!rig || active) return;
    const {camera} = rig;
    const {time,pulse,reduced} = pose;
    if (leaving) {
      leaving.time ??= time;
      if (reduced || time-leaving.time > 3) {
        leaving = null;
        plant();
      }
    }
    friends.update(time,{...pose,camera});
    if (leaving) { glass.root.visible = false; return; }
    const reached = drift.update(pose);
    const s = drift.screen;
    const focus = approach?.glide ? Math.min(1,(performance.now()-approach.start)/approachMs) : 0;
    if (reached && performance.now()>cooling && !approach) visit();
    glass.root.visible = s.visible || focus>0;
    glass.root.position.copy(drift.local);
    glass.root.quaternion.copy(camera.quaternion);
    glass.root.scale.setScalar(drift.scale);
    glass.update(time,focus,reduced ? 0 : pulse,Math.min(1,state.next/3));
    const show = !discovered && sight?.visible(performance.now()) && s.visible && !approach && (reduced || drift.age < 13)
      && s.y+s.r<pose.height*.57 && s.y>90 && s.x>65 && s.x<pose.width-65;
    if (hint.hidden===!!show) hint.hidden = !show;
    if (show) hint.style.transform = "translate3d("+Math.round(s.x)+"px,"+
      Math.round(s.y+s.r+7)+"px,0) translateX(-50%)";
    return focus ? drift.lens(focus) : camera;
  }
  function snapshot() {
    return {visible:!!glass?.root.visible,screen:drift && {...drift.screen},
      course:drift?.course.toArray(),distance:drift?.course.length(),
      approaching:!!approach,cleared:state.next,game:active?.snapshot()??null};
  }
  return {visit,loseWorld,snapshot,
    hit:(x,y) => !active && !leaving && !!drift?.hit(x,y),
    frame(pose) {
      // A broken optional encounter must never break the sea's draw loop.
      try { return frame(pose); } catch { loseWorld(); }
    },
    get playing() { return !!active; },
    get approaching() { return !!approach; }
  };
}
