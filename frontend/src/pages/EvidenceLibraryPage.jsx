import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trustgapApi } from '../services/apiClient';
import { SANDBOX_EVIDENCE } from '../services/sandboxDemoData';
import { EmptyState, ErrorState, LoadingState, TechnicalLabel, TgButton, TgFrame } from '../components/ui';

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
    <div className="space-y-6">
      {error && <ErrorState message={error} onRetry={loadEvidence} />}

      {/* Open Filter Header */}
      <TgFrame className="py-4 border-b border-[#343832] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-4">
          {TYPE_FILTERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`border-b-2 pb-1 text-[11px] font-medium uppercase whitespace-nowrap cursor-pointer transition-colors ${
                typeFilter === t
                  ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                  : 'border-transparent text-[#A1A59D] hover:text-[#CFD6D2]'
              }`}
            >
              {t.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 flex-1 max-w-sm">
          <div className="relative flex-1">
            <Search className="absolute left-0 top-2 h-3.5 w-3.5 text-[#737970]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter evidence by source, text, or case..."
              className="tg-underline-input pl-6 pr-2 py-1.5 text-xs placeholder:text-[#737970]"
            />
          </div>
          <button
            type="button"
            onClick={loadEvidence}
            className="tg-chamfer-btn border border-[#343832] bg-[#171916] p-2 text-[#A1A59D] hover:text-[#CFD6D2] cursor-pointer"
            aria-label="Refresh evidence library"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </TgFrame>

      {/* Split Open Evidence Viewer */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-4 divide-y divide-[#343832] border-b border-[#343832]">
          <div className="pb-2.5">
            <TechnicalLabel tone="silver">SUBMITTED ARTIFACTS ({filtered.length})</TechnicalLabel>
          </div>
          {filtered.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#737970]">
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
                  className={`block w-full border-l-2 py-3.5 pr-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#C8D76A] bg-[#20231F] pl-3'
                      : 'border-transparent pl-2 hover:border-[#CFD6D2] hover:bg-[#171916]'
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

        <div className="lg:col-span-8 lg:border-l lg:border-[#343832] lg:pl-8">
          {!active ? (
            <div className="py-12 text-center text-xs text-[#737970]">
              Select an evidence item on the left to inspect its original content and extracted
              forensic indicators.
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343832] pb-4">
                <div>
                  <TechnicalLabel>EVIDENCE VIEWER</TechnicalLabel>
                  <h2 className="mt-0.5 font-display text-base font-semibold text-[#E8E9E4]">
                    {active.source_label || 'Evidence Artifact'}
                  </h2>
                </div>
                {active.investigation_id && onOpenCase && (
                  <TgButton
                    variant="secondary"
                    size="sm"
                    glyph="->"
                    onClick={() => onOpenCase(active.investigation_id)}
                  >
                    Open Parent Case
                  </TgButton>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#343832] pt-5">
                {/* Left Column: Original Evidence */}
                <div className="pb-5 md:pb-0 md:pr-6 space-y-4">
                  <TechnicalLabel>ORIGINAL EVIDENCE</TechnicalLabel>
                  <div className="space-y-1 font-mono-tabular text-xs text-[#A1A59D]">
                    <div>TYPE: {active.evidence_type}</div>
                    <div>PROVENANCE: {active.provenance}</div>
                    <div>STATUS: {active.analysis_status || 'completed'}</div>
                    <div>SUBMITTED: {new Date(active.created_at).toLocaleString()}</div>
                  </div>
                  <pre className="overflow-x-auto whitespace-pre-wrap border-l-2 border-[#7896AE] pl-3.5 py-1 font-mono-tabular text-xs leading-relaxed text-[#E8E9E4]">
                    {active.raw_content || 'Binary evidence stored securely on server.'}
                  </pre>
                </div>

                {/* Right Column: Extracted Signals */}
                <div className="pt-5 md:pt-0 md:pl-6 space-y-4">
                  <TechnicalLabel>EXTRACTED ANALYSIS</TechnicalLabel>

                  <div>
                    <div className="font-mono-tabular text-[11px] text-[#737970]">
                      EXTRACTED TEXT / METADATA
                    </div>
                    <div className="mt-1.5 border-l-2 border-[#CFD6D2] pl-3.5 py-1 text-xs leading-relaxed text-[#E8E9E4]">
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
