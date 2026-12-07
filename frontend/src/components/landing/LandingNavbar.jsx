import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { TgButton } from '../ui';

export function LandingNavbar({ onLaunchApp, onOpenAuth, onNavigateDocs, activeRoute, onBackHome }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const jumpTo = (id) => {
    setMobileOpen(false);
    if (activeRoute !== 'landing') {
      onBackHome();
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#343832] bg-[#101110]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-5 py-3.5 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onBackHome();
          }}
          className="font-display text-base font-bold tracking-[0.06em] text-[#CFD6D2] hover:text-[#C8D76A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          TRUSTGAP
        </button>

        {/* Zone 2: 4 concise single-line text links */}
        <nav className="hidden md:flex items-center gap-7 text-sm text-[#A1A59D]" aria-label="Primary">
          <button
            type="button"
            onClick={() => jumpTo('platform')}
            className="hover:text-[#CFD6D2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Platform
          </button>
          <button
            type="button"
            onClick={() => jumpTo('investigations-narrative')}
            className="hover:text-[#CFD6D2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Investigations
          </button>
          <button
            type="button"
            onClick={() => jumpTo('intelligence-chain')}
            className="hover:text-[#CFD6D2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Intelligence
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigateDocs();
            }}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeRoute === 'docs' ? 'text-[#C8D76A]' : 'hover:text-[#CFD6D2]'
            }`}
          >
            Documentation
          </button>
        </nav>

        {/* Zone 3: Sign in + Primary Split CTA */}
        <div className="hidden md:flex items-center gap-5 shrink-0">
          <button
            type="button"
            onClick={onOpenAuth}
            className="text-sm text-[#A1A59D] hover:text-[#CFD6D2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign in
          </button>
          <TgButton variant="primary" size="sm" glyph="->" onClick={onLaunchApp}>
            Launch Investigator
          </TgButton>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="tg-chamfer-btn border border-[#343832] bg-[#171916] p-2 text-[#CFD6D2] md:hidden cursor-pointer"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Purpose-designed Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#343832] bg-[#171916] px-5 py-4 md:hidden">
          <div className="flex flex-col space-y-3 text-sm text-[#E8E9E4]">
            <button
              type="button"
              onClick={() => jumpTo('platform')}
              className="py-1.5 text-left text-[#A1A59D] hover:text-[#CFD6D2]"
            >
              Platform
            </button>
            <button
              type="button"
              onClick={() => jumpTo('investigations-narrative')}
              className="py-1.5 text-left text-[#A1A59D] hover:text-[#CFD6D2]"
            >
              Investigations
            </button>
            <button
              type="button"
              onClick={() => jumpTo('intelligence-chain')}
              className="py-1.5 text-left text-[#A1A59D] hover:text-[#CFD6D2]"
            >
              Intelligence
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigateDocs();
              }}
              className="py-1.5 text-left text-[#A1A59D] hover:text-[#CFD6D2]"
            >
              Documentation
            </button>
            <div className="flex items-center gap-3 border-t border-[#343832] pt-3">
              <TgButton
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth();
                }}
              >
                Sign in
              </TgButton>
              <TgButton
                variant="primary"
                size="sm"
                glyph="->"
                className="flex-1"
                onClick={() => {
                  setMobileOpen(false);
                  onLaunchApp();
                }}
              >
                Launch Investigator
              </TgButton>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
