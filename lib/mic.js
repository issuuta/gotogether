// 참가자 휴대폰의 마이크. 누르기 전 소리는 이 기기 안에서 1.2초만 머물다 사라지고, 누른 순간의 조각만 만든다
import { SR, resample, frames, loudest, median, shape, apart, pack } from './voice.js';
const PRE = 1200, HOLD = 9000, SAME = .88; // SAME: 이보다 가까우면 같은 말(합성 음성 5가지로 맞춘 값)
export async function openMic() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('none'); const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
  const ctx = new AudioContext(); await ctx.resume(); const src = ctx.createMediaStreamSource(st), R = ctx.sampleRate; let keep = false, parts = [], floor = [], tail = new Float32Array(0), dead = false, tried = null; await ctx.audioWorklet.addModule(new URL('./mic-tap.js', import.meta.url)); const tap = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 1 }), mute = ctx.createGain(); mute.gain.value = 0; src.connect(tap).connect(mute).connect(ctx.destination);
  tap.port.onmessage = e => { const now = performance.now(); parts.push([now, e.data]); const old = now - (keep ? HOLD : PRE); while (parts.length && parts[0][0] < old) parts.shift(); if (!keep) { const j = new Float32Array(tail.length + e.data.length); j.set(tail); j.set(e.data, tail.length); const n = Math.round(R * .05), f = frames(j, R); tail = j.slice(f.length * n); for (const v of f) floor.push(v); if (floor.length > 160) floor.splice(0, floor.length - 160); } };
  st.getAudioTracks()[0].onended = () => { M.lost = true; };
  const take = (a, b) => { const len = 1024 / R * 1000, l = parts.filter(([t]) => t > a && t - len < b), x = new Float32Array(l.length * 1024); l.forEach(([, d], i) => x.set(d, i * 1024)); return x; };
  const wait = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));
  const M = {
    lost: false, mine: null, // 미리 외친 이름 소리 { a, b }
    // 누른 때부터: 1.1초 뒤 크기와 이름 맞음을, 2초 뒤 들려줄 조각을 준다
    async press(at, { measured, clip }) { keep = true; const fl = median(floor); await wait(at + 1150 - performance.now()); if (dead) return; const x = take(at - 350, at + 1100), l = Math.round((loudest(frames(x, R)) - fl) * 10) / 10; let n = null; if (M.mine) { const s = shape(resample(x, R, SR), true); n = l > 6 && Math.min(apart(M.mine.a, s), apart(M.mine.b, s)) <= SAME; } measured({ l: Math.max(0, Math.min(90, l)), n }); await wait(at + 2000 - performance.now()); if (dead) return; clip(pack(take(at - 500, at + 1950), R)); keep = false; },
    // 이름을 두 번 외쳐 담기(소리 모양 숫자만 이 기기에 남긴다). 두 번이 서로 비슷해야 쓴다
    async learn(ms = 1900) { keep = true; const at = performance.now(); await wait(ms + 100); const x = resample(take(at, at + ms), R, SR); keep = false; if (!tried) { tried = x; return shape(x) ? 'again' : (tried = null, 'quiet'); } const a = shape(tried), b = shape(x), ok = a && b && Math.min(apart(a, shape(x, true)), apart(b, shape(tried, true))) <= SAME; tried = null; if (ok) M.mine = { a, b }; return ok ? 'ok' : b ? 'differ' : 'quiet'; },
    level() { const l = parts.at(-1); return l ? Math.max(0, Math.min(1, (loudest(frames(l[1], R, 5)) + 60) / 50)) : 0; },
    close() { dead = true; st.getTracks().forEach(t => t.stop()); ctx.close().catch(() => { }); parts = []; },
  }; return M;
}
