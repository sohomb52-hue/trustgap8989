import { useState } from 'react';
import { Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trustgapApi } from '../services/apiClient';

export function ThreatIntelPage() {
  const { backendStatus, user } = useAuth();
  const [query, setQuery] = useState('');
  const [indicatorType, setIndicatorType] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    setError('');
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
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#131C2E] p-5">
        <h2 className="text-base font-semibold text-white">Threat Intelligence Indicator Lookup</h2>
        <p className="mt-1 text-xs text-slate-400">
          Search normalized IOCs across your permitted investigations. Personal evidence from other
          accounts is strictly isolated.
        </p>

        <form onSubmit={handleSearch} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search domain, URL, IP, email, phone, or payment URI..."
            className="flex-1 rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-tabular text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
          />
          <select
            value={indicatorType}
            onChange={(e) => setIndicatorType(e.target.value)}
            className="rounded-md border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-200"
          >
            <option value="">All Types</option>
            <option value="domain">Domain</option>
            <option value="url">URL</option>
            <option value="ip_address">IP Address</option>
            <option value="email">Email</option>
            <option value="phone_number">Phone Number</option>
            <option value="payment_uri">Payment URI</option>
            <option value="brand">Brand</option>
          </select>
          <button
            type="submit"
            disabled={backendStatus !== 'connected' || !user || loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>{loading ? 'Searching...' : 'Search'}</span>
          </button>
        </form>

        {error && <div className="mt-3 text-xs text-red-400">{error}</div>}
      </div>

      <div className="rounded-lg border border-slate-800 bg-[#131C2E] overflow-hidden">
        {results.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No matching indicators loaded. Run an investigation or search above.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#0B1120] text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Normalized Value</th>
                <th className="px-4 py-2.5 font-medium">Source</th>
                <th className="px-4 py-2.5 font-medium text-right">Confidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {results.map((item) => (
                <tr key={item.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-2.5 font-mono-tabular text-slate-300">
                    {item.indicator_type}
                  </td>
                  <td className="px-4 py-2.5 font-mono-tabular text-slate-100">
                    {item.normalized_value}
                  </td>
                  <td className="px-4 py-2.5 text-slate-400">{item.source}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-300">
                    {Math.round((item.confidence || 0) * 100)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
