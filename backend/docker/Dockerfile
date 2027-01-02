# One Dockerfile for every backend binary. Pass BIN=mn-data-api|mn-gateway|mn-mcp|mn-bot|mn-collector|api.
FROM rust:1-slim AS builder
ARG BIN
RUN apt-get update \
 && apt-get install -y --no-install-recommends perl make g++ ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend /app/backend
# compile-time include_str! in the data API
COPY backend/sql/newsmix.sql /app/backend/sql/newsmix.sql
RUN --mount=type=cache,id=backend-cargo-registry,sharing=locked,target=/usr/local/cargo/registry \
    --mount=type=cache,id=backend-target,sharing=locked,target=/app/backend/target \
    cd backend && cargo build --release --locked --bin "$BIN"

FROM debian:trixie-slim
ARG BIN
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates libstdc++6 \
 && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/backend/target/release/$BIN /usr/local/bin/service
ENTRYPOINT ["/usr/local/bin/service"]
