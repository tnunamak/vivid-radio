// Play reads one validated recording from the existing world. The rig's
// object is stable through station polls and changes on each new airing.
async function asset(url, type, signal) {
  const response = await fetch(url, {mode:"same-origin", redirect:"error", signal})
  if (!response.ok || !response.headers.get("content-type")?.startsWith(type)) throw Error(url)
  return response.text()
}

export function createRadioSession(player, host, rig) {
  const {$, audio, jamToast} = player
  let game, selected
  const getRecording = () => selected && rig.relayScore() === selected ? selected : null
  const inWater = () => !!getRecording() && rig.relayReady()
  const unobstructed = () => $("console").hidden && $("sheet").hidden && !$("moment").open
  const canEnter = () => player.joined && !audio.paused && !audio.muted && !audio.seeking &&
    !document.hidden && unobstructed() && !document.querySelector("dialog[open]")

  async function prepare(signal) {
    const [{createGame}, model, {heardDelay}, html, css, radio] = await Promise.all([
      import("session/game.mjs"), import("/api/direction-v1/relay.mjs"), import("/api/direction-v1/heard.mjs"),
      asset("/session/game.html", "text/html", signal), asset("/session/game.css", "text/css", signal),
      asset("/radio-host.css", "text/css", signal)
    ])
    if (signal.aborted || !getRecording()) return
    if (!await rig.enableRelay(model) || !rig.relayReady()) throw Error("No physical school")
    if (signal.aborted || !getRecording()) return
    const root = document.createElement("div")
    root.id = "radioGame"
    root.innerHTML = html
    const style = document.createElement("style")
    style.textContent = css + "\n" + radio
    root.append(style)
    document.querySelector(".shell").append(root)
    try {
      game = createGame({$, audio, getRecording, model, heardDelay, inWater, getRig:()=>rig,
        context:()=>player.audioContext, announce:jamToast})
      Object.assign(host.relay, game.host)
    } catch (error) {
      root.remove()
      throw error
    }
  }

  return async function enter(recording) {
    if (!canEnter() || rig.relayScore() !== recording) return
    const lifetime = new AbortController()
    const {signal} = lifetime
    selected = recording
    function leave() {
      lifetime.abort()
      selected = null
      delete host.beforeDraw
      if (game?.active()) game.leave()
    }
    function listen() {
      leave()
      $("playAlong").focus({preventScroll:true})
    }
    function check() {
      if (!getRecording() || !unobstructed()) leave()
    }
    for (const event of ["emptied","pause","ended","webkitcurrentplaybacktargetiswirelesschanged"])
      audio.addEventListener(event, leave, {signal})
    $("abyss").addEventListener("webglcontextlost", leave, {signal})
    window.addEventListener("pagehide", leave, {signal})
    window.addEventListener("jam:station-state", check, {signal})
    window.addEventListener("click", check, {signal})
    window.addEventListener("keydown", event => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) listen()
    }, {signal})
    audio.addEventListener("seeking", () => game?.active() ? game.reset() : leave(), {signal})
    document.addEventListener("visibilitychange", () => {
      if (!game?.active() || !getRecording()) leave()
      else if (!document.hidden) game.reset()
    }, {signal})

    try {
      if (!game) await prepare(signal)
      if (signal.aborted) return
      if (!canEnter() || !inWater() || !game.enter()) return leave()
      $("leaveGame").addEventListener("click", listen, {signal})
      $("leaveGame").focus({preventScroll:true})
      // The world advances the school on heard media time before this hook.
      host.beforeDraw = () => {
        if (!inWater() || !game.active()) return leave()
        try { game.frame(performance.now()) }
        catch { leave(); jamToast("Play along stopped. The music will keep going.") }
      }
    } catch (error) {
      if (signal.aborted) return
      leave()
      throw error
    }
  }
}
