// 큰 화면의 글자판. 초성 칸을 화면에 꼭 맞게 놓고, 힌트와 글자를 하나씩 연다.
import { cells, steps } from './hangul.js';
const wide = x => x.hide || /[0-9A-Z]/.test(x.c) ? 1 : .42, GAP = .46, LINE = 1.16;
// 낱말을 1~5줄로 나눠 보고 글자가 가장 커지는 쪽을 고른다. 낱말 가운데는 끊지 않는다.
export function fit(C, W, H, cap) {
  const words = []; for (const x of C) (words[x.w] ??= []).push(x); const len = words.map(w => w.reduce((n, x) => n + wide(x), 0)), span = (a, b) => len.slice(a, b).reduce((n, v) => n + v, 0) + GAP * (b - a - 1); let best = { u: 0 };
  for (let L = 1; L <= Math.min(5, words.length); L++) {
    const memo = {}, cut = (a, k) => memo[a + ',' + k] ??= k === 1 ? { m: span(a, words.length), at: [] } : Array.from({ length: words.length - a - k + 1 }, (_, i) => a + 1 + i).map(b => { const r = cut(b, k - 1); return { m: Math.max(span(a, b), r.m), at: [b, ...r.at] }; }).reduce((p, q) => q.m < p.m ? q : p);
    const r = cut(0, L), u = Math.min(cap, W / r.m, H / (L * LINE)); if (u > best.u * 1.04) best = { u, at: [0, ...r.at, words.length] };
  }
  return { u: best.u, lines: best.at.slice(1).map((b, i) => words.slice(best.at[i], b)) };
}
export class Board {
  constructor(box) { this.box = box; this.D = box.ownerDocument; box.classList.add('cho'); this.word = this.mk('div', 'word'); this.hints = this.mk('ol', 'hints'); box.append(this.word, this.hints); this.ro = new this.D.defaultView.ResizeObserver(() => { if (this.s) this.draw(); }); this.ro.observe(box); }
  mk(t, c, s) { const e = this.D.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; }
  // s: { key: 문제 표시, q: {a, hints}, step: 연 힌트 수, shown: 정답 공개 }
  set(s) { const was = this.s?.key === s.key ? this.on : null, h0 = was ? this.say : 99; this.s = s; this.draw(was, h0); }
  draw(was = null, h0 = 99) { // was: 방금 전까지 열려 있던 칸. 새로 열린 칸만 뒤집는다
    const { q, step = 0, shown } = this.s, C = cells(q.a), used = steps(q).slice(0, step), open = new Set(used.flatMap(x => x.at || [])), say = used.filter(x => x.kind === 'say'), on = new Set(C.map((x, i) => x.hide && (shown || open.has(i)) ? i : -1).filter(i => i >= 0)); this.on = on; this.say = say.length;
    this.hints.replaceChildren(...say.map((x, i) => this.mk('li', i >= h0 ? 'new' : '', x.text))); this.box.classList.toggle('long', [...q.a].length > 8);
    const r = this.word.getBoundingClientRect(); if (!r.width || !r.height) return; const { u, lines } = fit(C, r.width, r.height, Math.min(r.height * .8, r.width * .26)); this.word.style.fontSize = u + 'px'; let k = 0;
    // 칸에는 노랑, 하늘, 빨강을 쓰지 않는다(고투게더에서 그 색은 팀을 뜻한다)
    this.word.replaceChildren(...lines.map(l => { const row = this.mk('div', 'line'); row.append(...l.map(w => { const e = this.mk('span', 'w'); e.append(...w.map(x => { const n = C.indexOf(x), up = on.has(n), c = this.mk('b', x.hide ? (up ? 'k on' : 'k') + (open.has(n) ? ' early' : '') : 'plain' + (wide(x) < 1 ? ' thin' : '')); if (up && was && !was.has(n)) { c.classList.add('flip'); c.style.animationDelay = Math.min(k++ * 60, 700) + 'ms'; } c.append(this.mk('span', '', x.hide && !up ? x.h : x.c)); return c; })); return e; })); return row; }));
  }
  no() { const b = this.box; b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  close() { this.ro.disconnect(); }
}
