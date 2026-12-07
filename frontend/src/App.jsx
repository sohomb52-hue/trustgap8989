import { useState } from 'react';
import { Menu } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ForensicSidebar } from './components/ForensicSidebar';
import { AuthPanel } from './components/AuthPanel';
import { EvidenceIntakePanel } from './components/EvidenceIntakePanel';
import { InvestigationWorkspace } from './pages/InvestigationWorkspace';
import { ThreatIntelPage } from './pages/ThreatIntelPage';
import { EmbedStudioPage } from './pages/EmbedStudioPage';

const VIEW_TITLES = {
  cases: 'Investigations',
  intake: 'Submit Evidence',
  intel: 'Threat Intelligence',
  embed: 'Embed Widget',
  settings: 'Connection & Authentication',
};

function ConsoleShell() {
  const { user, backendStatus, sandboxMode, logout } = useAuth();
  const [activeView, setActiveView] = useState('cases');
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#0B1120] text-slate-100">
      <ForensicSidebar
        activeView={activeView}
        onNavigate={setActiveView}
        user={user}
        backendStatus={backendStatus}
        sandboxMode={sandboxMode}
        onLogout={logout}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-slate-800 bg-[#0F172A] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-base font-semibold text-white whitespace-nowrap">
              TRUSTGAP / {VIEW_TITLES[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('intake')}
              className="rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
            >
              Submit Evidence
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-6">
          {activeView === 'cases' && <InvestigationWorkspace />}
          {activeView === 'intake' && (
            <div className="mx-auto max-w-3xl">
              <EvidenceIntakePanel
                onAnalysisFinished={() => setActiveView('cases')}
              />
            </div>
          )}
          {activeView === 'intel' && <ThreatIntelPage />}
          {activeView === 'embed' && <EmbedStudioPage />}
          {activeView === 'settings' && <AuthPanel />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ConsoleShell />
    </AuthProvider>
  );
}
