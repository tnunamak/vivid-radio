/* Classic script after the player, downloads.js and collection.js.
   Contract with the page: window.jamLibrary.render(state) while the Library
   is open and .observe(state) on every poll, window.jamHeart(track, liked)
   -> Promise<boolean>. With window.jamPlayer the queue belongs to the player:
   jamPlayer.playQueue(tracks, {start, shuffle, context}); .playNext and
   .enqueue only add, and while .queue().waiting the list waits for an explicit
   start that .showQueue() offers. Without it,
   window.jamReplay(track) starts private playback and
   window.jamLibrary.next() -> false when the player should return to live.
   .actions(track), .add(track), .startStation(track) open the chosen controls;
   .canStartStation(track) says whether to show that entry, and
   .heard(track, {seconds, occurrence}) reports audible listening. */
(function (root) {
  "use strict";
  const PAGE = 50, SORTS = [["recent", "Recent"], ["popular", "Popular"]];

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
      if (io.queue) return playSequence([track]);
      if (io.replay(track) === false) return false;
      s.playback = { track, remaining }; emit();
      return true;
    }

    // An explicit list plays once in the order chosen at Play. Searching,
    // unliking a song or editing the list can't replace the running queue.
    // With the page's player, the order is handed over whole and the player
    // owns every boundary after that.
    function playSequence(tracks, start = 0, options = {}) {
      if (!tracks[start]) return false;
      if (io.queue) {
        const list = tracks.slice();
        if (io.queue(list, { start, shuffle: !!options.shuffle, context: options.context || null }) === false) return false;
        s.playback = { track: list[start], remaining: null, external: true }; emit();
        return true;
      }
      let order = tracks.slice(start);
      if (options.shuffle) order = shuffle(tracks.slice(), io.random);
      if (io.replay(order[0]) === false) return false;
      s.playback = { track: order[0], remaining: order.slice(1) }; emit();
      return true;
    }
    function stop() { s.playback = null; emit(); }

    // Follow what the player says is playing privately, so the row matches.
    function follow(state) {
      if (!io.queue || !state) return;
      const track = state.mode === "private" && state.desired !== "stopped" ? state.track : null;
      if ((track?.id ?? null) === s.playingId) return;
      s.playback = track ? { track, remaining: null, external: true } : null;
      emit();
    }

    function next() {
      const playback = s.playback;
      if (playback?.external) return false;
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
      reload: () => query({}), refresh, like, play, playSequence, stop, next, follow, setMix, hasMore, find,
    };
  }

  function shuffle(list, random = Math.random) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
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
    let host, input, bar, catalog, controls, sounds, mixBtn, nowBar, list, status, more, notice, shelf = {};
    let page = null, editor = null, timer, votes, undo = null;
    let saved = new Map(), downloadError = "", downloadRead, damaged = [];
    // Liked music follows the station's list of hearts, newest first. A
    // remembered copy covers a cold or offline start until the next poll.
    let likedIds = collection?.liked(win) || [], likedFresh = false;
    let locks;
    try { locks = win.navigator?.locks; } catch { /* each tab then works alone */ }
    const keeper = downloads?.createKeeper ? downloads.createKeeper({
      downloads, wants, locks, network: override => downloads.network(win.navigator, rules(), override),
      busy: () => ["buffering", "preparing"].includes(playerState?.observed) && playerState?.desired === "playing",
    }) : null;
    let playerState = null, started = false;
    const rules = () => collection.offlineRules(win);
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
    // A notice can carry one Undo for the change it reports.
    function inform(text, reverse) {
      notice.replaceChildren();
      notice.textContent = text;
      notice.hidden = !text;
      undo = reverse || null;
      if (reverse) notice.appendChild(button("Undo", () => { const fn = undo; undo = null; inform(""); fn(); }, "quiet lib-undo"));
    }
    function size(bytes) {
      if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
      return bytes >= 1e9 ? (bytes / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(bytes / 1e6)) + " MB";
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
      sounds = el("div", "lib-sounds");
      if (collection) {
        // The listener's own collections come first and stay one tap away.
        const nav = el("div", "lib-nav");
        nav.setAttribute("role", "group"); nav.setAttribute("aria-label", "Your music");
        shelf.liked = button("Liked music", () => openList("liked"), "quiet lib-shelf lib-liked");
        shelf.playlists = button("Playlists", playlists, "quiet lib-shelf lib-playlists");
        shelf.recent = button("Recently heard", () => openList("recent"), "quiet lib-shelf lib-recent");
        nav.append(shelf.liked, shelf.playlists, shelf.recent);
        if (downloads) {
          shelf.downloads = button("Downloads", openDownloads, "quiet lib-shelf lib-downloads");
          nav.appendChild(shelf.downloads);
        }
        catalog.append(nav, seg, mixBtn, sounds);
      } else catalog.append(seg, mixBtn);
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
        if (downloads) {
          if (!started) downloads.subscribe(refreshDownloads);
          refreshDownloads();
          keeper?.subscribe(() => {
            if (page?.kind === "downloads" && !editor) drawStorage();
            else if (page?.play && !editor) draw();
            drawShelf();
          });
        }
        win.addEventListener("online", reconnect);
        win.addEventListener("offline", () => {
          if (page?.ids) page.loading = false;
          draw();
        });
        win.addEventListener("storage", e => {
          if (!page || (e.key && e.key !== "jj.listener" && !e.key.startsWith("jj.playlists."))) return;
          if (page.kind === "playlist" || page.kind === "playlists") {
            if (page.kind === "playlist") openPlaylist(page.id); else playlists();
            inform("Your playlists changed in another tab.");
          }
        });
      }
    }

    function reconnect() {
      draw();
      if (!editor && page?.ids) refreshPage();
      if (s.error) store.reload();
    }

    function refreshDownloads() {
      const read = downloadRead = (downloads.inventory ? downloads.inventory().then(stock => {
        damaged = stock.damaged;
        return stock.files.map(row => ({ ...row.track, keep: row.keep !== false, via: row.via || [] }));
      }) : downloads.list()).then(items => {
        if (read !== downloadRead) return;
        saved = new Map(items.filter(publicTrack).map(t => [t.id, { ...t, keep: t.keep !== false }]));
        downloadError = "";
      }).catch(() => {
        if (read !== downloadRead) return;
        downloadError = "Couldn’t check downloads on this device.";
      }).finally(() => { if (page?.kind === "downloads" && !editor) drawStorage(); draw(); });
      return read;
    }

    /* ------------------------------------------------ offline rules */
    const heardIds = () => collection.heard(win).map(item => item.id);
    // Why a copy is on this device, from the rules as they are now.
    function reasons(id, r = rules()) {
      const out = [];
      if (r.liked && likedIds.includes(id)) out.push("liked");
      for (const list of collection.playlists(win))
        if (r.lists.includes(list.id) && list.ids.includes(id)) out.push("list:" + list.id);
      if (r.recent && heardIds().slice(0, r.shelf).includes(id)) out.push("recent");
      return out;
    }
    function reasonText(reason) {
      if (reason === "liked") return "Liked";
      if (reason === "recent") return "Recently heard";
      const list = collection.playlists(win).find(p => "list:" + p.id === reason);
      return list ? "In “" + list.name + "”" : "";
    }
    function whySaved(t) {
      const copy = saved.get(t.id);
      if (!copy) return reasons(t.id).length && collection.skippedOffline(win).includes(t.id)
        ? "You removed this from this device, so it won’t download automatically. Download brings it back." : "";
      const parts = [copy.keep ? "Kept by you" : "", ...reasons(t.id).map(reasonText)].filter(Boolean);
      return "On this device · " + (parts.length ? parts.join(" · ") : "No longer in a kept collection");
    }

    // The keeper asks what the switched-on rules want, most durable first:
    // chosen playlists in order, then likes newest first, then the recent shelf.
    async function wants() {
      const r = rules(), limitBytes = r.limitMB * 1e6;
      const active = r.liked || r.recent || r.lists.length > 0;
      if (!active) return { active, items: [], limitBytes, settled: false };
      if (!online()) return { active, items: [], limitBytes, settled: false, reason: "Waiting for a connection" };
      const items = [];
      for (const list of collection.playlists(win))
        if (r.lists.includes(list.id)) for (const id of list.ids) items.push({ id, reasons: ["list:" + list.id] });
      if (r.liked) for (const id of likedIds) items.push({ id, reasons: ["liked"] });
      if (r.recent) for (const id of heardIds().slice(0, r.shelf)) items.push({ id, reasons: ["recent"] });
      // A song the listener removed is not fetched again. A copy that is
      // still here keeps its reasons, so rotation and limits are unchanged.
      const skip = new Set(collection.skippedOffline(win));
      for (let i = items.length - 1; i >= 0; i--) if (skip.has(items[i].id) && !saved.has(items[i].id)) items.splice(i, 1);
      const missing = [...new Set(items.map(item => item.id))].filter(id => collection.validId(id) && !saved.has(id));
      let tracks = new Map();
      if (missing.length) {
        try { tracks = await collection.lookup(missing, fetchLibrary); }
        catch { return { active, items: [], limitBytes, settled: false, reason: "Couldn’t reach the library", retry: true }; }
      }
      return {
        active, limitBytes,
        items: items.filter(item => saved.has(item.id) || tracks.has(item.id))
          .map(item => ({ ...item, track: tracks.get(item.id) || saved.get(item.id) })),
        // A song is released from the recent shelf only when every other
        // reason to keep it is known.
        settled: !r.liked || likedFresh,
      };
    }

    function ruleOf(kind, id) {
      const r = rules();
      return kind === "liked" ? r.liked : kind === "recent" ? r.recent : r.lists.includes(id);
    }
    // Starting a rule saves future songs. Stopping one asks what to do with
    // the copies only that rule was keeping.
    function setRule(kind, id, on, after) {
      const change = r => kind === "liked" ? { liked: on } : kind === "recent" ? { recent: on }
        : { lists: on ? [...r.lists, id] : r.lists.filter(x => x !== id) };
      const apply = () => {
        try { collection.setOfflineRules(win, change(rules())); }
        catch (error) { inform(error.message); return false; }
        if (on) keeper?.start();
        else keeper?.kick(0);
        return true;
      };
      if (on) { if (apply()) after?.(); return; }
      const reason = kind === "list" ? "list:" + id : kind;
      const only = [...saved.values()].filter(t => !t.keep && reasons(t.id).every(x => x === reason) && reasons(t.id).length);
      if (!only.length) { if (apply()) after?.(); return; }
      const bytes = only.reduce((n, t) => n + (t.bytes || 0), 0);
      const name = kind === "liked" ? "Liked music" : kind === "recent" ? "Recently heard" : reasonText(reason).slice(3);
      const view = edit("Stop keeping " + name + " offline?");
      view.body.append(el("p", "lib-copy", "New songs won’t download. " + count(only.length) + " (" + size(bytes) +
        ") are on this device only because of this. Other songs stay."),
      button("Stop and keep these songs", async () => {
        // Protect first, so no cleanup in any tab can release them in between.
        let failed = 0;
        for (const t of only) { try { await downloads.mark(t.id, true); } catch { failed++; } }
        if (failed) { view.message.textContent = "Couldn’t keep " + count(failed) + ". Nothing was stopped."; return; }
        if (!apply()) return;
        back(); after?.(); inform("Stopped. " + count(only.length) + " kept on this device.");
      }, "primary"),
      button("Stop and free " + size(bytes), async () => {
        if (!apply()) return;
        let left = 0;
        // A Keep pressed meanwhile, here or in another tab, wins.
        for (const t of only) { try { await downloads.release(t.id); } catch { left++; } }
        back(); after?.();
        inform(left ? "Stopped. Couldn’t remove " + count(left) + ". Try again from Downloads." : "Stopped and freed " + size(bytes) + ".");
      }, "quiet lib-delete"));
    }

    /* ------------------------------------------------- navigation */
    function selected() {
      if (!page) return s.tracks;
      if (page.kind === "downloads") return [...saved.values()];
      if (!page.ids || page.loading) return [];
      const term = page.term?.toLowerCase() || "";
      return page.ids().map(id => (online() && page.tracks.get(id)) || saved.get(id) || { id, missing: true })
        .filter(t => !term || (titleOf(t) + " " + (t.tags || "")).toLowerCase().includes(term));
    }

    function back() {
      if (!editor) return;
      const { panel, origin, dirty } = editor;
      editor = null;
      panel.remove();
      if (dirty && page?.ids) refreshPage();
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

    /* ------------------------------------------------- song sheet */
    function songMenu(t, description) {
      if (!publicTrack(t)) {
        edit("Save").message.textContent = "Only a public recording can be saved here.";
        return;
      }
      const view = edit(choiceLabel(t)), { body } = view;
      description ||= [tags(t)[0], t.durationSec ? fmt.dur(t.durationSec) : ""].filter(Boolean).join(" · ");
      body.append(el("p", "lib-copy", description));
      view.why = el("p", "lib-copy lib-why");
      body.appendChild(view.why);
      const actions = el("div", "lib-actions");
      const player = win.jamPlayer;
      if (player?.playNext && !rehearsal) {
        // On the live station the queue waits for an explicit start.
        const waiting = () => { try { return player.queue?.().waiting !== false; } catch { return true; } };
        const queued = (ok, done) => {
          view.message.replaceChildren();
          view.message.textContent = "";
          if (!ok) { view.message.textContent = "Can’t play this song now."; return; }
          if (!waiting()) { view.message.textContent = done; return; }
          view.message.append(el("span", "", (done === "Plays next." ? "First in your queue. " : "Added to your queue. ") +
            "The live station keeps playing until you start it. "));
          if (player.showQueue) view.message.append(button("See your queue", () => player.showQueue(), "quiet lib-queue"));
        };
        const live = waiting();
        actions.append(button(live ? "Put first in your queue" : "Play next", () => {
          queued(canPlay(t) && player.playNext(t) !== false, "Plays next.");
        }), button(live ? "Add to your queue" : "Add to queue", () => {
          queued(canPlay(t) && player.enqueue(t) !== false, "Added to the queue.");
        }));
      }
      actions.appendChild(button("Add to playlist", () => add(t)));
      view.station = button("Start a station", () => startStation(t), "quiet lib-station");
      actions.appendChild(view.station);
      if (downloads) {
        const action = button("", () => saved.has(t.id) ? confirmRemoval(t) : transfer(t, false), "quiet lib-download");
        const keep = button("Keep on this device", () => protect(t), "quiet lib-keep");
        view.transfer = { action, keep, track: t };
        actions.append(keep, action);
      }
      body.appendChild(actions);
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
      const kept = reasons(track.id).length > 0;
      const confirm = button("Remove from this device", async () => {
        confirm.disabled = true;
        if (kept && !collection.skipOffline(win, track.id, true)) {
          view.message.textContent = "Couldn’t save this choice, so the download stays. Check browser storage.";
          confirm.disabled = false;
          return;
        }
        await transfer(track, true);
        if (view === editor && !saved.has(track.id)) {
          back(); inform("Download removed.");
        } else confirm.disabled = false;
      }, "quiet lib-delete");
      view.body.append(el("p", "lib-copy", "Removing “" + titleOf(track) + "” won’t change your likes or playlists." +
        (kept ? " A collection you keep offline includes it. It won’t download again on this device unless you press Download." : "")), confirm);
    }

    async function protect(track) {
      const view = editor;
      try {
        await downloads.mark(track.id, true);
        await refreshDownloads();
        if (editor === view) view.message.textContent = "Kept. It stays on this device until you remove it.";
      } catch (error) {
        if (editor === view) view.message.textContent = error.message || "Couldn’t keep this download.";
      }
      draw();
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
        else {
          await downloads.save(track);
          collection.skipOffline(win, track.id, false);
        }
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

    /* ------------------------------------------------- playlists */
    function playlists() {
      go({ kind: "playlists", title: "Playlists" });
      let source;
      try { source = collection.openPlaylists(win); }
      catch (error) { inform(error.message); return; }
      controls.append(el("p", "lib-copy", "Saved in this browser."),
        button("New playlist", () => namePlaylist(source), "primary"));
      const liked = button("", () => openList("liked"), "quiet lib-collection");
      liked.append(el("b", "", "Liked music"), el("span", "", count(likedIds.length)));
      controls.appendChild(liked);
      for (const p of source.lists) {
        const item = button("", () => openPlaylist(p.id), "quiet lib-item");
        const offline = ruleOf("list", p.id) ? " · Kept offline" : "";
        item.append(el("b", "", p.name), el("span", "", count(p.ids.length) + offline));
        controls.appendChild(item);
      }
    }

    // A checklist: each playlist shows whether it holds the song, and a tap
    // adds or removes it. Nothing closes until Done.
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
      const group = el("div", "lib-checks");
      group.setAttribute("role", "group"); group.setAttribute("aria-label", "Playlists");
      if (typeof t.liked === "boolean" && !rehearsal) {
        const heart = button("Liked music", async () => {
          if (!online()) { view.message.textContent = "Reconnect to change Liked music."; return; }
          heart.disabled = true;
          await toggleLike(t);
          heart.disabled = false;
          heart.setAttribute("aria-pressed", String(!!t.liked));
          view.message.textContent = t.liked ? "Added to Liked music." : "Removed from Liked music.";
        }, "quiet lib-check");
        heart.setAttribute("aria-pressed", String(!!t.liked));
        group.appendChild(heart);
      }
      for (const p of source.lists) {
        const option = button(p.name, () => {
          let on;
          try { on = source.toggle(p.id, t.id); }
          catch (error) { view.message.textContent = error.message; return; }
          option.setAttribute("aria-pressed", String(on));
          view.dirty = true;
          view.message.textContent = (on ? "Added to “" : "Removed from “") + p.name + "”.";
          keeper?.kick();
        }, "quiet lib-check");
        option.setAttribute("aria-pressed", String(p.ids.includes(t.id)));
        group.appendChild(option);
      }
      view.body.appendChild(group);
      namePlaylist(source, null, t);
      if (source.lists.length) view.body.appendChild(button("Done", back, "quiet lib-done"));
    }

    function added(name) {
      back();
      // The song sheet can open over an existing playlist. Same-tab edits
      // never trigger a browser storage event.
      if (page?.kind === "playlist") openPlaylist(page.id);
      else if (page?.kind === "playlists") playlists();
      inform("Added to “" + name + "”.");
      keeper?.kick();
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
          let dropped;
          try { dropped = source.drop(list.id); }
          catch (error) { view.message.textContent = error.message; return; }
          playlists();
          inform("Deleted “" + list.name + "”.", () => {
            source.restore(dropped);
            openPlaylist(list.id);
            inform("Restored “" + list.name + "”.");
          });
        }, "quiet lib-delete"));
    }

    function changeOrder(index, by) {
      const { source, id } = page;
      let removed;
      try {
        if (by) source.move(id, index, by);
        else removed = source.remove(id, index);
      } catch (error) { inform(error.message); return; }
      page.list = source.lists.find(p => p.id === id);
      draw();
      const target = list.children[Math.min(index + by, page.list.ids.length - 1)];
      const part = by < 0 ? "up" : by > 0 ? "down" : "remove";
      const control = target?.parts[part];
      (control && !control.disabled ? control : page.edit).focus();
      if (!by) {
        const shown = page;
        inform("Removed from this playlist.", () => {
          try { source.insert(id, index, removed); }
          catch (error) { inform(error.message); return; }
          if (page !== shown) return;
          page.list = source.lists.find(p => p.id === id);
          draw();
          inform("Put back.");
        });
        keeper?.kick();
      }
    }

    /* ------------------------------------------- collection pages */
    const LISTS = {
      liked: { title: "Liked music", empty: "Tap ♡ on any song. It joins Liked music right away." },
      recent: { title: "Recently heard", empty: "Songs you listen to will appear here, kept only in this browser. Browsing and previews don’t count." },
    };
    function openPlaylist(id) { return openList("playlist", id); }

    async function openList(kind, id) {
      let source, list;
      if (kind === "playlist") {
        try { source = collection.openPlaylists(win); }
        catch (error) { inform(error.message); return; }
        list = source.lists.find(p => p.id === id);
        if (!list) { playlists(); inform("That playlist is no longer here."); return; }
      }
      const current = { kind, id, source, list, title: list ? list.name : LISTS[kind].title, tracks: new Map(), loading: true, term: "" };
      current.ids = () => kind === "playlist" ? current.list.ids : kind === "liked" ? likedIds : heardIds();
      go(current);
      const actions = el("div", "lib-actions");
      const context = () => ({ kind, id: id || kind, title: current.title });
      current.play = button("Play", () => playAll(false), "primary");
      current.shuffle = button("Shuffle", () => playAll(true), "quiet lib-shuffle");
      function playAll(shuffled) {
        if (!store.playSequence(selected().filter(canPlay), 0, { shuffle: shuffled, context: context() }))
          inform("Couldn’t start playback here.");
      }
      current.station = button("Start a station", () => {
        const ids = current.seeds();
        win.jamStation?.fromSongs(ids.slice(0, 100), current.title);
      }, "quiet lib-station");
      current.offline = button("Keep offline", () => {
        const on = !ruleOf(kind, id);
        setRule(kind === "playlist" ? "list" : kind, id, on, () => draw());
        draw();
      }, "quiet lib-offline-rule");
      actions.append(current.play, current.shuffle, current.station);
      if (downloads) actions.appendChild(current.offline);
      if (kind === "playlist") {
        current.edit = button("Edit playlist", () => { current.editing = !current.editing; draw(); });
        current.rename = button("Rename", () => namePlaylist(current.source, current.list));
        current.drop = button("Delete", () => deletePlaylist(current), "quiet lib-delete");
        actions.append(current.edit, current.rename, current.drop);
      } else if (kind === "recent") {
        current.keep = button("Save as playlist", () => saveRecent(current));
        current.clear = button("Clear", () => {
          const before = collection.heard(win);
          if (!collection.forgetHeard(win)) { inform("Couldn’t clear. Check browser storage."); return; }
          draw();
          inform("Cleared recently heard. Downloads stay.", () => { collection.restoreHeard(win, before); draw(); });
        }, "quiet lib-delete");
        actions.append(current.keep, current.clear);
      }
      current.detail = el("p", "lib-copy");
      current.unsure = el("p", "lib-copy lib-unsure", UNSURE);
      current.unsure.hidden = true;
      current.queue = el("p", "lib-copy lib-queue");
      current.queue.setAttribute("role", "status");
      current.act = button("", () => {
        if (state().status === "waiting") keeper.now();
        else if (state().status === "paused") keeper.resume();
        else keeper.retry();
      }, "quiet lib-queue-action");
      current.queue.hidden = current.act.hidden = true;
      current.find = el("input", "lib-search lib-find");
      current.find.type = "search"; current.find.placeholder = "Find in " + current.title;
      current.find.setAttribute("aria-label", "Find in " + current.title);
      current.find.addEventListener("input", () => { current.term = current.find.value.trim(); draw(); });
      controls.append(current.detail, actions, current.unsure, current.queue, current.act, current.find);
      draw();
      await refreshPage(current);
    }

    // Look up only the songs this page has not resolved yet.
    async function refreshPage(current = page) {
      if (!current?.ids) return;
      // Another editor may have changed this playlist. Read it again first.
      if (current.kind === "playlist") {
        try {
          current.source = collection.openPlaylists(win);
          current.list = current.source.lists.find(p => p.id === current.id) || current.list;
        } catch (error) { inform(error.message); }
        if (page === current && !editor) draw();
      }
      const want = current.ids().filter(id => collection.validId(id) && !current.tracks.has(id));
      if (online() && want.length) {
        try {
          const found = await collection.lookup(want, fetchLibrary);
          for (const [key, track] of found) current.tracks.set(key, track);
          current.failed = false;
        } catch { current.failed = true; }
      }
      if (page !== current) return;
      current.loading = false;
      draw();
    }

    function saveRecent(current) {
      let source;
      try { source = collection.openPlaylists(win); }
      catch (error) { inform(error.message); return; }
      const day = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const names = new Set(source.lists.map(p => p.name.toLowerCase()));
      let name = "Heard on " + day;
      for (let n = 2; names.has(name.toLowerCase()); n++) name = "Heard on " + day + " (" + n + ")";
      let made;
      try { made = source.createFrom(name, selected().filter(t => !t.missing).map(t => t.id)); }
      catch (error) { inform(error.message); return; }
      openPlaylist(made.id);
      inform("Saved " + count(made.ids.length) + " as “" + name + "”.");
    }

    /* ------------------------------------------- downloads and storage */
    function openDownloads() {
      go({ kind: "downloads", title: "Downloads" });
      const view = page;
      view.sync = el("p", "lib-copy lib-sync");
      view.progress = el("progress", "lib-progress");
      view.progress.hidden = true;
      const queue = el("div", "lib-actions");
      view.pause = button("Pause", () => state().paused ? keeper.resume() : keeper.pause());
      view.now = button("Download now", () => keeper.now(), "quiet");
      view.retry = button("Try again", () => keeper.retry(), "quiet");
      queue.append(view.pause, view.now, view.retry);
      view.space = el("p", "lib-copy lib-space");
      const heading = el("h4", "", "Keep offline automatically");
      view.rules = el("div", "lib-checks lib-rules");
      view.rules.setAttribute("role", "group"); view.rules.setAttribute("aria-label", "Keep offline automatically");
      const r = rules();
      const limit = select("Automatic downloads can use up to", [250, 500, 1000, 2000, 5000].map(mb => [mb, size(mb * 1e6)]), r.limitMB,
        value => { collection.setOfflineRules(win, { limitMB: value }); keeper.kick(0); });
      const shelfSize = select("Recently heard keeps the last", [10, 25, 50].map(n => [n, count(n)]), r.shelf,
        value => { collection.setOfflineRules(win, { shelf: value }); keeper.kick(0); });
      view.mobile = button("Use mobile data", () => {
        collection.setOfflineRules(win, { mobile: !rules().mobile }); keeper.kick(0); drawStorage();
      }, "quiet lib-check");
      view.unsure = el("p", "lib-copy lib-unsure", UNSURE);
      view.unsure.hidden = true;
      view.loose = button("", freeLoose, "quiet lib-delete");
      view.damaged = button("", clearDamaged, "quiet lib-delete");
      const fine = el("p", "lib-copy lib-fine", "Downloads stay in this browser and only update while Jellyfish Jam is open. " +
        "Kept collections wait for Wi-Fi when this browser says you’re on mobile data. If it can’t tell, they download on any connection. " +
        "Clearing site data removes them. Likes and playlists are separate.");
      view.persist = button("Ask the browser to keep downloads", persist, "quiet");
      view.persist.hidden = true;
      const link = el("a", "quiet lib-offline", "Open offline player");
      link.href = "/downloads.html";
      controls.append(view.sync, view.progress, queue, view.space, heading, view.unsure, view.rules, limit, shelfSize,
        view.mobile, view.loose, view.damaged, fine, view.persist, link);
      win.navigator?.storage?.persisted?.().then(granted => { view.persist.hidden = !!granted || !win.navigator.storage.persist; })
        .catch(() => {});
      // The browser's allowance is an estimate for the whole site, not the phone's free space.
      win.navigator?.storage?.estimate?.().then(e => {
        if (page === view && e?.quota) view.space.title = "The browser allows this site about " + size(e.quota) + ".";
      }).catch(() => {});
      drawStorage();
      refreshDownloads();
    }
    const state = () => keeper?.state || {};

    function select(label, options, value, change) {
      const node = el("label", "lib-field", label);
      const input = el("select", "lib-input");
      for (const [key, text] of options) {
        const option = el("option", "", text);
        option.value = String(key);
        input.appendChild(option);
      }
      input.value = String(value);
      input.addEventListener("change", () => {
        try { change(Number(input.value)); } catch (error) { inform(error.message); }
      });
      node.appendChild(input);
      return node;
    }

    // What automatic saving is doing, in words. Empty when nothing is left.
    // The spoken line leaves out the percent, so it changes once per song.
    function queueText(k, spoken) {
      const current = k.current, left = k.total ? " · " + count(k.total) + " waiting" : "";
      if (k.status === "saving") return current ? "Downloading “" + current.title + "” · " + (k.done + 1) + " of " + k.total +
        (current.total && !spoken ? " · " + Math.floor(100 * current.received / current.total) + "%" : "") : "Downloading";
      if (k.status === "waiting") return k.reason + left;
      if (k.status === "paused") return "Paused" + left;
      if (k.status === "limit") return count(k.over) + " won’t fit in your limit. Raise it or keep fewer collections.";
      if (k.status === "full") return k.reason;
      if (k.status === "failed") {
        const why = keeper.failures().at(-1)?.message;
        return count(k.failed) + " couldn’t download." + (why ? " " + why : "") + (k.retrying ? " Trying again shortly." : "");
      }
      return k.status === "error" ? k.reason : "";
    }

    // A kept collection says on its own page why songs are still missing, and
    // offers the one thing that moves them.
    function drawQueue(missing) {
      const k = state();
      let text = "", action = "";
      if (missing.length) {
        const skipped = new Set(collection.skippedOffline(win));
        const removed = missing.filter(id => skipped.has(id)).length;
        text = queueText(k, true) || (removed < missing.length && k.status === "off" ? "Starting downloads" : "");
        if (removed) text += (text ? " · " : "") + count(removed) + " you removed from this device won’t download again unless you press Download";
        action = k.status === "waiting" && k.canOverride ? "Download now"
          : k.status === "failed" || k.status === "full" ? "Try again"
          : k.status === "paused" ? "Resume" : "";
      }
      page.queue.hidden = !text;
      // Writing the same words again would have a screen reader repeat them.
      if (page.queue.textContent !== text) page.queue.textContent = text;
      page.act.hidden = !action;
      page.act.textContent = action;
    }

    // Shown beside the switch where "Waiting for Wi-Fi" can't be promised.
    const UNSURE = "This browser can’t tell Wi-Fi from mobile data. Kept songs download now and may use mobile data.";
    const unsure = () => !!downloads?.network?.(win.navigator, rules()).unsure;

    function drawStorage() {
      const view = page;
      if (view?.kind !== "downloads" || !keeper) return;
      const k = state(), r = rules();
      const rulesOn = r.liked || r.recent || r.lists.length;
      const current = k.current;
      view.sync.textContent = !rulesOn ? "Nothing downloads automatically. Choose a collection below."
        : queueText(k) || "Up to date.";
      view.progress.hidden = !(k.status === "saving" && current?.total);
      if (!view.progress.hidden) { view.progress.max = current.total; view.progress.value = current.received; }
      view.pause.hidden = !rulesOn || !["saving", "waiting", "paused"].includes(k.status);
      view.pause.textContent = k.paused ? "Resume" : "Pause";
      view.now.hidden = !(k.status === "waiting" && k.canOverride);
      view.retry.hidden = k.status !== "failed" && k.status !== "full";
      const songs = [...saved.values()], bytes = songs.reduce((n, t) => n + (t.bytes || 0), 0);
      const automatic = songs.filter(t => !t.keep).reduce((n, t) => n + (t.bytes || 0), 0);
      view.space.textContent = count(songs.length) + " · " + size(bytes) + " on this device" +
        (automatic ? " · " + size(automatic) + " of " + size(r.limitMB * 1e6) + " automatic" : "") +
        (k.pendingBytes && k.total ? " · about " + size(k.pendingBytes) + " to go" + (k.unknown ? " (some sizes unknown)" : "") : "");
      const toggles = [["liked", null, "Liked music", count(likedIds.length)],
        ["recent", null, "Recently heard", "Songs you actually listen to, last " + count(r.shelf)],
        ...collection.playlists(win).map(p => ["list", p.id, p.name, count(p.ids.length)])];
      // Rebuild the switches only when they change, so progress never
      // steals keyboard focus.
      const signature = JSON.stringify([toggles, r]);
      if (view.rules.dataset.signature !== signature) {
        view.rules.dataset.signature = signature;
        view.rules.replaceChildren(...toggles.map(([kind, id, label, detail]) => {
          const on = kind === "list" ? r.lists.includes(id) : r[kind];
          const b = button(label, () => setRule(kind, id, !on, drawStorage), "quiet lib-check");
          b.setAttribute("aria-pressed", String(!!on));
          b.title = detail;
          return b;
        }));
      }
      view.mobile.setAttribute("aria-pressed", String(r.mobile));
      view.unsure.hidden = !unsure();
      const loose = songs.filter(t => !t.keep && !reasons(t.id).length);
      view.loose.hidden = !loose.length;
      view.loose.textContent = "Free " + size(loose.reduce((n, t) => n + (t.bytes || 0), 0)) + " · " +
        count(loose.length) + " no longer in a kept collection";
      view.damaged.hidden = !damaged.length;
      view.damaged.textContent = "Remove " + count(damaged.length) + " that didn’t finish";
    }

    async function freeLoose() {
      const loose = [...saved.values()].filter(t => !t.keep && !reasons(t.id).length);
      for (const t of loose) { try { await downloads.release(t.id); } catch { /* shown on the next read */ } }
      inform("Freed " + count(loose.length) + ".");
    }
    async function clearDamaged() {
      for (const id of damaged) { try { await downloads.remove(id); } catch { /* shown on the next read */ } }
      refreshDownloads();
    }
    async function persist() {
      try {
        const granted = await win.navigator.storage.persist();
        inform(granted ? "The browser agreed to keep your downloads unless you clear them."
          : "The browser didn’t agree. It may clear downloads if space runs low.");
        page.persist.hidden = granted;
      } catch { inform("This browser can’t promise to keep downloads."); }
    }

    /* ------------------------------------------------- stations */
    // One tap. The player keeps its music going and the station grows from here.
    // A private song that has lost its station is never taken for a public one.
    function canStartStation(track) {
      const whole = collection?.publicTrack(track) || collection?.validId(track?.station);
      return !!win.jamStation && !rehearsal && online() && !!collection?.validId(track?.id) && whole;
    }
    function startStation(track) {
      if (!canStartStation(track)) return false;
      back();
      win.jamStation.fromSong(track);
      return true;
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
        const context = page ? { kind: page.kind, id: page.id || page.kind, title: page.title }
          : { kind: "search", id: s.q || s.sort, title: s.q ? "“" + s.q + "”" : "Library" };
        if (page || (s.mix && win.jamPlayer)) {
          const tracks = (page ? selected() : s.tracks).filter(canPlay);
          store.playSequence(tracks, Math.max(0, tracks.indexOf(row.track)), { context });
        } else if (online()) store.play(row.track);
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
        t.missing, version, downloaded && saved.get(t.id).keep, online(), pendingLikes.has(t.id), index,
        page?.list?.ids.length].join("|");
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
          downloaded ? (saved.get(t.id).keep ? "Downloaded" : "Saved offline") : ""].filter(Boolean).join(" · ");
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
      if (editor.station) editor.station.hidden = !canStartStation(editor.transfer?.track || editor.track);
      if (editor.why) {
        editor.why.textContent = editor.transfer ? whySaved(editor.transfer.track) : "";
        editor.why.hidden = !editor.why.textContent;
      }
      if (editor.transfer) {
        const { action, keep, track } = editor.transfer;
        const copy = saved.get(track.id), busy = transfers.has(track.id);
        action.disabled = busy || (!online() && !copy);
        action.textContent = busy ? "Updating download…" : copy ? "Remove download" : "Download";
        keep.hidden = !copy || copy.keep;
      }
    }

    function drawCollection(tracks) {
      if (!page.play) return;
      const n = page.ids().length, available = tracks.filter(canPlay).length, shown = tracks.length;
      const offline = !online() || page.failed, filtered = !!page.term;
      const local = page.ids().filter(id => saved.has(id)).length;
      const keeping = downloads && ruleOf(page.kind === "playlist" ? "list" : page.kind, page.id);
      page.detail.textContent = page.loading ? "Opening…"
        : !n ? (page.kind === "playlist" ? "Add songs with Add to playlist beside any song." : LISTS[page.kind].empty)
        : [filtered ? shown + " of " + count(n) : available < n ? count(available) + " available · " + (n - available) +
            (offline ? " without a download" : " unavailable") : count(n),
          duration(tracks),
          local ? local + " on this device" : "",
        ].filter(Boolean).join(" · ");
      const editing = !!page.editing;
      page.play.hidden = page.shuffle.hidden = editing || !n;
      page.play.disabled = page.shuffle.disabled = !available;
      page.play.textContent = available < shown ? "Play available songs" : page.kind === "playlist" ? "Play playlist" : "Play";
      page.offline.hidden = editing || !n || rehearsal;
      page.offline.setAttribute("aria-pressed", String(!!keeping));
      page.offline.textContent = keeping ? "Kept offline" : "Keep offline";
      page.unsure.hidden = !downloads || page.offline.hidden || !unsure();
      drawQueue(keeping && !offline && !page.loading ? page.ids().filter(id => !saved.has(id)) : []);
      if (page.edit) {
        page.edit.textContent = editing ? "Done editing" : "Edit playlist";
        page.rename.hidden = page.drop.hidden = !editing;
      }
      if (page.keep) page.keep.hidden = page.clear.hidden = !n;
      page.find.hidden = n < 8 && !page.term;
      const seeds = tracks.filter(t => !t.missing && page.tracks.has(t.id));
      page.seeds = () => (page.kind === "playlist" ? page.list.ids : seeds.slice(0, 100).map(t => t.id));
      page.station.hidden = editing || !n || !online() || rehearsal || !collection;
      page.station.disabled = page.kind === "playlist" ? n > 100 || page.list.ids.some(id => !page.tracks.has(id)) : !seeds.length;
      if (!page.station.hidden && page.station.disabled && !page.loading && page.kind === "playlist")
        page.detail.textContent += n > 100 ? " · A station takes up to 100 songs." : " · A station needs every original song.";
    }
    function duration(tracks) {
      const seconds = tracks.reduce((n, t) => n + (Number.isFinite(t.durationSec) ? t.durationSec : 0), 0);
      if (seconds < 60) return "";
      const minutes = Math.round(seconds / 60);
      return minutes < 60 ? minutes + " min" : Math.floor(minutes / 60) + " h " + (minutes % 60) + " min";
    }

    function drawShelf() {
      if (!shelf.liked) return;
      const counts = {
        liked: likedIds.length, playlists: collection.playlists(win).length,
        recent: collection.heard(win).length, downloads: saved.size,
      };
      for (const [key, b] of Object.entries(shelf)) {
        const n = counts[key];
        b.setAttribute("data-count", n ? String(n) : "");
        const busy = key === "downloads" && state().status === "saving" ? ", downloading" : "";
        b.setAttribute("aria-label", b.textContent + (n ? ", " + n : "") + busy);
      }
      shelf.downloads?.classList.toggle("lib-busy", state().status === "saving");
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
      if (page?.ids) drawCollection(tracks);
      drawShelf();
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
      if (page?.kind === "downloads") message = downloadError || (!tracks.length ? "Download a song from its options, or keep a collection offline above." : "");
      else if (page?.failed) message = "Couldn’t reach the library. Only downloads can play.";
      else if (page?.ids && page.term && !tracks.length && !page.loading) message = "Nothing here matches “" + page.term + "”.";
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
      if (state.myLikes) {
        votes = { mine: new Set(state.myLikes), counts: state.likes || {} };
        observe(state);
      }
      airTimes.clear();
      if (state.current) airTimes.set(state.current.id, state.current.startedAt);
      for (const t of state.history || []) if (!airTimes.has(t.id)) airTimes.set(t.id, t.airedAt);
      if (editor) return;
      let changed = false;
      for (const t of selected()) if (syncRecording(t)) changed = true;
      if (changed) draw();
    }

    // Every poll, open or not: keep Liked music in step with the station.
    function observe(state) {
      if (!Array.isArray(state?.myLikes)) return;
      const ids = state.myLikes.filter(collection.validId);
      const same = likedFresh && ids.length === likedIds.length && ids.every((id, i) => id === likedIds[i]);
      likedFresh = true;
      if (same) return;
      likedIds = ids;
      collection.rememberLiked(win, ids);
      keeper?.kick();
      if (page?.kind === "liked" && !editor) refreshPage();
      else if (host && !editor) draw();
    }

    function heard(track, evidence) {
      if (rehearsal || !collection?.noteHeard(win, track, evidence)) return false;
      if (rules().recent) keeper?.kick();
      if (page?.kind === "recent" && !editor) refreshPage();
      else if (host && !editor) drawShelf();
      return true;
    }

    function following(state) {
      playerState = state;
      store.follow(state);
      if (state?.observed === "playing") keeper?.kick(10000);
    }

    // Downloads and rules start with the page, not with the Library panel.
    function start() {
      if (!downloads || rehearsal || !keeper || started) return;
      started = true;
      downloads.subscribe(refreshDownloads);
      // A visitor with no rules gets no local database from page load.
      const r = rules();
      if (r.liked || r.recent || r.lists.length) refreshDownloads().finally(() => keeper.kick(4000));
      win.addEventListener("online", () => keeper.revive());
      win.addEventListener("offline", () => keeper.kick(0));
      // A locked phone or background tab drops transfers. Pick up on return.
      doc.addEventListener?.("visibilitychange", () => { if (!doc.hidden) keeper.revive(); });
      win.navigator?.connection?.addEventListener?.("change", () => keeper.kick(0));
      win.addEventListener("storage", e => {
        if (!e.key || e.key.startsWith("jj.playlists.") || e.key.startsWith("jj.offline.") || e.key.startsWith("jj.heard.")) keeper.kick();
      });
    }

    store.subscribe(draw);
    return {
      mount, draw, update, observe, heard, following, start, canPlay, actions: songMenu, add,
      startStation, canStartStation, keeper, isMounted: () => !!host,
    };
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
      // The page's player, when it has one, owns the queue from Play onward.
      get queue() {
        const player = win.jamPlayer;
        return typeof player?.playQueue === "function" ? (tracks, options) => player.playQueue(tracks, options) : undefined;
      },
    });
    const view = createView(store, win, fetchLibrary);
    let lastHead = null;
    // The drawer draws inside the Library panel. A shortcut from elsewhere
    // mounts it first, and it never touches playback.
    function ready() {
      const host = win.document.getElementById("history");
      if (!host) return false;
      if (!view.isMounted() || !host.classList.contains("lib")) {
        view.mount(host); view.draw(); store.reload();
      }
      return true;
    }
    win.addEventListener?.("jam:playback", event => view.following(event.detail));
    view.start();
    return {
      render(state) {
        if (!ready()) return;
        view.update(state);
        const head = state?.history?.[0];
        if (head && (head.id !== lastHead?.id || head.airedAt !== lastHead?.airedAt)) {
          store.refresh(state.current?.id);
          lastHead = head;
        }
      },
      observe: state => view.observe(state),
      heard: (track, evidence) => view.heard(track, evidence),
      canStartStation: track => view.canStartStation(track),
      startStation: track => ready() && view.startStation(track),
      moreLike: track => ready() && view.startStation(track),
      actions: (track, description) => ready() && view.actions(track, description),
      add: track => ready() && view.add(track),
      // The automatic download queue, for the page and for checks.
      keeper: view.keeper,
      stop: store.stop, next: store.next,
    };
  }

  const api = { createStore, libraryUrl, init };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && root.document) root.jamLibrary = init(root);
})(typeof window !== "undefined" ? window : null);
