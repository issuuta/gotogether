// 이름판: 이름을 칸에 나눠 놓고 글자를 들어가는 만큼 크게 잡는다. 불이 꺼지고, 적게 남으면 다시 모여 커진다
const wide = c => /[\u1100-\u11ff\u3040-\u30ff\u3130-\u318f\u3400-\u9fff\uac00-\ud7af\uff00-\uff60]/.test(c) ? .9 : /[A-Z0-9MWmw@]/.test(c) ? .68 : c === ' ' ? .26 : .56;
export const em = s => [...s].reduce((a, c) => a + wide(c), 0); // 글자 크기를 1로 봤을 때 이름의 너비
// n칸을 w x h 에 놓을 때 글자가 가장 커지는 칸 수. long 은 이름 너비(열에 아홉이 들어가는 값)
export function fit(n, w, h, long, gapK = 1) {
  let best = { f: 0 };
  for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), gap = Math.max(2, Math.min(18, w / c * .06)) * gapK, cw = (w - gap * (c - 1)) / c, ch = (h - gap * (r - 1)) / r; if (cw <= 0) break; const f = Math.min(cw / (long + .5), ch / 1.3, h * .3); if (f > best.f + .01) best = { f, c, r, gap, cw, ch }; }
  return best;
}
// 몇 명씩 남기며 줄일지: 절반씩, 16명 아래면 6명까지, 그다음 한 명씩
export function waves(n, k) { const l = []; for (let x = n; x > k;) { x = Math.max(k, x > 16 ? Math.ceil(x / 2) : x > 6 ? 6 : k); l.push(x); } return l; }
export class Wall {
  #box; #cells = new Map(); #calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  constructor(box) { this.#box = box; }
  set(people, move = false) { // people: 지금 보일 사람. 이미 있던 칸은 자리와 크기를 옮긴다
    const W = this.#box.clientWidth, H = this.#box.clientHeight; if (!W || !H) return; const keep = new Set(people.map(p => p.id)); for (const [id, c] of this.#cells) if (!keep.has(id)) { c.e.remove(); this.#cells.delete(id); }
    if (!people.length) return; const ws = people.map(p => em(p.name)).sort((a, b) => a - b), long = Math.max(1.6, ws[Math.min(ws.length - 1, Math.floor(ws.length * .9))]), g = fit(people.length, W, H, Math.min(long, 7)), x0 = (W - (g.cw + g.gap) * Math.min(g.c, people.length) + g.gap) / 2; this.size = g.f;
    people.forEach((p, i) => {
      let c = this.#cells.get(p.id); const was = c && move && !this.#calm ? c.at : null; if (!c) { const e = document.createElement('div'); e.className = 'rf-tile'; c = { e }; this.#cells.set(p.id, c); this.#box.append(e); }
      const at = { x: x0 + i % g.c * (g.cw + g.gap), y: Math.floor(i / g.c) * (g.ch + g.gap), w: g.cw, h: g.ch }, own = em(p.name); c.at = at; c.e.textContent = p.name; c.e.classList.remove('off');
      c.e.style.cssText = `left:${at.x.toFixed(1)}px;top:${at.y.toFixed(1)}px;width:${at.w.toFixed(1)}px;height:${at.h.toFixed(1)}px;font-size:${Math.min(g.f, g.cw / (own + .3)).toFixed(1)}px;--c:${p.color || '#FFC21A'}`;
      if (was) c.e.animate?.([{ transform: `translate(${was.x - at.x}px,${was.y - at.y}px) scale(${was.w / at.w},${was.h / at.h})` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)' });
    });
  }
  off(id) { this.#cells.get(id)?.e.classList.add('off'); }
}
