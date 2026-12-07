import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trustgapApi } from '../services/apiClient';
import { CyberTopographyBackdrop } from '../components/CyberTopographyBackdrop';
import { AsciiSchematic, ErrorState, TechnicalLabel, TgButton } from '../components/ui';

const CHANNELS = [
  { id: 'url', label: 'Suspicious URL / Redirect', hint: 'https://example-verify.tld/login' },
  { id: 'message', label: 'SMS / Chat Pretext', hint: 'Paste the exact message text or lure...' },
  { id: 'email', label: 'Email Header / Thread', hint: 'Paste raw headers or suspicious email body...' },
  { id: 'multi', label: 'Multi-Artifact Case Brief', hint: 'Describe the sequence of links, senders, and payment requests...' },
];

export function InvestigationBriefPage({ onLaunchWorkspace }) {
  const { user, backendStatus } = useAuth();
  const [channel, setChannel] = useState('url');
  const [title, setTitle] = useState('');
  const [payload, setPayload] = useState('');
  const [urgency, setUrgency] = useState('standard');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const selectedChannel = CHANNELS.find((c) => c.id === channel) || CHANNELS[0];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedTitle = title.trim();
    const trimmedPayload = payload.trim();

    if (trimmedTitle.length < 4) {
      setError('Enter a concise investigation title (at least 4 characters).');
      return;
    }
    if (trimmedPayload.length < 6) {
      setError('Provide a suspicious URL, message excerpt, or artifact brief to stage.');
      return;
    }
    if (channel === 'url' && !/^https?:\/\//i.test(trimmedPayload)) {
      setError('URL submissions must begin with http:// or https:// for SSRF validation.');
      return;
    }

    setSubmitting(true);
    try {
      if (backendStatus === 'connected' && user) {
        const created = await trustgapApi.createInvestigation({
          title: trimmedTitle,
          description: `[${urgency.toUpperCase()} BRIEF · ${channel.toUpperCase()}] ${trimmedPayload.slice(0, 220)}`,
        });

        if (channel === 'url') {
          await trustgapApi.analyzeUrl({
            investigation_id: created.id,
            url: trimmedPayload,
            source_label: trimmedTitle,
          });
        } else {
          await trustgapApi.analyzeMessage({
            investigation_id: created.id,
            content: trimmedPayload,
            source_label: trimmedTitle,
          });
        }

        setReceipt({
          mode: 'live',
          caseId: created.id,
          title: created.title,
          channel,
          urgency,
          timestamp: new Date().toISOString(),
        });
      } else {
        setReceipt({
          mode: 'staged',
          caseId: null,
          title: trimmedTitle,
          channel,
          urgency,
          payloadPreview: trimmedPayload.slice(0, 120),
          timestamp: new Date().toISOString(),
        });
      }
    } catch (err) {
      setError(err.message || 'Unable to submit investigation brief.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative text-[#E8E9E4] py-16 lg:py-24 overflow-hidden">
      <CyberTopographyBackdrop variant="studio" />

      <div className="relative z-10 mx-auto max-w-[1360px] px-5 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left Open Editorial Framing */}
          <div className="lg:col-span-5 space-y-6">
            <TechnicalLabel tone="silver">06 · INVESTIGATION BRIEF &amp; TRIAGE</TechnicalLabel>
            <h1 className="font-display text-4xl font-bold text-[#E8E9E4] sm:text-5xl [text-wrap:balance]">
              Open a Structured Forensic Brief
            </h1>
            <p className="text-base leading-relaxed text-[#A1A59D]">
              Stage a suspicious URL, phishing message, or multi-stage fraud sequence. Signed-in
              workspaces dispatch directly into the live Rust SSRF and behavioral engine; offline
              sessions prepare a validated brief ready for Sandbox or workspace launch.
            </p>

            <AsciiSchematic
              caption="TRIAGE INTAKE CONTRACT"
              lines={[
                { text: '┌── VALIDATION BOUNDARY ───────────────────────┐', toneClass: 'text-[#CFD6D2]' },
                { text: '│ 1. Scheme & syntax guard (http/https only)   │', toneClass: 'text-[#A1A59D]' },
                { text: '│ 2. No fake results when backend is offline   │', toneClass: 'text-[#C8D76A]' },
                { text: '│ 3. Immediate handoff to Attack Graph Console │', toneClass: 'text-[#7896AE]' },
                { text: '└──────────────────────────────────────────────┘', toneClass: 'text-[#343832]' },
              ]}
            />

            <div className="border-t border-[#343832] pt-4 space-y-1.5">
              <TechnicalLabel>RUNTIME CONNECTION</TechnicalLabel>
              <div className="font-mono-tabular text-xs text-[#CFD6D2]">
                {backendStatus === 'connected' && user
                  ? `CONNECTED AS ${user.email} · LIVE RUST DISPATCH READY`
                  : 'BACKEND OFFLINE OR GUEST SESSION · VALIDATED STAGING MODE'}
              </div>
            </div>
          </div>

          {/* Right Unboxed Underline Form / Confirmation */}
          <div className="lg:col-span-7 lg:border-l lg:border-[#343832] lg:pl-10">
            {receipt ? (
              <div className="space-y-6">
                <div className="flex items-center gap-3 border-b border-[#343832] pb-4 text-[#C8D76A]">
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="font-mono-tabular text-xs font-semibold">
                    {receipt.mode === 'live'
                      ? 'INVESTIGATION CREATED & QUEUED IN RUST ENGINE'
                      : 'TRIAGE BRIEF VALIDATED & STAGED'}
                  </span>
                </div>

                <h2 className="font-display text-2xl font-bold text-[#E8E9E4]">
                  {receipt.title}
                </h2>

                <pre className="tg-ascii-surface overflow-x-auto border-t border-b border-[#343832] py-4 text-xs text-[#CFD6D2]">
{`┌─ BRIEF RECEIPT ───────────────────────────────────────────────┐
│ MODE      : ${receipt.mode.toUpperCase().padEnd(49, ' ')} │
│ CHANNEL   : ${receipt.channel.toUpperCase().padEnd(49, ' ')} │
│ PRIORITY  : ${receipt.urgency.toUpperCase().padEnd(49, ' ')} │
│ TIMESTAMP : ${receipt.timestamp.padEnd(49, ' ')} │
└───────────────────────────────────────────────────────────────┘`}
                </pre>

                <p className="text-sm text-[#A1A59D]">
                  {receipt.mode === 'live'
                    ? 'Your artifact has been persisted to PostgreSQL and dispatched for background forensic correlation.'
                    : 'No live Rust server is connected in this preview, so zero artificial risk scores were generated. Open the Investigator Workspace to inspect the Sandbox Dataset or connect a live Rust instance.'}
                </p>

                <div className="flex flex-wrap gap-3 pt-2">
                  <TgButton
                    variant="primary"
                    glyph="->"
                    onClick={() =>
                      onLaunchWorkspace(receipt.caseId ? 'cases' : 'intake', receipt.caseId)
                    }
                  >
                    {receipt.caseId ? 'Open Case in Graph' : 'Open Investigator Workspace'}
                  </TgButton>
                  <TgButton
                    variant="secondary"
                    onClick={() => {
                      setReceipt(null);
                      setTitle('');
                      setPayload('');
                    }}
                  >
                    Prepare Another Brief
                  </TgButton>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-7" noValidate>
                <div className="border-b border-[#343832] pb-4">
                  <TechnicalLabel tone="citron">NEW TRIAGE SUBMISSION</TechnicalLabel>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#E8E9E4]">
                    Artifact &amp; Incident Context
                  </h2>
                </div>

                {error && <ErrorState message={error} />}

                <div className="space-y-3">
                  <div className="font-mono-tabular text-[11px] text-[#CFD6D2]">
                    01 · ARTIFACT CHANNEL
                  </div>
                  <div className="grid grid-cols-1 gap-4 border-b border-[#343832] pb-3 sm:grid-cols-2">
                    {CHANNELS.map((c) => {
                      const active = channel === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setChannel(c.id)}
                          className={`border-l-2 py-1 pl-3 text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                              : 'border-[#343832] text-[#A1A59D] hover:border-[#CFD6D2] hover:text-[#E8E9E4]'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                  <div className="sm:col-span-2 space-y-2">
                    <label
                      htmlFor="brief-title"
                      className="block font-mono-tabular text-[11px] text-[#CFD6D2]"
                    >
                      02 · INVESTIGATION TITLE
                    </label>
                    <input
                      id="brief-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Suspicious Vendor Remittance Request"
                      className="tg-underline-input py-2.5 text-sm placeholder:text-[#737970]"
                    />
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="brief-urgency"
                      className="block font-mono-tabular text-[11px] text-[#CFD6D2]"
                    >
                      03 · PRIORITY
                    </label>
                    <select
                      id="brief-urgency"
                      value={urgency}
                      onChange={(e) => setUrgency(e.target.value)}
                      className="tg-underline-input py-2.5 text-sm bg-[#101110]"
                    >
                      <option value="standard" className="bg-[#171916]">Standard Triage</option>
                      <option value="elevated" className="bg-[#171916]">Active Financial Risk</option>
                      <option value="critical" className="bg-[#171916]">Credential Compromise</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="brief-payload"
                    className="block font-mono-tabular text-[11px] text-[#CFD6D2]"
                  >
                    04 · SUSPICIOUS ARTIFACT / PAYLOAD
                  </label>
                  <textarea
                    id="brief-payload"
                    rows={4}
                    value={payload}
                    onChange={(e) => setPayload(e.target.value)}
                    placeholder={selectedChannel.hint}
                    className="tg-underline-input py-2 font-mono-tabular text-xs leading-relaxed placeholder:text-[#737970]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#343832] pt-5">
                  <span className="font-mono-tabular text-[11px] text-[#737970]">
                    CLIENT VALIDATION · ZERO FABRICATED TELEMETRY
                  </span>
                  <TgButton type="submit" variant="primary" glyph="->" disabled={submitting}>
                    {submitting ? 'Submitting Brief...' : 'Submit Investigation Brief'}
                  </TgButton>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
