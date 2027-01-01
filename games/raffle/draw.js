// 경품 추첨의 뽑기. 브라우저의 안전한 난수만 쓰고, 누가 뽑힐지 밖에서 정해 넣는 자리는 없다.
// 단추를 누른 순간 draw()가 한 번 정하고, 화면 연출은 그 결과를 보여 주기만 한다.
const buf = new Uint32Array(1);
// 0부터 n-1까지 치우침 없이 하나. 나머지 계산에서 앞 숫자가 더 자주 나오지 않게, 남는 끝부분은 버리고 다시 뽑는다.
export function below(n) {
  if (!Number.isSafeInteger(n) || n < 1 || n > 2 ** 32) throw RangeError('n');
  const top = 2 ** 32 - 2 ** 32 % n;
  do crypto.getRandomValues(buf); while (buf[0] >= top);
  return buf[0] % n;
}
// 추첨권 수. 모두 같게는 1장, 점수만큼은 1장에 10점마다 1장을 더한다 (점수가 없어도 1장)
export const tickets = (p, by) => by === 'score' ? 1 + Math.floor(Math.max(0, p.score || 0) / 10) : 1;
// people에서 count명. out은 뺄 사람의 id (이미 당첨, 자리에 없음)
export function draw(people, count, { by = 'same', out = new Set() } = {}) {
  const pool = people.filter(p => !out.has(p.id)), won = [];
  while (won.length < count && pool.length) {
    let at = below(pool.reduce((s, p) => s + tickets(p, by), 0)), i = 0;
    while ((at -= tickets(pool[i], by)) >= 0) i++;
    won.push(pool.splice(i, 1)[0]);
  }
  for (let i = pool.length - 1; i > 0; i--) { const j = below(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return { won, rest: pool }; // rest: 불이 꺼지는 순서. 당첨과 상관없다
}
