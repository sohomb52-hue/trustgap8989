import { AlertCircle, AlertTriangle, CheckCircle2, HelpCircle, Info, Loader2, X } from 'lucide-react';
import { useState } from 'react';

const FRAME_TONES = {
  default: {
    bg: 'bg-[#171916]',
    border: 'border-[#343832]',
    bracket: '#CFD6D2',
    bracketOpacity: 0.5,
  },
  dark: {
    bg: 'bg-[#101110]',
    border: 'border-[#343832]',
    bracket: '#CFD6D2',
    bracketOpacity: 0.45,
  },
  elevated: {
    bg: 'bg-[#20231F]',
    border: 'border-[#343832]',
    bracket: '#CFD6D2',
    bracketOpacity: 0.72,
  },
  citron: {
    bg: 'bg-[#171916]',
    border: 'border-[#C8D76A]/60',
    bracket: '#C8D76A',
    bracketOpacity: 0.9,
  },
  amber: {
    bg: 'bg-[#171916]',
    border: 'border-[#D4A05C]/55',
    bracket: '#D4A05C',
    bracketOpacity: 0.85,
  },
  critical: {
    bg: 'bg-[#171916]',
    border: 'border-[#D85D55]/55',
    bracket: '#D85D55',
    bracketOpacity: 0.85,
  },
};

/**
 * Chamfered Bracket Frame — custom precision box with Titanium Silver (#CFD6D2)
 * corner brackets, inner top-edge specular hairline, and single-level matte elevation.
 */
export function TgFrame({
  tone = 'default',
  interactive = false,
  active = false,
  chamfer = true,
  className = '',
  children,
  ...props
}) {
  const cfg = active ? FRAME_TONES.citron : FRAME_TONES[tone] || FRAME_TONES.default;

  return (
    <div
      className={`group relative border ${cfg.bg} ${cfg.border} ${
        chamfer ? 'tg-chamfer-panel' : ''
      } ${
        interactive
          ? 'transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-[#CFD6D2]/60'
          : ''
      } ${className}`}
      {...props}
    >
      {/* Subtle 1px top-edge Titanium Silver specular hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-[#CFD6D2]/25 to-transparent"
      />

      {/* Precision Corner Bracket Ticks */}
      <span
        aria-hidden="true"
        style={{ borderColor: cfg.bracket, opacity: cfg.bracketOpacity }}
        className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t border-l transition-opacity duration-150 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        style={{ borderColor: cfg.bracket, opacity: cfg.bracketOpacity }}
        className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t border-r transition-opacity duration-150 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        style={{ borderColor: cfg.bracket, opacity: cfg.bracketOpacity }}
        className="pointer-events-none absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l transition-opacity duration-150 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        style={{ borderColor: cfg.bracket, opacity: cfg.bracketOpacity }}
        className="pointer-events-none absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r transition-opacity duration-150 group-hover:opacity-100"
      />

      {children}
    </div>
  );
}

/**
 * Tactile Split Button — chamfered tactical silhouette with optional hairline-divided
 * action glyph compartment and GPU-composited directional shift.
 */
export function TgButton({
  variant = 'primary',
  size = 'md',
  glyph,
  className = '',
  children,
  ...props
}) {
  const base =
    'group relative inline-flex items-stretch justify-center font-medium transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] tg-chamfer-btn whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8D76A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101110] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer';

  const sizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-sm',
  };

  const labelPad = {
    sm: 'px-3 py-1.5',
    md: 'px-4 py-2',
    lg: 'px-5 py-2.5',
  };

  const glyphPad = {
    sm: 'px-2 py-1.5',
    md: 'px-2.5 py-2',
    lg: 'px-3 py-2.5',
  };

  const variants = {
    primary:
      'bg-[#C8D76A] text-[#101110] font-semibold border border-[#C8D76A] hover:bg-[#d7e57d] active:translate-y-px',
    secondary:
      'bg-[#171916] border border-[#343832] text-[#E8E9E4] hover:border-[#CFD6D2]/70 hover:bg-[#20231F] active:translate-y-px',
    silver:
      'bg-[#20231F] border border-[#CFD6D2]/60 text-[#CFD6D2] hover:bg-[#CFD6D2] hover:text-[#101110] active:translate-y-px',
    tertiary: 'bg-transparent text-[#A1A59D] hover:text-[#CFD6D2] border border-transparent',
    danger:
      'bg-[#D85D55]/15 border border-[#D85D55]/60 text-[#D85D55] hover:bg-[#D85D55]/25 active:translate-y-px',
  };

  const dividerColor =
    variant === 'primary'
      ? 'border-[#101110]/25'
      : variant === 'danger'
        ? 'border-[#D85D55]/35'
        : 'border-[#343832] group-hover:border-[#CFD6D2]/40';

  return (
    <button
      className={`${base} ${sizes[size] || sizes.md} ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      <span className={`inline-flex items-center gap-2 ${labelPad[size] || labelPad.md}`}>
        {children}
      </span>
      {glyph && (
        <span
          className={`inline-flex items-center justify-center border-l ${dividerColor} ${
            glyphPad[size] || glyphPad.md
          } font-mono-tabular transition-transform duration-150 group-hover:translate-x-0.5`}
          aria-hidden="true"
        >
          {glyph}
        </span>
      )}
    </button>
  );
}

export function TechnicalLabel({ children, tone = 'muted', className = '' }) {
  const toneClass =
    tone === 'silver'
      ? 'text-[#CFD6D2]'
      : tone === 'citron'
        ? 'text-[#C8D76A]'
        : 'text-[#737970]';

  return (
    <span className={`font-mono-tabular text-[11px] tracking-[0.06em] ${toneClass} ${className}`}>
      {children}
    </span>
  );
}

export function AsciiSchematic({ lines = [], caption, className = '' }) {
  return (
    <div className={`border border-[#343832] bg-[#101110] p-3.5 ${className}`}>
      {caption && (
        <div className="mb-2 flex items-center justify-between border-b border-[#343832] pb-1.5 font-mono-tabular text-[10px] tracking-[0.06em] text-[#CFD6D2]">
          <span>{caption}</span>
          <span className="text-[#737970]">ASCII TELEMETRY</span>
        </div>
      )}
      <pre className="tg-ascii-surface overflow-x-auto text-[11px] text-[#A1A59D]">
        {lines.map((line, i) => (
          <div key={i} className={line.toneClass || 'text-[#A1A59D]'}>
            {typeof line === 'string' ? line : line.text}
          </div>
        ))}
      </pre>
    </div>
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
    color: '#CFD6D2',
    textClass: 'text-[#CFD6D2]',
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
      <div className="h-1.5 w-full border border-[#343832] bg-[#101110]">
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
      <span className="border-b border-dotted border-[#CFD6D2]/50 text-[#E8E9E4]">{term}</span>
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        className="text-[#7896AE] hover:text-[#CFD6D2] focus-visible:outline-none cursor-pointer"
        aria-label={`Explain ${term}`}
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-0 z-30 mb-2 w-64 border border-[#CFD6D2]/40 bg-[#20231F] p-2.5 text-xs leading-relaxed text-[#E8E9E4] shadow-lg"
        >
          {definition}
        </span>
      )}
    </span>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <TgFrame className="px-6 py-14 text-center">
      <h3 className="font-display text-base font-semibold text-[#E8E9E4]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#A1A59D]">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <TgButton variant="primary" size="sm" glyph="->" onClick={onAction}>
            {actionLabel}
          </TgButton>
        </div>
      )}
    </TgFrame>
  );
}

export function LoadingState({ label = 'Loading forensic records...' }) {
  return (
    <TgFrame className="flex items-center justify-center gap-2.5 px-6 py-12 text-xs text-[#CFD6D2]">
      <Loader2 className="h-4 w-4 animate-spin text-[#C8D76A]" aria-hidden="true" />
      <span className="font-mono-tabular">{label}</span>
    </TgFrame>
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
      <TgFrame tone="elevated" className="w-full max-w-lg">
        <div className="flex items-center justify-between border-b border-[#343832] px-5 py-3.5">
          <h3 className="font-display text-sm font-semibold text-[#E8E9E4]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-[#A1A59D] hover:text-[#CFD6D2] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </TgFrame>
    </div>
  );
}
