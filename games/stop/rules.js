// 초감각 규칙: 화면과 상관없는 셈만 둔다. 시간은 1/1000초, 견주는 것은 화면에 보이는 1/100초
export const POINTS = [50, 30, 10], LATE = 5000, LOW = 100, HIGH = 6000; // LATE: 목표에서 이만큼 지나면 기록 없음. LOW, HIGH: 직접 넣는 목표(1/100초)
export const cs = ms => Math.round(ms / 10), sec = c => (c / 100).toFixed(2);
export const draw = (rnd = Math.random) => 500 + Math.floor(rnd() * 800); // 5.00초부터 12.99초까지
// 숫자를 언제 가릴지(ms). null 이면 안 가린다. 목표가 짧으면 절반에서 가린다
export const hideAt = (how, target) => how === 'off' ? null : how === 'all' ? 0 : target >= 450 ? 3000 : Math.round(target / 20) * 100;
export const parse = s => { const n = Math.round(parseFloat(String(s).replace(',', '.')) * 100); return n >= LOW && n <= HIGH ? n : null; };
// 기록 하나: { id, team, ms } → 가까운 순서. ms 가 null 이거나 너무 늦으면 기록 없음
export function rank(list, target) {
  const ok = x => Number.isFinite(x.ms) && x.ms <= target * 10 + LATE, a = list.map(x => { const c = ok(x) ? cs(x.ms) : null; return { ...x, c, d: c === null ? null : c - target }; });
  const good = a.filter(x => x.d !== null).sort((x, y) => Math.abs(x.d) - Math.abs(y.d)), none = a.filter(x => x.d === null);
  return [...good.map(x => ({ ...x, rank: 1 + good.filter(y => Math.abs(y.d) < Math.abs(x.d)).length })), ...none.map(x => ({ ...x, rank: null }))];
}
// 점수: 개인전은 순위대로, 팀전은 팀에서 가장 가까운 기록끼리 견준다. 돌려주는 것은 room.score 에 그대로 넣을 것들
export function award(ranked, byTeam) {
  const good = ranked.filter(x => x.rank); if (!byTeam) return good.filter(x => POINTS[x.rank - 1]).map(x => ({ player: x.id, points: POINTS[x.rank - 1] }));
  const best = new Map(); for (const x of good) if (x.team != null && !best.has(x.team)) best.set(x.team, Math.abs(x.d)); const out = [];
  for (const [team, d] of best) { const p = POINTS[[...best.values()].filter(y => y < d).length]; if (!p) continue; out.push({ team, points: p }); for (const x of good) if (x.team === team && x.id != null && Math.abs(x.d) === d) out.push({ player: x.id, points: p, alone: true }); } // 팀에서 같은 기록이 둘이면 둘 다 개인 점수를 받고 팀은 한 번만
  return out;
}
