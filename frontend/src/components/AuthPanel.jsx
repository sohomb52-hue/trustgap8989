import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getApiBaseUrl, setApiBaseUrl } from '../services/apiClient';
import { TechnicalLabel, TgButton, TgFrame } from './ui';

export function AuthPanel() {
  const {
    user,
    backendStatus,
    sandboxMode,
    setSandboxMode,
    refreshConnection,
    login,
    register,
    logout,
  } = useAuth();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [apiUrlInput, setApiUrlInput] = useState(getApiBaseUrl());
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, displayName, password);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveApiUrl = async (e) => {
    e.preventDefault();
    setApiBaseUrl(apiUrlInput);
    await refreshConnection();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <TgFrame className="py-6">
        <TechnicalLabel tone="silver">BACKEND CONNECTION &amp; POLICY</TechnicalLabel>
        <h2 className="mt-1.5 font-display text-lg font-semibold text-[#E8E9E4]">
          Rust Investigation Engine Endpoint
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#A1A59D]">
          Authentication, SSRF protection, DNS/RDAP/TLS inspection, correlation, and risk scoring
          execute exclusively in the Rust backend. Configure the server base URL below.
        </p>

        <form onSubmit={handleSaveApiUrl} className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end">
          <input
            type="url"
            value={apiUrlInput}
            onChange={(e) => setApiUrlInput(e.target.value)}
            className="tg-underline-input flex-1 py-2 font-mono-tabular text-sm placeholder:text-[#737970]"
            placeholder="http://localhost:8080"
            aria-label="Rust API Base URL"
          />
          <TgButton type="submit" variant="silver" glyph="::">
            Test Connection
          </TgButton>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#343832] pt-3.5 text-xs">
          <span className="font-mono-tabular text-[#A1A59D]">
            STATUS:{' '}
            <strong
              className={
                backendStatus === 'connected' ? 'text-[#C8D76A]' : 'text-[#D4A05C]'
              }
            >
              {backendStatus.toUpperCase()}
            </strong>
          </span>

          {backendStatus !== 'connected' && (
            <button
              type="button"
              onClick={() => setSandboxMode(!sandboxMode)}
              className="font-medium text-[#7896AE] hover:underline cursor-pointer"
            >
              {sandboxMode ? 'Exit Sandbox Dataset' : 'Preview with Labeled Sandbox Dataset'}
            </button>
          )}
        </div>
      </TgFrame>

      {user ? (
        <TgFrame className="py-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#343832]">
          <div>
            <TechnicalLabel tone="silver">ACTIVE SESSION</TechnicalLabel>
            <div className="mt-1 font-display text-base font-semibold text-[#E8E9E4]">
              {user.display_name}
            </div>
            <div className="font-mono-tabular text-xs text-[#A1A59D]">
              {user.email} · Role: {user.role}
            </div>
          </div>
          <TgButton variant="secondary" size="sm" onClick={logout}>
            Sign Out
          </TgButton>
        </TgFrame>
      ) : (
        <TgFrame className="py-6 border-b border-[#343832]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#343832] pb-3">
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`border-b-2 pb-2 text-xs font-medium cursor-pointer transition-colors ${
                  mode === 'login'
                    ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                    : 'border-transparent text-[#A1A59D] hover:text-[#CFD6D2]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`border-b-2 pb-2 text-xs font-medium cursor-pointer transition-colors ${
                  mode === 'register'
                    ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                    : 'border-transparent text-[#A1A59D] hover:text-[#CFD6D2]'
                }`}
              >
                Create Account
              </button>
            </div>
            <TechnicalLabel tone="silver">ARGON2ID + CSRF SESSION</TechnicalLabel>
          </div>

          {backendStatus !== 'connected' && (
            <div className="mt-4 border-t border-b border-l-2 border-[#D4A05C] bg-[#171916] px-3.5 py-2.5 text-xs text-[#D4A05C]">
              Backend unreachable. Start the Rust server or enable the Labeled Sandbox Dataset above
              to inspect demonstration cases.
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            {mode === 'register' && (
              <div>
                <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">
                  DISPLAY NAME
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="tg-underline-input mt-1.5 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">EMAIL</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="tg-underline-input mt-1.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-mono-tabular text-[11px] text-[#CFD6D2]">
                PASSWORD {mode === 'register' ? '(MINIMUM 10 CHARACTERS)' : ''}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 10 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="tg-underline-input mt-1.5 py-2 text-sm"
              />
            </div>

            {error && (
              <div className="border-t border-b border-l-2 border-[#D85D55] bg-[#171916] px-3 py-2 text-xs text-[#D85D55]">
                {error}
              </div>
            )}

            <TgButton
              type="submit"
              variant="primary"
              glyph="->"
              disabled={submitting || backendStatus !== 'connected'}
            >
              {submitting
                ? 'Authenticating...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Register Account'}
            </TgButton>
          </form>
        </TgFrame>
      )}
    </div>
  );
}
