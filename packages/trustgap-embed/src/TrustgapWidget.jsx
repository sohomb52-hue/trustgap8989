import { useEffect, useState } from 'react';
import './embed.css';

const ENTRY_TABS = [
  { id: 'url', label: 'URL' },
  { id: 'message', label: 'Message' },
  { id: 'file', label: 'File' },
  { id: 'qr', label: 'QR Code' },
];

export function TrustgapWidget({
  apiBaseUrl = 'http://localhost:8080',
  theme = 'dark',
  mode = 'compact',
  defaultEntry = 'url',
  fullAppUrl = '',
  authToken = null,
  onAnalysisComplete,
}) {
  const [activeTab, setActiveTab] = useState(defaultEntry);
  const [urlValue, setUrlValue] = useState('');
  const [messageValue, setMessageValue] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [jobState, setJobState] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const normalizedBase = apiBaseUrl.replace(/\/+$/, '');

  useEffect(() => {
    setActiveTab(defaultEntry);
  }, [defaultEntry]);

  const pollJob = async (jobId, signal) => {
    for (let i = 0; i < 30; i += 1) {
      if (signal.aborted) return;
      const headers = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const statusResp = await fetch(`${normalizedBase}/api/v1/analysis/${jobId}/status`, {
        credentials: 'include',
        headers,
        signal,
      });
      if (!statusResp.ok) throw new Error(`Status check failed (${statusResp.status})`);
      const statusData = await statusResp.json();
      setJobState(statusData);

      if (statusData.status === 'completed') {
        const resResp = await fetch(`${normalizedBase}/api/v1/analysis/${jobId}`, {
          credentials: 'include',
          headers,
          signal,
        });
        if (!resResp.ok) throw new Error(`Result fetch failed (${resResp.status})`);
        const analysisData = await resResp.json();
        setResult(analysisData);
        if (onAnalysisComplete) onAnalysisComplete(analysisData);
        return;
      }
      if (statusData.status === 'failed') {
        throw new Error(statusData.error_message || 'Analysis failed');
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error('Analysis timed out while waiting for completion');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setJobState(null);
    setSubmitting(true);

    const controller = new AbortController();

    try {
      const headers = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      let endpoint = '';
      let fetchOpts = { method: 'POST', credentials: 'include', headers, signal: controller.signal };

      if (activeTab === 'url') {
        if (!urlValue.trim()) throw new Error('Enter an HTTP or HTTPS URL to inspect.');
        endpoint = `${normalizedBase}/api/v1/analyze/url`;
        headers['Content-Type'] = 'application/json';
        fetchOpts.body = JSON.stringify({ url: urlValue.trim() });
      } else if (activeTab === 'message') {
        if (!messageValue.trim()) throw new Error('Paste a message or email excerpt to inspect.');
        endpoint = `${normalizedBase}/api/v1/analyze/message`;
        headers['Content-Type'] = 'application/json';
        fetchOpts.body = JSON.stringify({ content: messageValue.trim(), channel: 'message' });
      } else {
        if (!selectedFile) throw new Error('Select a file or QR image to upload.');
        const fd = new FormData();
        fd.append('file', selectedFile);
        endpoint =
          activeTab === 'qr'
            ? `${normalizedBase}/api/v1/analyze/qr`
            : `${normalizedBase}/api/v1/analyze/file`;
        fetchOpts.body = fd;
      }

      const resp = await fetch(endpoint, fetchOpts);
      if (!resp.ok) {
        let msg = `Request rejected (${resp.status})`;
        try {
          const errBody = await resp.json();
          if (errBody?.error?.message) msg = errBody.error.message;
        } catch {
          // ignore
        }
        throw new Error(msg);
      }

      const job = await resp.json();
      setJobState(job);
      await pollJob(job.job_id, controller.signal);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Unable to reach TRUSTGAP API');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const investigationLink =
    fullAppUrl && result?.investigation_id
      ? `${fullAppUrl.replace(/\/+$/, '')}/?investigation=${encodeURIComponent(result.investigation_id)}`
      : null;

  return (
    <div className="tgw-root" data-theme={theme} data-mode={mode}>
      <div className="tgw-header">
        <p className="tgw-brand">TRUSTGAP Evidence Check</p>
        <span className="tgw-mode-note">{mode === 'compact' ? 'Quick Triage' : 'Full Triage'}</span>
      </div>

      <div className="tgw-tabs" role="tablist" aria-label="Evidence type">
        {ENTRY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            data-active={activeTab === tab.id ? 'true' : 'false'}
            className="tgw-tab"
            onClick={() => {
              setActiveTab(tab.id);
              setError('');
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form className="tgw-form" onSubmit={handleSubmit}>
        {activeTab === 'url' && (
          <input
            type="url"
            className="tgw-input"
            placeholder="https://suspicious-domain.example/login"
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            aria-label="Suspicious URL"
          />
        )}

        {activeTab === 'message' && (
          <textarea
            className="tgw-textarea"
            placeholder="Paste suspicious SMS, WhatsApp, or email text..."
            value={messageValue}
            onChange={(e) => setMessageValue(e.target.value)}
            aria-label="Suspicious message content"
          />
        )}

        {(activeTab === 'file' || activeTab === 'qr') && (
          <input
            type="file"
            className="tgw-file-input"
            accept={activeTab === 'qr' ? 'image/png,image/jpeg,image/webp' : '.png,.jpg,.jpeg,.webp,.pdf,.txt,.eml'}
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            aria-label={activeTab === 'qr' ? 'Upload QR image' : 'Upload document or screenshot'}
          />
        )}

        <div className="tgw-actions">
          <button type="submit" className="tgw-submit" disabled={submitting}>
            {submitting
              ? jobState
                ? `Analyzing (${jobState.progress_percent || 0}%)`
                : 'Submitting...'
              : 'Analyze Evidence'}
          </button>
          {investigationLink && (
            <a href={investigationLink} target="_blank" rel="noopener noreferrer" className="tgw-link">
              Open Full Investigation
            </a>
          )}
        </div>
      </form>

      {error && (
        <div className="tgw-error" role="alert">
          {error}
        </div>
      )}

      {result && (
        <div className="tgw-result">
          <div className="tgw-result-meta">
            <span className="tgw-risk-label">Risk: {String(result.risk_level || 'unknown').toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span>Confidence: {Math.round((result.confidence || 0) * 100)}%</span>
            <span aria-hidden="true">·</span>
            <span>{result.analysis_type}</span>
          </div>
          <div style={{ fontSize: '13px' }}>{result.summary}</div>
          {Array.isArray(result.limitations) && result.limitations.length > 0 && (
            <div style={{ fontSize: '12px', marginTop: '6px', color: 'var(--tgw-muted)' }}>
              Note: {result.limitations[0]}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
