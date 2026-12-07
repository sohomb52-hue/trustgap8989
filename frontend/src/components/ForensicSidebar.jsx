import {
  ArrowLeft,
  Code2,
  Database,
  FileText,
  FolderSearch,
  LayoutGrid,
  LogOut,
  PlusSquare,
  Search,
  Settings,
  X,
} from 'lucide-react';

const PRIMARY_NAV = [
  { id: 'overview', label: 'Overview', Icon: LayoutGrid },
  { id: 'intake', label: 'New Investigation', Icon: PlusSquare },
  { id: 'cases', label: 'Investigations', Icon: FolderSearch },
  { id: 'intel', label: 'Threat Intelligence', Icon: Search },
  { id: 'evidence', label: 'Evidence Library', Icon: Database },
  { id: 'reports', label: 'Reports', Icon: FileText },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

const MOBILE_BAR_ITEMS = [
  { id: 'overview', label: 'Overview', Icon: LayoutGrid },
  { id: 'intake', label: 'New', Icon: PlusSquare },
  { id: 'cases', label: 'Cases', Icon: FolderSearch },
  { id: 'evidence', label: 'Evidence', Icon: Database },
  { id: 'reports', label: 'Reports', Icon: FileText },
];

export function ForensicSidebar({
  activeView,
  onNavigate,
  onBackToLanding,
  user,
  backendStatus,
  sandboxMode,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const sidebarBody = (
    <div className="flex h-full w-60 flex-col border-r border-[#343832] bg-[#171916] text-[#E8E9E4]">
      <div className="flex items-center justify-between border-b border-[#343832] px-5 py-4">
        <button
          type="button"
          onClick={onBackToLanding}
          className="font-display text-base font-bold tracking-[0.06em] text-[#CFD6D2] hover:text-[#C8D76A] transition-colors cursor-pointer whitespace-nowrap"
        >
          TRUSTGAP
        </button>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="tg-chamfer-btn p-1 text-[#A1A59D] hover:text-[#CFD6D2] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-0.5 px-3 py-4 overflow-y-auto" aria-label="Workspace navigation">
        <div className="px-2.5 pb-2 font-mono-tabular text-[10px] tracking-[0.08em] text-[#737970]">
          WORKSPACE
        </div>
        {PRIMARY_NAV.map(({ id, label, Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onNavigate(id);
                if (onCloseMobile) onCloseMobile();
              }}
              className={`flex w-full items-center gap-2.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'tg-chamfer-btn bg-[#20231F] text-[#C8D76A] border border-[#CFD6D2]/40'
                  : 'text-[#A1A59D] border border-transparent hover:bg-[#20231F]/60 hover:text-[#CFD6D2]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}

        <div className="px-2.5 pt-5 pb-2 font-mono-tabular text-[10px] tracking-[0.08em] text-[#737970]">
          INTEGRATION
        </div>
        <button
          type="button"
          onClick={() => {
            onNavigate('embed');
            if (onCloseMobile) onCloseMobile();
          }}
          className={`flex w-full items-center gap-2.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeView === 'embed'
              ? 'tg-chamfer-btn bg-[#20231F] text-[#C8D76A] border border-[#CFD6D2]/40'
              : 'text-[#A1A59D] border border-transparent hover:bg-[#20231F]/60 hover:text-[#CFD6D2]'
          }`}
        >
          <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Embed Widget</span>
        </button>
      </nav>

      <div className="border-t border-[#343832] px-4 py-3.5 text-xs space-y-2.5">
        <button
          type="button"
          onClick={() => {
            if (onCloseMobile) onCloseMobile();
            onBackToLanding();
          }}
          className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A59D] hover:text-[#E8E9E4] cursor-pointer"
        >
          <ArrowLeft className="h-3 w-3" aria-hidden="true" />
          <span>Return to Overview Site</span>
        </button>

        <div className="border-t border-[#343832] pt-2.5 font-mono-tabular text-[11px]">
          <span className="text-[#737970]">API: </span>
          <span
            className={
              backendStatus === 'connected'
                ? 'text-[#C8D76A]'
                : sandboxMode
                  ? 'text-[#D4A05C]'
                  : 'text-[#D85D55]'
            }
          >
            {backendStatus === 'connected'
              ? 'Rust Connected'
              : sandboxMode
                ? 'Sandbox Dataset'
                : 'Unreachable'}
          </span>
        </div>

        {user ? (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="truncate">
              <div className="truncate text-xs font-medium text-[#E8E9E4]">
                {user.display_name}
              </div>
              <div className="truncate font-mono-tabular text-[10px] text-[#737970]">
                {user.role}
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-[3px] border border-[#343832] p-1.5 text-[#A1A59D] hover:text-[#E8E9E4] cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onNavigate('settings');
              if (onCloseMobile) onCloseMobile();
            }}
            className="text-[11px] text-[#7896AE] hover:underline cursor-pointer"
          >
            Not signed in · Configure auth
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{sidebarBody}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75" onClick={onCloseMobile} />
          <div className="relative z-10">{sidebarBody}</div>
        </div>
      )}

      {/* Mobile bottom workspace bar */}
      <nav
        aria-label="Mobile workspace bar"
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[#343832] bg-[#171916] px-2 py-1.5 lg:hidden"
      >
        {MOBILE_BAR_ITEMS.map(({ id, label, Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] whitespace-nowrap ${
                active ? 'text-[#C8D76A]' : 'text-[#A1A59D]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
