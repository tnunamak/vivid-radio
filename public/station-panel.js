// Connects personal stations to this page: the one player, and the Stations panel.
// What a station does lives in stations.js. Nothing here decides what plays.
(() => {
  "use strict";
  if (document.documentElement.hasAttribute("data-rehearsal") || !window.jamStations) return;
  const S = window.jamStations, list = $("stationList"), icon = body => '<svg viewBox="0 0 24 24" aria-hidden="true">' + body + "</svg>";
  const IDEAS = ["no vocals", "more energy", "calmer", "stranger"];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let editing = null, drawn = "", making = 0;

  const stations = window.jamStation = S.createController({
    client: S.createClient((url, options) => fetch(url, options)),
    queue: privateQueue,
    changed: draw,
    player: {
      now() {
        const track = joined && currentTrack();
        return track && (wantsAudio || mode === "archive") ? { track, live: mode === "live", position: mode === "archive" ? replayPosition() : audio.currentTime } : null;
      },
      take(entry, keep, position = 0) {
        if (!joined) { joined = true; $("tune").style.display = "none"; }
        failedInRow = 0;
        const same = keep && output() === audio && !remotePlayback() && !audio.paused && !audio.ended && !audio.error;
        if (same) keepSounding(entry);
        else playEntry(entry, keep && audio.readyState ? audio.currentTime : position);
      },
      listening: () => mode === "archive" && wantsAudio && !sleeping(),
      toLive() {
        if (!joined) { joined = true; $("tune").style.display = "none"; }
        goLive();
      },
      say: jamToast,
    },
  });
  for (const name of ["fromSong", "fromSongs", "fromWords", "play"]) {
    const run = stations[name];
    stations[name] = async (...args) => { wakeSound(); try { return await run(...args); } catch (error) { jamToast(error.message); } };
  }
  window.addEventListener("jam:playback", () => stations.moved());

  /* ------------------------------------------------ words */
  for (const form of [$("openingWords"), $("stationWords")]) {
    const input = form.querySelector("input"), go = form.querySelector("button");
    form.onsubmit = async event => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return input.focus();
      if (go.disabled) return;
      go.disabled = true;
      // A browser lets sound start only inside this tap, so the live station
      // plays until the answer arrives a moment later.
      if (!joined) $("tune").click();
      if (await stations.fromWords(text)) { input.value = ""; words(); input.blur(); }
      go.disabled = false;
    };
  }
  const typed = $("stationWords").querySelector("input");
  function words() { $("wordsMore").hidden = !typed.value.trim(); }
  typed.addEventListener("input", words);
  $("oneSong").onclick = async () => { if (typed.value.trim() && await stations.fromWords(typed.value, "song")) { typed.value = ""; words(); } };

  /* ------------------------------------------------ rows */
  function tint(id) { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360; return "linear-gradient(140deg,hsl(" + h + " 46% 38%),hsl(" + (h + 55) % 360 + " 52% 17%))"; }
  function art(id, cover, mark) {
    const box = el("span", "station-art"); box.style.background = tint(id); box.innerHTML = icon(mark);
    if (cover) { const img = el("img"); img.alt = ""; img.loading = "lazy"; img.src = cover; img.onerror = () => img.remove(); box.append(img); }
    return box;
  }
  const WAVES = '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M7.7 7.7a6 6 0 0 0 0 8.6m8.6 0a6 6 0 0 0 0-8.6M4.6 4.6a10.5 10.5 0 0 0 0 14.8m14.8 0a10.5 10.5 0 0 0 0-14.8"/>';
  const NOTE = '<path d="M9 18V5l10-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>';
  function row({ id, cover, mark = WAVES, name, status, playing, onplay, fresh }) {
    const li = el("li"), line = el("div", "station-row"), play = el("button", "station-play"), text = el("span");
    play.type = "button"; text.append(el("b", "", name), el("small", "", status));
    play.append(art(id, cover, mark), text); play.onclick = onplay;
    if (playing) { line.dataset.playing = ""; play.setAttribute("aria-current", "true"); }
    line.append(play); if (fresh) line.append(el("span", "station-new", "New")); li.append(line);
    return { li, line };
  }
  function stationRow(s) {
    const playing = stations.station?.id === s.id, newest = [...(s.tracks || []), ...(s.upNext || [])].find(t => t.cover);
    const view = row({ id: s.id, name: s.name, playing, cover: S.coverUrl(newest), mark: s.kind === "song" ? NOTE : WAVES,
      status: stations.waiting?.id === s.id ? (stations.studio?.away ? "Saved until the studio is back" : "Making your first song") : S.statusLine(s, playing, stations.studio?.away),
      onplay: () => { if (s.kind === "song" && !s.tracks.length) return jamToast("This song is still being made."); if (!playing) stations.play(s.id); else if ($("playBtn").getAttribute("aria-label") === "Play") resumePlayback(); } });
    const more = el("button", "station-more"); more.type = "button"; more.innerHTML = icon('<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.900"/><circle cx="12" cy="12" r="1.900"/><circle cx="19" cy="12" r="1.900"/></g>');
    more.setAttribute("aria-label", "Change or delete " + s.name); more.setAttribute("aria-expanded", String(editing === s.id));
    more.onclick = () => { editing = editing === s.id ? null : s.id; drawn = ""; draw(); if (editing) list.querySelector(".station-edit input")?.focus(); };
    view.line.append(more);
    if (editing === s.id) view.li.append(editor(s));
    return view.li;
  }
  function editor(s) {
    const form = el("form", "station-edit"), field = (label, value, max) => { const l = el("label", "", label), i = el("input"); i.type = "text"; i.value = value; i.maxLength = max; i.autocomplete = "off"; l.append(i); form.append(l); return i; };
    const sound = s.kind === "station" ? field("What it plays", s.text, 1000) : null;
    if (sound) {
      const ideas = el("div", "station-ideas");
      for (const idea of IDEAS) { const b = el("button", "", idea[0].toUpperCase() + idea.slice(1)); b.type = "button"; b.onclick = () => { if (!sound.value.toLowerCase().includes(idea)) sound.value = sound.value.trim().replace(/[.,]+$/, "") + ", " + idea; sound.focus(); }; ideas.append(b); }
      form.append(ideas);
    }
    const name = field("Name", s.name, 80), actions = el("div", "actions"), save = el("button", "primary", "Save"), remove = el("button", "quiet", "Delete");
    remove.type = "button"; remove.onclick = () => { editing = null; stations.remove(s.id); };
    form.onsubmit = async event => {
      event.preventDefault(); save.disabled = true;
      try { const heard = sound && sound.value.trim() !== s.text; await stations.change(s.id, { text: sound?.value, name: name.value }); editing = null; drawn = ""; draw(); if (heard) jamToast("Changed. You’ll hear it from the next song."); }
      catch (error) { jamToast(error.message); save.disabled = false; }
    };
    form.addEventListener("keydown", event => { if (event.key === "Escape") { event.stopPropagation(); editing = null; drawn = ""; draw(); } });
    actions.append(save, remove); form.append(actions);
    return form;
  }

  function draw() {
    // The name, Skip and the heart follow the station even with the panel shut.
    if (state) render(state); else updatePlayBtn();
    watchSongs();
    drawList();
  }
  function drawList() {
    if ($("console").hidden || $("console").dataset.view !== "live") { drawn = ""; return; }
    const own = stations.active, here = state?.room?.listeners || 0, live = state?.current;
    const sign = JSON.stringify([editing, own && stations.station.id, stations.waiting?.id, mode, live?.id, here,
      stations.stations.map(s => [s.id, s.name, S.statusLine(s, false, stations.studio?.away), s.tracks?.[0]?.id, s.tracks?.[0]?.cover, s.upNext?.[0]?.id, s.upNext?.length]), stations.kept.map(t => t.id), stations.studio]);
    // Never pull an open form out from under the listener.
    if (sign === drawn || list.contains(document.activeElement) && list.querySelector(".station-edit") && editing) return;
    drawn = sign;
    const focus = [...list.querySelectorAll("button")].indexOf(document.activeElement);
    const liveRow = row({ id: "live radio", name: "Live radio", cover: live?.cover ? "/cover/" + live.id : null, playing: mode === "live" && wantsAudio,
      status: "Everyone hears the same song" + (here > 1 ? " · " + here + " listening" : ""), onplay: () => { if (mode !== "live" || !wantsAudio) { if (!joined) $("tune").click(); else goLive(); } } }).li;
    list.replaceChildren(liveRow, ...stations.stations.map(stationRow));
    if (focus >= 0) list.querySelectorAll("button")[focus]?.focus({ preventScroll: true });
    $("studioSentence").textContent = own ? S.studioSentence(stations.studio) : "";
    $("madeForYou").hidden = !stations.kept.length;
    $("madeForYou").querySelector("ul").replaceChildren(...stations.kept.map(t => row({ id: t.id, mark: NOTE, name: t.title, cover: S.coverUrl(t),
      status: stations.stations.find(s => s.id === t.station)?.name || "Made for you", playing: S.same(t, currentTrack()) && mode === "archive", onplay: () => stations.playSong(t, "Liked, from your stations") }).li));
  }
  // The listener's own queue sits right under the stations it belongs to.
  $("stationQueue").append($("privateQueue"));

  // A single song has no listener polling for it. Look now and then, and say so.
  let waitingFor = new Set();
  function watchSongs() {
    const open = stations.stations.filter(s => s.kind === "song" && !s.tracks.length && s.stage !== "failed").map(s => s.id);
    for (const id of waitingFor) { const s = stations.stations.find(s => s.id === id); if (s?.tracks.length) jamToast(s.tracks[0].title + " is ready", { label: "Play", run: () => stations.play(id) }); }
    waitingFor = new Set(open);
    clearTimeout(making);
    if (open.length) making = setTimeout(() => { if (document.hidden) watchSongs(); else stations.load().catch(() => {}); }, 9000);
  }
  new MutationObserver(() => { if (!$("console").hidden && $("console").dataset.view === "live") { draw(); stations.load().catch(() => {}); } })
    .observe($("console"), { attributes: true, attributeFilter: ["hidden", "data-view"] });
  window.addEventListener("jam:station-state", () => queueMicrotask(drawList));
  function visit() { if (location.hash !== "#stations") return; history.replaceState(null, "", location.pathname + location.search); setConsole(true, false, "live"); }
  window.addEventListener("hashchange", visit); visit();
  stations.load().catch(() => {});
})();
