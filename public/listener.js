// Reading and navigation live here. The player owns the clock, sound and output.
// Opening a song keeps that record pinned even if the next airing starts.
window.jamPanels = (() => {
  "use strict";
  const drawer = $("console"), sheet = $("sheet"), reader = $("songReader");
  const views = {
    live: ["Station", $("archiveBtn")], request: ["Request a sound", $("archiveBtn")],
    history: ["Library", $("consoleTab")], options: ["Settings", $("options")],
  };
  const rehearsal = document.documentElement.hasAttribute("data-rehearsal");
  let selected, updateDescription, previous, returnFocus, lastLine, following = false;

  function focus(element) {
    if (element?.isConnected && element.getClientRects().length) element.focus({ preventScroll:true });
    else $("playBtn").focus({ preventScroll:true });
  }

  function visibility() {
    $("scrim").hidden = drawer.hidden && sheet.hidden;
    for (const name of ["live", "history", "options"]) {
      const active = drawer.dataset.view === name || (name === "live" && drawer.dataset.view === "request");
      views[name][1].setAttribute("aria-expanded", String(!drawer.hidden && active));
    }
    $("npTitle").setAttribute("aria-expanded", String(!sheet.hidden && selected?.id === currentTrack()?.id));
    $("lyricsBtn").setAttribute("aria-expanded", String(!sheet.hidden && !reader.hidden && selected?.id === currentTrack()?.id));
  }

  function hideSong() {
    sheet.hidden = true;
    openDetailId = null;
    selected = updateDescription = previous = lastLine = null;
    following = false;
  }

  // A result can start a replay (which closes Library) or open its own menu.
  // Keep the row's position, even if playback adds a status line above it.
  let bookmark, stationScroll = 0;
  const library = $("history");
  // The server normally supplies its own fallback for art that has yet to
  // arrive. A failed transfer should still leave a legible, playable row.
  library.addEventListener("error", event => {
    const art = event.target;
    if (!art.matches(".lib-art")) return;
    if (rehearsal || art.getAttribute("src") === "/icon-192.png") art.hidden = true;
    else art.src = "/icon-192.png";
  }, true);
  library.addEventListener("click", event => {
    const result = event.target.closest(".lib-play,.lib-options");
    if (!result) return;
    result.focus({preventScroll:true});
    bookmark = {result, offset:result.getBoundingClientRect().top - drawer.getBoundingClientRect().top};
  }, true);
  library.addEventListener("input", event => {
    if (event.target.matches(".lib-search")) bookmark = null;
  });
  function restoreResult() {
    if (!bookmark?.result.isConnected || !bookmark.result.getClientRects().length) return false;
    const {result, offset} = bookmark;
    const bounds = result.getBoundingClientRect(), area = drawer.getBoundingClientRect();
    const top = Math.max($("panelName").parentElement.offsetHeight, Math.min(offset, area.height - bounds.height));
    drawer.scrollTop += bounds.top - area.top - top;
    return true;
  }
  library.addEventListener("focusin", event => {
    if (bookmark?.result === event.target) {
      restoreResult();
      bookmark = null;
    }
  });

  function panel(open, restoreFocus = false, view = "live") {
    const old = drawer.dataset.view;
    const inside = drawer.contains(document.activeElement);
    if (open) {
      if (view === "request" && old === "live") stationScroll = drawer.scrollTop;
      hideSong();
      const [title] = views[view];
      drawer.dataset.view = view;
      $("panelName").textContent = title;
      $("panelBack").hidden = view !== "request";
      for (const section of drawer.querySelectorAll("[data-view]"))
        section.hidden = section.dataset.view !== view;
      drawer.hidden = false;
      // Replays pause live polling. Refresh the station once when asked.
      if (view === "live" && mode === "archive" && navigator.onLine !== false) pollState();
      if (view === "history") window.jamLibrary?.render(state);
      if (view === "history" && restoreResult()) focus(bookmark.result);
      else {
        drawer.scrollTop = 0;
        focus($("panelName"));
      }
    } else {
      drawer.hidden = true;
      if (restoreFocus && old) focus(views[old][1]);
      else if (inside) focus($("playBtn"));
    }
    visibility();
  }

  function closeSong() {
    const back = previous;
    hideSong();
    if (back) {
      panel(true, false, back.view);
      drawer.scrollTop = back.scroll;
      focus(back.origin?.isConnected ? back.origin : $("onAir"));
    } else focus(returnFocus);
    visibility();
  }

  function showLines(read) {
    reader.hidden = !read;
    $("songInfo").hidden = read;
    $("infoBtn").setAttribute("aria-pressed", String(!read));
    $("wordsBtn").setAttribute("aria-pressed", String(read));
    $("followLines").hidden = true;
    following = read;
    lastLine = null;
    sheet.scrollTop = 0;
    visibility();
    followLine();
  }

  function song(track, describe) {
    if (sheet.hidden) {
      const active = document.activeElement;
      previous = drawer.hidden ? null : {
        view:drawer.dataset.view, scroll:drawer.scrollTop, origin:drawer.contains(active) ? active : $("panelName"),
      };
      returnFocus = active === $("lyricsBtn") ? active : $("npTitle");
    }
    drawer.hidden = true;
    selected = track;
    updateDescription = describe;
    sheet.hidden = false;
    $("sheetClose").setAttribute("aria-label", previous ? "Back to " + views[previous.view][0] : "Close song");
    $("sheetClose").classList.toggle("back", !!previous);
    $("sheetSave").hidden = !track.id || !window.jamLibrary?.actions;
    $("wordsBtn").hidden = !hasWords(track);
    $("scoreNotes").hidden = !($("scoreCaption").textContent || $("sheetFrom").textContent);
    showLines(false);
    refreshSong();
    focus($("sheetClose"));
    updateLyrics();
  }

  function hasWords(t) {
    return !!(t?.timings?.length || (t?.lyrics?.trim() && !/^\[?instrumental\]?$/i.test(t.lyrics.trim())));
  }

  function refreshSong() {
    const track = currentTrack();
    if (!joined) {
      const art = $("airCover");
      art.hidden = !track?.cover;
      if (track?.cover) art.src = "/cover/" + track.id;
    }
    $("lyricsBtn").hidden = !hasWords(track);
    $("npTitle").disabled = !track;
    if (!selected) return;
    updateDescription();
    const playing = selected.id === track?.id;
    $("sheetTrace").hidden = ![state?.current, ...(state?.queue || []), ...(state?.history || [])]
      .some(item => item?.id === selected.id);
    // Anyone may start a personal station. The library asks before creating one.
    let station = false;
    try { station = !!selected.id && !!window.jamLibrary?.canStartStation?.(selected); } catch { station = false; }
    $("sheetMore").hidden = !station;
    $("jumpSong").hidden = playing || !track;
    if (!playing) {
      $("oops").hidden = true;
      $("jumpSong").textContent = "Now playing · " + (track?.title || "");
      $("sheetLyrics").querySelector(".active")?.classList.remove("active");
      $("followLines").hidden = true;
    }
    visibility();
  }

  function followLine() {
    if (!following || !selected || selected.id !== currentTrack()?.id) return;
    const line = $("sheetLyrics").querySelector(".active");
    if (!line || line === lastLine) return;
    lastLine = line;
    const top = line.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
    const target = Math.max($("songHead").offsetHeight + 24, sheet.clientHeight * .42);
    sheet.scrollTo({top:sheet.scrollTop + top - target, behavior:REDUCED ? "instant" : "smooth"});
  }
  function pauseFollowing() {
    if (!following || !selected?.timings?.some(line => line.measured) || selected.id !== currentTrack()?.id) return;
    following = false;
    $("followLines").hidden = false;
  }
  sheet.addEventListener("wheel", pauseFollowing, { passive:true });
  sheet.addEventListener("touchmove", pauseFollowing, { passive:true });
  sheet.addEventListener("keydown", e => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key)) pauseFollowing();
  });
  $("followLines").onclick = () => {
    lastLine = null;
    following = true;
    $("followLines").hidden = true;
    focus($("wordsBtn"));
    followLine();
  };
  audio.addEventListener("timeupdate", followLine);
  $("lyricsBtn").onclick = () => {
    if (!sheet.hidden && !reader.hidden && selected?.id === currentTrack()?.id) return closeSong();
    openDetail(currentTrack());
    returnFocus = $("lyricsBtn");
    showLines(true);
  };
  $("jumpSong").onclick = () => {
    const read = !reader.hidden;
    openDetail(currentTrack());
    if (read && hasWords(selected)) showLines(true);
  };
  $("infoBtn").onclick = () => showLines(false);
  $("wordsBtn").onclick = () => showLines(true);
  $("sheetClose").onclick = closeSong;
  $("sheetSave").onclick = () => {
    const record = selected;
    panel(true, false, "history");
    window.jamLibrary.actions(record);
  };
  $("sheetMore").onclick = () => {
    const record = selected;
    panel(true, false, "history");
    (window.jamLibrary.startStation || window.jamLibrary.moreLike)(record, {from:"song"});
  };

  $("panelBack").onclick = () => {
    panel(true);
    drawer.scrollTop = stationScroll;
    focus($("requestBtn"));
    $("requestBtn").scrollIntoView({block:"nearest"});
  };
  $("scrim").onclick = () => sheet.hidden ? panel(false, true) : closeSong();
  for (const trigger of document.querySelectorAll("[data-tab]")) {
    const name = trigger.dataset.tab;
    trigger.onclick = () => {
      if (!drawer.hidden && drawer.dataset.view === name) panel(false, true);
      else panel(true, false, name);
    };
  }

  // Pairing is checked again by the Library before a private station can be created.
  if (!rehearsal) fetch("/api/private/access", {cache:"no-store"}).then(response => {
    $("myStations").hidden = response.status !== 204;
    refreshSong();
  }).catch(() => {});
  window.addEventListener("jam:station-state", () => queueMicrotask(refreshSong));

  refreshSong();
  $("momentCover").addEventListener("load", () => { $("momentCover").hidden = false; });
  for (const cover of [$("npCover"), $("airCover"), $("sheetCover"), $("momentCover")])
    cover.addEventListener("error", () => { cover.hidden = true; });

  // These read the player's outputs. They never change a transport preference.
  function showElapsed() {
    $("elapsed").textContent = $("seek").disabled && !currentTrack() ? "" : fmtDur($("seek").valueAsNumber);
  }
  new MutationObserver(showElapsed).observe($("seek"), {attributes:true, attributeFilter:["aria-valuetext","disabled"]});
  showElapsed();
  function lensAvailability() {
    if (!$("lensBtn").disabled) return;
    $("lensHelp").textContent = "3D lenses are unavailable on this device. You can still listen.";
    $("gestures").hidden = true;
  }
  new MutationObserver(lensAvailability).observe($("lensBtn"), {attributes:true, attributeFilter:["disabled"]});
  lensAvailability();

  function showVolume() {
    const value = Math.round(audio.volume * 100);
    $("volumeValue").textContent = value + "%";
    $("volume").setAttribute("aria-valuetext", value + " percent" + (audio.muted ? ", muted" : ""));
  }
  audio.addEventListener("volumechange", showVolume);
  $("volume").addEventListener("input", showVolume);
  showVolume();

  // The live region reports a failed picker even when Settings has never been opened.
  let statusTimeout;
  const output = $("castStatus");
  // A new action dismisses the old notice. Its text remains in Settings.
  window.addEventListener("click", () => output.classList.remove("visible"), true);
  new MutationObserver(() => {
    $("outputNote").textContent = output.textContent;
    output.classList.add("visible");
    clearTimeout(statusTimeout);
    statusTimeout = setTimeout(() => output.classList.remove("visible"), 5400);
  }).observe(output, {childList:true, characterData:true, subtree:true});

  return {panel, song};
})();
