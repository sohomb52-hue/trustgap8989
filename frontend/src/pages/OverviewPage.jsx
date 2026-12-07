import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trustgapApi } from '../services/apiClient';
import { SANDBOX_OVERVIEW } from '../services/sandboxDemoData';
import { RiskSummaryLine } from '../components/RiskBadgeText';
import { EmptyState, ErrorState, LoadingState, TechnicalLabel, TgButton, TgFrame } from '../components/ui';

export function OverviewPage({ onOpenCase, onNewInvestigation, onOpenSettings }) {
  const { user, backendStatus, sandboxMode, setSandboxMode } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    if (sandboxMode) {
      setOverview(SANDBOX_OVERVIEW);
      setError('');
      return;
    }
    if (backendStatus !== 'connected' || !user) {
      setOverview(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await trustgapApi.getOverview();
      setOverview(data);
    } catch (err) {
      setError(err.message || 'Unable to load overview telemetry.');
    } finally {
      setLoading(false);
    }
  }, [backendStatus, sandboxMode, user]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (backendStatus !== 'connected' && !sandboxMode) {
    return (
      <TgFrame className="mx-auto max-w-3xl py-10">
        <TechnicalLabel tone="silver">BACKEND CONNECTION REQUIRED</TechnicalLabel>
        <h2 className="mt-2 font-display text-2xl font-semibold text-[#E8E9E4]">
          Rust Investigation Server Offline
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#A1A59D]">
          TRUSTGAP runs all SSRF checks, RDAP/TLS inspection, graph correlation, and risk scoring
          on the Rust backend. Connect your API endpoint in Settings or inspect the explicitly
          labeled Sandbox Dataset.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <TgButton variant="primary" glyph="->" onClick={() => setSandboxMode(true)}>
            Inspect Labeled Sandbox Dataset
          </TgButton>
          <TgButton variant="silver" glyph="::" onClick={onOpenSettings}>
            Configure Connection
          </TgButton>
        </div>
      </TgFrame>
    );
  }

  if (backendStatus === 'connected' && !user && !sandboxMode) {
    return (
      <EmptyState
        title="Sign in to view investigation telemetry"
        description="Your cases, extracted indicators, and reports are isolated per investigator account."
        actionLabel="Sign In / Register"
        onAction={onOpenSettings}
      />
    );
  }

  if (loading && !overview) {
    return <LoadingState label="Querying Rust overview summary..." />;
  }

  const metrics = overview?.metrics || {
    total_investigations: 0,
    high_risk_findings: 0,
    pending_analysis: 0,
  };
  const recentInvestigations = overview?.recent_investigations || [];
  const recentIndicators = overview?.recent_indicators || [];
  const recentActivity = overview?.recent_activity || [];

  return (
    <div className="space-y-8">
      {sandboxMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-b border-l-2 border-[#D4A05C] bg-[#171916] px-4 py-2.5 text-xs text-[#D4A05C]">
          <span>
            SANDBOX DATASET ACTIVE — Viewing static demonstration records. Live telemetry is never
            simulated when the Rust backend is unreachable.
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

      {error && <ErrorState message={error} onRetry={loadOverview} />}

      {/* Factual Summary Strip — Open Hairline Grid */}
      <TgFrame className="grid grid-cols-1 border-b border-[#343832] sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#343832]">
        <div className="py-5 sm:pr-6">
          <TechnicalLabel tone="silver">TOTAL INVESTIGATIONS</TechnicalLabel>
          <div className="mt-2 font-mono-tabular text-3xl font-semibold text-[#CFD6D2]">
            {metrics.total_investigations}
          </div>
          <div className="mt-1 text-xs text-[#737970]">Permitted cases in workspace</div>
        </div>
        <div className="py-5 sm:px-6">
          <TechnicalLabel tone="silver">HIGH-RISK FINDINGS</TechnicalLabel>
          <div className="mt-2 font-mono-tabular text-3xl font-semibold text-[#D85D55]">
            {metrics.high_risk_findings}
          </div>
          <div className="mt-1 text-xs text-[#737970]">Cases rated high or critical</div>
        </div>
        <div className="py-5 sm:pl-6 flex items-start justify-between gap-3">
          <div>
            <TechnicalLabel tone="silver">PENDING ANALYSIS</TechnicalLabel>
            <div className="mt-2 font-mono-tabular text-3xl font-semibold text-[#D4A05C]">
              {metrics.pending_analysis}
            </div>
            <div className="mt-1 text-xs text-[#737970]">Queued or active worker jobs</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              className="tg-chamfer-btn border border-[#343832] bg-[#171916] p-2 text-[#A1A59D] hover:text-[#CFD6D2] hover:border-[#CFD6D2] cursor-pointer"
              aria-label="Refresh overview"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </TgFrame>

      {/* Primary Recent Investigations Table */}
      <TgFrame>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343832] py-3.5">
          <div>
            <TechnicalLabel tone="silver">ACTIVE CASE LEDGER</TechnicalLabel>
            <h2 className="mt-0.5 font-display text-base font-semibold text-[#E8E9E4]">
              Recent Investigations
            </h2>
          </div>
          <TgButton variant="primary" size="sm" glyph="+" onClick={onNewInvestigation}>
            New Investigation
          </TgButton>
        </div>

        {recentInvestigations.length === 0 ? (
          <div className="border-b border-[#343832] py-10 text-center text-xs text-[#737970]">
            No investigations recorded yet. Submit a suspicious URL, message, document, or QR code
            to begin.
          </div>
        ) : (
          <div className="divide-y divide-[#343832] border-b border-[#343832]">
            {recentInvestigations.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenCase(item.id)}
                className="flex w-full flex-wrap items-center justify-between gap-4 border-l-2 border-l-transparent py-4 pr-3 pl-2 text-left hover:border-l-[#C8D76A] hover:bg-[#20231F] transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-sm font-semibold text-[#E8E9E4]">
                    {item.title}
                  </div>
                  <div className="mt-1.5">
                    <RiskSummaryLine
                      level={item.overall_risk_level}
                      score={item.overall_risk_score}
                      confidence={item.confidence_level}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0 font-mono-tabular text-xs text-[#A1A59D]">
                  <span>{String(item.status || '').replace('_', ' ')}</span>
                  <span>{new Date(item.updated_at).toLocaleDateString()}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#737970]" aria-hidden="true" />
                </div>
              </button>
            ))}
          </div>
        )}
      </TgFrame>

      {/* Secondary Ledger: Recent Indicators + Activity */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <TgFrame className="lg:col-span-7">
          <div className="border-b border-[#343832] py-3.5">
            <TechnicalLabel>EXTRACTED ARTIFACTS</TechnicalLabel>
            <h3 className="mt-0.5 font-display text-sm font-semibold text-[#E8E9E4]">
              Recent Indicators
            </h3>
          </div>
          {recentIndicators.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#737970]">
              No indicators extracted yet.
            </div>
          ) : (
            <div className="overflow-x-auto border-b border-[#343832]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#343832] font-mono-tabular text-[11px] text-[#737970]">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">TYPE</th>
                    <th className="px-4 py-2.5 font-medium">INDICATOR</th>
                    <th className="px-4 py-2.5 font-medium">SOURCE</th>
                    <th className="py-2.5 pl-4 font-medium text-right">CONF.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#343832]">
                  {recentIndicators.map((ind) => (
                    <tr key={ind.id} className="hover:bg-[#20231F]">
                      <td className="py-2.5 pr-4 font-mono-tabular text-[#7896AE]">
                        {ind.indicator_type}
                      </td>
                      <td className="max-w-xs truncate px-4 py-2.5 font-mono-tabular text-[#E8E9E4]">
                        {ind.normalized_value}
                      </td>
                      <td className="px-4 py-2.5 text-[#A1A59D]">{ind.source}</td>
                      <td className="py-2.5 pl-4 text-right font-mono-tabular text-[#C8D76A]">
                        {Math.round((ind.confidence || 0) * 100)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TgFrame>

        <TgFrame className="lg:col-span-5 lg:border-l lg:border-[#343832] lg:pl-8">
          <div className="border-b border-[#343832] py-3.5">
            <TechnicalLabel tone="silver">AUDIT &amp; TIMELINE</TechnicalLabel>
            <h3 className="mt-0.5 font-display text-sm font-semibold text-[#E8E9E4]">
              Investigation Activity
            </h3>
          </div>
          {recentActivity.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#737970]">
              No timeline events recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#343832] border-b border-[#343832]">
              {recentActivity.map((ev) => (
                <li key={ev.id} className="py-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#E8E9E4]">{ev.title}</span>
                    <span className="font-mono-tabular text-[11px] text-[#737970]">
                      {ev.provenance}
                    </span>
                  </div>
                  <p className="mt-1 text-[#A1A59D] leading-relaxed">{ev.description}</p>
                </li>
              ))}
            </ul>
          )}
        </TgFrame>
      </div>
    </div>
  );
}
