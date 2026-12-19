# syntax=docker/dockerfile:1

# Debian (glibc) con el mismo Node que CI: el lockfile trae para esa plataforma
# los binarios nativos de esbuild y Rollup que usa Vite
FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY . .
# service.version de la telemetría (S7.3): tag o SHA del commit; vacía, la
# versión de package.json. Después de npm ci para no invalidar su caché
ARG SERVICE_VERSION=
RUN npm run build


# Caddy compilado con su builder oficial, como faclab-caddy en faclab-infra: el
# binario de caddy:2.11-alpine (2.11.9, la última) trae Go 1.27.3, x/net 0.60 y
# compress 1.20.1, con avisos altos que ya tienen arreglo, y el escaneo de la
# imagen falla (S9.3). Al subir de versión, quitar cada reemplazo que el go.mod
# de Caddy ya traiga.
# XCADDY_SETCAP=0: con cap_net_bind_service y cap_drop: ALL no se puede ejecutar,
# y escuchamos en 8080
FROM caddy:2.11.9-builder-alpine AS caddy

RUN XCADDY_SETCAP=0 xcaddy build v2.11.9 --output /usr/bin/caddy \
    --replace golang.org/x/net=golang.org/x/net@v0.64.0 \
    --replace github.com/klauspost/compress=github.com/klauspost/compress@v1.20.3


# Mismo Alpine que caddy:2.11-alpine; mailcap da los tipos MIME a file_server.
# apk upgrade trae los parches que la imagen base todavía no incluye (busybox
# y OpenSSL en diciembre de 2026), los mismos que pide el escaneo de la imagen
FROM alpine:3.23 AS production

RUN apk upgrade --no-cache && \
    apk add --no-cache mailcap && \
    addgroup -S -g 10001 app && \
    adduser -S -D -H -h /srv -u 10001 -G app app && \
    mkdir -p /srv/runtime && \
    chown app:app /srv/runtime

COPY --from=caddy /usr/bin/caddy /usr/bin/caddy
COPY docker/Caddyfile /etc/caddy/Caddyfile
COPY --chmod=755 docker/entrypoint.sh /usr/local/bin/entrypoint.sh
# Propiedad de root: el usuario app no puede cambiar los estáticos
COPY --from=build /app/build /srv/app

# La misma versión del build, para verla y comprobarla en la imagen como en
# las de faclab-core y faclab-invoicing (S8.2)
ARG SERVICE_VERSION=
ENV SERVICE_VERSION=${SERVICE_VERSION}

USER app

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/health"]

# API_BASE_URL e INVOICING_API_URL son obligatorias: sin ellas no arranca. La
# telemetría (OTEL_ENABLED, OTLP_URL, OTEL_SAMPLING_RATE, ENVIRONMENT) es opcional
ENTRYPOINT ["entrypoint.sh"]
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
