# TRUSTGAP — Cybersecurity Investigation & Attack Chain Reconstruction Platform

TRUSTGAP analyzes suspicious URLs, emails, SMS/chat messages, screenshots, PDFs, and QR codes, correlates shared indicators across artifacts, and reconstructs explainable social-engineering attack chains.

## Architecture

- **Backend (`backend/`)**: Rust, Axum, Tokio, SQLx, PostgreSQL, Argon2id, `hickory-resolver`, `tokio-rustls`, `rqrr`, `lopdf`, `printpdf`, `utoipa` OpenAPI.
- **Frontend (`frontend/`)**: Pure JavaScript (ES6+/JSX, zero TypeScript), React, Vite, Tailwind CSS.
- **Embeddable Widget (`packages/trustgap-embed/`)**: Standalone `@trustgap/embed` package supporting Vanilla JS (`createTrustgapWidget`), React, Web Component (`<trustgap-widget>`), and origin-verified `iframe` `postMessage`.

## Quick Start (Docker Compose)

1. Copy `.env.example` to `.env` and set strong database credentials and optional provider keys (`GEMINI_API_KEY`, `GOOGLE_SAFE_BROWSING_API_KEY`, `VIRUSTOTAL_API_KEY`, `URLHAUS_AUTH_KEY`).
2. Start PostgreSQL, Redis, Rust API (`:8080`), and Frontend (`:3000`):
   ```bash
   docker compose up --build
   ```
3. Open `http://localhost:3000`. OpenAPI specification is served at `http://localhost:8080/api/v1/openapi.json`.

## Running Backend & Frontend Separately

### Rust Backend (Fly.io / Cloud Run / VPS / Bare Metal)
```bash
cd backend
export DATABASE_URL="postgres://trustgap:password@localhost:5432/trustgap"
cargo test
cargo run --release
```
SQLx automatically applies migrations in `backend/migrations/` on startup.

### Frontend (Vercel / Netlify / Cloudflare Pages / Static CDN)
```bash
cd frontend
npm install
VITE_API_BASE_URL=https://api.yourdomain.com npm run build
```
In production, set `COOKIE_SECURE=true`, `HTTPS` reverse-proxy headers (`X-Forwarded-For`), and restrict `ALLOWED_ORIGINS` to your exact frontend origin(s).

## Honest Provider Availability
External threat intelligence providers (Google Safe Browsing, VirusTotal, URLhaus, Gemini semantic analysis) are modular adapters. If an API key is omitted or an upstream check fails, TRUSTGAP records the adapter state as `unavailable` and lowers analytical confidence accordingly rather than fabricating results.
