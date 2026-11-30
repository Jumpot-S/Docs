// Local storage of contracts (on this device only)
const KEY = 'landlease.v1';
export const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const saveAll = a => {
  try { localStorage.setItem(KEY, JSON.stringify(a)); return true; }
  catch (e) { alert('บันทึกไม่สำเร็จ: ' + e.message); return false; }
};
export const get = id => load().find(c => c.id === id);
export function put(c) {
  const a = load();
  c.updatedAt = new Date().toISOString();
  const i = a.findIndex(x => x.id === c.id);
  if (i < 0) a.push(c); else a[i] = c;
  saveAll(a);
  return c;
}
export const del = id => saveAll(load().filter(c => c.id !== id));
