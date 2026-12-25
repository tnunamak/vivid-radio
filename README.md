# Jellyfish Jam 🪼

[What we want the third song to feel like and how we build toward it](docs/vision.md)

An always-on AI radio station for the homelab — **one global stream everyone
hears at the same moment**, anchored in Tim's real music taste and retuned by
anyone who tunes in.

Live: https://jellyfishjam.vivid.fish (alias: https://radio.vivid.fish)

## How a song is made

1. **Read the note.** The gateway interprets feelings and images directly.
   For named music it can look up up to three artist or title pairs in
   Apple’s catalog. It can also research artists, public clues, musical
   traditions and public figures through SearXNG. The second reading weighs
   catalog metadata and search excerpts. Only cited links reach the player. The model infers performance and instrumentation. It receives no
   reference audio. Ambiguous titles and failed lookups leave the original
   reading available. The request panel shows which records informed it.
   With Light touch, a named reference takes priority. When the artist
   is missing from the library, only a matching tag can come through.
   In free play the station picks a reference from Tim’s YouTube
   library. It weighs a listener request, guest references and recent likes,
   and avoids repeating the same records and sounds. The index keeps playlist credits and listener-confirmed attributes.
   A selected library anchor with an artist and title can get a genre from
   an exact Apple catalog match (disable with `LIBRARY_LOOKUP=off`).
   Unknown attributes stay empty. The station does not analyze the source recordings.
2. **Write the arrangement.** The station remembers the requested sound.
   For vocals the studio asks for three ideas with different speakers, forms
   and roles for the voice. Each gets its own space in the brief. A failed
   pitch session leaves the songwriter free to write directly. The station plans several musical directions per tuning. Each draft
   gets one direction. When the interpreter identifies a catalog credit for
   a solo turn, the writer gets that artist’s genres and the song details
   show those references. A fusion can retain several credits. The writer
   sees the last three drafts and a summary of its last visit to this
   direction, including section order, phrasing length and repetition.
   The editor sees where lines match recent titles. The studio counts
   recurring words in titles, lyrics and production openings across up to 12
   recent records, including a draft already being recorded. It also counts
   verse and chorus labels and checks for first-person English. These hints
   can prompt a new angle. They never disqualify a song. If no directions are
   available, the pitch writer can see up to six recent openings. Light library influence supplies musical tags
   without the reference title. An editor checks the current draft for language,
   phrasing and musical fit. It can replace exact lines in up to three batches
   and request one full rewrite. A known lyric problem requires explicit
   approval of the revised words. A failed first read leaves the structural
   checks in place.
3. **Render the music.** The gateway’s music model
   receives the full recording brief and lyrics. Display tags stay separate.
   The target is 150–240 seconds, with up to 25 seconds of headroom.
4. **Check the master.** FFmpeg decodes the audio to measure its length,
   level and ending, applies a fallback fade for a hot tail, and normalizes
   a 256 kbps MP3. If encoding fails, a playable FLAC can still air. Tracks
   under a minute, near-silent masters and gaps over ten seconds fail the
   publishing check. These checks cannot judge musical quality.

While listeners are present and there is room, the studio writes one song
ahead of the recording. A retune cancels the recording and the spare draft.
Only finished songs count toward the fresh queue. Archive backups keep the
station playing when the queue runs dry. Eligible encores take priority
among backups. Other backups favor the current request and the sound of
recent songs made for it. The last six airings get no tuning boost.
The station compares local metadata without another model call.

The production ratio in `/api/state` divides completed seconds of new music
by seconds of studio demand since startup. It includes retries and counts
overlapping work once. Full-queue idle time and sleeping without an audience
do not count. A sustained ratio above 1 keeps up with normal playback.
Repeated skips can still empty the queue.

Retuning keeps the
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
  scraped). Track credits are stored without guessing styles; retune with
  "mix in \<name\>'s taste" to blend their shelf into the templates.
- **Replay and share** — share the song, optionally choose a timestamp or make a 15-second
  portrait film on supported browsers. The last 160 distinct shared recordings
  survive archive rotation. Skipping a replay returns just you to live radio.
- **Lyrics** — the player and film display lines matched in order to short audio transcripts.
  Times within each audio clip are estimates. Unmatched lines stay
  in the full lyric sheet.
- **Live listening** — mute locally or tap a jellyfish to follow it. Station
  shows what is on air and next in line. History starts a private replay
  with pause and a way back to live radio.
- **Voting** — One tap registers a vote for the current airing. Half the active
  browsers (rounded up, capped at four) can skip. Solo skips are unlimited.
  In a pair, after skipping alone, that browser needs the other listener's
  support for 60 seconds. A skip requires a playable successor.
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

## Studio history

The server stores up to 600 recent events in `DATA_DIR/studio-log.json`.
Filter by `tuningAt` for a request, then by `attempt` for one draft. The
writer can work ahead during a recording, so adjacent lines can belong to
different songs. The private log retains revision reasons, failures and
discarded attempts. A queued event links the recording and reports matched
lines, approximate seconds with timing, and failed transcription windows.
An incomplete attempt can mean a restart or a truncated log.

New recordings keep their own requested sound, musical direction, catalog
references, library cues, final caption and lyrics. The player counts distinct
timed lines shown in this tab while the main view is visible. That observation
stays in memory and expires on reload. Neither timing matches nor the display
counter establish what the recording actually sounds like.

Run `node scripts/eval/recording.cjs DIR...` on local track directories.
Each JSON line joins the private `studio.json` plan with measurements of
the audio. “verified” checks track, attempt, tuning timestamp, submitted
request and file bytes. It makes no claim about musical quality. A different
decoder can change `sameDecode` even when the file is identical. Missing
records report `legacy-or-missing`. A mismatch suppresses the plan and sets
exit code 1. Keep these reports private.

## Running it

```sh
AZIZAM_API_KEY=… LLM_MODEL=default MUSIC_MODEL=music \
PORT=3000 node server.js
```

The gateway routes `default` to interpretation, writing and editing, `fast`
to hook pitches, and `music` to the renderer. Repoint those aliases to upgrade
compatible models. A different audio API or output format needs an adapter.

Set `MUSIC_SEARCH_URL` to a SearXNG JSON search endpoint (default
`http://searxng.home/search`) or `off` to disable web research. Search terms
are short model-selected public references. Search engines may see them.
The station never opens result pages. Each reading has up to three web
queries in parallel with a five-second timeout, capped at twelve per minute
per process. Up to 128 successful query results stay in memory for six
hours. The saved reading is reused across tracks. A failed web lookup
leaves catalog interpretation available.

Deployed on Coolify (project "Vivid Radio", app `vivid-radio`) with a
persistent volume at `/data` (state, tracks, listeners).
`bash scripts/deploy.sh "<message>"` commits, pushes and queues a deployment.

## Taking the cards for other work

The radio plays on from its finished songs while the studio takes a break.

```sh
node scripts/maintenance.mjs on   --owner recorder --reason "long recording" --for 90m
node scripts/maintenance.mjs wait --owner recorder   # returns once the cards and the writer are free
node scripts/maintenance.mjs off  --owner recorder
node scripts/maintenance.mjs status
```

Use an owner name that only your job uses. Start your work only after `wait`
exits with 0. The break ends by itself at the time you gave, even if your job
still runs, so repeat `on` with a new time before then. After an end, begin
again with `on` and `wait`. The key is in `~/.config/jellyfish-jam/maintenance-token`
on the owner's computer, and the command never prints it. The route is
`/api/maintenance`. [How a break works](wiki/system.md#when-the-studio-takes-a-break).

## Checks

Run `npm test` with Node 22+ and FFmpeg. The tests use the real taste
index, a simulated writing and music gateway, a temporary station and
real audio encoding without spending gateway time. Run
`bash .agents/skills/verify-timeline-protocol/run.sh` for the timeline model.

## Compare two performances

`node scripts/blind-listen.cjs runtime/takes` creates a standalone listening
page from an array in `arrangements.json` (title, tags and lyrics) and two
level-matched MP3s per zero-based index, named `0-ace-music-v1-flash.mp3`
and `0-yue2-song.mp3`. To compare different writers, give each request a
neutral `title` and a `takes` array of two objects with `model`, `file`, `caption`
and `words`. Use the same source order in every pair. The player shuffles
requests and balances the first source on each open. Exported picks include
recording hashes, unique seconds played, duration, listening time at choice
and whether the credits were revealed first. Exclude unblinded responses and
choices made before hearing both takes. Count each request once per listener.
This is a private listening test. It neither sends feedback nor trains a model.

## Refreshing the taste

```sh
vana fetch youtube
python3 scripts/build_taste.py
python3 scripts/index_styles.py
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

### Comparing writing and production separately

Use a fresh output directory for each model. Add `--example` to the study
command to try a single draft with a complete original song in another genre
as an example. The house request gets *Leave the Light Off*. The other five
get *Listen to Us Now*. This arm requests JSON mode, so use a compatible
gateway. These are development briefs. Keep new requests aside for validation.

```sh
node scripts/lyric-study.cjs runtime/study/old.cjs runtime/experiment --example
node scripts/lyric-ballot.cjs make runtime/experiment/inputs.json runtime/experiment/words
node scripts/lyric-ballot.cjs make runtime/experiment/inputs.json runtime/experiment/sound --captions
```

The two ballots have separate random IDs and keys. Score each against its
own directory. Compare the style descriptions without titles, lyrics or
writer labels. Check whether a preference survives a change in order. A
recording is still needed to hear whether the described changes came through.

## Evaluate complete recordings

The [offline evaluation guide](scripts/eval/README.md) covers frozen requests,
level-matched blind playback, listener exports, scoring, judge calibration
and a read-only station audit. Run it separately from the live station.

## Rehearse the world

The [architecture decisions and creative lab](docs/world-architecture.md) cover music timing, rendering, simulation ownership, device budgets and the path to production. Run `npm run world:verify` with Chrome and FFmpeg for a self-contained replay check. Use `npm run world:lab -- path/to/song.mp3` to rehearse a recording offline.
