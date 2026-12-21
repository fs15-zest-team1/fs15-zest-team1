FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH HUSKY=0 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
ADD --chmod=644 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /certs/rds-global-bundle.pem
WORKDIR /app

FROM base AS prune
RUN npm i -g turbo@^2
COPY . .
RUN turbo prune api --docker

FROM base AS build
COPY --from=prune /app/out/json/ .
COPY --from=prune /app/out/pnpm-lock.yaml .
RUN pnpm install --frozen-lockfile
COPY --from=prune /app/out/full/ .
RUN pnpm turbo build --filter=api

FROM base AS prod-deps
COPY --from=prune /app/out/json/ .
COPY --from=prune /app/out/pnpm-lock.yaml .
RUN pnpm install --frozen-lockfile --prod --ignore-scripts

FROM base AS runner
ENV NODE_ENV=production
COPY --from=prod-deps /app .
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
