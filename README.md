# Jellyfish Jam 🪼

An always-on AI radio station for the homelab — **one global stream everyone
hears at the same moment**, anchored in Tim's real music taste and retuned by
anyone who tunes in.

Live: https://jellyfishjam.vivid.fish (alias: https://radio.vivid.fish)

## How a song is made

1. **Grown from a real library** — every song in Tim's YouTube playlists and
   likes is indexed into style buckets (genre, mood, instruments, tempo,
   vocals) with the Azizam gateway's fast model.
2. **Anchored in taste** — the station picks template songs from those buckets
   (blending two or three) and asks the gateway LLM (`qwen4-35b-a3b`,
   `reasoning_effort: xhigh`) to write a *new* song in a single prompt: fresh
   words, the templates' structure and energy, seeded with words sampled from
   the playlists. A listener directive is a lens: the result is the version of
   what they asked for that Tim would like the most.
3. **Rendered by ACE** — `ace-music-v1-flash` turns lyrics + style tags into a
   full song. Tracks are real radio lengths (2:30–4:00, varied), rendered with
   duration headroom so the written outro lands instead of being cut off.
4. **Endings fixed up** — if a hard cut is still detected (tail RMS vs whole
   song), a fade is applied as a backstop, then the track is encoded to a
   160 kbps MP3.

A background engine keeps a queue of ready tracks so the shared stream never
goes silent; the server owns the timeline and every listener aligns to it.

## Listener features

- **Retune the station** — anyone can send a free-form directive; it reshapes
  the next song through Tim's taste.
- **Listeners' taste** — paste a Spotify username, a Spotify/YouTube playlist
  link, or a plain list of songs (no credentialed APIs — public pages are
  scraped). Tracks are extracted, style-tagged, and stored; retune with
  "mix in \<name\>'s taste" to blend their shelf into the templates.
- **Likes** with visible counts, **archive** of everything aired (replay any
  song), **skip for all**, full details (lyrics included) on every track.
- **PWA** — installable, background playback, OS media controls.

## Endpoints

| Route | Purpose |
| --- | --- |
| `GET /` | The station player UI |
| `GET /api/state` | Station status, shared timeline, queue, archive, likes, listeners |
| `POST /api/retune` | Set the station directive |
| `POST /api/listeners` | Add a listener's taste (`{name, input}`) |
| `POST /api/likes` | Like a track (`{id, by}`) |
| `POST /api/skip` | Skip the current track (tagged `{via}`) |
| `GET /audio/:id` | Stream a generated track |
| `GET /healthz` | Health check |

## Running it

```sh
AZIZAM_API_KEY=… LLM_MODEL=qwen4-35b-a3b REASONING_EFFORT=xhigh \
SONG_SECONDS is unused (lengths are per-track 150–240s) PORT=3000 node server.js
```

Deployed on Coolify (project "Vivid Radio", app `vivid-radio`) with a
persistent volume at `/data` (state, tracks, listeners).
`bash scripts/deploy.sh "<message>"` commits, pushes and queues a deployment.

## Refreshing the taste

```sh
vana fetch youtube
python3 scripts/build_taste.py
AZIZAM_API_KEY=… python3 scripts/index_styles.py
```

Then commit — the station picks the new index up on restart.