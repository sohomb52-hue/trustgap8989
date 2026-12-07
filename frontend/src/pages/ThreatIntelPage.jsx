import { useState } from 'react';
import { Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trustgapApi } from '../services/apiClient';
import { SANDBOX_OVERVIEW } from '../services/sandboxDemoData';
import { TechnicalLabel, TgButton, TgFrame } from '../components/ui';

export function ThreatIntelPage() {
  const { backendStatus, user, sandboxMode } = useAuth();
  const [query, setQuery] = useState('');
  const [indicatorType, setIndicatorType] = useState('');
  const [results, setResults] = useState(() =>
    sandboxMode ? SANDBOX_OVERVIEW.recent_indicators : []
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    setError('');
    if (sandboxMode) {
      const q = query.trim().toLowerCase();
      setResults(
        SANDBOX_OVERVIEW.recent_indicators.filter((ind) => {
          if (indicatorType && ind.indicator_type !== indicatorType) return false;
          if (!q) return true;
          return ind.normalized_value.toLowerCase().includes(q);
        })
      );
      return;
    }
    setLoading(true);
    try {
      const res = await trustgapApi.searchIndicators(query.trim(), indicatorType || undefined);
      setResults(res?.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <TgFrame className="py-5">
        <TechnicalLabel tone="silver">INDICATOR INTELLIGENCE</TechnicalLabel>
        <h2 className="mt-1 font-display text-base font-semibold text-[#E8E9E4]">
          Threat Intelligence Indicator Lookup
        </h2>
        <p className="mt-1 text-xs text-[#A1A59D]">
          Search normalized IOCs across your permitted investigations. Personal evidence from other
          accounts is strictly isolated.
        </p>

        <form onSubmit={handleSearch} className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-end">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search domain, URL, IP, email, phone, or payment URI..."
            className="tg-underline-input flex-1 py-2 font-mono-tabular text-sm placeholder:text-[#737970]"
          />
          <select
            value={indicatorType}
            onChange={(e) => setIndicatorType(e.target.value)}
            className="tg-underline-input sm:w-48 py-2 text-xs bg-[#101110]"
          >
            <option value="" className="bg-[#171916]">All Types</option>
            <option value="domain" className="bg-[#171916]">Domain</option>
            <option value="url" className="bg-[#171916]">URL</option>
            <option value="ip_address" className="bg-[#171916]">IP Address</option>
            <option value="email" className="bg-[#171916]">Email</option>
            <option value="phone_number" className="bg-[#171916]">Phone Number</option>
            <option value="payment_uri" className="bg-[#171916]">Payment URI</option>
            <option value="brand" className="bg-[#171916]">Brand</option>
          </select>
          <TgButton
            type="submit"
            variant="primary"
            glyph="->"
            disabled={(!sandboxMode && (backendStatus !== 'connected' || !user)) || loading}
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loading ? 'Searching...' : 'Search'}</span>
          </TgButton>
        </form>

        {error && (
          <div className="mt-4 border-l-2 border-[#D85D55] pl-3 text-xs text-[#D85D55]">
            {error}
          </div>
        )}
      </TgFrame>

      <TgFrame className="overflow-hidden border-b border-[#343832]">
        {results.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#737970]">
            No matching indicators loaded. Run an investigation or search above.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#343832] font-mono-tabular text-[11px] text-[#737970]">
              <tr>
                <th className="py-2.5 pr-4 font-medium">TYPE</th>
                <th className="px-4 py-2.5 font-medium">NORMALIZED VALUE</th>
                <th className="px-4 py-2.5 font-medium">SOURCE</th>
                <th className="py-2.5 pl-4 font-medium text-right">CONFIDENCE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#343832]">
              {results.map((item) => (
                <tr key={item.id} className="hover:bg-[#20231F]">
                  <td className="py-3 pr-4 font-mono-tabular text-[#7896AE]">
                    {item.indicator_type}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[#E8E9E4] break-all">
                    {item.normalized_value}
                  </td>
                  <td className="px-4 py-3 text-[#A1A59D]">{item.source}</td>
                  <td className="py-3 pl-4 text-right font-mono-tabular text-[#C8D76A]">
                    {Math.round((item.confidence || 0) * 100)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TgFrame>
    </div>
  );
}
