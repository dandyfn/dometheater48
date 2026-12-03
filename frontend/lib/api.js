// Pembungkus fetch ke backend FastAPI. Token login disimpan di localStorage.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const TOKEN_KEY = 'dt48_token';

export function getToken() {
  if (typeof window === 'undefined') return null;
  try { return window.localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function setToken(token) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch { /* abaikan */ }
}

export class ApiError extends Error {
  // field  = nama kolom yang salah (misalnya "username"), errors = semua kolom yang salah {kolom: pesan}
  constructor(message, status, { field = null, errors = null, code = null, data = null } = {}) {
    super(message);
    this.status = status;
    this.field = field;
    this.errors = errors || (field ? { [field]: message } : null);
    this.code = code;
    this.data = data;
  }
}

const FIELD_HINT = {
  email: 'Format email belum benar. Contoh: nama@gmail.com',
  birth_date: 'Tanggal lahir belum diisi atau formatnya salah.',
  password: 'Kata sandi belum diisi.',
  username: 'Nama pengguna belum diisi.',
};

export async function api(path, { method = 'GET', body, form, auth = true } = {}) {
  const headers = {};
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError('Tidak bisa terhubung ke server. Pastikan backend sudah berjalan.', 0);
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    let msg = 'Terjadi kesalahan';
    const extra = {};
    const d = data && data.detail;
    if (typeof d === 'string') msg = d;
    else if (Array.isArray(d) && d.length) {
      // error format dari FastAPI/pydantic: [{loc: ['body', 'email'], msg: '...'}]
      const errors = {};
      d.forEach((item) => {
        const f = item.loc ? item.loc[item.loc.length - 1] : null;
        if (f && !errors[f]) errors[f] = FIELD_HINT[f] || `Isian "${f}" belum benar.`;
      });
      extra.errors = errors;
      extra.field = Object.keys(errors)[0] || null;
      msg = extra.field ? errors[extra.field] : d[0].msg;
    } else if (d && typeof d === 'object') {
      msg = d.message || msg;
      extra.field = d.field || null;
      extra.errors = d.errors || null;
      extra.code = d.code || null;
      extra.data = d;
    }
    throw new ApiError(msg, res.status, extra);
  }
  return data;
}

// Unggah file lalu tunggu sampai selesai diproses (status "siap" atau "gagal").
export async function uploadMedia(file, kind, onStatus) {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file);
  let m = await api('/api/media', { method: 'POST', form });
  onStatus && onStatus(m.status);
  for (let i = 0; i < 90 && m.status !== 'siap' && m.status !== 'gagal'; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    m = await api(`/api/media/${m.id}`);
    onStatus && onStatus(m.status);
  }
  if (m.status === 'gagal') throw new ApiError(m.error || 'File gagal diproses', 400);
  if (m.status !== 'siap') throw new ApiError('File terlalu lama diproses. Pastikan worker berjalan.', 408);
  return m;
}

export function fmt(n) {
  if (n === null || n === undefined) return '0';
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace('.', ',')} jt`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace('.', ',')} rb`;
  return String(n);
}

export function timeAgo(iso) {
  if (!iso) return '';
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'baru saja';
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} hari lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function initials(name) {
  return (name || '?').split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase();
}
