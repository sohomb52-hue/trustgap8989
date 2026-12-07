import { CyberTopographyBackdrop } from '../components/CyberTopographyBackdrop';
import { AsciiSchematic, TechnicalLabel, TgButton } from '../components/ui';

export function DocumentationPage({ onLaunchApp }) {
  return (
    <main className="relative overflow-hidden py-14 lg:py-20 text-[#E8E9E4]">
      <CyberTopographyBackdrop variant="studio" />

      <div className="relative z-10 mx-auto max-w-[1160px] px-5 lg:px-8 space-y-12">
        <div className="border-b border-[#343832] pb-8">
          <TechnicalLabel tone="silver">TECHNICAL DOCUMENTATION</TechnicalLabel>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#E8E9E4] sm:text-4xl">
            TRUSTGAP Architecture, API &amp; Security Policy
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A1A59D]">
            Reference guide for integrating with the Rust Axum REST API, SSRF validation rules,
            provider provenance states, and the standalone @trustgap/embed package.
          </p>
        </div>

        <AsciiSchematic
          caption="END-TO-END RUST PROCESSING PIPELINE"
          lines={[
            { text: '┌─ REACT JS CLIENT ─▶ AXUM CSRF + ARGON2ID ─▶ SSRF / MAGIC-BYTE GUARD ─┐', toneClass: 'text-[#CFD6D2]' },
            { text: '│                                                                        │', toneClass: 'text-[#343832]' },
            { text: '└─▶ TOKIO QUEUE ─▶ DNS/RDAP/TLS + RULES + GEMINI ─▶ POSTGRES GRAPH + PDF ┘', toneClass: 'text-[#C8D76A]' },
          ]}
        />

        <section className="grid grid-cols-1 divide-y md:divide-y-0 md:divide-x divide-[#343832] border-t border-b border-[#343832] md:grid-cols-2">
          <div className="py-8 md:pr-10">
            <TechnicalLabel tone="citron">ENDPOINTS</TechnicalLabel>
            <h2 className="mt-1 font-display text-lg font-semibold text-[#CFD6D2]">
              REST API v1 Surface
            </h2>
            <ul className="mt-4 space-y-2.5 font-mono-tabular text-xs text-[#A1A59D]">
              <li>POST /api/v1/auth/register · /login · /logout</li>
              <li>GET  /api/v1/overview</li>
              <li>GET  /api/v1/investigations · POST /investigations</li>
              <li>POST /api/v1/analyze/url · /message · /file · /qr</li>
              <li>GET  /api/v1/analysis/:id · /status</li>
              <li>GET  /api/v1/investigations/:id/graph · /timeline</li>
              <li>GET  /api/v1/evidence · GET /api/v1/reports</li>
              <li>POST /api/v1/investigations/:id/report (JSON / PDF)</li>
            </ul>
          </div>

          <div className="py-8 md:pl-10">
            <TechnicalLabel tone="silver">HARDENING POLICY</TechnicalLabel>
            <h2 className="mt-1 font-display text-lg font-semibold text-[#CFD6D2]">
              SSRF &amp; Evidence Isolation
            </h2>
            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#A1A59D]">
              <li className="border-l-2 border-[#C8D76A] pl-3">
                Allows strictly HTTP/HTTPS without embedded credentials.
              </li>
              <li className="border-l-2 border-[#343832] pl-3">
                Resolves DNS upfront and blocks loopback, RFC1918, CGNAT, and metadata IPs.
              </li>
              <li className="border-l-2 border-[#343832] pl-3">
                Pins resolved socket addresses on Reqwest to mitigate DNS rebinding.
              </li>
              <li className="border-l-2 border-[#343832] pl-3">
                Enforces magic-byte MIME validation and SHA-256 hashing on uploaded files.
              </li>
              <li className="border-l-2 border-[#7896AE] pl-3">
                Scopes every investigation, evidence item, and report by owner_id.
              </li>
            </ul>
          </div>
        </section>

        <div className="border-b border-[#343832] pb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#E8E9E4]">
              Ready to inspect an investigation?
            </h3>
            <p className="mt-1 text-xs text-[#A1A59D]">
              Open the live workspace to submit artifacts or examine the Sandbox Inspection Dataset.
            </p>
          </div>
          <TgButton variant="primary" glyph="->" onClick={onLaunchApp}>
            Open Workspace
          </TgButton>
        </div>
      </div>
    </main>
  );
}
