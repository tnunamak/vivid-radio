FROM node:22-alpine AS score-build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY world ./world
RUN ./node_modules/.bin/tsc -p world
COPY public ./public
COPY play ./play
COPY scripts/radio/assets.mjs scripts/radio/image.mjs ./scripts/radio/
COPY scripts/session/modules.mjs scripts/session/game.mjs scripts/session/helm.mjs scripts/session/current.mjs scripts/session/course.mjs scripts/session/circuit.mjs scripts/session/memory.mjs scripts/session/game.html scripts/session/game.css ./scripts/session/
ARG JAM_PLAY_ALONG=1
RUN node scripts/radio/image.mjs runtime/player "$JAM_PLAY_ALONG"

FROM node:22-alpine

RUN apk add --no-cache ffmpeg flock && flock --help 2>&1 | grep -q -- --no-fork

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=score-build /app/runtime/world/core ./runtime/world/core
COPY song-archive.js private-stations.js sound-seed.js private-access.js library-match.js render-lane.js mastering.js renderer-profile.js song-form.js rotation.js studio-evidence.js recording-score.js recording-score-worker.js recording-pulse.js song-worlds.js server.js front.js maintenance.js line.js queue-policy.js writer-route.js studio-log.js catalog.js room.js play-records.js tv.js director.js music-research.js reference-search.js skip-votes.js lyric-alignment.js lyric-timing.js moments.js player-page.js ./
COPY scripts/eval/recording.cjs ./scripts/eval/recording.cjs
COPY --from=score-build /app/runtime/player ./public
COPY data ./data

ENV PORT=3000 \
    DATA_DIR=/data \
    JAM_SONGWRITER=off \
    NODE_ENV=production

VOLUME /data
EXPOSE 3000

HEALTHCHECK --interval=2s --timeout=3s --retries=3 --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1

CMD ["node", "front.js"]