// 문제 고르기: 주제마다 고르게, 지난번에 낸 것은 뒤로 미룬다
import { PACKS } from './packs.js'; import { cells, chosung, clean } from './hangul.js';
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const good = a => cells(a).filter(x => x.hide).length >= 2; // 내 문제는 한글 두 글자부터
export const flat = s => chosung(s).replace(/[^ㄱ-ㅎ0-9A-Za-z]/g, '');
// o: { topics: [id], num, order: 'mix'|'by', mineUse: 'first'|'mix'|'off' }, mine: [{ a, h1, h2 }], used: [낸 답]
export function choose(o, mine = [], used = []) {
  const my = o.mineUse === 'off' ? [] : mine.filter(m => good(m.a)).map(m => ({ a: clean(m.a), hints: [m.h1, m.h2].map(clean).filter(Boolean), topic: null })), old = new Map(used.map((a, i) => [a, i + 1]));
  const pool = PACKS.filter(p => o.topics.includes(p.id)).map(p => shuffle(p.list).sort((x, y) => (old.get(x.a) || 0) - (old.get(y.a) || 0)).map(q => ({ ...q, topic: p.id }))), want = Math.max(0, o.num - my.length), got = pool.map(() => []); let n = 0;
  const seen = new Set(my.map(q => q.a)); while (n < want && pool.some(l => l.length)) for (let i = 0; i < pool.length && n < want; i++) { let q; while ((q = pool[i].shift()) && seen.has(q.a)); if (q) { got[i].push(q); n++; } }
  const rest = o.order === 'by' ? got.flat() : shuffle(got.flat()); return o.mineUse === 'mix' ? o.order === 'by' ? [...rest, ...shuffle(my)] : shuffle([...my, ...rest]) : [...my, ...rest];
}
