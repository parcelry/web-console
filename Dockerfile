# syntax=docker/dockerfile:1

FROM --platform=$BUILDPLATFORM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
LABEL org.opencontainers.image.source=https://github.com/parcelry/web-console \
      org.opencontainers.image.title="Parcelry web console"

COPY docker/snippets/ /etc/nginx/snippets/
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template
# Sourced by the entrypoint before the template is rendered.
COPY --chmod=0755 docker/15-upstreams.envsh /docker-entrypoint.d/15-upstreams.envsh
COPY --from=build /app/dist /usr/share/nginx/html

ENV CORE_API_UPSTREAM=core-api:8000 \
    INVENTORY_UPSTREAM=inventory:8080 \
    SHIPPING_UPSTREAM=shipping-api:3000 \
    NOTIFICATIONS_UPSTREAM=notifications-api:8085

USER 101
EXPOSE 8080
