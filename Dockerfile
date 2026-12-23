# syntax=docker/dockerfile:1

# Two images from one file (stack/07-tooling-and-ci.md):
#
#   docker build --target api .   the API, the worker and the migration runner:
#                                 one image, three scripts
#   docker build --target web \   the SPA as static files behind nginx; where
#     --build-arg VITE_API_URL=…  the API lives is compiled in
#     --build-arg WEB_ORIGIN=… .

ARG NODE_VERSION=26
# Node, CA certificates and a user that is not root — no shell, no package
# manager, nothing else to patch.
ARG RUNTIME_IMAGE=gcr.io/distroless/nodejs${NODE_VERSION}-debian13:nonroot

FROM node:${NODE_VERSION}-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
# Node 26 no longer bundles Corepack. It reads the pnpm version pinned by
# `packageManager` in package.json, so the version is not repeated here.
RUN npm install --global corepack && corepack enable
WORKDIR /repo

# The manifests alone, so editing source does not reinstall every dependency.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/shared/package.json packages/shared/
COPY packages/config/package.json packages/config/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

FROM deps AS build-api
COPY . .
# Every dependency is bundled into dist/ (apps/api/tsdown.config.ts), so the
# runtime needs no node_modules and no package manager.
RUN pnpm --filter @fleeterp/api build
# Uploads, when STORAGE_DRIVER=local; created here because the runtime image
# has no shell to create it with.
RUN mkdir -p /data/storage

FROM deps AS build-web
COPY . .
ARG VITE_API_URL=http://localhost:3000
ARG WEB_ORIGIN=http://localhost:8080
ENV VITE_API_URL=$VITE_API_URL
ENV WEB_ORIGIN=$WEB_ORIGIN
RUN pnpm --filter @fleeterp/web build

FROM ${RUNTIME_IMAGE} AS api
ENV NODE_ENV=production
# Mount a volume here, or use STORAGE_DRIVER=s3.
ENV STORAGE_LOCAL_PATH=/data/storage
WORKDIR /app
COPY --from=build-api /repo/apps/api/dist ./dist
COPY --from=build-api --chown=nonroot:nonroot /data /data
EXPOSE 3000
# The entrypoint is node; the command is the script. The worker is
# `dist/worker.mjs`, a deploy runs `dist/migrate.mjs` first, and
# `dist/bootstrap.mjs` once, for the first administrator.
#
# No HEALTHCHECK: one image runs all of them and only the api answers
# `/health`, so a baked-in check would call a healthy worker unhealthy. The
# orchestrator probes the api there.
CMD ["dist/index.mjs"]

FROM nginx:1.29-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build-web /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
