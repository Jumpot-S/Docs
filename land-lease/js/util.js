// Utilities: escaping, Thai baht text, Thai dates, hashing, link payload packing
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---- Thai baht text (e.g. 5000 -> "ห้าพันบาทถ้วน")
const D = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const P = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
function read6(s) {
  let o = '', hi = false; const L = s.length;
  for (let i = 0; i < L; i++) {
    const d = +s[i], p = L - 1 - i;
    if (!d) continue;
    if (p === 1 && d === 1) o += 'สิบ';
    else if (p === 1 && d === 2) o += 'ยี่สิบ';
    else if (p === 0 && d === 1 && hi) o += 'เอ็ด';
    else o += D[d] + P[p];
    hi = true;
  }
  return o;
}
function readNum(s) {
  s = s.replace(/^0+/, '');
  if (!s) return '';
  return s.length > 6 ? readNum(s.slice(0, -6)) + 'ล้าน' + read6(s.slice(-6)) : read6(s);
}
export function bahtText(n) {
  n = Number(n) || 0;
  const [i, f] = n.toFixed(2).split('.');
  const ib = readNum(i), fs = readNum(f);
  if (!ib && !fs) return 'ศูนย์บาทถ้วน';
  return (ib ? ib + 'บาท' : '') + (fs ? fs + 'สตางค์' : 'ถ้วน');
}
export const money = n => (Number(n) || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });

// ---- Dates (ISO yyyy-mm-dd, handled in UTC to avoid timezone drift)
const toD = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const toISO = d => d.toISOString().slice(0, 10);
export const todayISO = () => { const n = new Date(); return toISO(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()))); };
export const addDays = (iso, n) => { const d = toD(iso); d.setUTCDate(d.getUTCDate() + n); return toISO(d); };
export const addMonths = (iso, n) => { const d = toD(iso), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, last)); return toISO(d); };
export const addYears = (iso, n) => { const d = toD(iso); d.setUTCFullYear(d.getUTCFullYear() + n); return toISO(d); };
export const daysBetween = (a, b) => Math.round((toD(b) - toD(a)) / 864e5);
export const thaiDate = iso => iso ? new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'UTC' }).format(toD(iso)) : '';
export const thaiDateTime = iso => iso ? new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Bangkok' }).format(new Date(iso)) + ' น.' : '';
export const beYear = iso => (iso ? toD(iso).getUTCFullYear() : new Date().getFullYear()) + 543;

// ---- Hashing
export function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  return JSON.stringify(v ?? null);
}
export async function sha256(str) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

// ---- Link payloads: JSON -> deflate -> base64url (data stays in the #hash, never sent to a server)
const b64u = {
  enc: u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec: s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); const b = atob(s + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); }
};
async function pipe(u8, stream) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); }
export async function pack(obj) {
  const u8 = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined') { try { return 'z' + b64u.enc(await pipe(u8, new CompressionStream('deflate-raw'))); } catch { /* fall through */ } }
  return 'p' + b64u.enc(u8);
}
export async function unpack(s) {
  const u8 = b64u.dec(s.slice(1));
  const raw = s[0] === 'z' ? await pipe(u8, new DecompressionStream('deflate-raw')) : u8;
  return JSON.parse(new TextDecoder().decode(raw));
}
