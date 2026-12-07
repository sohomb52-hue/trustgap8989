import { AlertCircle, AlertTriangle, CheckCircle2, HelpCircle, Info, Loader2, X } from 'lucide-react';
import { useState } from 'react';

export function TgButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 rounded-[3px] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8D76A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101110] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  const variants = {
    primary: 'bg-[#C8D76A] text-[#101110] font-semibold hover:bg-[#d6e47c]',
    secondary:
      'bg-transparent border border-[#343832] text-[#E8E9E4] hover:border-[#A1A59D] hover:bg-[#171916]',
    tertiary: 'bg-transparent text-[#A1A59D] hover:text-[#E8E9E4] px-2',
    danger: 'bg-[#D85D55]/15 border border-[#D85D55]/50 text-[#D85D55] hover:bg-[#D85D55]/25',
  };

  return (
    <button
      className={`${base} ${sizes[size] || sizes.md} ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function TechnicalLabel({ children, className = '' }) {
  return (
    <span className={`font-mono-tabular text-[11px] tracking-[0.04em] text-[#737970] ${className}`}>
      {children}
    </span>
  );
}

export const RISK_VISUALS = {
  low: { label: 'Low Risk', color: '#C8D76A', textClass: 'text-[#C8D76A]', Icon: CheckCircle2 },
  moderate: {
    label: 'Moderate Risk',
    color: '#D4A05C',
    textClass: 'text-[#D4A05C]',
    Icon: AlertTriangle,
  },
  high: { label: 'High Risk', color: '#D4A05C', textClass: 'text-[#D4A05C]', Icon: AlertTriangle },
  critical: { label: 'Critical Warning', color: '#D85D55', textClass: 'text-[#D85D55]', Icon: AlertCircle },
  insufficient_evidence: {
    label: 'Insufficient Evidence',
    color: '#737970',
    textClass: 'text-[#A1A59D]',
    Icon: HelpCircle,
  },
};

export function RiskIndicatorBar({ label, score, status, weight }) {
  const clamped = Math.max(0, Math.min(100, Number(score || 0)));
  const vis = RISK_VISUALS[status] || RISK_VISUALS.insufficient_evidence;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#E8E9E4]">{label}</span>
        <span className="font-mono-tabular text-[#A1A59D]">
          {clamped.toFixed(0)}/100 · <span className={vis.textClass}>{vis.label}</span>
          {typeof weight === 'number' ? ` · ${Math.round(weight * 100)}% wt` : ''}
        </span>
      </div>
      <div className="h-1.5 w-full bg-[#101110] border border-[#343832]">
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${clamped}%`, backgroundColor: vis.color }}
        />
      </div>
    </div>
  );
}

export function ForensicTooltip({ term, definition }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center gap-1">
      <span className="border-b border-dotted border-[#737970] text-[#E8E9E4]">{term}</span>
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        className="text-[#7896AE] hover:text-[#E8E9E4] focus-visible:outline-none"
        aria-label={`Explain ${term}`}
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-0 z-30 mb-2 w-64 border border-[#343832] bg-[#20231F] p-2.5 text-xs leading-relaxed text-[#E8E9E4] shadow-lg"
        >
          {definition}
        </span>
      )}
    </span>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="border border-[#343832] bg-[#171916] px-6 py-14 text-center">
      <h3 className="font-display text-base font-semibold text-[#E8E9E4]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#A1A59D]">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <TgButton variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </TgButton>
        </div>
      )}
    </div>
  );
}

export function LoadingState({ label = 'Loading forensic records...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 border border-[#343832] bg-[#171916] px-6 py-12 text-xs text-[#A1A59D]">
      <Loader2 className="h-4 w-4 animate-spin text-[#C8D76A]" aria-hidden="true" />
      <span className="font-mono-tabular">{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 border border-[#D85D55]/50 bg-[#D85D55]/10 px-4 py-3 text-xs text-[#E8E9E4]"
    >
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 text-[#D85D55]" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <TgButton variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </TgButton>
      )}
    </div>
  );
}

export function TgModal({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg border border-[#343832] bg-[#171916]">
        <div className="flex items-center justify-between border-b border-[#343832] px-5 py-3.5">
          <h3 className="font-display text-sm font-semibold text-[#E8E9E4]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-[#A1A59D] hover:text-[#E8E9E4]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
