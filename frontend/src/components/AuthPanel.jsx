import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getApiBaseUrl, setApiBaseUrl } from '../services/apiClient';

export function AuthPanel() {
  const { user, backendStatus, sandboxMode, setSandboxMode, refreshConnection, login, register } =
    useAuth();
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
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#131C2E] p-6">
        <h2 className="text-lg font-semibold text-white">Rust API Connection</h2>
        <p className="mt-1 text-sm text-slate-400">
          TRUSTGAP executes all authentication, SSRF protection, threat analysis, and risk scoring
          on the Rust backend. Configure your backend endpoint below.
        </p>

        <form onSubmit={handleSaveApiUrl} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="url"
            value={apiUrlInput}
            onChange={(e) => setApiUrlInput(e.target.value)}
            className="flex-1 rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-tabular text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            placeholder="http://localhost:8080"
            aria-label="Rust API Base URL"
          />
          <button
            type="submit"
            className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap"
          >
            Test Connection
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <span>
            Current status:{' '}
            <strong
              className={
                backendStatus === 'connected' ? 'text-emerald-400' : 'text-amber-400'
              }
            >
              {backendStatus}
            </strong>
          </span>

          {backendStatus !== 'connected' && (
            <button
              type="button"
              onClick={() => setSandboxMode(!sandboxMode)}
              className="text-blue-400 hover:underline font-medium"
            >
              {sandboxMode ? 'Exit Sandbox Dataset' : 'Preview with Labeled Sandbox Dataset'}
            </button>
          )}
        </div>
      </div>

      {!user && backendStatus === 'connected' && (
        <div className="rounded-lg border border-slate-800 bg-[#131C2E] p-6">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-4">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                mode === 'login'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                mode === 'register'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-300">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Password {mode === 'register' ? '(min 10 chars)' : ''}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 10 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded border border-red-900/60 bg-red-950/30 px-3 py-2 text-xs text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {submitting
                ? 'Authenticating...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Register Account'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
