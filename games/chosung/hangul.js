// 답에서 초성을 뽑고, 문제 하나를 칸으로 나누고, 힌트 순서를 정한다. 화면과 시험이 같은 것을 쓴다.
const CH = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const syl = c => { const n = c.codePointAt(0) - 0xAC00; return n >= 0 && n < 11172 ? n : -1; };
export const cho = c => { const n = syl(c); return n < 0 ? c : CH[n / 588 | 0]; };
export const clean = s => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
export const chosung = s => [...clean(s)].map(cho).join('');
// 칸: { c: 다 보이는 글자, h: 초성, w: 몇 번째 낱말 }. 숫자, 영어, 문장부호는 처음부터 보인다.
export const cells = s => clean(s).split(' ').flatMap((word, w) => [...word].map(c => ({ c, h: cho(c), w, hide: syl(c) >= 0 })));
export const TOP = 50, STEP = 10, worth = step => TOP - STEP * step;
// 힌트 순서: 글 힌트를 먼저 모두 쓰고, 그다음 글자를 뒤에서부터 연다. 낱말이 셋 이상이면 낱말 하나씩 연다.
// 글자를 다 열면 답이 되므로 한 칸(한 낱말)은 늘 남긴다. 초성만 볼 때가 50점, 힌트 하나에 10점씩 줄어 최소 10점.
export function steps(q) {
  const C = cells(q.a), by = new Set(C.map(x => x.w)).size >= 3 ? 'w' : 'i', units = [];
  C.forEach((x, i) => { if (!x.hide) return; const k = by === 'w' ? x.w : i, u = units.find(u => u.k === k); u ? u.at.push(i) : units.push({ k, at: [i] }); });
  const say = (q.hints || []).map(clean).filter(Boolean).slice(0, 2).map(text => ({ kind: 'say', text }));
  return [...say, ...units.slice(1).reverse().map(u => ({ kind: 'open', at: u.at }))].slice(0, (TOP - STEP) / STEP);
}
