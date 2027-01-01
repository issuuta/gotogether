// 얼굴 부위 찾기. 브라우저 안에서 도는 MediaPipe(Apache 2.0)를 쓴다.
export const KINDS = ['brow', 'nose', 'mouth', 'eye1', 'eye2']; // 어려운 것부터
const V = new URL('../../lib/vision/', import.meta.url).href; let fl;
const load = () => fl ??= (async () => { const m = await import('../../lib/vision/vision_bundle.js'); return m.FaceLandmarker.createFromOptions({ wasmLoaderPath: V + 'vision_wasm_internal.js', wasmBinaryPath: V + 'vision_wasm_internal.wasm' }, { baseOptions: { modelAssetPath: V + 'face_landmarker.task', delegate: 'CPU' }, numFaces: 8, minFaceDetectionConfidence: .5, runningMode: 'IMAGE' }); })().catch(e => { fl = null; throw e; });

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const radius = (parts, k) => { const g = k => parts.find(p => p.k === k), a = g('eye1'), b = g('eye2'), m = g('mouth'), u = Math.max(dist(a, b), .95 * dist({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, m)); return u * ({ eye1: .24, eye2: .24, brow: .18, nose: .23, mouth: .27 })[k]; };
function toParts(l, ox, oy, sw, sh) {
  const P = i => ({ x: ox + l[i].x * sw, y: oy + l[i].y * sh }), mean = (...n) => { const p = n.map(P); return { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length }; };
  const wide = dist(P(33), P(133)) >= dist(P(263), P(362)); // 더 잘 보이는 쪽 눈썹
  const parts = [['brow', wide ? mean(70, 63, 105, 66, 107) : mean(300, 293, 334, 296, 336)], ['nose', mean(4, 4, 98, 327)], ['mouth', mean(13, 14, 61, 291)], ['eye1', mean(33, 133, 159, 145)], ['eye2', mean(263, 362, 386, 374)]].map(([k, p]) => ({ k, ...p }));
  for (const p of parts) p.r = radius(parts, p.k); return { parts, size: dist(P(10), P(152)) };
}
// 사진 전체에서 먼저 찾고, 없으면 나눠서 크게 보고 다시 찾는다(단체 사진, 멀리서 찍은 사진).
export async function find(src, w, h) {
  const d = await load(), got = [], look = (x, y, cw, ch) => { const k = Math.min(Math.max(1, 640 / Math.max(cw, ch)), 1280 / Math.max(cw, ch)), c = document.createElement('canvas'); c.width = Math.round(cw * k); c.height = Math.round(ch * k); c.getContext('2d', { willReadFrequently: true }).drawImage(src, x, y, cw, ch, 0, 0, c.width, c.height); for (const l of d.detect(c).faceLandmarks) { const f = toParts(l, x, y, cw, ch), n = f.parts[1]; if (!got.some(g => dist(g.parts[1], n) < Math.max(g.size, f.size) * .45)) got.push(f); } };
  look(0, 0, w, h);
  for (const n of [2, 3, 6]) { if (got.length) break; const cw = w / n * 1.3, ch = h / n * 1.3; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { look((w - cw) * i / (n - 1), (h - ch) * j / (n - 1), cw, ch); await new Promise(r => setTimeout(r)); } }
  return got.sort((a, b) => b.size - a.size).map(g => g.parts.map(p => ({ k: p.k, x: Math.round(p.x), y: Math.round(p.y), r: Math.round(p.r * 10) / 10 })));
}
// 못 찾은 사진은 가운데에 놓고 손으로 맞춘다
export function guess(w, h) { const u = Math.min(w, h) * .2, x = w / 2, y = h * .42, parts = [['brow', -.5, -.45], ['nose', 0, .55], ['mouth', 0, 1.05], ['eye1', -.5, 0], ['eye2', .5, 0]].map(([k, a, b]) => ({ k, x: x + a * u, y: y + b * u })); for (const p of parts) p.r = radius(parts, p.k); return parts; }
export async function read(file) { // 넣은 사진을 바로 세우고 알맞은 크기로 줄인다. 위치 정보(EXIF)도 이때 없어진다
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 9e3); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('read')); }; i.src = u; }));
  const bw = b.naturalWidth || b.width, bh = b.naturalHeight || b.height, k = Math.min(1, 2000 / Math.max(bw, bh)), c = document.createElement('canvas'); c.width = Math.round(bw * k); c.height = Math.round(bh * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close?.();
  const o = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); return { canvas: c, w: c.width, h: c.height, data: await o.arrayBuffer() };
}
