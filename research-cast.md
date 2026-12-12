# Web cast research — why the cast button did nothing, and what "cast" can actually mean here

Written 2026-12-12 against the live build (commit after the cast fix). Question from Tim:
"Cast still does nothing."

## How web casting actually works

There is no single "cast" API. Three different ecosystems pretend to be one button:

1. **Google Cast (Chromecast, Android TV, most smart TVs).** A *sender* script
   (`cast_sender.js`) discovers receivers on the **local network** (mDNS/SSDP). The page then
   loads a URL onto the receiver. With the default media receiver (app id `CC1AD845`) the
   receiver plays a bare media URL — no custom receiver app needed. This is what Jellyfish Jam
   uses: the TV fetches `https://radio.vivid.fish/audio/<id>` itself.
2. **AirPlay (Apple TV, HomePod, AirPlay TVs).** Only exposed to the web from **WebKit on iOS**
   via `mediaElement.webkitShowPlaybackTargetPicker()`, and only while media is playing. No
   Android browser has it.
3. **OS-level cast** (Chrome's own menu cast icon, Android's media notification). Belongs to the
   browser/OS, not to the page. A page cannot trigger it.

Everything else people call "cast" (DLNA/UPnP, Spotify Connect) has **no browser API at all** —
it needs a native app per device. So for a webapp, path 1 + path 2 is the whole universe.

## Browser matrix (the part that bites)

| Browser | chrome.cast sender | webkit picker | verdict |
|---|---|---|---|
| Chrome / Edge, desktop + Android | yes | — | full cast |
| Brave, Android | Chromium base, but the Cast **sender SDK support is incomplete**; `window.chrome.cast` may exist with holes | — | unreliable |
| Firefox, Android | no sender | — | OS-level only |
| Safari, iOS | no `chrome.cast` | yes (iOS 12+) | AirPlay picker |
| Safari, macOS | no | sometimes | OS-level only |

Tim's phone is Brave. That alone makes "cast does nothing" expected on that browser; the old code
made it worse (below).

## Why the old button did *nothing* (not even an error)

`initCast()` ran `ctx.setOptions({ receiverApplicationId: chrome.cast.media.DefaultMediaReceiver })`
**inside the click handler**. On SDK builds where `chrome.cast.media` (or that constant) is
missing, that line throws a TypeError, the click handler dies before `requestSession()`, and the
user gets: silence. No session, no toast, no log. That is the "does nothing".

Secondary failure modes, now also covered:
- `requestSession()` rejects when no receiver is on the network (phone on mobile data while the TV
  is on Wi-Fi is the classic). The old catch said "No cast devices found" with no advice.
- On iOS the old fallback toast told iPhone users to use an AirPlay icon that only exists while
  playing, and never called the picker when `chrome.cast` was half-present.

## Fixes shipped in this round

- `setOptions({})` — the default media receiver plays a bare audio URL; pinning a version-variant
  constant was the silent killer.
- Every branch of the click handler now ends in visible feedback: session, picker, or an actionable
  toast (network advice on Android, AirPlay advice on iOS).
- `window.__castState()` exposes `{ready, sdk, framework, chromeCast, mediaConst, webkitPicker,
  session}` so the next report can be diagnosed from the console instead of from a screenshot.

## What cast could become (the interesting part)

The default media receiver shows a black screen with metadata. A **custom Web Receiver app** (a
hosted HTML page registered in the Cast developer console) would put the abyss on the TV: the
jellyfish school, the karaoke line, the covers — rendered by the receiver, driven by the same
`/api/state` stream the phone uses. That is muse's "casting sends audio + a simplified world view"
made real, and it is the only way cast here becomes part of the product instead of a utility.
Cost: one hosted receiver page + registering an app id; the sender side changes by one constant.
Recommendation: after the design consolidation lands, build the receiver as a `/cast` route reusing
the Three.js scene with the chrome stripped.

## Not worth it

- DLNA/UPnP: no browser API; would need a native wrapper.
- Server-side "connect" casting (Spotify-Connect style): the server can't push audio to a device
  that never talks to it.
- Casting the PWA itself: install + cast are orthogonal; the installed app still needs a sender.