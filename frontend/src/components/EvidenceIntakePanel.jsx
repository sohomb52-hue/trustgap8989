import { useCallback, useState } from 'react';
import {
  FileText,
  Globe,
  Image,
  Mail,
  MessageSquare,
  QrCode,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useJobPolling } from '../hooks/useJobPolling';
import { trustgapApi } from '../services/apiClient';
import { TechnicalLabel, TgButton, TgFrame } from './ui';

const MODES = [
  { id: 'url', label: 'URL', Icon: Globe },
  { id: 'message', label: 'Message', Icon: MessageSquare },
  { id: 'email', label: 'Email', Icon: Mail },
  { id: 'screenshot', label: 'Screenshot', Icon: Image },
  { id: 'document', label: 'Document', Icon: FileText },
  { id: 'qr', label: 'QR Code', Icon: QrCode },
];

export function EvidenceIntakePanel({ investigationId, onAnalysisFinished, onOpenSettings }) {
  const { backendStatus, user } = useAuth();
  const [mode, setMode] = useState('url');
  const [urlInput, setUrlInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [headersInput, setHeadersInput] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [targetCaseId, setTargetCaseId] = useState(investigationId || '');
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [activeJobId, setActiveJobId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleJobDone = useCallback(
    (jobStatus) => {
      if (onAnalysisFinished) onAnalysisFinished(jobStatus);
    },
    [onAnalysisFinished]
  );

  const { job } = useJobPolling(activeJobId, handleJobDone);

  const isFileMode = ['screenshot', 'document', 'qr'].includes(mode);
  const disabled = backendStatus !== 'connected' || !user || submitting;
  const effectiveInvestigationId = investigationId || targetCaseId.trim() || null;

  const acceptForMode =
    mode === 'qr'
      ? 'image/png,image/jpeg,image/webp'
      : mode === 'screenshot'
        ? 'image/png,image/jpeg,image/webp'
        : '.pdf,.txt,.eml,.png,.jpg,.jpeg,.webp';

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) {
      setFile(dropped);
      setError('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    setActiveJobId(null);

    try {
      let jobRes;
      if (mode === 'url') {
        jobRes = await trustgapApi.analyzeUrl({
          investigation_id: effectiveInvestigationId,
          url: urlInput.trim(),
          source_label: sourceLabel.trim() || null,
        });
      } else if (mode === 'message' || mode === 'email') {
        jobRes = await trustgapApi.analyzeMessage({
          investigation_id: effectiveInvestigationId,
          content: messageInput,
          channel: mode === 'email' ? 'email' : 'message',
          headers: mode === 'email' ? headersInput.trim() || null : null,
          source_label: sourceLabel.trim() || null,
        });
      } else {
        if (!file) throw new Error('Select or drop a file artifact to analyze.');
        const fd = new FormData();
        if (effectiveInvestigationId) fd.append('investigation_id', effectiveInvestigationId);
        if (sourceLabel.trim()) fd.append('source_label', sourceLabel.trim());
        fd.append('file', file);
        jobRes =
          mode === 'qr'
            ? await trustgapApi.analyzeQr(fd)
            : await trustgapApi.analyzeFile(fd);
      }

      setActiveJobId(jobRes.job_id);
      setUrlInput('');
      setMessageInput('');
      setHeadersInput('');
      setSourceLabel('');
      setFile(null);
    } catch (err) {
      setError(err.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <TgFrame className="py-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#343832] pb-5">
        <div>
          <TechnicalLabel tone="silver">EVIDENCE SUBMISSION</TechnicalLabel>
          <h3 className="mt-1 font-display text-lg font-semibold text-[#E8E9E4]">
            Start or Extend an Investigation
          </h3>
          <p className="mt-1 text-xs text-[#A1A59D]">
            Artifacts enter the Rust background analysis pipeline with SSRF, MIME, and provenance
            enforcement.
          </p>
        </div>

        {/* Open bottom-ruled artifact selector */}
        <div
          className="flex flex-wrap gap-4 border-b border-[#343832]"
          role="tablist"
          aria-label="Evidence type"
        >
          {MODES.map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMode(id);
                  setFile(null);
                  setError('');
                }}
                className={`inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                    : 'border-transparent text-[#A1A59D] hover:text-[#CFD6D2]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {(backendStatus !== 'connected' || !user) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-b border-l-2 border-[#D4A05C] bg-[#171916] px-4 py-3 text-xs text-[#D4A05C]">
          <span>
            Live submission requires a connected Rust backend and authenticated session.
          </span>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-semibold text-[#E8E9E4] hover:underline cursor-pointer"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {mode === 'url' && (
          <div>
            <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">
              SUSPICIOUS URL
            </label>
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example-portal.tld/verify"
              className="tg-underline-input mt-1.5 py-2.5 font-mono-tabular text-sm placeholder:text-[#737970]"
            />
          </div>
        )}

        {(mode === 'message' || mode === 'email') && (
          <div className="space-y-5">
            <div>
              <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">
                {mode === 'email' ? 'EMAIL BODY CONTENT' : 'SMS / WHATSAPP / CHAT TRANSCRIPT'}
              </label>
              <textarea
                required
                rows={5}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder={
                  mode === 'email'
                    ? 'Paste the suspicious email text or phishing notice...'
                    : 'Paste suspicious SMS, WhatsApp, or job recruitment message...'
                }
                className="tg-underline-input mt-1.5 py-2.5 text-sm placeholder:text-[#737970]"
              />
            </div>

            {mode === 'email' && (
              <div>
                <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">
                  RAW EMAIL HEADERS (OPTIONAL — SPF / DKIM / REPLY-TO ANALYSIS)
                </label>
                <textarea
                  rows={3}
                  value={headersInput}
                  onChange={(e) => setHeadersInput(e.target.value)}
                  placeholder="From: ...&#10;Reply-To: ...&#10;Authentication-Results: ..."
                  className="tg-underline-input mt-1.5 py-2 font-mono-tabular text-xs placeholder:text-[#737970]"
                />
              </div>
            )}
          </div>
        )}

        {isFileMode && (
          <div>
            <label className="block font-mono-tabular text-[11px] text-[#CFD6D2] mb-2">
              {mode === 'qr'
                ? 'QR CODE IMAGE (PNG, JPEG, WEBP)'
                : mode === 'screenshot'
                  ? 'CONVERSATION OR PAYMENT SCREENSHOT (PNG, JPEG, WEBP)'
                  : 'DOCUMENT OR EMAIL FILE (PDF, EML, TXT, PNG, JPEG)'}
            </label>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center border-t border-b border-dashed py-8 px-4 text-center cursor-pointer transition-colors ${
                dragActive
                  ? 'border-[#C8D76A] bg-[#20231F]'
                  : 'border-[#343832] hover:border-[#CFD6D2]'
              }`}
            >
              <UploadCloud className="h-6 w-6 text-[#A1A59D]" aria-hidden="true" />
              <div className="mt-2 text-xs font-medium text-[#E8E9E4]">
                {file ? file.name : 'Drop artifact here or click to browse'}
              </div>
              <div className="mt-1 font-mono-tabular text-[11px] text-[#737970]">
                Magic-byte verified · SHA-256 hashed · {acceptForMode}
              </div>
              <input
                type="file"
                accept={acceptForMode}
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </div>
        )}

        {/* Optional Analysis Settings */}
        <div className="grid grid-cols-1 gap-6 border-t border-[#343832] pt-5 sm:grid-cols-2">
          <div>
            <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">
              SOURCE LABEL (OPTIONAL)
            </label>
            <input
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="e.g., WhatsApp HR message, Onboarding portal"
              className="tg-underline-input mt-1.5 py-2 text-xs placeholder:text-[#737970]"
            />
          </div>

          {!investigationId && (
            <div>
              <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">
                ATTACH TO INVESTIGATION ID (OPTIONAL)
              </label>
              <input
                type="text"
                value={targetCaseId}
                onChange={(e) => setTargetCaseId(e.target.value)}
                placeholder="Leave blank to open a new case"
                className="tg-underline-input mt-1.5 py-2 font-mono-tabular text-xs placeholder:text-[#737970]"
              />
            </div>
          )}
        </div>

        {error && (
          <div className="border-t border-b border-l-2 border-[#D85D55] bg-[#171916] px-3.5 py-2.5 text-xs text-[#D85D55]">
            {error}
          </div>
        )}

        {job && (
          <div className="border-t border-b border-[#343832] py-3 text-xs space-y-2">
            <div className="flex items-center justify-between text-[#E8E9E4]">
              <span className="font-mono-tabular">JOB {job.job_id.slice(0, 8)}</span>
              <span className="font-mono-tabular text-[#C8D76A]">
                {job.status} · {job.progress_percent}%
              </span>
            </div>
            <div className="h-1 w-full bg-[#20231F]">
              <div
                className="h-full bg-[#C8D76A] transition-all duration-300"
                style={{ width: `${job.progress_percent || 0}%` }}
              />
            </div>
            <div className="font-mono-tabular text-[11px] text-[#737970]">
              STAGE: {job.current_stage}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#343832] pt-4">
          <TechnicalLabel tone="silver">SERVER-SIDE DETERMINISTIC + SEMANTIC PIPELINE</TechnicalLabel>
          <TgButton type="submit" variant="primary" glyph="->" disabled={disabled}>
            {submitting ? 'Queuing Analysis...' : 'Begin Investigation'}
          </TgButton>
        </div>
      </form>
    </TgFrame>
  );
}
