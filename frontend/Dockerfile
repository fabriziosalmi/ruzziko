# syntax=docker/dockerfile:1.7
#
# Build context for this image is the REPO ROOT (not frontend/), because the
# frontend imports types from ../shared/types.ts.

# ---------- build ----------
FROM node:20-bookworm-slim AS build
WORKDIR /app

# Build-time API URL. Empty string => same-origin (the prod default, since nginx
# proxies /api/ and /socket.io/ to the backend container).
ARG VITE_API_URL=""
ENV VITE_API_URL=${VITE_API_URL}

COPY frontend/package.json frontend/package-lock.json ./frontend/
COPY shared ./shared
WORKDIR /app/frontend
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ---------- runtime ----------
FROM nginx:1.27-alpine AS runtime
COPY --from=build /app/frontend/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
