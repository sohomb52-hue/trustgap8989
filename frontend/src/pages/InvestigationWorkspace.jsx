import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Download, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trustgapApi } from '../services/apiClient';
import {
  SANDBOX_CASE,
  SANDBOX_EVIDENCE,
  SANDBOX_GRAPH,
  SANDBOX_TIMELINE,
} from '../services/sandboxDemoData';
import { EvidenceIntakePanel } from '../components/EvidenceIntakePanel';
import { RiskSummaryLine } from '../components/RiskBadgeText';

const AttackChainCanvas = lazy(() => import('../components/AttackChainCanvas'));

const DETAIL_TABS = [
  { id: 'graph', label: 'Attack Chain' },
  { id: 'risk', label: 'Risk Breakdown' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'timeline', label: 'Timeline & Notes' },
  { id: 'intake', label: 'Add Artifact' },
];

export function InvestigationWorkspace() {
  const { user, backendStatus, sandboxMode, setSandboxMode } = useAuth();
  const [cases, setCases] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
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
  const [error, setError] = useState('');

  const loadCases = useCallback(async () => {
    if (sandboxMode) {
      setCases([SANDBOX_CASE]);
      setSelectedId(SANDBOX_CASE.id);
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
      if (items.length > 0 && !selectedId) {
        setSelectedId(items[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingList(false);
    }
  }, [backendStatus, sandboxMode, statusFilter, selectedId, user]);

  const loadSelectedDetails = useCallback(async () => {
    if (!selectedId) {
      setSelectedCase(null);
      return;
    }
    if (sandboxMode) {
      setSelectedCase(SANDBOX_CASE);
      setEvidence(SANDBOX_EVIDENCE);
      setGraph(SANDBOX_GRAPH);
      setTimeline(SANDBOX_TIMELINE);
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
      const blob = new Blob([JSON.stringify({ sandbox_case: SANDBOX_CASE, graph: SANDBOX_GRAPH }, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trustgap-sandbox-report.${format === 'pdf' ? 'json' : 'json'}`;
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
      <div className="rounded-lg border border-slate-800 bg-[#131C2E] p-8 text-center">
        <h2 className="text-lg font-semibold text-white">Rust Backend Not Connected</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
          Start the TRUSTGAP Rust backend and PostgreSQL database via Docker Compose, or configure
          your API endpoint under Connection &amp; Auth. TRUSTGAP never displays fabricated live
          threat results when the backend is unavailable.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setSandboxMode(true)}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            Inspect Labeled Sandbox Dataset
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {sandboxMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-700/50 bg-amber-950/25 px-4 py-2.5 text-xs text-amber-200">
          <span>
            SANDBOX DATASET ACTIVE — Viewing static demonstration artifacts. Connect the Rust
            backend for live URL, DNS, TLS, RDAP, OCR, QR, and correlation jobs.
          </span>
          <button
            type="button"
            onClick={() => setSandboxMode(false)}
            className="font-semibold text-amber-300 hover:underline"
          >
            Exit Sandbox
          </button>
        </div>
      )}

      {error && (
        <div className="rounded border border-red-900/60 bg-red-950/30 px-4 py-2.5 text-xs text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Case Queue */}
        <section className="lg:col-span-4 space-y-3">
          {!sandboxMode && user && (
            <form onSubmit={handleCreateCase} className="flex gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="New investigation title..."
                className="flex-1 rounded-md border border-slate-700 bg-[#131C2E] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                aria-label="New investigation title"
              />
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Case</span>
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 rounded border border-slate-800 bg-[#131C2E] p-1 text-xs">
              {['all', 'requires_review', 'completed'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded px-2.5 py-1 capitalize whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-slate-800 text-white font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={loadCases}
              className="rounded border border-slate-800 bg-[#131C2E] p-1.5 text-slate-400 hover:text-white"
              aria-label="Refresh investigations"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#131C2E]">
            {cases.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                No investigations yet. Open a case or submit an artifact to begin.
              </div>
            ) : (
              cases.map((item) => {
                const active = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`block w-full px-4 py-3 text-left transition-colors ${
                      active ? 'bg-[#182338]' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="truncate text-sm font-semibold text-slate-100">
                      {item.title}
                    </div>
                    <div className="mt-1">
                      <RiskSummaryLine
                        level={item.overall_risk_level}
                        score={item.overall_risk_score}
                        confidence={item.confidence_level}
                      />
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {item.status.replace('_', ' ')} ·{' '}
                      {new Date(item.updated_at).toLocaleDateString()}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Forensic Workspace */}
        <section className="lg:col-span-8 space-y-4">
          {selectedCase ? (
            <>
              <div className="rounded-lg border border-slate-800 bg-[#131C2E] p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-white">{selectedCase.title}</h2>
                    {selectedCase.description && (
                      <p className="mt-1 text-sm text-slate-400">{selectedCase.description}</p>
                    )}
                    <div className="mt-2.5">
                      <RiskSummaryLine
                        level={selectedCase.overall_risk_level}
                        score={selectedCase.overall_risk_score}
                        confidence={selectedCase.confidence_level}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleExportReport('json')}
                      className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#182338] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Export JSON</span>
                    </button>
                    {!sandboxMode && (
                      <button
                        type="button"
                        onClick={() => handleExportReport('pdf')}
                        className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Export PDF</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-1 border-t border-slate-800 pt-3">
                  {DETAIL_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                        activeTab === t.id
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {activeTab === 'graph' && (
                <Suspense
                  fallback={
                    <div className="rounded-lg border border-slate-800 bg-[#131C2E] p-12 text-center text-sm text-slate-400">
                      Loading attack chain visualizer...
                    </div>
                  }
                >
                  <AttackChainCanvas graph={graph} />
                </Suspense>
              )}

              {activeTab === 'risk' && (
                <div className="space-y-4 rounded-lg border border-slate-800 bg-[#131C2E] p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Explainable Risk &amp; Confidence Breakdown
                  </h3>
                  <p className="text-sm text-slate-300">
                    {selectedCase.risk_summary?.explanation ||
                      'Submit artifacts to compute a 6-category risk profile.'}
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(selectedCase.risk_summary?.categories || []).map((cat) => (
                      <div
                        key={cat.category}
                        className="rounded border border-slate-800 bg-[#0B1120] p-3.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-200">{cat.category}</span>
                          <span className="font-mono-tabular text-slate-300">
                            {cat.score.toFixed(0)}/100 · {cat.status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-400">{cat.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'evidence' && (
                <div className="rounded-lg border border-slate-800 bg-[#131C2E] overflow-hidden">
                  <div className="border-b border-slate-800 px-4 py-3 text-sm font-semibold text-white">
                    Submitted Evidence ({evidence.length})
                  </div>
                  {evidence.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No evidence items submitted for this investigation.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 bg-[#0B1120] text-slate-400">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Type</th>
                            <th className="px-4 py-2.5 font-medium">Source</th>
                            <th className="px-4 py-2.5 font-medium">Provenance</th>
                            <th className="px-4 py-2.5 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {evidence.map((ev) => (
                            <tr key={ev.id} className="hover:bg-slate-800/30">
                              <td className="px-4 py-2.5 font-mono-tabular text-slate-300">
                                {ev.evidence_type}
                              </td>
                              <td className="px-4 py-2.5 text-slate-200">
                                <div className="font-medium">{ev.source_label || 'Artifact'}</div>
                                {ev.raw_content && (
                                  <div className="max-w-md truncate font-mono-tabular text-slate-400">
                                    {ev.raw_content}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-slate-400">{ev.provenance}</td>
                              <td className="px-4 py-2.5 text-right">
                                {!sandboxMode && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await trustgapApi.deleteEvidence(ev.id);
                                      loadSelectedDetails();
                                    }}
                                    className="rounded p-1 text-slate-400 hover:text-red-400"
                                    aria-label="Delete evidence"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'timeline' && (
                <div className="space-y-4 rounded-lg border border-slate-800 bg-[#131C2E] p-5">
                  <h3 className="text-sm font-semibold text-white">Investigation Timeline</h3>
                  <ul className="space-y-3">
                    {timeline.map((ev) => (
                      <li
                        key={ev.id}
                        className="rounded border border-slate-800 bg-[#0B1120] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                          <span className="font-semibold text-slate-200">{ev.title}</span>
                          <span className="font-mono-tabular">
                            {ev.provenance} · {new Date(ev.occurred_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-400">{ev.description}</p>
                      </li>
                    ))}
                  </ul>

                  {!sandboxMode && (
                    <form onSubmit={handleAddNote} className="flex gap-2 pt-2">
                      <input
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Add investigator note..."
                        className="flex-1 rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-md bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700"
                      >
                        Save Note
                      </button>
                    </form>
                  )}
                </div>
              )}

              {activeTab === 'intake' && (
                <EvidenceIntakePanel
                  investigationId={selectedId}
                  onAnalysisFinished={() => {
                    loadSelectedDetails();
                    loadCases();
                  }}
                />
              )}
            </>
          ) : (
            <div className="rounded-lg border border-slate-800 bg-[#131C2E] p-12 text-center text-sm text-slate-400">
              Select an investigation from the left queue or open a new case.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
