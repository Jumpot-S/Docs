import { $, $$, esc, uid, bahtText, money, thaiDate, addDays, addYears, todayISO, daysBetween, beYear, pack, unpack } from './util.js';
import * as store from './store.js';
import { renderContract, ROLES, roleLabel, signerName, docHash, stampDuty } from './template.js';
import { openSignPad } from './sigpad.js';
import { DEFAULTS, migrate } from './defaults.js';
import { toWire, fromWire, sigToWire, sigFromWire } from './wire.js';

const app = $('#app');
const BASE = location.origin + location.pathname;
const clone = o => JSON.parse(JSON.stringify(o));
const getP = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const setP = (o, p, v) => { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach(k => a = a[k] ??= {}); a[ks.at(-1)] = v; };

function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); }

function status(c) {
  const s = c.sigs || {};
  if (s.lessor && s.lessee && s.w1 && s.w2) return ['done', 'ลงนามครบ'];
  if (s.lessor && s.lessee) return ['part', 'รอพยานลงนาม'];
  if (Object.keys(s).length) return ['part', 'รอลงนาม'];
  return ['draft', 'ร่าง'];
}

// ---------------- Home ----------------
function home() {
  const all = store.load();
  const renewed = new Set(all.map(c => c.prevId).filter(Boolean));
  all.sort((a, b) => (b.data.start || '').localeCompare(a.data.start || ''));
  const card = c => {
    const [k, label] = status(c), d = c.data, left = d.end ? daysBetween(todayISO(), d.end) : null;
    let due = '';
    if (left !== null && !renewed.has(c.id) && !c.copy) {
      if (left < 0) due = `<span class="badge exp">หมดอายุแล้ว</span>`;
      else if (left <= 60) due = `<span class="badge warn">อีก ${left} วันหมดอายุ</span>`;
    }
    return `<a class="card" href="#/c/${c.id}">
      <div class="card-top"><b>${esc(c.no || 'ไม่มีเลขที่')}</b>${c.year > 1 ? `<span class="badge">ปีที่ ${c.year}</span>` : ''}<span class="badge ${k}">${label}</span>${c.copy ? '<span class="badge">สำเนาที่ได้รับ</span>' : ''}${due}</div>
      <div>ผู้เช่า: ${esc(d.lessee?.name || '-')}</div>
      <div class="muted">${esc(d.purpose || '')} · ${money(d.rent)} บาท/เดือน</div>
      <div class="muted">${thaiDate(d.start)} – ${thaiDate(d.end)}</div></a>`;
  };
  app.innerHTML = `
    <section class="hero"><div><h1>สัญญาเช่าที่ดิน</h1><p>สัญญาปีต่อปี · ลงนามออนไลน์ · พิมพ์/บันทึกเป็น PDF</p></div>
      <a class="btn primary" href="#/new">+ สร้างสัญญาใหม่</a></section>
    <section class="list">${all.length ? all.map(card).join('') : '<div class="empty">ยังไม่มีสัญญา กด “สร้างสัญญาใหม่” เพื่อเริ่มต้น</div>'}</section>
    <section class="tools">
      <button class="btn ghost" id="exp">⬇ สำรองข้อมูล</button>
      <label class="btn ghost">⬆ นำเข้าข้อมูล<input type="file" id="imp" accept="application/json,.json" hidden></label>
    </section>
    <p class="note">ข้อมูลสัญญาเก็บไว้ในเครื่องนี้เท่านั้น (ไม่ส่งขึ้นเซิร์ฟเวอร์) ควรกด “สำรองข้อมูล” เก็บไว้เป็นระยะ</p>`;
  $('#exp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(store.load(), null, 1)], { type: 'application/json' }));
    a.download = `land-lease-backup-${todayISO()}.json`; a.click();
  };
  $('#imp').onchange = async e => {
    try {
      const arr = JSON.parse(await e.target.files[0].text());
      if (!Array.isArray(arr)) throw new Error('รูปแบบไฟล์ไม่ถูกต้อง');
      const cur = store.load(), ids = new Set(cur.map(c => c.id));
      const add = arr.filter(c => c.id && c.data && !ids.has(c.id));
      store.saveAll(cur.concat(add)); toast(`นำเข้า ${add.length} สัญญา`); home();
    } catch (err) { alert('นำเข้าไม่สำเร็จ: ' + err.message); }
  };
}

// ---------------- Editor ----------------
const person = p => [[p + '.name', 'ชื่อ-นามสกุล (พร้อมคำนำหน้า)', 'text', { wide: 1 }], [p + '.age', 'อายุ (ปี)', 'number'], [p + '.idcard', 'เลขบัตรประชาชน 13 หลัก', 'text', { ph: 'x-xxxx-xxxxx-xx-x' }],
  [p + '.address', 'ที่อยู่ (บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด)', 'textarea'], [p + '.phone', 'โทรศัพท์', 'tel'], [p + '.contact', 'LINE ID / อีเมล', 'text']];
const PARTY_OPT = [['lessor', 'ผู้ให้เช่า'], ['lessee', 'ผู้เช่า'], ['both', 'คนละครึ่ง']];
const SCHEMA = [
  ['ข้อมูลสัญญา', [['no', 'เลขที่สัญญา'], ['madeDate', 'วันที่ทำสัญญา', 'date'], ['place', 'สถานที่ทำสัญญา', 'text', { wide: 1, ph: 'เช่น บ้านเลขที่ ... ถนน ... ตำบล ... อำเภอ ... จังหวัด ...' }]]],
  ['ผู้ให้เช่า (เจ้าของที่ดิน)', person('lessor')],
  ['ผู้เช่า', [['lessee.kind', 'ประเภทผู้เช่า', 'select', { opt: [['person', 'บุคคลธรรมดา'], ['company', 'นิติบุคคล (บริษัท/ห้างหุ้นส่วน)'] ] }],
    ['lessee.name', 'ชื่อ-นามสกุล หรือ ชื่อนิติบุคคล', 'text', { wide: 1 }],
    ['lessee.age', 'อายุ (ปี)', 'number', { cls: 'lp' }], ['lessee.idcard', 'เลขบัตรประชาชน 13 หลัก', 'text', { cls: 'lp' }],
    ['lessee.regNo', 'เลขทะเบียนนิติบุคคล', 'text', { cls: 'lc' }], ['lessee.rep', 'ชื่อผู้มีอำนาจลงนามแทนนิติบุคคล', 'text', { cls: 'lc' }],
    ['lessee.address', 'ที่อยู่ (ตามทะเบียนบ้าน / ที่ตั้งสำนักงาน)', 'textarea'], ['lessee.phone', 'โทรศัพท์', 'tel'], ['lessee.contact', 'LINE ID / อีเมล', 'text']]],
  ['ต่อเนื่องจากสัญญาเดิม', [['cont.on', 'สัญญานี้ต่อเนื่องจากสัญญาเดิม (ไม่ใช่การเช่าครั้งแรก)', 'check', { wide: 1 }],
    ['cont.start', 'สัญญาเดิม: วันเริ่มเช่า (ตามที่เขียนในสัญญาเดิม)', 'date', { cls: 'ct' }], ['cont.end', 'สัญญาเดิม: วันสิ้นสุด (ตามที่เขียนในสัญญาเดิม)', 'date', { cls: 'ct' }],
    ['cont.advAmount', 'เงินค่าเช่าล่วงหน้าตามสัญญาเดิม (บาท)', 'number', { cls: 'ct' }], ['cont.advNote', 'เงินล่วงหน้าเดิมหักเป็นค่าเช่าเดือนใด (ถ้าทราบ)', 'text', { cls: 'ct', ph: 'เช่น เดือนพฤษภาคม ถึงกรกฎาคม 2567' }],
    ['cont.arrears', 'ค่าเช่าเดิมค้างชำระ (บาท) — 0 = ไม่มี', 'number', { cls: 'ct' }], ['cont.arrearsDue', 'ค่าเช่าค้างจะชำระภายในวันที่', 'date', { cls: 'ct' }],
    ['cont.conditionDate', 'วันที่ตรวจและบันทึกสภาพที่ดิน (ว่าง = วันเริ่มสัญญานี้)', 'date', { cls: 'ct' }]]],
  ['ที่ดินที่เช่า', [['land.docType', 'ประเภทเอกสารสิทธิ์', 'select', { opt: ['โฉนดที่ดิน', 'หนังสือรับรองการทำประโยชน์ (น.ส.3 ก.)', 'หนังสือรับรองการทำประโยชน์ (น.ส.3)', 'เอกสารสิทธิ์อื่น'].map(x => [x, x]) }],
    ['land.docNo', 'เลขที่เอกสารสิทธิ์'], ['land.landNo', 'เลขที่ดิน'], ['land.surveyPage', 'หน้าสำรวจ'],
    ['land.tambon', 'ตำบล/แขวง'], ['land.amphoe', 'อำเภอ/เขต'], ['land.province', 'จังหวัด'], ['land.area', 'เนื้อที่ที่เช่า', 'text', { ph: 'เช่น ประมาณ 1 งาน หรือ กว้าง 20 x ยาว 40 เมตร' }],
    ['land.portion', 'รายละเอียดส่วนที่เช่า', 'textarea'], ['land.map', 'มีแผนที่สังเขปแนบท้ายสัญญา', 'check']]],
  ['วัตถุประสงค์และระยะเวลา', [['purpose', 'วัตถุประสงค์การเช่า', 'text', { wide: 1 }], ['business', 'ชื่อโรงแรม/กิจการที่ใช้ลานจอด', 'text', { wide: 1, ph: 'เช่น โรงแรม ...' }],
    ['bannedVehicles', 'ยานพาหนะที่ห้ามจอด', 'textarea', { wide: 1, rows: 2 }], ['start', 'วันเริ่มเช่า', 'date'], ['end', 'วันสิ้นสุด (ครบ 1 ปี)', 'date']]],
  ['ค่าเช่าและการชำระเงิน', [['rent', 'ค่าเช่าต่อเดือน (บาท)', 'number'], ['dueDay', 'ชำระภายในวันที่ ... ของทุกเดือน', 'number'],
    ['payMethod', 'วิธีชำระ', 'select', { opt: [['transfer', 'โอนเข้าบัญชีธนาคาร'], ['cash', 'เงินสด']] }],
    ['bank.name', 'ธนาคาร', 'text', { pay: 1 }], ['bank.acct', 'เลขที่บัญชี', 'text', { pay: 1 }], ['bank.holder', 'ชื่อบัญชี', 'text', { pay: 1 }],
    ['advanceMonths', 'ค่าเช่าล่วงหน้าที่รับวันทำสัญญา (เดือน)', 'number'],
    ['advanceApply', 'ค่าเช่าล่วงหน้านี้ใช้เป็นค่าเช่าเดือนไหน', 'select', { opt: [['first', 'เดือนแรก ๆ (เริ่มเก็บรายเดือนเดือนถัดไป)'], ['last', 'เดือนท้าย ๆ ของสัญญา']] }],
    ['securityMonths', 'เงินประกัน/มัดจำ (เดือน) — 0 = ไม่มี', 'number'],
    ['earlyExit', 'ผู้เช่าบอกเลิกก่อนกำหนด (แจ้งถูกต้อง) ค่าเช่าล่วงหน้า', 'select', { opt: [['offset', 'หักเป็นค่าเช่าถึงวันเลิก ส่วนเหลือคืน'], ['forfeit', 'ไม่คืน (ริบทั้งหมด)']], cls: 'adv-last' }], ['lateFee', 'ค่าปรับชำระล่าช้า (บาท/วัน)', 'number'], ['payNoticeDays', 'ค้างค่าเช่า: มีหนังสือให้ชำระภายใน (วัน) ก่อนบอกเลิก', 'number']]],
  ['ภาษีและค่าใช้จ่าย', [['landTaxBy', 'ภาษีที่ดินและสิ่งปลูกสร้าง ผู้ชำระ', 'select', { opt: PARTY_OPT.slice(0, 2) }], ['stampBy', 'อากรแสตมป์', 'select', { opt: [['none', 'ไม่ระบุในสัญญา'], ...PARTY_OPT.map(([k, t]) => [k, t + 'เป็นผู้ชำระ'])] }]]],
  ['การปรับปรุงที่ดิน', [['works', 'งานที่อนุญาตให้ผู้เช่าทำ (บรรทัดละ 1 รายการ)', 'textarea', { wide: 1, rows: 5 }]]],
  ['การต่อสัญญาและการเลิกสัญญา', [['renewNotice', 'แจ้งต่อสัญญาล่วงหน้า (วัน)', 'number'], ['increaseCap', 'ปรับค่าเช่าปีถัดไปไม่เกิน (%)', 'number'], ['renewOptionYears', 'สิทธิผู้เช่าต่ออายุ: เช่ารวมได้ถึง (ปี) — 0 = ไม่ให้สิทธิ', 'number'],
    ['terminateNotice', 'ผู้เช่าบอกเลิกล่วงหน้า (วัน)', 'number'], ['cureDays', 'ระยะเวลาให้แก้ไขเมื่อผิดสัญญา (วัน)', 'number'],
    ['moveOutDays', 'สิ้นสุดตามกำหนด: ขนย้ายภายใน (วัน)', 'number'], ['moveOutDaysBreach', 'ถูกบอกเลิก: ขนย้ายภายใน (วัน)', 'number'], ['moveOutRent', 'ระหว่างขนย้าย', 'select', { opt: [['prorata', 'คิดค่าใช้ที่ดินรายวัน'], ['free', 'ไม่คิดค่าเช่า']] }], ['overstayFee', 'ค่าปรับอยู่เกินกำหนด (บาท/วัน)', 'number']]],
  ['พยาน ข้อตกลงเพิ่มเติม และเอกสารแนบ', [['w1', 'ชื่อพยานคนที่ 1'], ['w2', 'ชื่อพยานคนที่ 2'],
    ['extra', 'ข้อตกลงเพิ่มเติม (บรรทัดละ 1 ข้อ)', 'textarea', { wide: 1 }], ['attach', 'เอกสารแนบท้าย (บรรทัดละ 1 รายการ)', 'textarea', { wide: 1 }]]]
];

function field([p, label, type = 'text', o = {}], data) {
  const val = getP(data, p) ?? '', cls = `fld${o.wide || type === 'textarea' ? ' wide' : ''}${o.pay ? ' pay' : ''}${o.cls ? ' ' + o.cls : ''}`;
  if (type === 'check') return `<label class="${cls} chk"><input type="checkbox" name="${p}" ${val ? 'checked' : ''}> ${label}</label>`;
  if (type === 'select') return `<label class="${cls}">${label}<select name="${p}">${o.opt.map(([k, t]) => `<option value="${esc(k)}" ${k === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  if (type === 'textarea') return `<label class="${cls}">${label}<textarea name="${p}" rows="${o.rows || 3}">${esc(val)}</textarea></label>`;
  return `<label class="${cls}">${label}<input type="${type}" name="${p}" value="${esc(val)}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${type === 'number' ? 'inputmode="decimal" step="any" min="0"' : ''}></label>`;
}

function nextNo(madeDate) {
  const y = beYear(madeDate), pre = `LL-${y}-`;
  const n = store.load().map(c => c.no || '').filter(s => s.startsWith(pre)).map(s => +s.slice(pre.length) || 0);
  return pre + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0');
}

function editor(id, renewFrom) {
  let c, prev = null;
  if (id) { c = store.get(id); if (!c) return go('#/'); c = clone(c); c.data = migrate(c.data); }
  else {
    const today = todayISO();
    c = { id: uid(), year: 1, createdAt: new Date().toISOString(), sigs: {}, data: clone(DEFAULTS) };
    c.data.madeDate = today; c.data.start = today; c.data.end = addDays(addYears(today, 1), -1);
    if (renewFrom && (prev = store.get(renewFrom))) {
      c.data = migrate(prev.data);
      c.data.madeDate = today;
      c.data.start = addDays(prev.data.end, 1);
      c.data.end = addDays(addYears(c.data.start, 1), -1);
      Object.assign(c, { prevId: prev.id, prevNo: prev.no, chainId: prev.chainId || prev.id, year: (prev.year || 1) + 1 });
    }
    c.no = nextNo(today);
  }
  const data = { ...c.data, no: c.no };
  const signed = Object.keys(c.sigs || {}).length;
  app.innerHTML = `
    <div class="bar"><a class="btn ghost" href="${id ? '#/c/' + id : '#/'}">← กลับ</a><h2>${id ? 'แก้ไขสัญญา' : prev ? `ต่อสัญญาปีที่ ${c.year}` : 'สร้างสัญญาใหม่'}</h2></div>
    ${signed ? '<div class="alert">สัญญานี้มีผู้ลงนามแล้ว หากบันทึกการแก้ไข ลายมือชื่อทั้งหมดจะถูกล้าง และต้องลงนามใหม่</div>' : ''}
    ${prev ? `<div class="info">ต่อจากสัญญาเลขที่ <b>${esc(prev.no)}</b> · ค่าเช่าปีก่อน ${money(prev.data.rent)} บาท/เดือน · ปรับได้ไม่เกิน ${esc(prev.data.increaseCap)}% (≤ ${money(Math.floor(prev.data.rent * (1 + (prev.data.increaseCap || 0) / 100)))} บาท)</div>` : ''}
    <form id="f" class="form" novalidate>
      ${SCHEMA.map(([t, fs]) => `<fieldset><legend>${t}</legend><div class="grid">${fs.map(f => field(f, data)).join('')}</div></fieldset>`).join('')}
      <div id="calc" class="calc"></div>
      <div class="sticky"><a class="btn ghost" href="${id ? '#/c/' + id : '#/'}">ยกเลิก</a><button class="btn primary">บันทึกและดูสัญญา</button></div>
    </form>`;
  const f = $('#f');
  const read = () => {
    const d = clone(c.data);
    SCHEMA.forEach(([, fs]) => fs.forEach(([p, , type]) => {
      const el = f.elements[p];
      setP(d, p, type === 'check' ? el.checked : type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim());
    }));
    return d;
  };
  const upd = () => {
    const d = read(), r = Number(d.rent) || 0;
    $('#calc').innerHTML = `ค่าเช่า ${money(r)} บาท (${bahtText(r)}) · รวมทั้งปี ${money(r * 12)} บาท ${d.stampBy !== 'none' ? ` · อากรแสตมป์ ${money(stampDuty(d))} บาท` : ''}` +
      ` · รับวันทำสัญญา ${money(r * ((Number(d.advanceMonths) || 0) + (Number(d.securityMonths) || 0)))} บาท (ค่าเช่าล่วงหน้า ${money(r * (Number(d.advanceMonths) || 0))}${Number(d.securityMonths) ? ` + เงินประกัน ${money(r * Number(d.securityMonths))}` : ' · ไม่มีเงินประกัน'})` +
      (Number(d.advanceMonths) && d.advanceApply === 'first' ? ` · เริ่มเก็บรายเดือนเดือนที่ ${Number(d.advanceMonths) + 1}` : '');
    $$('.pay', f).forEach(el => el.hidden = d.payMethod === 'cash');
    $$('.adv-last', f).forEach(el => el.hidden = d.advanceApply === 'first');
    $$('.lp', f).forEach(el => el.hidden = d.lessee.kind === 'company');
    $$('.lc', f).forEach(el => el.hidden = d.lessee.kind !== 'company');
    $$('.ct', f).forEach(el => el.hidden = !d.cont.on);
  };
  f.addEventListener('input', upd);
  f.elements.start.addEventListener('change', e => { if (e.target.value) f.elements.end.value = addDays(addYears(e.target.value, 1), -1); });
  upd();
  f.onsubmit = e => {
    e.preventDefault();
    const d = read();
    const miss = [['lessor.name', 'ชื่อผู้ให้เช่า'], ['lessee.name', 'ชื่อผู้เช่า'], ['start', 'วันเริ่มเช่า'], ['end', 'วันสิ้นสุด'], ['rent', 'ค่าเช่า']].filter(([p]) => !getP(d, p)).map(x => x[1]);
    if (miss.length) return alert('กรุณากรอก: ' + miss.join(', '));
    if (d.end <= d.start) return alert('วันสิ้นสุดต้องอยู่หลังวันเริ่มเช่า');
    if (signed && !confirm('บันทึกแล้วลายมือชื่อทั้งหมดจะถูกล้าง ต้องการดำเนินการต่อหรือไม่?')) return;
    if (!c.prevId) d.firstStart = d.start; else d.firstStart = d.firstStart || d.start;
    c.no = d.no; delete d.no; c.data = d; c.sigs = {};
    store.put(c); toast('บันทึกแล้ว'); go('#/c/' + c.id);
  };
}

// ---------------- Share dialog ----------------
function shareDialog(title, desc, url) {
  const dlg = document.createElement('dialog');
  dlg.className = 'sharedlg';
  dlg.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3><p class="muted">${desc}</p>
    <textarea readonly rows="3">${esc(url)}</textarea>
    <div class="row wrap">
      ${navigator.share ? '<button type="button" class="btn primary" data-a="share">แชร์…</button>' : ''}
      <button type="button" class="btn" data-a="copy">คัดลอกลิงก์</button>
      <a class="btn line" target="_blank" rel="noopener" href="https://line.me/R/share?text=${encodeURIComponent(title + '\n' + url)}">ส่งทาง LINE</a>
      <button class="btn ghost">ปิด</button></div></form>`;
  document.body.append(dlg);
  dlg.querySelector('[data-a=copy]').onclick = async () => {
    try { await navigator.clipboard.writeText(url); toast('คัดลอกลิงก์แล้ว'); } catch { dlg.querySelector('textarea').select(); document.execCommand('copy'); toast('คัดลอกลิงก์แล้ว'); }
  };
  const sh = dlg.querySelector('[data-a=share]');
  if (sh) sh.onclick = () => navigator.share({ title, text: title, url }).catch(() => {});
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}

// ---------------- Contract view (owner) ----------------
async function view(id) {
  const c = store.get(id);
  if (!c) return go('#/');
  const h = await docHash(c), [k, label] = status(c), sigs = c.sigs || {};
  const stale = Object.keys(sigs).filter(r => sigs[r].h !== h);
  const hasNext = store.load().some(x => x.prevId === c.id);
  const rows = ROLES.map(([r]) => {
    const s = sigs[r], name = signerName(c, r);
    return `<div class="sigrow"><div><b>${roleLabel(r)}</b><br><span class="muted">${esc(s?.n || name || 'ยังไม่ระบุชื่อ (กรอกชื่อตอนเซ็นได้)')}</span></div>
      ${s ? `<div class="ok">✓ ลงนามแล้ว<br><span class="muted small">${thaiDate(s.at.slice(0, 10))}</span></div>`
        : `<div class="row wrap end"><button class="btn sm primary" data-sign="${r}">เซ็นบนเครื่องนี้</button><button class="btn sm" data-req="${r}">ส่งลิงก์ให้เซ็น</button></div>`}</div>`;
  }).join('');
  app.innerHTML = `
    <div class="bar no-print"><a class="btn ghost" href="#/">← รายการ</a><h2>${esc(c.no)}</h2><span class="badge ${k}">${label}</span></div>
    <section class="panel no-print">
      ${stale.length ? `<div class="alert">ถ้อยคำสัญญาได้รับการปรับปรุง ลายเซ็นของ ${stale.map(roleLabel).join(', ')} ลงไว้กับถ้อยคำเดิม จึงไม่ตรงกับสัญญาฉบับนี้ <button class="btn sm" id="resign">ล้างลายเซ็นเพื่อเซ็นใหม่</button></div>` : ''}
      <h3>การลงนาม</h3>${rows}
      <p class="muted small">ผู้ให้เช่า ผู้เช่า และพยานทั้ง 2 คน เซ็นได้ทั้งบนเครื่องนี้ หรือกด “ส่งลิงก์ให้เซ็น” ส่งทาง LINE/อีเมล ให้แต่ละคนเปิดเซ็นบนมือถือของตนเอง แล้วกดส่งลายเซ็นกลับมา — เปิดลิงก์ที่ได้รับกลับบนเครื่องนี้ ลายเซ็นจะถูกแนบเข้าสัญญาโดยอัตโนมัติ</p>
      <div class="row wrap">
        <button class="btn primary" id="print">🖨 พิมพ์ / บันทึก PDF</button>
        <button class="btn" id="shareCopy">ส่งสำเนาสัญญา</button>
        ${c.copy ? '' : `<a class="btn" href="#/e/${c.id}">✎ แก้ไข</a>`}
        ${c.copy || hasNext ? '' : `<a class="btn" href="#/new/${c.id}">↻ ต่อสัญญาปีถัดไป</a>`}
        <button class="btn ghost danger" id="del">ลบ</button>
      </div>
    </section>
    ${renderContract(c, h)}`;
  $$('[data-sign]').forEach(b => b.onclick = async () => {
    const r = b.dataset.sign;
    const s = await openSignPad({ title: `ลงนามในฐานะ${roleLabel(r)}`, name: signerName(c, r) });
    if (!s) return;
    c.sigs = { ...sigs, [r]: { ...s, at: new Date().toISOString(), h } };
    store.put(c); toast('ลงนามแล้ว'); view(id);
  });
  $$('[data-req]').forEach(b => b.onclick = async () => {
    const r = b.dataset.req;
    const url = BASE + '#s=' + await pack({ t: 's', r, w: toWire(c, false) });
    shareDialog(`ขอเชิญลงนามสัญญาเช่าที่ดิน ${c.no} (${roleLabel(r)})`, `ส่งลิงก์นี้ให้ <b>${esc(signerName(c, r) || roleLabel(r))}</b> เพื่อเปิดอ่านและลงนาม`, url);
  });
  $('#shareCopy').onclick = async () => {
    const url = BASE + '#v=' + await pack({ t: 'v', w: toWire(c, true) });
    shareDialog(`สัญญาเช่าที่ดิน ${c.no}`, 'ผู้รับเปิดลิงก์เพื่อดู บันทึกสำเนา หรือพิมพ์เป็น PDF ได้', url);
  };
  $('#resign')?.addEventListener('click', () => { if (confirm('ล้างลายเซ็นทั้งหมดของสัญญานี้ เพื่อให้ทุกคนเซ็นใหม่กับถ้อยคำปัจจุบัน?')) { c.sigs = {}; store.put(c); view(id); } });
  $('#print').onclick = () => printDoc(c);
  $('#del').onclick = () => { if (confirm(`ลบสัญญา ${c.no}? (ย้อนกลับไม่ได้)`)) { store.del(c.id); go('#/'); } };
}
function printDoc(c) { const t = document.title; document.title = `สัญญาเช่าที่ดิน-${c.no}`; window.print(); document.title = t; }

// ---------------- Incoming links (signer / copy) ----------------
const INKEY = 'landlease.incoming';
const getIn = () => { try { return JSON.parse(sessionStorage.getItem(INKEY)); } catch { return null; } };
const setIn = v => { try { sessionStorage.setItem(INKEY, JSON.stringify(v)); } catch { } };

async function incoming() {
  const inc = getIn();
  if (!inc) return go('#/');
  const { c, role } = inc, h = await docHash(c), mine = role && c.sigs?.[role];
  const banner = role
    ? (mine ? `<div class="info">✓ คุณลงนามในฐานะ <b>${roleLabel(role)}</b> แล้ว — กด <b>“ส่งลายเซ็นกลับ”</b> เพื่อส่งให้ผู้จัดทำสัญญา</div>`
      : `<div class="info">คุณได้รับเชิญให้ลงนามสัญญาเช่าที่ดินในฐานะ <b>${roleLabel(role)}</b>${signerName(c, role) ? ` (${esc(signerName(c, role))})` : ''} กรุณาอ่านสัญญาด้านล่างให้ครบถ้วน แล้วกดปุ่ม “ลงนาม”</div>`)
    : '<div class="info">สำเนาสัญญาเช่าที่ดินที่ส่งถึงคุณ</div>';
  app.innerHTML = `
    <div class="bar no-print"><a class="btn ghost" href="#/">← หน้าหลัก</a><h2>${esc(c.no)}</h2></div>
    <section class="panel no-print">${banner}
      <div class="row wrap">
        ${role && !mine ? '<button class="btn primary big" id="sign">✍ ลงนาม</button>' : ''}
        ${mine ? '<button class="btn primary" id="ret">ส่งลายเซ็นกลับ</button>' : ''}
        <button class="btn" id="save">บันทึกสำเนาไว้ในเครื่อง</button>
        <button class="btn" id="print">🖨 พิมพ์ / PDF</button>
      </div></section>
    ${renderContract(c, h)}
    ${role && !mine ? '<div class="sticky no-print"><button class="btn primary big" id="sign2">✍ ลงนามสัญญานี้</button></div>' : ''}`;
  const sendBack = async () => {
    const url = BASE + '#r=' + await pack({ t: 'r', i: c.id, r: role, h, g: sigToWire(c.sigs[role]) });
    shareDialog(`ลายเซ็น${roleLabel(role)} สัญญา ${c.no}`, 'ส่งลิงก์นี้กลับไปให้ผู้จัดทำสัญญา (ผู้ให้เช่า) เปิดบนเครื่องที่สร้างสัญญา', url);
  };
  const doSign = async () => {
    const s = await openSignPad({ title: `ลงนามในฐานะ${roleLabel(role)}`, name: signerName(c, role) });
    if (!s) return;
    c.sigs = { ...(c.sigs || {}), [role]: { ...s, at: new Date().toISOString(), h } };
    setIn({ c, role });
    const local = store.get(c.id); // same device as the owner → attach directly
    if (local && !local.copy && await docHash(local) === h) { local.sigs = { ...(local.sigs || {}), [role]: c.sigs[role] }; store.put(local); }
    await incoming(); sendBack();
  };
  $('#sign')?.addEventListener('click', doSign);
  $('#sign2')?.addEventListener('click', doSign);
  $('#ret')?.addEventListener('click', sendBack);
  $('#print').onclick = () => printDoc(c);
  $('#save').onclick = () => {
    const local = store.get(c.id);
    if (local && !local.copy) return toast('มีต้นฉบับสัญญานี้ในเครื่องแล้ว');
    store.put({ ...c, copy: true, createdAt: local?.createdAt || new Date().toISOString() });
    toast('บันทึกสำเนาแล้ว ดูได้ที่หน้าหลัก');
  };
}

async function applyReturn(o) {
  if (o.g) o = { id: o.i, role: o.r, h: o.h, sig: sigFromWire(o.g) }; // compact format
  const c = store.get(o.id);
  if (!c || c.copy) { alert('ไม่พบต้นฉบับสัญญานี้ในเครื่อง — กรุณาเปิดลิงก์บนเครื่องที่ใช้สร้างสัญญา'); return go('#/'); }
  if (await docHash(c) !== o.h || o.sig?.h !== o.h) { alert('ลายเซ็นนี้ลงนามบนสัญญาฉบับที่ไม่ตรงกับฉบับปัจจุบัน (สัญญาอาจถูกแก้ไขหลังส่งลิงก์) กรุณาส่งลิงก์ให้ลงนามใหม่'); return go('#/c/' + c.id); }
  c.sigs = { ...(c.sigs || {}), [o.role]: o.sig };
  store.put(c); toast(`แนบลายเซ็น${roleLabel(o.role)}เรียบร้อย`);
  go('#/c/' + c.id);
}

// ---------------- Router ----------------
function go(h) { if (location.hash === h) route(); else location.hash = h; }
async function route() {
  const h = location.hash;
  window.scrollTo(0, 0);
  const m = h.match(/^#([srv])=(.+)$/);
  if (m) {
    try {
      const o = await unpack(m[2]);
      if (o.t === 'r') return applyReturn(o);
      const c = o.w ? fromWire(o.w) : o.c; // o.c = links made by the first version
      setIn({ c, role: o.t === 's' ? (o.r || o.role) : null });
      history.replaceState(null, '', '#/in');
      return incoming();
    } catch { alert('ลิงก์ไม่ถูกต้องหรือไม่ครบถ้วน'); return go('#/'); }
  }
  const [, r, id] = h.match(/^#\/(\w+)?\/?(.*)$/) || [];
  if (r === 'c') return view(id);
  if (r === 'e') return editor(id);
  if (r === 'new') return editor(null, id);
  if (r === 'in') return incoming();
  home();
}
addEventListener('hashchange', route);
route();

// ---------------- PWA install ----------------
let deferred;
const ib = $('#install');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; ib.hidden = false; });
ib.onclick = async () => {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; ib.hidden = true; return; }
  alert('iPhone/iPad: เปิดใน Safari แล้วกดปุ่ม “แชร์” → “เพิ่มไปยังหน้าจอโฮม”\nAndroid/PC: เปิดเมนูของเบราว์เซอร์ → “ติดตั้งแอป”');
};
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (!standalone && /iphone|ipad|ipod/i.test(navigator.userAgent)) ib.hidden = false;
addEventListener('appinstalled', () => { ib.hidden = true; toast('ติดตั้งแอปแล้ว'); });
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
