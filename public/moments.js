// Links and films are private replays. They never move the station clock.
(() => {
  const dialog = $("moment"),
    cue = $("momentCue"),
    status = $("momentStatus");
  const film = $("makeClip"),
    link = $("sendLink"),
    player = $("clipPreview");
  const supportsFilm = window.MediaRecorder && HTMLCanvasElement.prototype.captureStream;
  const format =
    supportsFilm &&
    ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp8,opus"].find((type) =>
      MediaRecorder.isTypeSupported(type),
    );
  let track, address, recorder, videoURL, shareOpen = 0;
  const startAt = $("startAt");
  const time = () => (startAt.checked ? Number(cue.value) : 0);
  function showCue() {
    $("momentTime").textContent = fmtDur(track.durationSec);
    $("startTime").textContent = fmtDur(Number(cue.value));
    const line = track.timings?.[lyricLineAt(track, time())];
    $("momentQuote").textContent = line?.text || "";
    $("momentURL").hidden = true;
    if (address) {
      if (startAt.checked) address.searchParams.set("t", time());
      else address.searchParams.delete("t");
    }
    if (address) status.textContent = "The link plays a private replay.";
    // Film captures the song that is actually playing; a non-current share
    // must never film another song. Filming is the only use of Web Audio.
    film.hidden =
      !format || !window.jamFilmReady || track.durationSec - time() < 16 || !!castSession ||
      track.id !== currentTrack()?.id;
  }
  startAt.onchange = cue.oninput = showCue;
  // One entry for every share: the player passes the current track, song
  // details pass the displayed record (library, queue, or current). Only the
  // playing track may borrow the live position; any other starts at zero.
  async function openShare(record) {
    if (!record) return;
    const mine = ++shareOpen;
    track = record;
    address = null;
    link.disabled = true;
    $("momentTitle").textContent = record.title;
    $("momentCover").src = "/cover/" + record.id;
    cue.max = Math.max(0, Math.floor(Number(record.durationSec) || 0) - 2);
    startAt.checked = false;
    cue.value = record.id === currentTrack()?.id ? Math.max(0, Math.floor(audio.currentTime)) : 0;
    status.textContent = "Preparing the replay…";
    link.textContent = navigator.share ? "Share song" : "Copy link";
    showCue();
    if (!dialog.open) dialog.showModal();
    try {
      const r = await fetch("/api/share/" + record.id, { method: "POST" });
      if (!r.ok) throw Error();
      const { path } = await r.json();
      if (mine !== shareOpen) return; // a newer open (or a close) supersedes us
      address = new URL(path, location.origin);
      link.disabled = false;
      showCue();
    } catch {
      if (mine !== shareOpen) return;
      status.textContent = "Couldn’t save this replay. Close and try again.";
    }
  }
  window.jamShareSong = openShare;
  $("send").onclick = () => openShare(currentTrack());
  link.onclick = async () => {
    if (!address) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: track.title,
          text: track.title + " · Jellyfish Jam",
          url: address.href,
        });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(address.href);
      status.textContent = "Link copied. Starts at " + fmtDur(time()) + ".";
    } catch {
      $("momentURL").value = address.href;
      $("momentURL").hidden = false;
      $("momentURL").select();
      status.textContent = "Copy the selected link.";
    }
  };
  $("previewCue").onclick = () => {
    playArchive(track, time());
    dialog.close();
  };
  $("closeMoment").onclick = () => dialog.close();
  dialog.onclose = () => {
    shareOpen++; // pending share fetches must not revive a closed dialog
    track = null;
    if (recorder?.state === "recording") recorder.stop();
    player.pause();
    player.removeAttribute("src");
    player.hidden = true;
    if (videoURL) URL.revokeObjectURL(videoURL);
    videoURL = null;
    $("saveClip").hidden = true;
  };

  // Copy the WebGL frame before its drawing buffer is discarded. The film
  // uses the same performance and analyser as the player, without its controls.
  function framePainter(ctx, record, begin) {
    const shade = ctx.createLinearGradient(0, 0, 0, 1280);
    for (const [p, c] of [
      [0, "#04091899"],
      [0.23, "#04091800"],
      [0.55, "#04091800"],
      [1, "#030713f8"],
    ])
      shade.addColorStop(p, c);
    let last = -1;
    return (scene) => {
      const elapsed = audio.currentTime - begin;
      if (elapsed < 0 || Math.floor(elapsed * 30) === last) return;
      last = Math.floor(elapsed * 30);
      const scale = Math.max(720 / scene.width, 1280 / scene.height);
      const w = scene.width * scale,
        h = scene.height * scale;
      ctx.drawImage(scene, (720 - w) / 2, (1280 - h) / 2, w, h);
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 720, 1280);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff3dc";
      ctx.font = "italic 40px Georgia,serif";
      ctx.fillText("Jellyfish Jam", 360, 104);
      const lyric = record.timings?.[lyricLineAt(record, audio.currentTime)];
      ctx.font = "italic 45px Georgia,serif";
      const rows = [];
      for (const word of (lyric?.text || "").split(/\s+/)) {
        if (!rows.length || ctx.measureText(rows.at(-1) + " " + word).width > 590) rows.push(word);
        else rows[rows.length - 1] += " " + word;
      }
      rows
        .slice(-3)
        .reverse()
        .forEach((line, i) => ctx.fillText(line, 360, 949 - 56 * i, 605));
      ctx.font = "bold 35px system-ui";
      ctx.fillText(record.title, 360, 1068, 614);
      ctx.font = "22px monospace";
      ctx.fillStyle = "#ffc292";
      ctx.fillText("radio.vivid.fish", 360, 1120);
      ctx.fillRect(295, 1160, 130 * Math.min(1, elapsed / 15), 3);
    };
  }

  film.onclick = async () => {
    if (!track || !format || recorder || castSession || currentTrack()?.id !== track.id) return;
    // The first film routes this page's sound through a graph until it closes.
    if (!ensureAnalyser() || !analyser) return (status.textContent = "Film isn’t available in this browser.");
    const record = track,
      begin = time();
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 1280;
    const destination = analyser.context.createMediaStreamDestination();
    const stream = canvas.captureStream(30);
    stream.addTrack(destination.stream.getAudioTracks()[0]);
    const parts = [];
    let timer,
      cancelled = false,
      connected = false;
    const done = () => {
      clearInterval(timer);
      window.drawJamFilm = null;
      if (connected) analyser.disconnect(destination);
      stream.getTracks().forEach((t) => t.stop());
      recorder = null;
      startAt.disabled = cue.disabled = film.disabled = $("previewCue").disabled = false;
      film.textContent = "Make 15s film";
    };
    try {
      recorder = new MediaRecorder(stream, { mimeType: format, videoBitsPerSecond: 4500000 });
      analyser.connect(destination);
      connected = true;
      recorder.onerror = () => {
        cancelled = true;
        status.textContent = "Capture stopped. Your replay link still works.";
      };
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType;
        done();
        if (cancelled || record !== track || !parts.length) return;
        engine.pause("film");
        wantsAudio = false;
        if (videoURL) URL.revokeObjectURL(videoURL);
        videoURL = URL.createObjectURL(new Blob(parts, { type }));
        player.src = videoURL;
        player.hidden = false;
        const save = $("saveClip");
        save.href = videoURL;
        save.download =
          "Jellyfish-Jam-" + record.id + "-" + begin + (type.startsWith("video/mp4") ? ".mp4" : ".webm");
        save.hidden = false;
        status.textContent = "Film ready. Save it or play it back here.";
      };
      startAt.disabled = cue.disabled = film.disabled = $("previewCue").disabled = true;
      player.pause();
      player.hidden = $("saveClip").hidden = true;
      status.textContent = "Playing your selection privately. Keep this tab open.";
      playArchive(record, begin);
      const deadline = Date.now() + 35000;
      let started = false;
      timer = setInterval(() => {
        if (started && recorder.state === "inactive") return;
        if (
          document.hidden ||
          Date.now() > deadline ||
          record !== track ||
          currentTrack()?.id !== record.id
        ) {
          cancelled = true;
          if (recorder.state === "recording") recorder.stop();
          else done();
          status.textContent = "Film interrupted. Try again with this tab in front.";
          return;
        }
        if (
          !started &&
          !audio.paused &&
          !audio.seeking &&
          pendingSeek === null &&
          audio.currentTime >= begin
        ) {
          window.drawJamFilm = framePainter(canvas.getContext("2d"), record, begin);
          try {
            recorder.start();
            started = true;
          } catch {
            done();
            status.textContent = "Film capture unavailable. Your link still works.";
            return;
          }
        }
        if (started) {
          film.textContent = Math.max(0, Math.ceil(15 + begin - audio.currentTime)) + "s left";
          if (audio.currentTime >= begin + 15 && recorder.state === "recording") recorder.stop();
        }
      }, 50);
    } catch {
      done();
      status.textContent = "Film capture isn’t supported here. The replay link still works.";
    }
  };
})();
