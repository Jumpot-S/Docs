// Compact link format: keeps signing links short enough for LINE / SMS
// - contract fields equal to DEFAULTS are omitted and restored on the other side
// - signature strokes are simplified and delta-encoded as a short string
// - sign-request links carry no stroke data of other signers (only name/time/hash)
import { DEFAULTS } from './defaults.js';

const U = '\u0000'; // marks "key absent in original"
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function diffData(d) {
  const out = {};
  for (const k of Object.keys(d)) {
    const v = d[k], dv = DEFAULTS[k];
    if (!(k in DEFAULTS)) { out[k] = v; continue; }
    if (isObj(v) && isObj(dv)) {
      const sub = {};
      for (const kk of Object.keys(v)) if (!same(v[kk], dv[kk])) sub[kk] = v[kk];
      for (const kk of Object.keys(dv)) if (!(kk in v)) sub[kk] = U;
      if (Object.keys(sub).length) out[k] = sub;
    } else if (!same(v, dv)) out[k] = v;
  }
  for (const k of Object.keys(DEFAULTS)) if (!(k in d)) out[k] = U;
  return out;
}
export function mergeData(w) {
  const o = JSON.parse(JSON.stringify(DEFAULTS));
  for (const [k, v] of Object.entries(w)) {
    if (v === U) delete o[k];
    else if (isObj(v) && isObj(o[k])) for (const [kk, vv] of Object.entries(v)) { if (vv === U) delete o[k][kk]; else o[k][kk] = vv; }
    else o[k] = v;
  }
  return o;
}

// ---- strokes: Ramer–Douglas–Peucker simplification + delta string "x,y,dx,dy..;.."
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  let max = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / len;
    if (d > max) { max = d; idx = i; }
  }
  return max > eps ? rdp(pts.slice(0, idx + 1), eps).slice(0, -1).concat(rdp(pts.slice(idx), eps)) : [a, b];
}
export const simplify = (p, eps = 2.5) => p.map(s => rdp(s, eps));
export function encStrokes(p) {
  return simplify(p).map(s => {
    let px = 0, py = 0;
    return s.map(([x, y]) => { const r = `${x - px},${y - py}`; px = x; py = y; return r; }).join(',');
  }).join(';');
}
export function decStrokes(str) {
  if (!str) return null;
  return str.split(';').map(s => {
    const n = s.split(',').map(Number), out = []; let x = 0, y = 0;
    for (let i = 0; i < n.length; i += 2) { x += n[i]; y += n[i + 1]; out.push([x, y]); }
    return out;
  });
}

const sigOut = (s, strokes) => ({ n: s.n, a: s.at, h: s.h, ...(strokes && s.p ? { p: encStrokes(s.p) } : {}) });
const sigIn = s => ({ n: s.n, at: s.a, h: s.h, p: decStrokes(s.p) });

export function toWire(c, strokes) {
  const s = {};
  for (const [r, v] of Object.entries(c.sigs || {})) s[r] = sigOut(v, strokes);
  return { i: c.id, n: c.no, y: c.year, v: c.prevNo || '', d: diffData(c.data), s };
}
export function fromWire(w) {
  const sigs = {};
  for (const [r, v] of Object.entries(w.s || {})) sigs[r] = sigIn(v);
  return { id: w.i, no: w.n, year: w.y, prevNo: w.v || undefined, data: mergeData(w.d), sigs };
}
export const sigToWire = s => sigOut(s, true);
export const sigFromWire = sigIn;
