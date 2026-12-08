FROM node:20-slim AS build
WORKDIR /repo

COPY package.json package-lock.json ./
COPY tsconfig.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/worker ./apps/worker

RUN npm install
RUN npx tsc -b apps/worker/tsconfig.json

FROM node:20-slim AS runtime
WORKDIR /repo
ENV NODE_ENV=production

COPY --from=docker:cli /usr/local/bin/docker /usr/local/bin/docker
COPY package.json package-lock.json ./
COPY --from=build /repo/packages ./packages
COPY --from=build /repo/apps/worker ./apps/worker

RUN npm install --omit=dev --workspace=apps/worker --workspace=packages/git-engine \
    --workspace=packages/shared --workspace=packages/types

CMD ["node", "apps/worker/dist/worker.js"]
