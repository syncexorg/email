const TOKEN_KEY = 'mail_admin_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(url, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.msg || json.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return json.data !== undefined ? json.data : json;
}

export const api = {
  getConfig: () => request('/api/config'),
  getStats: () => request('/api/stats'),
  register: (username, password) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  login: (username, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => request('/api/auth/me'),
  resetApiKey: () =>
    request('/api/auth/api-key/reset', {
      method: 'POST',
    }),
  getMailboxes: (params = {}) => {
    const search = new URLSearchParams();
    if (params.page) search.set('page', String(params.page));
    if (params.pageSize) search.set('pageSize', String(params.pageSize));
    if (params.status) search.set('status', params.status);
    if (params.q) search.set('q', params.q);
    const qs = search.toString();
    return request(`/api/mailboxes${qs ? `?${qs}` : ''}`);
  },
  createMailbox: (payload) =>
    request('/api/mailboxes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createMailboxesBatch: (payload) =>
    request('/api/mailboxes/batch', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMailboxInfo: (address, payload) =>
    request(`/api/mailboxes/${encodeURIComponent(address)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteMailbox: (address) =>
    request(`/api/mailboxes/${encodeURIComponent(address)}`, {
      method: 'DELETE',
    }),
  deleteMailboxesBatch: (addresses) =>
    request('/api/mailboxes/batch-delete', {
      method: 'POST',
      body: JSON.stringify({ addresses }),
    }),
  updateMailboxesStatusBatch: (addresses, status) =>
    request('/api/mailboxes/batch-status', {
      method: 'POST',
      body: JSON.stringify({ addresses, status }),
    }),
  getMessages: (params = {}) => {
    const search = new URLSearchParams();
    if (params.to) search.set('to', params.to);
    if (params.direction) search.set('direction', params.direction);
    if (params.q) search.set('q', params.q);
    const qs = search.toString();
    return request(`/api/messages${qs ? `?${qs}` : ''}`);
  },
  getMessage: (id) => request(`/api/messages/${id}`),
  deleteMessage: (id) =>
    request(`/api/messages/${id}`, { method: 'DELETE' }),
  sendMail: (payload) =>
    request('/api/messages/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
