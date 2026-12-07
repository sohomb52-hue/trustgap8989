FROM rust:1.83-bookworm AS builder

WORKDIR /app
COPY Cargo.toml ./
COPY migrations ./migrations
COPY src ./src

RUN cargo build --release

FROM debian:bookworm-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    tesseract-ocr \
    curl \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 10001 trustgap
WORKDIR /app

COPY --from=builder /app/target/release/trustgap-backend /usr/local/bin/trustgap-backend
COPY --from=builder /app/migrations ./migrations

RUN mkdir -p /app/data/evidence && chown -R trustgap:trustgap /app
USER trustgap

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/health || exit 1

CMD ["trustgap-backend"]
