// MC 휴대폰을 마이크로: 휴대폰 목소리를 큰 화면 스피커로 낸다. 먼저 두 기기를 곧바로 잇고(WebRTC), 4초 안에 안 되면 방 서버를 거친다. 소리는 어디에도 저장하지 않는다
import { resample } from './voice.js'; import { RELAY } from './config.js';
const ICE = () => RELAY ? [{ urls: 'stun:stun.cloudflare.com:3478' }] : [], RATE = 16000, FR = 960; // 960 = 0.06초
const gathered = pc => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 1500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
const enc = y => { let s = ''; for (const v of y) { let p = Math.max(-1, Math.min(1, v)) * 32635 | 0, g = 0; if (p < 0) { p = -p; g = 128; } p += 132; let e = 7; for (let k = 16384; e > 0 && !(p & k); k >>= 1) e--; s += String.fromCharCode(~(g | e << 4 | p >> e + 3 & 15) & 255); } return btoa(s); };
const dec = t => { const s = atob(t), y = new Float32Array(s.length); for (let i = 0; i < s.length; i++) { const u = ~s.charCodeAt(i) & 255, v = ((u & 15) << 3) + 132 << (u >> 4 & 7); y[i] = (u & 128 ? 132 - v : v - 132) / 32768; } return y; };
export const phoneMic = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 } });

// ── MC 휴대폰 쪽 ──
export async function talkPhone({ send, open = phoneMic, changed = () => { }, force }) {
  const st = await open(), tr = st.getAudioTracks()[0]; tr.enabled = false; let pc, ctx, on = false, dead = false, timer; const S = { way: '', on: false, lost: false };
  tr.onended = () => { S.lost = true; changed(); };
  const relay = async () => { if (dead || S.way) return; S.way = 'relay'; pc?.close(); pc = null; ctx = new AudioContext(); await ctx.resume(); await ctx.audioWorklet.addModule(new URL('./mic-tap.js', import.meta.url)); if (dead) return ctx.close(); const tap = new AudioWorkletNode(ctx, 'tap'), z = ctx.createGain(); z.gain.value = 0; ctx.createMediaStreamSource(st).connect(tap).connect(z).connect(ctx.destination); let left = new Float32Array(0); tap.port.onmessage = e => { if (!on) { left = new Float32Array(0); return; } const y = resample(e.data, ctx.sampleRate, RATE), j = new Float32Array(left.length + y.length); j.set(left); j.set(y, left.length); let i = 0; for (; i + FR <= j.length; i += FR) send({ t: 'voc', d: enc(j.subarray(i, i + FR)) }); left = j.slice(i); }; changed(); };
  if (force !== 'relay') { pc = new RTCPeerConnection({ iceServers: ICE() }); pc.addTrack(tr, st); pc.onconnectionstatechange = () => { if (!pc || dead) return; if (pc.connectionState === 'connected') { clearTimeout(timer); S.way = 'direct'; changed(); } else if (pc.connectionState === 'failed') { S.way = ''; relay(); } }; await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); send({ t: 'rtc', sdp: pc.localDescription.sdp }); timer = setTimeout(relay, 4000); } else relay();
  return Object.assign(S, { set(v) { if (S.on === v) return; on = v; S.on = v; tr.enabled = v; send({ t: 'talk', on: v }); changed(); }, take(m) { if (m.sdp && pc?.signalingState === 'have-local-offer') pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(() => { clearTimeout(timer); relay(); }); }, close() { if (dead) return; dead = true; clearTimeout(timer); if (S.on) send({ t: 'talk', on: false }); st.getTracks().forEach(t => t.stop()); pc?.close(); ctx?.close().catch(() => { }); } });
}

// ── 삐 소리(하울링) 막기: 한 음이 혼자 커지며 이어지면 그 음만 깎고, 그래도 안 되면 전체를 줄인다 ──
export function guard(ctx, hit = () => { }) {
  const N = 8, F = Array.from({ length: N }, () => { const f = ctx.createBiquadFilter(); f.type = 'peaking'; f.Q.value = 9; f.gain.value = 0; return f; }), A = ctx.createAnalyser(), G = ctx.createGain(), inp = ctx.createGain(); A.fftSize = 2048; A.smoothingTimeConstant = .3; let p = inp; for (const f of F) { p.connect(f); p = f; } p.connect(G); G.connect(A); const B = new Float32Array(A.frequencyBinCount), hz = ctx.sampleRate / A.fftSize, lo = Math.ceil(180 / hz), hi = Math.floor(7500 / hz); const W = new Float32Array(2048), lv = []; let last = 0, run = 0, used = [], base = -99, cutAt = 0;
  const iv = setInterval(() => {
    const now = performance.now(); A.getFloatTimeDomainData(W); let e = 0; for (const v of W) e += v * v; lv.push(10 * Math.log10(e / W.length + 1e-9)); if (lv.length > 32) lv.shift();
    // 말소리는 1.3초 안에 반드시 작아지는 틈이 있다. 틈 없이 크게 이어지면 되돌아오는 소리로 보고 전체를 줄인다
    if (lv.length === 32 && Math.min(...lv) > -34 && Math.max(...lv) - Math.min(...lv) < 7 && now - cutAt > 500) { cutAt = now; G.gain.setTargetAtTime(Math.max(.08, G.gain.value * .6), ctx.currentTime, .03); hit(0); }
    if (G.gain.value < 1 && now - cutAt > 12000 && now - (used.at(-1)?.t || 0) > 12000) { G.gain.setTargetAtTime(1, ctx.currentTime, 2); } used = used.filter(u => { if (now - u.t < 60000) return true; u.f.gain.setTargetAtTime(0, ctx.currentTime, .5); return false; });
    A.getFloatFrequencyData(B); let k = lo; for (let i = lo; i < hi; i++) if (B[i] > B[k]) k = i; let s = -200, sum = 0, n = 0; for (let i = lo; i < hi; i++) { if (Math.abs(i - k) > 5) { if (B[i] > s) s = B[i]; sum += B[i]; n++; } } const top = B[k], lone = top - s, over = top - sum / n;
    if (top > -52 && lone > 14 && over > 30 && Math.abs(k - last) <= 1) { if (!run) base = top; run++; } else run = 0; last = k;
    if (run >= 6 && top > base - 4) { run = 0; const f = k * hz, near = used.find(u => Math.abs(Math.log2(u.hz / f)) < .12); if (near) { near.t = now; near.f.gain.setTargetAtTime(Math.max(-36, near.f.gain.value - 12), ctx.currentTime, .02); if (near.f.gain.value < -22) G.gain.setTargetAtTime(Math.max(.25, G.gain.value * .6), ctx.currentTime, .03); } else { const x = F.find(f => !used.some(u => u.f === f)); if (x) { x.frequency.value = f; x.gain.setTargetAtTime(-18, ctx.currentTime, .02); used.push({ f: x, hz: f, t: now }); } else G.gain.setTargetAtTime(Math.max(.25, G.gain.value * .6), ctx.currentTime, .03); } hit(Math.round(f)); }
  }, 40);
  return { input: inp, output: G, get cuts() { return used.map(u => Math.round(u.hz)); }, close() { clearInterval(iv); } };
}

// ── 큰 화면 쪽 ──
export function talkHost(room, { vol = .8, changed = () => { } } = {}) {
  let dead = false, ctx, g, out, pc, el, src, next = 0, who = null, seen = 0; const S = { on: false, way: '', vol, howl: 0 };
  const ready = () => { if (ctx) { ctx.resume(); return; } ctx = new AudioContext({ latencyHint: 'interactive' }); ctx.resume(); const hp = ctx.createBiquadFilter(), c = ctx.createDynamicsCompressor(); hp.type = 'highpass'; hp.frequency.value = 140; g = guard(ctx, () => { S.howl = Date.now(); changed(); }); c.threshold.value = -20; c.ratio.value = 10; c.attack.value = .003; c.release.value = .12; out = ctx.createGain(); out.gain.value = 0; S.inp = hp; hp.connect(g.input); g.output.connect(c); c.connect(out); out.connect(ctx.destination); };
  const gate = () => { if (out) out.gain.setTargetAtTime(S.on ? S.vol : 0, ctx.currentTime, S.on ? .008 : .03); }, drop = () => { src?.disconnect(); src = null; pc?.close(); pc = null; if (el) { el.srcObject = null; el = null; } next = 0; };
  const end = () => { const was = S.on || S.way; S.on = false; S.way = ''; gate(); drop(); who = null; if (was) { room.talking(false); changed(); } };
  const off = room.on(async e => { if (dead) return;
    if (e.type === 'people' || e.type === 'link') { const m = room.mc; if (who && (!m || m.id !== who || !m.online)) end(); return; } if (e.type !== 'voice') return; const m = e.m; who = room.mc?.id;
    if (m.t === 'talk') { S.on = !!m.on; ready(); gate(); room.talking(S.on); return changed(); }
    if (m.t === 'rtc' && typeof m.sdp === 'string') { drop(); S.way = ''; ready(); const p = pc = new RTCPeerConnection({ iceServers: ICE() }); p.ontrack = t => { if (pc !== p) return; try { t.receiver.jitterBufferTarget = 20; } catch { } const s = t.streams[0] || new MediaStream([t.track]); el = new Audio(); el.muted = true; el.srcObject = s; el.play().catch(() => { }); src = ctx.createMediaStreamSource(s); src.connect(S.inp); S.way = 'direct'; changed(); }; try { await p.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await p.setLocalDescription(await p.createAnswer()); await gathered(p); if (pc === p) room.tellMC({ t: 'rtc', sdp: p.localDescription.sdp }); } catch (x) { console.warn('rtc', x?.message); } return; }
    if (m.t === 'voc' && typeof m.d === 'string' && m.d.length < 1600) { if (!S.on) return; ready(); if (S.way !== 'relay') { drop(); S.way = 'relay'; changed(); } const y = dec(m.d), b = ctx.createBuffer(1, y.length, RATE), n = ctx.createBufferSource(), t = ctx.currentTime; b.copyToChannel(y, 0); if (next < t + .02 || next > t + .45) next = t + .09; n.buffer = b; n.connect(S.inp); n.start(next); next += y.length / RATE; seen++; }
  });
  return Object.defineProperties(S, Object.getOwnPropertyDescriptors({ get cuts() { return g?.cuts || []; }, get pc() { return pc; }, get ctx() { return ctx; }, get out() { return out; }, setVol(v) { S.vol = v; gate(); }, stop() { room.tellMC({ t: 'talkoff' }); end(); }, close() { dead = true; off(); end(); g?.close(); ctx?.close().catch(() => { }); } }));
}
