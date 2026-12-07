const DEFAULT_API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) ||
  'http://localhost:8080';

let runtimeApiBaseUrl = DEFAULT_API_BASE.replace(/\/+$/, '');
let inMemoryCsrfToken = null;

export const ENDPOINTS = {
  health: '/api/v1/health',
  auth: {
    register: '/api/v1/auth/register',
    login: '/api/v1/auth/login',
    logout: '/api/v1/auth/logout',
    me: '/api/v1/auth/me',
  },
  overview: '/api/v1/overview',
  evidenceLibrary: '/api/v1/evidence',
  reportsList: '/api/v1/reports',
  investigations: {
    list: '/api/v1/investigations',
    detail: (id) => `/api/v1/investigations/${id}`,
    evidence: (id) => `/api/v1/investigations/${id}/evidence`,
    deleteEvidence: (id) => `/api/v1/evidence/${id}`,
    graph: (id) => `/api/v1/investigations/${id}/graph`,
    timeline: (id) => `/api/v1/investigations/${id}/timeline`,
    notes: (id) => `/api/v1/investigations/${id}/notes`,
    report: (id) => `/api/v1/investigations/${id}/report`,
    downloadReport: (reportId) => `/api/v1/reports/${reportId}`,
  },
  analyze: {
    url: '/api/v1/analyze/url',
    message: '/api/v1/analyze/message',
    file: '/api/v1/analyze/file',
    qr: '/api/v1/analyze/qr',
    result: (id) => `/api/v1/analysis/${id}`,
    status: (id) => `/api/v1/analysis/${id}/status`,
  },
  intelligence: {
    indicator: (id) => `/api/v1/intelligence/indicators/${id}`,
    search: '/api/v1/intelligence/search',
  },
};

export function getApiBaseUrl() {
  return runtimeApiBaseUrl;
}

export function setApiBaseUrl(nextUrl) {
  if (typeof nextUrl === 'string' && nextUrl.trim()) {
    runtimeApiBaseUrl = nextUrl.trim().replace(/\/+$/, '');
  }
}

export function setCsrfToken(token) {
  inMemoryCsrfToken = token || null;
}

export class ApiError extends Error {
  constructor(message, status, code, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.isNetworkError = isNetworkError;
  }
}

function isRetryableSafeRequest(method, status, isNetwork) {
  if (method !== 'GET') return false;
  return isNetwork || (status >= 500 && status <= 599);
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 2 : 1;
  let lastErr = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const headers = new Headers(options.headers || {});
    if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (inMemoryCsrfToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers.set('X-CSRF-Token', inMemoryCsrfToken);
    }

    try {
      const response = await fetch(`${runtimeApiBaseUrl}${path}`, {
        ...options,
        method,
        headers,
        credentials: 'include',
      });

      if (!response.ok) {
        let code = 'HTTP_ERROR';
        let msg = `Request failed with status ${response.status}`;
        try {
          const payload = await response.json();
          if (payload && payload.error) {
            code = payload.error.code || code;
            msg = payload.error.message || msg;
          }
        } catch {
          // Ignore non-JSON error body
        }
        const err = new ApiError(msg, response.status, code, false);
        if (attempt < maxAttempts && isRetryableSafeRequest(method, response.status, false)) {
          lastErr = err;
          await new Promise((r) => setTimeout(r, 250 * attempt));
          continue;
        }
        throw err;
      }

      if (options.responseType === 'blob') {
        return await response.blob();
      }
      const text = await response.text();
      if (!text) return null;
      return JSON.parse(text);
    } catch (err) {
      if (err.name === 'AbortError') {
        throw err;
      }
      if (err instanceof ApiError) {
        throw err;
      }
      const netErr = new ApiError(
        'Cannot reach the TRUSTGAP Rust backend server at ' + runtimeApiBaseUrl,
        0,
        'BACKEND_UNREACHABLE',
        true
      );
      if (attempt < maxAttempts && isRetryableSafeRequest(method, 0, true)) {
        lastErr = netErr;
        await new Promise((r) => setTimeout(r, 250 * attempt));
        continue;
      }
      throw netErr;
    }
  }
  throw lastErr;
}

export const trustgapApi = {
  checkHealth: (signal) => apiRequest(ENDPOINTS.health, { signal }),
  register: (data, signal) =>
    apiRequest(ENDPOINTS.auth.register, { method: 'POST', body: JSON.stringify(data), signal }),
  login: (data, signal) =>
    apiRequest(ENDPOINTS.auth.login, { method: 'POST', body: JSON.stringify(data), signal }),
  logout: (signal) => apiRequest(ENDPOINTS.auth.logout, { method: 'POST', signal }),
  me: (signal) => apiRequest(ENDPOINTS.auth.me, { signal }),

  listInvestigations: (params = {}, signal) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.per_page) qs.set('per_page', String(params.per_page));
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`${ENDPOINTS.investigations.list}${suffix}`, { signal });
  },
  createInvestigation: (data, signal) =>
    apiRequest(ENDPOINTS.investigations.list, {
      method: 'POST',
      body: JSON.stringify(data),
      signal,
    }),
  getInvestigation: (id, signal) => apiRequest(ENDPOINTS.investigations.detail(id), { signal }),
  updateInvestigation: (id, data, signal) =>
    apiRequest(ENDPOINTS.investigations.detail(id), {
      method: 'PATCH',
      body: JSON.stringify(data),
      signal,
    }),
  deleteInvestigation: (id, signal) =>
    apiRequest(ENDPOINTS.investigations.detail(id), { method: 'DELETE', signal }),

  listEvidence: (id, signal) => apiRequest(ENDPOINTS.investigations.evidence(id), { signal }),
  deleteEvidence: (evidenceId, signal) =>
    apiRequest(ENDPOINTS.investigations.deleteEvidence(evidenceId), { method: 'DELETE', signal }),
  getGraph: (id, signal) => apiRequest(ENDPOINTS.investigations.graph(id), { signal }),
  getTimeline: (id, signal) => apiRequest(ENDPOINTS.investigations.timeline(id), { signal }),
  addNote: (id, content, signal) =>
    apiRequest(ENDPOINTS.investigations.notes(id), {
      method: 'POST',
      body: JSON.stringify({ content }),
      signal,
    }),

  analyzeUrl: (payload, signal) =>
    apiRequest(ENDPOINTS.analyze.url, { method: 'POST', body: JSON.stringify(payload), signal }),
  analyzeMessage: (payload, signal) =>
    apiRequest(ENDPOINTS.analyze.message, {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    }),
  analyzeFile: (formData, signal) =>
    apiRequest(ENDPOINTS.analyze.file, { method: 'POST', body: formData, signal }),
  analyzeQr: (formData, signal) =>
    apiRequest(ENDPOINTS.analyze.qr, { method: 'POST', body: formData, signal }),
  getJobStatus: (jobId, signal) => apiRequest(ENDPOINTS.analyze.status(jobId), { signal }),
  getAnalysisResult: (id, signal) => apiRequest(ENDPOINTS.analyze.result(id), { signal }),

  searchIndicators: (q, indicatorType, signal) => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (indicatorType) qs.set('indicator_type', indicatorType);
    return apiRequest(`${ENDPOINTS.intelligence.search}?${qs.toString()}`, { signal });
  },

  getOverview: (signal) => apiRequest(ENDPOINTS.overview, { signal }),
  listAllEvidence: (signal) => apiRequest(ENDPOINTS.evidenceLibrary, { signal }),
  listReports: (signal) => apiRequest(ENDPOINTS.reportsList, { signal }),
  generateReport: (investigationId, format, signal) =>
    apiRequest(ENDPOINTS.investigations.report(investigationId), {
      method: 'POST',
      body: JSON.stringify({ format }),
      signal,
    }),
  downloadReport: (reportId, format, signal) =>
    apiRequest(ENDPOINTS.investigations.downloadReport(reportId), {
      responseType: format === 'pdf' ? 'blob' : 'json',
      signal,
    }),
};
