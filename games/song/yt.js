// 유튜브 칸 하나. 유튜브의 프로그램 파일은 불러오지 않고, 공식 재생 칸(iframe)과 글로만 주고받는다.
// 칸은 언제나 가로세로 200px보다 크게, 아무것도 덮지 않고 보이게 둔다(유튜브 규칙). 광고도 막거나 건너뛰지 않는다.
const HOST = 'https://www.youtube-nocookie.com', FROM = /^https:\/\/www\.youtube(-nocookie)?\.com$/;
export class YT {
  // say(상태): 'load' 여는 중 | 'ad' 오래 걸림(광고일 수 있음) | 'ready' 들을 준비 됨 | 'on' 소리 남 | 'off' 소리 멈춤 | 'end' 정한 만큼 들음 | 'tap' 화면을 한 번 눌러야 소리가 남 | 'net' 연결 안 됨 | 'bad' 이 영상은 못 틈
  constructor(box, say) { this.box = box; this.say = say; this.state = 'idle'; this.vol = 80; this.low = false; this.st = -1; this.t = -9; this.id = null; this.win = box.ownerDocument.defaultView; this.hear = e => this.#take(e); this.win.addEventListener('message', this.hear); }
  #set(s, x) { if (this.state === s && s !== 'end') return; this.state = s; this.say(s, x); }
  cmd(func, ...args) { this.f?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), '*'); }
  #halt() { this.cmd('pauseVideo'); this.st = 2; }
  // 영상을 소리 없이 열어 그 자리까지 가게 한 뒤 멈춰 둔다. 앞 광고가 있으면 이때 지나간다
  cue(id, at) {
    this.#stopClock(); clearTimeout(this.w1); this.at = at; this.t = -9; this.moved = false; this.want = 'cue'; this.pend = null; this.#set('load'); const same = this.id === id && this.alive && this.st >= 0; this.id = id;
    if (!this.f) this.#frame(); else { this.cmd('mute'); if (same) { this.#halt(); this.cmd('seekTo', at, true); this.cmd('playVideo'); this.near = true; } else { this.near = false; this.st = -1; this.cmd('loadVideoById', { videoId: id, startSeconds: at }); } }
    this.w1 = setTimeout(() => this.#slow(!same), this.f && this.alive ? 4000 : 6000);
  }
  // 오래 걸릴 때: 광고면 재생 위치가 움직인다. 아무것도 안 움직이면 처음 알림을 놓친 것일 수 있어 한 번 더 부른다(못 트는 영상이면 그때 알려 온다)
  #slow(retry) {
    if (this.want !== 'cue') return; this.#set(this.alive ? 'ad' : 'net'); if (this.alive && !this.moved && retry) { this.st = -1; this.cmd('mute'); this.cmd('loadVideoById', { videoId: this.id, startSeconds: this.at }); this.w1 = setTimeout(() => this.want === 'cue' && !this.moved && this.st !== 1 && this.#set('net'), 14000); } // 그래도 재생 위치가 꿈쩍하지 않으면 막힌 것으로 본다
    else if (!this.alive) this.w1 = setTimeout(() => this.want === 'cue' && this.alive && this.#set('ad'), 3000);
  }
  #frame() {
    const q = new URLSearchParams({ autoplay: 1, mute: 1, controls: 0, rel: 0, start: this.at, playsinline: 1, disablekb: 1, iv_load_policy: 3, enablejsapi: 1, origin: location.origin }), f = this.f = this.box.ownerDocument.createElement('iframe'); this.alive = false;
    f.allow = 'autoplay; encrypted-media'; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = 'YouTube'; f.onload = () => { const hi = () => { if (!this.alive && this.f === f) { f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); setTimeout(hi, 400); } }; hi(); }; f.src = `${HOST}/embed/${encodeURIComponent(this.id)}?${q}`; this.box.append(f);
  }
  again() { this.f?.remove(); this.f = null; this.st = -1; const { id, at } = this; this.state = 'idle'; this.cue(id, at); } // 연결이 안 됐을 때 처음부터
  #take(e) {
    if (!this.f || e.source !== this.f.contentWindow || !FROM.test(e.origin)) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; } if (!m?.event) return; this.alive = true;
    if (m.event === 'onError') { if (this.want === 'cue' || this.want === 'play') { this.want = ''; clearTimeout(this.w1); this.#stopClock(); this.#set('bad', +m.info || 0); } return; }
    const i = m.info; if (!i || typeof i !== 'object') return; if (i.videoData?.title) this.title = i.videoData.title; if (Number.isFinite(i.currentTime)) { if (this.t >= 0 && i.currentTime > this.t) this.moved = true; this.t = i.currentTime; this.#mid(); } if (Number.isFinite(i.duration)) this.dur = i.duration; if (Number.isFinite(i.playerState)) this.#turn(i.playerState);
  }
  // 들려주는 도중에 중간 광고가 끼면 유튜브는 '재생 중'이라고 하면서 광고의 재생 위치를 보낸다. 그동안은 세지 않고 기다린다
  #mid() { if (this.want !== 'play') return; const off = this.t < this.at - 3; if (off && !this.cutin) { this.cutin = true; if (this.t0) this.#stopClock(); clearTimeout(this.w3); this.#set('ad'); } else if (!off && this.cutin) { this.cutin = false; if (this.st === 1) this.#turn(1); } }
  #turn(s) {
    const was = this.st; this.st = s;
    if (this.want === 'cue') { if (s === 1 && !this.hold) this.#look(0); return; }
    if (this.want === 'rest' && s === 1) return this.cmd('pauseVideo'); // 멈춰 두었는데 저절로 나오면(누가 영상을 누름 등) 다시 멈춘다
    if (this.want === 'play') {
      if (this.cutin) return; if (s === 1) { clearTimeout(this.w3); if (!this.t0) { this.#plain(); this.t0 = performance.now(); if (this.left !== Infinity) this.tick = setTimeout(() => this.#done(), this.left * 1000); } this.#set('on'); }
      else if (was === 1 && this.t0) { this.#stopClock(); if (s === 0) this.#done(); else if (s === 2) { this.want = 'rest'; this.#set('off'); } } // 도중에 끊기면(다시 불러오기, 중간 광고) 들은 만큼만 센다
    }
  }
  // 진짜 영상이 그 자리에서 나오고 있는지 보고 멈춰 둔다. 광고와 광고 사이에도 잠깐 '재생'이라고 알려 오므로 재생 위치까지 본다
  #look(n) {
    this.hold = setTimeout(() => {
      this.hold = 0; if (this.want !== 'cue') return; const there = this.t >= this.at - 1 && this.t < this.at + 8; if (this.st !== 1 || !there) { if (this.st === 1) this.#look(n + 1); return; }
      clearTimeout(this.w1); this.want = 'rest'; this.#halt(); this.cmd('seekTo', this.at, true); this.#plain(); this.#set('ready'); const p = this.pend; this.pend = null; if (p) this.play(...p);
    }, this.near ? 350 : this.at < 3 && !n ? 2200 : 900);
  }
  #plain() { this.cmd('setOption', 'captions', 'track', {}); } // 자동 자막을 끈다(가사가 답을 알려 준다)
  #stopClock() { clearTimeout(this.tick); clearTimeout(this.w3); if (this.hold) { clearTimeout(this.hold); this.hold = 0; } if (this.t0) { this.left = Math.max(0, this.left - (performance.now() - this.t0) / 1000); this.t0 = 0; } }
  #done() { this.t0 = 0; this.left = 0; clearTimeout(this.tick); this.want = 'rest'; this.#halt(); this.state = 'on'; this.#set('end'); }
  get heard() { return this.total === Infinity ? 0 : Math.min(1, 1 - (this.left - (this.t0 ? (performance.now() - this.t0) / 1000 : 0)) / this.total); }
  // 소리 내기. sec 초만큼(Infinity 면 멈출 때까지). from 을 주면 그 자리부터, 없으면 멈춘 곳부터
  play(sec, from) {
    if (this.want === 'cue') { this.pend = [sec, from]; return; } if (!this.f || this.state === 'bad' || this.state === 'net') return; this.#stopClock(); const ua = this.win.navigator.userActivation; if (ua && !ua.hasBeenActive) { this.stuck = [sec, from]; this.#set('tap'); return; }
    this.total = this.left = sec; this.want = 'play'; this.cutin = false; this.#volume(); this.cmd('unMute'); if (from != null) { this.at = from; this.cmd('seekTo', from, true); this.st = 3; } this.cmd('playVideo'); this.w3 = setTimeout(() => { if (this.want === 'play' && !this.t0) this.#set('ad'); }, 5000); if (this.st === 1) this.#turn(1);
  }
  tapped() { const p = this.stuck; this.stuck = null; if (p) { this.state = 'ready'; this.play(...p); } }
  more() { if (this.left > .25 && this.want !== 'cue') { const T = this.total; this.play(this.left); this.total = T; return true; } return false; } // 끊긴 데부터 남은 만큼
  stop() { this.pend = null; this.stuck = null; if (this.want !== 'play') return; this.#stopClock(); this.want = 'rest'; this.#halt(); this.#set('off'); }
  #volume() { this.cmd('setVolume', Math.round(this.vol * (this.low ? .25 : 1))); }
  set volume(v) { this.vol = v; if (this.f) this.#volume(); } get volume() { return this.vol; }
  duck(on) { this.low = on; if (this.f) this.#volume(); }
  close() { this.#stopClock(); clearTimeout(this.w1); this.win.removeEventListener('message', this.hear); this.want = ''; this.f?.remove(); this.f = null; }
}
// 주소에서 영상 번호와 시작 시각을 꺼낸다. 유튜브 주소가 아니면 null
export function parse(s) {
  s = String(s || '').trim(); let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; } const h = u.hostname.replace(/^(www|m|music)\./, ''); let id = null;
  if (h === 'youtu.be') id = u.pathname.slice(1).split('/')[0]; else if (h === 'youtube.com' || h === 'youtube-nocookie.com') id = u.pathname === '/watch' ? u.searchParams.get('v') : u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1];
  return /^[\w-]{11}$/.test(id || '') ? { id, at: secs(u.searchParams.get('t') || u.searchParams.get('start') || '') ?? 0 } : null;
}
// '1:23', '83', '1m23s' 을 초로. 못 읽으면 null
export function secs(s) { s = String(s ?? '').trim(); if (!s) return null; let m; if (m = s.match(/^(?:(\d+):)?(\d{1,3}):(\d{1,2})$/)) return (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3]; if (m = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)) return (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + +(m[3] || 0); return null; }
export const clock = n => (n >= 3600 ? Math.floor(n / 3600) + ':' + String(Math.floor(n / 60) % 60).padStart(2, '0') : Math.floor(n / 60)) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
