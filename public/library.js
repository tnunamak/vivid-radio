/* Classic script after the player, downloads.js and collection.js.
   Contract with the page: window.jamLibrary.render(state) on each poll,
   window.jamHeart(track, likedBoolean) -> Promise<boolean>,
   window.jamReplay(track) starts private playback,
   window.jamLibrary.next() -> false when the player should return to live,
   .actions(track), .add(track) and .moreLike(track) open the chosen controls. */
(function (root) {
  "use strict";
  const PAGE = 50, SORTS = [["recent", "Recent"], ["popular", "Popular"], ["liked", "Liked"]];

  function libraryUrl(q, sort, offset) {
    const p = new URLSearchParams({ offset: String(offset), limit: String(PAGE), q, sort });
    return "/api/library?" + p;
  }

  /* DOM-free state machine; the view only draws what it holds. */
  function createStore(io) {
    const s = {
      q: "", sort: "recent", tracks: [], total: 0, loading: false, error: false,
      loaded: false, mix: !!io.mix, playback: null,
      get playingId() { return this.playback?.track.id ?? null; },
    };
    const subs = new Set();
    let gen = 0;
    const emit = () => subs.forEach((f) => f(s));

    async function fetchPage(offset) {
      const g = gen;
      s.loading = true; s.error = false; emit();
      try {
        const data = await io.fetchLibrary(libraryUrl(s.q, s.sort, offset));
        if (g !== gen) return null; // a newer query superseded this one
        const known = new Set(s.tracks.map((t) => t.id));
        const fresh = (data.tracks || []).filter((t) => !known.has(t.id));
        s.tracks = offset === 0 ? (data.tracks || []) : s.tracks.concat(fresh);
        s.total = data.total | 0; s.loaded = true;
        return data.tracks || [];
      } catch {
        if (g === gen) s.error = true;
        return null;
      } finally {
        if (g === gen) { s.loading = false; emit(); }
      }
    }

    // Keep rows on refresh, but never relabel Recent as Liked while a new
    // query is pending, or after a failed connection.
    function query(patch) {
      if ("q" in patch || "sort" in patch) {
        s.tracks = []; s.total = 0; s.loaded = false;
      }
      Object.assign(s, patch); gen++;
      return fetchPage(0);
    }
    const hasMore = () => s.tracks.length < s.total;
    const find = (id) => s.tracks.find((t) => t.id === id);

    /* Refresh page one in place when the station airs something new. */
    async function refresh(liveId) {
      if (s.loading || s.q || s.sort !== "recent") return;
      const g = ++gen;
      try {
        const data = await io.fetchLibrary(libraryUrl("", "recent", 0));
        if (g !== gen || s.q || s.sort !== "recent") return;
        const head = data.tracks || [];
        if (s.total === data.total && !find(liveId) && head.every((t, i) =>
          t.id === s.tracks[i]?.id && t.airedAt === s.tracks[i].airedAt)) return;
        const ids = new Set(head.map((t) => t.id));
        const tail = head.length < data.total ? s.tracks.filter(t => t.id !== liveId && !ids.has(t.id)) : [];
        s.tracks = head.concat(tail);
        s.total = data.total | 0; emit();
      } catch { /* next poll retries */ }
    }

    async function like(track) {
      const started = gen;
      const was = !!track.liked, c = track.likeCount | 0;
      track.liked = !was; track.likeCount = Math.max(0, c + (was ? -1 : 1)); emit();
      let ok = false;
      try { ok = await io.heart(track, !was); } catch { ok = false; }
      if (ok !== true) { track.liked = was; track.likeCount = c; emit(); }
      if (ok && started === gen && s.sort === "liked") await query({});
      return ok === true;
    }

    function play(track, remaining = null) {
      if (io.replay(track) === false) return false;
      s.playback = { track, remaining }; emit();
      return true;
    }

    // An explicit list plays once in the order chosen at Play. Searching,
    // unliking a song or editing the list can't replace the running queue.
    function playSequence(tracks, start = 0) {
      if (!tracks[start]) return false;
      return play(tracks[start], tracks.slice(start + 1));
    }
    function stop() { s.playback = null; emit(); }

    function next() {
      const playback = s.playback;
      if (playback?.remaining) {
        while (playback.remaining.length) {
          const track = playback.remaining.shift();
          if (io.canPlay && !io.canPlay(track)) continue;
          if (play(track, playback.remaining)) return true;
          break;
        }
        stop();
        return false;
      }
      if (!s.mix || !s.playingId) return false;
      const i = s.tracks.findIndex((t) => t.id === s.playingId);
      if (i >= 0 && i + 1 < s.tracks.length) return play(s.tracks[i + 1]);
      if (i >= 0 && hasMore()) {
        fetchPage(s.tracks.length).then((got) => {
          if (s.playback !== playback) return;
          const t = got && got.length ? s.tracks[i + 1] : null;
          if (t) play(t); else if (s.tracks.length > 1) play(s.tracks[0]);
          else stop();
        });
        return true;
      }
      if (s.tracks.length > 1) return play(s.tracks[0]); // wrap
      return false;
    }

    function setMix(on) { s.mix = !!on; io.saveMix && io.saveMix(s.mix); emit(); }

    return {
      s, subscribe: (f) => (subs.add(f), () => subs.delete(f)),
      setQuery: (q) => (q === s.q ? null : query({ q })),
      setSort: (sort) => (sort === s.sort ? null : query({ sort })),
      loadMore: () => (s.loading || !hasMore() ? null : fetchPage(s.tracks.length)),
      reload: () => query({}), refresh, like, play, playSequence, stop, next, setMix, hasMore, find,
    };
  }

  /* ----------------------------------------------------------- view */
  function tags(track) {
    return String(track.tags || "").split(",").map(tag => tag.trim()).filter(Boolean);
  }

  function createView(store, win, fetchLibrary) {
    const { document: doc, jamCollection: collection } = win;
    const publicTrack = collection?.publicTrack;
    const rehearsal = "rehearsal" in (doc.documentElement?.dataset || {});
    const downloads = rehearsal ? null : win.jamDownloads;
    const s = store.s, rows = new Map(), chips = {}, pendingLikes = new Set(), transfers = new Set();
    let host, input, bar, catalog, controls, sounds, mixBtn, nowBar, list, status, more, notice;
    let page = null, editor = null, timer, votes, canCreate = false;
    let saved = new Map(), downloadError = "", downloadRead;
    const airTimes = new Map();
    const online = () => win.navigator?.onLine !== false;
    const canPlay = t => !t.missing && (online() || saved.has(t.id));
    const titleOf = t => t.title || "Untitled song";
    function choiceLabel(t) {
      const row = rows.get(t.id);
      return row?.track === t ? row.parts.title.textContent : titleOf(t);
    }
    const count = n => n + (n === 1 ? " song" : " songs");

    function el(tag, cls, text) {
      const e = doc.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    }
    function button(text, action, cls = "quiet") {
      const b = el("button", cls, text);
      b.type = "button";
      b.addEventListener("click", action);
      return b;
    }
    function field(label, value, tag = "input") {
      const node = el("label", "lib-field", label);
      const input = el(tag, "lib-input");
      input.value = value;
      input.maxLength = tag === "textarea" ? 1000 : 80;
      node.appendChild(input);
      return { node, input };
    }
    function inform(text) {
      notice.textContent = text;
      notice.hidden = !text;
    }

    function mount(h) {
      host = h; h.textContent = "";
      host.classList.add("lib");
      const head = doc.getElementById("wakeHead");
      if (head) head.textContent = "Library";
      const sub = head?.parentNode?.querySelector(".wakesub");
      if (sub) sub.textContent = "Replays are just for you. Everyone else stays live.";

      input = el("input", "lib-search");
      input.type = "search"; input.placeholder = "Search songs, sounds or references";
      input.setAttribute("aria-label", "Search the library");
      input.autocomplete = "off"; input.enterKeyHint = "search"; input.maxLength = 200;
      input.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => store.setQuery(input.value.trim()), 250);
      });
      input.addEventListener("keydown", e => { if (e.key === "Enter") input.blur(); });

      bar = el("div", "lib-bar");
      catalog = el("div", "lib-catalog");
      const seg = el("div", "lib-sorts");
      seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Browse songs");
      for (const [key, label] of SORTS) {
        chips[key] = button(label, () => store.setSort(key), "lib-chip");
        seg.appendChild(chips[key]);
      }
      mixBtn = button("Mix", () => store.setMix(!s.mix), "lib-mix");
      mixBtn.title = "Keep playing these results privately";
      catalog.append(seg, mixBtn);
      sounds = el("div", "lib-sounds");
      if (collection) {
        const nav = el("div", "lib-nav");
        nav.appendChild(button("Playlists", playlists, "quiet lib-playlists"));
        if (downloads) nav.appendChild(button("Downloads", openDownloads, "quiet lib-downloads"));
        catalog.append(nav, sounds);
      }
      controls = el("div", "lib-controls");
      notice = el("div", "lib-notice"); notice.hidden = true; notice.setAttribute("role", "status");
      bar.append(catalog, controls, notice);

      nowBar = el("div", "lib-now"); nowBar.hidden = true; nowBar.setAttribute("role", "status");
      status = el("div", "empty lib-status"); status.setAttribute("role", "status");
      list = el("div", "lib-list");
      more = button("Show more", () => s.error ? store.reload() : store.loadMore(), "showearlier lib-more");
      more.hidden = true;
      if (typeof IntersectionObserver === "function") {
        new IntersectionObserver(entries => {
          if (!page && !editor && !s.error && entries.some(entry => entry.isIntersecting)) store.loadMore();
        }, { rootMargin: "240px" }).observe(more);
      }
      host.append(input, bar, nowBar, list, status, more);
      if (collection) {
        checkAccess();
        if (downloads) {
          downloads.subscribe(refreshDownloads);
          refreshDownloads();
        }
        win.addEventListener("focus", checkAccess);
        win.addEventListener("online", reconnect);
        win.addEventListener("offline", () => {
          canCreate = false;
          if (page?.kind === "playlist") page.loading = false;
          draw();
        });
        win.addEventListener("storage", e => {
          if (!page || (e.key && e.key !== "jj.listener" && !e.key.startsWith("jj.playlists."))) return;
          if (page.kind === "playlist" || page.kind === "playlists") {
            playlists();
            inform("Your playlists changed in another tab.");
          }
        });
      }
    }

    async function checkAccess() {
      if (rehearsal) return;
      try { await collection.room(win); canCreate = true; }
      catch { canCreate = false; }
      draw();
    }

    function reconnect() {
      checkAccess();
      if (!editor && page?.kind === "playlist") openPlaylist(page.id);
      if (s.error) store.reload();
    }

    function refreshDownloads() {
      const read = downloadRead = downloads.list().then(items => {
        if (read !== downloadRead) return;
        saved = new Map(items.filter(publicTrack).map(t => [t.id, { ...t }]));
        downloadError = "";
      }).catch(() => {
        if (read !== downloadRead) return;
        downloadError = "Couldn’t check downloads on this device.";
      }).finally(draw);
      return read;
    }

    function selected() {
      if (!page) return s.tracks;
      if (page.kind === "downloads") return [...saved.values()];
      if (page.kind !== "playlist" || page.loading) return [];
      return page.list.ids.map(id =>
        (online() && page.tracks.get(id)) || saved.get(id) || { id, missing: true });
    }

    function back() {
      if (!editor) return;
      const { panel, origin } = editor;
      editor = null;
      panel.remove();
      draw();
      if (origin?.isConnected && !origin.closest("[hidden]")) origin.focus();
      else (page ? controls.querySelector("button") : input)?.focus();
    }

    function edit(title) {
      const origin = editor?.origin || doc.activeElement;
      editor?.panel.remove();
      const panel = el("section", "lib-editor");
      const heading = el("h3", "lib-heading", title);
      heading.tabIndex = -1;
      const message = el("div", "lib-notice");
      message.setAttribute("role", "status");
      const body = el("div", "lib-fields");
      const view = editor = { origin, panel, body, message };
      panel.append(button("Back", back, "quiet lib-back"), heading, body, message);
      panel.addEventListener("keydown", e => {
        if (e.key === "Escape") { e.stopPropagation(); back(); }
      });
      inform("");
      host.appendChild(panel);
      draw();
      heading.focus();
      return view;
    }

    function go(next) {
      if (editor) back();
      page = next;
      inform("");
      controls.replaceChildren();
      if (page) {
        const previous = page.kind === "playlist" ? playlists : () => { go(null); input.focus(); };
        const backBtn = button(page.kind === "playlist" ? "All playlists" : "Back to library", previous, "quiet lib-back");
        const heading = el("h3", "lib-heading", page.title);
        heading.tabIndex = -1;
        controls.append(backBtn, heading);
        draw();
        heading.focus();
      } else draw();
    }

    function search(term) {
      clearTimeout(timer);
      go(null);
      input.value = term;
      store.setQuery(term);
      input.focus();
    }

    function songMenu(t, description) {
      if (!publicTrack(t)) {
        edit("Save").message.textContent = "Only a public recording can be saved here.";
        return;
      }
      const { body } = edit(choiceLabel(t));
      description ||= [tags(t)[0], t.durationSec ? fmt.dur(t.durationSec) : ""].filter(Boolean).join(" · ");
      body.append(el("p", "lib-copy", description), button("Add to playlist", () => add(t)));
      if (downloads) {
        const action = button("", () => saved.has(t.id) ? confirmRemoval(t) : transfer(t, false), "quiet lib-download");
        editor.transfer = { action, track: t };
        body.appendChild(action);
      }
      editor.station = button("More like this", () => moreLike(t), "quiet lib-station");
      body.appendChild(editor.station);
      const sounds = el("div", "lib-sounds");
      const terms = tags(t);
      for (const term of terms) sounds.appendChild(button(term, () => search(term), "lib-chip"));
      if (terms.length) body.append(el("h4", "", "Find this sound"), sounds);
      const credits = new Set();
      for (const group of [t.references, t.templates]) {
        if (!Array.isArray(group)) continue;
        for (const ref of group) if (ref?.artist && typeof ref.artist === "string") credits.add(ref.artist);
      }
      if (credits.size) {
        body.appendChild(el("h4", "", "Musical references"));
        for (const name of credits) body.appendChild(button(name, () => search(name), "quiet lib-credit"));
      }
      draw();
    }

    function confirmRemoval(track) {
      const view = edit("Remove this download?");
      const confirm = button("Remove from this device", async () => {
        confirm.disabled = true;
        await transfer(track, true);
        if (view === editor && !saved.has(track.id)) {
          back(); inform("Download removed.");
        } else confirm.disabled = false;
      }, "quiet lib-delete");
      view.body.append(el("p", "lib-copy", "Removing “" + titleOf(track) + "” won’t change your likes or playlists."), confirm);
    }

    async function transfer(track, remove) {
      if (transfers.has(track.id)) return;
      const view = editor;
      transfers.add(track.id);
      view.message.textContent = "";
      draw();
      try {
        const before = downloadRead;
        if (remove) await downloads.remove(track.id);
        else await downloads.save(track);
        // A committed change already notifies subscribers. An idempotent save
        // can finish without a notification, so check in that case only.
        await (downloadRead === before ? refreshDownloads() : downloadRead);
        if (editor === view) view.message.textContent = downloadError ||
          (remove ? "Download removed. Playlists stay as they were." : "Available offline on this device.");
      } catch (error) {
        if (editor === view) view.message.textContent = error.message || "Couldn’t update the download.";
      } finally {
        transfers.delete(track.id);
        draw();
      }
    }

    function playlists() {
      go({ kind: "playlists", title: "Playlists" });
      let source;
      try { source = collection.openPlaylists(win); }
      catch (error) { inform(error.message); return; }
      controls.append(el("p", "lib-copy", downloads
        ? "Saved in this browser. Download songs separately for offline listening." : "Saved in this browser."),
        button("New playlist", () => namePlaylist(source), "primary"));
      for (const p of source.lists) {
        const item = button("", () => openPlaylist(p.id), "quiet lib-item");
        item.append(el("b", "", p.name), el("span", "", count(p.ids.length)));
        controls.appendChild(item);
      }
    }

    function add(t) {
      if (!publicTrack(t)) {
        edit("Add to playlist").message.textContent = "Only a public recording can be added here.";
        return;
      }
      const view = edit("Add to playlist");
      view.body.appendChild(el("p", "lib-copy", choiceLabel(t)));
      let source;
      try { source = collection.openPlaylists(win); }
      catch (error) { view.message.textContent = error.message; return; }
      for (const p of source.lists) {
        const contains = p.ids.includes(t.id);
        const option = button(p.name + (contains ? " · Added" : ""), () => {
          try { source.add(p.id, t.id); }
          catch (error) { view.message.textContent = error.message; return; }
          added(p.name);
        }, "quiet lib-item");
        option.disabled = contains;
        view.body.appendChild(option);
      }
      namePlaylist(source, null, t);
    }

    function added(name) {
      back();
      // The song sheet can open over an existing playlist. Same-tab edits
      // never trigger a browser storage event.
      if (page?.kind === "playlist") openPlaylist(page.id);
      else if (page?.kind === "playlists") playlists();
      inform("Added to “" + name + "”.");
    }

    function namePlaylist(source, list, track) {
      const view = track ? editor : edit(list ? "Rename playlist" : "New playlist");
      const name = field(list ? "Playlist name" : "New playlist name", list?.name || "");
      const form = el("form", "lib-fields");
      name.input.required = true;
      const submit = el("button", "primary", list ? "Save name" : track ? "Create and add" : "Create playlist");
      submit.type = "submit";
      form.append(name.node, submit);
      form.addEventListener("submit", e => {
        e.preventDefault();
        let result;
        try {
          if (list) source.rename(list.id, name.input.value);
          else result = source.create(name.input.value, track?.id);
        } catch (error) { view.message.textContent = error.message; return; }
        if (track) added(result.name);
        else openPlaylist(list?.id || result.id);
      });
      view.body.appendChild(form);
      if (!track || !source.lists.length) name.input.focus();
    }

    function deletePlaylist({ source, list }) {
      const view = edit("Delete “" + list.name + "”?");
      view.body.append(el("p", "lib-copy", "Your likes and downloads will stay."),
        button("Delete playlist", () => {
          try { source.drop(list.id); }
          catch (error) { view.message.textContent = error.message; return; }
          playlists();
        }, "quiet lib-delete"));
    }

    function changeOrder(index, by) {
      const { source, id } = page;
      try {
        if (by) source.move(id, index, by);
        else source.remove(id, index);
      } catch (error) { inform(error.message); return; }
      page.list = source.lists.find(p => p.id === id);
      draw();
      const target = list.children[Math.min(index + by, page.list.ids.length - 1)];
      const part = by < 0 ? "up" : by > 0 ? "down" : "remove";
      const control = target?.parts[part];
      (control && !control.disabled ? control : page.edit).focus();
      if (!by) inform("Removed from this playlist.");
    }

    function openDownloads() {
      go({ kind: "downloads", title: "Downloads" });
      const link = el("a", "quiet lib-offline", "Open offline player");
      link.href = "/downloads.html";
      controls.appendChild(link);
      refreshDownloads();
    }

    async function openPlaylist(id) {
      let source;
      try { source = collection.openPlaylists(win); }
      catch (error) { inform(error.message); return; }
      const list = source.lists.find(p => p.id === id);
      if (!list) { playlists(); inform("That playlist is no longer here."); return; }
      const current = { kind: "playlist", title: list.name, source, id, list, tracks: new Map(), loading: true };
      go(current);
      const actions = el("div", "lib-actions");
      current.play = button("Play playlist", () => store.playSequence(selected().filter(canPlay)), "primary");
      current.station = button("More like this", () => {
        const { name, ids } = current.list;
        compose(name + " · " + count(ids.length), ids.map(track => ({ track })));
      }, "quiet lib-station");
      current.edit = button("Edit playlist", () => { current.editing = !current.editing; draw(); });
      current.rename = button("Rename", () => namePlaylist(source, current.list));
      current.drop = button("Delete", () => deletePlaylist(current), "quiet lib-delete");
      current.detail = el("p", "lib-copy");
      actions.append(current.play, current.station, current.edit, current.rename, current.drop);
      controls.append(current.detail, actions);
      draw();
      if (online()) {
        try { current.tracks = await collection.lookup(list.ids, fetchLibrary); }
        catch { current.failed = true; }
      }
      if (page !== current) return;
      current.loading = false;
      draw();
    }

    function moreLike(track) {
      if (rehearsal) return;
      if (!collection.validId(track?.id) || (!publicTrack(track) && !collection.validId(track.station))) {
        edit("More like this").message.textContent = "This recording is unavailable.";
        return;
      }
      const ref = { track: track.id };
      if ("station" in track) ref.station = track.station;
      return compose(choiceLabel(track), [ref]);
    }

    async function compose(label, refs) {
      const view = edit("More like this");
      view.message.textContent = "Checking your private room…";
      let submit;
      try { submit = await collection.stationDraft(win, refs); }
      catch (error) { view.message.textContent = error.message; return; }
      if (editor !== view) return;
      view.message.textContent = "";
      const name = field("Station name (optional)", "");
      const note = field("What would you keep or change?", "More like this", "textarea");
      const link = el("a", "quiet", "Open My stations");
      link.href = "/studio/listen.html";
      const accept = button("Create private station", async () => {
        if (accept.disabled || editor !== view) return;
        accept.disabled = true;
        view.message.textContent = "Creating your station…";
        try {
          const id = await submit(name.input.value, note.input.value);
          if (editor !== view) return;
          link.addEventListener("click", () => {
            try { win.sessionStorage.setItem("jj-private-active", id); } catch { /* choose it in My stations */ }
          });
          view.body.replaceChildren(link);
          view.message.textContent = "Station saved. Open My stations and press Play to make the first song.";
          link.focus();
        } catch (error) {
          view.message.textContent = error.message;
          if (submit.sent) view.body.appendChild(link);
          else accept.disabled = false;
        }
      }, "primary lib-create");
      view.body.append(el("p", "lib-source", label),
        el("p", "lib-copy", "Use this sound for a new station in your private room. Shared radio stays the same."),
        name.node, note.node, accept);
    }

    // Keep one row per recording across polls, including a changed like,
    // a new airing or a move in the playlist. No buttons inside buttons.
    function buildRow() {
      const row = el("div", "lib-row");
      const img = el("img", "lib-art"); img.loading = "lazy"; img.alt = "";
      const title = el("b"), sub = el("span", "lib-meta");
      const txt = el("span", "lib-info"); txt.append(title, sub);
      const play = button("", () => {
        if (!canPlay(row.track)) return;
        if (page) store.playSequence(selected().slice(row.index).filter(canPlay));
        else if (online()) store.play(row.track);
        else store.playSequence([row.track]);
      }, "lib-play");
      play.append(img, txt);
      const heart = button("", () => toggleLike(row.track), "lib-heart");
      const options = button("•••", () => songMenu(row.track, sub.textContent), "lib-options");
      row.append(play, heart, options);
      row.parts = { play, img, title, sub, heart, options };
      return row;
    }

    function orderButtons(row) {
      const group = el("div", "lib-order");
      const up = button("↑", () => changeOrder(row.index, -1));
      const down = button("↓", () => changeOrder(row.index, 1));
      const remove = button("Remove", () => changeOrder(row.index, 0), "quiet lib-delete");
      group.append(up, down, remove);
      row.appendChild(group);
      Object.assign(row.parts, { group, up, down, remove });
    }

    async function toggleLike(t) {
      if (!online() || pendingLikes.has(t.id)) return;
      pendingLikes.add(t.id);
      const ok = await store.like(t);
      pendingLikes.delete(t.id);
      if (ok && votes) {
        if (t.liked) votes.mine.add(t.id);
        else votes.mine.delete(t.id);
        votes.counts = { ...votes.counts, [t.id]: t.likeCount };
      }
      if (!ok) inform("Couldn’t update Liked. Try again.");
      draw();
    }

    function fillRow(row, t, index, version) {
      row.track = t; row.index = index;
      const { play, img, title, sub, heart, options } = row.parts;
      const playing = s.playingId === t.id && !t.missing;
      const editing = !!page?.editing;
      const downloaded = saved.has(t.id);
      if (collection && !publicTrack(t)) t.missing = true;
      syncRecording(t);
      const sig = [t.title, t.tags, t.durationSec, t.liked, t.likeCount, t.airedAt, playing, editing,
        t.missing, version, downloaded, online(), pendingLikes.has(t.id), index, page?.list?.ids.length].join("|");
      if (row.dataset.sig === sig) return;
      row.dataset.sig = sig;
      row.classList.toggle("lib-playing", playing);
      img.hidden = t.missing || !online();
      if (!img.hidden && !img.src) img.src = "/cover/" + t.id;
      const suffix = version ? " · " + version : "";
      const label = t.missing ? "Unavailable song " + (index + 1) : titleOf(t) + suffix;
      title.textContent = label;
      sub.textContent = t.missing ? (!online() || page?.failed ? "No download on this device" : "Recording unavailable")
        : [tags(t)[0], playing ? "Private replay" : fmt.when(t), t.durationSec ? fmt.dur(t.durationSec) : "",
          downloaded ? "Downloaded" : ""].filter(Boolean).join(" · ");
      play.disabled = !canPlay(t) || editing;
      play.setAttribute("aria-label", "Play privately · " + label + " · " + sub.textContent);
      heart.hidden = t.missing || editing;
      heart.disabled = !online() || pendingLikes.has(t.id) || typeof t.liked !== "boolean";
      heart.classList.toggle("liked", !!t.liked);
      heart.setAttribute("aria-pressed", String(!!t.liked));
      heart.setAttribute("aria-label", (t.liked ? "Unlike " : "Like ") + label);
      heart.textContent = (t.liked ? "♥" : "♡") + (t.likeCount ? " " + t.likeCount : "");
      options.hidden = !collection || t.missing || editing;
      options.setAttribute("aria-label", "Options for " + label);
      if (editing && !row.parts.group) orderButtons(row);
      if (row.parts.group) row.parts.group.hidden = !editing;
      if (editing) {
        const { up, down, remove } = row.parts;
        up.disabled = index === 0; down.disabled = index === page.list.ids.length - 1;
        up.setAttribute("aria-label", "Move " + label + " up");
        down.setAttribute("aria-label", "Move " + label + " down");
        remove.setAttribute("aria-label", "Remove " + label + " from playlist");
      }
    }

    function drawEditor() {
      if (editor.station) editor.station.hidden = !canCreate || !online();
      if (editor.transfer) {
        const { action, track } = editor.transfer;
        const remove = saved.has(track.id), busy = transfers.has(track.id);
        action.disabled = busy || (!online() && !remove);
        action.textContent = busy ? "Updating download…" : remove ? "Remove download" : "Download";
      }
    }

    function drawPlaylist(tracks) {
      if (!page.play) return;
      const n = page.list.ids.length, available = tracks.filter(canPlay).length;
      const offline = !online() || page.failed;
      page.detail.textContent = page.loading ? "Opening playlist…" : !n ? "Add songs from the options beside each title."
        : available < n ? count(available) + " available · " + (n - available) + (offline ? " without a download" : " unavailable")
        : count(n) + " · Plays once in order";
      page.play.hidden = !!page.editing;
      page.play.disabled = !available;
      page.play.textContent = available < n ? "Play available songs" : "Play playlist";
      page.edit.textContent = page.editing ? "Done editing" : "Edit playlist";
      page.rename.hidden = page.drop.hidden = !page.editing;
      page.station.hidden = !!page.editing || !canCreate || offline || !n;
      page.station.disabled = n > 100 || page.list.ids.some(id => !page.tracks.has(id));
      if (!page.station.hidden && page.station.disabled && !page.loading)
        page.detail.textContent += n > 100 ? " · A station takes up to 100 songs." : " · A station needs every original song.";
    }

    function draw() {
      if (!host) return;
      if (editor) {
        for (const part of [bar, nowBar, input, status, list, more]) part.hidden = true;
        drawEditor(); return;
      }
      bar.hidden = list.hidden = false;
      input.hidden = catalog.hidden = !!page;
      controls.hidden = !page;
      for (const [key, b] of Object.entries(chips)) {
        b.setAttribute("aria-pressed", String(s.sort === key));
        b.classList.toggle("on", s.sort === key);
      }
      mixBtn.setAttribute("aria-pressed", String(s.mix));
      mixBtn.classList.toggle("on", s.mix);
      const playing = s.playback;
      nowBar.hidden = !playing;
      if (playing) nowBar.textContent = (s.mix && !playing.remaining ? "Personal mix · " : "Private replay · ") + titleOf(playing.track);

      const tracks = selected();
      if (page?.kind === "playlist") drawPlaylist(tracks);
      if (collection && !page) {
        const terms = s.q ? [] : [...new Set(tracks.map(t => tags(t)[0]).filter(Boolean))].slice(0, 4);
        if (sounds.dataset.terms !== JSON.stringify(terms)) {
          sounds.dataset.terms = JSON.stringify(terms);
          sounds.replaceChildren(...terms.map(term => button(term, () => search(term), "lib-chip")));
        }
      }
      const titles = new Map(), shortIds = new Map();
      for (const t of tracks) {
        const title = titleOf(t), short = String(t.id).slice(-6);
        titles.set(title, (titles.get(title) || 0) + 1);
        shortIds.set(short, (shortIds.get(short) || 0) + 1);
      }
      const want = new Set(tracks.map(t => t.id));
      for (const [id, row] of rows) if (!want.has(id)) { row.remove(); rows.delete(id); }
      tracks.forEach((t, i) => {
        let row = rows.get(t.id);
        if (!row) { row = buildRow(); rows.set(t.id, row); }
        const short = String(t.id).slice(-6);
        const version = shortIds.get(short) > 1 ? t.id : short;
        fillRow(row, t, i, titles.get(titleOf(t)) > 1 ? version : "");
        if (list.children[i] !== row) list.insertBefore(row, list.children[i] || null);
      });
      list.setAttribute("aria-busy", String(!!(page ? page.loading : s.loading)));
      list.classList.toggle("lib-stale", !page && s.loading && s.loaded);

      let message = "";
      if (page?.kind === "downloads") message = downloadError || (!tracks.length ? "Download a song from its options to listen offline." : "");
      else if (page?.failed) message = "Couldn’t reach the library. Only downloads can play.";
      else if (!page) {
        if (s.error) message = "Couldn’t reach the library." + (downloads ? " You can still open your downloads." : "");
        else if (!s.loaded) message = "Opening the library…";
        else if (!tracks.length) message = s.q ? "No songs match “" + s.q + "”."
          : s.sort === "liked" ? "Songs you like will collect here." : "No songs yet.";
      }
      status.hidden = !message; status.textContent = message;
      more.hidden = !!page || (!s.error && !store.hasMore());
      more.disabled = s.loading;
      more.textContent = s.error ? "Try again" : s.loading ? "Loading…" : "Show more (" + (s.total - s.tracks.length) + ")";
    }

    function syncRecording(t) {
      if (t.missing) return false;
      let changed = false;
      const at = airTimes.get(t.id);
      if (Number.isFinite(at) && (!Number.isFinite(t.airedAt) || t.airedAt < at)) {
        t.airedAt = at; changed = true;
      }
      if (votes && !pendingLikes.has(t.id)) {
        const liked = votes.mine.has(t.id), total = votes.counts[t.id] || 0;
        if (liked !== t.liked || total !== t.likeCount) {
          t.liked = liked; t.likeCount = total; changed = true;
        }
      }
      return changed;
    }

    // One recording may be in Liked, a playlist and Downloads at the same
    // time. Refresh its facts without ever changing playlist membership.
    function update(state) {
      if (!state) return;
      if (state.myLikes) votes = { mine: new Set(state.myLikes), counts: state.likes || {} };
      airTimes.clear();
      if (state.current) airTimes.set(state.current.id, state.current.startedAt);
      for (const t of state.history || []) if (!airTimes.has(t.id)) airTimes.set(t.id, t.airedAt);
      if (editor) return;
      let changed = false;
      for (const t of selected()) if (syncRecording(t)) changed = true;
      if (changed) draw();
    }

    store.subscribe(draw);
    return { mount, draw, update, canPlay, actions: songMenu, add, moreLike, isMounted: () => !!host };
  }

  /* ---------------------------------------------------------- wiring */
  const fmt = {
    dur(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); },
    when(t) {
      if (t.airedAt === null) return "Not aired yet";
      if (!Number.isFinite(t.airedAt)) return "Air date unknown";
      return new Date(t.airedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    },
  };

  function init(win) {
    let saved = false;
    try { saved = win.localStorage.getItem("jamLibMix") === "1"; } catch { /* private mode */ }
    async function fetchLibrary(url) {
      const r = await win.fetch(url, {
        headers: { "X-Jam-Listener": win.jamListener }, cache: "no-store", signal: win.AbortSignal?.timeout?.(12000),
      });
      if (!r.ok) throw new Error("library " + r.status);
      return r.json();
    }
    const store = createStore({
      mix: saved,
      saveMix: on => { try { win.localStorage.setItem("jamLibMix", on ? "1" : "0"); } catch { /* ignore */ } },
      fetchLibrary,
      heart: (t, on) => win.jamHeart(t, on),
      replay: t => win.jamReplay(t),
      canPlay: t => view.canPlay(t),
    });
    const view = createView(store, win, fetchLibrary);
    let lastHead = null, lastLikes;
    return {
      render(state) {
        const host = win.document.getElementById("history");
        if (!host) return;
        if (!view.isMounted() || !host.classList.contains("lib")) {
          view.mount(host); view.draw(); store.reload();
        }
        if (state?.myLikes) {
          const signature = state.myLikes.join(",");
          if (lastLikes !== undefined && lastLikes !== signature && store.s.sort === "liked") store.reload();
          lastLikes = signature;
        }
        view.update(state);
        const head = state?.history?.[0];
        if (head && (head.id !== lastHead?.id || head.airedAt !== lastHead?.airedAt)) {
          store.refresh(state.current?.id);
          lastHead = head;
        }
      },
      stop: store.stop, next: store.next, actions: view.actions, add: view.add, moreLike: view.moreLike,
    };
  }

  const api = { createStore, libraryUrl, init };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && root.document) root.jamLibrary = init(root);
})(typeof window !== "undefined" ? window : null);
