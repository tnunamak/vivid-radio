# Jellyfish Jam on TV

Open Listening options and choose **Cast live TV** for the live channel or **Cast audio** for a speaker. A phone can disconnect after the TV starts playing the video stream. There is one shared camera and song for everyone watching that stream. The stream trails the radio by a few seconds. For independent flight, open `/tv` in a WebGL browser and choose **Watch live**.

## Operation

The web app holds the latest ten MPEG-TS segments in memory and advertises seven. The live playlist is `/api/tv/live.m3u8`. A request starts the renderer. Thirty seconds after the last playlist or segment request, rendering can stop. The GPU host makes outbound HTTPS requests only. A user service waits for demand without opening Chrome until a viewer arrives.

The renderer runs the station page in headless Chrome with hardware WebGL. It sends the active song through a Web Audio destination instead of the workstation speakers. It captures the world at 1920 × 1080 with the title and timed words. FFmpeg copies the H.264 video and converts Opus audio to AAC. Temporary files live only in the worker directory for the session. The browser needs WebGL 2, H.264 MediaRecorder and a working GPU display.

The recorder opens `/tv`. About every 30 seconds of film, the `TV pictures` log reports the source size, pictures drawn into the recording canvas and pictures encoded in measured segments. The two clocks can differ by a segment. The recorder sends each segment before measuring it and skips the measurement if the previous one is still running. The log gives the measured duration in `seconds` and marks the count unavailable if no measurements succeeded. A late picture follows a gap over 50 ms in the encoded video. A missed measurement breaks the gap count.

The recorder checks the rate each time it has 30 measured seconds, even if they span several log entries. It discards measurements older than 90 seconds of film and starts afresh after each decision. If the rate falls below 24 encoded pictures per second or the picture stops, the original world takes over for that viewing. The same audio and encoder keep running. An older player without this switch keeps its current picture and logs why.

On Peregrine use a separate checkout for the renderer, set the service's working directory to it, install development dependencies with `npm ci` and install Chrome, FFmpeg and ffprobe. Use the same randomly generated JAM_TV_KEY in the app's runtime environment and the owner's mode-0600 file `~/.config/jellyfish-jam/tv.env`. Keep it out of the browser and repository. Install `scripts/jellyfish-tv.service` under `~/.config/systemd/user/`, then use `systemctl --user daemon-reload` and `systemctl --user enable --now jellyfish-tv.service`. Release the player before restarting that service after changes to the renderer. The default origin is the canonical live station. JAM_TV_ORIGIN can point the worker at a local fixture.

For a failed start, inspect `journalctl --user -u jellyfish-tv.service`, then check the live playlist with ffprobe. A playlist request wakes the station and can trigger music generation. A healthy stream contains H.264 and AAC. Check a physical receiver separately from the stream and sender tests.
