# syntax=docker/dockerfile:1
# Multi-stage build. Runtime: Node LTS on Debian slim, non-root user.

FROM node:24-bookworm-slim AS build
WORKDIR /app
# Build tools only in case a native module has no prebuilt binary for the platform.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
	&& rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-fund --no-audit
COPY . .
ARG APP_VERSION=dev
RUN npm run build && npm prune --omit=dev --no-fund --no-audit

FROM node:24-bookworm-slim
WORKDIR /app
ARG APP_VERSION=dev
ENV NODE_ENV=production \
	APP_VERSION=$APP_VERSION \
	DATA_DIR=/data \
	PORT=3000 \
	TZ=Europe/Zurich
COPY --from=build --chown=node:node /app/build ./build
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --chown=node:node scripts/healthcheck.mjs ./healthcheck.mjs
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
# The slim image has no curl, so the healthcheck is a tiny Node script.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD ["node", "healthcheck.mjs"]
CMD ["node", "build"]
