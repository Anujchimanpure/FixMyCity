window.FMC = window.FMC || {};

(function (FMC) {
  const { fileToDataUrl } = FMC.constants;
  const { analyzeImageFile } = FMC.cv;

  async function request(path, options = {}) {
    const token = localStorage.getItem('token');
    const headers = {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };

    const res = await fetch(path, {
      ...options,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function toQuery(params = {}) {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
    });
    const qs = sp.toString();
    return qs ? `?${qs}` : '';
  }

  FMC.api = {
    demo: true,
    register: (body) => request('/api/auth/register', { method: 'POST', body }),
    login: (body) => request('/api/auth/login', { method: 'POST', body }),
    me: () => request('/api/auth/me'),

    listIssues: (params = {}) => request(`/api/issues${toQuery(params)}`),
    getIssue: (id) => request(`/api/issues/${encodeURIComponent(id)}`),
    classify: (file) => analyzeImageFile(file),

    createIssue: async (payload, file) => {
      const imageDataUrl = file ? await fileToDataUrl(file) : null;
      return request('/api/issues', {
        method: 'POST',
        body: { ...payload, imageDataUrl },
      });
    },

    updateIssue: (id, payload) =>
      request(`/api/issues/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),

    upvote: (id) =>
      request(`/api/issues/${encodeURIComponent(id)}/upvote`, { method: 'POST' }),

    addComment: (id, text) =>
      request(`/api/issues/${encodeURIComponent(id)}/comments`, { method: 'POST', body: { text } }),

    deleteIssue: (id) =>
      request(`/api/issues/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    updateStatus: async (id, status, note, department, severity, proofFile) => {
      const resolvedImageDataUrl = proofFile ? await fileToDataUrl(proofFile) : undefined;
      return request(`/api/admin/issues/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: { status, note, department, severity, resolvedImageDataUrl },
      });
    },

    stats: () => request('/api/admin/stats'),
    notifications: () => request('/api/notifications'),
    markRead: () => request('/api/notifications/read', { method: 'POST' }),
    markOneRead: (id) => request(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }),
    resetDemo: () => request('/api/admin/reset-demo', { method: 'POST' }),
  };
})(window.FMC);
