(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const el = {
    stations: $("stations"), stationCount: $("station-count"), tracks: $("tracks"),
    trackCount: $("track-count"), roomStatus: $("room-status"), capacity: $("capacity-note"),
    stationTools: $("station-tools"), selectedName: $("selected-name"),
    selectedRequest: $("selected-request"), trackKind: $("track-kind"),
    trackTitle: $("track-title"), trackSubtitle: $("track-subtitle"),
    cover: $("cover"), coverPlaceholder: $("cover-placeholder"),
    audio: $("audio"), toggle: $("toggle"), previous: $("previous"), next: $("next"),
    seek: $("seek"), elapsed: $("elapsed"), remaining: $("remaining"),
    requestPanel: $("request-panel"), form: $("request-form"),
    formMode: $("form-mode"), requestHeading: $("request-heading"), requestSource: $("request-source"),
    requestName: $("request-name"), requestText: $("request-text"),
    formError: $("form-error"), submit: $("submit-request"),
    toolsActions: document.querySelector(".station-tools-actions"),
    playlistHeading: $("playlist-heading"), lock: $("lock"), toast: $("toast"),
  };

  const activeKey = "jj-private-active";
  const historyKey = "jj-private-history";
  function storedValue(key) {
    try { return sessionStorage.getItem(key) || ""; }
    catch { return ""; }
  }
  const state = {
    stations: [], limit: 0, activeId: storedValue(activeKey),
    activeTrackId: "", playingIntent: false, waiting: false,
    formMode: "", formTarget: "", formSource: null, roomStamp: "", busy: false,
    history: readHistory(), poll: null, presence: null, toast: null,
    viewGeneration: 0, pageVisible: true, accessEnded: false,
  };

  function readHistory() {
    try { return JSON.parse(sessionStorage.getItem(historyKey) || "{}"); }
    catch { return {}; }
  }

  function persistHistory() {
    try { sessionStorage.setItem(historyKey, JSON.stringify(state.history)); }
    catch { /* playback still works when storage is unavailable */ }
  }

  function historyFor(id) {
    return Array.isArray(state.history[id]) ? state.history[id] : (state.history[id] = []);
  }

  function remember(id, trackId) {
    const history = historyFor(id);
    if (history.at(-1) !== trackId) history.push(trackId);
    if (history.length > 96) history.splice(0, history.length - 96);
    persistHistory();
  }

  function station() {
    return state.stations.find((item) => item.id === state.activeId) || null;
  }

  function tracksOf(item = station()) {
    return Array.isArray(item?.tracks) ? item.tracks.filter((track) => track?.id) : [];
  }

  // Earlier tunings stay available for deliberate replay only.
  function rotation(item = station()) {
    return tracksOf(item).filter(track => track.current !== false);
  }

  function currentTrack() {
    return tracksOf().find((track) => track.id === state.activeTrackId) || null;
  }

  function privateFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.method && options.method !== "GET") {
      headers.set("X-Jam-Private", "1");
      headers.set("Content-Type", "application/json");
    }
    return fetch(path, {
      ...options,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    }).then(async (response) => {
      if (response.status === 403) {
        const hadDraft = !!state.formSource;
        clearPrivateView(true, true);
        showStatus(hadDraft ? "Your private room is locked. This tab cleared the draft for privacy."
          : "Your private room is locked. Reopen My stations to continue.", "error");
        throw new Error("Private access is locked. Reopen your private room from the studio.");
      }
      if (!response.ok) {
        let detail = "";
        try { detail = (await response.json()).error || ""; } catch {}
        const error = new Error(detail || `The private room returned ${response.status}.`);
        error.status = response.status;
        throw error;
      }
      if (response.status === 204) return null;
      const type = response.headers.get("content-type") || "";
      if (!type.includes("application/json")) return null;
      const data = await response.json();
      // Bind a choice to the very response that showed us the recording.
      if (path === "/api/private" && !options.method) data.roomStamp = response.headers.get("X-Jam-Room");
      return data;
    });
  }

  function formatTime(value) {
    if (!Number.isFinite(value) || value < 0) return "0:00";
    const seconds = Math.floor(value);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function showToast(message, bad = false) {
    clearTimeout(state.toast);
    el.toast.textContent = message;
    el.toast.classList.toggle("bad", bad);
    el.toast.hidden = false;
    state.toast = setTimeout(() => { el.toast.hidden = true; }, 4200);
  }

  function showStatus(message, tone = "") {
    el.roomStatus.textContent = message;
    el.roomStatus.className = "room-status" + (tone ? " " + tone : "");
  }

  function safeName(item) {
    return String(item?.name || (item?.kind === "song" ? "One song" : "Untitled station"));
  }

  function stationLabel(item) {
    const stage = String(item?.stage || "");
    if (!stage) return item?.kind === "song" ? "One song" : "Private station";
    const labels = {
      queued: "In line", starting: "Starting", interpreting: "Reading request",
      writing: "Writing", sketching: "Writing", rendering: "Recording",
      mastering: "Mastering", timing: "Timing lyrics", ready: "Ready",
      failed: "Needs a retry", retrying: "Retrying", paused: "Waiting", resting: "Saved",
    };
    return labels[stage] || stage.replace(/[-_]+/g, " ");
  }

  function button(label, className, handler, attrs = {}) {
    const node = document.createElement("button");
    node.type = "button";
    node.className = className;
    node.textContent = label;
    node.addEventListener("click", handler);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  function renderStations() {
    const focus = document.activeElement?.id;
    el.stations.replaceChildren();
    el.stationCount.textContent = String(state.stations.length);
    for (const item of state.stations) {
      const card = button("", "station-card" + (item.id === state.activeId ? " active" : ""), () => activate(item.id), {
        "aria-pressed": item.id === state.activeId ? "true" : "false",
      });
      card.id = "station-card-" + item.id;
      const art = document.createElement("span");
      art.className = "station-art";
      art.setAttribute("aria-hidden", "true");
      art.textContent = item.kind === "song" ? "✳" : "◌";
      const copy = document.createElement("span");
      copy.className = "station-card-copy";
      const name = document.createElement("b");
      name.textContent = safeName(item);
      const detail = document.createElement("small");
      detail.textContent = stationLabel(item);
      copy.append(name, detail);
      const count = document.createElement("span");
      count.className = "station-card-count";
      count.textContent = String(tracksOf(item).length);
      card.append(art, copy, count);
      el.stations.append(card);
      if (focus === card.id) card.focus({ preventScroll: true });
    }

    const roomLimit = Number.isFinite(state.limit) ? state.limit : 0;
    el.capacity.textContent = state.stations.length >= roomLimit
      ? `The studio has no free slots. Try again later or remove a saved station.`
      : roomLimit ? `${roomLimit - state.stations.length} of ${roomLimit} private slots available.`
        : "Your private requests stay outside the shared broadcast.";
    $("new-station").disabled = Boolean(state.stations.length >= roomLimit);
    $("new-song").disabled = Boolean(state.stations.length >= roomLimit);
  }

  function renderSelected() {
    const item = station();
    el.stationTools.hidden = !item;
    if (!item) {
      el.playlistHeading.textContent = "Your songs";
      el.trackCount.textContent = "0";
      el.tracks.replaceChildren();
      $("retune-open").hidden = true;
      $("delete-station").textContent = "Delete";
      return;
    }
    $("retune-open").hidden = item.kind !== "station";
    $("delete-station").textContent = item.kind === "song" ? "Delete song" : "Delete";
    el.selectedName.textContent = safeName(item);
    el.selectedRequest.textContent = item.text || "";
    el.selectedRequest.hidden = !item.text;
    el.playlistHeading.textContent = item.kind === "song" ? "This song" : "Your songs";
    const tracks = tracksOf(item);
    el.trackCount.textContent = String(tracks.length);
    const focus = document.activeElement?.id;
    el.tracks.replaceChildren();
    if (!tracks.length) {
      const empty = document.createElement("p");
      empty.className = "empty-list";
      empty.textContent = item.kind === "song" ? "Your song is being made."
        : item.stage === "resting" && !state.waiting ? "Press Play to make the first song." : "Waiting for the first song.";
      el.tracks.append(empty);
      return;
    }
    const history = historyFor(item.id);
    for (const [position, track] of tracks.entries()) {
      const active = track.id === state.activeTrackId;
      const row = button("", "track-row" + (active ? " current" : ""), () => chooseTrack(track.id, true), {
        "aria-pressed": active ? "true" : "false",
      });
      row.id = "track-play-" + track.id;
      const index = document.createElement("span");
      index.className = "track-index";
      index.textContent = active ? "♫" : "♪";
      const copy = document.createElement("span");
      copy.className = "track-row-copy";
      const title = document.createElement("b");
      const duplicate = tracks.some(other => other !== track && other.title === track.title);
      title.textContent = String(track.title || "Untitled song") + (duplicate ? " · " + (position + 1) : "");
      const meta = document.createElement("small");
      const duration = Number.isFinite(Number(track.duration)) ? formatTime(Number(track.duration)) : "";
      const repeated = history.includes(track.id) && !active;
      meta.textContent = [duration, track.current === false ? "Earlier request" : repeated ? "Played before" : "Private"].filter(Boolean).join(" · ");
      copy.append(title, meta);
      const arrow = document.createElement("span");
      arrow.className = "track-play-indicator";
      arrow.textContent = active && !el.audio.paused ? "Ⅱ" : "▶";
      row.append(index, copy, arrow);
      const choice = document.createElement("div");
      choice.className = "track-choice";
      choice.append(row);
      if (state.roomStamp && /^[0-9a-f]{16}$/.test(item.id) && /^[0-9a-f]{16}$/.test(track.id)) {
        const ref = { station: item.id, track: track.id };
        const label = title.textContent + (track.current === false ? " · Earlier request" : "");
        const room = state.roomStamp;
        const more = button("Start a station", "outline-button track-source",
          () => openForm("station", "", { room, ref, label }), { "aria-label": "Start a station from " + label });
        more.id = "track-source-" + track.id;
        more.disabled = state.stations.length >= state.limit;
        choice.append(more);
      }
      el.tracks.append(choice);
    }
    if (focus?.startsWith("track-play-") || focus?.startsWith("track-source-")) $(focus)?.focus({ preventScroll: true });
  }

  function updateTrackDisplay(track) {
    if (!track) {
      el.trackKind.textContent = station()?.kind === "song" ? "One song" : "Ready when you are";
      const resting = station()?.stage === "resting" && !state.waiting;
      el.trackTitle.textContent = resting ? safeName(station()) : station() ? "Waiting for the first song" : "Choose a station";
      el.trackSubtitle.textContent = resting ? "Press Play to make the first song." : station()
        ? "Your request is in the studio. You can leave this page open."
        : "Your private songs will appear here.";
      el.cover.hidden = true;
      el.cover.removeAttribute("src");
      el.coverPlaceholder.hidden = false;
      el.seek.value = "0";
      el.seek.disabled = true;
      el.elapsed.textContent = "0:00";
      el.remaining.textContent = "0:00";
      el.toggle.disabled = !station();
      el.previous.disabled = true;
      el.next.disabled = true;
      el.toggle.setAttribute("aria-label", state.waiting ? "Waiting for song" : "Play");
      el.toggle.querySelector("span").textContent = "▶";
      return;
    }
    el.trackKind.textContent = station()?.kind === "song" ? "One song · private" : "Private station";
    el.trackTitle.textContent = String(track.title || "Untitled song");
    const duration = Number(track.duration);
    el.trackSubtitle.textContent = Number.isFinite(duration) && duration > 0
      ? `${formatTime(duration)} · Made for this room` : "Made for this room";
    if (track.cover) {
      const coverURL = `/api/private/${encodeURIComponent(state.activeId)}/cover/${encodeURIComponent(track.id)}`;
      if (el.cover.getAttribute("src") !== coverURL) el.cover.src = coverURL;
      el.cover.alt = `Cover for ${track.title || "this song"}`;
      el.cover.hidden = false;
      el.coverPlaceholder.hidden = true;
    } else {
      el.cover.hidden = true;
      el.cover.removeAttribute("src");
      el.coverPlaceholder.hidden = false;
    }
    el.seek.disabled = !Number.isFinite(duration) || duration <= 0;
    el.toggle.disabled = false;
    el.toggle.setAttribute("aria-label", el.audio.paused ? "Play" : "Pause");
    el.toggle.querySelector("span").textContent = el.audio.paused ? "▶" : "Ⅱ";
    el.previous.disabled = !historyFor(state.activeId).some((id) => id !== track.id);
    el.next.disabled = !tracksOf().some((candidate) => candidate.id !== track.id);
  }

  function setAudioSource(track, autoplay = false) {
    if (!track || !station()) return false;
    const url = `/api/private/${encodeURIComponent(state.activeId)}/audio/${encodeURIComponent(track.id)}`;
    if (state.activeTrackId !== track.id || el.audio.getAttribute("src") !== url) {
      el.audio.pause();
      state.activeTrackId = track.id;
      el.audio.src = url;
      el.audio.load();
    }
    updateTrackDisplay(track);
    renderSelected();
    if (autoplay) startPlayback();
    return true;
  }

  function sourceLatest(autoplay = false) {
    const latest = rotation()[0];
    if (!latest) {
      state.activeTrackId = "";
      updateTrackDisplay(null);
      if (state.playingIntent && station()?.kind === "station") {
        state.waiting = true;
        sendPresence();
      }
      renderSelected();
      return false;
    }
    state.waiting = false;
    return setAudioSource(latest, autoplay);
  }

  function chooseTrack(id, autoplay = false) {
    const track = tracksOf().find((candidate) => candidate.id === id);
    if (!track) return;
    state.waiting = false;
    state.playingIntent = autoplay;
    setAudioSource(track, autoplay);
    if (autoplay) sendPresence();
  }

  async function startPlayback() {
    const track = currentTrack();
    if (!track) {
      const item = station();
      if (!item) return;
      state.playingIntent = true;
      state.waiting = true;
      updateTrackDisplay(null);
      showStatus(item.kind === "song" ? "Your song is in the studio. Waiting for it to be ready." : "Listening for the first song.", "waiting");
      if (item.kind === "station") sendPresence();
      return;
    }
    state.playingIntent = true;
    state.waiting = false;
    try {
      if (el.audio.ended) el.audio.currentTime = 0;
      await el.audio.play();
      remember(state.activeId, track.id);
      showStatus(`Now playing · ${safeName(station())}`, "playing");
      renderSelected();
      if (station()?.kind === "station") sendPresence();
    } catch {
      state.playingIntent = false;
      showStatus("Tap play when you’re ready to listen.", "waiting");
    }
  }

  function stopPlayback(clear = true) {
    state.playingIntent = false;
    state.waiting = false;
    el.audio.pause();
    if (clear) {
      el.audio.removeAttribute("src");
      el.audio.load();
      state.activeTrackId = "";
    }
    renderSelected();
    updateTrackDisplay(currentTrack());
  }

  async function activate(id) {
    if (id === state.activeId) {
      if (currentTrack() && el.audio.paused) await startPlayback();
      return;
    }
    if (state.formMode) closeForm();
    stopPlayback();
    state.activeId = id;
    try { sessionStorage.setItem(activeKey, id); } catch {}
    const item = station();
    if (!item) return;
    if (item.kind === "station" && !rotation(item).length) {
      showStatus("Press Play to make the first song.");
      render();
      return;
    }
    state.playingIntent = true;
    sourceLatest(true);
    if (!rotation().length) {
      state.waiting = true;
      showStatus(item.kind === "song" ? "Your song is in the studio." : "Waiting for the first song.", "waiting");
      if (item.kind === "station") sendPresence();
    }
    renderStations();
    renderSelected();
  }

  function nextTrack() {
    const item = station();
    const tracks = rotation(item);
    if (!item || !tracks.length) {
      state.activeTrackId = "";
      updateTrackDisplay(null);
      return;
    }
    if (item.kind === "song") {
      state.playingIntent = false;
      state.waiting = false;
      showStatus("One song finished. Replay it whenever you like.");
      renderProgress();
      renderSelected();
      return;
    }
    const history = historyFor(item.id);
    const fresh = tracks.find((track) => !history.includes(track.id));
    if (fresh) {
      state.playingIntent = true;
      chooseTrack(fresh.id, true);
      return;
    }
    const archive = tracks.slice().reverse();
    if (archive.length === 1) {
      state.playingIntent = true;
      state.waiting = true;
      showStatus("That was the only song so far. Listening for the next one.", "waiting");
      sendPresence();
      renderProgress();
      renderSelected();
      return;
    }
    const currentIndex = archive.findIndex((track) => track.id === state.activeTrackId);
    const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % archive.length;
    state.playingIntent = true;
    chooseTrack(archive[nextIndex].id, true);
    showStatus(`Back through the private archive · ${safeName(item)}`);
  }

  function previousTrack() {
    const history = historyFor(state.activeId);
    const index = history.lastIndexOf(state.activeTrackId);
    const previous = index > 0 ? history[index - 1] : "";
    if (previous && tracksOf().some((track) => track.id === previous)) chooseTrack(previous, true);
  }

  function renderProgress() {
    const duration = Number(el.audio.duration);
    const current = Number(el.audio.currentTime) || 0;
    el.elapsed.textContent = formatTime(current);
    el.remaining.textContent = duration > 0 ? "−" + formatTime(Math.max(0, duration - current)) : "0:00";
    if (!el.seek.matches(":active") && Number.isFinite(duration) && duration > 0) {
      el.seek.value = String(Math.round((current / duration) * 1000));
      el.seek.disabled = false;
    }
    el.toggle.setAttribute("aria-label", el.audio.paused ? "Play" : "Pause");
    el.toggle.querySelector("span").textContent = el.audio.paused ? "▶" : "Ⅱ";
  }

  function render() {
    renderStations();
    renderSelected();
    renderTrackListAndPlayer();
  }

  function renderTrackListAndPlayer() {
    const track = currentTrack();
    updateTrackDisplay(track);
    const item = station();
    if (item) {
      el.selectedName.textContent = safeName(item);
      el.selectedRequest.textContent = item.text || "";
      el.selectedRequest.hidden = !item.text;
      el.stationTools.hidden = false;
      el.requestPanel.hidden = !state.formMode;
    } else {
      el.stationTools.hidden = true;
      el.requestPanel.hidden = !state.formMode;
    }
    renderProgress();
  }

  function updateFromResponse(data) {
    if (state.roomStamp && state.roomStamp !== data.roomStamp) {
      roomChanged();
      return;
    }
    state.roomStamp = data.roomStamp;
    state.browserRoom = data.browserRoom;
    if (state.browserRoom) {
      el.lock.textContent = "Forget this room";
      document.querySelector(".privacy-note").textContent = "Only this browser can reopen your stations. Clearing cookies loses access. The studio keeps up to 24 songs per station and may reclaim rooms after 31 days away. The gateway processes requests. Shared radio stays the same.";
    }
    state.stations = Array.isArray(data?.stations) ? data.stations : [];
    state.limit = Number(data?.limit) || 0;
    let active = station();
    if (!active && state.stations.length) {
      active = state.stations.find((item) => item.kind === "station") || state.stations[0];
      state.activeId = active.id;
      try { sessionStorage.setItem(activeKey, active.id); } catch {}
    }
    if (!active && state.activeTrackId) {
      state.activeTrackId = "";
      el.audio.pause();
      el.audio.removeAttribute("src");
    }
    if (active && !tracksOf(active).some((track) => track.id === state.activeTrackId)) {
      if (state.activeTrackId) {
        state.activeTrackId = "";
        el.audio.pause();
        el.audio.removeAttribute("src");
      }
      const newest = rotation(active)[0];
      if (newest && (state.playingIntent || state.waiting)) {
        state.waiting = false;
        setAudioSource(newest, state.playingIntent);
      } else if (newest) {
        setAudioSource(newest, false);
      } else {
        updateTrackDisplay(null);
      }
    } else if (active && !state.activeTrackId && state.waiting && rotation(active).length) {
      state.waiting = false;
      setAudioSource(rotation(active)[0], state.playingIntent);
    }
    if (active && state.waiting && state.activeTrackId && active.kind === "station") {
      const fresh = rotation(active).find((track) => !historyFor(active.id).includes(track.id));
      if (fresh) chooseTrack(fresh.id, true);
    }
    render();
    const pressure = active?.pressure;
    if (pressure) showStatus("The studio is busy. Your request is safely waiting.", "waiting");
    else if (!active && !state.stations.length) showStatus("Your private room is ready. Start with a station or one song.");
    else if (active && !rotation(active).length) showStatus(`${stationLabel(active)} · ${safeName(active)}`, "waiting");
    else if (active && el.audio.paused && !state.waiting) showStatus(`${safeName(active)} · Ready to play`);
    else if (active && !el.audio.paused) showStatus(`Now playing · ${safeName(active)}`, "playing");
  }

  let refreshNumber = 0;
  async function refresh() {
    const number = ++refreshNumber;
    const generation = state.viewGeneration;
    try {
      const data = await privateFetch("/api/private");
      if (!state.pageVisible || generation !== state.viewGeneration) return;
      if (number === refreshNumber) updateFromResponse(data);
    } catch (error) {
      if (!state.pageVisible || generation !== state.viewGeneration) return;
      showStatus(error.message || "Could not reach your private room.", "error");

    }
  }

  function sendPresence() {
    if (station()?.kind !== "station") return;
    if (!(state.waiting && state.playingIntent) && el.audio.paused) return;
    privateFetch(`/api/private/${encodeURIComponent(state.activeId)}/presence`, {
      method: "POST", body: "{}",
    }).catch(() => {});
  }

  function explainRetune(retuning) {
    $("retune-note").hidden = !retuning;
    if (retuning) el.requestText.setAttribute("aria-describedby", "retune-note");
    else el.requestText.removeAttribute("aria-describedby");
  }

  function openForm(mode, target = "", source = null) {
    if (state.busy || state.accessEnded || (source && source.room !== state.roomStamp)) return;
    state.formMode = mode;
    state.formTarget = target;
    state.formSource = source;
    el.formError.hidden = true;
    el.formError.textContent = "";
    const retuning = mode === "retune";
    explainRetune(retuning);
    el.requestPanel.hidden = false;
    $("request-name").parentElement.querySelector("label").hidden = retuning;
    $("request-name").hidden = retuning;
    el.requestSource.hidden = !source;
    el.requestSource.textContent = source
      ? `A new station grows from the sound of “${source.label}”. This station keeps its own request and songs, and playback stays as it is. Press Play on the new station to make its first song.`
      : "";
    el.formMode.textContent = source ? "Start a station" : retuning ? "Adjust this private station"
      : mode === "song" ? "One private song" : "New private station";
    el.requestHeading.textContent = source ? "What would you keep or change?" : retuning ? safeName(station())
      : mode === "song" ? "What should this song be?" : "What should this station sound like?";
    el.submit.textContent = source ? "Create station" : retuning ? "Save new request"
      : mode === "song" ? "Make one private song" : "Create and play private station";
    el.requestName.value = retuning ? safeName(station()) : "";
    el.requestText.value = source ? "More like this" : retuning ? station()?.text || "" : "";
    el.submit.disabled = state.busy;
    el.requestPanel.scrollIntoView({behavior:"smooth", block:"nearest"});
    el.requestText.focus({preventScroll:true});
  }

  function closeForm() {
    el.requestPanel.hidden = true;
    explainRetune(false);
    state.formMode = "";
    state.formTarget = "";
    state.formSource = null;
    el.requestSource.textContent = "";
    el.requestSource.hidden = true;
    el.form.reset();
    el.formError.hidden = true;
  }

  function roomChanged() {
    // Do not render the next room over the previous listener's choices.
    // Keep only the listener's unsaved input on this tab for manual recovery.
    const draft = state.formSource && { name: el.requestName.value, text: el.requestText.value };
    clearPrivateView(true, true);
    showStatus("Your private room changed. Reopen My stations to continue.", "error");
    if (!draft) return;
    el.requestName.value = draft.name;
    el.requestText.value = draft.text;
    el.requestPanel.hidden = false;
    el.formMode.textContent = "Your edit";
    el.requestHeading.textContent = "Your private room changed";
    el.formError.textContent = "Your room changed. This request can’t be sent. Copy any edits you want to keep before you leave.";
    el.formError.hidden = false;
    el.submit.disabled = true;
  }

  async function submitForm(event) {
    event.preventDefault();
    const source = state.formSource, generation = state.viewGeneration;
    if (state.busy || !state.formMode || source?.sent || state.accessEnded) return;
    const mode = state.formMode;
    const text = el.requestText.value.trim();
    if (!text) {
      el.formError.textContent = "Add a little direction first.";
      el.formError.hidden = false;
      return;
    }
    if (source && /https?:\/\/|www\./i.test(el.requestName.value + " " + text)) {
      el.formError.textContent = "Describe the sound in words and leave out links.";
      el.formError.hidden = false;
      return;
    }
    state.busy = true;
    el.submit.disabled = true;
    el.formError.hidden = true;
    try {
      if (mode === "retune") {
        await privateFetch(`/api/private/${encodeURIComponent(state.formTarget)}`, {
          method: "POST", body: JSON.stringify({text}),
        });
        closeForm();
        stopPlayback();
        state.playingIntent = state.waiting = true;
        sendPresence();
        await refresh();
        showToast("The station has a new request.");
      } else {
        const kind = mode === "song" ? "song" : "station";
        const name = el.requestName.value.trim() || (source ? "" : kind === "song" ? "One private song" : text.slice(0, 42));
        const payload = { name, text, kind };
        const headers = {};
        if (source) {
          source.sent = true;
          payload.from = [source.ref];
          headers["X-Jam-Room"] = source.room;
        }
        const created = await privateFetch("/api/private", {
          method: "POST", headers, body: JSON.stringify(payload),
          signal: window.AbortSignal?.timeout?.(12000),
        });
        if (generation !== state.viewGeneration) return;
        if (source && !/^[a-f0-9]{16}$/.test(created?.id)) throw Error();
        closeForm();
        await refresh();
        if (generation !== state.viewGeneration) return;
        if (source) {
          $("station-card-" + created.id)?.focus();
          showToast("Station saved. Choose it in My stations and press Play when you’re ready.");
          return;
        }
        if (created?.id) {
          const item = state.stations.find((entry) => entry.id === created.id);
          state.activeId = created.id;
          try { sessionStorage.setItem(activeKey, created.id); } catch {}
          state.activeTrackId = "";
          state.playingIntent = true;
          state.waiting = true;
          el.audio.pause();
          el.audio.removeAttribute("src");
          if (item && tracksOf(item).length) {
            state.waiting = false;
            sourceLatest(true);
          } else {
            updateTrackDisplay(null);
            showStatus(kind === "song" ? "Your one song is in the studio." : "Your station is waiting for its first song.", "waiting");
            if (kind === "station") sendPresence();
          }
          render();
        }
        showToast(kind === "song" ? "Your private song is on its way." : "Your private station is on its way.");
      }
    } catch (error) {
      if (generation !== state.viewGeneration) return;
      if (source && error.status === 412) { roomChanged(); return; }
      if (source && (error.status === 400 || error.status === 409)) source.sent = false;
      el.formError.textContent = source && error.status === 404
        ? "This recording or its sound details are unavailable. Choose a different song."
        : source?.sent ? "Couldn’t confirm creation. Check My stations before trying again."
          : error.message || "That request could not be saved.";
      el.formError.hidden = false;
    } finally {
      state.busy = false;
      el.submit.disabled = state.accessEnded || !!state.formSource?.sent;
    }
  }

  async function deleteActive() {
    const item = station();
    if (!item) return;
    const label = safeName(item);
    const what = item.kind === "song" ? "this song" : `“${label}” and its private songs`;
    if (!window.confirm(`Delete ${what} from the server?`)) return;
    try {
      await privateFetch(`/api/private/${encodeURIComponent(item.id)}`, {method:"DELETE",body:"{}"});
      stopPlayback();
      delete state.history[item.id];
      persistHistory();
      state.activeId = "";
      try { sessionStorage.removeItem(activeKey); } catch {}
      await refresh();
      if (state.stations.length) await activate(state.stations[0].id);
      showToast(item.kind === "song" ? "The private song was deleted." : "The private station and its stored songs were deleted.");
    } catch (error) {
      showToast(error.message || "Could not delete this station.", true);
    }
  }

  async function lockRoom() {
    if (state.browserRoom && !window.confirm("Forget access to this room? You cannot reopen it. To erase recordings now, delete the stations first.")) return;
    el.lock.disabled = true;
    try {
      await privateFetch("/api/private/lock", {method:"POST",body:"{}"});
      clearPrivateView(true, true);
      location.replace("/");
    } catch (error) {
      if (error.message.startsWith("Private access is locked")) {
        location.replace("/");
        return;
      }
      el.lock.disabled = false;
      showToast(error.message || "Could not lock this browser.", true);
    }
  }

  el.toggle.addEventListener("click", () => el.audio.paused ? startPlayback() : el.audio.pause());
  el.previous.addEventListener("click", previousTrack);
  el.next.addEventListener("click", nextTrack);
  $("new-station").addEventListener("click", () => openForm("station"));
  $("new-song").addEventListener("click", () => openForm("song"));
  $("close-form").addEventListener("click", () => {
    const source = state.formSource;
    closeForm();
    if (source) $("track-source-" + source.ref.track)?.focus();
  });
  $("retune-open").addEventListener("click", () => {
    const item = station();
    if (item?.kind === "station") openForm("retune", item.id);
  });
  $("delete-station").addEventListener("click", deleteActive);
  $("lock").addEventListener("click", lockRoom);
  el.form.addEventListener("submit", submitForm);
  el.seek.addEventListener("input", () => {
    const duration = Number(el.audio.duration);
    if (duration > 0) el.audio.currentTime = (Number(el.seek.value) / 1000) * duration;
    renderProgress();
  });
  el.audio.addEventListener("play", () => {
    const track = currentTrack();
    if (track) {
      remember(state.activeId, track.id);
      showStatus(`Now playing · ${safeName(station())}`, "playing");
      sendPresence();
    }
    renderSelected();
    renderProgress();
  });
  el.audio.addEventListener("pause", () => {
    renderSelected();
    renderProgress();
    if (!state.waiting && station()) showStatus(`${safeName(station())} · Paused`);
  });
  el.audio.addEventListener("timeupdate", renderProgress);
  el.audio.addEventListener("loadedmetadata", renderProgress);
  el.audio.addEventListener("ended", nextTrack);
  el.audio.addEventListener("error", () => {
    if (state.activeTrackId) showToast("This song could not load. Choose another track or try again.", true);
  });

  function stopTimers() {
    clearInterval(state.poll);
    clearInterval(state.presence);
    state.poll = null;
    state.presence = null;
  }

  function startTimers() {
    stopTimers();
    state.poll = setInterval(refresh, 5000);
    state.presence = setInterval(sendPresence, 10000);
  }

  function clearPrivateView(clearSelection = false, accessEnded = false) {
    ++refreshNumber;
    state.viewGeneration += 1;
    state.roomStamp = "";
    state.accessEnded = state.accessEnded || accessEnded;
    state.playingIntent = false;
    state.waiting = false;
    state.activeTrackId = "";
    state.stations = [];
    if (clearSelection) state.activeId = "";
    el.audio.pause();
    el.audio.removeAttribute("src");
    el.audio.load();
    el.cover.removeAttribute("src");
    el.cover.hidden = true;
    el.coverPlaceholder.hidden = false;
    el.selectedName.textContent = "";
    el.selectedRequest.textContent = "";
    el.trackTitle.textContent = "Private room closed";
    el.trackSubtitle.textContent = "Open a private room from the studio to listen here.";
    el.trackKind.textContent = "Private listening room";
    el.requestPanel.hidden = true;
    el.stationTools.hidden = true;
    el.stations.replaceChildren();
    el.tracks.replaceChildren();
    el.stationCount.textContent = "0";
    el.trackCount.textContent = "0";
    el.seek.value = "0";
    el.seek.disabled = true;
    el.elapsed.textContent = "0:00";
    el.remaining.textContent = "0:00";
    el.toggle.disabled = true;
    el.previous.disabled = true;
    el.next.disabled = true;
    $("new-station").disabled = state.accessEnded;
    $("new-song").disabled = state.accessEnded;
    el.lock.disabled = state.accessEnded;
    showStatus("Private room closed.", "waiting");
    closeForm();
    stopTimers();
    if (clearSelection) {
      try {
        sessionStorage.removeItem(activeKey);
        sessionStorage.removeItem(historyKey);
      } catch {}
      state.history = {};
    }
  }

  window.addEventListener("pagehide", () => {
    state.pageVisible = false;
    clearPrivateView();
  });
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    state.pageVisible = true;
    if (!state.accessEnded) refresh().finally(startTimers);
  });

  async function boot() {
    await refresh();
    if (!state.pageVisible || state.accessEnded) return;
    const active = station();
    if (active) {
      if (!state.activeTrackId) sourceLatest(false);
      // Opening a saved station is not a request to produce its first song.
      // One-off songs have already been explicitly commissioned at creation.
      if (active.kind === "song" && !rotation(active).length) {
        state.playingIntent = true;
        state.waiting = true;
      }
      render();
      if (state.waiting) showStatus(`${stationLabel(active)} · Waiting for the first song`, "waiting");
      else showStatus(tracksOf(active).length ? `${safeName(active)} · Ready to play` : `${stationLabel(active)} · ${safeName(active)}`);
    }
    startTimers();
  }

  boot();
})();
