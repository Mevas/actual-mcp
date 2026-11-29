# ---- Builder ----
FROM node:24-alpine AS builder

WORKDIR /app

# Reason: better-sqlite3 13.x ships no prebuilt binaries, so npm compiles it with node-gyp.
RUN apk add --no-cache python3 make g++

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

COPY . ./
RUN npm run build

# Reason: prune here so the release stage gets compiled production modules without needing a toolchain.
RUN npm prune --omit=dev

# Reason: on every budget load @actual-app/api starts a timer that backs up the whole budget
# every 15 minutes (copies db.sqlite, then zips it): ~140 MB written each time, 13.5 GB a day
# for a 121 MB budget. The Actual server holds the real budget and this local copy is
# re-downloaded on start, so the backups only wear the disk. Fails the build if the line moves.
RUN f=node_modules/@actual-app/api/dist/index.js \
 && sed -i 's|if (process.env.NODE_ENV !== "test") startBackupService(id);|/* no local budget backups */|' "$f" \
 && grep -q 'no local budget backups' "$f"

# ---- Release ----
FROM node:24-alpine AS release

WORKDIR /app

COPY --from=builder /app/package.json ./
COPY --from=builder /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/build ./build

ENV NODE_ENV=production
RUN TMPDIR=$(mktemp -d)
ENV TMPDIR=$TMPDIR

EXPOSE 3000
ENTRYPOINT ["node", "build/index.js"]
