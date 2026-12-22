# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY web/package.json web/package-lock.json ./web/
RUN npm --prefix web ci --ignore-scripts

COPY tsconfig.json eslint.config.js vitest.config.ts ./
COPY src ./src
COPY tests ./tests
COPY evals ./evals
COPY web ./web
RUN npm run build && npm run web:build && npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime

RUN apt-get update \
  && apt-get install -y --no-install-recommends git ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /app/runs /app/state \
  && chown -R node:node /app

WORKDIR /app
ENV NODE_ENV=production
ENV OMEGA_TELEMETRY=0
ENV GLASSJAW_HOST=127.0.0.1
ENV GLASSJAW_PORT=4042

COPY --chown=node:node --from=build /app/package.json /app/package-lock.json ./
COPY --chown=node:node --from=build /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/dist ./dist
COPY --chown=node:node --from=build /app/web/dist ./web/dist
COPY --chown=node:node --from=build /app/evals ./evals
COPY --chown=node:node LICENSE README.md ./

USER node
EXPOSE 4042

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4042/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["node", "dist/src/cli.js"]
CMD ["serve", "--host", "0.0.0.0", "--port", "4042"]
