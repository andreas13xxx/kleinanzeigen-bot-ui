# Stage 1: Build
# glibc builder (Debian, like the runner): `npm ci` installs the glibc @img/sharp-* binaries, so the
# traced sharp matches the runner's libc (an alpine/musl builder would ship the musl variant).
FROM node:22-bookworm AS builder

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci

# Copy source
COPY src/ ./src/
COPY public/ ./public/
COPY next.config.ts tsconfig.json ./

# Build standalone output. BUILD_ID (commit sha from CI) names the service worker's caches.
ARG BUILD_ID=dev
ENV NEXT_TELEMETRY_DISABLED=1 BUILD_ID=${BUILD_ID}
RUN npm run build

# Stage 2: Runner (Debian Trixie for glibc ≥2.38 required by bot binary)
FROM node:22-bookworm AS node-source
FROM debian:trixie-slim AS runner

# Copy Node.js from official image
COPY --from=node-source /usr/local/bin/node /usr/local/bin/node

ARG TARGETARCH

# Debian ships security fixes continuously, but CI serves this layer from the build cache: without a
# changing value the image keeps old packages (e.g. a fixed nginx CVE) and the release scan fails.
# CI passes the UTC date, so the layer is rebuilt once a day; `upgrade` also refreshes the base
# image's own packages. Local builds leave it 'unknown'.
ARG APT_CACHE_BUST=unknown

# Install Chromium, curl, and fonts (upgrade on purpose: base-image security fixes between releases)
# hadolint ignore=DL3005
RUN echo "apt cache bust: ${APT_CACHE_BUST}" \
    && apt-get update && apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends \
    ca-certificates \
    chromium \
    curl \
    fonts-liberation \
    fonts-noto-color-emoji \
    gosu \
    matchbox-window-manager \
    nginx-light \
    procps \
    python3-websockify \
    tigervnc-standalone-server \
    x11-xserver-utils \
    && rm -rf /var/lib/apt/lists/*

# Fail the build on a Chromium that cannot start headless (Trixie's unpinned chromium once
# shipped a build that crashed with SIGTRAP at startup → "Failed to connect to browser" at runtime).
# Same flags as run_chromium_smoke in install.sh. Cross builds run under QEMU, where Chromium aborts
# ("GPU process isn't usable") regardless of the build: there only the binary is checked.
ARG BUILDPLATFORM
ARG TARGETPLATFORM
RUN chromium --version \
    && if [ -n "$BUILDPLATFORM" ] && [ -n "$TARGETPLATFORM" ] && [ "$TARGETPLATFORM" != "$BUILDPLATFORM" ]; then \
        echo "Chromium headless smoke test skipped (emulated $TARGETPLATFORM build on $BUILDPLATFORM)"; exit 0; fi \
    && out=$(timeout 30 chromium --headless --no-sandbox --disable-dev-shm-usage --disable-gpu \
        --password-store=basic --dump-dom about:blank 2>&1 || true) \
    && case "$out" in *"<html"*) echo "Chromium headless smoke test passed" ;; \
        *) echo "Chromium headless smoke test failed:"; echo "$out"; exit 1 ;; esac

# Vendor noVNC static files (avoids the novnc apt package which drags in a second Node.js)
RUN curl -fSL https://github.com/novnc/noVNC/archive/refs/tags/v1.6.0.tar.gz -o /tmp/novnc.tgz \
    && mkdir -p /usr/share/novnc \
    && tar xzf /tmp/novnc.tgz -C /usr/share/novnc --strip-components=1 \
        --exclude='*/docs' --exclude='*/tests' --exclude='*/snap' \
    && rm /tmp/novnc.tgz

# Download kleinanzeigen-bot binary into a user-writable location
# so the in-app self-update (POST /api/bot/update-bot) can replace it at runtime.
# Intentionally the rolling 'latest' tag: the app is meant to always ship the newest bot (and
# supports in-app bot updates via Admin → Bot-Update). Trade-off: rebuilds are NOT reproducible —
# identical source on different days can embed different bot binaries. Override at build time
# (--build-arg BOT_RELEASE=<dated-tag>) if a deterministic, pinned build is required.
# Resolved via the public GitHub API, which returns the asset URL and the SHA256 digest
# GitHub computed for it (releases ship no .sha256 file); the build fails on a mismatch.
ARG BOT_RELEASE=latest
# SHA-256 of the linux bot assets as published by GitHub, passed in by CI. They serve three jobs:
#  - they sit BEFORE the download so a new bot release invalidates the cached layer (the 'latest'
#    URL never changes, so without this a cached build would keep shipping the old binary),
#  - the download is verified against them (skipped when 'unknown', i.e. local builds),
#  - they are exposed as image labels so bot-watch can tell whether the published image is stale.
ARG BOT_SHA256_AMD64=unknown
ARG BOT_SHA256_ARM64=unknown
RUN set -eu; \
    mkdir -p /opt/bot-default; \
    curl -fSL "https://github.com/Second-Hand-Friends/kleinanzeigen-bot/releases/download/${BOT_RELEASE}/kleinanzeigen-bot-linux-${TARGETARCH}" \
        -o /opt/bot-default/kleinanzeigen-bot; \
    if [ "${TARGETARCH}" = "arm64" ]; then EXPECTED="${BOT_SHA256_ARM64}"; else EXPECTED="${BOT_SHA256_AMD64}"; fi; \
    if [ "${EXPECTED}" != "unknown" ]; then \
        echo "${EXPECTED#sha256:}  /opt/bot-default/kleinanzeigen-bot" | sha256sum -c -; \
    fi; \
    chmod +x /opt/bot-default/kleinanzeigen-bot; \
    /opt/bot-default/kleinanzeigen-bot version | tee /opt/bot-default/VERSION

LABEL org.opencontainers.image.source="https://github.com/andreas13xxx/kleinanzeigen-bot-ui" \
      bot.sha256.amd64="${BOT_SHA256_AMD64}" \
      bot.sha256.arm64="${BOT_SHA256_ARM64}"

# Create non-root user with fixed UID/GID (Chromium refuses to run as root).
# Deterministic IDs prevent permission issues when rebuilding the image
# while volume data from a previous build persists.
ARG PUID=1000
ARG PGID=1000
RUN groupadd -g ${PGID} botuser && useradd -u ${PUID} -g botuser -m -s /bin/bash botuser

WORKDIR /app

# Copy standalone build output
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Copy ws package (serverExternalPackages requires it at runtime)
COPY --from=builder /app/node_modules/ws ./node_modules/ws

# sharp (thumbnails) loads its platform binary by a computed name, which the standalone tracer can
# miss: copy the package (with its own semver), its libvips/binary scope and detect-libc explicitly.
COPY --from=builder /app/node_modules/sharp ./node_modules/sharp
COPY --from=builder /app/node_modules/@img ./node_modules/@img
COPY --from=builder /app/node_modules/detect-libc ./node_modules/detect-libc

# Set ownership (/workspace is provided by volume mount at runtime)
RUN chown -R botuser:botuser /app

# Environment
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV BOT_DIR=/workspace
ENV BOT_CMD=/workspace/bot/kleinanzeigen-bot
ENV PORT=3001

EXPOSE 3000

# files are copied at the build-context root (NAS export is flat; CI/compose stage them
# via the "Prepare Docker context" cp step)
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

# nginx config: same-origin proxy (port 3000 → app on 3001 + noVNC on /bot-browser/)
COPY nginx.conf /etc/nginx/nginx.conf

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:3000/api/system/ping || exit 1

# Starts as root on purpose: entrypoint.sh prepares nginx and the workspace, then runs the app and
# websockify as botuser via gosu.
# nosemgrep: dockerfile.security.missing-user-entrypoint.missing-user-entrypoint
ENTRYPOINT ["/entrypoint.sh"]
# nosemgrep: dockerfile.security.missing-user.missing-user
CMD ["node", "server.js"]
