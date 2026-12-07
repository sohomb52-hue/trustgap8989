import { TechnicalLabel } from '../ui';

export function SiteFooter({ onNavigate, onLaunchApp }) {
  return (
    <footer className="border-t border-[#343832] bg-[#101110] px-5 py-12 lg:px-8">
      <div className="mx-auto max-w-[1360px] space-y-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <div className="font-display text-lg font-bold tracking-[0.06em] text-[#CFD6D2]">
              TRUSTGAP
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[#A1A59D]">
              Digital forensics and social-engineering investigation platform built in Rust and
              React. Reconstructs connected attack chains across URLs, messages, emails, and QR
              artifacts with strict provenance transparency.
            </p>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <TechnicalLabel>PUBLIC NAVIGATION</TechnicalLabel>
            <div className="grid grid-cols-2 gap-2 text-xs text-[#A1A59D]">
              {[
                { id: 'home', label: 'Home' },
                { id: 'cases', label: 'Case Dossiers' },
                { id: 'capabilities', label: 'Capabilities' },
                { id: 'about', label: 'About & Security' },
                { id: 'docs', label: 'Documentation' },
                { id: 'brief', label: 'Investigation Brief' },
              ].map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => onNavigate(link.id)}
                  className="text-left hover:text-[#C8D76A] transition-colors cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <TechnicalLabel>PLATFORM CONSOLE</TechnicalLabel>
            <div className="flex flex-col items-start gap-2 text-xs text-[#A1A59D]">
              <button
                type="button"
                onClick={() => onLaunchApp('overview')}
                className="hover:text-[#C8D76A] transition-colors cursor-pointer"
              >
                Overview Dashboard -&gt;
              </button>
              <button
                type="button"
                onClick={() => onLaunchApp('intake')}
                className="hover:text-[#C8D76A] transition-colors cursor-pointer"
              >
                New Evidence Intake -&gt;
              </button>
              <button
                type="button"
                onClick={() => onLaunchApp('embed')}
                className="hover:text-[#C8D76A] transition-colors cursor-pointer"
              >
                @trustgap/embed Studio -&gt;
              </button>
              <button
                type="button"
                onClick={() => onNavigate('gate')}
                className="hover:text-[#CFD6D2] transition-colors cursor-pointer"
              >
                9,000-Particle Globe Gate -&gt;
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-[#343832] pt-6 flex flex-wrap items-center justify-between gap-4 font-mono-tabular text-[11px] text-[#737970]">
          <span>TRUSTGAP · RUST AXUM + POSTGRESQL + REACT</span>
          <span>PROVENANCE-FIRST · ZERO FABRICATED FINDINGS</span>
        </div>
      </div>
    </footer>
  );
}
