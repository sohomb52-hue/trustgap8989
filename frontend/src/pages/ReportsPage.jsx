import { useCallback, useEffect, useState } from 'react';
import { Download, FilePlus, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trustgapApi } from '../services/apiClient';
import { SANDBOX_CASE, SANDBOX_GRAPH, SANDBOX_REPORTS, SANDBOX_SECONDARY_CASE } from '../services/sandboxDemoData';
import { RiskSummaryLine } from '../components/RiskBadgeText';
import { EmptyState, ErrorState, LoadingState, TechnicalLabel, TgButton, TgFrame } from '../components/ui';

export function ReportsPage({ onOpenCase, onOpenSettings }) {
  const { user, backendStatus, sandboxMode } = useAuth();
  const [reports, setReports] = useState([]);
  const [cases, setCases] = useState([]);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [selectedFormat, setSelectedFormat] = useState('pdf');
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (sandboxMode) {
      setReports(SANDBOX_REPORTS);
      setCases([SANDBOX_CASE, SANDBOX_SECONDARY_CASE]);
      setSelectedCaseId((prev) => prev || SANDBOX_CASE.id);
      return;
    }
    if (backendStatus !== 'connected' || !user) {
      setReports([]);
      setCases([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [repRes, caseRes] = await Promise.all([
        trustgapApi.listReports(),
        trustgapApi.listInvestigations({ per_page: 50 }),
      ]);
      setReports(repRes?.items || []);
      const caseList = caseRes?.items || [];
      setCases(caseList);
      if (caseList.length > 0) {
        setSelectedCaseId((prev) => prev || caseList[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [backendStatus, sandboxMode, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownload = async (report) => {
    if (sandboxMode) {
      const blob = new Blob(
        [JSON.stringify({ sandbox_report: report, case_summary: SANDBOX_CASE, graph: SANDBOX_GRAPH }, null, 2)],
        { type: 'application/json' }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trustgap-${report.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    try {
      const fmt = report.format === 'pdf' ? 'pdf' : 'json';
      const data = await trustgapApi.downloadReport(report.id, fmt);
      const blob =
        fmt === 'pdf'
          ? data
          : new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trustgap-report-${report.id.slice(0, 8)}.${fmt}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!selectedCaseId) return;
    if (sandboxMode) {
      const found = cases.find((c) => c.id === selectedCaseId) || SANDBOX_CASE;
      setReports((prev) => [
        {
          id: `rep-sandbox-${Date.now().toString().slice(-4)}`,
          investigation_id: found.id,
          investigation_title: found.title,
          risk_level: found.overall_risk_level,
          status: found.status,
          format: selectedFormat,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }
    setGenerating(true);
    setError('');
    try {
      await trustgapApi.generateReport(selectedCaseId, selectedFormat);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  if (backendStatus !== 'connected' && !sandboxMode) {
    return (
      <EmptyState
        title="Backend connection required for Reports"
        description="Connect to the TRUSTGAP Rust server or enable the Labeled Sandbox Dataset in Settings."
        actionLabel="Open Settings"
        onAction={onOpenSettings}
      />
    );
  }

  if (loading && reports.length === 0) {
    return <LoadingState label="Loading investigation reports..." />;
  }

  return (
    <div className="space-y-8">
      {error && <ErrorState message={error} onRetry={loadData} />}

      {/* Generate Report Strip — Bottom-Ruled Inputs */}
      <TgFrame className="py-5">
        <form onSubmit={handleGenerate} className="flex flex-wrap items-end gap-6">
          <div className="flex-1 min-w-[220px]">
            <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">
              SELECT INVESTIGATION
            </label>
            <select
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="tg-underline-input mt-1.5 py-2 text-xs bg-[#101110]"
            >
              {cases.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#171916]">
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[180px]">
            <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">
              EXPORT FORMAT
            </label>
            <select
              value={selectedFormat}
              onChange={(e) => setSelectedFormat(e.target.value)}
              className="tg-underline-input mt-1.5 py-2 text-xs bg-[#101110]"
            >
              <option value="pdf" className="bg-[#171916]">Binary PDF Brief</option>
              <option value="json" className="bg-[#171916]">Structured JSON</option>
            </select>
          </div>

          <TgButton type="submit" variant="primary" glyph="+" disabled={generating || !selectedCaseId}>
            <FilePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{generating ? 'Generating...' : 'Generate Report'}</span>
          </TgButton>
        </form>
      </TgFrame>

      {/* Reports Ledger */}
      <TgFrame className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#343832] py-3.5">
          <div>
            <TechnicalLabel tone="silver">EXPORT ARCHIVE</TechnicalLabel>
            <h2 className="mt-0.5 font-display text-base font-semibold text-[#E8E9E4]">
              Generated Investigation Reports ({reports.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="tg-chamfer-btn border border-[#343832] bg-[#171916] p-2 text-[#A1A59D] hover:text-[#CFD6D2] cursor-pointer"
            aria-label="Refresh reports"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {reports.length === 0 ? (
          <div className="border-b border-[#343832] py-10 text-center text-xs text-[#737970]">
            No reports generated yet. Select an investigation above to compile a JSON or PDF brief.
          </div>
        ) : (
          <div className="overflow-x-auto border-b border-[#343832]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#343832] font-mono-tabular text-[11px] text-[#737970]">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">INVESTIGATION NAME</th>
                  <th className="px-4 py-2.5 font-medium">DATE</th>
                  <th className="px-4 py-2.5 font-medium">RISK LEVEL</th>
                  <th className="px-4 py-2.5 font-medium">STATUS</th>
                  <th className="px-4 py-2.5 font-medium">FORMAT</th>
                  <th className="py-2.5 pl-4 font-medium text-right">DOWNLOAD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#343832]">
                {reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-[#20231F]">
                    <td className="py-3.5 pr-4">
                      <button
                        type="button"
                        onClick={() => onOpenCase && onOpenCase(rep.investigation_id)}
                        className="font-display font-semibold text-[#E8E9E4] hover:text-[#C8D76A] text-left cursor-pointer"
                      >
                        {rep.investigation_title}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-[#A1A59D]">
                      {new Date(rep.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5">
                      <RiskSummaryLine level={rep.risk_level} />
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-[#A1A59D]">
                      {String(rep.status || '').replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular uppercase text-[#7896AE]">
                      {rep.format}
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <TgButton
                        variant="secondary"
                        size="sm"
                        onClick={() => handleDownload(rep)}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download</span>
                      </TgButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </TgFrame>
    </div>
  );
}
