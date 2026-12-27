# syntax=docker/dockerfile:1
# Base manifest digest verified in both amd64 and arm64 CI builds.
FROM node:26-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY shared ./shared
COPY server ./server
COPY web ./web
COPY tests ./tests
RUN npm run build

# Install the production dependency tree for each target architecture in a build-only stage.
FROM node:26-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS production-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:26-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8099 \
    DATA_PATH=/data/home.db
WORKDIR /app
COPY package.json package-lock.json ./
# The service starts node directly. Do not ship unused package managers or npm's
# bundled dependency tree (including node-tar); keep app dependencies intact.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
        /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
        /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-v* \
    && test ! -e /usr/local/lib/node_modules/npm \
    && ! command -v npm \
    && ! command -v yarn \
    && mkdir -p /data \
    && chown node:node /data
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/dist/web ./dist/web
COPY --from=build /app/server ./server
COPY --from=build /app/shared ./shared
COPY --from=build /app/tsconfig.json ./tsconfig.json
COPY LICENSE NOTICE ./
LABEL org.opencontainers.image.title="ha-3d-home" \
      org.opencontainers.image.licenses="GPL-3.0-only"
USER node
EXPOSE 8099
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||8099)+'/api/health',{signal:AbortSignal.timeout(3500)}).then(async r=>{if(!r.ok||!(await r.json()).ok)process.exit(1)}).catch(()=>process.exit(1))"]
CMD ["node", "--import", "tsx", "server/index.ts"]
