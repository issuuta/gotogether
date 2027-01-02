// 눈코입(얼굴로 이름 맞추기): 사진 고르기 화면과 게임 진행
import { h, icon, IC, tip, ask, toast, sound, local, getLang } from '../../lib/ui.js';
import { t } from './words.js'; import * as store from './store.js'; import { find, guess, read, KINDS } from './find.js'; import { Stage } from './stage.js'; import { edit } from './edit.js'; import { SAMPLES } from './samples.js';
const KEY = 'gotogether.face.now', SET = 'gotogether.face.set', SIZES = { s: .72, m: 1, l: 1.35 }, TOP = 50, STEP = 10;
if (!document.querySelector('link[data-face]')) { const l = h('link', { rel: 'stylesheet', href: new URL('style.css', import.meta.url).href, 'data-face': '' }); await new Promise(ok => { l.onload = l.onerror = ok; document.head.append(l); }); }

export async function open(app, hub) {
  let photos = await store.all(), set = { order: 'mix', parts: 'mix', size: 'm', auto: 10, ...local.read(SET, {}) }, alive = true, stop = () => { }, busy = '';
  const keepSet = () => local.save(SET, set), ok = p => p.ready && p.name, playable = () => photos.filter(p => p.on && ok(p)), room0 = hub.room, oldTeams = Array.isArray(set.teams) ? set.teams : null; let room = room0; const QR = () => room?.mode === 'qr';
  const seg = (k, opts) => h('div.seg', { role: 'group' }, opts.map(([v, s]) => h('button', { 'aria-pressed': String(set[k] === v), onclick: e => { set[k] = v; keepSet(); for (const b of e.target.parentNode.children) b.setAttribute('aria-pressed', String(b === e.target)); } }, s)));

  // ── 사진과 준비 ──
  function home() {
    stop(); stop = () => { }; app.className = 'face' + (QR() ? ' hasqr' : ''); document.title = t('title');
    const input = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { add([...input.files]); input.value = ''; } }), pick = () => input.click(), P = playable(), skipped = photos.filter(p => p.on && !ok(p)).length, now = resume();
    const grid = h('div.grid', {}, photos.map(card), photos.length > 0 && h('button.more', { onclick: pick }, icon(IC.plus), t('add')));
    const left = h('section.photos', {}, h('div.bar', {}, h('h2', {}, t('photos')), photos.length > 0 && h('span', {}, t('ready', { a: photos.length, b: P.length })), photos.length > 0 && h('button.link', { onclick: clearAll }, t('clear'))),
      busy && h('p.busy', { role: 'status' }, busy),
      photos.length ? grid : h('div.empty', {}, h('p.big', {}, t('empty')), h('p', {}, t('emptyMore')), h('button.btn.go', { onclick: pick }, t('add')), h('p.small', {}, t('drop'))), input,
      skipped > 0 && !busy && h('p.warn', {}, t('notReady', { n: skipped })), h('p.safe', {}, t(store.keeps() ? 'safe' : 'unsafe')));
    const roomBox = h('div.roomb', {}, room ? [h('b', {}, t(QR() ? 'roomQr' : 'roomLocal', { c: room.code })), h('span.chipset', {}, (room.scoring === 'team' ? room.teams : room.players).slice(0, 8).map(x => h('span', {}, x.color && h('i.dot', { style: `background:${x.color}` }), x.name))), h('button.btn', { onclick: hub.lobby }, t('toRoom'))] : [h('p', {}, t('roomNo')), h('button.btn', { onclick: hub.lobby }, t('makeRoom'))]);
    const right = h('section.setup', {}, h('h2', {}, t('setup')),
      roomBox,
      h('div.field', {}, h('h3', {}, t('order')), seg('order', [['mix', t('mix')], ['as', t('asIs')]])),
      h('div.field', {}, h('h3', {}, t('parts'), tip(t('partsHelp'))), seg('parts', [['mix', t('mix')], ['hard', t('hard')]])),
      h('div.field', {}, h('h3', {}, t('size')), seg('size', [['s', t('s')], ['m', t('m')], ['l', t('l')]])),
      QR() && h('div.field', {}, h('h3', {}, t('auto'), tip(t('autoHelp'))), seg('auto', [[0, t('offA')], ...[7, 10, 15].map(n => [n, t('sec', { n })])])),
      now && h('button.btn.huge.go', { onclick: () => play(now) }, t('resume')),
      h('button.btn.huge' + (now ? '' : '.go'), { disabled: !P.length, onclick: () => begin(P) }, t('start')),
      h('div.tests', {}, h('h3', {}, t('test'), tip(t('testHelp'))), h('div.row', {}, h('button.btn', { disabled: !P.length, onclick: () => begin(P, true) }, t('testMine')), h('button.btn', { onclick: () => begin(SAMPLES.map(s => ({ ...s, name: s.name[getLang()], src: new URL('samples/' + s.file, import.meta.url).href })), true) }, t('testDemo')))));
    app.replaceChildren(h('header.top', {}, h('div.who', {}, hub.home(), h('h1', {}, t('title'), ' ', h('small', {}, t('sub')))), hub.langs(home)), h('main.home', {}, left, right), hub.foot());
  }
  function card(p) {
    const im = h('button.pic', { title: t('edit'), 'aria-label': t('edit') + ' ' + p.name, onclick: () => fix(p) }, h('img', { src: store.url(p), alt: '', loading: 'lazy' }), !p.ready && h('span.need', {}, t('checkShort')));
    const nm = h('input', { id: 'n' + p.id, value: p.name, placeholder: t('nameless'), 'aria-label': t('name'), maxLength: 40, autocomplete: 'off', className: p.name ? '' : 'none', onchange: async () => { p.name = nm.value.trim(); await store.put(p); home(); } });
    return h('div.card' + (p.on ? '' : '.off'), {}, im, nm, h('div.acts', {}, h('label.use', { title: t('useT') }, h('input', { id: 'u' + p.id, type: 'checkbox', checked: p.on, onchange: async e => { p.on = e.target.checked; await store.put(p); home(); } }), t('use')), h('button', { title: t('edit'), 'aria-label': t('edit'), onclick: () => fix(p) }, icon(IC.edit)), h('button', { title: t('del'), 'aria-label': t('del'), onclick: async () => { await store.del(p.id); photos = photos.filter(q => q !== p); home(); toast(t('deleted', { n: p.name || t('photos') }), t('undo'), async () => { await store.put(p); photos = await store.all(); if (alive && app.classList.contains('face')) home(); }); } }, icon(IC.trash))));
  }
  const nameOf = f => { const s = f.name.normalize('NFC').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s*\(\d+\)$/, '').replace(/\s+\d{1,2}$/, '').trim(); return !/\p{L}/u.test(s) || /^(img|image|dsc|dscf|pxl|photo|picture|screenshot|kakaotalk|사진|스크린샷|캡처|다운로드|unnamed|mvimg|resized)\b|\d{4,}|^[0-9a-f ]{16,}$/i.test(s) || s.length > 20 ? '' : s; };
  async function add(files) {
    files = files.filter(f => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp|gif|bmp)$/i.test(f.name)); if (!files.length || busy) return; store.keep(); const bad = []; let many = 0, model = true, i = 0;
    for (const f of files) {
      busy = t('finding', { i: ++i, n: files.length }); if (alive && app.classList.contains('face')) home(); let r; try { r = await read(f); } catch { bad.push(f.name); continue; }
      let faces = []; if (model) try { faces = await find(r.canvas, r.w, r.h); } catch (e) { console.error(e); model = false; } if (faces.length > 1) many = Math.max(many, faces.length);
      const p = { id: crypto.randomUUID?.() ?? Date.now() + '-' + Math.random(), name: nameOf(f), on: true, added: Date.now() + i / 1e3, data: r.data, w: r.w, h: r.h, parts: faces[0] || guess(r.w, r.h), faces, ready: !!faces.length };
      try { await store.put(p); photos.push(p); } catch (e) { console.error(e); toast(t('full', { n: f.name })); break; }
    }
    busy = ''; if (!alive) return; if (app.classList.contains('face')) home(); if (bad.length) toast(t('badFile', { n: bad.join(', ') }), null, null, 15000); else if (!model) toast(t('failModel'), null, null, 9000); else if (many) toast(t('many', { n: many }));
  }
  async function fix(p) { const r = await edit(p); if (!r || !alive) return; const { test, ...o } = r; Object.assign(p, o); await store.put(p); home(); if (test) begin([p], true); }
  async function clearAll() { if (await ask({ title: t('clearQ', { n: photos.length }), text: t('clearA'), yes: t('clear'), no: t('keep'), danger: true })) { await store.clear(); local.drop(KEY); photos = []; home(); } }
  const over = e => { if (app.classList.contains('face') && [...e.dataTransfer?.types || []].includes('Files')) { e.preventDefault(); } }, drop = e => { if (e.dataTransfer?.files.length) { e.preventDefault(); if (app.classList.contains('face')) add([...e.dataTransfer.files]); } }, paste = e => { if (app.classList.contains('face') && e.clipboardData?.files.length) add([...e.clipboardData.files]); };
  addEventListener('dragover', over); addEventListener('drop', drop); addEventListener('paste', paste);

  // ── 게임 ──
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function resume() { const s = local.read(KEY, null); return s && !s.teams && s.phase !== 'end' && s.ids.every(id => photos.some(p => p.id === id)) ? s : null; }
  async function begin(list, test = false) {
    if (!room) { room = await hub.needRoom({ teams: oldTeams?.length || 2, names: oldTeams || [] }); if (!alive) return; }
    if (!test && resume() && !await ask({ title: t('newQ'), text: t('newA'), yes: t('newY'), no: t('resume') })) return play(resume());
    const ids = (set.order === 'mix' && list.length > 1 ? shuffle(list) : list).map(p => p.id);
    play({ test, ids, i: 0, phase: 'play', open: [], order: ids.map(() => set.parts === 'mix' ? shuffle(KINDS) : KINDS), size: SIZES[set.size], wins: [], run: Date.now() }, list, true);
  }
  async function play(g, list = photos, fresh = false) {
    if (!room) { room = await hub.needRoom({ teams: 2 }); if (!alive) return; }
    stop(); room.begin('face', { practice: !!g.test, again: !fresh }); const qr = QR(), T = room.scoring === 'team', rivals = () => T ? room.teams : room.players; let ans = null, order = [], clock = { left: 0, t0: 0, id: 0, run: null }, past = [], pop = null, screens = [], altKey = false, wake; const el = {};
    const photo = () => list.find(p => p.id === g.ids[g.i]), worth = () => TOP - STEP * Math.max(0, g.open.length - 1), last = () => g.i === g.ids.length - 1;
    const step = f => { const b = { g: JSON.stringify(g), pts: null }; past.push(b); if (past.length > 200) past.shift(); b.pts = f() ?? null; ans = null; show(); ready(); };
    const undo = () => { if (past.length) { const b = past.pop(); g = JSON.parse(b.g); if (b.pts !== null) room.undo(b.pts); ans = null; show(); ready(); } };
    // 자동으로 열기: 부위마다, 정답 뒤마다 시간이 가고 누가 누르거나 멈추면 선다
    const halt = () => { clearTimeout(clock.id); if (clock.t0) clock.left = Math.max(0, clock.left - (performance.now() - clock.t0)); clock.t0 = 0; }, roll = () => { clearTimeout(clock.id); if (!clock.run || room.paused || ans) return bar(); clock.t0 = performance.now(); clock.id = setTimeout(() => { clock.t0 = 0; const f = clock.run; clock.run = null; f(); }, clock.left); bar(); }, timer = (ms, f) => { halt(); clock.left = clock.all = ms; clock.run = f; roll(); }, bar = () => { const on = !!clock.run && !!clock.all; el.bar.hidden = !on; if (!on) return; const k = clock.left / clock.all; el.bar.replaceChildren(h('i', { style: clock.t0 ? `--k:${k};animation-duration:${clock.left}ms` : `--k:${k};animation:none;transform:scaleX(${k})` })); };
    // 지금 장면에 맞게 휴대폰 누르기와 시간을 맞춘다
    function ready() {
      halt(); clock.run = null; clock.all = 0; const P = g.phase === 'play', none = !g.open.length, all = g.open.length === KINDS.length; room.answer(P || g.phase === 'shown' ? photo().name : ''); order = [];
      room.state({ worth: P && !none ? worth() : null, phase: g.phase === 'play' ? 'ask' : g.phase, next: P ? t(none ? 'openFirst' : all ? 'reveal' : 'open') : g.phase === 'shown' ? t(last() ? 'result' : 'next') : t('toBoard') });
      if (qr) { if (P && !none) room.buzz.fresh(); else room.buzz.close(); if (set.auto && g.phase !== 'end') timer(P ? none ? 2500 : set.auto * 1000 : 6000, P ? all ? reveal : openPart : next); } bar(); for (const s of screens) paintBuzz(s);
    }
    const openPart = k => { if (g.phase !== 'play') return; const n = k && !g.open.includes(k) ? k : g.order[g.i].find(x => !g.open.includes(x)); if (!n || k && k !== n || ans) return; sound.play('open'); step(() => { g.open.push(n); }); };
    const give = who => { if (g.phase !== 'play' || !g.open.length || !who) return; sound.play('right'); step(() => { const p = worth(), pl = who.player && room.player(who.player), tm = pl ? T && room.team(pl.team) : room.team(who.team), id = room.score({ ...who, points: p }); g.wins.push({ q: g.i, team: tm?.id ?? null, player: pl?.id ?? null, n: pl ? pl.name : tm.name, p }); g.phase = 'shown'; return id; }); }, giveAt = i => { const x = rivals()[i]; if (x) give(T ? { team: x.id } : { player: x.id }); };
    const reveal = () => { if (g.phase === 'play') { sound.play('show'); step(() => { g.wins.push({ q: g.i, team: null, player: null, p: 0 }); g.phase = 'shown'; }); } };
    const next = () => { if (g.phase === 'shown') step(() => { if (last()) { g.phase = 'end'; sound.play('end'); } else { g.i++; g.open = []; g.phase = 'play'; } }); };
    const wrong = () => { if (g.phase !== 'play' || !g.open.length) return; if (ans) { room.buzz.rest(ans); ans = null; order = []; room.buzz.open(); show(); for (const s of screens) paintBuzz(s); roll(); } sound.play('wrong'); for (const s of screens) { s.box.classList.remove('no'); void s.box.offsetWidth; s.box.classList.add('no'); } };
    const full = async (d = document) => { try { d.fullscreenElement ? await d.exitFullscreen() : await d.documentElement.requestFullscreen(); } catch { } };
    const quit = () => { home(); }, judge = ok => { if (!ans && ok) return; ok ? give({ player: ans }) : wrong(); };
    let held = false; // 누군가 눌러 답할 사람을 정하는 동안 시간을 멈춤
    const offRoom = room.on(e => {
      if (e.type === 'buzz') { if (g.phase !== 'play') return; held = false; if (!e.changed) sound.play('buzz'); halt(); ans = e.player; order = e.order; show(); bar(); for (const s of screens) paintBuzz(s); } else if (e.type === 'press') { if (g.phase === 'play') { held = true; halt(); bar(); } } else if (e.type === 'clear') { if (held) { held = false; roll(); } } else if (e.type === 'order') order = e.order;
      else if (e.type === 'judge') judge(e.ok); else if (e.type === 'next') { if (ans) return; if (g.phase === 'play') g.open.length === KINDS.length ? reveal() : openPart(); else if (g.phase === 'shown') next(); else hub.done(); } else if (e.type === 'skip') { ans = null; if (g.phase === 'play') reveal(); else if (g.phase === 'shown') next(); } else if (e.type === 'pause') { halt(); show(); bar(); for (const s of screens) paintBuzz(s); } else if (e.type === 'resume') { show(); for (const s of screens) paintBuzz(s); roll(); } else if (e.type === 'score' || e.type === 'people') { if (ans && !room.player(ans)) { ans = null; room.buzz.open(); roll(); } show(); }
    });
    function paintBuzz(s) { const p = ans && room.player(ans); s.first.hidden = !p && !room.paused; if (!p) { s.first.className = 'firstb stop'; s.first.replaceChildren(room.paused ? t('stopped') : ''); return; } s.first.className = 'firstb'; const a = s.mk('span'), b = s.mk('b'), tm = T && room.team(p.team); if (tm) { const d = s.mk('i', 'dot'); d.style.background = tm.color; a.append(d); } a.append(t(room.shout && room.shout !== 'off' ? 'turnB' : 'firstB', { t: tm ? tm.name + ',' : '' }).trim()); b.textContent = p.name; s.first.replaceChildren(a, b); s.first.classList.toggle('up', s.stage.cover(s.first, true) < s.stage.cover(s.first, false)); } // 열린 부위를 덜 가리는 쪽(위나 아래)에 띄운다

    // 모두가 보는 부분. 본 화면과 큰 화면 창이 같은 것을 쓴다
    function screen(D, lids) { const mk = (t, c) => { const e = D.createElement(t); if (c) e.className = c; return e; }, root = mk('div', 'board'), box = mk('div'), ladder = mk('ol', 'ladder'), note = mk('p', 'count'), over = mk('div', 'final'), first = mk('div', 'firstb'); first.hidden = true; root.append(box, ladder, note, first, over); return { root, box, ladder, note, over, first, D, mk, lids }; }
    function wire(s) { s.stage = new Stage(s.box, { onlid: s.lids ? openPart : null }); screens.push(s); paint(s); }
    function paint(s) {
      const p = photo(), w = g.wins.find(w => w.q === g.i); s.root.classList.toggle('ended', g.phase === 'end'); s.root.classList.toggle('shown', g.phase === 'shown'); s.note.textContent = t(g.test ? 'qt' : 'q', { i: g.i + 1, n: g.ids.length });
      s.ladder.replaceChildren(...KINDS.map((_, i) => { const e = s.mk('li', g.phase === 'play' && i === Math.max(0, g.open.length - 1) ? 'now' : i < g.open.length - 1 ? 'gone' : ''); e.textContent = TOP - i * STEP; return e; }));
      if (g.phase === 'end') { const B = room.board('round'), r = (T ? B.teams : B.players).slice(0, 8), ttl = s.mk('h2'), ol = s.mk('ol'); ttl.textContent = g.test ? t('testEnd') : t('end'); for (const x of r) { const li = s.mk('li', x.rank === 1 && x.score > 0 ? 'win' : ''), a = s.mk('span'), b = s.mk('strong'), c = s.mk('em'); a.textContent = t(x.tie ? 'tie' : 'rank', { n: x.rank }); if (x.color) { const d = s.mk('i', 'dot'); d.style.background = x.color; b.append(d); } b.append(x.name); c.textContent = t('pts', { p: x.score }); li.append(a, b, c); ol.append(li); } s.over.replaceChildren(ttl, ol); return; }
      s.stage.set({ key: g.run + ':' + g.i, photo: p, opened: g.open, shown: g.phase === 'shown', size: g.size, name: p.name, points: w?.p || 0, say: w ? !w.n ? t('none') : t('got', { t: w.n, p: w.p }) : '' });
      if (s.teams) s.teams.replaceChildren(...rivals().slice(0, 8).map(x => { const e = s.mk('div', w && (T ? w.team : w.player) === x.id && g.phase === 'shown' ? 'hit' : ''), a = s.mk('span'), b = s.mk('b'); if (x.color) { const d = s.mk('i', 'dot'); d.style.background = x.color; a.append(d); } a.append(x.name); b.textContent = x.score; e.append(a, b); return e; }));
    }
    const key = (k, ...kids) => [...kids, h('kbd', {}, k)];
    function show() {
      if (!g.test) local.save(KEY, g); for (const s of screens) paint(s); const P = g.phase === 'play', none = !g.open.length, all = g.open.length === KINDS.length;
      const R = rivals(), hit = x => g.phase === 'shown' && g.wins.some(w => w.q === g.i && (T ? w.team : w.player) === x.id), list2 = !T && qr ? [...R].sort((a, b) => b.score - a.score).slice(0, 8) : R; el.desk.classList.toggle('many', list2.length > 4);
      el.teams.replaceChildren(...list2.map((x, i) => h('button.team' + (hit(x) ? '.hit' : ''), { disabled: !P || none || !!ans, onclick: () => give(T ? { team: x.id } : { player: x.id }) }, h('span', {}, x.color && h('i.dot', { style: `background:${x.color}` }), x.name), h('b', {}, String(x.score)), i < 9 && !(qr && !T) && h('kbd', {}, String(i + 1)))));
      el.acts.replaceChildren(...(ans ? [h('button.btn.red', { onclick: () => room.act('no') }, ...key('X', t('wrong'))), h('button.btn.wide.yes', { onclick: () => room.act('ok') }, ...key('Enter', t('right', { p: worth() })))] : P ? [!qr && h('button.btn.no', { disabled: none, onclick: wrong }, ...key('X', t('wrong'))), h('button.btn' + (all ? '.go' : ''), { onclick: reveal }, ...key('Enter', t('reveal'))), h('button.btn.wide' + (all ? '' : '.go'), { disabled: all, onclick: () => openPart() }, ...key('Space', t(none ? 'openFirst' : 'open')))].filter(Boolean) : g.phase === 'shown' ? [h('button.btn.wide.go', { onclick: next }, ...key('Enter', t(last() ? 'result' : 'next')))] : [h('button.btn', { onclick: quit }, t('toPhotos')), h('button.btn' + (g.test ? '.wide.go' : ''), { onclick: () => begin(list.filter(p => g.ids.includes(p.id)), g.test) }, t('again')), !g.test && h('button.btn.wide.go', { onclick: hub.done }, t('toBoard'))].filter(Boolean)));
      if (qr) { const pz = t(room.paused ? 'resumeG' : 'pause'); el.pause.title = pz; el.pause.setAttribute('aria-label', pz); el.pause.replaceChildren(icon(room.paused ? 'M7 5l12 7-12 7z' : 'M8 5v14M16 5v14'), h('span.lb', {}, pz)); }
      el.undo.disabled = !past.length; el.say.textContent = g.phase === 'end' ? '' : pop ? t('answerIs', { n: photo().name }) : ans ? '' : P && !none ? t(qr ? 'buzzOn' : T ? 'who' : 'whoP') : g.test && P ? t('testing') : ''; el.play.classList.toggle('ended', g.phase === 'end');
    }
    function popup() {
      if (pop) { pop.focus(); return; } const w = window.open('', 'gotogether-screen', 'popup,width=1280,height=760'); if (!w) return toast(t('noPop')); pop = w; const D = w.document; D.open(); D.write('<!DOCTYPE html><meta charset="utf-8"><title></title><body></body>'); D.close(); D.title = t('title'); D.documentElement.lang = document.documentElement.lang;
      for (const l of document.querySelectorAll('link[rel=stylesheet]:not([media="not all"])')) { const c = D.createElement('link'); c.rel = 'stylesheet'; c.href = l.href; D.head.append(c); } D.body.className = 'big'; const s = screen(D, false); s.teams = s.mk('div', 'strip'); const hint = s.mk('p', 'hint'); hint.textContent = t('big'); D.body.append(s.root, s.teams, hint); s.hud = hub.hud(D); if (s.hud.el) D.body.append(s.hud.el); w.setTimeout(() => hint.remove(), 9000); D.body.ondblclick = () => full(D); D.addEventListener('keydown', keys); wire(s); paintBuzz(s); const gone = setInterval(() => { if (w.closed) { clearInterval(gone); screens = screens.filter(x => x !== s); pop = null; if (el.play.isConnected) show(); } }, 500); s.gone = gone; show();
    }
    const enter = () => ans ? room.act('ok') : g.phase === 'play' ? reveal() : g.phase === 'shown' ? next() : 0;
    const keys = e => { if (e.key === 'Alt') { e.preventDefault(); altKey = true; el.play.classList.add('alt'); return; } if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]')) return; const a = e.target; if ((e.code === 'Space' || e.key === 'Enter') && a.matches?.('button,a') && a.matches(':focus-visible')) return; const c = { Space: () => openPart(), Enter: enter, NumpadEnter: enter, KeyP: () => qr && room.act(room.paused ? 'resume' : 'pause'), KeyX: wrong, KeyZ: undo, KeyF: () => full(a.ownerDocument || document) }[e.code] || (/^(Digit|Numpad)[1-9]$/.test(e.code) && (() => ans || (qr && !T) || giveAt(+e.code.slice(-1) - 1))); if (c) { e.preventDefault(); c(); } }, keyup = () => { if (altKey) { altKey = false; el.play.classList.remove('alt'); } };
    const main = screen(document, true); el.teams = h('div.teamsrow'); el.acts = h('div.acts'); el.say = h('p.say', { role: 'status' }); el.bar = h('div.autobar', { hidden: true }); el.pause = h('button', { onclick: () => room.act(room.paused ? 'resume' : 'pause') }); el.undo = h('button', { title: t('undo'), 'aria-label': t('undo'), onclick: undo }, icon(IC.undo), h('kbd', {}, 'Z'));
    const snd = h('button', { title: t('sound'), 'aria-label': t('sound'), 'aria-pressed': String(!sound.quiet), onclick: () => { sound.quiet = !sound.quiet; snd.setAttribute('aria-pressed', String(!sound.quiet)); snd.replaceChildren(icon(sound.quiet ? IC.mute : IC.sound)); } }, icon(sound.quiet ? IC.mute : IC.sound)), framed = window.top !== window;
    el.play = h('div.play', { onpointerup: e => { const b = e.target.closest?.('button'); if (b) setTimeout(() => b.blur()); } }, h('div.tools', {}, h('button.exit', { onclick: quit }, icon(IC.back), t('quit')), h('span.name', {}, h('b', {}, t('title')), ' ', h('small', {}, t('sub'))), h('span.grow'), qr && el.pause, el.undo, snd, !framed && h('button', { title: t('screen') + '. ' + t('screenHelp'), 'aria-label': t('screen'), onclick: popup }, icon(IC.screen), h('span.lb', {}, t('screen'))), h('button', { title: t('full2'), 'aria-label': t('full2'), onclick: () => full() }, icon(IC.full), h('kbd', {}, 'F'))), main.root, el.bar, el.desk = h('div.desk', {}, el.say, el.teams, el.acts));
    app.className = 'playing'; app.replaceChildren(el.play); wire(main); addEventListener('keydown', keys); addEventListener('keyup', keyup); addEventListener('blur', keyup); navigator.wakeLock?.request('screen').then(l => { wake = l; }).catch(() => { }); const rewake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then(l => { wake = l; }).catch(() => { }); }; document.addEventListener('visibilitychange', rewake);
    show(); ready();
    stop = () => { stop = () => { }; offRoom(); halt(); clock.run = null; room.leave(); removeEventListener('keydown', keys); removeEventListener('keyup', keyup); removeEventListener('blur', keyup); document.removeEventListener('visibilitychange', rewake); wake?.release?.().catch(() => { }); for (const s of screens) { s.stage.close(); clearInterval(s.gone); s.hud?.close(); } pop?.close(); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
  }
  const r0 = resume(); if (hub.start && r0) play(r0); else if (hub.start && playable().length) play0(); else home(); function play0() { home(); begin(playable()); }
  return () => { alive = false; stop(); removeEventListener('dragover', over); removeEventListener('drop', drop); removeEventListener('paste', paste); };
}
