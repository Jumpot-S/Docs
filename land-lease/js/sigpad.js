// Signature pad: captures strokes as compact point arrays, renders them as SVG
import { esc } from './util.js';
import { simplify } from './wire.js';

const W = 1000, H = 350;

function pathD(p) {
  return p.map(s => {
    if (s.length === 1) return `M${s[0][0]} ${s[0][1]}l0.1 0`;
    let o = `M${s[0][0]} ${s[0][1]}`;
    for (let i = 1; i < s.length - 1; i++) {
      const mx = (s[i][0] + s[i + 1][0]) / 2, my = (s[i][1] + s[i + 1][1]) / 2;
      o += `Q${s[i][0]} ${s[i][1]} ${mx} ${my}`;
    }
    const l = s[s.length - 1];
    return o + `L${l[0]} ${l[1]}`;
  }).join('');
}
export const sigSVG = p =>
  `<svg class="sig" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-label="ลายมือชื่อ"><path d="${pathD(p)}" fill="none" stroke="#1a2a6c" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function openSignPad({ title, name }) {
  return new Promise(resolve => {
    const dlg = document.createElement('dialog');
    dlg.className = 'sigdlg';
    dlg.innerHTML = `<form method="dialog">
      <h3>${esc(title)}</h3>
      <p class="muted">เซ็นด้วยนิ้วหรือเมาส์ในกรอบด้านล่าง</p>
      <canvas width="${W}" height="${H}"></canvas>
      <div class="row"><button type="button" class="btn ghost sm" data-a="undo">↶ ย้อน</button><button type="button" class="btn ghost sm" data-a="clear">ล้าง</button><span class="err"></span></div>
      <label>ชื่อ-นามสกุลผู้ลงนาม<input name="n" required value="${esc(name || '')}"></label>
      <label class="chk"><input type="checkbox" required> ข้าพเจ้าได้อ่านและเข้าใจข้อความในสัญญาทั้งหมดแล้ว และตกลงลงนามด้วยลายมือชื่ออิเล็กทรอนิกส์</label>
      <div class="row end"><button value="cancel" formnovalidate class="btn ghost">ยกเลิก</button><button value="ok" class="btn primary">ยืนยันลงนาม</button></div>
    </form>`;
    document.body.append(dlg);
    const cv = dlg.querySelector('canvas'), ctx = cv.getContext('2d'), err = dlg.querySelector('.err');
    const strokes = []; let cur = null;

    const redraw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = '#ccd'; ctx.lineWidth = 2; ctx.setLineDash([10, 10]);
      ctx.beginPath(); ctx.moveTo(40, H - 70); ctx.lineTo(W - 40, H - 70); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#1a2a6c'; ctx.lineWidth = 8; ctx.lineCap = ctx.lineJoin = 'round';
      if (strokes.length) ctx.stroke(new Path2D(pathD(strokes)));
    };
    const pt = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * W / r.width), Math.round((e.clientY - r.top) * H / r.height)]; };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); cur = [pt(e)]; strokes.push(cur); err.textContent = ''; redraw(); });
    cv.addEventListener('pointermove', e => {
      if (!cur) return;
      const p = pt(e), l = cur[cur.length - 1];
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 4) { cur.push(p); redraw(); }
    });
    const end = () => { cur = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    dlg.querySelector('[data-a=undo]').onclick = () => { strokes.pop(); redraw(); };
    dlg.querySelector('[data-a=clear]').onclick = () => { strokes.length = 0; redraw(); };
    dlg.querySelector('form').addEventListener('submit', e => {
      if (e.submitter?.value === 'ok' && !strokes.length) { e.preventDefault(); err.textContent = 'กรุณาเซ็นชื่อในกรอบก่อน'; }
    });
    dlg.addEventListener('close', () => {
      const n = dlg.querySelector('[name=n]').value.trim();
      dlg.remove();
      resolve(dlg.returnValue === 'ok' && strokes.length ? { p: simplify(strokes), n } : null);
    });
    redraw();
    dlg.showModal();
  });
}
