import { RISK_VISUALS } from './ui';

export function RiskSummaryLine({ level, score, confidence }) {
  const cfg = RISK_VISUALS[level] || RISK_VISUALS.insufficient_evidence;
  const Icon = cfg.Icon;

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
      <span className={`inline-flex items-center gap-1.5 font-semibold ${cfg.textClass}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{cfg.label}</span>
      </span>
      {typeof score === 'number' && level !== 'insufficient_evidence' && (
        <>
          <span className="text-[#343832]" aria-hidden="true">
            /
          </span>
          <span className="font-mono-tabular text-[#E8E9E4]">
            Score {score.toFixed(1)}/100
          </span>
        </>
      )}
      {typeof confidence === 'number' && (
        <>
          <span className="text-[#343832]" aria-hidden="true">
            /
          </span>
          <span className="font-mono-tabular text-[#A1A59D]">
            Confidence {Math.round(confidence * 100)}%
          </span>
        </>
      )}
    </div>
  );
}
