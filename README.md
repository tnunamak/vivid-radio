# Jellyfish Jam 🪼

An always-on AI radio station for the homelab — **one global stream everyone
hears at the same moment**, anchored in Tim's real music taste and retuned by
anyone who tunes in.

Live: https://jellyfishjam.vivid.fish (alias: https://radio.vivid.fish)

## How a song is made

1. **Choose a record.** The station picks a reference from Tim’s YouTube
   library. It weighs a listener request, guest references and recent likes,
   and avoids repeating the same records and sounds. The index uses inferred
   descriptions of songs. It does not analyze the source recordings.
2. **Write the arrangement.** The writer interprets a request into a sound description
   and four contrasting ways to arrange it. If that step fails, the original
   words still reach the songwriter. Eighteen references have handwritten
   arrangement ideas, with no selection bonus. For vocal
   songs, a quick writing session proposes three hooks. The writer develops
   a lyric and a recording brief with the tempo, phrasing, lead, rhythmic
   feel and an arrangement change. A separate call to the writer checks the draft against
   recent lyrics and production notes. It can request one specific revision
   before rendering. A failed review leaves a structurally valid draft intact.
3. **Render the music.** The gateway’s music model
   receives the full recording brief and lyrics. Display tags stay separate.
   The target is 150–240 seconds, with up to 25 seconds of headroom.
4. **Check the master.** FFmpeg decodes the audio to measure its length,
   level and ending, applies a fallback fade for a hot tail, and normalizes
   a 256 kbps MP3. If encoding fails, a playable FLAC can still air. Tracks
   under a minute, near-silent masters and gaps over ten seconds fail the
   publishing check. These checks cannot judge musical quality.

The shared queue fills while listeners are present. Retuning keeps the
current song playing and gives new music priority over older requests.
If the queue is full, the last spare moves to the archive as a B-side.
Choose Free play to clear a request. Open a song’s details to read its
arrangement brief.

## Listener features

- **Retune the station** — anyone can send a free-form directive; it reshapes
  the next song. Choose how much of Tim’s library to bring in. Request only
  leaves the library, previous recording’s sound and likes out of the writing
  brief. Light touch is the default. Equal blend and Let Tim’s taste lead
  are creative instructions, not measured ratios of audio.
- **Listeners' taste** — paste a Spotify username, a Spotify/YouTube playlist
  link, or a plain list of songs (no credentialed APIs — public pages are
  scraped). Tracks are extracted, style-tagged, and stored; retune with
  "mix in \<name\>'s taste" to blend their shelf into the templates.
- **Replay and share** — share the song, optionally choose a timestamp or make a 15-second
  portrait film on supported browsers. The last 160 distinct shared recordings
  survive archive rotation. Skipping a replay returns just you to live radio.
- **Lyrics** — the player and film display lines matched in order to short audio transcripts.
  Times within each four-second window are estimates. Unmatched lines stay
  in the full lyric sheet.
- **Live listening** — mute locally or tap a jellyfish to follow it. Station
  shows what is on air and next in line. History starts a private replay
  with pause and a way back to live radio.
- **Voting** — a majority of active browser IDs must vote to skip the current
  airing. One listener can confirm alone. A skip requires a playable successor.
  Presence expires after 25 seconds without a live check-in. Votes clear on
  rollover and restart. These are anonymous browser counts, not verified people.
- **PWA** — installable, background playback, OS media controls.

## Endpoints

| Route | Purpose |
| --- | --- |
| `GET /` | The station player UI |
| `GET /api/state?preview=1` | Read without registering a live listener |
| `POST /api/share/:id` | Keep the recording and return its replay path |
| `GET /s/:id?t=seconds` | Open a private replay at a chosen time |
| `GET /api/state` | Station status, shared timeline, queue, archive, likes, listeners |
| `POST /api/retune` | Set the station directive or clear it with `{"reset":true}` |
| `POST /api/listeners` | Add a listener's taste (`{name, input}`) |
| `POST /api/likes` | Like a track (`{id, by}`) |
| `POST /api/skip` | Vote for this airing with `{listener,id,startedAt}` after checking in with `X-Jam-Listener` |
| `GET /audio/:id` | Stream a generated track |
| `GET /healthz` | Health check |

## Running it

```sh
AZIZAM_API_KEY=… LLM_MODEL=default MUSIC_MODEL=music \
PORT=3000 node server.js
```

The gateway routes `default` to the songwriter and editor, `fast` to interpretation
and hook pitches, and `music` to the renderer. Repoint those aliases to upgrade
compatible models. A different audio API or output format needs an adapter.

Deployed on Coolify (project "Vivid Radio", app `vivid-radio`) with a
persistent volume at `/data` (state, tracks, listeners).
`bash scripts/deploy.sh "<message>"` commits, pushes and queues a deployment.

## Checks

Run `npm test` with Node 22+ and FFmpeg. The tests use the real taste
index, a simulated writing and music gateway, a temporary station and
real audio encoding without spending gateway time. Run
`bash .agents/skills/verify-timeline-protocol/run.sh` for the timeline model.

## Compare two performances

`node scripts/blind-listen.cjs runtime/takes` creates a standalone listening
page from an array in `arrangements.json` (title, tags and lyrics) and two
level-matched MP3s per zero-based index, named `0-ace-music-v1-flash.mp3`
and `0-yue2-song.mp3`. Take order is randomized for each pair. Exported
picks include recording hashes and whether the models were revealed first.
This is a private listening test. It neither sends feedback nor trains a model.

## Refreshing the taste

```sh
vana fetch youtube
python3 scripts/build_taste.py
AZIZAM_API_KEY=… python3 scripts/index_styles.py
```

Then commit — the station picks the new index up on restart.
## Comparing writers offline

For a small screening run, save a baseline writer and run the following with
the gateway credentials already loaded. Use a new output directory for each
model or revision. Each completed draft is cached for interrupted runs.

```sh
mkdir -p runtime/study
git show caa176b:director.js > runtime/study/old.cjs
node scripts/lyric-study.cjs runtime/study/old.cjs runtime/study
node scripts/lyric-ballot.cjs make runtime/study/inputs.json runtime/study/jury
node scripts/lyric-ballot.cjs score runtime/study/jury runtime/study/votes.json
```

Give each reader only their own randomly shuffled `blind.json`. Ask which
lyric they would record for the brief, allowing rejection of all candidates.
Return an array of objects with the comparison `id`, a choice ID or `none`
in `winner`, and a specific `reason`. Keep the answer key private until voting ends.
No audio is generated. The default study uses the fast gateway route for all
three approaches, no library, no prior songs and a fixed three-minute target.
Use STUDY_MODEL to change the route.

In the initial pilot, two model readers both preferred the revised writer on
four of six briefs. They split on piano house and both chose a separately
written fourth entry on the country brief. That entry, Leave the Light Off,
was written after inspecting other drafts. It is an editorial example outside
the three-way comparison. The one-call writer needed a JSON format clarification
during the run. Both readers passed four basic checks but only one preferred
both traditional lyric excerpts to paraphrases. Both missed a Spanish agreement
error. These are screening results, with no human preference or audio comparison.
