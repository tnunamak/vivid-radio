/* Library: searchable archive of every song, with private replay and an
   opt-in personal mix. Classic script; load after the player.
   Contract with the page: window.jamLibrary.render(state) on each poll,
   window.jamHeart(track, likedBoolean) -> Promise<boolean>,
   window.jamReplay(track) starts private playback,
   window.jamLibrary.next() -> true when the mix handled end-of-song. */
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
      loaded: false, mix: !!io.mix, playingId: null,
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

    // New query: keep old rows on screen until the answer lands.
    function query(patch) {
      Object.assign(s, patch); gen++;
      return fetchPage(0);
    }
    const hasMore = () => s.tracks.length < s.total;
    const find = (id) => s.tracks.find((t) => t.id === id);

    /* Refresh page one in place when the station airs something new. */
    async function refresh() {
      if (s.loading || s.q || s.sort !== "recent") return;
      const g = ++gen;
      try {
        const data = await io.fetchLibrary(libraryUrl("", "recent", 0));
        if (g !== gen || s.q || s.sort !== "recent") return;
        const head = data.tracks || [];
        if (s.tracks[0] && head[0] && s.tracks[0].id === head[0].id && s.total === data.total) return;
        const ids = new Set(head.map((t) => t.id));
        s.tracks = head.concat(s.tracks.filter((t) => !ids.has(t.id)));
        s.total = data.total | 0; emit();
      } catch { /* next poll retries */ }
    }

    async function like(track) {
      const was = !!track.liked, c = track.likeCount | 0;
      track.liked = !was; track.likeCount = Math.max(0, c + (was ? -1 : 1)); emit();
      let ok = false;
      try { ok = await io.heart(track, !was); } catch { ok = false; }
      if (ok !== true) { track.liked = was; track.likeCount = c; emit(); }
      if(ok && was && s.sort==="liked")await query({});
      return ok === true;
    }

    function play(track) {
      s.playingId = track.id; emit();
      io.replay(track);
    }

    /* End of a private song: continue the mix. Returns true when handled. */
    function next() {
      if (!s.mix || !s.playingId) return false;
      const i = s.tracks.findIndex((t) => t.id === s.playingId);
      if (i >= 0 && i + 1 < s.tracks.length) { play(s.tracks[i + 1]); return true; }
      if (i >= 0 && hasMore()) {
        const id = s.playingId;
        fetchPage(s.tracks.length).then((got) => {
          if (s.playingId !== id) return; // user chose something else meanwhile
          const t = got && got.length ? s.tracks[i + 1] : null;
          if (t) play(t); else if (s.tracks.length > 1) play(s.tracks[0]);
          else s.playingId = null, emit();
        });
        return true;
      }
      if (s.tracks.length > 1) { play(s.tracks[0]); return true; } // wrap
      return false;
    }

    function setMix(on) { s.mix = !!on; io.saveMix && io.saveMix(s.mix); emit(); }

    return {
      s, subscribe: (f) => (subs.add(f), () => subs.delete(f)),
      setQuery: (q) => (q === s.q ? null : query({ q })),
      setSort: (sort) => (sort === s.sort ? null : query({ sort })),
      loadMore: () => (s.loading || !hasMore() ? null : fetchPage(s.tracks.length)),
      reload: () => query({}), refresh, like, play, next, setMix, hasMore, find,
    };
  }

  /* ----------------------------------------------------------- view */
  function createView(store, doc, fmt) {
    const s = store.s;
    let host, list, input, chips = {}, status, more, mixBtn, nowBar, rows = new Map(), timer;

    function el(tag, cls, text) {
      const e = doc.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    }

    function mount(h) {
      host = h; h.textContent = "";
      host.classList.add("lib");
      const head = doc.getElementById("wakeHead");
      if (head) head.textContent = "Library";
      const sub = head && head.parentNode && head.parentNode.querySelector(".wakesub");
      if (sub) sub.textContent = "Play privately. Turn on Mix to keep listening through these results.";

      input = el("input", "lib-search");
      input.type = "search"; input.placeholder = "Search songs, styles, artists";
      input.setAttribute("aria-label", "Search the library");
      input.autocomplete = "off"; input.enterKeyHint = "search";
      input.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => store.setQuery(input.value.trim()), 250);
      });
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); });

      const bar = el("div", "lib-bar");
      const seg = el("div", "lib-sorts"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Sort");
      for (const [key, label] of SORTS) {
        const b = el("button", "lib-chip", label); b.type = "button";
        b.addEventListener("click", () => store.setSort(key));
        chips[key] = b; seg.appendChild(b);
      }
      mixBtn = el("button", "lib-mix", "Mix"); mixBtn.type = "button";
      mixBtn.title = "Keep playing these songs privately, one after another";
      mixBtn.addEventListener("click", () => store.setMix(!s.mix));
      bar.append(seg, mixBtn);

      nowBar = el("div", "lib-now"); nowBar.hidden = true; nowBar.setAttribute("role", "status");
      status = el("div", "empty lib-status"); status.setAttribute("role", "status");
      list = el("div", "lib-list");
      more = el("button", "showearlier lib-more", "Show more"); more.type = "button";
      more.hidden = true;
      more.addEventListener("click", () => store.loadMore());
      if (typeof IntersectionObserver === "function") {
        new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) store.loadMore(); },
          { rootMargin: "240px" }).observe(more);
      }
      host.append(input, bar, nowBar, list, status, more);
    }

    function rowSig(t) {
      return [t.liked ? 1 : 0, t.likeCount | 0, s.playingId === t.id ? 1 : 0].join("|");
    }

    function buildRow(t) {
      const row = el("div", "track-row wake-row lib-row clickable");
      row.tabIndex = 0; row.setAttribute("role", "button");
      const img = el("img", "rowart lib-art"); img.loading = "lazy"; img.alt = ""; img.src = "/cover/" + t.id;
      const title = el("b"), sub = el("span");
      const txt = el("span", "t"); txt.append(title, sub);
      const heart = el("button", "mini lib-heart"); heart.type = "button";
      row.append(img, txt, heart);
      row.parts = { title, sub, heart };
      row.addEventListener("click", () => store.play(store.find(t.id) || t));
      row.addEventListener("keydown", (e) => {
        if (e.target === row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); row.click(); }
      });
      heart.addEventListener("click", (e) => { e.stopPropagation(); store.like(store.find(t.id) || t); });
      return row;
    }

    function fillRow(row, t) {
      const playing = s.playingId === t.id;
      row.classList.toggle("lib-playing", playing);
      row.setAttribute("aria-label", (playing ? "Playing privately: " : "Play privately: ") + t.title);
      const { title, sub, heart } = row.parts;
      title.textContent = t.title;
      const src = t.templates && t.templates[0];
      sub.textContent = [
        playing ? "Private · only you" : fmt.when(t), t.durationSec ? fmt.dur(t.durationSec) : "",
        src ? "grown from " + src.artist : "",
      ].filter(Boolean).join(" · ");
      heart.classList.toggle("liked", !!t.liked);
      heart.setAttribute("aria-pressed", String(!!t.liked));
      heart.setAttribute("aria-label", t.liked ? "unlike this song" : "like this song");
      heart.textContent = "♥ " + (t.likeCount | 0);
      row.dataset.sig = rowSig(t);
    }

    function draw() {
      if (!host) return;
      for (const [key, b] of Object.entries(chips)) {
        b.setAttribute("aria-pressed", String(s.sort === key));
        b.classList.toggle("on", s.sort === key);
      }
      mixBtn.setAttribute("aria-pressed", String(s.mix));
      mixBtn.classList.toggle("on", s.mix);
      const playing = s.playingId && store.find(s.playingId);
      nowBar.hidden = !playing;
      if (playing) nowBar.textContent = (s.mix ? "Personal mix · " : "Private replay · ") + playing.title;

      const want = new Set(s.tracks.map((t) => t.id));
      for (const [id, row] of rows) if (!want.has(id)) { row.remove(); rows.delete(id); }
      s.tracks.forEach((t, i) => {
        let row = rows.get(t.id);
        if (!row) { row = buildRow(t); rows.set(t.id, row); row.dataset.sig = ""; }
        if (row.dataset.sig !== rowSig(t) || !row.parts.title.textContent) fillRow(row, t);
        if (list.children[i] !== row) list.insertBefore(row, list.children[i] || null);
      });
      list.setAttribute("aria-busy", String(s.loading));
      list.classList.toggle("lib-stale", s.loading && s.loaded);

      status.hidden = false;
      if (s.error) status.textContent = "The library didn't answer. Pull to retry by searching again.";
      else if (!s.loaded) status.textContent = "Opening the library…";
      else if (!s.tracks.length) {
        status.textContent = s.q ? "No songs match “" + s.q + "”."
          : s.sort === "liked" ? "Songs you like will collect here." : "No songs yet.";
      } else status.hidden = true;
      more.hidden = !store.hasMore();
      more.disabled = s.loading;
      more.textContent = s.loading ? "Loading…" : "Show more (" + (s.total - s.tracks.length) + ")";
    }
    store.subscribe(draw);
    return { mount, draw, isMounted: () => !!host };
  }

  /* ---------------------------------------------------------- wiring */
  const fmt = {
    dur(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); },
    when(t) {
      if (!t.airedAt) return "Not aired yet";
      return new Date(t.airedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    },
  };

  function init(win) {
    let saved = false;
    try { saved = win.localStorage.getItem("jamLibMix") === "1"; } catch { /* private mode */ }
    const store = createStore({
      mix: saved,
      saveMix: (on) => { try { win.localStorage.setItem("jamLibMix", on ? "1" : "0"); } catch { /* ignore */ } },
      fetchLibrary: async (url) => {
        const r = await win.fetch(url, { headers: { "X-Jam-Listener": win.jamListener } });
        if (!r.ok) throw new Error("library " + r.status);
        return r.json();
      },
      heart: (t, on) => win.jamHeart(t, on),
      replay: (t) => win.jamReplay(t),
    });
    const view = createView(store, win.document, fmt);
    let lastHead = null, lastLikes;
    return {
      render(state) {
        const host = win.document.getElementById("history");
        if (!host) return;
        if (!view.isMounted() || !host.classList.contains("lib")) {
          view.mount(host); view.draw(); store.reload();
        }
        if(state?.myLikes){
          const signature=state.myLikes.join(",");
          if(lastLikes!==undefined && lastLikes!==signature && store.s.sort==="liked")store.reload();
          lastLikes=signature;
          const mine=new Set(state.myLikes);
          let changed=false;
          for(const t of store.s.tracks){
            const count=state.likes[t.id]||0;
            if(t.liked!==mine.has(t.id) || t.likeCount!==count){
              t.liked=mine.has(t.id);t.likeCount=count;changed=true;
            }
          }
          if(changed)view.draw();
        }
        const head = state && state.history && state.history[0] && state.history[0].id;
        if (head && head !== lastHead) { if (lastHead) store.refresh(); lastHead = head; }
      },
      stop: () => {store.s.playingId=null;view.draw();},
      next: () => store.next(),
    };
  }

  const api = { createStore, libraryUrl, init };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && root.document) {
    const lib = init(root);
    root.jamLibrary = { render: lib.render, next: lib.next, stop: lib.stop };
  }
})(typeof window !== "undefined" ? window : null);
