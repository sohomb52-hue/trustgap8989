import { AsciiSchematic, TechnicalLabel, TgButton, TgFrame } from '../components/ui';

export function DocumentationPage({ onLaunchApp }) {
  return (
    <main className="mx-auto max-w-[1100px] px-5 py-12 lg:px-8 space-y-10">
      <div className="border-b border-[#343832] pb-8">
        <TechnicalLabel tone="silver">TECHNICAL DOCUMENTATION</TechnicalLabel>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[#E8E9E4]">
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

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <TgFrame className="p-6">
          <h2 className="font-display text-base font-semibold text-[#CFD6D2]">
            REST API v1 Surface
          </h2>
          <ul className="mt-3 space-y-2 font-mono-tabular text-xs text-[#A1A59D]">
            <li>POST /api/v1/auth/register · /login · /logout</li>
            <li>GET  /api/v1/overview</li>
            <li>GET  /api/v1/investigations · POST /investigations</li>
            <li>POST /api/v1/analyze/url · /message · /file · /qr</li>
            <li>GET  /api/v1/analysis/:id · /status</li>
            <li>GET  /api/v1/investigations/:id/graph · /timeline</li>
            <li>GET  /api/v1/evidence · GET /api/v1/reports</li>
            <li>POST /api/v1/investigations/:id/report (JSON / PDF)</li>
          </ul>
        </TgFrame>

        <TgFrame className="p-6">
          <h2 className="font-display text-base font-semibold text-[#CFD6D2]">
            SSRF &amp; Evidence Isolation
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#A1A59D]">
            <li>• Allows strictly HTTP/HTTPS without embedded credentials.</li>
            <li>• Resolves DNS upfront and blocks loopback, RFC1918, CGNAT, and metadata IPs.</li>
            <li>• Pins resolved socket addresses on Reqwest to mitigate DNS rebinding.</li>
            <li>• Enforces magic-byte MIME validation and SHA-256 hashing on uploaded files.</li>
            <li>• Scopes every investigation, evidence item, and report by owner_id.</li>
          </ul>
        </TgFrame>
      </section>

      <TgFrame className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[#E8E9E4]">
            Ready to inspect an investigation?
          </h3>
          <p className="mt-1 text-xs text-[#A1A59D]">
            Open the live workspace to submit artifacts or examine the Sandbox Inspection Dataset.
          </p>
        </div>
        <TgButton variant="primary" glyph="->" onClick={onLaunchApp}>
          Open Workspace
        </TgButton>
      </TgFrame>
    </main>
  );
}
