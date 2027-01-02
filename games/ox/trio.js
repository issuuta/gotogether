// OX 서바이벌, 줄다리기, 이심전심이 함께 쓰는 것: 그림 그리는 펜, 게임 화면 틀, 시간, 준비 화면
import { h, icon, IC, toast, sound, local, words } from '../../lib/ui.js';
export const N = '#0E2340', DEEP = '#081629', ONE = '#FFC21A';
const t = words({
  quit: ['나가기', 'Exit'], pause: ['멈춤', 'Pause'], resume: ['계속', 'Resume'], sound: ['소리', 'Sound'], full: ['전체 화면', 'Full screen'], screen: ['큰 화면 창', 'Second screen'], screenH: ['프로젝터로 옮길 창을 따로 엽니다', 'Opens a window you can move to the projector'], noPop: ['새 창이 막혔습니다. 브라우저에서 팝업을 허용합니다.', 'The window was blocked. Allow pop-ups.'], stopped: ['멈췄습니다', 'Paused'], practice: ['연습', 'Practice'],
  pts: ['{p}점', '{p}'], rank: ['{n}위', '#{n}'], tie: ['공동 {n}위', '#{n} tie'], again: ['다시 하기', 'Play again'], board: ['점수판으로', 'To the scoreboard'], setup: ['준비 화면으로', 'Back to setup'], none: ['이번에는 점수가 없습니다', 'No points this time'],
  need: ['QR 방에서 하는 게임입니다', 'This game needs a QR room'], needT: ['모두 자기 휴대폰을 누르며 합니다. 첫 화면에서 "QR 참여"로 방을 엽니다.', 'Everyone plays on their own phone. Open a room with “QR” on the home screen.'], toHub: ['첫 화면으로', 'Go to the home screen'],
  start: ['게임 시작', 'Start'], cont: ['이어 하기', 'Continue'], try: ['점수 없이 연습', 'Practice, no points'], people: ['들어온 사람 {n}명', '{n} joined'], few: ['{n}명부터 할 수 있습니다. 휴대폰으로 QR을 찍고 들어옵니다.', 'You need at least {n} people. Scan the QR with a phone to join.'], add: ['넣기', 'Add'], del: ['지우기', 'Delete'],
});
if (!document.querySelector('link[data-trio]')) { const l = h('link', { rel: 'stylesheet', href: new URL('trio.css', import.meta.url).href, 'data-trio': '' }); await new Promise(ok => { l.onload = l.onerror = ok; document.head.append(l); }); }
try { await Promise.race([Promise.all([document.fonts.load('900 40px Pret', '가A1'), document.fonts.load('700 40px PretNames', '가')]), new Promise(r => setTimeout(r, 1500))]); } catch { }

export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cx = document.createElement('canvas').getContext('2d'), wide = (s, size, w = 800, ls = 0) => { cx.font = `${w} ${size}px Pret,PretNames,"Apple SD Gothic Neo","Malgun Gothic",sans-serif`; return cx.measureText(s).width + ls * size * [...s].length; };
// 긴 글을 두 줄까지 나누고, 그래도 넘치면 글자를 줄인다
export function wrap(s, size, max, lines = 2, w = 900, ls = -.045) { for (let z = size; ; z -= 2) { const out = ['']; for (const x of s.split(' ')) { const y = out.at(-1) ? out.at(-1) + ' ' + x : x; if (wide(y, z, w, ls) <= max || !out.at(-1)) out[out.length - 1] = y; else out.push(x); } if ((out.length <= lines && out.every(l => wide(l, z, w, ls) <= max)) || z < 24) return { size: z, lines: out.slice(0, Math.max(lines, 1)) }; } }

// 펜: 한 화면(문서)에 svg 를 그린다. 글은 늘 textContent 로 들어간다
export const pen = D => {
  const s = (tag, at = {}, ...kids) => { const e = D.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) if (at[k] != null && at[k] !== false) e.setAttribute(k, at[k]); e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e; };
  const text = (x, y, str, { size = 40, w = 800, fill = N, at = 'start', max, ls = size > 50 ? -.045 : -.02, cls, halo } = {}) => { str = String(str); if (max) { const r = wide(str, size, w, ls); if (r > max) size = Math.max(14, size * max / r); } const e = s('text', { x, y, 'font-size': size, 'font-weight': w, fill, 'text-anchor': at, 'letter-spacing': ls * size, class: cls, ...(halo && { stroke: halo, 'stroke-width': size * .5, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }) }); e.textContent = str; return e; };
  const rect = (x, y, w, h2, fill, o = {}) => s('rect', { x, y, width: Math.max(0, w), height: Math.max(0, h2), fill, ...o }), line = (d, stroke, w, o = {}) => s('path', { d, stroke, 'stroke-width': w, fill: 'none', ...o });
  const clock = (x, y, r, n, cls = 'clk') => s('g', { class: cls }, s('circle', { cx: x, cy: y, r, fill: '#fff', stroke: N, 'stroke-width': r * .12 }), (() => { const e = text(x, y + r * .44, n, { size: r * 1.25, w: 900, at: 'middle' }); e.setAttribute('data-clock', ''); return e; })());
  const O = (x, y, r, c, w) => s('circle', { cx: x, cy: y, r, fill: 'none', stroke: c, 'stroke-width': w }), X = (x, y, r, c, w) => line(`M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`, c, w, { 'stroke-linecap': 'round' });
  // 말: { name, color, hollow(아직 안 누름), down(떨어짐) }. x, y 는 발밑 가운데
  const pawn = (x, y, k, p, { ink = N, edge = N, name = true, anim } = {}) => { const a = p.hollow ? { fill: '#fff', stroke: '#51617A', 'stroke-width': 9 } : { fill: p.color || ONE, stroke: edge, 'stroke-width': 5 }; return s('g', { transform: `translate(${x} ${y}) scale(${k})` }, s('g', { class: p.down ? 'down' + (anim ? ' fall' : '') : anim ? 'hop' : 'pb' }, s('path', { ...a, 'stroke-linejoin': 'round', d: 'M-46 0C-46-62-30-84 0-84S46-62 46 0Z' }), s('circle', { ...a, cy: -112, r: 37 })), name && text(0, 44, p.name, { size: 38, w: 800, fill: ink, at: 'middle', max: 126 })); };
  // 사람들을 네모 안에 가장 크게 세운다. 작아지면 이름을 뺀다
  const crowd = (list, x, y, w, h2, { at = 'middle', top = 1.15, mid = false, ...o } = {}) => { const n = list.length, g = s('g'), cw = list[0]?.down ? 172 : 134; if (!n) return g; const fit = ch => { let b = { k: 0 }; for (let r = 1; r <= n; r++) { const c = Math.ceil(n / r), k = Math.min(top, w / (c * cw), h2 / (r * ch)); if (k > b.k) b = { k, r, c }; } return b; }; let b = fit(212), name = true, ch = 212; if (b.k < .4) { b = fit(160); name = false; ch = 160; } const { k, r, c } = b, H2 = r * ch * k; if (mid) h2 = (h2 + H2) / 2;
    list.forEach((p, i) => { const row = i / c | 0, m = row === r - 1 ? n - c * (r - 1) : c, W2 = m * cw * k, x0 = at === 'middle' ? x + (w - W2) / 2 : at === 'end' ? x + w - W2 : x; g.append(pawn(x0 + (i % c + .5) * cw * k, y + h2 - H2 + row * ch * k + 152 * k, k, p, { ...o, name })); }); g.box = { k, r, y: y + h2 - H2, w: Math.min(n, c) * cw * k, h: H2 }; return g; };
  return { D, s, wide, text, rect, line, clock, O, X, pawn, crowd };
};

// 게임 화면 틀: 위 도구 줄, 그림, 아래 점수와 단추. paint(펜, {W, H, qr, anim}) 가 그림을 그린다
export function frame(app, hub, room, { id, title, paint, sub, buttons, main, quit, gains = () => ({}) }) {
  const screens = [], T = room.scoring === 'team'; let pop = null, tm = null, alt = false, wake, raf, alive = true, busy = 0, later = 0, live = null;
  const qrBox = (s, r, k) => { const q = s.D.querySelector('.hud'); if (!q || q.hidden || q.classList.contains('big')) return { x: 1920, y: 0 }; const b = q.getBoundingClientRect(); return b.top - r.top > r.height * .5 ? { x: 1920, y: 0 } : { x: (b.left - r.left) * k - 24, y: (b.bottom - r.top) * k + 20 }; };
  const one = (s, anim) => { const r = s.svg.getBoundingClientRect(); if (r.width < 20) return; const k = 1920 / r.width, H = Math.max(560, Math.round(r.height * k)); s.svg.setAttribute('viewBox', `0 0 1920 ${H}`); s.svg.replaceChildren(...[paint(s.pen, { W: 1920, H, qr: qrBox(s, r, k), anim })].flat(9).filter(Boolean)); if (room.paused) { const p = s.pen; s.svg.append(p.rect(560, H / 2 - 110, 800, 220, DEEP, { rx: 40 }), p.text(960, H / 2 + 36, t('stopped'), { size: 104, w: 900, fill: '#fff', at: 'middle' })); } s.tick = [...s.svg.querySelectorAll('[data-clock]')]; tick(); };
  // 움직이는 동안 다시 그리면 움직임이 끊기므로 끝난 뒤에 그린다
  const draw = (anim = 0) => { clearTimeout(later); if (!alive) return; if (!anim && performance.now() < busy) { later = setTimeout(() => draw(), busy - performance.now()); return desk(); } if (anim) busy = performance.now() + anim; for (const s of screens) one(s, !!anim); desk(); };
  // 시간: run(ms, 끝났을 때, 저절로 넘어가는 줄 보이기)
  const clock = { run(ms, fn, bar) { tm = { left: ms, all: ms, at: performance.now(), fn, bar }; loop(); barDraw(); }, stop() { tm = null; barDraw(); }, left: () => !tm ? 0 : room.paused ? tm.left : Math.max(0, tm.left - (performance.now() - tm.at)), cut(ms) { if (tm && clock.left() > ms) { tm.left = ms; tm.at = performance.now(); } } };
  const tick = () => { if (tm && !tm.bar) { const n = String(Math.ceil(clock.left() / 1000)); for (const s of screens) for (const e of s.tick || []) if (e.textContent !== n) e.textContent = n; } };
  const loop = () => { cancelAnimationFrame(raf); clearTimeout(loop.t); if (!alive || (!tm && !live)) return; if (live) live(); if (tm && !room.paused) { tick(); if (clock.left() <= 0) { const f = tm.fn; tm = null; barDraw(); f(); if (!tm && !live) return; } } if (document.hidden) loop.t = setTimeout(loop, 250); else raf = requestAnimationFrame(loop); };
  const barDraw = () => { el.bar.hidden = !tm?.bar; if (tm?.bar) { const i = h('i', { style: `--k:${tm.left / tm.all};animation-duration:${tm.left}ms${room.paused ? ';animation-play-state:paused' : ''}` }); el.bar.replaceChildren(i); } };
  const halt = on => { if (tm) { if (on) { tm.left = Math.max(0, tm.left - (performance.now() - tm.at)); } else tm.at = performance.now(); } if (!on) loop(); barDraw(); draw(); };
  const el = { bar: h('div.autobar', { hidden: true }) }, sync = () => { const b = el.pause, p = t(room.paused ? 'resume' : 'pause'); b.replaceChildren(icon(room.paused ? 'M7 5l12 7-12 7z' : 'M8 5v14M16 5v14'), h('span', {}, p)); b.title = p; };
  function desk() {
    el.sub.textContent = (room.practice ? t('practice') + '. ' : '') + sub(); sync(); const G = gains(), R = T ? room.teams : room.board('round').players.filter(p => p.score > 0).slice(0, 5); el.teams.replaceChildren(...R.map(x => h('div.tt', {}, h('span', {}, x.color && h('i.dot', { style: `background:${x.color}` }), x.name), h('b', {}, String(x.score)), G[x.id] > 0 && h('em', {}, '+' + G[x.id])))); el.desk.classList.toggle('many', R.length > 4);
    el.acts.replaceChildren(...buttons().filter(Boolean).map(b => h('button.btn' + (b.go ? '.go' : ''), { disabled: !!b.off, onclick: b.run }, b.label, b.go && h('kbd', {}, 'Enter'))));
  }
  const add = (D, svg) => { const s = { D, svg, pen: pen(D) }; screens.push(s); return s; }, full = async (d = document) => { try { d.fullscreenElement ? await d.exitFullscreen() : await d.documentElement.requestFullscreen(); } catch { } };
  function popup() {
    if (pop) return pop.focus(); const w = open('', 'gotogether-screen', 'popup,width=1280,height=760'); if (!w) return toast(t('noPop')); pop = w; const D = w.document; D.open(); D.write('<!DOCTYPE html><meta charset="utf-8"><title></title><body></body>'); D.close(); D.title = title; D.documentElement.lang = document.documentElement.lang;
    for (const l of document.querySelectorAll('link[rel=stylesheet]:not([media="not all"])')) { const c = D.createElement('link'); c.rel = 'stylesheet'; c.href = l.href; D.head.append(c); } D.body.className = 'trio3'; const svg = D.createElementNS('http://www.w3.org/2000/svg', 'svg'); D.body.append(svg); const s = add(D, svg); s.hud = hub.hud(D); if (s.hud.el) D.body.append(s.hud.el); D.body.ondblclick = () => full(D); D.addEventListener('keydown', keys); w.addEventListener('resize', () => draw()); setTimeout(() => draw(), 400); setTimeout(() => draw(), 1500);
    const iv = setInterval(() => { if (w.closed) { clearInterval(iv); screens.splice(screens.indexOf(s), 1); pop = null; } }, 500); s.iv = iv;
  }
  const toggle = () => room.act(room.paused ? 'resume' : 'pause');
  const keys = e => { if (e.key === 'Alt') { e.preventDefault(); alt = true; el.play.classList.add('alt'); return; } if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]')) return; if (e.target.matches?.('button,a') && e.target.matches(':focus-visible') && /Enter|Space/.test(e.code)) return; const c = { Space: main, Enter: main, NumpadEnter: main, KeyP: toggle, KeyF: () => full(e.target.ownerDocument || document) }[e.code]; if (c) { e.preventDefault(); c(); } }, keyup = () => { if (alt) { alt = false; el.play.classList.remove('alt'); } };
  el.pause = h('button', { onclick: toggle }); const snd = h('button', { title: t('sound'), 'aria-label': t('sound'), 'aria-pressed': String(!sound.quiet), onclick: () => { sound.quiet = !sound.quiet; snd.setAttribute('aria-pressed', String(!sound.quiet)); snd.replaceChildren(icon(sound.quiet ? IC.mute : IC.sound)); } }, icon(sound.quiet ? IC.mute : IC.sound));
  const svg = pen(document).s('svg', { role: 'img', 'aria-label': title }); el.sub = h('small'); el.teams = h('div.tts'); el.acts = h('div.acts');
  el.play = h('div.play', { onpointerup: e => { const b = e.target.closest?.('button'); if (b) setTimeout(() => b.blur()); } }, h('div.tools', {}, h('button', { onclick: quit }, icon(IC.back), h('span', {}, t('quit'))), h('span.nm', {}, h('b', {}, title), ' ', el.sub), h('span.grow'), el.pause, snd, window.top === window && h('button', { title: t('screenH'), onclick: popup }, icon(IC.screen), h('span', {}, t('screen'))), h('button', { title: t('full'), 'aria-label': t('full'), onclick: () => full() }, icon(IC.full))), h('div.st', {}, svg), el.bar, el.desk = h('div.desk', {}, el.teams, el.acts));
  app.className = 'trio playing ' + id; document.body.classList.add('playing'); app.replaceChildren(el.play); document.title = title; add(document, svg);
  const rs = () => draw(), ro = new ResizeObserver(rs), lock = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then(l => { wake = l; }).catch(() => { }); }; ro.observe(svg); lock(); addEventListener('keydown', keys); addEventListener('keyup', keyup); addEventListener('blur', keyup); document.addEventListener('visibilitychange', lock);
  const off = room.on(e => { if (e.type === 'pause' || e.type === 'resume') halt(e.type === 'pause'); else if (e.type === 'score') desk(); else if (e.type === 'people') draw(); });
  return { draw, now() { busy = 0; draw(); }, desk, clock, screens, live(f) { live = f; loop(); }, close() { alive = false; off(); ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(loop.t); clearTimeout(later); removeEventListener('keydown', keys); removeEventListener('keyup', keyup); removeEventListener('blur', keyup); document.removeEventListener('visibilitychange', lock); wake?.release?.().catch(() => { }); for (const s of screens) { clearInterval(s.iv); s.hud?.close(); } pop?.close(); document.body.classList.remove('playing'); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); } };
}

// 마지막 화면: 왼쪽에 이긴 사람들, 오른쪽에 이번 판 순위
export function endView(p, { H, qr }, room, { title, note, people = [] }) {
  const B = room.board('round'), R = (room.scoring === 'team' ? B.teams : B.players).filter(x => x.score > 0).slice(0, 6), x0 = 1000, top = Math.max(qr.y, 120), rh = Math.min(112, (H - top - 40) / Math.max(R.length, 1));
  return [p.rect(0, 0, 1920, H, N), wrap(title, 92, 860, 2).lines.map((l, i) => p.text(70, 150 + i * 104, l, { size: wrap(title, 92, 860, 2).size, w: 900, fill: '#fff' })), note && p.text(72, 320, note, { size: 42, w: 700, fill: '#D5E0F0', max: 860 }), p.crowd(people, 60, 360, 860, H - 400, { ink: '#fff', edge: '#fff', top: 1.9, anim: true }),
  R.length ? R.map((r, i) => { const y = top + i * rh, c = r.rank === 1 ? N : '#fff'; return [p.rect(x0, y, 850, rh - 14, r.rank === 1 ? '#fff' : '#163258', { rx: 20 }), p.text(x0 + 32, y + rh * .6, t(r.tie ? 'tie' : 'rank', { n: r.rank }), { size: 38, w: 800, fill: c, max: 170 }), r.color && p.s('circle', { cx: x0 + 236, cy: y + rh / 2 - 7, r: 16, fill: r.color }), p.text(x0 + 270, y + rh * .62, r.name, { size: 50, w: 900, fill: c, max: 330 }), p.text(x0 + 818, y + rh * .64, t('pts', { p: r.score }), { size: 60, w: 900, fill: c, at: 'end' })]; }) : p.text(x0, top + 60, t('none'), { size: 44, w: 750, fill: '#D5E0F0' })];
}
export const endButtons = (hub, again, setup) => [{ label: t('setup'), run: setup }, { label: t('again'), run: again }, { label: t('board'), go: true, run: hub.done }];

// 준비 화면: 왼쪽은 게임마다 다른 목록, 오른쪽은 설정과 시작
export const seg = (set, k, opts, save) => h('div.sg', { role: 'group' }, opts.map(([v, s]) => h('button', { 'aria-pressed': String(set[k] === v), onclick: e => { set[k] = v; save(); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, s)));
export function prep(app, hub, room, { id, title, sub, rules, left, fields, min = 2, ready = '', start, cont, again }) {
  app.className = 'trio prep ' + id; document.title = title; const top = h('header.top', {}, h('div.who', {}, hub.home(), h('h1', {}, title, ' ', h('small', {}, sub))), hub.langs(again));
  if (room?.mode !== 'qr') { app.replaceChildren(top, h('main.t-need', {}, h('h2', {}, t('need')), h('p', {}, t('needT')), h('a.btn.go', { href: '#' }, t('toHub'))), hub.foot()); return () => { }; }
  const cnt = h('p.cnt', { role: 'status' }), go = h('button.btn.go.xl', { onclick: () => start(false) }, t('start')), tr = h('button.btn', { onclick: () => start(true) }, t('try')), co = cont && h('button.btn.go.xl', { onclick: cont }, t('cont'));
  const upd = () => { const n = room.players.filter(p => p.online).length, bad = typeof ready === 'function' ? ready() : ready; cnt.textContent = n < min ? t('few', { n: min }) : bad || t('people', { n }); go.disabled = tr.disabled = n < min || !!bad; if (co) { co.disabled = n < 1; go.classList.remove('go'); } };
  app.replaceChildren(top, h('main.home', {}, h('section.lst', {}, left), h('section.cfg', {}, h('ol.rules', {}, rules.map(r => h('li', {}, r))), cnt, h('div.row', {}, co, go, tr), h('div.fields', {}, fields.map(([l, c]) => h('div.field', {}, h('h3', {}, l), c))))), hub.foot()); upd(); return room.on(e => { if (e.type === 'people' || e.type === 'link') upd(); });
}
// 직접 넣은 것 목록: form 은 넣는 칸, row 는 한 줄에 보일 것
export function ownList({ title, note, list, row, form, save, draw }) {
  return h('div.own', {}, h('h2', {}, title, list.length > 0 && h('small', {}, String(list.length))), h('p', {}, note), form, list.length > 0 && h('ul', {}, list.map((x, i) => h('li', {}, row(x), h('button', { 'aria-label': t('del'), title: t('del'), onclick: () => { list.splice(i, 1); save(); draw(); } }, icon(IC.x)))).reverse()));
}
export const addText = () => t('add');
// 이 게임을 하던 도중 새로 고쳤을 때 이어 하기
export const keep = id => { const K = `gotogether.${id}.now`; return { save: (room, g) => room.practice || local.save(K, { room: room.id, g }), read: room => { const s = local.read(K, null); return s && room && s.room === room.id ? s.g : null; }, drop: () => local.drop(K) }; };
// 쉬는 사람들 휴대폰에 보일 글
export const tellAll = (room, ids, f) => { const s = new Set(ids); const l = room.players.filter(p => !s.has(p.id)).map(p => [p.id, f(p)]); if (l.length) room.pad.tell(l); };
export const collect = room => { let r = []; const off = room.on(e => { if (e.type === 'all') r = e.values; }); room.pad.close(); off(); return new Map(r.map(v => [v.player, v.value])); };
