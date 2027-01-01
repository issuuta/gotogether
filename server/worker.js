// 고투게더 방 서버 (Cloudflare Workers + Durable Objects, 무료 플랜용)
// 하는 일: 방 하나마다 방을 연 화면과 휴대폰들 사이에 말을 옮기고, 시각을 알려 준다. 이름, 점수, 정답은 저장하지 않고 지나가기만 한다.
// 저장하는 것: 방을 연 사람인지 확인하는 열쇠 하나. 방을 닫거나 12시간이 지나면 지운다.
import { DurableObject } from 'cloudflare:workers';
const ID = /^\d{4}[a-z2-9]{10}$/, PID = /^[a-z2-9]{20}$/, KEY = /^[a-z2-9]{24}$/, MAX = 150, LIFE = 12 * 3600e3;
export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = u.pathname.match(/^\/r\/([^/]+)$/); if (!m) return new Response('고투게더 방 서버입니다.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (!ID.test(m[1])) return new Response('', { status: 404 }); if (req.headers.get('Upgrade') !== 'websocket') return new Response('', { status: 426 });
    const ok = (env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean); if (ok.length && !ok.includes(req.headers.get('Origin') || '')) return new Response('', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};
export class Room extends DurableObject {
  async fetch() { if (this.ctx.getWebSockets().length > MAX + 20) return new Response('', { status: 503 }); const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b); b.serializeAttachment({ n: 0, at: 0 }); return new Response(null, { status: 101, webSocket: a }); }
  all() { return this.ctx.getWebSockets().filter(w => w.readyState === 1); } host() { return this.all().find(w => w.deserializeAttachment()?.host); }
  say(w, o) { try { w.send(JSON.stringify(o)); } catch { } }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string') return ws.close(1003); const me = ws.deserializeAttachment() || {}; if (raw.length > (me.host ? 262144 : 49152)) return ws.close(1009); let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (Number.isFinite(m.c)) return this.say(ws, { c: m.c, s: Date.now() });
    if (!me.host && !me.pid) {
      if (KEY.test(m.host)) { const k = await this.ctx.storage.get('k'); if (k && k !== m.host) return ws.close(4003); if (!k) await this.ctx.storage.put('k', m.host); await this.ctx.storage.setAlarm(Date.now() + LIFE); const old = this.host(); ws.serializeAttachment({ host: 1 }); if (old && old !== ws) old.close(4003); const pids = []; for (const w of this.all()) { const p = w.deserializeAttachment()?.pid; if (p) { pids.push(p); this.say(w, { nohost: false }); } } this.say(ws, { ok: 1, pids }); for (const p of pids) this.say(ws, { from: p, m: { t: 'hi' } }); return; }
      if (PID.test(m.phone)) { if (!await this.ctx.storage.get('k')) return ws.close(4004); const l = this.all(); let n = 0; for (const w of l) { const p = w.deserializeAttachment()?.pid; if (p) n++; if (p === m.phone) { w.serializeAttachment({ old: 1 }); w.close(4003); n--; } } if (n >= MAX) return ws.close(4005); ws.serializeAttachment({ pid: m.phone, n: 0, at: Date.now() }); this.say(ws, { ok: 1 }); const h = this.host(); if (h) this.say(h, { from: m.phone, m: { t: 'hi' } }); else this.say(ws, { nohost: true }); return; }
      return ws.close(4000);
    }
    if (me.host) {
      if (m.bye) { await this.ctx.storage.deleteAll(); await this.ctx.storage.deleteAlarm(); for (const w of this.all()) w.close(4001); return; }
      if (Array.isArray(m.to)) { const by = new Map(); for (const w of this.all()) { const p = w.deserializeAttachment()?.pid; if (p) by.set(p, w); } for (const x of m.to) { if (!Array.isArray(x)) continue; const w = by.get(x[0]); if (w) this.say(w, { m: x[1] }); } } return;
    }
    const now = Date.now(), n = now - me.at > 1000 ? { n: 1, at: now } : { n: me.n + 1, at: me.at }; const big = raw.length > 2048; if (big && now - (me.big || 0) < 1500) return; ws.serializeAttachment({ ...me, ...n, big: big ? now : me.big || 0 }); if (n.n > 25) return; if (m.m && typeof m.m === 'object') { const h = this.host(); if (h) this.say(h, { from: me.pid, m: m.m }); }
  }
  async bye(ws) { const me = ws.deserializeAttachment() || {}; if (me.pid) { const h = this.host(); if (h && !this.all().some(w => w !== ws && w.deserializeAttachment()?.pid === me.pid)) this.say(h, { leave: me.pid }); } else if (me.host && !this.all().some(w => w !== ws && w.deserializeAttachment()?.host)) for (const w of this.all()) this.say(w, { nohost: true }); }
  async webSocketClose(ws, code) { await this.bye(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { } }
  async webSocketError(ws) { await this.bye(ws); }
  async alarm() { if (this.host()) return this.ctx.storage.setAlarm(Date.now() + LIFE); await this.ctx.storage.deleteAll(); for (const w of this.all()) w.close(4001); }
}
