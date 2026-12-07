import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getApiBaseUrl, setApiBaseUrl } from '../services/apiClient';
import { TechnicalLabel, TgButton } from './ui';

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
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border border-[#343832] bg-[#171916] p-6">
        <TechnicalLabel>BACKEND CONNECTION &amp; POLICY</TechnicalLabel>
        <h2 className="mt-1.5 font-display text-lg font-semibold text-[#E8E9E4]">
          Rust Investigation Engine Endpoint
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#A1A59D]">
          Authentication, SSRF protection, DNS/RDAP/TLS inspection, correlation, and risk scoring
          execute exclusively in the Rust backend. Configure the server base URL below.
        </p>

        <form onSubmit={handleSaveApiUrl} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="url"
            value={apiUrlInput}
            onChange={(e) => setApiUrlInput(e.target.value)}
            className="flex-1 rounded-[3px] border border-[#343832] bg-[#101110] px-3 py-2 font-mono-tabular text-sm text-[#E8E9E4] focus:border-[#C8D76A] focus:outline-none"
            placeholder="http://localhost:8080"
            aria-label="Rust API Base URL"
          />
          <TgButton type="submit" variant="secondary">
            Test Connection
          </TgButton>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#343832] pt-3.5 text-xs">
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
      </div>

      {user ? (
        <div className="border border-[#343832] bg-[#171916] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <TechnicalLabel>ACTIVE SESSION</TechnicalLabel>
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
        </div>
      ) : (
        <div className="border border-[#343832] bg-[#171916] p-6">
          <div className="flex items-center justify-between gap-4 border-b border-[#343832] pb-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`rounded-[3px] px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#C8D76A] text-[#101110] font-semibold'
                    : 'text-[#A1A59D] hover:text-[#E8E9E4]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`rounded-[3px] px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#C8D76A] text-[#101110] font-semibold'
                    : 'text-[#A1A59D] hover:text-[#E8E9E4]'
                }`}
              >
                Create Account
              </button>
            </div>
            <TechnicalLabel>ARGON2ID + CSRF SESSION</TechnicalLabel>
          </div>

          {backendStatus !== 'connected' && (
            <div className="mt-4 border border-[#D4A05C]/40 bg-[#20231F] px-3.5 py-2.5 text-xs text-[#D4A05C]">
              Backend unreachable. Start the Rust server or enable the Labeled Sandbox Dataset above
              to inspect demonstration cases.
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#A1A59D]">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1.5 w-full rounded-[3px] border border-[#343832] bg-[#101110] px-3 py-2 text-sm text-[#E8E9E4] focus:border-[#C8D76A] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#A1A59D]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-[3px] border border-[#343832] bg-[#101110] px-3 py-2 text-sm text-[#E8E9E4] focus:border-[#C8D76A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A59D]">
                Password {mode === 'register' ? '(minimum 10 characters)' : ''}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 10 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-[3px] border border-[#343832] bg-[#101110] px-3 py-2 text-sm text-[#E8E9E4] focus:border-[#C8D76A] focus:outline-none"
              />
            </div>

            {error && (
              <div className="border border-[#D85D55]/50 bg-[#D85D55]/10 px-3 py-2 text-xs text-[#D85D55]">
                {error}
              </div>
            )}

            <TgButton
              type="submit"
              variant="primary"
              disabled={submitting || backendStatus !== 'connected'}
            >
              {submitting
                ? 'Authenticating...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Register Account'}
            </TgButton>
          </form>
        </div>
      )}
    </div>
  );
}
