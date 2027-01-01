// 방: 참가 방식, 팀, 사람, MC, 점수, 먼저 누르기, 휴대폰 화면. 게임은 이 모듈이 내주는 이름만 쓴다(게임-연결-규칙.md).
// 연결은 link 하나에 맡긴다. link = { on(fn), send([[pid|'*', 말]…]), now(), close(end), up }
import { local, words } from './ui.js';
export const COLORS = ['#FFC21A', '#35A7FF', '#F2554A', '#1FC45A', '#A47BFF', '#FF8AC4'];
const KEY = 'gotogether.room', AB = 'abcdefghjkmnpqrstuvwxyz23456789', WAIT = 300, SHOUT = ['off', 'loud', 'name']; export const TN = 10; // 팀 이름 글자 수
const t = words({ team: ['{n}팀', 'Team {n}'], person: ['{n}번', 'Player {n}'] });
const token = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => AB[x % AB.length]).join('');
const clean = (s, n) => String(s ?? '').normalize('NFC').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);

export function newRoom({ mode = 'local', scoring = 'team', teams = 2, demo = false, people = 0, names = [] } = {}) {
  const s = { code: String(1000 + Math.floor(Math.random() * 9000)), tok: token(10), key: token(24), mode, demo, scoring, teams: Array.from({ length: scoring === 'team' ? Math.min(6, Math.max(1, teams)) : 0 }, (_, i) => ({ id: i + 1, name: clean(names[i], TN) })), people: [], n: 0, mc: null, out: [], log: [], ln: 0, round: 0, game: null, queue: [], made: Date.now() };
  for (let i = 0; i < people; i++) s.people.push({ id: 'p' + ++s.n, name: '', team: null }); return new Room(s);
}
export const savedRoom = () => { const s = local.read(KEY, null); try { return s?.tok && Array.isArray(s.people) ? new Room(s) : null; } catch { return null; } };
export const forgetRoom = () => local.drop(KEY);

export class Room {
  #s; #f = new Set(); #link = null; #live = new Set(); #sent = new Map(); #due = false; #ans = ''; #note = ''; #st = {}; #btn = []; #b = { open: false, seq: 0, at: 0, rest: new Set(), got: [], first: null, timer: 0, sh: new Map(), clip: new Map() }; #p = null; #pq = 0; #tell = new Map(); #prac = null; #title = ''; #in = null; catalog = [];
  constructor(s) {
    this.#s = s; this.paused = false; const R = this;
    this.buzz = { open: () => R.#buzzOpen(), fresh: () => { R.#b.rest.clear(); R.#buzzOpen(); }, close: () => { R.clearOrder(); const b = R.#b; clearTimeout(b.timer); b.timer = 0; b.open = false; b.first = null; b.got = []; b.sh.clear(); b.clip.clear(); R.#push(); }, rest: id => { R.#b.rest.add(id); R.#push(); }, get order() { return R.#order(); }, get first() { return R.#b.first; } };
    this.pad = s.mode === 'qr' ? { show: o => R.#padShow(o), go: (ms = 3000) => { if (R.#p) { R.#p.go = Math.round(R.now() + ms); R.#push(); } }, close: () => R.#padClose(), tell: (id, o) => { for (const [i, x] of Array.isArray(id) ? id : [[id, o]]) if (x) R.#tell.set(i, { title: String(x.title ?? ''), note: String(x.note ?? ''), rank: x.rank, points: x.points, tone: ['on', 'off'].includes(x.tone) ? x.tone : undefined, win: x.win ? true : undefined }); else R.#tell.delete(i); R.#push(); } } : null;
  }
  // ── 읽기 ──
  get id() { return this.#s.code + this.#s.tok; } get code() { return this.#s.code; } get key() { return this.#s.key; } get demo() { return this.#s.demo; } get mode() { return this.#s.mode; } get scoring() { return this.#s.scoring; } get made() { return this.#s.made; } get linked() { return !!this.#link?.up; }
  get teams() { return this.#s.teams.map((x, i) => ({ id: x.id, name: x.name || t('team', { n: x.id }), own: x.name, color: COLORS[i], score: this.#sum(e => e.team === x.id) })); }
  #who(p) { const x = this.#s.teams.findIndex(y => y.id === p.team); return { id: p.id, name: p.name || t('person', { n: this.#s.people.indexOf(p) + 1 }), own: p.name, team: p.team, color: x < 0 ? null : COLORS[x], score: this.#sum(e => e.player === p.id), online: this.mode === 'local' || this.#live.has(p.pid) }; }
  get players() { return this.#s.people.filter(p => p.id !== this.#s.mc).map(p => this.#who(p)); }
  get mc() { const p = this.#s.people.find(p => p.id === this.#s.mc); return p ? this.#who(p) : null; }
  player(id) { return this.players.find(p => p.id === id) || null; } team(id) { return this.teams.find(x => x.id === id) || null; }
  now() { return this.#link ? this.#link.now() : Date.now(); }
  get practice() { return !!this.#prac; }
  #log() { return this.#prac || this.#s.log; }
  #sum(f) { return this.#log().reduce((a, e) => f(e) ? a + e.points : a, 0); }
  // 순위표. part: 'all' | 'round' | 게임 id
  board(part = 'all') { const s = this.#s, r = this.#prac ? -1 : s.round, f = part === 'all' ? () => true : part === 'round' ? e => e.r === r : e => e.game === part, rank = l => { l.sort((a, b) => b.score - a.score); return l.map(x => ({ ...x, rank: 1 + l.filter(y => y.score > x.score).length, tie: l.filter(y => y.score === x.score).length > 1 })); };
    return { teams: rank(this.teams.map(x => ({ ...x, score: this.#sum(e => f(e) && e.team === x.id) }))), players: rank(this.players.map(x => ({ ...x, score: this.#sum(e => f(e) && e.player === x.id), total: this.#sum(e => e.player === x.id), now: this.#sum(e => e.player === x.id && e.r === r) }))) }; }
  get games() { return [...new Set(this.#s.log.map(e => e.game).filter(Boolean))]; } get lastGame() { return this.#s.game; }
  // ── 알리기 ──
  on(f) { this.#f.add(f); return () => this.#f.delete(f); }
  clearOrder() { this.#emit({ type: 'clear' }); }
  #emit(e) { for (const f of [...this.#f]) try { f(e); } catch (x) { console.error(x); } }
  #save() { local.save(KEY, this.#s); } #people() { this.#save(); this.#push(); this.#doorAll(); this.#emit({ type: 'people' }); }
  // ── 방 꾸미기 (방을 연 화면만 쓴다) ──
  save() { this.#save(); }
  nameTeam(id, n) { const x = this.#s.teams.find(x => x.id === id); if (x) { x.name = clean(n, TN); this.#people(); } }
  namePerson(id, n) { const p = this.#s.people.find(p => p.id === id); if (p) { p.name = clean(n, 12); this.#save(); this.#push(); } }
  addTeam() { const s = this.#s; if (s.teams.length < 6) { s.teams.push({ id: s.teams.length + 1, name: '' }); this.#people(); } }
  dropTeam() { const s = this.#s, x = s.teams.at(-1); if (s.teams.length > 1 && !s.people.some(p => p.team === x.id) && !s.log.some(e => e.team === x.id)) { s.teams.pop(); this.#people(); return true; } return false; }
  addPerson(n = '') { const s = this.#s; if (s.people.length < 40) { s.people.push({ id: 'p' + ++s.n, name: clean(n, 12), team: null }); this.#people(); } }
  move(id, team) { const p = this.#s.people.find(p => p.id === id); if (p && this.#s.teams.some(x => x.id === team)) { p.team = team; this.#people(); } }
  kick(id) { const s = this.#s, p = s.people.find(p => p.id === id); if (!p) return; s.people = s.people.filter(x => x !== p); if (s.mc === id) s.mc = null; if (p.pid) { s.out.push(p.pid); this.#link?.send([[p.pid, { t: 'out' }]]); this.#sent.delete(p.pid); } this.#people(); }
  setMC(id) { if (this.mode !== 'qr') return; this.#s.mc = id && this.#s.people.some(p => p.id === id) ? id : null; if (this.#b.first === id) this.buzz.open(); this.#people(); }
  // ── 게임 순서: 방장과 MC가 함께 정한다. 마지막에 바꾼 것이 남는다 ──
  get queue() { return (this.#s.queue || []).filter(id => this.catalog.some(g => g.id === id)); }
  setQueue(l) { if (!Array.isArray(l)) return; this.#s.queue = l.filter(id => this.catalog.some(g => g.id === id)).slice(0, 20); this.#save(); this.#push(); this.#emit({ type: 'queue' }); }
  playNext() { const l = this.queue, id = l.shift(); if (!id) return false; this.setQueue(l); this.#emit({ type: 'goto', game: id }); return true; }
  get inGame() { return this.#in; }
  // 누르면서 외치기: 'off' 끔 | 'loud' 거의 함께 누르면 더 크게 외친 사람 | 'name' 이름을 제대로 외친 사람. 방장과 MC가 고른다
  get shout() { return this.mode === 'qr' && SHOUT.includes(this.#s.shout) ? this.#s.shout : 'off'; } setShout(v) { if (!SHOUT.includes(v) || v === this.#s.shout) return; this.#s.shout = v; this.#save(); this.#push(); this.#emit({ type: 'shout', value: v }); }
  tellMC(m) { const p = this.#s.people.find(p => p.id === this.#s.mc); if (p?.pid) this.#link?.send([[p.pid, m]]); } // 방 안쪽에서만 쓴다
  talking(on) { if (this.onAir !== on) { this.onAir = on; this.#emit({ type: 'talk', on }); } } onAir = false; voice = null; ping(type) { this.#emit({ type }); } // MC가 휴대폰으로 말하는 동안 true. 게임은 배경 소리를 줄인다
  clip(id) { return this.#b.clip.get(id) || null; } // 외친 소리 조각. 이 화면의 메모리에만 있고 다음 문제에서 지운다
  // ── 게임이 쓰는 것 ──
  enter(id, title = '') { this.#in = id; this.#title = title; this.leave(); } // 게임을 열 때와 나갈 때 방이 부른다
  leave() { this.#ans = ''; this.#note = ''; this.#st = {}; this.#btn = []; this.#p = null; this.#tell.clear(); this.paused = false; this.#prac = null; this.#b.rest.clear(); this.buzz.close(); }
  begin(game, { practice = false, again = false } = {}) { this.#prac = practice ? [] : null; this.paused = false; if (!practice) { if (!again || this.#s.game !== game) this.#s.round++; this.#s.game = game; } this.#save(); this.#push(); this.#emit({ type: 'score' }); }
  answer(x, note = '') { this.#ans = String(x ?? ''); this.#note = String(note ?? ''); this.#push(); }
  state(o) { this.#st = o || {}; this.#btn = (o?.actions || []).slice(0, 8).map(b => ({ id: String(b.id), label: String(b.label), main: !!b.main, off: !!b.off })); this.#push(); }
  score({ player = null, team = null, points, game = this.#s.game, alone = false }) { const p = this.#s.people.find(p => p.id === player); if (p && this.#s.teams.length) team = alone ? null : p.team; points = Math.round(+points) || 0; if (!points || (!p && !this.#s.teams.some(x => x.id === team))) return null; const e = { i: ++this.#s.ln, r: this.#prac ? -1 : this.#s.round, game, player: p?.id ?? null, team: team ?? null, points }; this.#log().push(e); this.#save(); this.#push(); this.#emit({ type: 'score' }); return e.i; }
  undo(i) { const l = this.#log(), k = i == null ? l.length - 1 : l.findIndex(e => e.i === i); if (k < 0) return false; l.splice(k, 1); this.#save(); this.#push(); this.#emit({ type: 'score' }); return true; }
  resetScores() { this.#s.log = []; this.#save(); this.#push(); this.#emit({ type: 'score' }); }
  act(a) { // 방을 연 화면의 단추와 MC 단추가 모두 여기로 온다
    if (a === 'ok' || a === 'no') this.#emit({ type: 'judge', ok: a === 'ok' }); else if (a === 'pause' || a === 'resume') { const p = a === 'pause'; if (p === this.paused) return; this.paused = p; this.#push(); this.#emit({ type: a }); } else if (a === 'next' || a === 'skip') this.#emit({ type: a }); else if (this.#btn.some(b => b.id === a && !b.off)) this.#emit({ type: 'action', id: a });
  }
  // ── 먼저 누르기 ──
  #buzzOpen() { if (this.mode !== 'qr') return; this.clearOrder(); const b = this.#b; clearTimeout(b.timer); Object.assign(b, { open: true, seq: b.seq + 1, at: this.now(), got: [], first: null, timer: 0 }); b.sh.clear(); b.clip.clear(); this.#push(); }
  #order() { const g = this.#b.got, t0 = Math.min(...g.map(x => x.at)), on = this.shout !== 'off'; return g.map(x => { const h = this.#b.sh.get(x.id); return { player: x.id, ms: Math.round(x.at - t0), ...(on && { loud: h ? h.l : x.mic ? -1 : null, named: h?.n ?? null, clip: this.#b.clip.has(x.id) }) }; }); }
  // 거의 함께 누른 사람들 가운데 누가 답할지. 외치기를 끄면 누른 시각 순서
  #pick(g) { const H = id => this.#b.sh.get(id), L = x => H(x.id)?.l ?? -1, k = x => this.shout !== 'name' ? 0 : H(x.id)?.n === true ? 0 : H(x.id)?.n == null && L(x) >= 12 ? 1 : 2; return this.shout === 'off' ? [...g].sort((x, y) => x.at - y.at) : [...g].sort((x, y) => k(x) - k(y) || (this.shout === 'loud' || k(x) === 1 ? L(y) - L(x) : 0) || x.at - y.at); }
  #settle() {
    const b = this.#b, again = ms => { b.timer = setTimeout(() => this.#settle(), ms); }; b.timer = 0; if (!b.open || !b.got.length) return; const by = [...b.got].sort((x, y) => x.at - y.at);
    if (this.shout === 'off') b.got = by; else { const end = by[0].at + (this.demo ? 2500 : 500), c = by.filter(x => x.at <= end), now = this.now(); if (now < end + 60) return again(end + 60 - now); if (c.length > 1 && now < end + 2200 && c.some(x => x.mic && !b.sh.has(x.id))) return again(60); b.got = [...(c.length > 1 ? this.#pick(c) : c), ...by.filter(x => x.at > end)]; }
    const w = b.got.map(x => this.player(x.id)).find(Boolean); if (!w) return this.#buzzOpen(); b.first = w.id; this.#push(); this.#emit({ type: 'buzz', player: w.id, team: w.team, order: this.#order() });
  }
  #heard(p, m) { const b = this.#b; if (!b.open || m.q !== b.seq || !b.got.some(x => x.id === p.id)) return; if (m.t === 'sh') { if (b.sh.has(p.id) || !Number.isFinite(m.l)) return; b.sh.set(p.id, { l: Math.max(0, Math.min(90, m.l)), n: typeof m.n === 'boolean' ? m.n : null }); } else { if (b.clip.has(p.id) || typeof m.d !== 'string' || m.d.length > 40000 || !/^[A-Za-z0-9+/]+=*$/.test(m.d)) return; b.clip.set(p.id, m.d); } this.#push(); this.#emit({ type: 'order', order: this.#order() }); }
  setFirst(id) { const b = this.#b, w = this.player(id); if (!b.open || !w || b.first === id) return; clearTimeout(b.timer); b.timer = 0; if (!b.got.some(x => x.id === id)) b.got.push({ id, at: this.now() }); b.first = id; this.#push(); this.#emit({ type: 'buzz', player: id, team: w.team, order: this.#order(), changed: true }); }
  #buzz(p, m) {
    const b = this.#b; if (!b.open || this.paused || m.q !== b.seq || p.id === this.#s.mc || b.rest.has(p.id) || b.got.some(x => x.id === p.id)) return;
    // 누른 시각이 말이 안 되면(열기 전, 앞날, 1.5초 넘게 묵은 것) 도착한 시각으로 본다
    const now = this.now(), at = Number.isFinite(m.at) && m.at >= b.at - 20 && m.at <= now + 40 && now - m.at < 1500 ? Math.min(m.at, now) : now; b.got.push({ id: p.id, at, mic: !!m.mic });
    if (b.first) { const h = b.got.shift(); b.got.sort((x, y) => x.at - y.at); b.got.unshift(h); this.#emit({ type: 'order', order: this.#order() }); return; }
    if (!b.timer) { this.#emit({ type: 'press', judging: this.shout !== 'off' }); b.timer = setTimeout(() => this.#settle(), WAIT); } this.#push();
  }
  // ── 휴대폰 화면 ──
  #padShow(o) { const keep = ['kind', 'title', 'note', 'start', 'stop', 'button', 'options', 'colors', 'max', 'lasts', 'begin', 'hideAfter', 'cells', 'change', 'perSec', 'done', 'doneNote', 'tone']; this.#tell.clear(); this.buzz.close(); this.#p = { q: ++this.#pq, o: Object.fromEntries(keep.filter(k => o[k] !== undefined).map(k => [k, o[k]])), to: o.for || this.players.filter(p => p.online).map(p => p.id), got: new Map(), go: 0, all: false }; this.#push(); }
  #padAll() { const p = this.#p; if (!p || p.all || p.o.kind === 'info') return; p.all = true; if (p.o.change) for (const [id, v] of p.got) this.#emit({ type: 'value', player: id, team: this.player(id)?.team ?? null, value: v }); this.#emit({ type: 'all', values: [...p.got].map(([id, value]) => ({ player: id, team: this.player(id)?.team ?? null, value })), missing: p.to.filter(id => !p.got.has(id)) }); }
  #padClose() { if (!this.#p) return; this.#padAll(); this.#p = null; this.#push(); }
  #val(w, m, liveOnly) {
    const p = this.#p, o = p?.o, id = w.id; if (!p || p.all || o.kind === 'info' || m.q !== p.q || !p.to.includes(id)) return; let v = m.v, team = w.team;
    if (o.kind === 'text') { v = clean(v, o.max || 20); if (!v) return; } else if (v !== null) { v = Math.round(+v); if (!Number.isFinite(v) || v < 0 || (o.kind === 'choice' && v >= o.options.length)) return; } else if (o.kind !== 'stopwatch') return;
    if (o.kind === 'count') v = Math.min(v, Math.ceil((o.perSec || 20) * o.lasts / 1000)); if (liveOnly) { if (o.kind === 'count') this.#emit({ type: 'live', player: id, team, value: v }); return; }
    if (p.got.has(id) && !o.change) return; p.got.set(id, v); this.#emit(o.change ? { type: 'picked', player: id, team } : { type: 'value', player: id, team, value: v }); this.#push();
    if (!o.change && this.#p === p && p.to.every(i => p.got.has(i) || !this.player(i)?.online)) this.#padAll();
  }
  // 한 휴대폰에 보일 것을 통째로 만든다. 정답은 MC 것에만 들어간다
  #view(p) {
    const x = this.#who(p), T = this.team(p.team), b = this.#b, o = { t: 'v', n: x.name, tm: T && [T.name, T.color], s: x.score, g: this.#title, w: this.#st.worth ?? null, pa: this.paused, sh: this.shout, hc: !!this.mc };
    if (p.id === this.#s.mc) { const f = b.first && this.player(b.first); return { ...o, tm: null, v: 'mc', ans: this.#ans, an: this.#note, in: this.#in, cat: this.catalog.map(g => [g.id, g.name]), qu: this.queue, ph: this.#st.phase || '', hh: this.#st.head || '', nx: this.#st.next || '', hd: ['next', 'skip', 'pause'].filter(k => this.#st[k] === false), bt: this.#btn, f: f && [f.name, this.team(f.team)?.name || '', f.color, f.id], jg: this.shout !== 'off' && !f && b.got.length > 0, od: f ? this.#order().slice(0, 6).map(x => { const y = this.player(x.player); return y && [y.id, y.name, y.color, x.ms, x.loud ?? null, x.named ?? null, !!x.clip]; }).filter(Boolean) : [], got: this.#p && this.#p.o.kind !== 'info' ? [this.#p.got.size, this.#p.to.length] : null, sc: this.#s.teams.length ? this.teams.map(x => ['t', x.id, x.name, x.color, x.score, x.own]) : this.players.map(x => ['p', x.id, x.name, null, x.score]) }; }
    if (this.#p?.to.includes(p.id)) { const d = this.#p.got.has(p.id); return { ...o, v: this.#tell.has(p.id) ? 'tell' : 'pad', tl: this.#tell.get(p.id), q: this.#p.q, o: this.#p.o, go: this.#p.go, d, dn: d && !this.#p.o.change ? [this.#p.got.size, this.#p.to.length] : null, val: this.#p.o.change && d ? this.#p.got.get(p.id) : null }; }
    if (this.#tell.has(p.id)) return { ...o, v: 'tell', tl: this.#tell.get(p.id) };
    if (b.open) { const f = b.first && this.player(b.first); return b.first === p.id ? { ...o, v: 'first' } : b.rest.has(p.id) ? { ...o, v: 'rest' } : !f && b.got.some(x => x.id === p.id) ? { ...o, v: 'held' } : f ? { ...o, v: 'late', f: [f.name, this.team(f.team)?.name || ''] } : { ...o, v: 'buzz', q: b.seq }; }
    return { ...o, v: 'wait', ph: this.#st.phase || '' };
  }
  #push() { if (!this.#link || this.#due) return; this.#due = true; queueMicrotask(() => { this.#due = false; const out = []; for (const p of this.#s.people) if (p.pid && this.#live.has(p.pid)) { const v = this.#view(p), j = JSON.stringify(v); if (this.#sent.get(p.pid) !== j) { this.#sent.set(p.pid, j); out.push([p.pid, v]); } } if (out.length) this.#link?.send(out); }); }
  #door(why) { return { t: 'join', code: this.code, sc: this.scoring, why: why || '', tm: this.teams.map(x => [x.id, x.name, x.color, this.#s.people.filter(p => p.team === x.id && p.id !== this.#s.mc).length]) }; }
  #lobby(pid, why) { this.#link.send([[pid, this.#door(why)]]); this.#sent.delete(pid); }
  #doorAll() { if (this.#wait) return; this.#wait = setTimeout(() => { this.#wait = 0; const in_ = new Set(this.#s.people.map(p => p.pid)), l = [...this.#live].filter(x => !in_.has(x) && !this.#s.out.includes(x)); if (l.length) { const m = this.#door(); this.#link?.send(l.map(x => [x, m])); } }, 150); } #wait = 0; // 아직 이름을 적는 사람들에게 팀 이름과 인원을 새로 알린다
  // ── 연결 ──
  attach(link) {
    this.#link = link; this.#live.clear(); this.#sent.clear();
    link.on(e => {
      if (e.up !== undefined) { if (!e.up) this.#live.clear(); else for (const x of e.pids || []) this.#live.add(x); this.#sent.clear(); this.#push(); this.#emit({ type: 'link', up: e.up, why: e.why }); this.#emit({ type: 'people' }); return; }
      if (e.leave) { this.#live.delete(e.leave); this.#sent.delete(e.leave); const p = this.#s.people.find(p => p.pid === e.leave); if (p) { this.#push(); this.#emit({ type: 'people' }); } return; }
      if (e.from && e.m && typeof e.m === 'object') this.#take(e.from, e.m);
    }); return this;
  }
  detach(end) { this.#link?.close(end); this.#link = null; this.#live.clear(); this.#sent.clear(); }
  #take(pid, m) {
    const s = this.#s; if (s.out.includes(pid)) return this.#link.send([[pid, { t: 'out' }]]); let p = s.people.find(p => p.pid === pid);
    if (m.t === 'hi') { this.#live.add(pid); this.#sent.delete(pid); if (p) { this.#push(); this.#emit({ type: 'people' }); } else this.#lobby(pid); return; }
    if (m.t === 'join') {
      const n = clean(m.name, 12), team = s.teams.length ? s.teams.find(x => x.id === m.team)?.id : null; this.#live.add(pid); if (!n || team === undefined) return this.#lobby(pid, 'bad'); if (!p && s.people.length >= 120) return this.#lobby(pid, 'full');
      const taken = x => s.people.some(q => q !== p && q.name === x); let nm = n; for (let i = 2; taken(nm); i++) nm = n.slice(0, 10) + i; const fresh = !p; if (!p) s.people.push(p = { id: 'p' + ++s.n, pid, name: nm, team }); else { p.name = nm; if (!this.#b.first) p.team = team; } this.#people(); if (fresh) this.#emit({ type: 'join', player: p.id }); return;
    }
    if (!p) return this.#lobby(pid);
    if (m.t === 'again') return this.#lobby(pid); if (m.t === 'back') { this.#sent.delete(pid); return this.#push(); }
    if (m.t === 'buzz') return this.#buzz(p, m); if (m.t === 'sh' || m.t === 'clip') return this.#heard(p, m); if (m.t === 'val') return this.#val(p, m); if (m.t === 'live') return this.#val(p, m, true);
    if (p.id === s.mc) { if (m.t === 'mc' && typeof m.a === 'string') this.act(m.a); else if (m.t === 'que') this.setQueue(m.l); else if (m.t === 'go') this.playNext(); else if (m.t === 'first') this.setFirst(m.i); else if (m.t === 'shout') this.setShout(m.v); else if (m.t === 'rtc' || m.t === 'voc' || m.t === 'talk') this.#emit({ type: 'voice', m }); else if (m.t === 'hear' && this.clip(m.i)) this.#link.send([[pid, { t: 'clip', i: m.i, d: this.clip(m.i) }]]); else if (m.t === 'nm') this.nameTeam(m.i, m.n); else if (m.t === 'adj' && Math.abs(m.d) === 10) this.score(m.k === 't' ? { team: m.i, points: m.d } : { player: m.i, points: m.d }); }
  }
}
