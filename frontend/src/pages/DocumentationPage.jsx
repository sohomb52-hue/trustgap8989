import { TechnicalLabel, TgButton } from '../components/ui';

export function DocumentationPage({ onLaunchApp }) {
  return (
    <main className="mx-auto max-w-[1100px] px-5 py-12 lg:px-8 space-y-10">
      <div className="border-b border-[#343832] pb-8">
        <TechnicalLabel>TECHNICAL DOCUMENTATION</TechnicalLabel>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[#E8E9E4]">
          TRUSTGAP Architecture, API &amp; Security Policy
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A1A59D]">
          Reference guide for integrating with the Rust Axum REST API, SSRF validation rules,
          provider provenance states, and the standalone @trustgap/embed package.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="border border-[#343832] bg-[#171916] p-6">
          <h2 className="font-display text-base font-semibold text-[#E8E9E4]">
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
        </div>

        <div className="border border-[#343832] bg-[#171916] p-6">
          <h2 className="font-display text-base font-semibold text-[#E8E9E4]">
            SSRF &amp; Evidence Isolation
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#A1A59D]">
            <li>• Allows strictly HTTP/HTTPS without embedded credentials.</li>
            <li>• Resolves DNS upfront and blocks loopback, RFC1918, CGNAT, and metadata IPs.</li>
            <li>• Pins resolved socket addresses across up to 5 redirect hops.</li>
            <li>• Verifies uploads via magic-byte signatures, never file extensions alone.</li>
          </ul>
        </div>
      </section>

      <div className="border border-[#343832] bg-[#171916] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[#E8E9E4]">
            Ready to inspect an artifact?
          </h3>
          <p className="mt-1 text-xs text-[#A1A59D]">
            Launch the Investigation Workspace or inspect the Embed Widget Studio.
          </p>
        </div>
        <TgButton variant="primary" onClick={onLaunchApp}>
          Launch Investigator
        </TgButton>
      </div>
    </main>
  );
}
