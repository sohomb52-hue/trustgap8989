import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trustgapApi } from '../services/apiClient';
import { SANDBOX_EVIDENCE } from '../services/sandboxDemoData';
import { EmptyState, ErrorState, LoadingState, TechnicalLabel } from '../components/ui';

const TYPE_FILTERS = ['all', 'url', 'message', 'email', 'qr_code', 'document', 'screenshot'];

export function EvidenceLibraryPage({ onOpenCase, onOpenSettings }) {
  const { user, backendStatus, sandboxMode } = useAuth();
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadEvidence = useCallback(async () => {
    if (sandboxMode) {
      setItems(SANDBOX_EVIDENCE);
      setSelectedId((prev) => prev || SANDBOX_EVIDENCE[0]?.id || null);
      return;
    }
    if (backendStatus !== 'connected' || !user) {
      setItems([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await trustgapApi.listAllEvidence();
      const rows = res?.items || [];
      setItems(rows);
      if (rows.length > 0) {
        setSelectedId((prev) => prev || rows[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [backendStatus, sandboxMode, user]);

  useEffect(() => {
    loadEvidence();
  }, [loadEvidence]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((ev) => {
      if (typeFilter !== 'all' && ev.evidence_type !== typeFilter) return false;
      if (!q) return true;
      return (
        (ev.source_label || '').toLowerCase().includes(q) ||
        (ev.raw_content || '').toLowerCase().includes(q) ||
        (ev.extracted_text || '').toLowerCase().includes(q) ||
        (ev.investigation_title || '').toLowerCase().includes(q)
      );
    });
  }, [items, typeFilter, query]);

  const active = filtered.find((ev) => ev.id === selectedId) || filtered[0] || null;

  if (backendStatus !== 'connected' && !sandboxMode) {
    return (
      <EmptyState
        title="Backend connection required for Evidence Library"
        description="Connect to the TRUSTGAP Rust server or enable the Labeled Sandbox Dataset in Settings."
        actionLabel="Open Settings"
        onAction={onOpenSettings}
      />
    );
  }

  if (loading && items.length === 0) {
    return <LoadingState label="Loading isolated evidence records..." />;
  }

  return (
    <div className="space-y-5">
      {error && <ErrorState message={error} onRetry={loadEvidence} />}

      {/* Filter Header */}
      <div className="border border-[#343832] bg-[#171916] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 border border-[#343832] bg-[#101110] p-1">
          {TYPE_FILTERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-[2px] px-2.5 py-1 text-[11px] font-medium uppercase whitespace-nowrap cursor-pointer ${
                typeFilter === t
                  ? 'bg-[#C8D76A] text-[#101110] font-semibold'
                  : 'text-[#A1A59D] hover:text-[#E8E9E4]'
              }`}
            >
              {t.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#737970]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter evidence by source, text, or case..."
              className="w-full rounded-[3px] border border-[#343832] bg-[#101110] pl-8 pr-3 py-1.5 text-xs text-[#E8E9E4] focus:border-[#C8D76A] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={loadEvidence}
            className="rounded-[3px] border border-[#343832] bg-[#101110] p-2 text-[#A1A59D] hover:text-[#E8E9E4] cursor-pointer"
            aria-label="Refresh evidence library"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Split Evidence Viewer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4 border border-[#343832] bg-[#171916] divide-y divide-[#343832]">
          <div className="bg-[#101110] px-4 py-2.5">
            <TechnicalLabel>SUBMITTED ARTIFACTS ({filtered.length})</TechnicalLabel>
          </div>
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#737970]">
              No matching evidence artifacts found.
            </div>
          ) : (
            filtered.map((ev) => {
              const isSelected = active?.id === ev.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedId(ev.id)}
                  className={`block w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#20231F]' : 'hover:bg-[#20231F]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-display text-xs font-semibold text-[#E8E9E4]">
                      {ev.source_label || ev.evidence_type}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#7896AE] shrink-0">
                      {ev.evidence_type}
                    </span>
                  </div>
                  {ev.investigation_title && (
                    <div className="mt-1 truncate text-[11px] text-[#A1A59D]">
                      {ev.investigation_title}
                    </div>
                  )}
                  <div className="mt-1 font-mono-tabular text-[10px] text-[#737970]">
                    {ev.analysis_status || 'completed'} ·{' '}
                    {new Date(ev.created_at).toLocaleDateString()}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-8 border border-[#343832] bg-[#171916]">
          {!active ? (
            <div className="p-12 text-center text-xs text-[#737970]">
              Select an evidence item on the left to inspect its original content and extracted
              forensic indicators.
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343832] px-5 py-3.5">
                <div>
                  <TechnicalLabel>EVIDENCE VIEWER</TechnicalLabel>
                  <h2 className="mt-0.5 font-display text-base font-semibold text-[#E8E9E4]">
                    {active.source_label || 'Evidence Artifact'}
                  </h2>
                </div>
                {active.investigation_id && onOpenCase && (
                  <button
                    type="button"
                    onClick={() => onOpenCase(active.investigation_id)}
                    className="rounded-[3px] border border-[#343832] bg-[#101110] px-3 py-1.5 text-xs text-[#C8D76A] hover:border-[#C8D76A] cursor-pointer"
                  >
                    Open Parent Case
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#343832]">
                {/* Left Column: Original Evidence */}
                <div className="p-5 space-y-4">
                  <TechnicalLabel>ORIGINAL EVIDENCE</TechnicalLabel>
                  <div className="space-y-1 font-mono-tabular text-xs text-[#A1A59D]">
                    <div>TYPE: {active.evidence_type}</div>
                    <div>PROVENANCE: {active.provenance}</div>
                    <div>STATUS: {active.analysis_status || 'completed'}</div>
                    <div>SUBMITTED: {new Date(active.created_at).toLocaleString()}</div>
                  </div>
                  <pre className="overflow-x-auto whitespace-pre-wrap border border-[#343832] bg-[#101110] p-3.5 font-mono-tabular text-xs leading-relaxed text-[#E8E9E4]">
                    {active.raw_content || 'Binary evidence stored securely on server.'}
                  </pre>
                </div>

                {/* Right Column: Extracted Signals */}
                <div className="p-5 space-y-4">
                  <TechnicalLabel>EXTRACTED ANALYSIS</TechnicalLabel>

                  <div>
                    <div className="font-mono-tabular text-[11px] text-[#737970]">
                      EXTRACTED TEXT / METADATA
                    </div>
                    <div className="mt-1.5 border border-[#343832] bg-[#101110] p-3 text-xs leading-relaxed text-[#E8E9E4]">
                      {active.extracted_text || active.raw_content || 'No text extracted.'}
                    </div>
                  </div>

                  <div>
                    <div className="font-mono-tabular text-[11px] text-[#737970]">
                      EXTRACTED LINKS ({(active.extracted_links || []).length})
                    </div>
                    {(active.extracted_links || []).length === 0 ? (
                      <div className="mt-1 text-xs text-[#737970]">None extracted.</div>
                    ) : (
                      <ul className="mt-1 space-y-1 font-mono-tabular text-xs text-[#7896AE]">
                        {active.extracted_links.map((lnk, idx) => (
                          <li key={idx} className="break-all">
                            {lnk}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <div className="font-mono-tabular text-[11px] text-[#737970]">
                      IDENTIFIED INDICATORS
                    </div>
                    {(active.indicators || []).length === 0 ? (
                      <div className="mt-1 text-xs text-[#737970]">None recorded.</div>
                    ) : (
                      <ul className="mt-1 space-y-1 font-mono-tabular text-xs text-[#C8D76A]">
                        {active.indicators.map((ind, idx) => (
                          <li key={idx} className="break-all">
                            {ind}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {(active.explanations || []).length > 0 && (
                    <div>
                      <div className="font-mono-tabular text-[11px] text-[#737970]">
                        DETECTION EXPLANATIONS
                      </div>
                      <ul className="mt-1 space-y-1.5 text-xs text-[#A1A59D]">
                        {active.explanations.map((exp, idx) => (
                          <li key={idx}>• {exp}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
