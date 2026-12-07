import { useState } from 'react';
import { Menu } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingNavbar } from './components/landing/LandingNavbar';
import { LandingPage } from './pages/LandingPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { ForensicSidebar } from './components/ForensicSidebar';
import { AuthPanel } from './components/AuthPanel';
import { EvidenceIntakePanel } from './components/EvidenceIntakePanel';
import { OverviewPage } from './pages/OverviewPage';
import { InvestigationWorkspace } from './pages/InvestigationWorkspace';
import { ThreatIntelPage } from './pages/ThreatIntelPage';
import { EvidenceLibraryPage } from './pages/EvidenceLibraryPage';
import { ReportsPage } from './pages/ReportsPage';
import { EmbedStudioPage } from './pages/EmbedStudioPage';
import { TechnicalLabel, TgButton } from './components/ui';

const VIEW_TITLES = {
  overview: 'Overview',
  intake: 'New Investigation',
  cases: 'Investigations',
  intel: 'Threat Intelligence',
  evidence: 'Evidence Library',
  reports: 'Reports',
  embed: 'Embed Widget',
  settings: 'Settings & Authentication',
};

function WorkspaceShell({ initialView = 'overview', onBackToLanding }) {
  const { user, backendStatus, sandboxMode, logout } = useAuth();
  const [activeView, setActiveView] = useState(initialView);
  const [focusedCaseId, setFocusedCaseId] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const openCase = (caseId) => {
    setFocusedCaseId(caseId);
    setActiveView('cases');
  };

  return (
    <div className="flex min-h-screen bg-[#101110] text-[#E8E9E4] pb-16 lg:pb-0">
      <ForensicSidebar
        activeView={activeView}
        onNavigate={setActiveView}
        onBackToLanding={onBackToLanding}
        user={user}
        backendStatus={backendStatus}
        sandboxMode={sandboxMode}
        onLogout={logout}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-[#343832] bg-[#171916] px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-[3px] border border-[#343832] p-1.5 text-[#A1A59D] hover:text-[#E8E9E4] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <TechnicalLabel>DIGITAL FORENSICS WORKSPACE</TechnicalLabel>
              <h1 className="font-display text-sm font-semibold text-[#E8E9E4] truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <TgButton
              variant="primary"
              size="sm"
              glyph="->"
              onClick={() => setActiveView('intake')}
            >
              New Investigation
            </TgButton>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-6">
          {activeView === 'overview' && (
            <OverviewPage
              onOpenCase={openCase}
              onNewInvestigation={() => setActiveView('intake')}
              onOpenSettings={() => setActiveView('settings')}
            />
          )}

          {activeView === 'intake' && (
            <div className="mx-auto max-w-3xl">
              <EvidenceIntakePanel
                onOpenSettings={() => setActiveView('settings')}
                onAnalysisFinished={() => setActiveView('cases')}
              />
            </div>
          )}

          {activeView === 'cases' && (
            <InvestigationWorkspace
              initialCaseId={focusedCaseId}
              onOpenSettings={() => setActiveView('settings')}
            />
          )}

          {activeView === 'intel' && <ThreatIntelPage />}

          {activeView === 'evidence' && (
            <EvidenceLibraryPage
              onOpenCase={openCase}
              onOpenSettings={() => setActiveView('settings')}
            />
          )}

          {activeView === 'reports' && (
            <ReportsPage
              onOpenCase={openCase}
              onOpenSettings={() => setActiveView('settings')}
            />
          )}

          {activeView === 'embed' && <EmbedStudioPage />}

          {activeView === 'settings' && <AuthPanel />}
        </main>
      </div>
    </div>
  );
}

function TrustgapRouter() {
  const [route, setRoute] = useState('landing'); // 'landing' | 'docs' | 'app'
  const [appInitialView, setAppInitialView] = useState('overview');

  const launchApp = (view = 'overview') => {
    setAppInitialView(view);
    setRoute('app');
    window.scrollTo({ top: 0 });
  };

  if (route === 'app') {
    return (
      <WorkspaceShell
        key={appInitialView}
        initialView={appInitialView}
        onBackToLanding={() => {
          setRoute('landing');
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#101110] text-[#E8E9E4]">
      <LandingNavbar
        activeRoute={route}
        onLaunchApp={() => launchApp('overview')}
        onOpenAuth={() => launchApp('settings')}
        onNavigateDocs={() => {
          setRoute('docs');
          window.scrollTo({ top: 0 });
        }}
        onBackHome={() => {
          setRoute('landing');
          window.scrollTo({ top: 0 });
        }}
      />
      {route === 'landing' ? (
        <LandingPage onLaunchApp={() => launchApp('overview')} />
      ) : (
        <DocumentationPage onLaunchApp={() => launchApp('overview')} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <TrustgapRouter />
    </AuthProvider>
  );
}
