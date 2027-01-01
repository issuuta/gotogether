// 가상 휴대폰용 연결: 서버 없이 이 화면 안에서만 말을 주고받는다
export function demoLink() {
  const phones = new Map(); let host = () => { }, open = true; const copy = x => JSON.parse(JSON.stringify(x)), later = f => setTimeout(f, 12), now = () => performance.timeOrigin + performance.now();
  return {
    up: true, now, on(f) { host = f; later(() => f({ up: true, pids: [...phones.keys()] })); }, send(l) { for (const [pid, m] of l) { const c = copy(m); later(() => phones.get(pid)?.({ m: c })); } }, close(end) { open = false; if (end) for (const f of phones.values()) later(() => f({ gone: 'end' })); },
    phone(pid) { let f = () => { }; return { now, up: true, on(g) { f = g; phones.set(pid, g); later(() => { g({ up: true }); host({ from: pid, m: { t: 'hi' } }); }); }, send(m) { if (open) { const c = copy(m); later(() => host({ from: pid, m: c })); } }, close() { phones.delete(pid); later(() => host({ leave: pid })); } }; },
  };
}
// 가상 휴대폰의 가짜 마이크: 오래 누를수록 크게 외친 것으로 치고, 0.4초 넘게 누르면 이름도 맞은 것으로 본다. 진짜 마이크는 켜지 않는다
let nth = 0; export const demoMic = async () => { const hz = 150 + 45 * (nth++ % 5), wait = ms => new Promise(r => setTimeout(r, ms));
  const M = { lost: false, mine: null, level: () => .15 + Math.random() * .1, learn: async () => { await wait(700); if (M.k) { M.mine = {}; return 'ok'; } M.k = true; return 'again'; }, close() { },
    async press(at, { measured, clip }) { let up = 0; addEventListener('pointerup', () => { up = performance.now(); }, { once: true, capture: true }); await wait(1150); const held = Math.max(0, Math.min(1100, (up || performance.now()) - at)); measured({ l: Math.round(10 + held / 30), n: M.mine ? held > 400 : null }); await wait(800); const { pack } = await import('./voice.js'), R = 8000, x = new Float32Array(R * 1.2); let f = 0; for (let i = 0; i < x.length; i++) { const t = i / R; f += (hz * (1 + .25 * Math.sin(t * 5))) / R; x[i] = ((f % 1) * 2 - 1) * Math.sin(Math.PI * t / 1.2) * (.3 + held / 1600) * (.6 + .4 * Math.sin(t * 22)); } clip(pack(x, R)); } }; return M; };
// 가상 MC의 마이크: 목소리 대신 작은 시험음을 낸다
export const demoSpeak = async () => { const c = new AudioContext(); await c.resume(); const d = c.createMediaStreamDestination(), g = c.createGain(), o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(); g.gain.value = 0; o.type = 'triangle'; o.frequency.value = 330; l.frequency.value = 3; lg.gain.value = 110; l.connect(lg).connect(o.frequency); const a = c.createOscillator(), ag = c.createGain(); a.frequency.value = 2; ag.gain.value = .12; a.connect(ag).connect(g.gain); o.connect(g).connect(d); o.start(); l.start(); a.start(); const t = d.stream.getAudioTracks()[0], s = t.stop.bind(t); t.stop = () => { s(); c.close().catch(() => { }); }; return d.stream; };
