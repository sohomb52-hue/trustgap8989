import { CyberTopographyBackdrop } from '../components/CyberTopographyBackdrop';
import { AsciiSchematic, TechnicalLabel, TgButton } from '../components/ui';
import {
  CapabilitiesGridSection,
  SignatureChainSection,
} from '../components/landing/LandingCapabilitiesAndChain';

export function CapabilitiesPage({ onLaunchApp, onOpenBrief }) {
  return (
    <main className="text-[#E8E9E4]">
      <section className="relative border-b border-[#343832] overflow-hidden py-16 lg:py-24">
        <CyberTopographyBackdrop variant="studio" />

        <div className="relative z-10 mx-auto max-w-[1360px] px-5 lg:px-8 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <TechnicalLabel tone="silver">FORENSIC ENGINE CAPABILITIES · RUST CORE</TechnicalLabel>
            <h1 className="mt-3 font-display text-4xl font-bold text-[#E8E9E4] sm:text-5xl [text-wrap:balance]">
              Every Signal Audited. Every Link Provenanced.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#A1A59D]">
              TRUSTGAP executes deterministic parsing, SSRF-hardened inspection, and
              correlation graph synthesis in Rust before rendering a single risk score.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <TgButton variant="primary" glyph="->" onClick={() => onLaunchApp('intake')}>
              Submit Evidence
            </TgButton>
            <TgButton variant="silver" glyph="::" onClick={onOpenBrief}>
              Investigation Brief
            </TgButton>
          </div>
        </div>
      </section>

      <CapabilitiesGridSection />
      <SignatureChainSection />

      <section className="relative overflow-hidden py-16 lg:py-24">
        <CyberTopographyBackdrop variant="studio" />

        <div className="relative z-10 mx-auto max-w-[1360px] px-5 lg:px-8">
          <div className="border-t border-b border-[#343832] py-10 flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-2xl">
              <TechnicalLabel tone="citron">STANDALONE EMBED STUDIO</TechnicalLabel>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#E8E9E4]">
                Embed TRUSTGAP Verification Anywhere
              </h2>
              <p className="mt-2 text-sm text-[#A1A59D]">
                Deploy the standalone @trustgap/embed widget across external portals via React,
                Vanilla JS, Web Component, or sandboxed iframe routes.
              </p>
            </div>
            <TgButton variant="primary" glyph="->" onClick={() => onLaunchApp('embed')}>
              Open Embed Studio
            </TgButton>
          </div>
        </div>
      </section>
    </main>
  );
}

const ARCHITECTURE_PILLARS = [
  {
    code: '01 · MEMORY SAFETY & SSRF',
    title: 'Zero Remote Execution & Socket Pinning',
    detail:
      'Every URL trace validates scheme constraints, resolves DNS ahead of connection, blocks loopback/RFC1918/CGNAT ranges, and pins resolved IPs onto Reqwest to stop DNS rebinding.',
  },
  {
    code: '02 · HONEST PROVENANCE',
    title: 'Verified Extractions vs. Inferred Links',
    detail:
      'TRUSTGAP never conflates heuristic correlation with observed technical proof. Unreachable API providers and missing headers are explicitly surfaced in confidence calculations.',
  },
  {
    code: '03 · PROMPT ISOLATION',
    title: 'Rule-First Scoring Before Gemini Semantics',
    detail:
      'Deterministic pattern rules and header checks run first in Rust. Server-side Gemini analysis adds behavioral context inside strict JSON schemas without replacing deterministic scoring.',
  },
  {
    code: '04 · ACCOUNT ISOLATION',
    title: 'Argon2id Hashing & Scoped PostgreSQL Ownership',
    detail:
      'All investigations, artifacts, indicator edges, and PDF reports enforce strict owner_id authorization in PostgreSQL with zero cross-tenant indicator bleed.',
  },
];

export function AboutArchitecturePage({ onLaunchApp, onNavigateDocs }) {
  return (
    <main className="text-[#E8E9E4]">
      <section className="relative border-b border-[#343832] overflow-hidden py-16 lg:py-24">
        <CyberTopographyBackdrop variant="studio" />

        <div className="relative z-10 mx-auto max-w-[1360px] px-5 lg:px-8 space-y-10">
          <div className="max-w-3xl">
            <TechnicalLabel tone="silver">ENGINEERING MONOGRAPH · SECURITY BY DESIGN</TechnicalLabel>
            <h1 className="mt-3 font-display text-4xl font-bold text-[#E8E9E4] sm:text-5xl [text-wrap:balance]">
              Built for Digital Forensics. Never Guessing in the Dark.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#A1A59D]">
              Social-engineering campaigns rarely deliver a single smoking gun. An innocent-looking
              chat message introduces a fresh domain, which pivots to a valid-TLS form, which points
              to a QR deposit URI. TRUSTGAP was engineered from the ground up in Rust and React to
              make those hidden chains visible and auditable.
            </p>
          </div>

          <AsciiSchematic
            caption="SYSTEM TRUST BOUNDARY"
            lines={[
              {
                text: '┌── UNTRUSTED INPUTS ───────┐      ┌── RUST AXUM CORE ──────────────────────────┐',
                toneClass: 'text-[#CFD6D2]',
              },
              {
                text: '│ URLs · SMS · .eml · PNG   │─────▶│ SSRF IP Pinning · Magic-Byte Check · rqrr  │',
                toneClass: 'text-[#C8D76A]',
              },
              {
                text: '│ QR Screenshots · PDFs     │      │ DNS / RDAP / X.509 · Deterministic Rules   │',
                toneClass: 'text-[#A1A59D]',
              },
              {
                text: '└───────────────────────────┘      └────────────────────┬───────────────────────┘',
                toneClass: 'text-[#343832]',
              },
              {
                text: '                                                        ▼                        ',
                toneClass: 'text-[#C8D76A]',
              },
              {
                text: '┌── EXPLAINABLE WORKSPACE ──┐      ┌── POSTGRESQL + GEMINI ─────────────────────┐',
                toneClass: 'text-[#CFD6D2]',
              },
              {
                text: '│ Interactive Attack Graph  │◀─────│ Typed Edges · 6-Dim Score · Audit Timeline │',
                toneClass: 'text-[#7896AE]',
              },
              {
                text: '└───────────────────────────┘      └────────────────────────────────────────────┘',
                toneClass: 'text-[#343832]',
              },
            ]}
          />
        </div>
      </section>

      <section className="border-b border-[#343832] tg-studio-alt py-16 lg:py-24">
        <div className="mx-auto max-w-[1360px] px-5 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 divide-y md:grid-cols-2 md:gap-x-10 border-t border-b border-[#343832]">
            {ARCHITECTURE_PILLARS.map((pillar) => (
              <div
                key={pillar.code}
                className="py-7 space-y-3 border-l-2 border-l-transparent hover:border-l-[#C8D76A] pl-4 transition-colors"
              >
                <TechnicalLabel tone="citron">{pillar.code}</TechnicalLabel>
                <h2 className="font-display text-xl font-bold text-[#E8E9E4]">{pillar.title}</h2>
                <p className="text-sm leading-relaxed text-[#A1A59D]">{pillar.detail}</p>
              </div>
            ))}
          </div>

          <div className="border-b border-[#343832] pb-8 flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-xl">
              <TechnicalLabel tone="silver">INSPECT THE SPECIFICATION</TechnicalLabel>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#E8E9E4]">
                Review REST Endpoints &amp; Launch the Console
              </h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <TgButton variant="secondary" glyph="::" onClick={onNavigateDocs}>
                Read Documentation
              </TgButton>
              <TgButton variant="primary" glyph="->" onClick={() => onLaunchApp('overview')}>
                Launch Investigator
              </TgButton>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
