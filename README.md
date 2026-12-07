 <div align="center">

# TRUSTGAP

### Every scam leaves a trail.

**A self-contained cybersecurity investigation platform for analysing suspicious artifacts and reconstructing possible social-engineering attack chains.**

<img src="assets/trustgap-hero.webp" alt="TRUSTGAP landing page" width="100%">

**Investigate the artifact · Connect the evidence · Understand the trail**

</div>

---

## 🔎 Overview

TRUSTGAP is a cybersecurity project built around a simple observation: a suspicious message, URL, email, document, or QR code may be only one part of a larger fraud attempt.

Single-item scanners often inspect artifacts independently. TRUSTGAP focuses on connecting indicators across artifacts, preserving the evidence behind each finding, and reconstructing a possible attack sequence in one investigation workspace.

> **Don't just ask whether one link is suspicious. Investigate how the evidence connects.**

### What makes TRUSTGAP different?

- **Attack-chain reconstruction:** Correlate related indicators instead of treating every artifact as unrelated.
- **Evidence-first analysis:** Show the signals and reasoning behind each finding.
- **Verified vs. inferred relationships:** Make uncertainty visible instead of presenting assumptions as facts.
- **Self-contained core:** Detection, correlation, scoring, and explanations are designed to run using internal algorithms and local data, without mandatory external AI or threat-intelligence APIs.
- **Offline-first direction:** Core analysis should remain usable without an internet connection; optional network checks are clearly separated.

## 🎯 The Problem

A recruitment scam, for example, may begin with an SMS, direct someone to an imitation portal, continue through an onboarding email, and end with a deposit request.

Looking at each artifact alone can hide the larger sequence.

## 🧩 The TRUSTGAP Approach

<img src="assets/trustgap-investigation.webp" alt="TRUSTGAP concept showing isolated artifact analysis becoming a connected investigation graph" width="100%">

TRUSTGAP is designed to extract indicators from submitted artifacts and correlate them into an investigation graph.

| Isolated analysis | Connected investigation |
|---|---|
| Treats artifacts separately | Connects related evidence |
| Produces individual findings | Builds a broader evidence picture |
| Can miss relationships | Reconstructs possible attack paths |
| Hides uncertainty | Labels verified and inferred links |

## ⚙️ Core Capabilities

### 1. Multi-artifact investigation

Designed to support analysis of:
- URLs and domains
- SMS and chat messages
- Email content and headers
- Documents and uploaded files
- Screenshots and images
- QR codes and extracted payment or URL data

### 2. URL and domain intelligence

Planned internal analysis includes:
- URL structure and suspicious parameter inspection
- Punycode and IDN checks
- Lookalike-domain and brand-similarity detection
- Subdomain and path analysis
- Encoding and obfuscation signals
- IP-based URLs and shortener detection
- Controlled redirect inspection
- Optional DNS and TLS checks when network access is available

### 3. Social-engineering analysis

The text engine is intended to identify contextual indicators such as urgency, fear, authority impersonation, credential or OTP requests, payment demands, fake recruitment, delivery lures, and account-suspension threats.

A keyword alone must not determine a verdict.

### 4. File, image, and QR inspection

The local-processing design includes file-signature checks, MIME inspection, metadata extraction, SHA-256 hashing, embedded URL extraction, local OCR, and local QR decoding.

Submitted content must never be executed.

### 5. Attack-chain reconstruction

This is the central TRUSTGAP concept: extract entities and indicators, compare them, and connect them when evidence supports a relationship.

<img src="assets/attack-chain.svg" alt="Illustrative attack-chain diagram connecting an SMS lure, suspicious domain, brand impersonation, and payment request" width="100%">

### Animated evidence trace

<img src="assets/evidence-trace.gif" alt="Animated illustration of evidence being connected across an investigation graph" width="100%">

*The animation is a conceptual illustration, not a live analysis result.*

## 🧠 How It Works

<img src="assets/architecture.svg" alt="TRUSTGAP system architecture diagram" width="100%">

1. **Submit:** A user adds a suspicious artifact.
2. **Validate:** The system checks and safely parses the input.
3. **Analyse:** The relevant internal engine extracts indicators.
4. **Correlate:** Indicators are compared with local intelligence and other evidence.
5. **Reconstruct:** Supported relationships are represented in an attack-chain graph.
6. **Assess:** An explainable risk assessment is generated.
7. **Report:** Findings and evidence are assembled into an investigation report.

## 🔗 Relationship Confidence

| Label | Meaning |
|---|---|
| **Verified** | Directly supported by observed evidence |
| **Inferred** | Suggested by indicators, but not proven |
| **Weak** | Based on limited similarity or incomplete evidence |

A shared IP address, hosting provider, or similar name is not sufficient by itself to prove common ownership or attacker identity.

## 💻 Technology Direction

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React, JavaScript, Vite | Investigation interface |
| Backend | Rust, Axum, Tokio | API and analysis orchestration |
| Database | SQLite / PostgreSQL | Investigations and evidence |
| Data access | SQLx | Database operations |
| Analysis | Internal Rust modules and local libraries | Detection, parsing, scoring, correlation |
| Visualisation | SVG and graph-based UI | Evidence relationships |

**Frontend:** JavaScript/JSX rather than TypeScript/TSX.  
**Backend:** Rust.

## 📴 Self-contained and Offline-first

The core system is designed not to require:
- External AI inference APIs
- Paid threat-intelligence APIs
- API keys or cloud model credentials
- Cloud OCR or embedding services

| Function | Intended local implementation |
|---|---|
| URL structure analysis | Internal algorithms |
| Message analysis | Rules, text statistics, contextual checks |
| File inspection and hashing | Local parsing and cryptographic hashing |
| OCR and QR decoding | Local tools and libraries |
| Indicator matching | Local intelligence database |
| Evidence correlation | Internal matching and graph algorithms |
| Risk scoring | Explainable internal scoring |
| Reports | Local report generation |

**Offline limitation:** Without network access or updated datasets, the system cannot automatically know about newly discovered threats. Local intelligence packages can be updated separately. Optional network checks must be marked unavailable when offline, not silently treated as passed.

## 🛡️ Security Principles

- Never execute uploaded files or investigated website scripts.
- Validate file signatures and content types.
- Apply upload limits and temporary-file cleanup.
- Restrict redirects and network destinations during URL inspection.
- Block loopback, private, link-local, and reserved IP ranges.
- Protect against SSRF and DNS rebinding.
- Hash passwords using a modern password-hashing algorithm such as Argon2id.
- Use parameterised database queries and validate inputs.
- Protect private investigations and uploaded evidence.
- Never expose secrets or privileged tokens in frontend code.

## 📁 Suggested Repository Structure

```text
trustgap/
├── frontend/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── investigations/
│       └── graph/
├── backend/
│   └── src/
│       ├── api/
│       ├── auth/
│       ├── analysis/
│       │   ├── url/
│       │   ├── social_engineering/
│       │   ├── files/
│       │   └── qr/
│       ├── correlation/
│       ├── risk/
│       └── database/
├── assets/
│   ├── trustgap-hero.webp
│   ├── trustgap-investigation.webp
│   ├── architecture.svg
│   ├── attack-chain.svg
│   └── evidence-trace.gif
├── tests/
├── docker-compose.yml
├── README.md
└── PROGRESS.md
```

Adapt this layout to the actual repository; it is a suggested organisation, not a claim about the current codebase.

## 🗺️ Roadmap

Update this checklist to reflect actual implementation progress.

- [ ] Rust backend and API
- [ ] Investigation and evidence data model
- [ ] Local URL analysis engine
- [ ] Social-engineering text analysis
- [ ] File inspection and hashing
- [ ] Local OCR and QR decoding
- [ ] Local threat-indicator database
- [ ] Evidence correlation engine
- [ ] Attack-chain graph visualisation
- [ ] Explainable risk assessment
- [ ] Investigation report generation
- [ ] Offline-mode integration tests
- [ ] Authentication and access controls
- [ ] Embeddable frontend module
- [ ] Production deployment and security audit

## ⚠️ Responsible Use

TRUSTGAP is intended for defensive cybersecurity research, education, and investigation of suspicious digital artifacts.

A detection result is an analytical assessment, not a guarantee. A low-risk result does not prove that an artifact is safe. An inferred relationship does not establish attribution or criminal responsibility. Review the underlying evidence before taking action.

---

<div align="center">

**TRUSTGAP — Every scam leaves a trail.**

</div>
