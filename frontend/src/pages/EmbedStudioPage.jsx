import { useEffect, useRef, useState } from 'react';
import { createTrustgapWidget } from '@trustgap/embed';
import { getApiBaseUrl } from '../services/apiClient';
import { TechnicalLabel, TgFrame } from '../components/ui';

export function EmbedStudioPage() {
  const hostRef = useRef(null);
  const [theme, setTheme] = useState('dark');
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
      <TgFrame className="lg:col-span-6 space-y-4 p-5">
        <TechnicalLabel tone="silver">PORTABLE INTEGRATION</TechnicalLabel>
        <h2 className="font-display text-base font-semibold text-[#E8E9E4]">
          Embeddable Widget Package (@trustgap/embed)
        </h2>
        <p className="text-xs leading-relaxed text-[#A1A59D]">
          The standalone <code className="text-[#CFD6D2]">@trustgap/embed</code> package mounts
          independently inside third-party portals using scoped{' '}
          <code className="text-[#CFD6D2]">.tgw-*</code> styles without altering host page CSS.
        </p>

        <div className="flex flex-wrap gap-4 text-xs">
          <div className="space-y-1.5">
            <div className="font-medium text-[#A1A59D]">Theme</div>
            <div className="flex gap-1 border border-[#343832] bg-[#101110] p-1">
              {['dark', 'light'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`tg-chamfer-btn px-3 py-1 capitalize cursor-pointer ${
                    theme === t
                      ? 'bg-[#C8D76A] text-[#101110] font-semibold'
                      : 'text-[#A1A59D] hover:text-[#CFD6D2]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-medium text-[#A1A59D]">Mode</div>
            <div className="flex gap-1 border border-[#343832] bg-[#101110] p-1">
              {['compact', 'full'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`tg-chamfer-btn px-3 py-1 capitalize cursor-pointer ${
                    mode === m
                      ? 'bg-[#C8D76A] text-[#101110] font-semibold'
                      : 'text-[#A1A59D] hover:text-[#CFD6D2]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <pre className="overflow-x-auto border border-[#343832] bg-[#101110] p-4 font-mono-tabular text-xs text-[#CFD6D2]">
          <code>{snippet}</code>
        </pre>
      </TgFrame>

      <TgFrame className="lg:col-span-6 p-5">
        <div className="mb-3 font-mono-tabular text-[11px] text-[#CFD6D2]">
          LIVE @trustgap/embed MOUNT PREVIEW
        </div>
        <div ref={hostRef} />
      </TgFrame>
    </div>
  );
}
