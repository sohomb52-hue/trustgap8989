# TRUSTGAP Security Architecture & Hardening Guide

## 1. Security Boundary & Responsibility Split
All authentication, authorization, network fetching, rule evaluation, correlation, and risk calculation execute exclusively in the Rust backend (`backend/`). The React JavaScript frontend (`frontend/`) and embeddable widget (`packages/trustgap-embed/`) never store long-lived credentials, never evaluate security verdicts, and never receive private API keys.

## 2. Authentication, Sessions & CSRF
- **Password Storage**: Passwords are hashed using Argon2id with unique per-password CSPRNG salts (`argon2` crate). Plaintext passwords are never logged or persisted.
- **Sessions**: Random 256-bit session tokens are generated via `OsRng`; only SHA-256 hashes are persisted in `user_sessions`.
- **Cookies & CSRF**: Browser sessions use `HttpOnly`, `SameSite`, and `Secure` (enabled in production) cookies. All cookie-authenticated `POST`, `PUT`, `PATCH`, and `DELETE` endpoints verify `Origin` against `ALLOWED_ORIGINS` and perform constant-time (`subtle`) comparison of `X-CSRF-Token` against the session's stored `csrf_token_hash`.
- **Rate Limiting & Lockout**: Login attempts are rate-limited (`LOGIN_RATE_LIMIT_MAX` / `LOGIN_RATE_LIMIT_WINDOW_SECS`) and lock accounts after repeated consecutive failures.
- **RBAC & Isolation**: Users can only read/modify investigations they own (`owner_id = user.id`). Elevated `investigator` and `admin` roles are checked server-side. Cross-user indicator lookups never leak private evidence from other users.

## 3. SSRF & Untrusted URL Fetching Controls
User-supplied URLs are treated as hostile input:
- Scheme allowlist: strictly `http` and `https` (rejects `file://`, `javascript:`, `ftp://`, embedded credentials).
- Prohibited hostnames: `localhost`, `*.localhost`, `*.local`, `*.internal`, `metadata.google.internal`.
- Pre-connect DNS resolution (`hickory-resolver`) validates every returned IP against loopback, RFC1918 private, link-local (`169.254.0.0/16` metadata), CGNAT (`100.64.0.0/10`), multicast, unspecified, and IPv6 ULA/link-local/mapped-v4 ranges.
- DNS rebinding mitigation: redirect hops pin the validated `SocketAddr` into `reqwest::ClientBuilder::resolve(...)`.
- Redirects are traced hop-by-hop (max 5 hops) with full re-validation before each request, strict timeouts, and no cookie forwarding or JavaScript execution.

## 4. File Upload, PDF, OCR & Prompt-Injection Isolation
- **Signature Verification**: Uploaded evidence is validated by magic bytes (PNG, JPEG, WEBP, PDF, valid UTF-8 TXT/EML) rather than file extension alone.
- **Path Confinement**: Evidence blobs are stored content-addressed (`SHA-256`) inside a canonicalized storage directory with `..` and separator checks.
- **PDF & QR Parsing**: Performed in pure Rust (`lopdf`, `rqrr`, `image`) without executing embedded scripts.
- **LLM Prompt Isolation**: When `GEMINI_API_KEY` is configured, untrusted message content is wrapped inside `<UNTRUSTED_ARTIFACT>` boundaries with system-level instruction precedence and strict JSON schema output. Deterministic rules always run independently first.

## 5. Secrets, Retention & Recovery
- Configure `DATABASE_URL`, `GEMINI_API_KEY`, `VIRUSTOTAL_API_KEY`, `GOOGLE_SAFE_BROWSING_API_KEY`, and `URLHAUS_AUTH_KEY` via server environment variables or secret manager.
- Evidence retention defaults to `EVIDENCE_RETENTION_DAYS=90`.
- Back up PostgreSQL regularly using `pg_dump --format=custom` alongside encrypted backups of the `trustgap_evidence` volume.
