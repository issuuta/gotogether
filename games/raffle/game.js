// 경품 추첨: 준비, 이름판 추첨, 당첨 목록. 뽑기는 draw.js 가 단추를 누른 순간 한 번 하고 화면은 그 결과를 보여 주기만 한다
import { h, icon, IC, tip, ask, toast, sound, local } from '../../lib/ui.js';
import { t } from './words.js'; import { draw } from './draw.js'; import { Wall, waves, em } from './wall.js'; import { sample } from './sample.js';
const K = 'gotogether.raffle.', NOW = K + 'now', MAX = 1000, MANY = 20, QTY = 30, UP = 'M6 14l6-6 6 6', DOWN = 'M6 10l6 6 6-6', GIFT = 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-5 0-5-4-2.500-4C11.500 3 12 7 12 7zM12 7c5 0 5-4 2.500-4C12.500 3 12 7 12 7z', CAM = 'M4 8h4l1.500-2h5L16 8h4v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z';
if (!document.querySelector('link[data-raffle]')) { const l = h('link', { rel: 'stylesheet', href: new URL('style.css', import.meta.url).href, 'data-raffle': '' }); await new Promise(ok => { l.onload = l.onerror = ok; document.head.append(l); }); }
const clean = s => String(s).normalize('NFC').replace(/[\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30), uid = () => Math.random().toString(36).slice(2, 10);
// 저장이 안 되면(공간 모자람) false
const put = (k, v) => { local.save(k, v); return JSON.stringify(local.read(k, null)) === JSON.stringify(v); };
async function shrink(file) { // 사진을 가운데 정사각형 320px 로 줄인다
  const b = await createImageBitmap(file), s = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = 320; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 320, 320); x.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, 320, 320); b.close?.(); return c.toDataURL('image/jpeg', .82);
}

export async function open(app, hub) {
  const room = hub.room, QR = room?.mode === 'qr', canRoom = () => !!room && (QR || room.players.length > 0); let alive = true, stop = () => { }, warned = false;
  let prizes = local.read(K + 'prizes', []), set = { src: 'room', keep: 'out', odds: 'same', from: 1, to: 50, ...local.read(K + 'set', {}) }, names = local.read(K + 'names', ''); if (!Array.isArray(prizes)) prizes = []; if (typeof names !== 'string') names = '';
  const src = () => set.src === 'room' && !canRoom() ? 'list' : set.src, save = () => { const a = put(K + 'prizes', prizes), b = put(K + 'names', names), c = put(K + 'set', set); if (!(a && b && c) && !warned) { warned = true; toast(t('noSpace'), null, null, 9000); } };
  const lines = () => names.split(/[\n\r\t]+/).map(clean).filter(Boolean), num = (v, d) => Number.isFinite(+v) && v !== '' ? Math.max(0, Math.min(99999, Math.round(+v))) : d;
  const seated = () => room ? room.players.map(p => ({ id: p.id, name: p.name, team: p.team, tn: p.team ? room.team(p.team)?.name || '' : '', color: p.color, score: p.score })) : [];
  const crowd = () => { const s = src(); if (s === 'room') return seated(); if (s === 'list') return lines().slice(0, MAX).map((name, i) => ({ id: 'l' + i, name })); const a = Math.min(set.from, set.to), b = Math.max(set.from, set.to); return Array.from({ length: Math.min(MAX, b - a + 1) }, (_, i) => ({ id: 'n' + (a + i), name: String(a + i) })); };
  const good = () => prizes.filter(p => p.qty > 0), label = p => p.name || t('thePrize'), saved = () => { const g = local.read(NOW, null); return g && Array.isArray(g.wins) && Array.isArray(g.prizes) && g.prizes.length ? g : null; };
  const pic = (p, cls = '') => h('span.rf-pic' + cls, {}, p?.img ? h('img', { src: p.img, alt: '' }) : icon(GIFT));

  // ── 준비 ──
  function home() {
    stop(); stop = () => { }; document.body.classList.remove('playing'); app.className = 'raffle rf-home' + (QR ? ' hasqr' : ''); document.title = t('title'); const s = src(), P = good(), g = saved(), going = g && g.phase !== 'end';
    const seg = (k, opts, cur) => h('div.rf-seg', { role: 'group' }, opts.map(([v, x]) => h('button', { 'aria-pressed': String(cur === v), onclick: () => { set[k] = v; save(); home(); } }, x)));
    const sum = h('div.rf-sum', { role: 'status' }), start = h('button.btn.rf-huge' + (going ? '' : '.go'), { onclick: () => begin() }, t('start')), drill = h('button.btn', { onclick: () => begin({ test: true }) }, t('practice'));
    const count = () => { const c = crowd(), n = c.length, want = good().reduce((a, p) => a + p.qty, 0), seen = new Map(); if (s === 'list') for (const p of c) seen.set(p.name, (seen.get(p.name) || 0) + 1); const twins = [...seen].filter(x => x[1] > 1).map(x => x[0]), over = s === 'list' ? lines().length : s === 'num' ? Math.abs(set.to - set.from) + 1 : n;
      sum.replaceChildren(...[h('b', {}, n ? t('sum', { a: n, b: set.keep === 'out' ? Math.min(n, want) : want }) : t('sum0')), twins.length > 0 && h('p', {}, t('twins', { n: twins.slice(0, 4).join(', ') + (twins.length > 4 ? ' …' : '') })), over > MAX && h('p', {}, t('tooMany', { n: MAX })), n > 0 && want > n && set.keep === 'out' && h('p', {}, t('fewer')), s === 'room' && QR && room.mc && h('p', {}, t('mcOut'))].filter(Boolean)); start.disabled = drill.disabled = !n || !good().length; }; count();
    const row = (p, i) => {
      const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const f = file.files[0]; if (!f) return; try { p.img = await shrink(f); } catch { return toast(t('badPhoto')); } if (!alive) return; save(); home(); } });
      const many = h('b', {}, t('qty', { n: p.qty })), bump = d => { p.qty = Math.max(1, Math.min(QTY, p.qty + d)); many.textContent = t('qty', { n: p.qty }); save(); count(); }, swap = j => { [prizes[i], prizes[j]] = [prizes[j], prizes[i]]; save(); home(); };
      return h('li', {}, h('button.rf-photo', { title: t('photo'), 'aria-label': t('photo') + ' ' + p.name, onclick: () => file.click() }, p.img ? h('img', { src: p.img, alt: '' }) : icon(CAM)), file, h('input.rf-name', { id: 'rp' + p.id, value: p.name, placeholder: t('pname'), 'aria-label': t('pname'), maxLength: 30, autocomplete: 'off', oninput: e => { p.name = clean(e.target.value); save(); } }),
        h('span.rf-qty', {}, h('button', { 'aria-label': t('less') + ' ' + p.name, onclick: () => bump(-1) }, icon(IC.minus)), many, h('button', { 'aria-label': t('more') + ' ' + p.name, onclick: () => bump(1) }, icon(IC.plus))),
        h('span.rf-move', {}, h('button', { 'aria-label': t('up') + ' ' + p.name, disabled: !i, onclick: () => swap(i - 1) }, icon(UP)), h('button', { 'aria-label': t('down') + ' ' + p.name, disabled: i === prizes.length - 1, onclick: () => swap(i + 1) }, icon(DOWN)), h('button', { 'aria-label': t('del') + ' ' + p.name, onclick: () => { prizes.splice(i, 1); save(); home(); toast(t('deleted', { n: label(p) }), t('undo'), () => { prizes.splice(Math.min(i, prizes.length), 0, p); save(); if (alive && app.classList.contains('rf-home')) home(); }); } }, icon(IC.trash))));
    };
    const add = () => { const p = { id: uid(), name: '', qty: 1 }; prizes.push(p); save(); home(); document.getElementById('rp' + p.id)?.focus(); };
    const left = h('section.rf-left', {}, h('div.rf-bar', {}, h('h2', {}, t('prizes')), prizes.length > 1 && h('p', {}, t('orderT'))), prizes.length ? h('ol.rf-prizes', {}, prizes.map(row)) : h('p.rf-empty', {}, t('noPrize')), prizes.length < MANY && h('button.btn.rf-add', { onclick: add }, icon(IC.plus), t('add')),
      s !== 'room' && h('div.rf-who', {}, h('div.rf-bar', {}, h('h2', {}, t(s === 'list' ? 'list' : 'srcNum')), s === 'list' && h('p', {}, t('listT')), s === 'list' && names && h('button.rf-link', { onclick: () => { const was = names; names = ''; save(); home(); toast(t('cleared'), t('undo'), () => { names = was; save(); if (alive && app.classList.contains('rf-home')) home(); }); } }, t('clear'))),
        s === 'list' ? h('textarea', { id: 'rfnames', value: names, 'aria-label': t('list'), spellcheck: false, rows: 9, oninput: e => { names = e.target.value.slice(0, 40000); save(); count(); } }) : h('div.rf-num', {}, ['from', 'to'].map(k => h('label', {}, t(k), h('input', { type: 'number', id: 'rf' + k, min: 0, max: 99999, value: set[k], oninput: e => { set[k] = num(e.target.value, set[k]); save(); count(); } }))))), h('p.rf-safe', {}, t(s === 'room' ? 'listRoom' : 'listSafe')));
    const right = h('section.rf-right', {}, h('div.rf-field', {}, h('h3', {}, t('who')), seg('src', [canRoom() && ['room', t('srcRoom')], ['list', t('srcList')], ['num', t('srcNum')]].filter(Boolean), s)), h('div.rf-field', {}, h('h3', {}, t('again')), seg('keep', [['out', t('out')], ['in', t('in')]], set.keep)), s === 'room' && h('div.rf-field', {}, h('h3', {}, t('odds'), tip(t('oddsT'))), seg('odds', [['same', t('same')], ['score', t('score')]], set.odds)), sum,
      going && h('button.btn.rf-huge.go', { onclick: () => play(g) }, t('resume')), start, h('div.row', {}, drill, h('button.btn', { onclick: () => begin({ test: true, demo: true }) }, t('sample')), g && g.phase === 'end' && h('button.btn', { onclick: () => play(g) }, t('last'))), h('p.rf-safe', {}, t('practiceT')));
    app.replaceChildren(h('header.top', {}, h('div.who', {}, hub.home(), h('h1', {}, t('title'), ' ', h('small', {}, t('sub')))), hub.langs(home)), h('main.rf-main', {}, left, right), hub.foot());
  }

  async function begin({ test = false, demo = false } = {}) {
    const d = demo ? sample() : null, P = d ? d.prizes : good(), s = d ? 'demo' : src(); if (!P.length || (!d && !crowd().length)) return; const old = saved();
    if (!test && old?.wins.length && !await ask({ title: t('newQ'), text: t('newA'), yes: t('newY'), no: t('keep'), danger: true })) return; if (!alive) return;
    play({ test, src: s, keep: set.keep, odds: s === 'room' ? set.odds : 'same', prizes: P.map(p => ({ id: p.id, name: label(p), qty: p.qty })), people: s === 'room' ? null : d ? d.people : crowd(), i: 0, phase: 'ready', wins: [], skipped: [], list: false }, d && new Map(d.prizes.map(p => [p.id, p])));
  }

  // ── 추첨 ──
  function play(g, art) {
    stop(); const el = {}, photos = art || new Map(prizes.map(p => [p.id, p])), people = () => g.people || seated(), keepNow = () => { if (!g.test) local.save(NOW, g); };
    let steps = [], timer = 0, want = null, show = null, picks = 0, altKey = false, wake, nope = new Set(); const last = () => g.i >= g.prizes.length - 1, prize = () => g.prizes[g.i], mine = () => g.wins.filter(w => w.p === prize().id), held = () => mine().filter(w => !w.away);
    const call = w => g.src === 'num' ? t('num', { n: w.name }) : t('sir', { n: w.name });
    // 이번에 뽑힐 수 있는 사람: 이 경품에 이미 뽑힌 사람(자리에 없던 사람도)은 늘 빠지고, 빼고 뽑기면 앞 경품 당첨자도 빠진다
    const pool = () => { const out = new Set(g.wins.filter(w => w.p === prize().id || (g.keep === 'out' && !w.away)).map(w => w.id)); return people().filter(p => !out.has(p.id)); };
    const win = p => ({ p: prize().id, id: p.id, name: p.name, ...(p.tn && { tn: p.tn }), ...(p.color && { color: p.color }) });

    // 휴대폰: 누를 것은 없고 지금 상태만 보인다
    const live = () => QR && g.src === 'room' && !g.test, tell = l => { if (QR && l.length) room.pad.tell(l); }, tellAll = () => {
      if (!QR) return; if (!live()) return tell(room.players.map(p => [p.id, { title: t(g.test ? 'pTest' : 'title'), note: t('pLook'), tone: 'off' }])); const had = new Map(g.wins.filter(w => !w.away).map(w => [w.id, w])), here = new Set(held().map(w => w.id)), gone = new Set(mine().filter(w => w.away).map(w => w.id)), nameOf = w => g.prizes.find(p => p.id === w.p)?.name || '', able = new Set(pool().map(p => p.id));
      tell(room.players.map(p => { const w = had.get(p.id), X = (title, note, tone) => [p.id, { title, note, tone }];
        if (g.phase === 'end') return w ? X(t('pWin'), g.wins.filter(x => x.id === p.id && !x.away).map(nameOf).join(', '), 'on') : X(t('pEnd'), t('pLook'), 'off');
        if (g.phase === 'won') return here.has(p.id) ? [p.id, { title: t('pWin'), note: t('pHand', { p: prize().name }), tone: 'on', win: true }] : gone.has(p.id) ? X(t('pMiss'), t('pLook'), 'off') : w && g.keep === 'out' ? X(t('pHad'), nameOf(w), 'off') : X(t('pNo'), t(last() ? 'pLook' : 'pNext'), 'off');
        if (g.phase === 'ready') return able.has(p.id) ? X(prize().name, t('pReady')) : w ? X(t('pHad'), nameOf(w), 'off') : null; return null; }).filter(Boolean));
    };

    // ── 움직임: [기다릴 시간, 할 일]을 차례로. 멈추면 서고 이어 간다 ──
    const halt = () => { clearTimeout(timer); timer = 0; }, roll = () => { halt(); if (!steps.length || room?.paused) return; timer = setTimeout(() => { const s = steps.shift(); s[1](); roll(); }, steps[0][0]); };
    function run(won, rest, people, quick) { // won 은 이미 정해졌다. rest 순서대로 불이 꺼진다
      const k = won.length, ws = waves(people.length, k), q = quick ? .55 : 1; let at = 0, left = people.length, tick = 0; steps = [];
      const drop = l => { for (const p of l) { nope.add(p.id); el.wall?.off(p.id); } if (live()) tell(l.map(p => [p.id, { title: t('pNo'), note: t(last() ? 'pLook' : 'pNext'), tone: 'off' }])); left -= l.length; if (el.left) el.left.textContent = left; const now = performance.now(); if (now - tick > 150) { tick = now; sound.play('open'); } };
      steps.push([500 * q, () => { }]);
      for (const to of ws) { let n = (at === 0 ? people.length : ws[ws.indexOf(to) - 1]) - to; const slow = to === k && n <= 5, hops = slow ? n : Math.min(n, 18);
        for (let i = 0; i < hops; i++) { const m = Math.ceil(n / (hops - i)), l = rest.slice(at, at + m); at += m; n -= m; steps.push([(slow ? [520, 620, 760, 950, 1250].slice(-hops)[i] : 85) * q, () => drop(l)]); }
        if (to !== k) steps.push([480 * q, () => { const off = nope; show = show.filter(p => !off.has(p.id)); el.wall.set(show, true); }]); }
      steps.push([900 * q, done]); roll();
    }
    function go(redo = false) {
      const P = pool(), n = redo ? 1 : Math.min(prize().qty, P.length); if (!n || g.phase === 'draw') return; const { won, rest } = draw(P, n, { by: g.odds });
      g.wins.push(...won.map(win)); g.phase = 'won'; g.list = false; want = null; keepNow(); // 도중에 새로 고쳐도 결과가 바뀌지 않게 먼저 적는다
      g.phase = 'draw'; show = P; nope = new Set(); picks = n; paint(); if (live()) tell(P.map(p => [p.id, { title: t('pIn'), note: t('pLook'), tone: 'on' }])); run(won, rest, P, redo);
    }
    function done() { halt(); steps = []; show = null; g.phase = 'won'; keepNow(); sound.play(last() ? 'end' : 'right'); paint(true); tellAll(); }
    function forward() { want = null; if (last()) g.phase = 'end'; else { g.i++; g.phase = 'ready'; } g.list = false; keepNow(); paint(); tellAll(); }
    const later = () => { if (g.phase !== 'ready' || last() || mine().length) return; g.prizes.push(...g.prizes.splice(g.i, 1)); keepNow(); paint(); tellAll(); }, skip = () => { if (g.phase !== 'ready') return; if (!mine().length) g.skipped.push(prize().id); forward(); };
    const missing = w => { if (g.phase !== 'won' || w.away) return; want = w; paint(); }, redo = () => { if (!want || !pool().length) return; want.away = true; want = null; go(true); }, leave = () => { want = null; paint(); }, toList = on => { g.list = on; paint(); };
    const rows = () => g.wins.map(w => [g.prizes.find(p => p.id === w.p)?.name || '', w.name, w.tn || '', w.away ? t('away') : '']);
    const copy = async () => { const s = rows().map(r => r.filter(Boolean).join('\t')).join('\n'); try { await navigator.clipboard.writeText(s); toast(t('copied')); } catch { toast(t('noCopy')); } };
    const file = () => { const c = s => '"' + String(s).replace(/^(?=[=+\-@])/, "'").replace(/"/g, '""') + '"', s = '\ufeff' + [[t('cPrize'), t('cName'), t('cTeam'), t('cNote')], ...rows()].map(r => r.map(c).join(',')).join('\r\n'), a = h('a', { href: URL.createObjectURL(new Blob([s], { type: 'text/csv' })), download: t('winners') + '.csv' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

    // 지금 누를 수 있는 것. 큰 화면 단추와 MC 단추가 같은 표를 쓴다. main 은 Enter 와 MC 의 "다음"
    function moves() {
      const L = !!g.wins.length, list = L && { id: 'list', label: t('toList'), run: () => toList(true) };
      if (g.phase === 'end') return { main: room ? { label: t('toBoard'), run: hub.done } : { label: t('toSetup'), run: home }, side: [] }; if (g.list) return { main: { label: t('back'), run: () => toList(false) }, side: [] };
      if (g.phase === 'draw') return { main: { label: t('now'), run: done, plain: true }, side: [] };
      if (g.phase === 'ready') { const n = pool().length; return { main: { label: t('go'), run: () => go(), off: !n }, side: [list, !last() && { id: 'later', label: t('later'), run: later }, { id: 'skip', label: t('skip'), run: skip, own: true }].filter(Boolean) }; }
      if (want) return { main: { label: t('redrawN', { n: call(want) }), run: redo, off: !pool().length }, side: [{ id: 'keep', label: t('keep'), run: leave }] };
      const H = held(); return { main: { label: t(last() ? 'okEnd' : 'ok'), run: forward }, side: [list, ...(H.length > 5 ? [] : H.map((w, i) => ({ id: 'away' + i, label: H.length > 1 ? t('awayN', { n: call(w) }) : t('away'), run: () => missing(w), phone: H.length > 1 })))].filter(Boolean) };
    }

    // ── 그리기 ──
    const pace = () => { const m = moves(), P = prize(); if (!room) return; room.state({ phase: g.phase, head: t(g.phase === 'end' ? 'winners' : 'nowPrize'), next: m.main.off ? false : m.main.label, pause: g.phase === 'draw' ? undefined : false, skip: g.phase === 'ready' && !g.list ? undefined : false, actions: m.side.filter(b => !b.own).map(b => ({ id: b.id, label: b.label })) }); room.answer(g.phase === 'end' ? t('pEnd') : P.name, g.phase === 'end' ? '' : g.phase === 'won' ? t('mWon', { n: held().map(w => w.name).join(', ') }) : g.phase === 'draw' ? '' : t('pick', { a: pool().length, b: Math.min(P.qty, pool().length) })); };
    function head() {
      const P = prize(), n = g.phase === 'ready' ? pool().length : g.phase === 'draw' ? show.filter(p => !nope.has(p.id)).length : 0; el.left = h('b', {}, String(n));
      return h('div.rf-head', {}, pic(photos.get(P.id)), h('div', {}, h('h2', { style: `--e:${em(P.name).toFixed(1)}` }, P.name), h('p', {}, g.phase === 'draw' ? t('pick', { a: show.length, b: picks }) : t('pick', { a: n, b: Math.min(P.qty, n) }))), h('span.grow'), h('div.rf-left2', { 'aria-live': 'off' }, h('span', {}, t(g.phase === 'draw' ? 'left' : 'ready')), el.left));
    }
    function wallView(list) { const box = h('div.rf-wall'); el.stage.replaceChildren(head(), list.length ? box : h('p.rf-none', {}, t('none'))); el.stage.className = 'rf-stage'; el.wall = new Wall(box); el.box = box; if (list.length) el.wall.set(list); }
    const confetti = () => h('div.rf-fx', { 'aria-hidden': 'true' }, Array.from({ length: 56 }, (_, i) => h('i', { style: `left:${(i * 61.8) % 100}%;--x:${((i * 37) % 30) - 15}vw;--r:${360 + (i * 97) % 720}deg;--d:${((i * 53) % 90) / 100}s;background:${['#fff', '#0E2340', '#FFE08A', '#1FC45A'][i % 4]}` })));
    function wonView(fresh) {
      const M = mine(), H = held(), one = H.length === 1 && M.every(w => w === H[0] || w.away) && prize().qty === 1; el.wall = null; el.stage.className = 'rf-stage rf-won' + (one ? ' one' : '');
      if (one) { const w = H[0]; el.stage.style.setProperty('--c', w.color || '#FFC21A'); const big = h('b', { style: `--w:${Math.max(1.9, em(w.name) + .25).toFixed(2)}` }, w.name); el.stage.replaceChildren(...[fresh && confetti(), h('div.rf-big', {}, h('p', {}, w.tn || (g.src === 'num' ? t('srcNum') : '')), big, h('p', {}, t('congrats'))), h('div.rf-what', {}, pic(photos.get(prize().id)), h('span', {}, prize().name))].filter(Boolean)); return; }
      const n = M.length, cols = n <= 6 ? 1 : n <= 14 ? 2 : n <= 30 ? 3 : 4, r = Math.ceil(n / cols), longest = Math.max(2, ...M.map(w => em(w.name)));
      el.stage.replaceChildren(...[fresh && confetti(), h('div.rf-head', {}, pic(photos.get(prize().id)), h('div', {}, h('h2', { style: `--e:${em(prize().name).toFixed(1)}` }, prize().name), h('p', {}, t('congrats')))), h('ol.rf-list', { style: `--cols:${cols};--rows:${Math.max(r, 3)};--w:${longest.toFixed(2)}` }, M.map(w => h('li' + (w.away ? '.gone' : ''), { style: `--c:${w.color || '#FFC21A'}` }, w.tn && h('small', {}, w.tn), h('b', {}, w.name), w.away ? h('span', {}, t('away')) : h('button', { onclick: () => missing(w), 'aria-label': t('awayN', { n: call(w) }) }, t('away')))))].filter(Boolean));
    }
    function listView() {
      el.wall = null; el.stage.className = 'rf-stage rf-all'; el.stage.replaceChildren(h('h2', {}, t('winners')), g.wins.length ? '' : h('p', {}, t('noWin')), h('ol', {}, g.prizes.map(p => { const l = g.wins.filter(w => w.p === p.id); return h('li', {}, pic(photos.get(p.id)), h('b', {}, p.name), h('div', {}, l.length ? l.map(w => w.away ? h('span.gone', {}, h('s', {}, w.name), h('small', {}, t('away'))) : h('span', { style: `--c:${w.color || '#FFC21A'}`, title: w.tn || null }, w.name)) : h('em', {}, t(g.skipped.includes(p.id) ? 'skipped' : 'notYet')))); })));
    }
    function paint(fresh = false) {
      const m = moves(), P = pool().length, listing = g.list || g.phase === 'end'; el.nth.textContent = (g.test ? t('test') + ', ' : '') + (g.phase === 'end' ? t('winners') : t('nth', { i: g.i + 1, n: g.prizes.length }));
      const short = g.phase === 'ready' && P > 0 && P < prize().qty; el.say.textContent = room?.paused ? t('paused') : listing ? '' : want ? pool().length ? t('awayQ', { n: call(want) }) : t('noMore') : short ? t('short', { n: P }) : g.phase === 'won' ? '' : t(g.odds === 'score' ? 'scoreT' : 'evenT'); el.say.classList.toggle('ask', !!want);
      el.acts.replaceChildren(...[...m.side.filter(b => !b.phone).map(b => h('button.btn', { onclick: b.run }, b.label)), g.phase === 'end' && g.wins.length > 0 && h('button.btn', { onclick: copy }, t('copy')), g.phase === 'end' && g.wins.length > 0 && h('button.btn', { onclick: file }, t('file')), g.phase === 'end' && room && h('button.btn', { onclick: home }, t('toSetup')), h('button.btn' + (m.main.plain ? '' : '.go') + '.rf-main1', { disabled: !!m.main.off, onclick: m.main.run }, m.main.label, h('kbd', {}, 'Enter'))].filter(Boolean));
      // 아래 줄의 높이가 정해진 뒤에 이름판을 놓는다
      if (listing) listView(); else if (g.phase === 'won') wonView(fresh); else if (g.phase === 'ready') wallView(pool()); else wallView(show);
      el.pause && (el.pause.hidden = g.phase !== 'draw', el.pause.replaceChildren(icon(room.paused ? 'M7 5l12 7-12 7z' : 'M8 5v14M16 5v14')), el.pause.setAttribute('aria-label', t(room.paused ? 'goOn' : 'paused'))); pace();
    }

    const main = () => { const m = moves().main; if (!m.off) m.run(); }, full = async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch { } };
    const keys = e => { if (e.key === 'Alt') { e.preventDefault(); altKey = true; el.play.classList.add('alt'); return; } if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]')) return; if ((e.code === 'Space' || e.key === 'Enter') && e.target.matches?.('button,a') && e.target.matches(':focus-visible')) return; const c = { Enter: main, NumpadEnter: main, KeyF: full }[e.code]; if (c) { e.preventDefault(); c(); } }, keyup = () => { if (altKey) { altKey = false; el.play.classList.remove('alt'); } };
    const resize = () => { if (el.wall && (g.phase === 'ready' || g.phase === 'draw')) { const l = g.phase === 'draw' ? show : pool(); el.wall.set(l); for (const id of nope) if (g.phase === 'draw') el.wall.off(id); } };
    const off = room?.on(e => { if (e.type === 'next') main(); else if (e.type === 'skip') { if (g.list || want) return; g.phase === 'ready' ? skip() : g.phase === 'draw' ? done() : 0; } else if (e.type === 'action') moves().side.find(b => b.id === e.id)?.run(); else if (e.type === 'pause') { halt(); paintSay(); } else if (e.type === 'resume') { roll(); paintSay(); } else if (e.type === 'people' && g.src === 'room') { if (g.phase === 'ready' && !g.list) paint(); else pace(); if (g.phase !== 'draw') tellAll(); } else if (e.type === 'people' && g.phase !== 'draw') tellAll(); });
    const paintSay = () => { el.say.textContent = room.paused ? t('paused') : t(g.odds === 'score' ? 'scoreT' : 'evenT'); if (el.pause) el.pause.replaceChildren(icon(room.paused ? 'M7 5l12 7-12 7z' : 'M8 5v14M16 5v14')); };
    el.stage = h('div.rf-stage'); el.say = h('p.rf-say', { role: 'status' }); el.acts = h('div.rf-acts'); el.nth = h('small'); el.pause = QR ? h('button', { onclick: () => room.act(room.paused ? 'resume' : 'pause') }) : null;
    const snd = h('button', { 'aria-label': t('sound'), title: t('sound'), 'aria-pressed': String(!sound.quiet), onclick: () => { sound.quiet = !sound.quiet; snd.setAttribute('aria-pressed', String(!sound.quiet)); snd.replaceChildren(icon(sound.quiet ? IC.mute : IC.sound)); } }, icon(sound.quiet ? IC.mute : IC.sound));
    el.play = h('div.rf-play', { onpointerup: e => { const b = e.target.closest?.('button'); if (b) setTimeout(() => b.blur()); } }, h('div.rf-tools', {}, h('button.exit', { onclick: home }, icon(IC.back), t('quit')), h('b', {}, t('title')), el.nth, h('span.grow'), el.pause, snd, h('button', { 'aria-label': t('full'), title: t('full'), onclick: full }, icon(IC.full), h('kbd', {}, 'F'))), el.stage, h('div.rf-desk', {}, el.say, el.acts));
    document.body.classList.add('playing'); app.className = 'playing raffle' + (QR ? ' hasqr' : ''); app.replaceChildren(el.play); addEventListener('keydown', keys); addEventListener('keyup', keyup); addEventListener('blur', keyup); addEventListener('resize', resize); const lock = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then(l => { wake = l; }).catch(() => { }); }; lock(); document.addEventListener('visibilitychange', lock);
    if (g.phase === 'draw') g.phase = 'won'; keepNow(); paint(); tellAll();
    stop = () => { stop = () => { }; halt(); steps = []; off?.(); if (g.phase === 'draw') { g.phase = 'won'; keepNow(); } room?.leave(); removeEventListener('keydown', keys); removeEventListener('keyup', keyup); removeEventListener('blur', keyup); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', lock); wake?.release?.().catch(() => { }); document.body.classList.remove('playing'); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
  }
  // 방에 사람이 들어오고 나가면 준비 화면의 숫자를 고친다 (적는 중에는 그대로 둔다)
  const offHome = room?.on(e => { if (e.type === 'people' && app.classList.contains('rf-home') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) home(); });
  const g0 = saved(); if (hub.start && g0 && g0.phase !== 'end') play(g0); else if (hub.start && !g0 && good().length && crowd().length) { home(); begin(); } else home();
  return () => { alive = false; stop(); offHome?.(); };
}
