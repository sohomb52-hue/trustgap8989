import { useCallback, useState } from 'react';
import { Menu } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CyberTopographyBackdrop } from './components/CyberTopographyBackdrop';
import { LandingNavbar } from './components/landing/LandingNavbar';
import { SiteFooter } from './components/landing/SiteFooter';
import { OpeningGlobePage } from './pages/OpeningGlobePage';
import { LandingPage } from './pages/LandingPage';
import { CasesIndexPage, CaseStudyDetailPage } from './pages/CaseStudiesPages';
import { CapabilitiesPage, AboutArchitecturePage } from './pages/CapabilitiesAndAboutPages';
import { DocumentationPage } from './pages/DocumentationPage';
import { InvestigationBriefPage } from './pages/InvestigationBriefPage';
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
import { CASE_DOSSIERS } from './services/caseDossiersData';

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

function WorkspaceShell({ initialView = 'overview', initialCaseId = null, onBackToLanding }) {
  const { user, backendStatus, sandboxMode, logout } = useAuth();
  const [activeView, setActiveView] = useState(initialView);
  const [focusedCaseId, setFocusedCaseId] = useState(initialCaseId);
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
              className="tg-chamfer-btn border border-[#343832] bg-[#101110] p-1.5 text-[#A1A59D] hover:text-[#E8E9E4] lg:hidden cursor-pointer"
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

        <main className="relative flex-1 overflow-hidden p-5 lg:p-6">
          <CyberTopographyBackdrop variant="studio" />

          <div className="relative z-10">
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
          </div>
        </main>
      </div>
    </div>
  );
}

function TrustgapRouter() {
  const { setSandboxMode } = useAuth();
  const [route, setRoute] = useState('gate'); // 'gate' | 'home' | 'cases' | 'case-detail' | 'capabilities' | 'about' | 'docs' | 'brief' | 'app'
  const [activeCaseSlug, setActiveCaseSlug] = useState(CASE_DOSSIERS[0].slug);
  const [appInitialView, setAppInitialView] = useState('overview');
  const [appInitialCaseId, setAppInitialCaseId] = useState(null);

  const navigatePublic = useCallback((nextRoute) => {
    setRoute(nextRoute);
    window.scrollTo({ top: 0 });
  }, []);

  const handleEnterSite = useCallback(() => {
    setRoute('home');
    window.scrollTo({ top: 0 });
  }, []);

  const openCaseStudy = (slug) => {
    setActiveCaseSlug(slug);
    setRoute('case-detail');
    window.scrollTo({ top: 0 });
  };

  const launchApp = (view = 'overview', caseId = null) => {
    setAppInitialView(view);
    setAppInitialCaseId(caseId);
    setRoute('app');
    window.scrollTo({ top: 0 });
  };

  const launchCaseInWorkspace = (sandboxCaseId) => {
    setSandboxMode(true);
    launchApp('cases', sandboxCaseId);
  };

  if (route === 'gate') {
    return <OpeningGlobePage onEnter={handleEnterSite} />;
  }

  if (route === 'app') {
    return (
      <WorkspaceShell
        key={`${appInitialView}:${appInitialCaseId || 'default'}`}
        initialView={appInitialView}
        initialCaseId={appInitialCaseId}
        onBackToLanding={() => navigatePublic('home')}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#101110] text-[#E8E9E4]">
      <LandingNavbar
        activeRoute={route}
        onNavigate={navigatePublic}
        onLaunchApp={() => launchApp('overview')}
        onOpenAuth={() => launchApp('settings')}
      />

      <div className="flex-1">
        {route === 'home' && (
          <LandingPage
            onLaunchApp={launchApp}
            onNavigate={navigatePublic}
            onOpenCaseStudy={openCaseStudy}
            onLaunchCaseWorkspace={launchCaseInWorkspace}
          />
        )}

        {route === 'cases' && (
          <CasesIndexPage
            onOpenCaseStudy={openCaseStudy}
            onLaunchCaseWorkspace={launchCaseInWorkspace}
          />
        )}

        {route === 'case-detail' && (
          <CaseStudyDetailPage
            key={activeCaseSlug}
            slug={activeCaseSlug}
            onBackToCases={() => navigatePublic('cases')}
            onSelectCaseStudy={openCaseStudy}
            onLaunchCaseWorkspace={launchCaseInWorkspace}
          />
        )}

        {route === 'capabilities' && (
          <CapabilitiesPage
            onLaunchApp={launchApp}
            onOpenBrief={() => navigatePublic('brief')}
          />
        )}

        {route === 'about' && (
          <AboutArchitecturePage
            onLaunchApp={launchApp}
            onNavigateDocs={() => navigatePublic('docs')}
          />
        )}

        {route === 'docs' && (
          <DocumentationPage onLaunchApp={() => launchApp('overview')} />
        )}

        {route === 'brief' && (
          <InvestigationBriefPage onLaunchWorkspace={launchApp} />
        )}
      </div>

      <SiteFooter onNavigate={navigatePublic} onLaunchApp={launchApp} />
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
