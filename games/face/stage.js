// 얼굴을 덮은 흰 종이. 부위를 열 때마다 구멍이 하나씩 뚫린다. 큰 화면 창에서도 같은 것을 쓴다.
import { url } from './store.js';
const NS = 'http://www.w3.org/2000/svg';
export const headOf = parts => { const g = k => parts.find(p => p.k === k), a = g('eye1'), b = g('eye2'), m = g('mouth'), e = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, vx = m.x - e.x, vy = m.y - e.y, d = Math.hypot(a.x - b.x, a.y - b.y), v = Math.max(Math.hypot(vx, vy), d * .55), ry = 1.45 * v, rx = Math.max(1.1 * d, .7 * ry); return { x: e.x + .3 * vx, y: e.y + .3 * vy, rx, ry, a: Math.atan2(vy, vx) * 180 / Math.PI - 90 }; };
// 구멍끼리 붙지 않게: 가까우면 먼저 줄이고(72%까지), 그래도 모자라면 서로 밀어낸다
export function spread(parts, size) {
  const c = parts.map(p => ({ k: p.k, x: p.x, y: p.y, r: p.r * size, f: 1 })), each = fn => { for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) fn(c[i], c[j], Math.hypot(c[i].x - c[j].x, c[i].y - c[j].y)); };
  each((a, b, d) => { const f = d / ((a.r + b.r) * 1.12); a.f = Math.min(a.f, f); b.f = Math.min(b.f, f); }); const e = c.filter(q => /^eye/.test(q.k)), m = Math.min(...e.map(q => q.f)); for (const q of e) q.f = m; /* 두 눈은 같은 크기로 */ for (const q of c) q.r *= Math.max(.72, q.f);
  for (let n = 0; n < 30; n++) each((a, b, d) => { const need = (a.r + b.r) * 1.1; if (d >= need) return; const m = (need - d) / 2, ux = d ? (b.x - a.x) / d : 0, uy = d ? (b.y - a.y) / d : 1; a.x -= ux * m; a.y -= uy * m; b.x += ux * m; b.y += uy * m; });
  return c;
}
export class Stage {
  constructor(box, { onlid } = {}) {
    const D = this.D = box.ownerDocument; this.box = box; this.onlid = onlid; this.W = D.defaultView;
    box.classList.add('stage'); this.img = D.createElement('img'); this.img.alt = ''; this.svg = D.createElementNS(NS, 'svg'); this.svg.classList.add('cover'); this.fx = D.createElement('div'); this.fx.className = 'fx'; this.ans = D.createElement('div'); this.ans.className = 'answer'; box.append(this.img, this.svg, this.fx, this.ans);
    if (onlid) box.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !e.movementX && !e.movementY) return; box.classList.add('aim'); clearTimeout(this.at); this.at = setTimeout(() => box.classList.remove('aim'), 1500); }); // 점선은 마우스를 움직일 때만 잠깐
    this.ro = new this.W.ResizeObserver(() => this.draw()); this.ro.observe(box); this.r = {};
  }
  el(n, a, p = this.svg) { const e = this.D.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; }
  // s: { key, photo, opened:[], shown, size, name, points, team }
  set(s) {
    const was = this.s; this.s = s; const fresh = was?.key !== s.key;
    if (fresh) { this.r = {}; cancelAnimationFrame(this.af); this.img.style.visibility = 'hidden'; this.img.style.transition = 'none'; this.img.src = url(s.photo); this.fx.replaceChildren(); }
    this.draw(); this.img.style.visibility = ''; if (fresh) { this.img.getBoundingClientRect(); this.img.style.transition = ''; }
    for (const p of s.photo.parts) { const on = s.opened.includes(p.k), now = this.r[p.k] ?? 0; if (fresh && on) this.r[p.k] = 1; else if (on && !now) this.pop(p.k); else if (!on && now) this.r[p.k] = 0; }
    this.draw(); if (s.shown && !fresh && !was.shown && s.points) this.party();
  }
  pop(k) { const t0 = this.W.performance.now(), calm = this.W.matchMedia('(prefers-reduced-motion:reduce)').matches; this.r[k] = .01; const step = () => { if (this.s.opened.includes(k)) { const t = calm ? 1 : Math.min(1, (this.W.performance.now() - t0) / 420), c = 1.9; this.r[k] = Math.max(.01, 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2); this.holes(); if (t < 1) this.W.requestAnimationFrame(step); } }; step(); }
  draw() {
    const s = this.s, W = this.box.clientWidth, H = this.box.clientHeight; if (!s || !W || !H) return; const p = s.photo, e = headOf(p.parts), pad = 1.06, bw = 2 * e.rx * pad, bh = 2 * e.ry * pad, k = Math.min(W / bw, H / bh); this.k = k; this.ox = W / 2 - e.x * k; this.oy = H / 2 - e.y * k;
    const f = Math.min(W / p.w, H / p.h), [K, X, Y] = s.shown ? [f, (W - p.w * f) / 2, (H - p.h * f) / 2] : [k, this.ox, this.oy]; this.img.style.width = p.w + 'px'; this.img.style.height = p.h + 'px'; this.img.style.transform = `translate(${X}px,${Y}px) scale(${K})`;
    this.svg.setAttribute('viewBox', `-40 -40 ${W + 80} ${H + 80}`); this.svg.replaceChildren(); this.svg.classList.toggle('off', !!s.shown);
    const id = 'm' + (this.id ??= Math.random().toString(36).slice(2)), all = { x: -40, y: -40, width: W + 80, height: H + 80 }, m = this.el('mask', { id, maskUnits: 'userSpaceOnUse', ...all }); const d = Math.max(2, Math.min(W, H) * .009), sh = this.el('filter', { id: id + 's', x: 0, y: 0, width: 1, height: 1, 'color-interpolation-filters': 'sRGB' }); this.el('rect', { ...all, fill: '#fff' }, m);
    for (const a of [{ dx: 0, dy: 0, stdDeviation: 1, 'flood-color': '#0E2340', 'flood-opacity': .6 }, { dx: d * .35, dy: d * .8, stdDeviation: d, 'flood-color': '#081222', 'flood-opacity': .55 }]) this.el('feDropShadow', a, sh);
    const under = this.el('g', {}); this.el('rect', { ...all, fill: '#fff', mask: `url(#${id})` });
    this.h = {}; for (const q of spread(p.parts, s.size)) { const at = { cx: this.ox + q.x * k, cy: this.oy + q.y * k }, r = q.r * k; const R = r * 1.25 + d * 3, clip = this.el('clipPath', { id: id + q.k }), g = this.el('g', { 'clip-path': `url(#${id + q.k})` }, under); this.el('rect', { x: at.cx - R, y: at.cy - R, width: 2 * R, height: 2 * R, fill: '#fff', mask: `url(#${id})` }, this.el('g', { filter: `url(#${id}s)` }, g)); // 종이 그림자는 구멍 둘레만 그린다(화면 전체에 걸면 느린 PC에서 끊긴다)
      this.h[q.k] = { r, g, cut: this.el('circle', { ...at, r: 0, fill: '#000' }, m), clip: this.el('circle', { ...at, r: 0 }, clip) }; if (this.onlid) { const lid = this.h[q.k].lid = this.el('circle', { ...at, r, class: 'lid' }); lid.addEventListener('click', () => this.onlid(q.k)); } }
    this.holes();
    this.ans.classList.toggle('on', !!s.shown); if (s.shown) { const b = this.D.createElement('b'), i = this.D.createElement('span'); b.textContent = s.name; i.textContent = s.say; this.ans.replaceChildren(b, i); }
  }
  holes() { for (const k in this.h) { const { r, cut, clip, g, lid } = this.h[k], n = this.r[k] || 0; cut.setAttribute('r', r * n); clip.setAttribute('r', r * n); g.style.display = n ? '' : 'none'; if (lid) lid.style.display = n ? 'none' : ''; } }
  // 이름표를 위(up)나 아래에 놓았을 때 열린 구멍을 가리는 넓이
  cover(e, up) { const was = e.classList.contains('up'); e.classList.toggle('up', up); const b = this.box.getBoundingClientRect(), q = e.getBoundingClientRect(); e.classList.toggle('up', was); let n = 0; for (const k of this.s.opened) { const c = this.h[k]?.cut; if (!c) continue; const r = this.h[k].r, x = +c.getAttribute('cx') + b.left, y = +c.getAttribute('cy') + b.top; n += Math.max(0, Math.min(q.right, x + r) - Math.max(q.left, x - r)) * Math.max(0, Math.min(q.bottom, y + r) - Math.max(q.top, y - r)); } return n; }
  party() { if (this.W.matchMedia('(prefers-reduced-motion:reduce)').matches) return; const C = ['#FFC21A', '#1FC45A', '#F2554A', '#35A7FF', '#0E2340']; for (let i = 0; i < 70; i++) { const e = this.D.createElement('i'); e.style.cssText = `left:${Math.random() * 100}%;background:${C[i % 5]};--x:${(Math.random() - .5) * 30}vw;--r:${Math.random() * 900 - 450}deg;animation-delay:${Math.random() * .5}s;animation-duration:${1.8 + Math.random() * 1.4}s;border-radius:${i % 3 ? 2 : 99}px`; this.fx.append(e); } setTimeout(() => this.fx.replaceChildren(), 4200); }
  close() { this.ro.disconnect(); }
}
