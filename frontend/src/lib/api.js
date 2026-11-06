// Tüm backend istekleri buradan geçer. Oturum httpOnly çerezle tutulur (token JS'e açılmaz).
const BASE = import.meta.env.VITE_API_URL || '/api';
const ORIGIN = BASE.startsWith('http') ? new URL(BASE).origin : '';

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(method, path, body) {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const res = await fetch(`${BASE}${path}`, {
    method,
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest', // backend CSRF koruması için
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch { /* boş gövde */ }
  if (!res.ok) {
    const e = json?.error;
    throw new ApiError(res.status, e?.code ?? 'ERROR', e?.message ?? 'Bir hata oluştu. Lütfen tekrar deneyin.', e?.details);
  }
  return json;
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  put: (p, b) => request('PUT', p, b ?? {}),
  patch: (p, b) => request('PATCH', p, b ?? {}),
  del: (p) => request('DELETE', p),
  upload: (p, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('POST', p, fd);
  },
};

/** Yerel depolamada görsel adresleri backend origin'ine göre tamamlanır. */
export const assetUrl = (u) => (u && u.startsWith('/uploads') ? `${ORIGIN}${u}` : u);

export const qs = (obj) => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => { if (v !== '' && v != null) p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

/** Alan bazlı doğrulama hatalarını { alan: mesaj } nesnesine çevirir. */
export const fieldErrors = (err) =>
  Object.fromEntries((err?.details ?? []).map((d) => [d.path, d.message]));
