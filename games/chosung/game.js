// 초성 퀴즈: 주제와 내 문제 고르기, 게임 진행
import { h, icon, IC, tip, ask, toast, sound, local, getLang } from '../../lib/ui.js';
import { t } from './words.js'; import { PACKS } from './packs.js'; import { chosung, cells, clean, steps, worth, TOP } from './hangul.js'; import { choose, good, flat } from './pick.js'; import { Board } from './board.js';
const KEY = 'gotogether.chosung.now', SET = 'gotogether.chosung.set', MINE = 'gotogether.chosung.mine', USED = 'gotogether.chosung.used', WIDE = 30;
if (!document.querySelector('link[data-chosung]')) { const l = h('link', { rel: 'stylesheet', href: new URL('style.css', import.meta.url).href, 'data-chosung': '' }); await new Promise(ok => { l.onload = l.onerror = ok; document.head.append(l); }); }
const dot = c => c && h('i.dot', { style: `background:${c}` }), topicName = id => id ? PACKS.find(p => p.id === id)?.name[getLang()] || '' : t('mine');
const list = (k, d) => { const v = local.read(k, d); return Array.isArray(v) ? v : d; };

export async function open(app, hub) {
  let set = { topics: PACKS.slice(0, 3).map(p => p.id), num: 15, order: 'mix', mineUse: 'first', auto: 10, ...local.read(SET, {}) }, mine = list(MINE, []).filter(m => m && typeof m.a === 'string').map(m => ({ a: m.a, h1: String(m.h1 || ''), h2: String(m.h2 || '') })), room = hub.room, alive = true, stop = () => { };
  set.topics = (Array.isArray(set.topics) ? set.topics : []).filter(id => PACKS.some(p => p.id === id)); const QR = () => room?.mode === 'qr', keepSet = () => local.save(SET, set), keepMine = () => local.save(MINE, mine), myGood = () => mine.filter(m => good(m.a)), total = () => PACKS.filter(p => set.topics.includes(p.id)).reduce((n, p) => n + p.list.length, 0) + (set.mineUse === 'off' ? 0 : myGood().length);
  const resume = () => { const g = local.read(KEY, null); return g && Array.isArray(g.qs) && g.qs.length && g.phase !== 'end' ? g : null; };

  // ── 준비 ──
  function home() {
    stop(); app.className = 'chosung' + (QR() ? ' hasqr' : ''); document.title = t('title'); const el = {}, now = resume();
    const seg = (k, opts) => h('div.c-seg', { role: 'group' }, opts.map(([v, s]) => h('button', { 'aria-pressed': String(set[k] === v), onclick: e => { set[k] = v; keepSet(); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); tally(); } }, s))), field = (name, help, x) => h('div.c-field', {}, h('h3', {}, name, help && tip(help)), x);
    const tally = () => { const n = total(); el.sum.textContent = n ? t('topicsN', { n }) : t('pick'); el.sum.classList.toggle('bad', !n); el.go.disabled = el.test.disabled = !n; };
    const topics = h('div.c-topics', {}, PACKS.map(p => h('button', { 'aria-pressed': String(set.topics.includes(p.id)), onclick: e => { set.topics = PACKS.map(x => x.id).filter(id => (id === p.id) !== set.topics.includes(id)); keepSet(); e.currentTarget.setAttribute('aria-pressed', String(set.topics.includes(p.id))); el.all.textContent = t(set.topics.length === PACKS.length ? 'none' : 'all'); tally(); } }, h('b', {}, p.name[getLang()]), h('small', {}, t('count', { n: p.list.length })))));
    const rows = h('ol.c-rows'), draw = () => rows.replaceChildren(...mine.map(row), row(null));
    function row(m) {
      const ko = h('span.c-ko', { 'aria-hidden': 'true' }), warn = h('p.c-warn', { role: 'status' }), look = () => { const a = clean(m?.a); ko.textContent = chosung(a); const same = a && good(a) && mine.find(x => x !== m && clean(x.a) !== a && flat(x.a) === flat(a)); warn.textContent = a && !good(a) ? t('short') : same ? t('same', { n: clean(same.a) }) : ''; };
      const box = (k, label, ph) => h('input', { value: m?.[k] || '', placeholder: ph, 'aria-label': label, maxLength: k === 'a' ? WIDE : 40, autocomplete: 'off', oninput: e => { if (!m) { m = { a: '', h1: '', h2: '' }; mine.push(m); rows.append(row(null)); del.hidden = false; } m[k] = e.target.value; keepMine(); look(); tally(); },
        onpaste: k === 'a' ? e => { const s = e.clipboardData?.getData('text/plain') || ''; if (!/[\n\t]/.test(s.trim())) return; e.preventDefault(); const got = s.split(/\r?\n/).map(l => l.split('\t').map(clean)).filter(c => c[0]).map(c => ({ a: c[0].slice(0, WIDE), h1: (c[1] || '').slice(0, 40), h2: (c[2] || '').slice(0, 40) })); if (!got.length) return; const at = m ? mine.indexOf(m) : mine.length; mine.splice(at, m && !clean(m.a) ? 1 : 0, ...got); mine = mine.slice(0, 300); keepMine(); draw(); tally(); toast(t('pasted', { n: got.length })); } : null });
      const del = h('button.c-del', { hidden: !m, title: t('del'), 'aria-label': t('del'), onclick: () => { const i = mine.indexOf(m), x = m; mine.splice(i, 1); keepMine(); draw(); tally(); toast(t('deleted', { n: clean(x.a) }), t('undo'), () => { mine.splice(i, 0, x); keepMine(); if (alive && el.sum.isConnected) { draw(); tally(); } }); } }, icon(IC.trash)); look();
      return h('li', {}, ko, box('a', t('a'), t('addA')), box('h1', t('h1'), t('noHint')), box('h2', t('h2'), t('noHint')), del, warn);
    }
    const roomBox = h('div.c-room', {}, room ? [h('b', {}, t(QR() ? 'roomQr' : 'roomLocal', { c: room.code })), h('span', {}, (room.scoring === 'team' ? room.teams : room.players).slice(0, 8).map(x => h('span', {}, dot(x.color), x.name))), h('button.btn', { onclick: hub.lobby }, t('toRoom'))] : [h('p', {}, t('roomNo')), h('button.btn', { onclick: hub.lobby }, t('makeRoom'))]);
    const side = h('section.c-side', {}, h('h2', {}, t('setup')), roomBox, field(t('num'), null, seg('num', [10, 15, 20, 30].map(n => [n, String(n)]))), field(t('order'), null, seg('order', [['mix', t('mix')], ['by', t('by')]])), field(t('mineUse'), null, seg('mineUse', [['first', t('first')], ['mix', t('mix')], ['off', t('off')]])),
      QR() && field(t('auto'), t('autoHelp'), seg('auto', [[0, t('offA')], ...[7, 10, 15].map(n => [n, t('sec', { n })])])),
      now && h('button.btn.go.c-huge', { onclick: () => play(now) }, t('resume')), el.go = h('button.btn.c-huge' + (now ? '' : '.go'), { onclick: () => begin() }, t('start')), h('div.c-test', {}, el.test = h('button.btn', { onclick: () => begin(true) }, t('test')), tip(t('testHelp'))));
    const main = h('section.c-list', {}, h('div.c-head', {}, h('h2', {}, t('topics')), el.sum = h('span', { role: 'status' }), el.all = h('button.c-link', { onclick: () => { set.topics = set.topics.length === PACKS.length ? [] : PACKS.map(p => p.id); keepSet(); home(); } }, t(set.topics.length === PACKS.length ? 'none' : 'all'))), topics, h('div.c-head', {}, h('h2', {}, t('mine'), tip(t('mineTip'))), h('span', {}, t('mineHelp'))), rows);
    draw(); tally(); app.replaceChildren(h('header.top', {}, h('div.who', {}, hub.home(), h('h1', {}, t('title'), ' ', h('small', {}, t('sub')))), hub.langs(home)), h('main.c-set', {}, main, side), hub.foot());
  }

  // ── 게임 ──
  async function begin(test = false) {
    if (!total()) return; if (!room) { room = await hub.needRoom({ teams: 2 }); if (!alive) return; }
    if (!test && resume() && !await ask({ title: t('newQ'), text: t('newA'), yes: t('newY'), no: t('resume') })) return play(resume());
    if (!alive) return; const used = list(USED, []), qs = choose(set, mine, used); if (!test) { const a = qs.filter(q => q.topic).map(q => q.a); local.save(USED, [...used.filter(x => !a.includes(x)), ...a]); }
    play({ test, qs, i: 0, step: 0, phase: 'play', wins: [], run: Date.now() }, true);
  }
  async function play(g, fresh = false) {
    if (!room) { room = await hub.needRoom({ teams: 2 }); if (!alive) return; }
    stop(); room.begin('chosung', { practice: !!g.test, again: !fresh }); const qr = QR(), T = room.scoring === 'team', rivals = () => T ? room.teams : room.players, el = {}; let ans = null, held = false, past = [], screens = [], pop = null, alt = false, wake = null; const clock = { left: 0, all: 0, t0: 0, id: 0, run: null };
    const Q = () => g.qs[g.i], S = () => steps(Q()), last = () => g.i === g.qs.length - 1, done = () => g.step >= S().length, win = () => g.wins.find(w => w.q === g.i);
    const change = f => { const b = { g: JSON.stringify(g), pts: null }; past.push(b); if (past.length > 200) past.shift(); b.pts = f() ?? null; ans = null; held = false; show(); ready(); };
    const undo = () => { const b = past.pop(); if (!b) return; g = JSON.parse(b.g); if (b.pts !== null) room.undo(b.pts); ans = null; held = false; show(); ready(); };
    // 자동 진행: 누가 누르거나 멈추면 시간이 선다
    const bar = () => { const on = !!clock.run && !!clock.all; el.bar.hidden = !on; if (!on) return; const k = clock.left / clock.all; el.bar.replaceChildren(h('i', { style: clock.t0 ? `--k:${k};animation-duration:${clock.left}ms` : `animation:none;transform:scaleX(${k})` })); };
    const halt = () => { clearTimeout(clock.id); if (clock.t0) clock.left = Math.max(0, clock.left - (performance.now() - clock.t0)); clock.t0 = 0; };
    const roll = () => { clearTimeout(clock.id); if (clock.run && !clock.t0 && !room.paused && !ans && !held) { clock.t0 = performance.now(); clock.id = setTimeout(() => { clock.t0 = 0; const f = clock.run; clock.run = null; f(); }, clock.left); } bar(); };
    function ready() { // 지금 장면에 맞게 휴대폰 누르기, MC 화면, 시간을 맞춘다
      halt(); clock.run = null; clock.all = 0; const P = g.phase === 'play', E = g.phase === 'end', n = S()[g.step];
      room.answer(E ? '' : Q().a, P ? !n ? t('mcLast') : n.kind === 'say' ? t('mcSay', { x: n.text }) : t(cells(Q().a).at(-1).w >= 2 ? 'mcOpenW' : 'mcOpen') : '');
      room.state({ worth: P ? worth(g.step) : null, phase: P ? 'ask' : g.phase, next: P ? t(n ? 'hint' : 'reveal') : E ? t('toBoard') : t(last() ? 'result' : 'next') });
      if (qr) { P ? room.buzz.fresh() : room.buzz.close(); if (set.auto && !E) { clock.left = clock.all = P ? set.auto * 1000 : 6000; clock.run = P ? n ? hint : reveal : next; } } roll(); banners();
    }
    const hint = () => { if (g.phase === 'play' && !ans && !done()) { sound.play('open'); change(() => { g.step++; }); } };
    const give = who => { if (g.phase !== 'play') return; const pl = who.player && room.player(who.player), tm = T && room.team(pl ? pl.team : who.team); if (!pl && !tm) return; sound.play('right'); change(() => { const p = worth(g.step), id = room.score({ ...who, points: p }); g.wins.push({ q: g.i, team: tm?.id ?? null, player: pl?.id ?? null, n: pl ? pl.name : tm.name, p }); g.phase = 'shown'; return id; }); };
    const pick = x => x && !ans && !(qr && !T) && give(T ? { team: x.id } : { player: x.id });
    const reveal = () => { if (g.phase === 'play') { sound.play('show'); change(() => { g.wins.push({ q: g.i, team: null, player: null, n: '', p: 0 }); g.phase = 'shown'; }); } };
    const next = () => { if (g.phase === 'shown') { if (last()) sound.play('end'); change(() => { if (last()) g.phase = 'end'; else { g.i++; g.step = 0; g.phase = 'play'; } }); } };
    const wrong = () => { if (g.phase !== 'play') return; if (ans) { room.buzz.rest(ans); ans = null; held = false; room.buzz.open(); show(); banners(); roll(); } sound.play('wrong'); for (const s of screens) s.board.no(); };
    const forward = () => g.phase === 'play' ? done() ? reveal() : hint() : g.phase === 'shown' ? next() : hub.done();
    const off = room.on(e => { switch (e.type) {
      case 'buzz': if (g.phase !== 'play') return; held = false; if (!e.changed) sound.play('buzz'); halt(); ans = e.player; show(); bar(); banners(); break;
      case 'press': if (g.phase === 'play') { held = true; halt(); bar(); } break;
      case 'clear': if (held) { held = false; roll(); } break;
      case 'judge': if (ans) e.ok ? give({ player: ans }) : wrong(); break;
      case 'next': if (!ans) forward(); break;
      case 'skip': if (g.phase === 'play') { ans = null; reveal(); } else if (g.phase === 'shown') next(); break;
      case 'pause': halt(); show(); bar(); banners(); break;
      case 'resume': show(); banners(); roll(); break;
      case 'score': case 'people': if (ans && !room.player(ans)) { ans = null; room.buzz.open(); roll(); } show(); banners();
    } });

    // 모두가 보는 부분. 본 화면과 큰 화면 창이 같은 것을 쓴다
    function screen(D) { const mk = (n, c) => { const e = D.createElement(n); if (c) e.className = c; return e; }, root = mk('div', 'c-board'), box = mk('div'), head = mk('div', 'c-topic'), lad = mk('ol', 'c-lad'), got = mk('div', 'c-got'), first = mk('div', 'c-first'), end = mk('div', 'c-end'); first.hidden = got.hidden = true; root.append(head, box, lad, got, first, end); return { D, mk, root, box, head, lad, got, first, end }; }
    const wire = s => { s.board = new Board(s.box); screens.push(s); paint(s); };
    const mark = (s, x) => { const d = s.mk('i', 'dot'); d.style.background = x.color; return x.color ? [d, x.name] : [x.name]; };
    function paint(s) {
      const w = win(), P = g.phase === 'play'; s.root.dataset.phase = g.phase; const a = s.mk('b'), b = s.mk('span'); a.textContent = topicName(Q().topic); b.textContent = t(g.test ? 'qt' : 'q', { i: g.i + 1, n: g.qs.length }); s.head.replaceChildren(a, b);
      s.lad.replaceChildren(...Array.from({ length: S().length + 1 }, (_, i) => { const e = s.mk('li', i === g.step ? 'now' : i < g.step ? 'gone' : ''); e.textContent = worth(i); return e; }));
      if (g.phase === 'end') { const B = room.board('round'), h2 = s.mk('h2'), ol = s.mk('ol'); h2.textContent = t(g.test ? 'testEnd' : 'end'); for (const x of (T ? B.teams : B.players).slice(0, 8)) { const li = s.mk('li', x.rank === 1 && x.score > 0 ? 'top1' : ''), r = s.mk('span'), n = s.mk('strong'), p = s.mk('em'); r.textContent = t(x.tie ? 'tie' : 'rank', { n: x.rank }); n.append(...mark(s, x)); p.textContent = t('pts', { p: x.score }); li.append(r, n, p); ol.append(li); } s.end.replaceChildren(h2, ol); return; }
      s.board.set({ key: g.run + ':' + g.i, q: Q(), step: g.step, shown: !P }); s.got.hidden = P; { const x = w?.n && (T ? room.team(w.team) : null); s.got.replaceChildren(...(x ? [mark(s, x)[0]] : []), !w ? '' : w.n ? t('got', { t: w.n, p: w.p }) : t('nobody')); } s.got.classList.toggle('no', !w?.n);
      if (s.strip) s.strip.replaceChildren(...rivals().slice(0, 8).map(x => { const e = s.mk('div', !P && w && (T ? w.team : w.player) === x.id ? 'hit' : ''), n = s.mk('span'), b = s.mk('b'); n.append(...mark(s, x)); b.textContent = x.score; e.append(n, b); return e; }));
    }
    function banners() { const p = ans && room.player(ans); for (const s of screens) { s.first.hidden = !p && !room.paused || g.phase === 'end'; s.first.classList.toggle('stop', !p); if (!p) { s.first.textContent = t('stopped'); continue; } const a = s.mk('span'), b = s.mk('b'), tm = T && room.team(p.team); if (tm) { const d = s.mk('i', 'dot'); d.style.background = tm.color; a.append(d); } a.append(t(room.shout && room.shout !== 'off' ? 'turnB' : 'firstB', { t: tm ? tm.name + ',' : '' }).trim()); b.textContent = p.name; s.first.replaceChildren(a, b); } }
    const kb = (k, s) => [s, h('kbd', {}, k)], btn = (c, k, s, f, o = {}) => h('button.btn' + c, { onclick: f, ...o }, kb(k, s));
    function show() {
      if (!g.test) g.phase === 'end' ? local.drop(KEY) : local.save(KEY, g); for (const s of screens) paint(s); const P = g.phase === 'play', w = win(), all = rivals(), R = !T && qr ? [...all].sort((a, b) => b.score - a.score).slice(0, 8) : all, tap = P && !ans && !(qr && !T);
      el.desk.classList.toggle('many', R.length > 4); el.teams.replaceChildren(...R.map((x, i) => h('button.c-team' + (!P && w && (T ? w.team : w.player) === x.id ? '.hit' : ''), { disabled: !tap, onclick: () => pick(x) }, h('span', {}, dot(x.color), x.name), h('b', {}, String(x.score)), i < 9 && tap && h('kbd', {}, String(i + 1)))));
      el.acts.replaceChildren(...(ans ? [btn('.red', 'X', t('wrong'), () => room.act('no')), btn('.c-yes.c-wide', 'Enter', t('right', { p: worth(g.step) }), () => room.act('ok'))]
        : P ? [!qr && btn('', 'X', t('wrong'), wrong), btn(done() ? '.go.c-wide' : '', 'Enter', t('reveal'), reveal), !done() && btn('.go.c-wide', 'Space', t('hint'), hint)]
          : g.phase === 'shown' ? [btn('.go.c-wide', 'Enter', t(last() ? 'result' : 'next'), next)]
            : [h('button.btn', { onclick: home }, t('toSetup')), h('button.btn' + (g.test ? '.go' : ''), { onclick: () => begin(g.test) }, t('again')), !g.test && btn('.go.c-wide', 'Enter', t('toBoard'), hub.done)]).filter(Boolean));
      if (qr) { const s = t(room.paused ? 'resumeG' : 'pause'); el.pause.title = s; el.pause.setAttribute('aria-label', s); el.pause.replaceChildren(icon(room.paused ? 'M7 5l12 7-12 7z' : 'M8 5v14M16 5v14'), h('span.c-lb', {}, s), h('kbd', {}, 'P')); }
      el.undo.disabled = !past.length; el.say.textContent = g.phase === 'end' || ans ? '' : pop ? t('answerIs', { n: Q().a }) : P ? t(qr ? 'buzzOn' : g.test ? 'testing' : T ? 'who' : 'whoP') : ''; el.play.dataset.phase = g.phase;
    }
    const full = async (D = document) => { try { D.fullscreenElement ? await D.exitFullscreen() : await D.documentElement.requestFullscreen(); } catch { } };
    function popup() {
      if (pop) return pop.focus(); const w = window.open('', 'gotogether-screen', 'popup,width=1280,height=760'); if (!w) return toast(t('noPop')); pop = w; const D = w.document; D.open(); D.write('<!DOCTYPE html><meta charset="utf-8"><title></title><body></body>'); D.close(); D.title = t('title'); D.documentElement.lang = document.documentElement.lang;
      for (const l of document.querySelectorAll('link[rel=stylesheet]:not([media="not all"])')) { const c = D.createElement('link'); c.rel = 'stylesheet'; c.href = l.href; D.head.append(c); } D.body.className = 'chosung c-pop' + (qr ? ' hasqr' : ''); const s = screen(D); s.strip = s.mk('div', 'c-strip'); const hint = s.mk('p', 'c-note'); hint.textContent = t('big'); w.setTimeout(() => hint.remove(), 9000); D.body.append(s.root, s.strip, hint); s.hud = hub.hud(D); if (s.hud?.el) D.body.append(s.hud.el); D.body.ondblclick = () => full(D); D.addEventListener('keydown', keys); wire(s);
      s.gone = setInterval(() => { if (!w.closed) return; clearInterval(s.gone); s.hud?.close(); screens = screens.filter(x => x !== s); pop = null; if (el.play.isConnected) show(); }, 500); show(); banners();
    }
    const enter = () => ans ? room.act('ok') : g.phase === 'play' ? reveal() : forward(), keys = e => {
      if (e.key === 'Alt') { e.preventDefault(); alt = true; el.play.classList.add('alt'); return; } if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]')) return; const a = e.target; if (a.matches?.('input,textarea') || (e.code === 'Space' || e.key === 'Enter') && a.matches?.('button,a') && a.matches(':focus-visible')) return;
      const f = { Space: hint, Enter: enter, NumpadEnter: enter, KeyP: () => qr && room.act(room.paused ? 'resume' : 'pause'), KeyX: () => ans ? room.act('no') : wrong(), KeyZ: undo, KeyF: () => full(a.ownerDocument || document) }[e.code] || (/^(Digit|Numpad)[1-9]$/.test(e.code) && (() => pick(rivals()[+e.code.slice(-1) - 1]))); if (f) { e.preventDefault(); f(); }
    }, noAlt = () => { if (alt) { alt = false; el.play.classList.remove('alt'); } }, lock = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then(l => { wake = l; }).catch(() => { }); };
    const main = screen(document), tool = (s, d, f, k, lb) => h('button', { title: lb ? s + '. ' + t('screenHelp') : s, 'aria-label': s, onclick: f }, icon(d), lb && h('span.c-lb', {}, s), k && h('kbd', {}, k)), snd = tool(t('sound'), sound.quiet ? IC.mute : IC.sound, () => { sound.quiet = !sound.quiet; snd.setAttribute('aria-pressed', String(!sound.quiet)); snd.replaceChildren(icon(sound.quiet ? IC.mute : IC.sound)); }); snd.setAttribute('aria-pressed', String(!sound.quiet));
    el.teams = h('div.c-teams'); el.acts = h('div.c-acts'); el.say = h('p.c-say', { role: 'status' }); el.bar = h('div.c-bar', { hidden: true }); el.pause = h('button', { onclick: () => room.act(room.paused ? 'resume' : 'pause') }); el.undo = tool(t('undo'), IC.undo, undo, 'Z');
    el.play = h('div.c-play', { onpointerup: e => { const b = e.target.closest?.('button'); if (b) setTimeout(() => b.blur()); } }, h('div.c-tools', {}, h('button', { onclick: home }, icon(IC.back), t('quit')), h('b', {}, t('title')), h('span.c-grow'), qr && el.pause, el.undo, snd, window.top === window && tool(t('screen'), IC.screen, popup, null, true), tool(t('full'), IC.full, () => full(), 'F')), main.root, el.bar, el.desk = h('div.c-desk', {}, el.say, el.teams, el.acts));
    app.className = 'chosung playing' + (qr ? ' hasqr' : ''); document.body.classList.add('playing'); app.replaceChildren(el.play); wire(main); addEventListener('keydown', keys); addEventListener('keyup', noAlt); addEventListener('blur', noAlt); document.addEventListener('visibilitychange', lock); lock(); show(); ready();
    stop = () => { stop = () => { }; off(); halt(); clock.run = null; room.leave(); removeEventListener('keydown', keys); removeEventListener('keyup', noAlt); removeEventListener('blur', noAlt); document.removeEventListener('visibilitychange', lock); document.body.classList.remove('playing'); wake?.release?.().catch(() => { }); for (const s of screens) { s.board.close(); clearInterval(s.gone); s.hud?.close(); } pop?.close(); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
  }
  const r0 = resume(); if (hub.start && r0) play(r0); else { home(); if (hub.start && total()) begin(); }
  return () => { alive = false; stop(); };
}
