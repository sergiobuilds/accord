# Multi-stage Dockerfile for Accord (React 19 Web + Blood v0.0.30 Native Binary)
# Builder and runtime both use ubuntu:24.04 so glibc versions match identically.
FROM node:25-slim AS web-builder
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /src
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY web/package.json ./web/
RUN corepack enable && corepack prepare --activate
RUN pnpm install --frozen-lockfile
COPY design ./design
COPY web ./web
RUN pnpm build:web

FROM ubuntu:24.04 AS blood-builder
ARG TARGETARCH
ARG BLOOD_VERSION=0.0.30
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl clang-18 lld-18 git tar gzip && rm -rf /var/lib/apt/lists/*
RUN set -eu; \
    arch="${TARGETARCH:-$(uname -m)}"; \
    case "$arch" in \
      amd64|x86_64) \
        host="linux-x86_64"; \
        sha256="634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab" ;; \
      arm64|aarch64) \
        host="linux-arm64"; \
        sha256="db755c912a1de54152ba1cb7bebcc0cf7266356416df4f29e650df3bae96a387" ;; \
      *) echo "unsupported arch: ${arch}" >&2; exit 1 ;; \
    esac; \
    archive="blood-${BLOOD_VERSION}-${host}.tar.gz"; \
    url="https://github.com/anomalyco/blood/releases/download/v${BLOOD_VERSION}/${archive}"; \
    mkdir -p /opt/blood /tmp/blood-dl; \
    curl -fsSL --retry 5 --connect-timeout 15 --max-time 120 \
      "${url}" -o "/tmp/blood-dl/${archive}"; \
    printf '%s  %s\n' "${sha256}" "/tmp/blood-dl/${archive}" | sha256sum -c -; \
    tar -xzf "/tmp/blood-dl/${archive}" -C /opt/blood; \
    rm -rf /tmp/blood-dl
ENV PATH="/opt/blood:${PATH}"
ENV BLOOD_CC=clang-18
WORKDIR /src/server
COPY server ./
RUN blood check && blood test && blood build -o /out/accord-server

FROM ubuntu:24.04 AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && \
    rm -rf /var/lib/apt/lists/* && \
    useradd -r -u 10001 -m accord
WORKDIR /app
COPY --from=blood-builder /out/accord-server /app/accord-server
COPY --from=web-builder /src/web/dist /app/web/dist
COPY LICENSE NOTICE THIRD_PARTY_NOTICES.md /app/
USER accord
ENV ACCORD_PORT=8787
ENV ACCORD_BIND_ANY=1
ENV ACCORD_WEB_DIR=/app/web/dist
ENV ACCORD_ALLOW_SIGNUP=1
EXPOSE 8787
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD sh -c 'curl -fsS "http://127.0.0.1:${ACCORD_PORT:-8787}/api/health" >/dev/null' || exit 1
ENTRYPOINT ["/app/accord-server"]
