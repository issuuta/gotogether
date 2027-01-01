// 이번 판에 낼 곡 고르기. 같은 영상의 곡을 이어 붙여 광고가 나올 자리(영상이 바뀔 때)를 줄이고, 최근에 낸 곡은 뒤로 미룬다.
export const key = s => s.id + ':' + s.at;
export const shuffle = (a, rnd = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// lists: 고른 장르마다 곡 배열, n: 문제 수, used: 최근에 낸 곡 열쇠(오래된 것이 앞). 제목이 같은 곡은 한 번만 낸다
export function pick(lists, n, used = [], rnd = Math.random) {
  const out = [], names = new Set(), old = new Map(used.map((k, i) => [k, i])), take = s => { const t = s.title.toLowerCase().replace(/\s/g, ''); if (names.has(t) || out.includes(s)) return false; names.add(t); out.push(s); return true; };
  const all = shuffle(lists.filter(l => l.length), rnd); all.forEach((list, gi) => {
    let want = Math.ceil((n - out.length) / (all.length - gi)), by = new Map(); for (const s of shuffle(list, rnd)) (by.get(s.id) || by.set(s.id, []).get(s.id)).push(s);
    // 아직 안 낸 곡이 많이 남은 영상부터. 한 영상에서 열 곡까지
    const fresh = l => l.filter(s => !old.has(key(s))), vids = shuffle([...by.values()], rnd).sort((a, b) => (fresh(b).length > 0) - (fresh(a).length > 0)); let per = Math.max(10, Math.ceil(want / vids.length));
    for (const pass of [0, 1, 2]) for (const l of vids) { let k = 0; for (const s of pass === 0 ? fresh(l) : [...l].sort((a, b) => (old.get(key(a)) ?? -1) - (old.get(key(b)) ?? -1))) { if (want <= 0 || (pass < 2 && k >= per)) break; if (take(s)) { k++; want--; } } }
  });
  for (const s of shuffle(lists.flat(), rnd)) { if (out.length >= n) break; take(s); }
  const groups = new Map(); for (const s of out) (groups.get(s.id) || groups.set(s.id, []).get(s.id)).push(s); return shuffle([...groups.values()], rnd).flatMap(g => shuffle(g, rnd));
}
