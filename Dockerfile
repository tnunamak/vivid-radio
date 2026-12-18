FROM node:22-alpine AS score-build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY world ./world
RUN ./node_modules/.bin/tsc -p world

FROM node:22-alpine

RUN apk add --no-cache ffmpeg

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=score-build /app/runtime/world/core ./runtime/world/core
COPY private-stations.js private-access.js render-lane.js mastering.js renderer-profile.js song-form.js rotation.js studio-evidence.js recording-score.js recording-score-worker.js recording-pulse.js server.js writer-route.js studio-log.js catalog.js room.js tv.js director.js music-research.js reference-search.js skip-votes.js lyric-alignment.js lyric-timing.js moments.js ./
COPY scripts/eval/recording.cjs ./scripts/eval/recording.cjs
COPY public ./public
COPY data ./data

ENV PORT=3000 \
    DATA_DIR=/data \
    NODE_ENV=production

VOLUME /data
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1

CMD ["node", "server.js"]