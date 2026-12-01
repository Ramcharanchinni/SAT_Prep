# SAT Ascend as one container: the class server, with the built student app inside it.
# One image, one port (8787), one folder of data (/data).
#
#   docker build -t sat-ascend .
#   docker run -p 8787:8787 -v sat-data:/data -e SAT_REQUIRE_LOGIN=1 sat-ascend
#
# See docs/DEPLOYMENT.md for running it in front of real students.

# ---- 1. Build the student app ----
# Debian-based, the same kind of Linux the CI jobs build on.
FROM node:24-slim AS build
WORKDIR /src/app
# Dependencies first, so this layer is reused until the lockfile changes.
COPY app/package.json app/package-lock.json ./
RUN npm ci
COPY app/ ./
RUN npm run build

# ---- 2. The image that runs ----
# The server has no dependencies beyond Node.js itself, so there is nothing to install here.
FROM node:24-alpine
LABEL org.opencontainers.image.title="SAT Ascend" \
      org.opencontainers.image.description="SAT Ascend class server with the student app" \
      org.opencontainers.image.source="https://github.com/Ramcharanchinni/SAT_Prep" \
      org.opencontainers.image.licenses="MIT"
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    SAT_DATA_DIR=/data \
    SAT_APP_DIR=/srv/app/dist
WORKDIR /srv/server
COPY LICENSE /srv/LICENSE
COPY server/package.json ./
COPY server/src ./src
COPY server/public ./public
COPY --from=build /src/app/dist /srv/app/dist
COPY deploy/entrypoint.sh /srv/entrypoint.sh
# The database and the teacher key live in /data. Mount a volume there, or they are lost
# whenever the container is replaced.
#
# The server runs as the unprivileged "node" user. The container itself starts as root only so
# that entrypoint.sh can hand /data to that user first: several hosts mount a volume that only
# root can write to. su-exec is the small tool that then drops root for good.
RUN apk add --no-cache su-exec && mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8787) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
ENTRYPOINT ["/bin/sh", "/srv/entrypoint.sh"]
CMD ["node", "src/index.mjs"]
