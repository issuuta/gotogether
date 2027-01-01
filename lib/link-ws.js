// 방 서버(server/worker.js)와 잇는 연결. 다른 서비스로 바꾸려면 같은 모양(on, send, now, close, up)의 파일로 갈아 끼운다
const mono = () => performance.timeOrigin + performance.now();
function sock(url, hello, take) {
  let ws, off = null, best = Infinity, dead = false, wait = 400, timer, tick; const L = { up: false, now: () => off === null ? Date.now() : mono() + off, raw: s => { if (ws?.readyState === 1) ws.send(JSON.stringify(s)); } };
  const ping = () => L.raw({ c: mono() }), stop = () => { clearTimeout(timer); clearInterval(tick); };
  const go = () => {
    if (dead) return; stop(); const w = ws = new WebSocket(url);
    w.onopen = () => { w.send(JSON.stringify(hello)); for (let i = 0; i < 6; i++) setTimeout(ping, 60 + i * 170); tick = setInterval(() => { best *= 1.15; ping(); }, 25000); };
    w.onmessage = e => { if (w !== ws) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.c !== undefined && m.s) { const rtt = mono() - m.c; if (rtt < best) { best = rtt; off = m.s + rtt / 2 - mono(); } return; } if (m.ok) { L.up = true; wait = 400; } take(m); };
    w.onclose = e => { if (w !== ws) return; stop(); const was = L.up; L.up = false; if (e.code >= 4000 && e.code < 4100) { dead = true; return take({ gone: { 4001: 'end', 4003: 'twin', 4004: 'none', 4005: 'full' }[e.code] || 'no' }); } if (was) take({ down: true }); timer = setTimeout(go, wait + Math.random() * 200); wait = Math.min(5000, wait * 1.7); };
  };
  const wake = () => { if (!document.hidden && !dead && (!ws || ws.readyState > 1)) { wait = 400; go(); } }; document.addEventListener('visibilitychange', wake); addEventListener('online', wake); go();
  L.end = () => { dead = true; stop(); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); ws?.close(1000); }; return L;
}
export function hostLink(base, id, key) {
  let f = () => { }; const S = sock(`${base}/r/${id}`, { host: key }, m => { if (m.ok) f({ up: true, pids: m.pids }); else if (m.down) f({ up: false }); else if (m.gone) f({ up: false, why: m.gone }); else if (m.leave) f({ leave: m.leave }); else if (m.from) f(m); });
  return { get up() { return S.up; }, now: S.now, on(g) { f = g; }, send(l) { S.raw({ to: l }); }, close(end) { if (end) S.raw({ bye: 1 }); setTimeout(() => S.end(), end ? 300 : 0); } };
}
export function phoneLink(base, id, pid) {
  let f = () => { }; const S = sock(`${base}/r/${id}`, { phone: pid }, m => { if (m.ok) f({ up: true }); else if (m.down) f({ up: false }); else if (m.gone) f({ gone: m.gone }); else if (m.m) f({ m: m.m }); else if (m.nohost !== undefined) f({ nohost: m.nohost }); });
  return { get up() { return S.up; }, now: S.now, on(g) { f = g; }, send(m) { S.raw({ m }); }, close() { S.end(); } };
}
