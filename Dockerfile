FROM node:22-alpine

RUN apk add --no-cache ffmpeg

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js catalog.js room.js tv.js director.js skip-votes.js lyric-alignment.js moments.js ./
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