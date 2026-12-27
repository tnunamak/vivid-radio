// Stops the game on this page and lets it go on, for the page around it. Each game page loads this in
// its head, as a plain script and not as a module, so it is there before anything is drawn. The game
// asks it for its pictures, its time and its sound and never knows. While it is stopped no picture is
// asked for, the clock stands, the sound is held and no finger or key arrives. So it goes on in the
// very tick where it was, and its recording is the same.
//
// A sign on the page that the page around has too says so: data-sign="again" or "sound". One that only
// this game has is a "more", and stands beside those with its title or its text as its words.
{
  const view = globalThis, quiet = () => {};
  const native = { ask: view.requestAnimationFrame.bind(view), drop: view.cancelAnimationFrame.bind(view), now: performance.now.bind(performance) };
  let stopped = false, breath = null, held = null, stood = 0, lost = 0, latest = 0, shown = 0, asked = 0, moving = [];
  const waits = new Map(), fingers = new Map(), keys = new Map(), voices = new Map();

  // The game's time is the real one without the time it stood. It never runs back.
  const time = real => latest = Math.max(latest, (stopped ? stood : real) - lost);
  performance.now = () => time(native.now());

  function ask(id) {
    const wait = waits.get(id); if (wait.real) return;
    // A picture that is drawn again while the game stands has the time of the last one, so no tick runs.
    wait.real = native.ask(at => { waits.delete(id); if (!stopped || !shown) shown = time(at); wait.f(shown); });
  }
  view.requestAnimationFrame = f => { waits.set(++asked, { f, real: 0 }); if (!stopped) ask(asked); return asked; };
  view.cancelAnimationFrame = id => { const wait = waits.get(id); waits.delete(id); if (wait?.real) native.drop(wait.real); };

  // A game may ask for its sound at any time, also while it is stopped. What it asked for last counts.
  const Voice = view.AudioContext ?? view.webkitAudioContext;
  if (Voice) view.AudioContext = class extends Voice {
    constructor(...a) { super(...a); voices.set(this, true); if (stopped) super.suspend().catch(quiet); }
    resume() { voices.set(this, true); return stopped ? Promise.resolve() : super.resume(); }
    suspend() { voices.set(this, false); return super.suspend(); }
    close() { voices.delete(this); return super.close(); }
    hold(on) { return on ? super.suspend() : super.resume(); }
  };

  const hear = (types, work) => { for (const type of types) view.addEventListener(type, e => { if (stopped) e.stopImmediatePropagation(); else work(e); }, true); };
  // After Resume the still picture stands for a breath. Whoever puts a finger down sooner is ready, and
  // the game gets that very touch.
  for (const type of ["pointerdown", "keydown"]) view.addEventListener(type, () => { if (breath !== null) wake(); }, true);
  hear(["pointerdown"], e => fingers.set(e.pointerId, e));
  hear(["pointermove"], e => { if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e); });
  hear(["pointerup", "pointercancel"], e => fingers.delete(e.pointerId));
  hear(["keydown"], e => keys.set(e.code, e));
  hear(["keyup"], e => keys.delete(e.code));
  // A page that comes into sight again is a new beginning for some games, and worth a tick to them.
  hear(["lostpointercapture", "blur", "focus", "visibilitychange"], quiet);

  // While it waits for the finger the page says so, and a game can hide what would say otherwise.
  const calls = on => document.documentElement.toggleAttribute("data-waits", on);
  view.still = {
    get stopped() { return stopped; },
    // Where the finger was that held the game as it was stopped. The game waits until one is down again.
    get held() { return held; },
    // Whether a finger is on the game that the game knows of.
    get down() { return fingers.size > 0; },
    stop() {
      clearTimeout(breath); breath = null; calls(false); if (stopped) return;
      const [finger] = fingers.values(); held = finger ? { x: finger.clientX, y: finger.clientY } : null;
      // The game sees every finger leave without a throw, for none will be there when it goes on.
      for (const { target, pointerId, pointerType, clientX, clientY } of [...fingers.values()]) target.dispatchEvent(new PointerEvent("pointercancel", { pointerId, pointerType, clientX, clientY, bubbles: true, isPrimary: true }));
      for (const { target, code, key } of [...keys.values()]) target.dispatchEvent(new KeyboardEvent("keyup", { code, key, bubbles: true }));
      fingers.clear(); keys.clear();
      stood = native.now(); stopped = true;
      for (const wait of waits.values()) if (wait.real) { native.drop(wait.real); wait.real = 0; }
      for (const voice of voices.keys()) voice.hold(true).catch(quiet);
      moving = (document.getAnimations?.() ?? []).filter(it => it.playState === "running"); for (const it of moving) it.pause();
    },
    // rest: how long the still picture stands before the game goes on, in milliseconds.
    go(rest = 0) {
      if (!stopped) return; clearTimeout(breath); breath = null; if (!rest) return wake();
      // A phone that was put away meanwhile gets its breath when it is back.
      const over = () => { if (document.hidden) breath = setTimeout(over, rest); else wake(); };
      breath = held ? 0 : setTimeout(over, rest); calls(!!held);
    },
  };
  function wake() {
    clearTimeout(breath); breath = held = null; calls(false);
    lost += native.now() - stood; stopped = false;
    for (const id of [...waits.keys()]) ask(id);
    for (const [voice, on] of voices) if (on) voice.hold(false).catch(quiet);
    for (const it of moving) if (it.playState === "paused") it.play(); moving = [];
    view.dispatchEvent(new Event("focus")); // Some games rest when the page around is touched, and wake at this.
  }
  // A turned phone clears the picture. It is drawn once more, at the same moment of the game.
  view.addEventListener("resize", () => { if (stopped) for (const id of [...waits.keys()]) ask(id); });

  if (parent !== view) document.head.append(Object.assign(document.createElement("style"), { textContent: "[data-sign]{visibility:hidden!important}" }));
}
