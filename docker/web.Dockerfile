FROM node:20-slim AS build
WORKDIR /repo

COPY package.json package-lock.json ./
COPY tsconfig.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/web ./apps/web

RUN npm install
ARG NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
RUN npm run build --workspace=apps/web

FROM node:20-slim AS runtime
WORKDIR /repo/apps/web
ENV NODE_ENV=production

COPY --from=build /repo/apps/web/.next ./.next
COPY --from=build /repo/apps/web/package.json ./package.json
COPY --from=build /repo/node_modules /repo/node_modules

EXPOSE 3000
CMD ["sh", "-c", "npx next start -p ${PORT:-3000}"]
