import { useEffect, useRef, useState } from 'react';
import { createTrustgapWidget } from '@trustgap/embed';
import { getApiBaseUrl } from '../services/apiClient';

export function EmbedStudioPage() {
  const hostRef = useRef(null);
  const [theme, setTheme] = useState('light');
  const [mode, setMode] = useState('compact');
  const apiBaseUrl = getApiBaseUrl();

  useEffect(() => {
    if (!hostRef.current) return undefined;
    const widget = createTrustgapWidget({
      target: hostRef.current,
      apiBaseUrl,
      theme,
      mode,
      fullAppUrl: window.location.origin,
      onAnalysisComplete: (result) => {
        console.info('Embed widget analysis complete:', result);
      },
    });
    widget.mount();
    return () => widget.destroy();
  }, [apiBaseUrl, theme, mode]);

  const snippet = `import { createTrustgapWidget } from "@trustgap/embed";

const widget = createTrustgapWidget({
  target: document.getElementById("trustgap-root"),
  apiBaseUrl: "${apiBaseUrl}",
  theme: "${theme}",
  mode: "${mode}",
  onAnalysisComplete: (result) => {
    console.log(result);
  }
});

widget.mount();`;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="lg:col-span-6 space-y-4 rounded-lg border border-slate-800 bg-[#131C2E] p-5">
        <h2 className="text-base font-semibold text-white">Embeddable Widget Package</h2>
        <p className="text-xs text-slate-400">
          The standalone <code className="text-slate-200">@trustgap/embed</code> package mounts
          independently inside third-party portals using scoped <code className="text-slate-200">.tgw-*</code>{' '}
          styles without altering host page CSS.
        </p>

        <div className="flex flex-wrap gap-4 text-xs">
          <div className="space-y-1">
            <div className="font-medium text-slate-300">Theme</div>
            <div className="flex gap-1 rounded border border-slate-700 bg-[#0B1120] p-1">
              {['light', 'dark'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`rounded px-3 py-1 capitalize ${
                    theme === t ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-medium text-slate-300">Mode</div>
            <div className="flex gap-1 rounded border border-slate-700 bg-[#0B1120] p-1">
              {['compact', 'full'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded px-3 py-1 capitalize ${
                    mode === m ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <pre className="overflow-x-auto rounded-md border border-slate-800 bg-[#0B1120] p-4 font-mono-tabular text-xs text-slate-300">
          <code>{snippet}</code>
        </pre>
      </div>

      <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-[#131C2E] p-5">
        <div className="mb-3 text-xs font-medium text-slate-400">
          Live @trustgap/embed Mount Preview
        </div>
        <div ref={hostRef} />
      </div>
    </div>
  );
}
