# Builds the static bundle, then serves it with an unprivileged NGINX on port 8080.
# Base images are pinned by digest; Dependabot keeps them up to date.

FROM node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.31-alpine-slim@sha256:a8cb0f33d51fa107c96fd2bd3a71aaf564ec131e9d2bdf8700944f0ed8b170d7
# Version of the image (the CI passes sha-<commit>).
ARG VERSION=dev
# Apply OS security fixes published after the base image was built. The no-op reference to VERSION makes
# the CI rerun this layer for every commit instead of replaying a cached, outdated upgrade.
USER root
RUN : "image ${VERSION}" \
    && apk upgrade --no-cache
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1
