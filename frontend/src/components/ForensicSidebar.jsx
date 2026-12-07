import {
  Code2,
  FolderSearch,
  LogOut,
  PlusCircle,
  Search,
  Settings,
  Shield,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'cases', label: 'Investigations', Icon: FolderSearch },
  { id: 'intake', label: 'Submit Evidence', Icon: PlusCircle },
  { id: 'intel', label: 'Threat Intel', Icon: Search },
  { id: 'embed', label: 'Embed Widget', Icon: Code2 },
  { id: 'settings', label: 'Connection & Auth', Icon: Settings },
];

export function ForensicSidebar({
  activeView,
  onNavigate,
  user,
  backendStatus,
  sandboxMode,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const content = (
    <div className="flex h-full w-64 flex-col border-r border-slate-800 bg-[#0F172A] text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-blue-500" aria-hidden="true" />
          <span className="font-display text-base font-bold tracking-tight text-white">
            TRUSTGAP
          </span>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onNavigate(id);
                if (onCloseMobile) onCloseMobile();
              }}
              className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-600/15 text-blue-400'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 px-4 py-3 text-xs text-slate-400 space-y-2">
        <div>
          <span className="text-slate-500">Backend: </span>
          <span
            className={
              backendStatus === 'connected'
                ? 'font-medium text-emerald-400'
                : 'font-medium text-amber-400'
            }
          >
            {backendStatus === 'connected'
              ? 'Rust API Connected'
              : sandboxMode
                ? 'Sandbox Inspection'
                : 'API Unreachable'}
          </span>
        </div>

        {user ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="truncate">
              <div className="truncate font-medium text-slate-200">{user.display_name}</div>
              <div className="truncate text-slate-500">{user.role}</div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="text-slate-500">Not signed in</div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={onCloseMobile} />
          <div className="relative z-10">{content}</div>
        </div>
      )}
    </>
  );
}
