# Jellyfish Jam (formerly Vivid Radio)

An always-on, globally-shared AI radio station. One stream, one jukebox:
everyone who opens the site hears the same song at the same moment. Songs
are generated continuously from the owner's real music taste.

## Product truth

- **Owner/audience:** tnunamak (Tim) and whoever he shares the link with.
  Homelab audience: friends, family, himself. Not a commercial product.
- **The mechanism (the amazing part, must be visible):**
  1. Tim's YouTube library (8 playlists, 427 unique songs, 100 liked songs)
     is indexed into style buckets via his Azizam AI gateway.
  2. Anyone can "retune" the station by typing what they want to hear
     (a free-form directive, like a system prompt). The directive shapes
     every song the station writes next. It is global — the last listener
     to speak sets the course for everyone.
  3. For each song, the station assembles a diverse set of template songs
     from Tim's library (with their style tags), samples evocative words
     from his playlists, and sends ONE prompt to the gateway LLM
     (`qwen4-35b-a3b`, reasoning effort xhigh): blend the templates with
     the directive and write a brand-new song (title, ACE style tags,
     section-tagged lyrics with a fade-out-friendly outro).
- **Taste anchor (core product truth):** the station is ALWAYS anchored in
  Tim's taste, which is diverse. Anybody can ask for whatever they want, but
  the result is always *the version of what they want that Tim would like
  the most*. The directive is a lens, not a replacement: the song must still
  sound like it grew out of Tim's library (his artists, palette, instincts).
  The LLM prompt must state this explicitly: reinterpret the request through
  Tim's taste; if the request conflicts with his library, find the nearest
  thing in his library the request resembles and lean on it.
  4. The gateway's ACE music model (`ace-music-v1-flash`) renders the song.
  5. Post-processing detects ACE's abrupt truncations and applies a smooth
     fade-out; encodes 160kbps MP3.
- **One stream:** the server keeps a shared queue; all listeners hear the
  same track. Any visitor can skip (global) and retune (global directive).
- **Customization affordance:** the retune input IS the customization —
  plus quick vibe presets. No accounts.
- **Deployment:** Coolify on the homelab, `jellyfishjam.vivid.fish`
  (and `radio.vivid.fish` alias), Dockerfile build pack, gateway at
  `https://ai.vivid.fish` with an `opk_` key in env vars, `/data` volume.

## Constraints

- Single Node container (express + ffmpeg), no database; JSON state on volume.
- Gateway calls: chat completions + `/v1/audio/generate` (returns FLAC).
- Song length ~150s (env `SONG_SECONDS`), queue target 2 (`QUEUE_TARGET`).
- No auth; abuse is mild (friends). Keep endpoints cheap.
- Lyrics/quality bar: xhigh reasoning on the full qwen model.

## What success looks like

- Visually: someone opening the link is blown away — it must feel alive,
  bioluminescent, jellyfish-deep-sea, and unmistakably a living broadcast.
- Audibly: songs that sound like they grew from Tim's actual taste — even
  when a listener asks for something outside it, the song should land as
  "yes, that's exactly the version of that he would have made."
- Process: the studio feed shows the station thinking, writing, rendering —
  the creation story is part of the show.