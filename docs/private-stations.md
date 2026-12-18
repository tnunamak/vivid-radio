# My stations

Open [/admin](https://radio.vivid.fish/admin) once in the browser you listen with. Anyone with this URL can use shared production capacity. Each browser gets its own room. On the shared player open **More → My stations**. A private station keeps making songs while you listen. **Make one song** finishes one request even if you leave. Going back to the shared radio rejoins the same public broadcast as everybody else.

## Access and storage

The browser cookie lasts 30 days from opening the room. Clearing cookies or choosing Forget this room loses access. When capacity runs out, a new request may reclaim browser stations after 31 days of inactivity. The shared limit covers all rooms.

For the original owner collection only, run `scripts/pair-studio.sh` from the operator machine with SSH access to the radio host. It writes a local, owner-readable link to `runtime/pair-studio.md`. On a different deployment run `node private-access.js https://your-origin` inside the server with DATA_DIR set. Treat the link like a password until used. The setup page removes its fragment and exchanges it for a secure browser cookie. One link lasts 15 minutes. One browser stays paired for 30 days or until replacement or lock. Lock revokes access. It does not erase songs. Use Delete for that.

An existing owner pairing takes precedence over a browser room. Requests and up to 24 recent tracks per station persist on the studio volume. The tab keeps selection and playback history. Media and requests require the matching room cookie. They bypass the public archive, sharing, station logs, web research and direct hosted-writing shifts. The configured gateway still processes the content and can have its own routing, logging and retention. Deleting the station removes its working files, without a promise about backups or upstream records.

## Production

A station owns its tuning, song history and listening clock. A single has a finite job and no rotation. The browser can deliberately play an old tuning. Only the new tuning supplies automatic playback after a change. The shared channel retains its synchronized broadcast clock. Private playback is per tab.

Private requests take turns. Each active station aims to keep one song ahead. A browser that stops sending presence expires after 45 seconds. A queued recording rechecks presence before starting. A take already recording can finish. After three failures production pauses. Retune or revisit a station to retry. Recreate a failed single. The saved item limit is six including singles, adjustable with JAM_PRIVATE_LIMIT from 1 to 24. It bounds storage and work admitted, without promising that many continuous fresh streams.

Shared and private work enter one first-in, first-out recorder. Each side may have one recording outstanding. Writing, mastering and cover generation can overlap recording. Both players accept late artwork. At most two shared covers can be in progress. Further shared songs can go without an image. Private playback currently has no synchronized lyrics. Under pressure, the player rotates through this station's own recordings. With just one song it waits for a second. The first song on a new station requires actual production.

For public completions the studio journal measures recorder wait, recording, cover, mastering and transcription in milliseconds. Late cover results appear as separate art events linked by attempt. Overlapping stages must not be summed to estimate elapsed time. The next capacity check is delivered seconds per active second and replay frequency with both sides active.
