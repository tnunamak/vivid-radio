# Jellyfish Jam — PRD & Requirements Ledger

> This file is the single source of truth for requirements. After any compaction,
> re-read this file before continuing. Check items against the implementation
> before declaring done.

## 0. Product truth

Jellyfish Jam is an **always-on AI radio station** on Tim's homelab (Coolify),
deployed like his other apps: own GitHub repo (`tnunamak/vivid-radio`), auto
subdomain on `*.vivid.fish`. It plays **continuously**, **one global shared
stream** (jukebox): every listener hears the same song at the same moment.

Music is **generated on the fly** by his Azizam AI gateway (`https://ai.vivid.fish`):
lyrics by `qwen4-35b-a3b` @ `reasoning_effort: xhigh`, rendered by ACE
(`ace-music-v1-flash`). Songs are **grown from Tim's real taste** (his YouTube
playlists / liked songs, indexed by `scripts/build_taste.py` +
`scripts/index_styles.py` → 427 songs / 324 style buckets).

**Taste-anchor rule:** any listener can ask for anything ("retune" directive),
but the directive is a **lens, not a replacement** — the station always produces
the version of the request that **Tim would like the most**, anchored in his
indexed library. If a request sits outside his taste, find the nearest template
and lean on it hard.

## 1. Requirements ledger

### Live radio / stream truth
- [x] One global shared stream; server owns the timeline (`state.current = {id, startedAt}`), clients align to it (`serverNow` sync, drift re-seek). *(implemented 2026-12-12)*
- [x] Continuous: engine keeps queue ≥ `QUEUE_TARGET`; timeline auto-advances when a song's real duration elapses; catch-up after downtime; station never waits for a listener.
- [x] Songs saved on the persistent volume (`DATA_DIR`): tracks + `state.json` survive redeploys.
- [x] **History**: aired songs recorded with `airedAt`, persisted, capped; **playable** from an archive mode (personal playback, "back to live").
- [x] **Likes**: anyone can like a song, anonymously; like **counts visible**; per-track counts persisted.
- [x] Truncation fix: ACE hard cuts detected via tail-RMS, ffmpeg fade-out applied; counted on the station ("endings smoothed").
- [x] Headroom math: with `SONG_SECONDS=150` playback (150s) > cycle (~80s) → stream never silent. Coolify `QUEUE_TARGET` to raise to 3.

### Retune / customization
- [x] Free-text retune input (any visitor), optional name; directive applied to the **next song the studio writes**.
- [x] Vibe preset chips (quick customization affordances).
- [x] Directive shown in UI ("the station is tuned to: …").
- [ ] Chips/copy must not claim "playing your library" — everything is generated. *(fix in progress)*

### Visual world
- [x] House style = **vivid** (`~/code/vivid-fish-brand` tokens): deep-water substrate `#06111b`, aqua `#82d9df`, coral `#f1b4be`, kelp `#64d7a5`, sand `#dccb9a`, cream text `#f1ebd9`, Geist + Geist Mono.
- [x] "Ocean jukebox" theme: procedural jellyfish = the station; now-playing = the largest drifting jellyfish; sea as the stage, glass instruments over it.
- [ ] **Mobile-first** CSS (base = phone, scale up). *(in progress)*
- [ ] **Image-generated art direction**: generate several world-class candidate images, pick the best, build the UI against it. *(in progress)*
- [ ] Run `impeccable detect` once UI is finished; fix all defects in one batch; ≤1 confirm round.

### Real web music player / PWA
- [ ] Installable **PWA**: `manifest.json` (icons 192/512), service worker (shell cache-first, `/api` + `/audio` network-only), theme-color, apple metas. *(in progress)*
- [ ] **Background playback** on phone: keep `<audio>` playing; Media Session API metadata + play/pause/next handlers so OS controls work and the tab isn't killed trivially.
- [ ] **localStorage**: volume, listener name, liked tracks, tuned-in state.
- [ ] Position sync visible as a progress affordance (real player behavior).
- [ ] Tune-in veil for autoplay permission; timeline advances regardless.

### Deploy / ops
- [x] Coolify app `vivid-radio` (`bvqm9rsba7bfgalde1ygzqe7`), Dockerfile build pack, healthcheck `/healthz`, persistent volume `vivid-radio-data` → `/data`.
- [x] Domains: `jellyfishjam.vivid.fish` + alias `radio.vivid.fish`.
- [x] Low-friction deploys: `scripts/deploy.sh` = commit+push+deploy; print URLs. Keep deploying while working; always give the URL.
- [ ] Env: raise `QUEUE_TARGET` to 3 on Coolify.
- [x] Taste refresh procedure documented (vana fetch → build_taste → index_styles → commit).

### Copy / product voice
- [ ] Header/tune-in copy: "every song generated live · grown from Tim's library" (never "playing your library").
- [ ] Station feed is legible and live ("follow along" requirement).

## 2. Key facts (post-compaction cheat sheet)

- Repo: `github.com/tnunamak/vivid-radio` (local `~/code/vivid-radio`).
- Coolify: server `wwsw48kgg4s8kg4ssgwgg4kc`, project `zworyjl2nchi9o1sosfctyvk`, app `bvqm9rsba7bfgalde1ygzqe7`.
- URLs: https://jellyfishjam.vivid.fish · https://radio.vivid.fish
- Gateway key: `~/.pi/agent-strata/azizam-key`. Image models available: `image`, `moss-image`, `flux2-klein`, `qwen-image-2.1` (POST `/v1/images/generations`, returns `data[0].b64_json`).
- Timing: xhigh lyrics ≈28s; ACE render ≈19s (60s track) / ≈45s (150s); cycle ≈80s for 150s song.
- Local test: `AZIZAM_API_KEY=$(cat ~/.pi/agent-strata/azizam-key) LLM_MODEL=qwen4-35b-a3b REASONING_EFFORT=xhigh SONG_SECONDS=60 PORT=3998 node server.js`
- Impeccable skill at `~/.agents/skills/impeccable/scripts/impeccable` (context / concept-seed / serve-question / detect). Decision page key `afa7e8d5` (user never answered; direction now pinned by user: vivid / ocean jukebox).
- User rules: **no delegation to other agents**; do all work directly.

## 3. Definition of done (this phase)

1. Live timeline verified: two clients (or refresh) join the same position.
2. History plays; likes persist and show counts.
3. PWA installs; plays in background on a phone; controls on lock screen.
4. Mobile-first UI built against the chosen generated art direction.
5. `impeccable detect` clean (one batch fix).
6. Deployed; URLs working; README/PRD updated.
## Round 2 ledger (2026-12-07 evening)
- [x] REAL SONG LENGTHS: every track 2:30-4:00, varied (server `songLenMin/Max`), not all 60s
- [x] PROPER ENDINGS: render duration = target + 25s headroom; songwriter prompt demands a resolved landing ([Outro] 1-2 lines + [End]); ffmpeg fade is backstop only
- [x] RESTART-LOOP BUG: client onended now waits for the server timeline instead of reloading the same song (8s stuck-guard -> /api/skip)
- [x] LISTENER TASTE PIPELINE (no credentialed APIs): paste Spotify username / playlist link / YouTube link / song list -> scrape public pages -> extract tracks -> fast-LLM style tags -> stored in data/listeners.json -> directive "mix in <name>'s taste" injects their songs into the template mix; UI panel to add + list
- [ ] verify restart-loop fix on the live URL across a track boundary
- [ ] impeccable detect --json batch pass
- [x] QUEUE_TARGET=3 on Coolify (queued for next deploy)

## Round 3 ledger (2026-12-12) — verified live
- [x] LIVE PLAYBACK BUG HUNT: root causes were (1) clockOffset computed from performance.now() against a Date.now()-based serverNow → every drift check sought to the song's last frame → "plays a fraction of a second then stops"; (2) service worker served the shell cache-first so old shells never died → fixes never reached phones; (3) end-wait loop keyed to playingId (updated by fetchState before the loop saw the switch) → stale 8s guard skipped every fresh track → queue drained to silence
- [x] fixes: Date.now() clock sync; SW v5 network-first shell (+clients.claim, controllerchange self-reload, tagged /api/skip so stale shells are harmless); end-wait keyed to endedId and refetches before deciding
- [x] REAL SONG LENGTHS live: 2:30-4:00 varied (observed 205-250s), feed announces target length
- [x] RESOLVED ENDINGS: duration headroom + [Outro]/[End] landing instructions; fade remains backstop ("endings smoothed" counter live)
- [x] TWO GENERATION WORKERS: queue holds 3-4, zero-gap handoffs observed (234s track → next on air immediately)
- [x] PRESENCE GATE: idle station stops generating (90s no-poll window)
- [x] EVERYTHING-VISIBLE SHEET: tap title or ⓘ on any row → full details incl. lyrics, templates, aired time, like count; verified live
- [x] LISTENER TASTE PIPELINE live (Spotify username / playlist / YouTube / text → scrape → style-tag → mix via directive); UI panel live
- [x] README rewritten for Jellyfish Jam
- [ ] verify across a live track boundary that handoff switches exactly once with no skips
- [ ] impeccable detect --json batch pass (still pending from round 2)

## Impeccable detect pass (round 3)
- 29 findings → 5. Fixed: 2 side-tab borders, 9 dark-glow halos, 11 undersized texts (now ≥11px), 1 wide-tracking, 1 radial halo, em-dash trim, nested-card tint removal
- Accepted exceptions (house style, deliberate): Geist + Geist Mono (vivid-fish-brand tokens), nixie-tube text glow (#c99755), rivet radial dots, layered glass plate inside brass frame

## Round 4 ledger (2026-12-12) — cast kit, covers, karaoke, the abyss
- [x] COVER ART: gateway image model verified (`/v1/images/generations`, model `image`, ~73s, base64). `makeCover()` runs in parallel with the audio render (Promise.all) so it costs no cycle time; `/cover/:id` serves it (immutable cache), 302→app icon when absent; now-playing plate, up-next rows, details sheet and Media Session artwork all use it
- [x] COVER UNIQUENESS: songwriter returns an `art` object per song (style/palette/subject) and is instructed to rotate mediums relentlessly (linocut, risograph, oil, collage, cyanotype, ukiyo-e, glitch…); prompt bans AI cliches (centered orb, neon grid, bokeh soup); server-side fallback pool of 8 directions when the LLM omits art
- [x] LOUDNESS: `loudnorm=I=-14:TP=-1.5:LRA=11` on both the FLAC fade chain and the MP3 encode
- [x] CAST: Cast SDK sender on Android/desktop (session → DefaultMediaReceiver, autoplay at server-aligned currentTime, re-loads on track change, local audio pauses); iOS path uses `webkitShowPlaybackTargetPicker`; toast explains the AirPlay route when neither exists; real cast glyph on the button; SDK-ready gate removed (it could fire before the listener was assigned, which silently killed the button)
- [x] SLEEP TIMER (30/60/90 → off) and SPACEBAR play/pause (ignored inside inputs)
- [x] KARAOKE LYRICS: gateway STT only returns word/segment timings for audio <40s, so the server slices each rendered track into 38s chunks, transcribes them in parallel with `stt-diarize` + `diarized_json` (~0.4s/chunk), stitches the timeline, and fuzzy-aligns written lyric lines to sung segments in order (gaps interpolate; proportional word-count estimate is the backstop). Timings ship in meta; the plate shows the current line live and the details sheet renders every line with active highlight + auto-scroll
- [x] THE ABYSS (centerpiece): Three.js scene replaces "empty third of the screen" — a jellyfish (shader bell + bead tentacles) swimming a drift path with marine snow and orbital light shafts, camera trailing as a companion; one post-pass fragment shader implements four instant-switchable stylizations (WATERCOLOR palette-posterize + paper grain + wet edges, PIXEL grid-quantize, INK sobel lines + halftone, BLOOM radial glow); lens chip cycles + persists; drag orbits; audio level pulses the bell; all verified on mobile screenshots
- [x] Future-game core documented: scene graph (jelly, snow, shafts, camera) is style-agnostic; styles are swappable post passes, so new pipelines = new fragment shader or material set, and the world can grow inputs/interaction later
- [ ] verify cast menu appears on the user's actual phone (Android Cast picker or iOS AirPlay)
- [x] THE ABYSS as impossible place (not literal ocean): shader sky-dome follows the camera — violet depth, solar-gold horizon band braided around the whole world, two aurora curtains (teal/coral + gold) flowing over it, sun-core bloom, star sparkle; halo rings orbit the jellyfish; light shafts edge-faded. Verified on mobile in every stylization
- [x] WORLD BUILD (round 5): the rendered scene is the world — fullscreen fixed canvas under a floating UI (.shell z-index above it), no contained hero box; 2D `#sea` retired
- [x] SCHOOL: one companion jellyfish the camera follows + six smaller ones on their own drift paths, varied scale and bioluminescent color pairs
- [x] MUSIC VISUALIZATION: analyser bands (bass/mid/treble) → bell glow + ring flashes; beat detection via bass flux against a smoothed average, pulse rate locked to the track's bpm tag when present; a slow energy integrator (energy += (loud-energy)*0.04) makes the world remember how the music has been moving, driving aurora intensity and snow drift
- [x] STORY INPUTS: track tags tint the whole sky (nostalgic→violet, tropical→teal, heavy→coral, acoustic→warm); station history length adds star sparkle (the world remembers what has aired); tap on the scene pulses the school; drag orbits
- [x] SENSORS: devicemotion tilts the camera and view (iOS permission requested on first tap); AmbientLightSensor (where available) dims/brightens the water with the room
- [x] style pipelines unchanged and still instant-switchable behind the single post pass

## Round 6 ledger (2026-12-13) — world-first chrome + requirements mapping
- [x] IMAGE-MODEL DESIGN BRIEFS: generated two full-requirements UI concepts (`/tmp/ui-refs/brief1.png`, `brief2.png`) from the entire ledger; both converge on: status as bare dots, one glowing hero ring + satellite glyph controls (no transport box), constellation archive top-right, console drawer tab bottom-right, riveted corner brackets, floating glass plate over a fullscreen painterly world
- [x] CHROME CUT: brandbar reduced to wordmark + three status dots (live/writing/render, tooltips carry the meaning); deck brass box replaced by floating cluster (hero play ring + circular skip/cast/sleep glyphs + volume); porthole brass vault replaced by glass plate with hairline border; nixie counters demoted to 9px labels
- [x] CONSOLE DRAWER: retune, listeners' taste, studio feed, up-next and archive panels moved into one edge tab (◈ CONSOLE, Escape closes); main screen shows only the world
- [x] CONSTELLATION ARCHIVE: every aired song is a star (deterministic from track id), consecutive stars linked; tap a star to replay it from archive mode; the archive panel stays in the console for lists/likes/details
- [x] LIVE TICKER: one mono line under the transport shows the newest studio-feed event, so "follow along" survives with one line of chrome
- [x] CORNER BRACKETS: thin brass L-fragments pin the viewport (pointer-events none)
- [x] RADIO NEVER SILENT: idle timeline freeze (advanceTimeline gated on presence) + empty-tank loop rewinds the last track when the queue drains, so a fresh listener never finds an empty tank
- [ ] verify cast menu on the user's actual phone (Android Cast picker or iOS AirPlay)
- [ ] final impeccable detect batch after the chrome pass settles

### Requirements → home (world-first placement map)
- live/writing/rendering status → three dots beside wordmark (tooltips)
- now playing + progress + karaoke line + likes + provenance → glass plate
- play/skip/cast/sleep/volume → floating transport cluster
- latest studio event → one-line ticker
- archive/replay → constellation stars (+ archive panel in console)
- retune + vibe chips, listeners' taste, full feed, up-next → console drawer
- lens/style switch → fixed chip top-right (unchanged)
- everything else (PWA, media session, localStorage, veil, copy voice) → unchanged, behind the scenes

## Round 7 ledger (2026-12-13) — world visibility + mobile game controls
- [x] THE SCENE IS THE SCREEN: compact now-playing shard (52px cover, 20px title, 3px progress, live lyric line, like pill); story content (tags, note, provenance) moved to the details sheet; transport pinned to the thumb zone; ticker floats above it; footer and VU/counters hidden on phones
- [x] MOBILE GAME CONTROLS: one finger orbits with free azimuth and full polar range (±1.35rad); two fingers pan the focus in the camera plane; pinch zooms (clamped 3.5–42); double-tap recenters on the school; plain tap still pulses it. Verified with synthetic multi-touch (pinch 12→5.0, orbit yaw/pitch change)
- [x] CAMERA: pulls back so the school reads as a school (lead 0.85 scale, companions 6–12 units out, orbit 12)
- [x] VISUAL PASS: ordered dither + finer quantization kills the ruler-straight posterize seams in the watercolor pass; bell grain breaks rainbow banding; marine snow becomes soft round dots; ticker gets a shadow backing; volume slider removed from the phone deck (OS media keys own volume) so it no longer collides with the CONSOLE tab; constellation moved off the glass shard into empty sky
- [x] DEBUG HOOK: window.__jam exposes dist/yaw/pitch/pan/style for control tests
- [ ] verify the seam fix and the school framing on the user's real phone

## Round 8 ledger (2026-12-13) — seam, silence, orbit limits
- [x] SEAM KILLED: the ruler-straight horizontal bands were the watercolor post-pass quantizing a smooth sky gradient (7 levels, hard boundaries). Ordered dither + noise jitter before quantization and 11 levels now break the bands into wet paper edges; verified seam-free on mobile
- [x] SILENCE ROOT CAUSE + FIX: a restart left current=null with an empty queue; the engine only airs a track when a render finishes, so the station waited in silence. `refillTank()` + a 10s watchdog now put the newest finished song on the volume straight back on air (also detects a current whose files vanished). Music confirmed on air after the fix
- [x] VERTICAL ORBIT: pitch clamp was ±1.35 rad (77°); now ±1.55 rad (89°) — a full polar sweep in both directions, no wall
- [x] BELL BIOLUMINESCENCE: the bell mixed to near-black at center under the watercolor palette (black umbrella); now glows from inside (deep+glow base) so every stylization keeps a luminous bell
- [x] TENTACLES: square point sprites made blocky glitch slabs; a shared soft round dot sprite + smaller sizes make them delicate glowing tendrils
- [x] TICKER: one line, ellipsis-clamped (was wrapping four lines over the world)
- [x] VISUAL AUDIT list (spot-and-fix): posterize seams (fixed), dark bell (fixed), slab tentacles (fixed), volume slider colliding with CONSOLE tab (slider hidden on phones), constellation tucked under the glass shard (moved to mid-sky), ticker over bright tentacles unreadable (shadow + single line), stray hairline inside the shard top (cosmetic, left), marine-snow cross sprites (now round dots)

## Round 9 ledger (2026-12-13) — seam root cause + watercolor recipe
- [x] SEAM, FOR REAL: BLOOM lens proved the scene itself was seamless; the straight edges were the watercolor post-pass's per-pixel white-noise hash aliasing against quantized gradients into rectangular brightness patches. The pass was rebuilt without per-pixel hash: correlated value-noise tooth, 8-level palette quantization, wet-edge pooling at luminance steps, low-frequency paper fiber, softer vignette. Dome subdivided 32x24 → 64x48 while we were there
- [x] WATERCOLOR LOOK: first rebuild read as TV static (user: "doesn't look as good anymore"); grain amplitude halved again and fiber multiplied down so the wash reads as paper, and the bell's inner glow lifted (deep+glow*0.55) so it stops going dark under the palette
- [x] QUIET WINDOW explained: the user's 12:41 screenshot caught the pre-refill drain; /api/state confirmed current on air afterwards; the refill watchdog covers it in ≤10s now

## Round 10 — phone scroll bug, lyric timings, clean-room follow-ups
- BUG (user screenshot): on the phone the now-playing plate was clipped at the top and the document
  rubber-banded. Root cause: body had `min-height:100vh; overflow-x:hidden` (scrollable document) and
  the in-flow chrome started under the overlay url bar. Fix: `height:100%; overflow:hidden;
  overscroll-behavior:none` on body, and `.shell { padding-top: 96px }` under 900px so the brand bar and
  plate clear the overlay bar. Verified: scrollHeight === innerHeight, screenshot clean at 430x932.
- BUG (user report): "lyrics play really fast and end before the song is halfway through." Root cause:
  `transcribeTimings()` fired five parallel diarize requests; the gateway dropped some (503s), and
  `.catch(() => [])` swallowed them silently, so timings stopped at the last surviving chunk (~26s of a
  187s song). Fix: retries (3 attempts, backoff) per chunk, two-at-a-time concurrency, and a console
  error when a chunk still dies. `alignLines()` already interpolates gaps, so the whole song is covered.
- Backfill: `retimingSweep()` at boot re-times recent tracks (current + 3 queued + 6 history) whose lyric
  span ends before 60% of the song. Logs confirm: d187e4d3 -> 113.56s, 7f71c55b -> 104.56s (a 503 chunk
  recovered by retry).
- Clean-room follow-ups to dot and muse: evolve-the-best + full bug hunt + TLA+ model of the station
  protocol. Provider protocol learned the hard way: a follow-up message must start with the line
  `Follow-up <acp-work-id>` (dot: acp-26c94a4d3aa1331fcf3591de, muse: acp-2864d14748a0c0f59a49fdfc);
  two rounds of sends were refused without it. `tear` checked and rejected as the bug-finding tool:
  pip tear 0.0.2 is seismic text analytics, npm tear 0.0.0 is an empty placeholder; TLA+ + everystate
  (formal-verification skill) is the right instrument, and both workers were told so.

## Round 11 — convo issue sweep: collect, fix, route
Issues collected from the whole conversation and their status:
1. phone scroll/clip — FIXED (viewport lock + chrome below overlay url bar), verified at 430x932.
2. lyric lines ending early — FIXED at the source (STT chunk retries, 2-at-a-time) + boot retiming
   sweep; sweep bug fixed same round (history is newest-first, slice(-6) re-timed the six OLDEST
   tracks); sweep now covers every truncated track.
3. cast does nothing — FIXED (version-variant receiver constant pinned inside the click handler
   threw before requestSession); every branch reports; __castState() debug hook; research in
   research-cast.md AND saved to the divan corpus (webcast dir) per the dotfiles convention.
4. dot TLA witness "trim leaves an encore with no media" — FIXED: trim now skips ids that are on
   air, queued, or duplicated later in history (refillTank re-airs old tracks, so history can hold
   an id twice; deleting the older duplicate pulled media from under live state).
5. dot TLA witness "unreserved completion overfills the tank" — FIXED: inFlight reservation counts
   ready + rendering against queueTarget, so two workers cannot each start for one free slot.
6. "divan" misread as an agent — CORRECTED: it is the research-corpus CLI (~/code/dotfiles/divan,
   divan find/new/land). Research went there, not to a provider.
7. clean-room follow-ups blocked for lack of repo access — Lead granted tnunamak/vivid-radio to dot
   and muse; follow-ups resent as normal jobs with the pushed base sha; workers read a pinned checkout.
8. fleet verdicts — recorded via dalan.mjs decide (accepted for both first clean rooms; applied for
   dot's follow-up witnesses; useful_negative for muse's blocked follow-up).

## Round 12 — painted kit, beat-sync, pole camera, chrome strip (2026-06-25)

- Beat-sync visualizer: 2048-point analyser split into kick/low-mid/presence/air bands
  (Hz→bins at real sample rate); kick = positive flux vs rolling floor, 220 ms refractory,
  reset on track change. Whole school contracts ~30% on the same beat (35 ms attack,
  240 ms settle); pooled expanding rings (3 max) from the lead on each kick; presence
  drives snow brightness, air drives tentacle shimmer; reduced-motion gets 8% accent, no rings.
- Camera: pitch unclamped with wrap; up-vector = pitch tangent (unit everywhere) so the
  orbit crosses both poles and can go upside down with no horizon snap.
- Painted UI kit: 9 generated assets (public/img/*), mattes keyed to alpha; play/pause hero
  ring swaps art with state; skip/cast/sleep/like/retune/console are paintings + HTML words;
  ghost boxes, corner brackets, VU canvas, 3 status dots and decorative heading dots stripped;
  counters and VU out of the world view; sleep state now a text label, not a glyph.
- One LIVE word replaces the three dots: "● LIVE — same song for everyone" / coral ENCORE.
- Constellation retired (CSS-hidden, render stubbed); labeled ARCHIVE · N aired entry
  bottom-left opens the console at the history panel. Full Wake river rebuild = next round
  (muse branch).
- Fleet: dot and muse grants still deliver context-only; both refused to fabricate diffs and
  were re-dispatched as fresh jobs; verdicts recorded useful_negative for the blocked rounds.
  dot also owns the pstack create-formal-verification-skill job; muse owns the image-kit +
  Wake implementation branch.
- Verified: 430×932 screenshot shows painted kit, LIVE word, ARCHIVE count 22, no corners/VU;
  all 9 /img/*.png return 200; sw bumped to jj-shell-v6.

## Round 13 ledger (2026-06-25) — home in vivid-radio; §3 risk classes squashed

- THREAD HANDOFF: radio work now lives in its own registered project (vivid-radio), so
  [dot-build]/[muse-build] dispatches bind server.js + public/ (the ACP adapter pins worker
  checkouts from the delegating thread's workspace — waspflow was the wrong home).
  Predecessor thread settled. HEAD at handoff: 9ffe443.
- dot pstack create-formal-verification-skill job (timeline protocol: advanceTimeline /
  refillTank / history-trim / inFlight + presence gate) dispatched against 9ffe443. Two
  bridge bounces first: `authority_claim` false-positive on "one free slot" (dalan
  submission-policy.mjs:232; Lead logged it as a lint defect) and undeclared `~/.agents`
  instruction paths (contract inlined into the brief instead). Third attempt running;
  complaint filed with the Lead thread.
- SLEEP vs TRACK CHANGE — FIXED: `slept` flag; track changes keep a slept station asleep
  on both paths (alignLive auto-play skipped; cast loads with autoplay=false). Explicit
  play (button / cast remote / media session play) clears it.
- CAST — two fixes: a track change while casting no longer doubles the audio (the local
  element stays a synced remote while a session is active), and receiver drift gets a
  bounded correction (one reload-at-server-position per 30 s when the receiver plays and
  drifts >4 s) instead of an unbounded re-seek loop.
- LIKES — FIXED: a like is remembered only when it lands. Pre-reply double-tap guard
  (synchronous add), revert + honest toast on failure, server-returned count is truth,
  localStorage persists landed likes only.
- LOCALSTORAGE private mode — CLOSED: every access already try/catch; corrupt `jj.liked`
  guarded to an array.
- PRESENCE GATE — VERIFIED benign: advanceTimeline runs on a fresh clock inside /api/state
  and /api/skip before answering, so the idle freeze is observable by nobody and catch-up
  is synchronous with a listener's join.
- Both inline scripts pass `node --check`.

## Round 14 ledger (2026-06-25) — chrome out of the way; formal verification lands

- TIM'S SCREENSHOT (430×932): the brand tile + wordmark + LIVE line + glass plate stacked three
  boxes over the world. Fixed: brand bar hidden on phones; the plate is bare text over the water
  (text-shadow for legibility, no glass, no hairline, no backdrop blur); the live/encore status
  word rides the now-playing shard and shortens to "● LIVE" / "● ENCORE" on phones (full sentence
  stays on desktop); the console tab shrinks to its lantern glyph on phones so the transport row
  no longer collides with it. Verified on the live URL at 430×932: world is the screen, one clear
  thumb row (play/skip/cast/sleep + lantern), archive entry and ticker untouched.
- FORMAL VERIFICATION LANDED: dot's create-formal-verification-skill job completed against
  9ffe443. Installed at .agents/skills/verify-timeline-protocol/ (7bc0516): TLA+ model +
  everystate harness + real-source checks; launcher re-run green. One real finding: refillTank
  ranked by meta.json mtime and validated only the chosen id, so a newer metadata-only track
  blocked an older playable one and the station could sit silent with usable audio on disk.
  Fixed (68709e5): rank candidates, air the newest playable. Model + launcher updated with the
  fix; `refill-rank` is the negative control reproducing the old behavior; sync commit advanced
  to 68709e5. Scratch-break proof: removing the trim guard still trips
  SOURCE_TRIM_REMOVES_REFERENCED_MEDIA and disappears with the scratch copy.
- Fleet note: the dot job needed three dispatches — authority_claim lint false-positive on
  "one free slot" (fixed by Lead's diagnosis, logged as a dalan defect), undeclared
  `~/.agents` instruction paths (fixed by inlining the contract). Complaint filed with Lead.

## Round 15 ledger (2026-06-25) — the plate becomes light, not furniture

- Round 14 removed the glass but the base `.np` gradient still painted a hard dark rectangle on
  phones. Replaced with a radial shadow pool (rgba(4,10,16,.52) → 0 by 74%): the title, LIVE
  word and lyric line stay legible on any palette and the world never sees a box edge.
- The status ticker collided with the archive button at 430×932; lifted from bottom 88px to
  152px, above the archive row at every width.
- The like count floated beside the heart disc over the bright water; it now stacks under the
  disc inside the button with a hard text-shadow. Nothing lost: count, heart, transport, archive,
  ticker, lens chip all still present, one thumb row.
- Verified on the live URL at 430×932 after each deploy; computed styles checked in the same
  session (radial background live, ticker top 765 vs archive top 782).

## Round 16 ledger (2026-06-25) — the impeccable re-run's first find was a silent blank

- The impeccable re-run (dual-agent critique: design review + detector/browser evidence) opened
  by inspecting the two surfaces the round-14 screenshots never covered: the console drawer and
  the Wake. The drawer showed the submit buttons crushed into 40px circles whose labels spilled
  past the card, and the Wake card sat empty under its own headline.
- Root cause of the empty Wake: `render()` threw `evs is not defined` at the studio-feed block —
  a leftover from the round-12 cleanup — so everything after it (feed, tank queue, Wake, footer)
  never rendered on ANY surface since round 12. One line fixes it: `const evs = state.events || []`.
- Console ergonomics on phones: retune/taste rows stack full-width for thumbs; the submit buttons
  are 44px pills with the icon and label inside the bounds, on phones and desktop alike; the lens
  chip hides while the drawer is open so it never sits on drawer copy.
- Verified on the live 430×932 build: 22 Wake rows, 2 tank rows, 14 feed rows, 368×44 pill
  buttons, column rows, lens display none with the drawer open.
- In flight at round close: dot's custom /cast receiver (the abyss on the TV) and the two
  critique assessments; their findings fold into the next round.

## Round 17 ledger (2026-06-25) — critique A's P1s, fixed and verified

- The tune veil was a pointer-only div: keyboard users landed on the lens chip with no route
  into the experience. It is now role=button/tabindex=0 with an Enter/Space handler, and
  dismissing it hands focus to Play — the one-gesture moment, now with a keyboard path.
- Critique A sampled the light watercolor frame at the 5th percentile: title 2.57–3.31:1,
  lyric 1.15–1.49:1 against 4.5:1. The round-15 shadow pool is denser across the glyph area
  (.68 core, .42 at 44%, falloff to 88%) and the 11px phone lyric is 12.5px.
- Skip looked local but is global: it now ends in an explicit result toast naming the scope
  ("skipped for everyone — the station moved on") or an honest failure message, and the three
  satellites grew from 40 to 44px without stacking.
- Accessibility names and states: like carries "like this song" + aria-pressed; the lantern
  carries aria-expanded on all three open paths (tab, archive, Escape); focus is a two-layer
  cream-on-dark ring.
- New standing note recorded in ROADMAP §0: delegate only to dot and muse.

## Round 18 ledger (2026-06-25) — the abyss on the TV

- dot's sealed patch (sha 5d0bbc…) applied clean on the moved HEAD: server.js static route,
  public/cast.html receiver, sender constant. /cast returns 200 on the live deploy and the
  1920×1080 standalone view renders the procedural school, LIVE chip, cover and title.
- Receiver truthfulness: only station-media URLs from known origins are accepted; lyrics are
  held to the real audio playhead; a disconnected or mismatched stream is never called LIVE.
- Sender gap closed: the load message now carries title/artist metadata, so even when
  /api/state is unreachable the TV shows the song's name instead of "Cast audio".
- Tim's manual step remains: register the Custom Receiver URL in the Cast developer console
  and swap the one sender constant; dot verified everything short of a real Chromecast.

## Round 19 ledger (2026-06-25) — critique B degraded, detector re-run here

- B arrived without tooling (no impeccable launcher, no live browser on muse's VM); its
  manual scan named the same a11y gaps critique A did, and those are fixed: explicit
  aria-labels on skip/cast/sleep, row likes carry name + pressed state, ⓘ named.
- Detector re-run on the owner machine: 23 findings, 19 after the 11px floor; the residue is
  logged false positives in ROADMAP §3 (procedural icons, diegetic glows, porthole rivets,
  committed mono voice).
- Standing note honored: only dot and muse were dispatched for both assessments.
- Verified on the live 430×932 build: 44×44 satellite boxes, aria states flip, Enter on the
  veil dismisses it and focuses Play, drawer pills stack.

## Round 20 ledger (2026-06-25) — world-class sweep of every standing ask

Owner pushback: feedback from this thread and the waspflow thread had not all been addressed
to a world-class standard. Standing note 14 added to ROADMAP §0. This round sweeps every
owner ask, ships the gaps found, and dispatches the rest to dot and muse only.

- Full feedback sweep of the predecessor "AI-Generated Radio Station App" thread completed:
  every user message re-read in full (1652, 1669, 1683, 1691, 1713, 1721, 1905, 1924) and
  cross-checked against the ROADMAP ledger and the live deploy. The one clean-room promise
  never merged — design-muse.md (flooded cathedral) + design-dot.md (The Fold) — is now an
  active build job, not a deferred doc.
- Karaoke ledge (muse doc promise, dot doc "lyric ledge"): the single lyric line became a
  three-line ledge — previous and next lines dimmed, current line word-swept by interpolating
  word times inside each line's real [start, end] span from the server's aligned/estimated
  timings. Verified live at 430×932: prev "If I shake, don't stay—", cur sweeping 2/5 words
  lit, next "Runaway, runaway,". Screenshot on file.
- Join-at toast (muse set-piece): first playback past 20s announces "you joined at M:SS of
  this track — the whole school is here for this moment", once per load.
- Retune honesty (dot doc "In line / Shaping / Aired"): the directive line now appends
  "shaping the next track from these words right now." while station.generating, and will
  prefer the server's retuneStatus once the taste job lands.
- Research landed in divan (22193ca): lrclib's two-tier timing model (LRC floor, word-level
  Lyricsfile upgrade, interpolated sweep when only line timings exist) and the iTunes Search
  API's fuzzy-match/no-SLA pattern (rank artist-exact first, race the fetch, honest fallback).
- dot's world review came back read-only (work order read-only claim) with two real bugs;
  verdict `accepted` (acp-da433c20fcf07a34fd0cf1d2); both bugs fixed in main the same round:
  1. WebGL path starved the analyser — band sampling moved into renderer-independent
     sampleBands() called before the hidden-canvas early return; all four bands decay on pause.
  2. The no-WebGL sprite drawer was shadowed by the icon painter (same classic script,
     duplicate `drawJelly`); icon painter renamed drawGlyphJelly; fallback school draws again.
- dot re-dispatched as [dot-world-2] with explicit edit/commit/push authority and its own
  build plan inlined: cathedral + fold place, pooled archive/star/juvenile/mote entities,
  confidence-gated pitch drift, bounded snow density, one hysteretic drop pulse wave, four
  post-pass looks (Silk/Watercolor/Ink/Prism; Afterimage deferred), hidden-document frame
  suspend, reduced-motion near-still school, adaptive density. Cast untouched.
- muse dispatched as [muse-taste]: multi-artist quick-taste split/union, raced catalog fetch
  with honest partial flag, retuneStatus on /api/state, truthful client feedback.
- Quick-taste reliability (Tim 1905 "extremely reliable"): existing handler already races the
  catalog and falls back to the raw words as directive; muse's job raises coverage and honesty.

## Round 20 final ledger (2026-06-25) — world lands, taste hardens, lyrics proven

- The clean-room worlds are LIVE, not docs: dot's sealed patch (+534/−311, index.html only,
  digest 1276896e…) applied clean on moved main. The flooded cathedral now replaces the
  amber horizon: fogged weather volumes, one chalk-light crease seam, dark fade-to-black
  floor with dim mirrored bell proxies, marine snow distinct from fixed archive stars,
  pooled history jellies sized by likes and tinted by tags, a warm lantern juvenile for a
  ready queue entry, shelf motes that claim no presence, one hysteretic drop pulse wave,
  four post-pass looks (Silk/Watercolor/Ink/Prism, Afterimage deferred), hidden-document
  frame parking, adaptive density, reduced-motion near-still school. Cast untouched.
  Verified 430×932 under Silk before deploy; verdict `applied` (acp-72a60a3b…).
- Quick taste is multi-term and honest (muse's patch, merged over moved main): "A, B and C"
  splits and resolves each term, relevance-gated (artist-exact first), 4s race with a
  partial flag, garbage falls back to the raw words as directive, and the console shows
  "In line — shaping a track from your words" vs "the station is bent to X" from the new
  /api/state retuneStatus. Verdict `applied` (acp-b51701e4…).
- Lyrics timing is now PROVEN, not assumed. /api/verify-lyrics cuts each timed window out
  of the real audio, transcribes just that window, and requires the sung words back;
  /api/realign re-derives timings and onset-anchors any line >0.9s from a vocal onset read
  off the audio's own energy envelope (vocalOnsets); scripts/verify-lyrics-stt.mjs drives
  verify → repair → re-verify. Two real harness bugs were caught and fixed on the way
  (last-partial-frame over-read returned zero onsets everywhere; the snap was gated on STT
  success so gateway 503s skipped it). Final run: 6/6 tracks PASS (ratios 0.72–0.84+),
  with stt word matches where the gateway can hear and onset corroboration everywhere.
  "PROOF HOLDS — every timed line comes back from its window."
- Fleet discipline held: three dispatches, all dot or muse; two read-only refusals turned
  into sealed patches applied host-side; the [dot-build] first-line marker is the write-scope
  lever (acp-bridge.mjs buildAssignment) and is now the house pattern for builds.
- Research landed in divan (22193ca): lrclib two-tier timing model; iTunes fuzzy-match
  reliability pattern. Both directly informed this round's work.
