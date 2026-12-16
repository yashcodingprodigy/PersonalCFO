'use client';
import './brand'; // moves pre-rebrand saved keys (paywatch_*) before any token read

// CA-side API client. CA tokens are stored separately from user tokens so a
// CA and a user can even be logged in on the same device without clashing.
const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/v1';

export function getCaTokens() {
  if (typeof window === 'undefined') return { access: null as string | null, refresh: null as string | null };
  return { access: localStorage.getItem('neodreams_ca_access'), refresh: localStorage.getItem('neodreams_ca_refresh') };
}
export function setCaTokens(access: string, refresh: string) {
  localStorage.setItem('neodreams_ca_access', access);
  localStorage.setItem('neodreams_ca_refresh', refresh);
}
export function clearCaTokens() {
  localStorage.removeItem('neodreams_ca_access');
  localStorage.removeItem('neodreams_ca_refresh');
}

async function caRefresh(): Promise<boolean> {
  const { refresh } = getCaTokens();
  if (!refresh) return false;
  const res = await fetch(`${BASE}/ca/auth/token/refresh`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refresh }),
  });
  if (!res.ok) { clearCaTokens(); return false; }
  const data = await res.json();
  setCaTokens(data.access_token, data.refresh_token);
  return true;
}

export async function caApi<T = any>(path: string, opts: RequestInit = {}, retried = false): Promise<T> {
  const { access } = getCaTokens();
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(access ? { Authorization: `Bearer ${access}` } : {}), ...(opts.headers || {}) },
  });
  if (res.status === 401 && !retried && getCaTokens().refresh) {
    if (await caRefresh()) return caApi<T>(path, opts, true);
    clearCaTokens();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e: any = new Error((data as any).message || 'Request failed'); e.code = (data as any).error; e.status = res.status; throw e; }
  return data as T;
}

// SSE stream for the CA side (token in query; server derives caId from role).
export function subscribeCaEvents(onEvent: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const { access } = getCaTokens();
  if (!access) return () => {};
  let es: EventSource | null = null;
  try { es = new EventSource(`${BASE}/events?token=${encodeURIComponent(access)}`); es.onmessage = () => onEvent(); } catch {}
  return () => { try { es?.close(); } catch {} };
}

export async function caDownloadFile(path: string, filename: string): Promise<void> {
  const { access } = getCaTokens();
  const res = await fetch(`${BASE}${path}`, { cache: 'no-store', headers: access ? { Authorization: `Bearer ${access}` } : {} });
  if (!res.ok) throw new Error('Download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename || 'document'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Open a server-made HTML report (computation sheet, client summary) in a new tab; it can be printed or saved as PDF. */
export async function caOpenReport(path: string): Promise<void> {
  const win = window.open('', '_blank');   // open first (inside the click) so pop-up blockers allow it
  const { access } = getCaTokens();
  const res = await fetch(`${BASE}${path}`, { cache: 'no-store', headers: access ? { Authorization: `Bearer ${access}` } : {} });
  if (!res.ok) { win?.close(); throw new Error('Could not build the report'); }
  const html = await res.text();
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  if (win) win.location.href = url; else window.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export const caGet = <T = any>(path: string) => caApi<T>(path);
export const caPost = <T = any>(path: string, body?: any) => caApi<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
export const caPatch = <T = any>(path: string, body: any) => caApi<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
export const caPut = <T = any>(path: string, body: any) => caApi<T>(path, { method: 'PUT', body: JSON.stringify(body) });
export const caDel = <T = any>(path: string) => caApi<T>(path, { method: 'DELETE' });
