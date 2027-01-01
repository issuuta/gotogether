// 사진과 이름은 이 브라우저 안(IndexedDB)에만 둔다. 밖으로 보내는 코드는 없다.
let db, mem = null; const urls = new Map();
const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function open() {
  if (db || mem) return; try { const r = indexedDB.open('gotogether-face', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' }); db = await wait(r); db.onclose = () => { db = null; }; } catch { mem = new Map(); }
}
const os = m => db.transaction('photos', m).objectStore('photos');
export const keeps = () => !mem;
export async function all() { await open(); const l = mem ? [...mem.values()] : await wait(os('readonly').getAll()); return l.sort((a, b) => a.added - b.added); }
export async function put(p) { await open(); if (mem) mem.set(p.id, p); else { const s = os('readwrite'); s.put(p); await new Promise((ok, no) => { s.transaction.oncomplete = ok; s.transaction.onabort = s.transaction.onerror = () => no(s.transaction.error); }); } }
export async function del(id) { await open(); if (mem) mem.delete(id); else await wait(os('readwrite').delete(id)); }
export async function clear() { await open(); if (mem) mem.clear(); else await wait(os('readwrite').clear()); for (const u of urls.values()) if (u.startsWith('blob:')) URL.revokeObjectURL(u); urls.clear(); }
export const url = p => { if (p.src) return p.src; if (!urls.has(p.id)) urls.set(p.id, URL.createObjectURL(new Blob([p.data], { type: 'image/jpeg' }))); return urls.get(p.id); };
export const keep = () => navigator.storage?.persist?.().catch(() => { });
