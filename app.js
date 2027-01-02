import { GAMES } from './games.js';
import { h, words, getLang, setLang, icon, IC, toast, sound, local } from './lib/ui.js';
import { savedRoom, forgetRoom } from './lib/room.js'; import { RELAY } from './lib/config.js'; import { t as rt, makeForm, lobby, score, hud, virtualPhones } from './lib/rooms.js';
export const VERSION = '0.4.0';
const t = words({
  lead: ['모여서 큰 화면으로 게임을 합니다. 설치 없이 바로 시작하고, 게임을 바꿔도 점수가 이어집니다.', 'Party games for one big screen. Nothing to install, and scores carry over from game to game.'],
  test: ['시험판', 'Test version'], by: ['만든 곳 이슈타(issuuta)', 'Made by issuuta'], home: ['방으로', 'Back to the room'], hub: ['첫 화면', 'Home'], loading: ['여는 중입니다', 'Opening'], fail: ['게임을 열지 못했습니다. 인터넷 연결을 확인하고 새로 고칩니다.', 'Couldn’t open the game. Check your connection and reload.'], name: ['고투게더', 'GoTogether'],
});
const app = document.getElementById('app'), css = f => document.head.append(h('link', { rel: 'stylesheet', href: new URL(f, import.meta.url).href })); css('lib/room.css'); css('lib/phone.css');
const langs = again => h('div.langs', { role: 'group', 'aria-label': 'Language' }, [['ko', '한국어'], ['en', 'English']].map(([l, n]) => h('button', { 'aria-pressed': String(getLang() === l), onclick: () => { if (getLang() !== l) { setLang(l); names(); again(); box.close(); box = room ? hud(room) : none; if (box.el) document.body.append(box.el); } } }, n)));
const foot = () => h('footer.foot', {}, h('span', {}, t('by')), h('span', {}, 'v' + VERSION + ' ' + t('test'))), none = { close() { }, el: null };
let leave = null, room = null, box = none, phones = null, auto = false; const names = () => { if (room) room.catalog = GAMES.filter(g => !g.qrOnly || room.mode === 'qr').map(g => ({ id: g.id, name: g.name[getLang()] })); };

// ── 방 켜고 끄기 ──
async function use(r) {
  room = r; names(); if (!r.queue.length && !r.lastGame) r.setQueue(r.catalog.map(g => g.id)); r.save(); box.close(); box = hud(r); if (box.el) document.body.append(box.el);
  r.on(e => { if (e.type === 'goto') { auto = true; if (location.hash === '#' + e.game) route(); else location.hash = e.game; } else if (e.type === 'join') toast(rt('joined', { n: r.player(e.player)?.name || '' }), null, null, 2200); });
  if (r.mode !== 'qr') return; import('./lib/talk.js').then(({ talkHost }) => { if (room !== r) return; r.voice = talkHost(r, { vol: local.read('gotogether.mcvol', .8), changed: () => { local.save('gotogether.mcvol', r.voice?.vol ?? .8); r.ping('air'); } }); }); r.on(e => { if (e.type === 'talk') sound.duck(e.on); }); if (r.demo || !RELAY) { const { demoLink } = await import('./lib/link-demo.js'), l = demoLink(); r.attach(l); phones = virtualPhones(l); const sh = () => phones?.shout(r.shout !== 'off'); sh(); r.on(e => { if (e.type === 'shout') sh(); }); } else { const { hostLink } = await import('./lib/link-ws.js'); r.attach(hostLink(RELAY, r.id, r.key)); }
}
function shut() { if (!room) return; room.voice?.close(); sound.duck(false); room.detach(true); phones?.close(); phones = null; box.close(); box = none; room = null; forgetRoom(); }
const back = (href, label) => h('a.home', { href, title: label, 'aria-label': label, onclick: e => { e.preventDefault(); location.hash = href.slice(1); } }, icon(IC.back), h('img', { src: 'img/icon.svg', alt: '', width: 36, height: 36 }));

function hub() {
  app.className = 'hub'; document.title = t('name'); const again = () => hub();
  app.replaceChildren(h('header.top', {}, h('span'), langs(again)),
    h('section.hero', {}, h('img', { src: 'img/icon.svg', alt: '', width: 112, height: 112 }), h('div', {}, h('h1', {}, h('span', {}, t('name')), ' ', h('small', { lang: getLang() === 'ko' ? 'en' : 'ko' }, getLang() === 'ko' ? 'GoTogether' : '고투게더'), h('b.beta', {}, t('test'))), h('p', {}, t('lead')))),
    makeForm({ room, open: async r => { shut(); await use(r); location.hash = 'room'; }, back: () => { location.hash = 'room'; } }),
    h('h2.gh', {}, rt('games')), h('main.games', {}, GAMES.map(g => { const a = h('div.art', { 'aria-hidden': 'true' }); a.innerHTML = g.art || ''; return h('a.game', { href: '#' + g.id }, a, h('div.say', {}, h('h2', {}, g.name[getLang()], ' ', h('small', {}, g.sub[getLang()])), h('p', {}, g.about[getLang()]), h('span.btn', {}, rt('prep')))); })), foot());
}
// 게임마다 가진 css는 그 게임을 여는 동안만 켠다. 다른 게임의 모양이 섞이지 않게
const sheets = dir => { for (const l of document.querySelectorAll('link[href*="/games/"]')) l.media = dir && l.href.includes(`/games/${dir}/`) ? 'all' : 'not all'; }, CSSDIR = { tug: 'ox', same: 'ox' };
async function route() {
  const H = location.hash; if (H.startsWith('#j=')) return phone(H.slice(3)); leave?.(); leave = null; sheets(); const start = auto; auto = false; document.body.classList.toggle('lobbyhud', H === '#room'); if (box.el) box.el.classList.remove('big');
  const id = H.slice(1), g = GAMES.find(g => g.id === id) || (!RELAY && /^[a-z]{2,12}$/.test(id) && !['room', 'score'].includes(id) && { id, name: { ko: id, en: id }, load: () => import(`./games/${id}/game.js`) }); // 서버를 켜기 전에는 목록에 없는 만드는 중인 게임도 주소(#song)로 열어 볼 수 있다
   room?.enter(g ? g.id : null, g ? g.name[getLang()] : ''); box.el && (box.el.hidden = !['#room', '#score'].includes(H) && !g);
  if (H === '#room' && room) { document.title = t('name'); leave = lobby(app, room, { home: () => back('#', t('hub')), langs, close: () => { shut(); location.hash = ''; } }); return; }
  if (H === '#score' && room) { document.title = t('name'); leave = score(app, room, { home: () => back('#room', t('home')), langs, lobby: () => { location.hash = 'room'; } }); return; }
  if (!g) return hub(); app.className = 'wait'; app.replaceChildren(h('p', {}, t('loading')));
  try {
    const m = await g.load(); if (location.hash !== H) return; sheets(CSSDIR[g.id] || g.id);
    // 게임에 주는 것: room(방, 없을 수 있음), start(순서에서 바로 시작), needRoom()(방이 없으면 QR 없는 방을 만들어 줌), done()(점수판으로), hud(문서)(다른 창에 QR 붙이기)
    leave = await m.open(app, { langs, foot, room, start, home: () => back(room ? '#room' : '#', t(room ? 'home' : 'hub')), lobby: () => { location.hash = room ? 'room' : ''; }, done: () => { location.hash = room ? 'score' : ''; }, hud: D => room ? hud(room, D) : none,
      needRoom: async o => { if (!room) { const { newRoom } = await import('./lib/room.js'); await use(newRoom({ mode: 'local', ...o })); room.enter(g.id, g.name[getLang()]); } return room; } });
  } catch (e) { console.error(e); app.replaceChildren(h('p', {}, t('fail')), h('a.btn', { href: '#' }, t('hub'))); }
}
// ── QR로 들어온 휴대폰 ──
async function phone(id) {
  const [{ mountPhone }, { phoneLink }] = await Promise.all([import('./lib/phone.js'), import('./lib/link-ws.js')]), K = 'gotogether.pid.' + id; document.body.className = 'phone'; document.title = t('name'); app.className = ''; app.replaceChildren();
  let pid; try { pid = localStorage.getItem(K); } catch { } if (!/^[a-z2-9]{20}$/.test(pid || '')) { pid = [...crypto.getRandomValues(new Uint8Array(20))].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''); try { for (const k of Object.keys(localStorage)) if (k.startsWith('gotogether.pid.')) localStorage.removeItem(k); localStorage.setItem(K, pid); } catch { } }
  const ok = RELAY && /^\d{4}[a-z2-9]{10}$/.test(id), dead = { now: Date.now, send() { }, close() { }, on(f) { setTimeout(() => f({ gone: 'no' })); } }; mountPhone(app, ok ? phoneLink(RELAY, id, pid) : dead, { code: id.slice(0, 4), remember: true });
}
addEventListener('hashchange', route);
if (!location.hash.startsWith('#j=')) { const r = savedRoom(); if (r) await use(r); } route();
