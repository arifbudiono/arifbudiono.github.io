# syntax=docker/dockerfile:1

# ---- Stage 1: build ---------------------------------------------------------
# Node LTS on Alpine. For reproducible builds, pin a digest:
#   FROM node:lts-alpine@sha256:<digest>
FROM node:lts-alpine AS build
WORKDIR /app

# Install dependencies first so this layer is cached until the lockfile changes.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# `npm run build` = `astro build && pagefind --site dist`
RUN npm run build

# ---- Stage 2: serve ---------------------------------------------------------
FROM nginx:alpine AS serve

# Replace the stock config; drop the default site and the entrypoint helper
# scripts (they rewrite config files, which a non-root user cannot do).
RUN rm -f /etc/nginx/conf.d/default.conf \
 && rm -rf /docker-entrypoint.d/*

COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY docker/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html

# Unprivileged: the "nginx" user (uid 101) ships with the image.
USER nginx
EXPOSE 8080

# busybox wget is part of nginx:alpine; /healthz is defined in nginx.conf.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

STOPSIGNAL SIGQUIT
ENTRYPOINT ["nginx", "-g", "daemon off;"]
