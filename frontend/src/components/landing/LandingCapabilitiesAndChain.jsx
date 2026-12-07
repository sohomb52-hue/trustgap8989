import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CyberTopographyBackdrop } from '../CyberTopographyBackdrop';
import { AsciiSchematic, TechnicalLabel, TgButton } from '../ui';

const HOW_IT_WORKS_STAGES = [
  {
    num: '01',
    title: 'COLLECT',
    summary: 'Submit suspicious messages, screenshots, emails, URLs or QR codes.',
    visual: (
      <div className="grid grid-cols-3 divide-x divide-y divide-[#343832] border-t border-b border-[#343832] font-mono-tabular text-[11px] text-[#CFD6D2]">
        {['URL', 'EML', 'SMS', 'PNG', 'PDF', 'QR'].map((fmt) => (
          <div key={fmt} className="px-2.5 py-2.5 text-center">
            {fmt}
          </div>
        ))}
      </div>
    ),
  },
  {
    num: '02',
    title: 'INVESTIGATE',
    summary: 'Extract indicators and analyse technical and behavioural signals.',
    visual: (
      <div className="space-y-1.5 font-mono-tabular text-[11px]">
        <div className="flex justify-between border-b border-[#343832] pb-1.5">
          <span className="text-[#737970]">SSRF + REDIRECT TRACE</span>
          <span className="text-[#C8D76A]">2 HOPS</span>
        </div>
        <div className="flex justify-between border-b border-[#343832] pb-1.5">
          <span className="text-[#737970]">RDAP REGISTRATION</span>
          <span className="text-[#D4A05C]">9 DAYS</span>
        </div>
        <div className="flex justify-between pt-0.5">
          <span className="text-[#737970]">RULE ENGINE</span>
          <span className="text-[#D85D55]">OTP + FEE</span>
        </div>
      </div>
    ),
  },
  {
    num: '03',
    title: 'CORRELATE',
    summary: 'Connect related evidence and reconstruct potential attack sequences.',
    visual: (
      <pre className="tg-ascii-surface overflow-x-auto text-[11px] text-[#CFD6D2]">
{`┌────────┐  VERIFIED   ┌────────┐  INFERRED   ┌────────┐
│  MSG   │────────────▶│ DOMAIN │┈ ┈ ┈ ┈ ┈ ┈▶│  UPI   │
└────────┘             └────────┘             └────────┘`}
      </pre>
    ),
  },
  {
    num: '04',
    title: 'UNDERSTAND',
    summary: 'Review risk, supporting evidence and recommended actions.',
    visual: (
      <div className="space-y-2 text-[11px] font-mono-tabular">
        <div className="flex justify-between text-[#E8E9E4]">
          <span>RISK 76.4</span>
          <span className="text-[#C8D76A]">CONFIDENCE 86%</span>
        </div>
        <div className="h-1.5 w-full bg-[#20231F]">
          <div className="h-full w-3/4 bg-[#D4A05C]" />
        </div>
        <div className="text-[#CFD6D2]">EXPORT: PDF · JSON · PROVENANCE</div>
      </div>
    ),
  },
];

const CHAIN_NODES = [
  {
    id: 'contact',
    x: 40,
    y: 120,
    type: 'INITIAL CONTACT',
    label: 'WhatsApp HR Outreach',
    provenance: 'User-Provided Artifact',
    confidence: '100%',
    detail:
      'Unsolicited message initiates recruitment conversation and introduces an external onboarding link within 24 hours.',
    color: '#7896AE',
  },
  {
    id: 'email',
    x: 230,
    y: 55,
    type: 'SUSPICIOUS EMAIL',
    label: 'Offer Confirmation EML',
    provenance: 'Verified Header Diff',
    confidence: '92%',
    detail:
      'From domain and Reply-To address diverge; Authentication-Results header shows SPF/DMARC misalignment.',
    color: '#C8D76A',
  },
  {
    id: 'domain',
    x: 230,
    y: 195,
    type: 'DOMAIN INFRASTRUCTURE',
    label: 'portal-verify.example',
    provenance: 'Live RDAP + DNS',
    confidence: '96%',
    detail:
      'Registered 9 days prior. Contains corporate brand keyword outside official corporate suffixes.',
    color: '#CFD6D2',
  },
  {
    id: 'website',
    x: 440,
    y: 120,
    type: 'IMPERSONATED WEBSITE',
    label: '/onboarding/verify',
    provenance: 'SSRF-Safe Trace',
    confidence: '88%',
    detail:
      'Two-hop redirect lands on credential and ID collection form. Valid TLS confirms transport encryption only.',
    color: '#D4A05C',
  },
  {
    id: 'payment',
    x: 650,
    y: 55,
    type: 'PAYMENT REQUEST',
    label: 'upi://pay?pa=desk@bank',
    provenance: 'QR Matrix Decoded',
    confidence: '98%',
    detail:
      'QR image decoded in pure Rust extracts direct advance-fee payment URI targeting an unverified handle.',
    color: '#D85D55',
  },
  {
    id: 'identity',
    x: 650,
    y: 195,
    type: 'RELATED IDENTITY',
    label: 'Impersonated Brand Entity',
    provenance: 'Inferred Association',
    confidence: '76%',
    detail:
      'Inferred link connecting domain keywords, email display name, and message phrasing. Explicitly labeled inferred.',
    color: '#D4A05C',
  },
];

export function HowItWorksSection() {
  return (
    <section className="relative border-b border-[#343832] tg-studio-alt py-20 lg:py-28">
      <div className="mx-auto max-w-[1360px] px-5 lg:px-8">
        <TechnicalLabel tone="silver">04 · METHODOLOGY</TechnicalLabel>
        <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E9E4] sm:text-4xl">
          Four disciplined stages from artifact to clarity.
        </h2>

        <div className="mt-12 divide-y divide-[#343832] border-y border-[#343832]">
          {HOW_IT_WORKS_STAGES.map((stage, idx) => (
            <div
              key={stage.num}
              className="grid grid-cols-1 items-center gap-6 py-8 lg:grid-cols-12"
            >
              <div className="lg:col-span-2 font-display text-4xl font-semibold text-[#CFD6D2]">
                {stage.num}
              </div>
              <div className={idx % 2 === 0 ? 'lg:col-span-5' : 'lg:col-span-4 lg:order-3'}>
                <div className="font-mono-tabular text-xs text-[#C8D76A]">{stage.title}</div>
                <p className="mt-2 text-base text-[#E8E9E4]">{stage.summary}</p>
              </div>
              <div
                className={`border-l-2 border-[#343832] pl-5 ${
                  idx % 2 === 0 ? 'lg:col-span-5' : 'lg:col-span-6 lg:order-2'
                }`}
              >
                {stage.visual}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CapabilitiesGridSection() {
  return (
    <section className="relative border-b border-[#343832] overflow-hidden py-20 lg:py-28">
      <CyberTopographyBackdrop variant="studio" />

      <div className="relative z-10 mx-auto max-w-[1360px] px-5 lg:px-8 space-y-12">
        <div className="max-w-3xl border-b border-[#343832] pb-8">
          <TechnicalLabel tone="silver">05 · PLATFORM CAPABILITIES</TechnicalLabel>
          <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E9E4] sm:text-4xl lg:text-[42px] [text-wrap:balance]">
            An investigation, not another warning.
          </h2>
        </div>

        {/* Row 1: Two Open Hairline Columns */}
        <div className="grid grid-cols-1 gap-10 border-b border-[#343832] pb-12 md:grid-cols-12">
          <div className="md:col-span-7 space-y-4">
            <div className="font-mono-tabular text-xs text-[#C8D76A]">URL INTELLIGENCE</div>
            <h3 className="font-display text-xl font-medium text-[#E8E9E4]">
              SSRF-hardened inspection across DNS, RDAP, TLS, and redirects
            </h3>
            <p className="text-sm text-[#A1A59D]">
              Validates schemes, pins public IP resolutions against DNS rebinding, traces hops
              without executing scripts, and checks Safe Browsing, VirusTotal, and URLhaus with
              honest availability provenance.
            </p>
            <AsciiSchematic
              className="mt-4"
              caption="SSRF GUARD · IP-PINNED FETCH"
              lines={[
                { text: '┌─ URL PARSER ──▶ DNS RESOLVER ──▶ RFC1918/LOOPBACK DENYLIST ─┐', toneClass: 'text-[#CFD6D2]' },
                { text: '│  scheme: https    pinned_ip: 198.51.100.42   status: PUBLIC   │', toneClass: 'text-[#C8D76A]' },
                { text: '└─▶ REDIRECT TRACE (NO JS EXEC) ──▶ X.509 + RDAP METADATA ──────┘', toneClass: 'text-[#A1A59D]' },
              ]}
            />
          </div>

          <div className="md:col-span-5 md:border-l md:border-[#343832] md:pl-8 space-y-4">
            <div className="font-mono-tabular text-xs text-[#D4A05C]">MESSAGE INVESTIGATION</div>
            <h3 className="font-display text-xl font-medium text-[#E8E9E4]">
              Rule-first behavioral detection
            </h3>
            <p className="text-sm text-[#A1A59D]">
              Flags urgency, fear threats, OTP requests, and advance-fee demands with prompt-isolated
              semantic context.
            </p>
            <AsciiSchematic
              className="mt-4"
              caption="RULE ENGINE MATCH"
              lines={[
                { text: '┌── TOKEN SCANNER ──────────────────────┐', toneClass: 'text-[#CFD6D2]' },
                { text: '│ "share OTP to unlock KYC within 12h"  │', toneClass: 'text-[#D85D55]' },
                { text: '└─▶ [otp_solicitation + urgency_24h] ───┘', toneClass: 'text-[#D4A05C]' },
              ]}
            />
          </div>
        </div>

        {/* Row 2: Three Divided Hairline Columns */}
        <div className="grid grid-cols-1 divide-y md:divide-y-0 md:divide-x divide-[#343832] border-b border-[#343832] md:grid-cols-3">
          <div className="py-6 md:py-0 md:pb-8 md:pr-8 space-y-2">
            <div className="font-mono-tabular text-xs text-[#7896AE]">EMAIL ANALYSIS</div>
            <h3 className="font-display text-lg font-medium text-[#E8E9E4]">
              EML &amp; header authentication
            </h3>
            <p className="text-xs leading-relaxed text-[#A1A59D]">
              Compares From, Reply-To, Return-Path, and SPF/DKIM/DMARC header anomalies.
            </p>
          </div>

          <div className="py-6 md:py-0 md:pb-8 md:px-8 space-y-2">
            <div className="font-mono-tabular text-xs text-[#D85D55]">QR CODE SECURITY</div>
            <h3 className="font-display text-lg font-medium text-[#E8E9E4]">
              Matrix decode &amp; payment URI check
            </h3>
            <p className="text-xs leading-relaxed text-[#A1A59D]">
              Decodes QR screenshots in Rust, surfaces UPI/crypto payment URIs, and inspects
              embedded URLs safely.
            </p>
          </div>

          <div className="py-6 md:py-0 md:pb-8 md:pl-8 space-y-2">
            <div className="font-mono-tabular text-xs text-[#CFD6D2]">IMPERSONATION DETECTION</div>
            <h3 className="font-display text-lg font-medium text-[#E8E9E4]">
              Punycode &amp; lookalike signals
            </h3>
            <p className="text-xs leading-relaxed text-[#A1A59D]">
              Surfaces IDN homographs, nested brand subdomains, and mismatched corporate identities.
            </p>
          </div>
        </div>

        {/* Row 3: Correlation & Scoring Open Split */}
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          <div className="space-y-2 border-l-2 border-[#C8D76A] pl-5">
            <div className="font-mono-tabular text-xs text-[#C8D76A]">
              EVIDENCE CORRELATION &amp; ATTACK CHAIN RECONSTRUCTION
            </div>
            <h3 className="font-display text-xl font-medium text-[#E8E9E4]">
              PostgreSQL-backed indicator graph across heterogeneous submissions
            </h3>
            <p className="text-sm text-[#A1A59D]">
              Normalizes URLs, domains, phones, emails, hashes, and payment URIs into typed edges (
              <span className="font-mono-tabular text-[#CFD6D2]">CONTAINS_LINK</span>,{' '}
              <span className="font-mono-tabular text-[#CFD6D2]">IMPERSONATES</span>,{' '}
              <span className="font-mono-tabular text-[#CFD6D2]">REQUESTS_PAYMENT</span>) while
              distinguishing confirmed extractions from inferred links.
            </p>
          </div>

          <div className="space-y-2 border-l-2 border-[#7896AE] pl-5">
            <div className="font-mono-tabular text-xs text-[#7896AE]">
              EXPLAINABLE RISK ASSESSMENT
            </div>
            <h3 className="font-display text-xl font-medium text-[#E8E9E4]">
              Separate Risk Severity from Analytical Confidence
            </h3>
            <p className="text-sm text-[#A1A59D]">
              Evaluates six transparent scoring dimensions and surfaces missing checks explicitly so
              investigators never confuse an unavailable provider with a safe target.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SignatureChainSection() {
  const [activeNode, setActiveNode] = useState(CHAIN_NODES[0]);
  const prefersReduced = useReducedMotion();

  return (
    <section
      id="intelligence-chain"
      className="relative border-b border-[#343832] tg-studio-alt py-20 lg:py-28"
    >
      <div className="mx-auto max-w-[1360px] px-5 lg:px-8">
        <div className="max-w-3xl border-b border-[#343832] pb-8">
          <TechnicalLabel tone="silver">06 · ATTACK CHAIN RECONSTRUCTION</TechnicalLabel>
          <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E9E4] sm:text-4xl lg:text-[42px]">
            See the connections others miss.
          </h2>
          <p className="mt-3 text-base text-[#A1A59D]">
            Select or hover over any node in the reconstructed sequence to inspect evidence
            provenance, relationship type, and analytical confidence.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8 overflow-x-auto border-t border-b border-[#343832] bg-[#171916] py-3">
            <svg
              viewBox="0 0 840 280"
              className="w-full min-w-[640px] h-auto"
              role="img"
              aria-label="Interactive Attack Chain Reconstruction Network"
            >
              <defs>
                <marker id="sig-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                  <path d="M0,0 L7,3.5 L0,7 Z" fill="#CFD6D2" />
                </marker>
              </defs>

              {[
                { x1: 195, y1: 145, x2: 230, y2: 80, dashed: false },
                { x1: 195, y1: 145, x2: 230, y2: 220, dashed: false },
                { x1: 395, y1: 80, x2: 440, y2: 145, dashed: false },
                { x1: 395, y1: 220, x2: 440, y2: 145, dashed: false },
                { x1: 605, y1: 145, x2: 650, y2: 80, dashed: false },
                { x1: 605, y1: 145, x2: 650, y2: 220, dashed: true },
              ].map((edge, idx) => (
                <motion.line
                  key={idx}
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke={edge.dashed ? '#D4A05C' : '#C8D76A'}
                  strokeWidth="1.5"
                  strokeDasharray={edge.dashed ? '5 4' : undefined}
                  markerEnd="url(#sig-arrow)"
                  initial={prefersReduced ? false : { pathLength: 0, opacity: 0.3 }}
                  whileInView={{ pathLength: 1, opacity: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.5, delay: idx * 0.08 }}
                />
              ))}

              {CHAIN_NODES.map((node) => {
                const selected = activeNode.id === node.id;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onMouseEnter={() => setActiveNode(node)}
                    onClick={() => setActiveNode(node)}
                    className="cursor-pointer"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveNode(node);
                      }
                    }}
                  >
                    <rect
                      width="165"
                      height="54"
                      rx="2"
                      fill={selected ? '#20231F' : '#101110'}
                      stroke={selected ? '#CFD6D2' : node.color}
                      strokeWidth={selected ? 2 : 1.1}
                    />
                    <text
                      x="10"
                      y="18"
                      fill={node.color}
                      fontSize="8.5"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {node.type}
                    </text>
                    <text
                      x="10"
                      y="37"
                      fill="#E8E9E4"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="Syne, sans-serif"
                    >
                      {node.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Adjacent Unboxed Annotation Column */}
          <div className="lg:col-span-4 lg:border-l lg:border-[#343832] lg:pl-8 flex flex-col justify-between space-y-6">
            <div>
              <div className="font-mono-tabular text-xs" style={{ color: activeNode.color }}>
                {activeNode.type}
              </div>
              <h3 className="mt-2 font-display text-xl font-semibold text-[#E8E9E4]">
                {activeNode.label}
              </h3>
              <div className="mt-2 font-mono-tabular text-xs text-[#CFD6D2]">
                {activeNode.provenance} · CONFIDENCE {activeNode.confidence}
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#A1A59D]">{activeNode.detail}</p>
            </div>

            <div className="border-t border-[#343832] pt-4 font-mono-tabular text-[11px] text-[#737970]">
              NOTE: INFERRED ASSOCIATIONS REQUIRE CORROBORATING EVIDENCE BEFORE ATTRIBUTION.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SecurityAndCtaSection({ onLaunchApp }) {
  return (
    <>
      <section className="relative border-b border-[#343832] overflow-hidden py-20 lg:py-28">
        <CyberTopographyBackdrop variant="studio" />

        <div className="relative z-10 mx-auto max-w-[1360px] px-5 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <TechnicalLabel tone="silver">07 · SECURITY AND TRANSPARENCY</TechnicalLabel>
              <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E9E4] sm:text-4xl">
                Security should explain itself.
              </h2>
              <p className="mt-4 text-base text-[#A1A59D]">
                A suspicious signal is not automatically proof of an attack. TRUSTGAP separates
                verified technical facts from inferred associations and explicitly reports
                unavailable checks.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 divide-y sm:grid-cols-2 sm:gap-x-8 border-t border-[#343832]">
              {[
                {
                  title: 'Evidence Provenance',
                  body: 'Every artifact and indicator records whether it is user-provided, technically verified, or inferred.',
                },
                {
                  title: 'Confidence Levels',
                  body: 'Risk severity and analytical confidence are scored independently to make uncertainty visible.',
                },
                {
                  title: 'Data Privacy & Isolation',
                  body: 'Investigations are strictly scoped to the owning account with no cross-user leakage.',
                },
                {
                  title: 'Secure Processing',
                  body: 'URL fetches enforce SSRF IP blocking, DNS pinning, magic-byte file verification, and zero remote JS execution.',
                },
                {
                  title: 'Source Attribution',
                  body: 'External adapters record provider names, live vs. cached status, and retrieval timestamps.',
                },
                {
                  title: 'Investigation History',
                  body: 'Chronological timelines and audit logs preserve how conclusions were reached.',
                },
              ].map((item) => (
                <div key={item.title} className="py-5 border-l-2 border-l-transparent hover:border-l-[#C8D76A] pl-3 transition-colors">
                  <h3 className="font-display text-sm font-semibold text-[#CFD6D2]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A1A59D]">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="tg-studio-alt py-20 lg:py-28">
        <div className="mx-auto max-w-[1360px] px-5 lg:px-8">
          <div className="border-t border-b border-[#343832] py-14 lg:flex lg:items-center lg:justify-between lg:gap-12">
            <div className="max-w-2xl">
              <TechnicalLabel tone="silver">08 · BEGIN INVESTIGATION</TechnicalLabel>
              <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E9E4] sm:text-4xl [text-wrap:balance]">
                Don&apos;t just recognise the warning. Understand the attack.
              </h2>
              <p className="mt-3 text-base text-[#A1A59D]">
                Investigate the evidence. Connect the signals. Make informed decisions.
              </p>
            </div>
            <div className="mt-6 lg:mt-0 shrink-0">
              <TgButton variant="primary" size="lg" glyph="->" onClick={onLaunchApp}>
                Launch TRUSTGAP
              </TgButton>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#343832] bg-[#101110] px-5 py-8 lg:px-8">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 text-xs text-[#737970]">
          <span className="font-display font-semibold tracking-wider text-[#CFD6D2]">TRUSTGAP</span>
          <span>Digital Forensics &amp; Social-Engineering Investigation Platform</span>
        </div>
      </footer>
    </>
  );
}
