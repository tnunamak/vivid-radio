/* This document plays only local Blob URLs. No listener is created, no
   studio is contacted, and the queue has a real end. */
(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const audio = get("song"), seek = get("seek"), filter = get("playlist"), find = get("find");
  const downloads = window.jamDownloads, session = navigator.mediaSession;
  // The shared playback core, when this worker installed it. Local files
  // never stall on the network, so only these parts apply here: the audio
  // session for media playback, and one sounding tab across both players.
  const PB = window.jamPlayback;
  PB?.configureAudioSession(navigator);
  const ownership = PB?.createOwnership({ Channel: window.BroadcastChannel, onYield: () => {
    if (!audio.paused) { audio.pause(); notice("Paused because another Jellyfish Jam tab is playing"); }
  } });
  const icon = "/icon-192.png?offline=1";
  const format = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  let shared = /^\/s\/([a-f0-9]{16})$/.exec(location.pathname)?.[1];
  let files = new Map(), queue = [], visible = [], current, audioUrl, imageUrl;
  let pendingSeek = 0, revision = 0;

  function notice(text, error = false) {
    get("notice").textContent = text;
    get("notice").toggleAttribute("data-error", error);
  }
  function time() {
    if (document.hidden) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : current?.durationSec || 0;
    const at = Math.min(duration, pendingSeek || audio.currentTime || 0);
    seek.disabled = !duration;
    seek.max = duration || 1;
    seek.value = at;
    seek.style.setProperty("--played", (100 * at / (duration || 1)) + "%");
    seek.setAttribute("aria-valuetext", format(at) + " of " + format(duration));
    get("elapsed").textContent = format(at);
    get("duration").textContent = format(duration);
  }
  function position() {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    try {
      session?.setPositionState?.({
        duration:audio.duration, position:Math.min(audio.duration, audio.currentTime), playbackRate:audio.playbackRate,
      });
    } catch { /* Some media sessions expose only a subset of controls. */ }
  }
  function seekTo(at) {
    if (!current || !Number.isFinite(at)) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : current.durationSec;
    const seconds = Math.max(0,Math.min(duration,at));
    if (audio.readyState) audio.currentTime = seconds;
    else pendingSeek = seconds;
    time();
  }

  function controls() {
    const playing = !audio.paused && !audio.ended;
    get("play").setAttribute("aria-label", playing ? "Pause" : "Play");
    get("play").classList.toggle("playing", playing);
    get("next").disabled = queue.indexOf(current?.id) + 1 >= queue.length;
    for (const row of get("songs").querySelectorAll(".track")) {
      const active = row.dataset.id === current?.id;
      if (active) row.setAttribute("aria-current","true");
      else row.removeAttribute("aria-current");
      const verb = active && playing ? "Pause " : "Play ";
      row.setAttribute("aria-label", verb + row.dataset.title);
    }
    if (session && current) {
      try { session.playbackState = playing ? "playing" : "paused"; } catch {}
    }
  }
  function clear() {
    current = null;
    pendingSeek = 0;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    audioUrl = imageUrl = null;
    if (session) {
      try { session.metadata = null; } catch {}
      try { session.playbackState = "none"; } catch {}
      try { session.setPositionState?.(); } catch {}
    }
  }
  function failed() {
    notice("This copy can’t play. Remove the download and try again online.", true);
    controls();
  }
  function play() {
    if (!current) return;
    const src = audioUrl;
    audio.play().catch(error => {
      if (audioUrl !== src || error.name === "AbortError") return;
      if (error.name === "NotAllowedError") notice("Press Play to continue.", true);
      else failed();
    });
  }
  function choose(id, start = 0, autoplay = true) {
    const row = files.get(id);
    if (!row) return;
    clear();
    current = row.track;
    shared = null;
    get("playing").hidden = false;
    pendingSeek = start;
    get("title").textContent = current.title;
    get("sound").textContent = current.tags || "";
    get("edition").textContent = current.studioVersion ? "Recorded with studio " + current.studioVersion : "";
    get("words").hidden = !current.lyrics;
    get("lyrics").textContent = current.lyrics || "";
    if (row.artwork?.size) imageUrl = URL.createObjectURL(row.artwork);
    get("cover").src = imageUrl || icon;
    audioUrl = URL.createObjectURL(row.audio);
    audio.src = audioUrl;
    time();
    controls();
    if (autoplay) play();
  }
  function previous() {
    const index = queue.indexOf(current?.id);
    if (audio.currentTime > 3 || index <= 0) seekTo(0);
    else choose(queue[index - 1]);
  }
  function next() {
    const index = queue.indexOf(current?.id);
    if (index >= 0 && index + 1 < queue.length) choose(queue[index + 1]);
    else {
      controls();
      if (audio.ended) notice("End of queue");
    }
  }

  get("play").onclick = () => audio.paused ? play() : audio.pause();
  get("previous").onclick = previous;
  get("next").onclick = next;
  seek.oninput = () => seekTo(seek.valueAsNumber);
  audio.onloadedmetadata = () => {
    const at = pendingSeek;
    pendingSeek = 0;
    seekTo(at);
    position();
  };
  audio.ontimeupdate = time;
  document.addEventListener("visibilitychange", time);
  audio.onseeked = audio.onratechange = position;
  audio.onended = next;
  audio.onplay = audio.onpause = () => {
    controls();
    position();
    if (current && audio.paused && !audio.ended && !audio.error && audio.readyState)
      notice("Paused on this device");
  };
  audio.onerror = () => { if (current) failed(); };
  get("cover").onerror = () => { if (get("cover").getAttribute("src") !== icon) get("cover").src = icon; };
  audio.onplaying = () => {
    if (!current) return;
    ownership?.claim();
    notice("Playing on this device");
    if (session && window.MediaMetadata) {
      try {
        session.metadata = new MediaMetadata({
          title:current.title, album:"Jellyfish Jam · Downloads", artwork:[{src:imageUrl || icon}],
        });
      } catch {}
    }
  };
  for (const [action, handler] of Object.entries({
    play, pause:() => audio.pause(), previoustrack:previous, nexttrack:next,
    seekto:e => seekTo(e.seekTime),
    seekbackward:e => seekTo(audio.currentTime - (e.seekOffset || 10)),
    seekforward:e => seekTo(audio.currentTime + (e.seekOffset || 10)),
  })) {
    try { session?.setActionHandler(action, handler); } catch { /* Unsupported action. */ }
  }

  function confirmRemoval(track) {
    const dialog = get("remove");
    const shelf = window.jamCollection;
    const wanted = !!shelf?.wantedOffline?.(window, track.id);
    dialog.returnValue = "cancel";
    get("removeNote").textContent = "“" + track.title + "” will be removed from this device. Your likes and playlists stay the same." +
      (wanted ? " It won’t download again automatically. To get it back, choose Download on the song in the library." : "");
    dialog.onclose = async () => {
      if (dialog.returnValue !== "remove") return;
      // Remember the choice first, so a library tab can't fetch it in between.
      if (wanted && !shelf.skipOffline(window, track.id, true)) {
        notice("Couldn’t save this choice, so the download stays. Check browser storage.", true);
        return;
      }
      try {
        await downloads.remove(track.id);
        notice("Download removed.");
      } catch (error) { notice(error.message, true); }
    };
    dialog.showModal();
  }
  // Liked music and Recently heard come from what this browser last knew.
  // Each list keeps its own order and shows how much of it is here.
  function collections() {
    const shelf = window.jamCollection;
    const liked = shelf?.liked?.() || [], heard = (shelf?.heard?.() || []).map(item => item.id);
    return [
      ...(liked.length ? [{ id: "liked", name: "Liked music", ids: liked }] : []),
      ...(heard.length ? [{ id: "recent", name: "Recently heard", ids: heard }] : []),
      ...(shelf?.playlists() || []),
    ];
  }
  function drawList() {
    const selected = filter.value;
    const lists = collections();
    filter.replaceChildren(new Option("All downloads", ""));
    for (const list of lists) filter.add(new Option(list.name, list.id));
    const list = lists.find(item => item.id === selected);
    filter.value = list?.id || "";
    const ids = list ? list.ids : [...files.keys()];
    const term = find.value.trim().toLowerCase();
    const here = ids.filter(id => files.has(id));
    visible = here.filter(id => {
      const {track} = files.get(id);
      return !term || (track.title + " " + (track.tags || "")).toLowerCase().includes(term);
    });
    get("count").textContent = term ? visible.length + " of " + here.length + " shown"
      : list ? here.length + " of " + ids.length + " on this device" :
      ids.length + (ids.length === 1 ? " song" : " songs");
    get("empty").textContent = term && !visible.length ? "Nothing here matches “" + find.value.trim() + "”."
      : list && !here.length ? "None of “" + list.name + "” is on this device yet. Download it from the library when you’re online." : "";
    get("empty").hidden = !get("empty").textContent;
    find.hidden = here.length < 8 && !term;
    const rows = document.createDocumentFragment();
    const titles = new Map();
    for (const id of visible) {
      const title = files.get(id).track.title;
      titles.set(title, (titles.get(title) || 0) + 1);
    }
    for (const id of visible) {
      const {track, keep} = files.get(id);
      const item = document.createElement("li"), button = document.createElement("button");
      button.className = "track";
      button.dataset.id = id;
      button.textContent = track.title;
      const sub = document.createElement("span");
      const edition = titles.get(track.title) > 1 ? id.slice(-4) : "";
      button.dataset.title = edition ? track.title + " " + edition : track.title;
      sub.textContent = [format(track.durationSec), track.tags?.split(",")[0], edition,
        keep === false ? "Saved automatically" : ""].filter(Boolean).join(" · ");
      button.append(sub);
      button.onclick = () => {
        queue = visible.slice();
        if (id === current?.id) get("play").click();
        else choose(id);
        controls();
      };
      const remove = document.createElement("button");
      remove.textContent = "Remove";
      remove.className = "delete";
      remove.setAttribute("aria-label", "Remove download of " + button.dataset.title);
      remove.onclick = () => confirmRemoval(track);
      item.append(button,remove);
      rows.append(item);
    }
    get("songs").replaceChildren(rows);
    controls();
  }
  async function refresh() {
    const request = ++revision;
    try {
      const rows = await downloads.files();
      if (request !== revision) return;
      files = new Map(rows.map(row => [row.track.id, {...row, keep: row.keep !== false}]));
      get("retry").hidden = true;
      get("library").hidden = !files.size;
      if (current && files.get(current.id)?.track.downloadedAt !== current.downloadedAt) clear();
      get("playing").hidden = !current;
      queue = queue.filter(id => files.has(id));
      drawList();
      const bytes = rows.reduce((n,row) => n + row.audio.size + (row.artwork?.size || 0), 0);
      get("space").textContent = (bytes / 1048576).toFixed(1) + " MB on this device";
      if (shared && !files.has(shared)) {
        notice(files.size ? "This shared song isn’t downloaded. Choose a song below." :
          "This song isn’t downloaded. Reconnect to open the shared recording.");
      } else if (!files.size) {
        notice("No downloads here yet. When you’re online, choose Download on a song in the public library.");
      } else if (!current) {
        // A shared link selects one recording. Only a choice in the list
        // starts a queue of other songs.
        queue = shared ? [shared] : [...files.keys()];
        const at = shared ? Number(new URLSearchParams(location.search).get("t")) : 0;
        const limit = Math.max(0, Math.floor(files.get(queue[0]).track.durationSec) - 2);
        choose(queue[0], Math.min(limit, Math.max(0, Math.floor(at) || 0)), false);
        notice("Ready on this device");
      }
    } catch (error) {
      if (request !== revision) return;
      notice(error.message, true);
      get("retry").hidden = false;
    }
  }

  filter.onchange = drawList;
  find.oninput = drawList;
  window.addEventListener("storage", event => {
    if (!event.key || event.key === "jj.listener" || /^jj\.(playlists|liked|heard)\./.test(event.key)) drawList();
  });
  get("retry").onclick = refresh;
  get("radio").onclick = event => {
    if (navigator.onLine === false) {
      event.preventDefault();
      notice("Reconnect to open live radio. Your downloads are still here.");
    }
  };
  const storage = navigator.storage;
  if (storage?.persisted && storage.persist) {
    const button = get("persist");
    function retention(granted) {
      button.hidden = granted;
      if (granted) get("retention").textContent = "This browser granted persistent storage.";
    }
    storage.persisted().then(retention).catch(() => {});
    button.onclick = async () => {
      try { retention(await storage.persist()); }
      catch { retention(false); }
    };
  }
  downloads.subscribe(refresh);
  refresh();
})();
