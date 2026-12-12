# Vivid Radio 📻

An always-on AI radio station that plays new songs generated from **your** taste.

Every song is:

1. **Inspired by your music** — the station indexes every song in your YouTube
   liked songs and playlists into style buckets (genre, mood, instruments,
   tempo, vocals) using your Azizam gateway.
2. **Structured like a song you like** — it picks a template song from your
   library and asks the gateway LLM to write a new song that borrows the
   template's verse/chorus structure and energy, with fresh words.
3. **Rendered by ACE** — the `ace-music-v1-flash` music model on your Azizam
   gateway turns lyrics + style tags into a full song.
4. **Fixed up** — ACE often truncates songs abruptly, so the station measures
   the ending energy and applies a smooth fade-out whenever a hard cut is
   detected, then encodes a 160 kbps MP3.

A background engine keeps a queue of ready tracks so playback never gaps.

## Endpoints

| Route | Purpose |
| --- | --- |
| `GET /` | The radio player UI |
| `GET /api/state` | Station status, queue, recently aired |
| `POST /api/skip` | Skip the current track |
| `GET /audio/:id` | Stream a generated track |
| `GET /healthz` | Health check |

## Environment

| Var | Default | Purpose |
| --- | --- | --- |
| `AZIZAM_API_KEY` | — | Gateway bearer token (`opk_...`) — required |
| `AZIZAM_BASE` | `https://ai.vivid.fish` | Gateway base URL |
| `MUSIC_MODEL` | `ace-music-v1-flash` | Gateway audio workflow |
| `LLM_MODEL` | `fast` | Gateway chat model for lyrics |
| `REASONING_EFFORT` | — | Optional reasoning effort (e.g. `xhigh`) for lyric writing |
| `SONG_SECONDS` | `120` | Target max song length (ACE max: 600) |
| `QUEUE_TARGET` | `2` | Tracks kept pre-rendered |
| `PORT` | `3000` | Listen port |
| `DATA_DIR` | `./runtime` | Track + state storage (mount a volume) |

## Rebuilding the taste index

The taste data comes from the vana YouTube connector export:

```bash
python3 scripts/build_taste.py ~/.vana/results/youtube.json
AZIZAM_API_KEY=opk_... python3 scripts/index_styles.py
```

Commit the regenerated `data/taste.json` and `data/style-index.json`.

## Deploy

Runs as a single Docker container (needs `ffmpeg`, installed in the image).
Deployed on Coolify at `radio.vivid.fish` with `/data` on a persistent volume.