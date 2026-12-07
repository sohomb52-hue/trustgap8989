import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';

const LEVEL_MAP = {
  low: {
    label: 'Low Risk',
    color: 'text-emerald-400',
    Icon: CheckCircle2,
  },
  moderate: {
    label: 'Moderate Risk',
    color: 'text-amber-400',
    Icon: AlertTriangle,
  },
  high: {
    label: 'High Risk',
    color: 'text-red-400',
    Icon: ShieldAlert,
  },
  critical: {
    label: 'Critical Risk',
    color: 'text-red-500',
    Icon: ShieldAlert,
  },
  insufficient_evidence: {
    label: 'Insufficient Evidence',
    color: 'text-slate-400',
    Icon: HelpCircle,
  },
};

export function RiskSummaryLine({ level, score, confidence }) {
  const cfg = LEVEL_MAP[level] || LEVEL_MAP.insufficient_evidence;
  const Icon = cfg.Icon;

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
      <span className={`inline-flex items-center gap-1.5 font-semibold ${cfg.color}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{cfg.label}</span>
      </span>
      {typeof score === 'number' && level !== 'insufficient_evidence' && (
        <>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono-tabular text-slate-300">
            Score {score.toFixed(1)}/100
          </span>
        </>
      )}
      {typeof confidence === 'number' && (
        <>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono-tabular text-slate-400">
            Confidence {Math.round(confidence * 100)}%
          </span>
        </>
      )}
    </div>
  );
}
