# Multi-stage build for the CodeOrbit API server.
# Build context MUST be the monorepo root (docker-compose.yml sets this),
# since npm workspaces need the root package.json + package-lock.json plus
# every workspace's package.json to resolve dependencies correctly.

FROM node:20-slim AS build
WORKDIR /repo

COPY package.json package-lock.json ./
COPY tsconfig.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/api ./apps/api

RUN npm install
RUN npx tsc -b apps/api/tsconfig.json

FROM node:20-slim AS runtime
WORKDIR /repo
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY --from=build /repo/packages ./packages
COPY --from=build /repo/apps/api ./apps/api

# Install only production dependencies (no devDependencies/build tools) —
# keeps the runtime image smaller and reduces attack surface.
RUN npm install --omit=dev --workspace=apps/api --workspace=packages/git-engine \
    --workspace=packages/shared --workspace=packages/types

EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
