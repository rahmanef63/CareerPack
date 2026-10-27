# syntax=docker/dockerfile:1.7
# Multi-stage build for Next.js (bun workspace)
# Frontend workspace: frontend (careerpack-frontend)

# Debian slim, not alpine: bun publishes a glibc build only, so musl would need
# a compat shim just to run the package manager.
ARG NODE_VERSION=20-slim

# ---------- deps ----------
FROM node:${NODE_VERSION} AS deps
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip \
    && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.2"
ENV PATH="/root/.bun/bin:${PATH}"
WORKDIR /app

COPY package.json bun.lock bunfig.toml ./
COPY frontend/package.json ./frontend/

RUN bun install --frozen-lockfile

# ---------- builder ----------
FROM node:${NODE_VERSION} AS builder
COPY --from=deps /root/.bun /root/.bun
ENV PATH="/root/.bun/bin:${PATH}"
WORKDIR /app

# Production recovery target (2026-09-09). The previous Convex Cloud prod
# deployment (proficient-dove-151) became inaccessible after the 2026-09-05
# backup. The self-hosted fallback at api.careerpack.org is healthy and has been
# restored from that verified snapshot, so production is intentionally pinned
# here until a new Cloud production deployment is provisioned and verified.
# Keep this a plain ENV, not an overridable ARG: NEXT_PUBLIC_* is inlined at
# build time and a stale Dokploy build arg previously sent clients to the wrong
# Convex deployment. Changing this target always requires a frontend rebuild.
ENV NEXT_PUBLIC_CONVEX_URL=https://api.careerpack.org
ENV NEXT_PUBLIC_CONVEX_SITE_URL=https://site.careerpack.org
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# `next/font/google` downloads all 23 preset font families at BUILD time —
# ~226 woff2 files, all in parallel. Without the flags below that build fails
# with "Failed to fetch <family> from Google Fonts" behind a wall of
# `[AggregateError: ] { code: 'ETIMEDOUT' }`, hitting a DIFFERENT random subset
# of families each run, which is what makes it look like Google flakiness.
#
# It is neither Google nor flakiness. This host has a working IPv6 default
# route; a Docker container on it does NOT have IPv6 egress, while its DNS
# still returns the AAAA for fonts.gstatic.com. Node's fetch runs happy-eyeballs
# (autoSelectFamily), so every request opens a doomed v6 socket alongside the v4
# one. Sequentially that is invisible — the v6 attempt gives up in 250ms and v4
# wins. At this fan-out the blackholed sockets pile up and connections start
# failing outright. Measured in a build container: 169 ok / 57 failed without
# the flags, 226 ok / 0 failed with them.
#
# `--dns-result-order` alone is NOT enough: it only orders dns.lookup, and
# autoSelectFamily still races v6. Disabling autoselection is the load-bearing
# half. The host's own `bun run build` never reproduces any of this, because its
# font cache is already warm — so this can only be caught in Docker.
ENV NODE_OPTIONS="--dns-result-order=ipv4first --no-network-family-autoselection"

# Stable, deterministic build id shared by ALL Next compiler passes so the
# client-baked NEXT_PUBLIC_BUILD_ID == the on-disk .next/BUILD_ID that
# /api/build-id serves (else UpdateChecker force-reloads every focus — the
# self-refresh bug). Dokploy MAY pass --build-arg BUILD_ID=$(git rev-parse
# --short HEAD) for a commit-accurate id; if not, one `date` value is computed
# once here and exported to the whole build so every pass reads the same id.
ARG BUILD_ID=""

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN NEXT_PUBLIC_BUILD_ID="${BUILD_ID:-b$(date +%s)}" bun run --filter careerpack-frontend build

# ---------- runner ----------
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/frontend/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/frontend/.next/static ./frontend/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/frontend/public ./frontend/public

USER nextjs
EXPOSE 3000

CMD ["node", "frontend/server.js"]
