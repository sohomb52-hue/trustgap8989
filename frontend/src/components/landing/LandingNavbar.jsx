import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { TgButton } from '../ui';

const NAV_ITEMS = [
  { id: 'cases', label: 'Cases' },
  { id: 'capabilities', label: 'Capabilities' },
  { id: 'about', label: 'About' },
  { id: 'docs', label: 'Docs' },
  { id: 'brief', label: 'Brief' },
];

export function LandingNavbar({
  activeRoute,
  onNavigate,
  onLaunchApp,
  onOpenAuth,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (routeId) => {
    setMobileOpen(false);
    onNavigate(routeId);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#343832] bg-[#101110]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-6 px-5 py-3.5 lg:px-8">
        {/* Zone 1: Wordmark */}
        <button
          type="button"
          onClick={() => go('home')}
          className="font-display text-base font-bold tracking-[0.06em] text-[#CFD6D2] hover:text-[#C8D76A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          TRUSTGAP
        </button>

        {/* Zone 2: Concise Multi-Page Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm text-[#A1A59D]" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeRoute === item.id ||
              (item.id === 'cases' && activeRoute === 'case-detail');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#C8D76A] font-medium'
                    : 'hover:text-[#CFD6D2]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Sign in + Primary Split CTA */}
        <div className="hidden md:flex items-center gap-5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenAuth();
            }}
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

      {/* Responsive Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#343832] bg-[#171916] px-5 py-4 md:hidden">
          <div className="flex flex-col space-y-2.5 text-sm text-[#E8E9E4]">
            <button
              type="button"
              onClick={() => go('home')}
              className={`py-1.5 text-left ${
                activeRoute === 'home' ? 'text-[#C8D76A] font-medium' : 'text-[#A1A59D]'
              }`}
            >
              Home
            </button>
            {NAV_ITEMS.map((item) => {
              const isActive =
                activeRoute === item.id ||
                (item.id === 'cases' && activeRoute === 'case-detail');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(item.id)}
                  className={`py-1.5 text-left ${
                    isActive ? 'text-[#C8D76A] font-medium' : 'text-[#A1A59D] hover:text-[#CFD6D2]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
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
                Launch Workspace
              </TgButton>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
