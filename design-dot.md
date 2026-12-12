# Jellyfish Jam: The Fold

> Clean-room design by **dot** (delegated clean-room job, 2026-12-13).
> Note: dot ran context-only — it did not see the code zip, screenshots, or session
> transcript — so its critique section is principles, not observations.

**A radio station inside a piece of sky folded so two strangers can stand on the same minute.**

Keep the name Jellyfish Jam. "The Fold" is the name of the place. On arrival, you should know what's playing before you know how to move around. Ten minutes later, you should still be able to drift somewhere beautiful without ever losing the station.

## The place

Imagine a horizon made of fabric folded into three terraces. The floor slants up into the sky, the sky has an underside, and a thread of pale light runs along the hinge. There's no water, glass dome, or outer-space backdrop. The school swims through the folds as if the creases were currents. At the right angle, the folds line up into a single ribbon. That ribbon is the station's live signal.

Start with 16 jellyfish and one persistent formation. A song brings out a distinct formation, not a whole new cast: close-set warm bells on a quiet song, a wide diagonal school when the beat opens out. Give the lead voice one near-field bell and the backing parts a few faint companions. Bass envelopes lift the school and bend the cloth; transients draw short ripples; the prevailing pitch range shifts where the school sits vertically. Map each to a different movement so the world doesn't jiggle in response to everything. Slow these changes enough to read, and leave the visualizer calm when the track is quiet. Track tags bias color with a deliberate gradient across transitions; they don't pick a new arbitrary palette every beat.

Behind the school, previously aired tracks light small pinholes along the fold. Show a curated handful at first; the full Archive is always one tap away. As you enter the Archive, the same stars sort into dated bends of the horizon. New stars mark completed airings, with a distinct mark for an encore so it doesn't pretend to be a newly generated track. No "rarity" is tied to listening, spending, or being present at a particular time.

Tilt shifts parallax locally by at most 4° once opted in. Ambient light, where available and explicitly permitted, trims local glow rather than changing the colors other listeners see. No sensor API is required to enter. Reduced motion produces a nearly still school, no parallax, and slow tone changes instead of ripples. All personal camera movement and tap pulses are local. The server's song, lyric timing and retune outcome are shared.

### Four lenses, one scene

Put the lens switch on a four-mark strip you can reach without opening settings. Keep the same camera, geometry, hit areas, audio features and UI over the scene. Each lens is one post-pass fragment shader sampling the same pre-rendered scene color and packed depth/ink mask. Warm all four on the first idle frame that has budget, then flip the selected material without new assets, a second camera, or a route change. Return to the current lens if the new one is still warming; never hitch the audio to switch a look.

- **Silk:** soft depth haze and light stipple. Default, with the clearest school silhouette and the least glare.
- **Ink:** three luminance bands plus a contour brush, like a woodcut moving on dark stock. Momentary accents mark downbeats without flashing the entire screen.
- **Prism:** calibrated chromatic separation only along the fold and at strong edges. Keep depth and shapes more important than color; text is unaffected.
- **Afterimage:** screen-space hatch with beat-phase displacement, like a risograph whose layers slip and settle. No accumulated frame history or ghosting required, so switching in and out is immediate.

Treat the Fold as a scene with named lanes, fold coordinates, school entities, a stable clock and an interaction layer. A later game can add local wayfinding, timed gates, or gliding through the gaps the school opens. Its scoring and progress cannot steer the station mix, gate access to music, or change another listener's timeline. Prototype the glide before committing to any objectives.

## Where everything lives

On a 390 × 844 design reference: a thin safe-area-adjusted top strip says "LIVE · Jellyfish Jam," with the current station status spelled out; the upper scene is free for orbit; the lyric ledge sits below the school; a bottom dock leaves the phone's gesture area clear. The dock shows cover, title, play/mute, and unmistakably labeled **Archive**, **Retune**, and **More**. Desktop opens sheets beside rather than over the scene. Use visible affordances for every operation. A star, trail, or seam may offer a shortcut, but nothing requires finding one in a moving picture.

| Place | What it does |
|---|---|
| **Live strip and dock** | Show now playing and current station state on every screen. On the first visit, a single **Listen live** gesture starts audio. Show **On air**, **Reconnecting**, or **Encore** honestly; local mute does not stop the station. The dock keeps track title and original cover visible. A listener-count badge is optional; omit it rather than inventing presence. |
| **Lyric ledge** | Show the current complete line, plus previous and next lines in quieter type. Set the active line by the live playback position; progressively highlight words only where actual timing is available. Let longer lines wrap; don't make lyrics crawl horizontally. Tap to open full lyrics with adjust-size, jump-to-current and a clear live-follow toggle. Keep manual scrolling stable. With no timing, label lyrics "Not synced yet" and show the full text, not a fake karaoke animation. Screen readers announce track changes by default, not every line. |
| **Now-playing sheet** | Tap the cover or title for the full per-track artwork, the track's tags and mix notes, lyric credits, and **Like** with visible count and pressed state. Show the public retune that influenced the track if publishable, and modest taste notes such as "drawn from the owner's late-night soul picks" without publishing private listening history. Keep likes attached to the track, not to the current airing; buffered taps settle idempotently. Press-and-hold reveals artwork without chrome. |
| **Archive** | The star field is a spatial index, paired with a proper searchable list with dates and track durations. Any track can play privately, even when it's not on air. Replay changes the badge to **Archive playback**, supplies scrub controls for that track only, and pins **Back to live** at the bottom. One tap rejoins the current live edge; no slow fade pretending two different songs are live together. |
| **Retune** | Tap the warm seam or dock button. A small sheet asks, "What should the next new track lean toward?" Accept free text and give examples. Show the owner-taste anchor and the visitor's lens separately: "Station anchor: off-kilter soul. Your lens: an empty laundromat at midnight." Everyone can submit, but submissions are accepted in bounded fair order, one pending per visitor, with plain status: **In line**, **Shaping a track**, **Aired**, or **Didn't air**. Never interrupt the current track. Moderated directives or failed generation get their own honest status; no secretly replacing the anchor. |
| **Listener taste** | Retune has a secondary **Bring a reference** panel. Paste a public Spotify or YouTube link; preview the public title, artist and accessible tags before offering **Use as inspiration**. Scrape public metadata only; no account sign-in, private playlist, audio download, or silent indexing into the owner's taste. Show what was actually fetched and let a listener proceed with text if the public page is inaccessible. The link is optional and never publishes a visitor's account information. |
| **Feed: Follow along** | A dotted trail in the scene corresponds to a proper feed sheet: retune accepted, new track shaping, now airing, encore/reconnecting. This reads server state; don't show a fictional progress bar or a fake ETA. Up-next shows a named track only when audio is ready and the server has committed to it. Otherwise say "A new track is taking shape" or "Nothing queued." Offer details in the feed, not a waterfall of live toasts. |
| **More: Cast, sleep timer, display, install** | Cast is an explicit output choice when available; the receiver takes the same station timeline and shows its own connection state. The sleep timer offers 15/30/60 minutes plus a custom option, gently fades this device or the selected cast session, and never stops the global stream. Show the countdown in the dock. Offer PWA installation only when supported. The installed experience should resume into the live edge and maintain playback/background controls where the platform permits; if suspension stops it, show "Tap to rejoin" rather than promising uninterrupted background audio. Low-motion, no-3D and sensor settings remain one tap under Display. |

One finger orbits, two fingers pan, pinch zooms, double-tap recenters, and a tap on open scene space sends a quiet ring through the school. Use a movement threshold so a stationary tap can produce a pulse without firing after a drag; resolve double-tap before committing a pulse. Gestures only belong to the scene, never to dock controls or scrolling sheets. Make recenter available as a 44 × 44 button, add zoom controls and keyboard rotation, and give sheets ordinary tab order and escape/back. The no-3D mode keeps every table action and a still illustration. Don't redirect a swiping lyric reader into camera movement.

## A shared station that survives real networks

The server assigns each airing a stable ID, track ID and start instant; the client joins at the server's current position instead of starting the song at zero. A receiver that wakes or reconnects reads the current airing and catches up. The target is within 500 ms of the server playhead after a short settling window, with cast and suspended devices measured separately; if a device is materially behind, explicitly rejoin rather than drifting for the rest of the song. Measure against actual audible playback, not the UI clock. Base karaoke and the visualizer on each listener's synchronized playback position. No visitor can pause, rewind or scrub the shared station itself.

The owner's gateway generates lyrics, then music, then timing and distinctive per-track cover art. Generate while someone listens, at most one new track at a time and one ready track deep to start. A retune can only enter before the next track is committed; otherwise the sheet says it is in line for a later track. Keep a replay-ready reserve of previously aired music for long generations. If generation is late, air a labeled encore rather than shifting the advertised start instant or leaving a silent gap. Persist audio, lyrics and actual timing, artwork, public tags and provenance before the track is advertised as ready; cover failure can use a labeled temporary sleeve without blocking audio.

When there are no active listeners or cast receivers, scheduling new gateway work stops. Use a brief zero-listener grace interval to absorb device reconnects. A replay-only schedule can advance from stored tracks without spending gateway credits; the first return joins that common timeline and restarts one generation, never one per visitor. Pending retunes wait for a live audience. Presence is a playback heartbeat, not every open tab. Archive-only playback does not wake the generator.

## Visual rules

- **Palette:** #06111b deep ocean for the sky, #82d9df aqua for the live seam and active lines, #f1b4be coral for a queued retune, #dccb9a sand for archive accents, #f1ebd9 cream for readable text. Put small labels on an opaque or 92%-opaque deep panel and measure contrast across all lenses; target 4.5:1 for ordinary text. Never use aqua/coral as the sole state signal.
- **Type:** Geist 16 px body, 20–24 px dock title, 24–28 px active lyric on phone, 14 px inactive lyric and metadata, Geist Mono 12–13 px for clock and timing only. Use a 4/8/16/24/32 px spacing scale, 44 px minimum touch targets, 16 px margins before safe-area inset.
- **Material:** fine tone-on-tone fabric grain and a thin chalk line at the hinge. No foam, bubbles, gratuitous windows or glossy capsule overload. Reserve brightness for the current lyric and live seam, not permanent bloom. Aim for 60 fps on capable phones and a visually stable 30 fps floor on budget phones, with adaptive pixel ratio and jellyfish density. Suspend the canvas when hidden or screen-locked while audio continues where supported.
- **Signature:** at a song boundary, the school goes still for a breath while one cream stitch draws itself along a crease and becomes a new archive star. Then the next formation opens from the opposite side. Keep the actual audio transition independent from the visual timing; reduced motion replaces the stitch with a quiet state change.

## Three first visits

**First open.** A crease of light cuts across a nearly black page. Above the **Listen live** button, the title of the song already on air is legible. After the tap, you enter in the middle of its chorus. The school turns as one, and you see—and hear—the line that's playing now. You can stay right there. No sign-up, gesture lesson, or style choice stands between you and the song.

**First retune.** You type "late bus home on a night too warm for December." The sheet shows that as a lens on the anchor the station was already using. A coral knot appears on the seam, and the feed reads **In line**. The current song plays out. Once the song is committed, the feed names it; when it airs, the knot loosens and the cover resolves in the dock. If a previous request is ahead, you can see that yours is still waiting.

**First late-night solo listen.** You return to a quiet encore from earlier in the evening. The station was not spending while nobody listened. A new track starts shaping only after you join. Choose Ink and set a 30-minute sleep timer. Turning the screen off drops the render work; compatible background audio continues. The last thing you see is an old track becoming a small point in the crease. No reward counter asks you to stay longer.

## Current implementation: scope of critique

I did not see the current code, screenshots or transcript and can't say what is already implemented well or badly. From the brief, I would keep the global station clock, the owner's taste as something listeners can actually hear, and the school as the main visual attraction. In a new build, I would reject anything that turns Live into a private playlist, buries an essential control behind a world gesture, makes different lenses separate scenes, or keeps rendering and generating when no one benefits. Those are design criteria to test against the artifacts, not observations of the present UI.

## Build these five first

1. **One correct live stream:** two devices join the same airing mid-song, recover after disconnect, and distinguish local playback controls from station state.
2. **A viable generation loop:** owner taste anchor, persisted audio/lyrics/cover/timing, one bounded retune queue, honest encore fallback, and demonstrably zero new generation when idle.
3. **The Fold in one lens:** one school, the three meaningful audio drives, mobile gestures, a fixed recenter, and a no-3D/reduced-motion fallback that can all play live.
4. **The listening surface:** visible now playing, complete karaoke lines, original cover, track details and likes, searchable archive replay, and one-tap return to live.
5. **The practical edges:** three more instant lenses, labeled feed and up-next, public reference preview, cast, sleep timer, and verified installed/background behavior on the phones people actually use.