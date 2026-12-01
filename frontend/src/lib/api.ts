export function getToken(): string | null {
  return localStorage.getItem('token');
}

export function setToken(token: string): void {
  localStorage.setItem('token', token);
}

export function clearToken(): void {
  localStorage.removeItem('token');
}

function authHeaders(options?: RequestInit): Headers {
  const headers = new Headers(options?.headers || {});
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
}

/**
 * Returns the raw Response — for POST/PUT calls that need to inspect
 * .ok, .status, or .json() themselves.
 */
export async function authFetch(path: string, options?: RequestInit): Promise<Response> {
  return fetch(path, {
    ...options,
    headers: authHeaders(options),
  });
}

/**
 * Returns parsed JSON — for GET calls that just want the data.
 * Throws on non-2xx.
 */
export async function authJson<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await authFetch(path, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || err.message || `HTTP ${res.status}`);
  }
  return res.json();
}

// Legacy alias
export const apiFetch = authJson;
