import { useCallback, useState } from 'react';
import { FileUp, Globe, MessageSquare, QrCode } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useJobPolling } from '../hooks/useJobPolling';
import { trustgapApi } from '../services/apiClient';

const MODES = [
  { id: 'url', label: 'URL Analysis', Icon: Globe },
  { id: 'message', label: 'Message / Email', Icon: MessageSquare },
  { id: 'file', label: 'Document / Screenshot', Icon: FileUp },
  { id: 'qr', label: 'QR Code Image', Icon: QrCode },
];

export function EvidenceIntakePanel({ investigationId, onAnalysisFinished }) {
  const { backendStatus, user } = useAuth();
  const [mode, setMode] = useState('url');
  const [urlInput, setUrlInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [headersInput, setHeadersInput] = useState('');
  const [channel, setChannel] = useState('message');
  const [sourceLabel, setSourceLabel] = useState('');
  const [file, setFile] = useState(null);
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

  const disabled = backendStatus !== 'connected' || !user || submitting;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    setActiveJobId(null);

    try {
      let jobRes;
      if (mode === 'url') {
        jobRes = await trustgapApi.analyzeUrl({
          investigation_id: investigationId || null,
          url: urlInput.trim(),
          source_label: sourceLabel.trim() || null,
        });
      } else if (mode === 'message') {
        jobRes = await trustgapApi.analyzeMessage({
          investigation_id: investigationId || null,
          content: messageInput,
          channel,
          headers: headersInput.trim() || null,
          source_label: sourceLabel.trim() || null,
        });
      } else {
        if (!file) throw new Error('Select a file to upload.');
        const fd = new FormData();
        if (investigationId) fd.append('investigation_id', investigationId);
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
    <div className="rounded-lg border border-slate-800 bg-[#131C2E] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-semibold text-white">Evidence Intake</h3>
          <p className="text-xs text-slate-400">
            Submit artifacts to the Rust analysis queue. Returns a tracked job ID immediately.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-md border border-slate-800 bg-[#0B1120] p-1">
          {MODES.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                setError('');
              }}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                mode === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {backendStatus !== 'connected' || !user ? (
        <div className="mt-4 rounded border border-amber-800/50 bg-amber-950/20 px-4 py-3 text-xs text-amber-300">
          Live evidence submission requires an active connection and authenticated session with the
          TRUSTGAP Rust backend.
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-300">
            Source Label (optional)
          </label>
          <input
            type="text"
            value={sourceLabel}
            onChange={(e) => setSourceLabel(e.target.value)}
            placeholder="e.g., WhatsApp HR message, Onboarding portal URL"
            className="mt-1 w-full rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </div>

        {mode === 'url' && (
          <div>
            <label className="block text-xs font-medium text-slate-300">Suspicious URL</label>
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example-portal.tld/verify"
              className="mt-1 w-full rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-tabular text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>
        )}

        {mode === 'message' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-slate-300">Channel:</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1 text-xs text-slate-200"
              >
                <option value="message">SMS / Chat</option>
                <option value="email">Email</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Message Content</label>
              <textarea
                required
                rows={5}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder="Paste suspicious email body, SMS, or WhatsApp transcript..."
                className="mt-1 w-full rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            {channel === 'email' && (
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Raw Email Headers (optional)
                </label>
                <textarea
                  rows={3}
                  value={headersInput}
                  onChange={(e) => setHeadersInput(e.target.value)}
                  placeholder="From: ...&#10;Reply-To: ...&#10;Authentication-Results: ..."
                  className="mt-1 w-full rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}
          </div>
        )}

        {(mode === 'file' || mode === 'qr') && (
          <div>
            <label className="block text-xs font-medium text-slate-300">
              {mode === 'qr'
                ? 'Upload QR Image (PNG, JPEG, WEBP)'
                : 'Upload Screenshot or Document (PNG, JPEG, WEBP, PDF, TXT, EML)'}
            </label>
            <input
              type="file"
              required
              accept={
                mode === 'qr'
                  ? 'image/png,image/jpeg,image/webp'
                  : '.png,.jpg,.jpeg,.webp,.pdf,.txt,.eml'
              }
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="mt-1.5 block w-full text-sm text-slate-300 file:mr-4 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-100 hover:file:bg-slate-700"
            />
          </div>
        )}

        {error && (
          <div className="rounded border border-red-900/60 bg-red-950/30 px-3 py-2 text-xs text-red-400">
            {error}
          </div>
        )}

        {job && (
          <div className="rounded border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 text-xs">
            <div className="flex items-center justify-between text-slate-300">
              <span className="font-mono-tabular">Job {job.job_id.slice(0, 8)}</span>
              <span className="font-mono-tabular">
                {job.status} · {job.progress_percent}%
              </span>
            </div>
            <div className="mt-1 text-slate-400">Stage: {job.current_stage}</div>
          </div>
        )}

        <button
          type="submit"
          disabled={disabled}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Queuing Analysis...' : 'Run Security Analysis'}
        </button>
      </form>
    </div>
  );
}
