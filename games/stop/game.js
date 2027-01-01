// 초감각(지정한 초에 멈추기): 준비 화면과 게임 진행. 방과의 연결은 게임-연결-규칙.md 를 따른다
import { h, icon, IC, tip, ask, toast, sound, local, getLang } from '../../lib/ui.js';
import { t } from './words.js'; import { LATE, sec, draw, hideAt, parse, rank, award } from './rules.js';
const ID = 'stop', KEY = 'gotogether.stop.now', SET = 'gotogether.stop.set', GO = 3000, PAGE = 6;
if (!document.querySelector('link[data-stop]')) { const l = h('link', { rel: 'stylesheet', href: new URL('style.css', import.meta.url).href, 'data-stop': '' }); await new Promise(ok => { l.onload = l.onerror = ok; document.head.append(l); }); }
const sgn = d => (d > 0 ? '+' : d < 0 ? '−' : '') + sec(Math.abs(d)), dot = c => c && h('i.sx-dot', { style: `background:${c}` });

export async function open(app, hub) {
  let room = hub.room, set = { rounds: 5, aim: 'mix', own: 777, hide: 'after', ...local.read(SET, {}) }, alive = true, stop = () => { };
  const keep = () => local.save(SET, set), QR = () => room?.mode === 'qr', saved = () => { const g = local.read(KEY, null); return g && room && g.room === room.id && g.phase !== 'end' && Array.isArray(g.list) ? g : null; };
  const aimOf = () => set.aim === 'mix' ? draw() : set.aim === '5' ? 500 : set.aim === '10' ? 1000 : set.own;
  const seg = (now, opts, pick) => h('div.sx-seg', { role: 'group' }, opts.map(([v, s]) => h('button', { 'aria-pressed': String(now === v), onclick: () => pick(v) }, s)));
  const aims = () => [['mix', t('mix')], ['5', t('n5')], ['10', t('n10')], ['own', set.aim === 'own' ? t('ownV', { s: sec(set.own) }) : t('own')]], hides = () => [['after', t('after')], ['all', t('all')], ['off', t('off')]];
  // 목표를 직접 넣는 창. 그만두면 null
  const typeAim = () => new Promise(done => {
    const i = h('input.sx-in', { id: 'sx-aim', inputMode: 'decimal', autocomplete: 'off', value: sec(set.own), 'aria-label': t('ask') }), er = h('p.sx-er', { role: 'alert', hidden: true }, t('bad')), d = h('dialog.ask.sx-ask', {}, h('form', { onsubmit: e => { e.preventDefault(); const v = parse(i.value); if (v === null) { er.hidden = false; i.select(); } else d.close(String(v)); } }, h('h2', {}, t('ask')), h('p', {}, t('askT')), i, er, h('div.row', {}, h('button.btn', { type: 'button', onclick: () => d.close('') }, t('no')), h('button.btn.go', { type: 'submit' }, t('ok')))));
    d.onclose = () => { d.remove(); done(d.returnValue ? +d.returnValue : null); }; document.body.append(d); d.showModal(); i.select();
  });
  const pickAim = async v => { if (v === 'own') { const n = await typeAim(); if (n === null || !alive) return false; set.own = n; } set.aim = v; keep(); return true; };

  // ── 준비 ──
  function home() {
    stop(); stop = () => { }; app.className = 'sx-home' + (QR() ? ' sx-qr' : ''); document.title = t('title'); const g = saved(), rivals = room ? (room.scoring === 'team' ? room.teams : room.players) : [];
    app.replaceChildren(h('header.top', {}, h('div.sx-who', {}, hub.home(), h('h1', {}, t('title'), ' ', h('small', {}, t('sub')))), hub.langs(home)),
      h('main.sx-prep', {}, h('section.sx-how', {}, h('div.sx-sample', { 'aria-hidden': 'true' }, '7', h('s', {}, '.'), h('i'), h('i'), h('u', {}, t('s'))), h('ol', {}, [QR() ? 'how1' : 'how1L', 'how2', 'how3'].map(k => h('li', {}, t(k)))), h('p.sx-pt', {}, h('b', {}, t('pts')), room?.scoring !== 'solo' && h('span', {}, t('ptsT')))),
        h('section.sx-set', {}, h('h2', {}, t('setup')),
          h('div.sx-room', {}, room ? [h('b', {}, t(QR() ? 'roomQr' : 'roomLocal', { c: room.code })), h('span', {}, rivals.slice(0, 8).map(x => h('span', {}, dot(x.color), x.name))), h('button.btn', { onclick: hub.lobby }, t('toRoom'))] : [h('p', {}, t('roomNo')), h('button.btn', { onclick: hub.lobby }, t('makeRoom'))]),
          h('div.sx-f', {}, h('h3', {}, t('rounds')), seg(set.rounds, [3, 5, 10].map(n => [n, t('nR', { n })]), v => { set.rounds = v; keep(); home(); })),
          h('div.sx-f', {}, h('h3', {}, t('aim')), seg(set.aim, aims(), async v => { if (await pickAim(v) && alive) home(); })),
          h('div.sx-f', {}, h('h3', {}, t('hide'), tip(t('hideHelp'))), seg(set.hide, hides(), v => { set.hide = v; keep(); home(); })),
          g && h('button.btn.sx-big.go', { onclick: () => play(g) }, t('resume')), h('button.btn.sx-big' + (g ? '' : '.go'), { onclick: () => begin() }, t('start')),
          h('div.sx-f.sx-try', {}, h('h3', {}, t('test'), tip(t('testHelp'))), h('button.btn', { onclick: () => begin(true) }, t('tryIt'))))), hub.foot());
  }
  async function begin(test = false) {
    if (!room) { room = await hub.needRoom({ teams: 2 }); if (!alive) return; } const old = saved();
    if (!test && old && !await ask({ title: t('newQ'), text: t('newA'), yes: t('newY'), no: t('resume') })) return play(old); if (!alive) return;
    const solo = test && QR() && !room.players.some(p => p.online); // 휴대폰이 하나도 없는 테스트는 이 화면에서 혼자
    play({ room: room.id, test, solo, n: test ? 3 : set.rounds, i: 0, phase: 'ready', target: aimOf(), list: [], ids: [], turn: 0, page: 0 }, true);
  }

  // ── 게임 ──
  // g.phase: ready 목표 보임 | run 재는 중 | turn 한 사람 끝남(한 화면) | shown 결과 | end 모두 끝남
  function play(g, fresh = false) {
    stop(); room.begin(ID, { practice: !!g.test, again: !fresh }); const T = room.scoring === 'team', phones = QR() && !g.solo, el = {}; let raf = 0, tm = 0, run = null, got = new Map(), names = [], note = '', hold = 0, wake, seen = '', beat = 0, adv = false, quiet = false;
    if (g.phase === 'run') g.phase = 'ready'; if (g.phase === 'turn') { g.phase = g.list.length ? 'turn' : 'ready'; }
    const who = () => { const l = g.solo ? [{ id: null, team: null, name: t('me'), color: '#FFC21A' }] : T && !room.players.length ? room.teams.map(x => ({ id: null, team: x.id, name: x.name, color: x.color })) : room.players.map(p => ({ id: p.id, team: p.team, name: p.name, color: p.color })); const k = phones || !l.length ? 0 : g.i % l.length; return [...l.slice(k), ...l.slice(0, k)]; }; // 한 화면에서는 판마다 첫 차례를 한 칸씩 민다
    const teamName = id => T && !g.solo && room.team(id)?.name, hide = () => hideAt(set.hide, g.target), last = () => g.i >= g.n - 1, keepG = () => { if (!g.test) local.save(KEY, { ...g, phase: g.phase === 'run' ? g.list.length ? 'turn' : 'ready' : g.phase }); };
    const hideNote = () => { const x = hide(); return x === null ? t('noHide') : x === 0 ? t('hid0') : t('willHide', { n: x / 1000 }); };
    const info = () => { if (phones && g.phase === 'ready' && room.players.some(p => p.online)) room.pad.show({ kind: 'info', title: t('goal', { s: sec(g.target) }), note: hideNote() }); };
    const clear = () => { cancelAnimationFrame(raf); clearTimeout(tm); raf = tm = 0; run = null; };
    const reaim = async v => { if (g.phase !== 'ready' || run) return; if (v && !await pickAim(v)) return; if (!alive || g.phase !== 'ready') return; g.target = aimOf(); sound.play('open'); show(); info(); };
    // 시작: 3, 2, 1 뒤에 잰다. 휴대폰 방은 방 시각에 맞추고, 한 화면은 이 화면의 시계로만 잰다
    function start() {
      if (run || room.paused || performance.now() < hold || !(g.phase === 'ready' || (g.phase === 'turn' && !phones && g.turn < who().length))) return; note = '';
      if (phones) {
        names = room.players.filter(p => p.online).map(p => p.id); if (!names.length) return toast(t('noOne')); got = new Map(); g.list = []; const x = hide();
        room.pad.show({ kind: 'stopwatch', title: t('goal', { s: sec(g.target) }), note: hideNote(), begin: 'host', stop: t('stop'), done: t('stopped'), cells: String(Math.floor(g.target / 100)).length, ...(x === null ? {} : { hideAfter: x }) }); room.pad.go(GO); run = { go: performance.now() + GO, t0: performance.now() + GO }; tm = setTimeout(() => room.pad.close(), GO + g.target * 10 + LATE + 1500); // 늦게 오는 값까지 1.5초 더 기다린다
      } else { if (!who().length) return toast(t('noOne2')); if (g.phase === 'ready') { g.list = []; g.turn = 0; } run = { go: performance.now() + GO, t0: 0 }; }
      g.phase = 'run'; beat = 0; sound.play('show'); show(); raf = requestAnimationFrame(tick);
    }
    function tick(now) {
      if (!run) return; raf = requestAnimationFrame(tick); const left = run.go - now;
      if (left > 0) { const n = Math.ceil(left / 1000); if (n !== beat) { if (beat) sound.play('show'); beat = n; el.num.className = 'sx-num sx-cd'; el.num.replaceChildren(String(n)); } return; }
      if (beat !== -1) { beat = -1; seen = ''; if (!phones) run.t0 = now; el.play.classList.add('live'); sound.play('open'); desk(); } const ms = Math.max(0, now - run.t0), x = hide(), s = x !== null && ms >= x ? '?' : sec(Math.floor(ms / 10));
      if (!phones && ms > g.target * 10 + LATE) return halt(null); if (s === seen) return; seen = s; if (s === '?') covered(); else { el.num.className = 'sx-num sx-run'; el.num.replaceChildren(s, h('u', {}, t('s'))); }
    }
    const covered = () => { el.num.className = 'sx-num sx-cov'; el.num.replaceChildren(...[...String(Math.floor(g.target / 100))].map(() => h('i')), h('s', {}, '.'), h('i'), h('i'), h('u', {}, t('s'))); el.sub.textContent = t('hid'); };
    // 한 화면: 한 사람이 멈춤
    function halt(at) { if (!run || phones || !run.t0) return; const p = who()[g.turn], ms = at === null ? null : Math.max(0, Math.round(at - run.t0)); clear(); el.play.classList.remove('live'); hold = performance.now() + 600; if (p) g.list.push({ id: p.id, team: p.team, name: p.name, color: p.color, ms }); g.turn++; g.phase = 'turn'; sound.play(ms === null ? 'wrong' : 'buzz'); show(); }
    // 결과: 순위와 점수를 정하고, 휴대폰마다 자기 것을 보낸다
    function finish() {
      clear(); el.play?.classList.remove('live'); g.list = rank(g.list, g.target); g.ids = []; g.page = 0; const by = T && !g.solo, win = award(g.list, by); for (const x of g.list) x.p = by && x.id === null ? win.find(w => w.team === x.team)?.points || 0 : win.find(w => w.player === x.id)?.points || 0;
      g.phase = 'shown'; quiet = true; if (!g.solo) for (const w of win) { const n = room.score(w); if (n !== null) g.ids.push(n); } quiet = false;
      if (phones) { const best = id => g.list.find(y => y.rank && y.team === id); room.pad.tell(g.list.map(x => { const b = T && x.rank && best(x.team), other = b && Math.abs(b.d) < Math.abs(x.d); return [x.id, x.rank ? { title: sec(x.c) + t('s'), note: (x.d ? t(x.d > 0 ? 'dLate' : 'dEarly', { s: sec(Math.abs(x.d)) }) : t('perfect')) + (other ? '. ' + t('teamBest', { n: b.name, s: sec(b.c) }) : ''), rank: x.rank, points: x.p || undefined, tone: x.p ? 'on' : undefined, win: x.rank === 1 } : { title: t('none'), note: t('again2'), tone: 'off' }]; })); room.pad.close(); }
      sound.play(g.list.some(x => x.rank) ? 'right' : 'wrong'); show();
    }
    function next() { if (g.phase === 'shown') { if (last()) { if (g.solo) return home(); g.phase = 'end'; sound.play('end'); } else { g.i++; g.phase = 'ready'; g.target = aimOf(); g.list = []; g.ids = []; g.turn = 0; sound.play('open'); } show(); info(); } }
    // 이번 판을 없던 것으로 하고 같은 목표로 다시
    function redo(say = '') { if (!['run', 'turn', 'shown'].includes(g.phase)) return; clear(); quiet = true; for (const n of g.ids) room.undo(n); quiet = false; el.play.classList.remove('live'); g.phase = 'ready'; g.ids = []; g.list = []; g.turn = 0; got = new Map(); note = say; room.pad?.close(); show(); info(); }
    function redoTurn() { if (phones || (g.phase !== 'run' && g.phase !== 'turn')) return; const mid = g.phase === 'run'; clear(); el.play.classList.remove('live'); if (!mid && g.list.length) { g.list.pop(); g.turn--; } g.phase = g.list.length ? 'turn' : 'ready'; adv = true; show(); }
    const closeNow = () => { if (g.phase === 'run' && phones && run && performance.now() > run.go + 300) room.pad.close(); }, pages = () => Math.ceil(g.list.length / PAGE), flip = () => { if (g.phase === 'shown' && pages() > 1) { g.page = (g.page + 1) % pages(); show(); } };
    const main = () => { if (performance.now() < hold) return; if (g.phase === 'ready') start(); else if (g.phase === 'run') phones ? closeNow() : halt(performance.now()); else if (g.phase === 'turn') { adv = false; g.turn < who().length ? start() : finish(); } else if (g.phase === 'shown') next(); else g.test ? home() : hub.done(); };
    const off = room.on(e => {
      if (e.type === 'value') { if (g.phase !== 'run' || !phones) return; got.set(e.player, e.value); sound.play('open'); people(); }
      else if (e.type === 'all') { if (g.phase !== 'run' || !phones) return; const v = new Map(e.values.map(x => [x.player, x.value])); g.list = names.map(id => room.player(id)).filter(Boolean).map(p => ({ id: p.id, team: p.team, name: p.name, color: p.color, ms: v.get(p.id) ?? null })); finish(); }
      else if (e.type === 'next') main(); else if (e.type === 'skip') { if (g.phase === 'ready') reaim(); else if (g.phase === 'run') redo(); else if (g.phase === 'shown') next(); } else if (e.type === 'action') ({ redo: () => redo(), draw: () => reaim(), page: flip })[e.id]?.();
      else if (e.type === 'pause') { if (g.phase === 'run') phones ? redo(t('voided')) : redoTurn(); show(); } else if (e.type === 'resume') show(); else if (!quiet && (e.type === 'people' || e.type === 'score')) { if (g.phase === 'run') { people(); desk(); } else { if (e.type === 'people' && g.phase === 'ready' && !note) info(); show(); } }
    });

    // ── 그리기 ──
    const kb = k => h('kbd', {}, k), tag = x => { const n = x.id !== null && teamName(x.team); return n ? h('em.sx-tag', { style: `background:${x.color}` }, n) : x.color && T ? dot(x.color) : null; };
    function people() { if (!el.ppl) return; const l = names.map(id => room.player(id)).filter(Boolean); el.ppl.replaceChildren(h('p', {}, t('count') + ' ', h('b', {}, String(got.size)), ' / ' + l.length), h('div' + (l.length > 24 ? '.sm' : ''), {}, l.map(p => h('span' + (got.has(p.id) ? '.on' : ''), { style: got.has(p.id) ? `--c:${p.color || '#FFC21A'}` : null }, p.name)))); }
    function record() { const l = who(); const a = l.length > 8 ? Math.max(0, Math.min(l.length - 8, g.turn - 3)) : 0; return h('aside.sx-rec', {}, h('p', {}, t('before')), h('ol', {}, l.slice(a, a + 8).map((p, j) => { const i = a + j, r = g.list[i], c = r && r.ms !== null && r.ms <= g.target * 10 + LATE ? Math.round(r.ms / 10) : null; return h('li' + (i === g.turn && g.phase !== 'shown' ? '.now' : ''), {}, h('span', {}, tag(p), p.name), r ? c === null ? h('small', {}, t('none')) : [h('b', {}, sec(c)), h('small', {}, sgn(c - g.target))] : h('small', {}, i === g.turn ? t(g.phase === 'run' ? 'isNow' : 'isNext') : '')); }))); }
    function result() {
      const l = g.list.slice(g.page * PAGE, g.page * PAGE + PAGE), W = Math.min(200, Math.max(50, ...g.list.map(x => Math.abs(x.d ?? 0)))) * 1.06, n = l.length;
      return h('div.sx-res' + (n < 5 ? '.few' : ''), {}, h('div.sx-lh', {}, h('span.a', {}, h('span', {}, t('early')), h('b', {}, sec(g.target) + t('s')), h('span', {}, t('late'))), h('span.b', {}, t('time')), h('span.c', {}, t('diff')), h('span.d', {}, t('points'))),
        h('ol', {}, l.map((x, i) => { const k = x.d === null ? 0 : Math.max(-1, Math.min(1, x.d / W)) * 50, c = x.color || '#FFC21A'; return h('li' + (x.rank === 1 ? '.one' : '') + (x.rank ? '' : '.no'), { style: `--i:${n - 1 - i}` }, h('b.r', {}, x.rank ? String(x.rank) : ''), h('span.n', {}, tag(x), h('span', {}, x.name)), h('span.l', {}, x.rank && [h('u', { style: `left:${Math.min(50, 50 + k)}%;width:${Math.abs(k)}%;background:${c}` }), h('i', { style: `left:${50 + k}%;background:${c}` })]), x.rank ? h('b.t', {}, sec(x.c)) : h('span.t', {}, t('none')), h('span.f', {}, x.rank ? sgn(x.d) : ''), h('b.p', {}, x.p ? '+' + x.p : '')); })),
        pages() > 1 && h('button.sx-pg', { onclick: flip }, g.page + 1 < pages() ? t('more', { a: (g.page + 1) * PAGE + 1 }) : t('more', { a: 1 })));
    }
    function final() { const B = room.board('round'), r = (T ? B.teams : B.players).slice(0, 8); return h('div.sx-end', {}, h('h2', {}, t(g.test ? 'testEnd' : 'end')), h('ol', {}, r.map(x => h('li' + (x.rank === 1 && x.score > 0 ? '.one' : ''), {}, h('span', {}, t(x.tie ? 'tie' : 'rk', { n: x.rank })), h('strong', {}, dot(x.color), x.name), h('em', {}, t('p', { p: x.score })))))); }
    function show() {
      keepG(); const P = g.phase, l = who(), me = !phones && l[g.turn], ps = room.paused; el.num = h('div.sx-num'); el.sub = h('p.sx-sub', { role: 'status' }); el.ppl = null; let body; const ownMix = aims();
      if (P === 'end') body = final(); else if (P === 'shown') body = result();
      else if (P === 'turn') { const r = g.list.at(-1), c = r?.ms != null && r.ms <= g.target * 10 + LATE ? Math.round(r.ms / 10) : null, nx = l[g.turn]; el.num.append(...(c === null ? [h('span.sx-nr', {}, t('none'))] : [sec(c), h('u', {}, t('s'))])); el.sub.textContent = c === null ? '' : c === g.target ? t('perfect') : t(c > g.target ? 'dLate' : 'dEarly', { s: sec(Math.abs(c - g.target)) }); if (adv) { el.num.replaceChildren(sec(g.target), h('u', {}, t('s'))); el.sub.textContent = hideNote(); } body = h('div.sx-mid', {}, h('p.sx-k', {}, adv ? t('now') : [tag(r), r.name]), el.num, el.sub, nx && h('p.sx-turn', {}, tag(nx), t('turn', { n: nx.name }))); }
      else if (P === 'run') { el.sub.textContent = hideNote(); el.ppl = phones ? h('div.sx-ppl') : null; body = h('div.sx-mid', {}, h('p.sx-k', {}, t('goal', { s: sec(g.target) })), me && h('p.sx-turn', {}, tag(me), me.name), el.num, !phones && h('div.sx-stop', { 'aria-hidden': 'true' }, h('b', {}, t('stop'))), el.sub, el.ppl); if (!phones) el.sub.textContent = t('press'); }
      else { el.num.append(sec(g.target), h('u', {}, t('s'))); el.sub.textContent = note || (phones && !room.players.some(p => p.online) ? t('noOne') : hideNote()); body = h('div.sx-mid', {}, h('p.sx-k', {}, t('now')), el.num, me && !g.solo && h('p.sx-turn', {}, tag(me), t('turn', { n: me.name })), el.sub, h('div.sx-opts', {}, h('div.sx-pick', { role: 'group', 'aria-label': t('aim') }, ownMix.map(([v, s]) => h('button', { 'aria-pressed': String(set.aim === v), title: v === 'mix' && set.aim === 'mix' ? t('again') : null, onclick: () => reaim(v) }, v === 'mix' && set.aim === 'mix' ? t('again') : s))), h('div.sx-hr', {}, h('span', {}, t('hide')), seg(set.hide, hides(), v => { set.hide = v; keep(); show(); })))); }
      const k = P + g.i + '/' + g.page + getLang(); el.stage.classList.toggle('in', el.stage.dataset.k !== k); el.stage.dataset.k = k; el.stage.dataset.p = P; el.stage.replaceChildren(body, ...(!phones && !g.solo && l.length > 1 && ['ready', 'run', 'turn'].includes(P) ? [record()] : []), ps ? h('p.sx-pause', { role: 'status' }, t('paused')) : ''); el.play.classList.toggle('local', !phones); el.play.classList.toggle('sx-qr', QR());
      el.title.textContent = P === 'end' ? '' : t(g.test ? 'qt' : 'q', { i: g.i + 1, n: g.n }); people(); desk(); tellRoom();
    }
    function tellRoom() { const P = g.phase, more = pages() > 1; room.answer(P === 'end' ? '' : t('goal', { s: sec(g.target) }), P === 'ready' ? hideNote() : ''); room.state({ head: t('now'), phase: P === 'shown' ? 'shown' : P === 'end' ? 'end' : 'wait', skip: false, pause: false, next: P === 'ready' ? t('go') : P === 'run' ? t('closeN') : P === 'shown' ? t(last() ? 'result' : 'next') : t('board'), actions: P === 'ready' ? [{ id: 'draw', label: t('again') }] : P === 'run' ? [{ id: 'redo', label: t('redo') }] : P === 'shown' ? [...(more ? [{ id: 'page', label: t('page') }] : []), { id: 'redo', label: t('redo') }] : [] }); }
    function desk() {
      const P = g.phase, ps = room.paused, R = g.solo ? [] : T ? room.teams : [...room.players].sort((a, b) => b.score - a.score).slice(0, 8), plus = x => P === 'shown' ? T ? g.list.filter(y => y.team === x.id).reduce((a, y) => Math.max(a, y.p), 0) : g.list.find(y => y.id === x.id)?.p || 0 : 0;
      el.teams.classList.toggle('many', R.length > 4); el.teams.replaceChildren(...(P === 'end' ? [] : R.map(x => h('div.sx-tm', { style: x.color ? `--c:${x.color}` : null }, h('span', {}, x.name), h('b', {}, String(x.score)), plus(x) > 0 && h('i', {}, '+' + plus(x))))));
      const b = (cls, txt, f, k, dis) => h('button.btn' + cls, { onclick: f, disabled: !!dis }, txt, k && kb(k)), none = phones && !room.players.some(p => p.online), A = [];
      if (ps) A.push(b('.sx-w.go', t('cont'), () => room.act('resume'))); else if (P === 'ready') A.push(b('.sx-w.go', t('go'), start, 'Space', none)); else if (P === 'run') { if (phones) { A.push(b('', t('redo'), () => redo(), 'Z')); if (run && performance.now() > run.go) A.push(b('.sx-w', t('closeN'), closeNow, 'Enter')); } else A.push(b('', t('redoT'), redoTurn, 'Z')); }
      else if (P === 'turn') { if (g.list.length) A.push(b('', t('redoT'), redoTurn, 'Z')); A.push(b('.sx-w.go', t(g.turn < who().length ? 'go' : 'seeAll'), main, 'Space')); } else if (P === 'shown') A.push(b('', t('redo'), () => redo(), 'Z'), b('.sx-w.go', t(!last() ? 'next' : g.solo ? 'toSetup' : 'result'), next, 'Space')); else A.push(b('', t('toSetup'), home), b(g.test ? '.sx-w.go' : '', t('replay'), () => begin(g.test)), !g.test && b('.sx-w.go', t('board'), hub.done, 'Space'));
      el.acts.replaceChildren(...A.filter(Boolean));
    }
    const full = async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch { } };
    const alt = on => el.play.classList.toggle('alt', on), keys = e => {
      if (e.key === 'Alt') { e.preventDefault(); return alt(true); } if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; if (e.code === 'Space' || e.key === 'Enter') { if (g.phase !== 'run' && e.target.matches?.('button:focus-visible,a:focus-visible')) return; e.preventDefault(); if (e.repeat) return; if (g.phase === 'run' && !phones) return halt(e.timeStamp); if (g.phase === 'run' && e.code === 'Space') return; return room.paused ? room.act('resume') : main(); }
      if (e.repeat) return; if (e.code === 'KeyZ') { e.preventDefault(); phones || g.phase === 'shown' ? redo() : redoTurn(); } else if (e.code === 'KeyF') full();
    }, up = () => alt(false);
    const snd = h('button', { title: t('sound'), 'aria-label': t('sound'), 'aria-pressed': String(!sound.quiet), onclick: () => { sound.quiet = !sound.quiet; snd.setAttribute('aria-pressed', String(!sound.quiet)); snd.replaceChildren(icon(sound.quiet ? IC.mute : IC.sound)); } }, icon(sound.quiet ? IC.mute : IC.sound));
    el.stage = h('div.sx-stage', { onpointerdown: e => { if (g.phase === 'run' && !phones && e.isPrimary !== false && e.button === 0) { e.preventDefault(); halt(e.timeStamp); } } }); el.teams = h('div.sx-tms'); el.acts = h('div.sx-acts'); el.title = h('small');
    el.play = h('div.sx', { onpointerup: e => { const b = e.target.closest?.('button'); if (b) setTimeout(() => b.blur()); } }, h('div.sx-bar', {}, h('button', { onclick: home }, icon(IC.back), t('quit')), h('span.nm', {}, h('b', {}, t('title')), ' ', el.title), h('span.gr'), snd, h('button', { title: t('full'), 'aria-label': t('full'), onclick: full }, icon(IC.full), kb('F'))), el.stage, h('div.sx-desk', {}, el.teams, el.acts));
    app.className = 'playing'; app.replaceChildren(el.play); addEventListener('keydown', keys); addEventListener('keyup', up); addEventListener('blur', up); const lock = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then(l => { wake = l; }).catch(() => { }); }; lock();
    const vis = () => { if (document.hidden) { if (g.phase === 'run' && !phones) redoTurn(); } else lock(); }; document.addEventListener('visibilitychange', vis); show(); info();
    stop = () => { stop = () => { }; clear(); off(); keepG(); room.leave(); removeEventListener('keydown', keys); removeEventListener('keyup', up); removeEventListener('blur', up); document.removeEventListener('visibilitychange', vis); wake?.release?.().catch(() => { }); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
  }
  const s = saved(); if (hub.start && s) play(s); else if (hub.start && room) { home(); await begin(); } else home();
  return () => { alive = false; stop(); };
}
