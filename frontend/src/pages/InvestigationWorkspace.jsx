import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trustgapApi } from '../services/apiClient';
import {
  SANDBOX_CASE,
  SANDBOX_EVIDENCE,
  SANDBOX_GRAPH,
  SANDBOX_SECONDARY_CASE,
  SANDBOX_TIMELINE,
} from '../services/sandboxDemoData';
import { EvidenceIntakePanel } from '../components/EvidenceIntakePanel';
import { RiskSummaryLine } from '../components/RiskBadgeText';
import {
  EmptyState,
  ErrorState,
  ForensicTooltip,
  LoadingState,
  RiskIndicatorBar,
  TechnicalLabel,
  TgButton,
  TgFrame,
} from '../components/ui';

const AttackChainCanvas = lazy(() => import('../components/AttackChainCanvas'));

const DETAIL_TABS = [
  { id: 'graph', label: 'Attack Chain' },
  { id: 'risk', label: 'Risk Assessment' },
  { id: 'evidence', label: 'Evidence Viewer' },
  { id: 'timeline', label: 'Timeline & Notes' },
  { id: 'intake', label: 'Add Artifact' },
];

export function InvestigationWorkspace({ initialCaseId, onOpenSettings }) {
  const { user, backendStatus, sandboxMode, setSandboxMode } = useAuth();
  const [cases, setCases] = useState([]);
  const [selectedId, setSelectedId] = useState(initialCaseId || null);
  const [selectedCase, setSelectedCase] = useState(null);
  const [evidence, setEvidence] = useState([]);
  const [graph, setGraph] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [activeTab, setActiveTab] = useState('graph');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loadingList, setLoadingList] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [selectedGraphItem, setSelectedGraphItem] = useState(null);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialCaseId) {
      setSelectedId(initialCaseId);
    }
  }, [initialCaseId]);

  const loadCases = useCallback(async () => {
    if (sandboxMode) {
      const list = [SANDBOX_CASE, SANDBOX_SECONDARY_CASE];
      setCases(
        statusFilter === 'all' ? list : list.filter((item) => item.status === statusFilter)
      );
      setSelectedId((prev) => prev || SANDBOX_CASE.id);
      return;
    }
    if (backendStatus !== 'connected' || !user) {
      setCases([]);
      return;
    }
    setLoadingList(true);
    setError('');
    try {
      const res = await trustgapApi.listInvestigations({ status: statusFilter, per_page: 50 });
      const items = res?.items || [];
      setCases(items);
      if (items.length > 0) {
        setSelectedId((prev) => prev || items[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingList(false);
    }
  }, [backendStatus, sandboxMode, statusFilter, user]);

  const loadSelectedDetails = useCallback(async () => {
    if (!selectedId) {
      setSelectedCase(null);
      return;
    }
    if (sandboxMode) {
      const isSecondary = selectedId === SANDBOX_SECONDARY_CASE.id;
      setSelectedCase(isSecondary ? SANDBOX_SECONDARY_CASE : SANDBOX_CASE);
      setEvidence(isSecondary ? [] : SANDBOX_EVIDENCE);
      setGraph(
        isSecondary
          ? { investigation_id: SANDBOX_SECONDARY_CASE.id, nodes: [], edges: [], reconstructed_sequences: [] }
          : SANDBOX_GRAPH
      );
      setTimeline(isSecondary ? [] : SANDBOX_TIMELINE);
      setSelectedEvidenceId(isSecondary ? null : SANDBOX_EVIDENCE[0]?.id || null);
      setSelectedGraphItem(null);
      return;
    }
    if (backendStatus !== 'connected' || !user) return;
    try {
      const [c, ev, g, tl] = await Promise.all([
        trustgapApi.getInvestigation(selectedId),
        trustgapApi.listEvidence(selectedId),
        trustgapApi.getGraph(selectedId),
        trustgapApi.getTimeline(selectedId),
      ]);
      setSelectedCase(c);
      setEvidence(ev || []);
      setGraph(g);
      setTimeline(tl || []);
      setSelectedEvidenceId((ev && ev[0]?.id) || null);
      setSelectedGraphItem(null);
    } catch (err) {
      setError(err.message);
    }
  }, [backendStatus, sandboxMode, selectedId, user]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  useEffect(() => {
    loadSelectedDetails();
  }, [loadSelectedDetails]);

  const handleCreateCase = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || sandboxMode) return;
    setCreating(true);
    setError('');
    try {
      const created = await trustgapApi.createInvestigation({ title: newTitle.trim() });
      setNewTitle('');
      setCases((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setActiveTab('intake');
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleExportReport = async (format) => {
    if (sandboxMode) {
      const blob = new Blob(
        [JSON.stringify({ sandbox_case: selectedCase, evidence, graph }, null, 2)],
        { type: 'application/json' }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trustgap-sandbox-report.json`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    try {
      const rep = await trustgapApi.generateReport(selectedId, format);
      const blobOrJson = await trustgapApi.downloadReport(rep.report_id, format);
      const blob =
        format === 'pdf'
          ? blobOrJson
          : new Blob([JSON.stringify(blobOrJson, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trustgap-report-${selectedId.slice(0, 8)}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteInput.trim() || sandboxMode) return;
    try {
      await trustgapApi.addNote(selectedId, noteInput.trim());
      setNoteInput('');
      await loadSelectedDetails();
    } catch (err) {
      setError(err.message);
    }
  };

  if (backendStatus !== 'connected' && !sandboxMode) {
    return (
      <TgFrame className="mx-auto max-w-3xl py-10">
        <TechnicalLabel tone="silver">RUST BACKEND REQUIRED</TechnicalLabel>
        <h2 className="mt-2 font-display text-xl font-semibold text-[#E8E9E4]">
          Rust Backend Not Connected
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#A1A59D]">
          Start the TRUSTGAP Rust backend and PostgreSQL database via Docker Compose, or configure
          your API endpoint in Settings. TRUSTGAP never displays fabricated live threat results
          when the backend is unavailable.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <TgButton variant="primary" glyph="->" onClick={() => setSandboxMode(true)}>
            Inspect Labeled Sandbox Dataset
          </TgButton>
          {onOpenSettings && (
            <TgButton variant="silver" glyph="::" onClick={onOpenSettings}>
              Configure Connection
            </TgButton>
          )}
        </div>
      </TgFrame>
    );
  }

  const activeEvidence = evidence.find((ev) => ev.id === selectedEvidenceId) || evidence[0] || null;

  return (
    <div className="space-y-5">
      {sandboxMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-b border-l-2 border-[#D4A05C] bg-[#171916] px-4 py-2.5 text-xs text-[#D4A05C]">
          <span>
            SANDBOX DATASET ACTIVE — Inspecting static demonstration cases. Connect the Rust backend
            for live URL, DNS, TLS, RDAP, OCR, QR, and correlation jobs.
          </span>
          <button
            type="button"
            onClick={() => setSandboxMode(false)}
            className="font-semibold text-[#E8E9E4] hover:underline cursor-pointer"
          >
            Exit Sandbox
          </button>
        </div>
      )}

      {error && <ErrorState message={error} onRetry={loadSelectedDetails} />}

      {/* 3-Region Open Hairline Forensic Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT REGION: Open Case Queue & Evidence Artifacts Nav */}
        <aside className="xl:col-span-3 space-y-5">
          {!sandboxMode && user && (
            <form onSubmit={handleCreateCase} className="flex items-end gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="New case title..."
                className="tg-underline-input min-w-0 flex-1 py-1.5 text-xs placeholder:text-[#737970]"
                aria-label="New investigation title"
              />
              <TgButton type="submit" size="sm" disabled={creating}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open</span>
              </TgButton>
            </form>
          )}

          <div className="flex items-center justify-between gap-2 border-b border-[#343832] pb-2">
            <div className="flex gap-3 text-[11px]">
              {['all', 'requires_review', 'completed'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`border-b-2 pb-1 capitalize whitespace-nowrap cursor-pointer transition-colors ${
                    statusFilter === st
                      ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                      : 'border-transparent text-[#A1A59D] hover:text-[#E8E9E4]'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={loadCases}
              className="tg-chamfer-btn border border-[#343832] bg-[#171916] p-1.5 text-[#A1A59D] hover:text-[#E8E9E4] cursor-pointer"
              aria-label="Refresh investigations"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="divide-y divide-[#343832] border-t border-b border-[#343832]">
            <div className="py-2">
              <TechnicalLabel tone="silver">CASE QUEUE ({cases.length})</TechnicalLabel>
            </div>
            {cases.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#737970]">
                No investigations yet.
              </div>
            ) : (
              cases.map((item) => {
                const active = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`block w-full border-l-2 py-3.5 pr-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#C8D76A] bg-[#20231F] pl-3'
                        : 'border-transparent pl-2 hover:border-[#CFD6D2] hover:bg-[#171916]'
                    }`}
                  >
                    <div className="truncate font-display text-xs font-semibold text-[#E8E9E4]">
                      {item.title}
                    </div>
                    <div className="mt-1">
                      <RiskSummaryLine
                        level={item.overall_risk_level}
                        score={item.overall_risk_score}
                        confidence={item.confidence_level}
                      />
                    </div>
                    <div className="mt-1 font-mono-tabular text-[10px] text-[#737970]">
                      {String(item.status || '').replace('_', ' ')} ·{' '}
                      {new Date(item.updated_at).toLocaleDateString()}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {selectedCase && (
            <div className="divide-y divide-[#343832] border-t border-b border-[#343832]">
              <div className="py-2">
                <TechnicalLabel>CASE ARTIFACTS ({evidence.length})</TechnicalLabel>
              </div>
              {evidence.length === 0 ? (
                <div className="py-4 text-xs text-[#737970]">No artifacts attached.</div>
              ) : (
                evidence.map((ev) => {
                  const isActive = activeEvidence?.id === ev.id && activeTab === 'evidence';
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => {
                        setSelectedEvidenceId(ev.id);
                        setActiveTab('evidence');
                      }}
                      className={`flex w-full items-center justify-between gap-2 border-l-2 py-2.5 pr-2 text-left text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#C8D76A] bg-[#20231F] pl-3'
                          : 'border-transparent pl-2 hover:bg-[#171916]'
                      }`}
                    >
                      <span className="truncate text-[#E8E9E4]">
                        {ev.source_label || ev.evidence_type}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-[#7896AE] shrink-0">
                        {ev.evidence_type}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </aside>

        {/* CENTER REGION: Investigation Header, Graph Canvas, Risk, Evidence Viewer */}
        <section className="xl:col-span-6 xl:border-l xl:border-[#343832] xl:pl-6 space-y-5 min-w-0">
          {selectedCase ? (
            <>
              <TgFrame className="pt-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <TechnicalLabel tone="silver">
                      CASE ID {selectedCase.id.slice(0, 8).toUpperCase()}
                    </TechnicalLabel>
                    <h2 className="mt-1 font-display text-lg font-semibold text-[#E8E9E4]">
                      {selectedCase.title}
                    </h2>
                    {selectedCase.description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[#A1A59D]">
                        {selectedCase.description}
                      </p>
                    )}
                    <div className="mt-3">
                      <RiskSummaryLine
                        level={selectedCase.overall_risk_level}
                        score={selectedCase.overall_risk_score}
                        confidence={selectedCase.confidence_level}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <TgButton
                      variant="secondary"
                      size="sm"
                      glyph="↓"
                      onClick={() => handleExportReport('json')}
                    >
                      JSON
                    </TgButton>
                    {!sandboxMode && (
                      <TgButton
                        variant="primary"
                        size="sm"
                        glyph="↓"
                        onClick={() => handleExportReport('pdf')}
                      >
                        PDF Report
                      </TgButton>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-5 border-t border-b border-[#343832] pt-3">
                  {DETAIL_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`border-b-2 pb-2.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        activeTab === t.id
                          ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                          : 'border-transparent text-[#A1A59D] hover:text-[#CFD6D2]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </TgFrame>

              {activeTab === 'graph' && (
                <Suspense fallback={<LoadingState label="Loading attack chain canvas..." />}>
                  <AttackChainCanvas
                    graph={graph}
                    hideInternalInspector
                    onSelectItem={setSelectedGraphItem}
                  />
                </Suspense>
              )}

              {activeTab === 'risk' && (
                <div className="space-y-5 border-b border-[#343832] pb-6">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-[#E8E9E4]">
                        Explainable Risk &amp; Confidence Assessment
                      </h3>
                      <ForensicTooltip
                        term="Analytical Confidence"
                        definition="Measures evidence completeness and provider coverage separately from threat severity."
                      />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#A1A59D]">
                      {selectedCase.risk_summary?.explanation ||
                        'Submit artifacts to compute the weighted 6-category risk profile.'}
                    </p>
                  </div>

                  <div className="space-y-4 border-t border-[#343832] pt-4">
                    {(selectedCase.risk_summary?.categories || []).map((cat) => (
                      <div key={cat.category} className="space-y-1.5">
                        <RiskIndicatorBar
                          label={cat.category}
                          score={cat.score}
                          status={cat.status}
                          weight={cat.weight}
                        />
                        <p className="text-xs text-[#A1A59D]">{cat.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'evidence' && (
                <div className="border-b border-[#343832] pb-6">
                  <div className="border-b border-[#343832] pb-3 flex items-center justify-between">
                    <TechnicalLabel>SPLIT EVIDENCE VIEWER ({evidence.length})</TechnicalLabel>
                    {!sandboxMode && activeEvidence && (
                      <button
                        type="button"
                        onClick={async () => {
                          await trustgapApi.deleteEvidence(activeEvidence.id);
                          loadSelectedDetails();
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-[#D85D55] hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete Selected</span>
                      </button>
                    )}
                  </div>

                  {!activeEvidence ? (
                    <div className="py-8 text-center text-xs text-[#737970]">
                      No evidence items submitted for this investigation.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#343832] pt-4">
                      <div className="pb-4 md:pb-0 md:pr-5 space-y-3">
                        <TechnicalLabel>ORIGINAL EVIDENCE</TechnicalLabel>
                        <div className="text-xs font-semibold text-[#E8E9E4]">
                          {activeEvidence.source_label || 'Submitted Artifact'}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#737970]">
                          {activeEvidence.evidence_type} · {activeEvidence.provenance} ·{' '}
                          {new Date(activeEvidence.created_at).toLocaleString()}
                        </div>
                        <pre className="overflow-x-auto whitespace-pre-wrap border-l-2 border-[#7896AE] pl-3.5 py-1 font-mono-tabular text-xs text-[#E8E9E4]">
                          {activeEvidence.raw_content || 'Binary artifact stored safely in evidence vault.'}
                        </pre>
                      </div>

                      <div className="pt-4 md:pt-0 md:pl-5 space-y-3">
                        <TechnicalLabel>EXTRACTED SIGNALS &amp; INDICATORS</TechnicalLabel>
                        {activeEvidence.extracted_text && (
                          <div className="border-l-2 border-[#CFD6D2] pl-3.5 py-1 text-xs text-[#A1A59D]">
                            {activeEvidence.extracted_text}
                          </div>
                        )}
                        {(activeEvidence.indicators || []).length > 0 && (
                          <div className="space-y-1">
                            <div className="text-[11px] text-[#737970] font-mono-tabular">
                              INDICATORS
                            </div>
                            <ul className="space-y-1 font-mono-tabular text-xs text-[#C8D76A]">
                              {activeEvidence.indicators.map((ind, idx) => (
                                <li key={idx} className="break-all">
                                  {ind}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {(activeEvidence.explanations || []).length > 0 && (
                          <div className="space-y-1">
                            <div className="text-[11px] text-[#737970] font-mono-tabular">
                              DETECTION EXPLANATIONS
                            </div>
                            <ul className="space-y-1 text-xs text-[#A1A59D]">
                              {activeEvidence.explanations.map((exp, idx) => (
                                <li key={idx}>• {exp}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'timeline' && (
                <div className="space-y-5 border-b border-[#343832] pb-6">
                  <TechnicalLabel>CHRONOLOGICAL CASE TIMELINE</TechnicalLabel>
                  <ul className="divide-y divide-[#343832] border-t border-b border-[#343832]">
                    {timeline.map((ev) => (
                      <li key={ev.id} className="border-l-2 border-[#7896AE] pl-4 py-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#E8E9E4]">{ev.title}</span>
                          <span className="font-mono-tabular text-[11px] text-[#737970]">
                            {ev.provenance} · {new Date(ev.occurred_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[#A1A59D]">{ev.description}</p>
                      </li>
                    ))}
                  </ul>

                  {!sandboxMode && (
                    <form onSubmit={handleAddNote} className="flex items-end gap-3 pt-2">
                      <input
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Add investigator note..."
                        className="tg-underline-input flex-1 py-2 text-xs placeholder:text-[#737970]"
                      />
                      <TgButton type="submit" variant="secondary" size="sm">
                        Save Note
                      </TgButton>
                    </form>
                  )}
                </div>
              )}

              {activeTab === 'intake' && (
                <EvidenceIntakePanel
                  investigationId={selectedId}
                  onOpenSettings={onOpenSettings}
                  onAnalysisFinished={() => {
                    loadSelectedDetails();
                    loadCases();
                  }}
                />
              )}
            </>
          ) : (
            <EmptyState
              title="Select an Investigation"
              description="Choose a case from the left queue or open a new investigation."
            />
          )}
        </section>

        {/* RIGHT REGION: Selected Node/Indicator Inspector & Findings Context */}
        <aside className="xl:col-span-3 xl:border-l xl:border-[#343832] xl:pl-6 space-y-6">
          <TgFrame className="pt-4 space-y-3">
            <TechnicalLabel tone="silver">CONTEXT INSPECTOR</TechnicalLabel>

            {selectedGraphItem?.kind === 'edge' ? (
              <div className="space-y-2.5 border-t border-[#343832] pt-3 text-xs">
                <div className="font-mono-tabular text-[#C8D76A]">
                  {selectedGraphItem.item.relationship_type}
                </div>
                <div className="text-[#A1A59D]">
                  Basis:{' '}
                  <span className="text-[#E8E9E4]">
                    {selectedGraphItem.item.is_inferred ? 'Inferred Association' : 'Verified'}
                  </span>{' '}
                  · {Math.round((selectedGraphItem.item.confidence || 0) * 100)}%
                </div>
                <p className="leading-relaxed text-[#E8E9E4]">
                  {selectedGraphItem.item.rationale}
                </p>
              </div>
            ) : selectedGraphItem?.kind === 'node' ? (
              <div className="space-y-2.5 border-t border-[#343832] pt-3 text-xs">
                <div className="font-mono-tabular text-[#7896AE]">
                  {selectedGraphItem.item.node_type} ·{' '}
                  {selectedGraphItem.item.is_verified ? 'Verified' : 'Inferred'}
                </div>
                <div className="break-all font-mono-tabular text-sm text-[#E8E9E4]">
                  {selectedGraphItem.item.label}
                </div>
                <div className="text-[#A1A59D]">
                  Severity:{' '}
                  <span className="text-[#E8E9E4]">{selectedGraphItem.item.severity}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 border-t border-[#343832] pt-3 text-xs">
                <div className="font-medium text-[#CFD6D2]">Reconstructed Sequences</div>
                {(graph?.reconstructed_sequences || []).length === 0 ? (
                  <p className="text-[#737970]">
                    Select a node or edge in the Attack Chain graph to inspect provenance.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {graph.reconstructed_sequences.map((seq, idx) => (
                      <li
                        key={idx}
                        className="border-l-2 border-[#C8D76A] pl-3 py-1 font-mono-tabular text-[11px] leading-relaxed text-[#A1A59D]"
                      >
                        {seq.join(' -> ')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </TgFrame>

          {selectedCase?.risk_summary && (
            <TgFrame className="pt-4 space-y-3 text-xs">
              <TechnicalLabel tone="silver">SIGNALS &amp; ACTIONS</TechnicalLabel>

              {(selectedCase.risk_summary.negative_indicators || []).length > 0 && (
                <div className="space-y-1 border-t border-[#343832] pt-3">
                  <div className="font-mono-tabular text-[10px] text-[#D85D55]">
                    RISK INDICATORS
                  </div>
                  <ul className="space-y-1 text-[#A1A59D]">
                    {selectedCase.risk_summary.negative_indicators.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(selectedCase.risk_summary.missing_evidence || []).length > 0 && (
                <div className="space-y-1 border-t border-[#343832] pt-3">
                  <div className="font-mono-tabular text-[10px] text-[#D4A05C]">
                    MISSING / UNAVAILABLE
                  </div>
                  <ul className="space-y-1 text-[#A1A59D]">
                    {selectedCase.risk_summary.missing_evidence.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(selectedCase.risk_summary.recommended_actions || []).length > 0 && (
                <div className="space-y-1 border-t border-[#343832] pt-3">
                  <div className="font-mono-tabular text-[10px] text-[#C8D76A]">
                    RECOMMENDED NEXT STEPS
                  </div>
                  <ul className="space-y-1 text-[#E8E9E4]">
                    {selectedCase.risk_summary.recommended_actions.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </TgFrame>
          )}
        </aside>
      </div>
    </div>
  );
}
