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
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <TgFrame className="lg:col-span-6 space-y-5 pt-5">
        <TechnicalLabel tone="silver">PORTABLE INTEGRATION</TechnicalLabel>
        <h2 className="font-display text-base font-semibold text-[#E8E9E4]">
          Embeddable Widget Package (@trustgap/embed)
        </h2>
        <p className="text-xs leading-relaxed text-[#A1A59D]">
          The standalone <code className="text-[#CFD6D2]">@trustgap/embed</code> package mounts
          independently inside third-party portals using scoped{' '}
          <code className="text-[#CFD6D2]">.tgw-*</code> styles without altering host page CSS.
        </p>

        <div className="flex flex-wrap gap-8 border-t border-b border-[#343832] py-4 text-xs">
          <div className="space-y-2">
            <div className="font-mono-tabular text-[11px] text-[#737970]">THEME</div>
            <div className="flex gap-4">
              {['dark', 'light'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`border-b-2 pb-1 capitalize cursor-pointer transition-colors ${
                    theme === t
                      ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                      : 'border-transparent text-[#A1A59D] hover:text-[#CFD6D2]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-mono-tabular text-[11px] text-[#737970]">MODE</div>
            <div className="flex gap-4">
              {['compact', 'full'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`border-b-2 pb-1 capitalize cursor-pointer transition-colors ${
                    mode === m
                      ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                      : 'border-transparent text-[#A1A59D] hover:text-[#CFD6D2]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <pre className="overflow-x-auto border-l-2 border-[#CFD6D2] pl-4 py-2 font-mono-tabular text-xs text-[#CFD6D2]">
          <code>{snippet}</code>
        </pre>
      </TgFrame>

      <TgFrame className="lg:col-span-6 lg:border-l lg:border-[#343832] lg:pl-8 pt-5">
        <div className="mb-3 font-mono-tabular text-[11px] text-[#CFD6D2]">
          LIVE @trustgap/embed MOUNT PREVIEW
        </div>
        <div ref={hostRef} />
      </TgFrame>
    </div>
  );
}
