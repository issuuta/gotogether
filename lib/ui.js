// 모든 게임이 함께 쓰는 것: 언어, 화면 만들기, 확인 창, 소리
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const drop = k => { try { localStorage.removeItem(k); } catch { } };
export const local = { save, read, drop };

let lang = read('gotogether.lang', /^ko/i.test(navigator.language) ? 'ko' : 'en');
export const getLang = () => lang;
export const setLang = l => { lang = l; save('gotogether.lang', l); document.documentElement.lang = l; };
document.documentElement.lang = lang;
// 낱말 묶음 { 열쇠: [한국어, 영어] } 을 받아 고른 언어로 돌려주는 함수를 만든다
export const words = W => (k, o = {}) => { const s = W[k]?.[lang === 'ko' ? 0 : 1] ?? k; return s.replace(/\{(\w+)\}/g, (_, n) => o[n] ?? ''); };

// h('button.big', {onclick}, '글', 아이) : 글은 늘 글자로만 들어간다
export function h(tag, props = {}, ...kids) {
  const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' ');
  for (const [k, v] of Object.entries(props || {})) if (v == null || v === false) continue; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && k !== 'form') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e;
}
export const icon = (d, box = 24) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', `0 0 ${box} ${box}`); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); s.append(p); return s; };
export const IC = {
  back: 'M14.5 5 7.5 12l7 7', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', screen: 'M3 4h18v12H3zM8 20h8M12 16v4', sound: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12', mute: 'M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5',
  undo: 'M9 7 4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2', x: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', edit: 'M4 20h4L19 9l-4-4L4 16z', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', next: 'M5 12h13M13 6l6 6-6 6',
};
export const tip = s => h('span.tip', { tabIndex: 0, role: 'note', 'aria-label': s }, '?', h('span', {}, s));

export function ask({ title, text, yes, no, danger }) {
  return new Promise(ok => { const d = h('dialog.ask', {}, h('h2', {}, title), text && h('p', {}, text), h('div.row', {}, h('button.btn', { onclick: () => d.close('') }, no), h('button.btn' + (danger ? '.red' : '.go'), { onclick: () => d.close('y') }, yes))); d.onclose = () => { d.remove(); ok(d.returnValue === 'y'); }; document.body.append(d); d.showModal(); });
}
let toastT; export function toast(s, act, run, ms) { document.querySelector('.toast')?.remove(); clearTimeout(toastT); const e = h('div.toast', { role: 'status' }, h('span', {}, s), act && h('button', { onclick: () => { e.remove(); run(); } }, act)); document.body.append(e); toastT = setTimeout(() => e.remove(), ms || (act ? 8000 : 4000)); }

// 소리는 파일 없이 그때그때 만든다
let ac; let quiet = read('gotogether.quiet', false);
let low = 1; export const sound = { duck(on) { low = on ? .25 : 1; }, get quiet() { return quiet; }, set quiet(v) { quiet = v; save('gotogether.quiet', v); },
  play(n) { if (quiet) return; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const T = ac.currentTime + .01, note = (f, t, d, type = 'triangle', g = .22, to) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, T + t); if (to) o.frequency.exponentialRampToValueAtTime(to, T + t + d); a.gain.setValueAtTime(0, T + t); a.gain.linearRampToValueAtTime(g * low, T + t + .012); a.gain.exponentialRampToValueAtTime(.001, T + t + d); o.connect(a).connect(ac.destination); o.start(T + t); o.stop(T + t + d + .05); };
    ({ buzz() { note(660, 0, .12, 'square', .16); note(990, .1, .34, 'square', .16); }, open() { note(240, 0, .16, 'sine', .4, 760); note(1180, .1, .22, 'triangle', .12); }, wrong() { note(170, 0, .2, 'sawtooth', .14); note(140, .22, .38, 'sawtooth', .14); }, right() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * .09, .34)); note(1319, .38, .7, 'triangle', .16); }, show() { note(392, 0, .3); note(523, .14, .5); }, end() { [523, 523, 523, 698, 880, 1047].forEach((f, i) => note(f, [0, .13, .26, .42, .58, .74][i], i > 4 ? .9 : .28)); } })[n]?.(); } catch { } } };
