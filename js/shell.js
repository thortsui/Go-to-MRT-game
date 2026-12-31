// 用程式做的外殼：地板、磁磚牆、天花、招牌、手扶梯井。顏色照模型庫的車站模組配。
import * as T from 'three';
import { NICHE, PF, HALF, SHUT } from './layout.js';
import { DOOR, SHAFT, COLS, profile, wellGeo, wellHits } from './space.js';
export { DOOR, SHAFT, profile };
export const C = { cream: '#e9dfc9', cream2: '#ddd0b5', grout: '#b9ab8f', teal: '#2f7a68', dark: '#40464a', ceil: '#ece6d8', ceil2: '#c9c0ae', floor: '#ddd3bf', floorG: '#a89d86', navy: '#2c4a66', org: '#d9762f', yel: '#e0ae3a', steel: '#8d959a', black: '#1b1e21', white: '#f3efe2' };
const col = new T.Color(), rnd = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

/** 收集四邊形，最後每種材質合成一個網格 */
export class Geo {
  constructor() { this.m = {}; }
  quad(a, b, c, d, color, mat = 'wall', k = 1) { // 逆時針看是正面
    const q = this.m[mat] ??= { p: [], n: [], u: [], c: [], i: [] }, o = q.p.length / 3, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); col.set(color);
    const ax = Math.abs(n[1]) > .6 ? [0, 2] : Math.abs(n[0]) > .6 ? [2, 1] : [0, 1];
    for (const v of [a, b, c, d]) { q.p.push(...v); q.n.push(...n); q.u.push(v[ax[0]], v[ax[1]]); q.c.push(col.r * k, col.g * k, col.b * k); } q.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this;
  }
  box(x0, x1, y0, y1, z0, z1, color, mat = 'plastic') {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0]; const v = (x, y, z) => [x, y, z];
    this.quad(v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1), color, mat).quad(v(x1, y0, z0), v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0), color, mat).quad(v(x1, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), color, mat, .94)
      .quad(v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0), color, mat, .94).quad(v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), v(x0, y1, z0), color, mat, 1.05); return this.quad(v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1), color, mat, .75);
  }
  /** 1 公尺方磚地板 */
  floor(x0, x1, z0, z1, y = 0, tone = C.floor, size = 1) {
    this.quad([x0, y - .012, z1], [x1, y - .012, z1], [x1, y - .012, z0], [x0, y - .012, z0], C.floorG); const g = .012, base = new T.Color(tone);
    for (let x = x0; x < x1 - .01; x += size) for (let z = z0; z < z1 - .01; z += size) { const a = Math.min(x + size, x1), b = Math.min(z + size, z1); this.quad([x + g, y, b - g], [a - g, y, b - g], [a - g, y, z + g], [x + g, y, z + g], base, 'wall', .94 + .1 * rnd(x, z)); } return this;
  }
  /** 磁磚牆：從 A 到 B，正面朝「由 A 看向 B 的右手邊」。base(u) 是腳下高度（u 為公尺），holes 是 [u0,u1,v1] 的門洞 */
  wall(ax, az, bx, bz, h = 3, { base = () => 0, holes = [], du = .8, plain = false, from = 0, slope = false } = {}) {
    const L = Math.hypot(bx - ax, bz - az), P = (u, v, o = 0) => [ax + (bx - ax) * u / L - (bz - az) / L * o, base(u) + v, az + (bz - az) * u / L + (bx - ax) / L * o];
    if (slope) for (let t = 0; t < L - .01; t += .2) { const a = t, b = Math.min(L, t + .2); this.quad(P(a, 0, -.015), P(b, 0, -.015), P(b, h + .08, -.015), P(a, h + .08, -.015), C.cream2); }
    const rows = plain ? [[from, h]] : [[from, .15], ...Array.from({ length: 6 }, (_, i) => [.15 + i * .33, .15 + (i + 1) * .33]), [2.13, 2.37], [2.37, 2.7], [2.7, h]].filter(r => r[1] > from + .01 && r[0] < h);
    rows.forEach(([v0, v1], r) => { v0 = Math.max(v0, from); v1 = Math.min(v1, h); const brick = !plain && v0 >= .14 && v1 < 2.72 && !(v0 > 2.1 && v0 < 2.3), cs = new Set([0, L]); if (brick) for (let u = (r % 2) * du / 2; u < L; u += du) if (u > .02) cs.add(u); else; else for (let u = 1; u < L; u += 1) cs.add(u);
      let cuts = []; for (const o of holes) if (v0 < o[2] - .01) { cs.add(o[0]); cs.add(o[1]); cuts.push(o); } const l = [...cs].sort((a, b) => a - b);
      const tone = plain ? C.cream : v0 < .1 ? C.dark : v0 > 2.1 && v0 < 2.3 ? C.teal : C.cream, g = brick ? .008 : 0;
      for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1]; if (b - a < .015 || cuts.some(o => a > o[0] - .01 && b < o[1] + .01)) continue; const sh = brick ? .93 + .12 * rnd(ax + a, az + r, bx) : 1;
        const cut = [a + g]; if (slope) for (let t = Math.ceil((a + .03) * 5) / 5; t < b - .03; t += .2) cut.push(t); cut.push(b - g); for (let k = 0; k + 1 < cut.length; k++) this.quad(P(cut[k], v0 + g), P(cut[k + 1], v0 + g), P(cut[k + 1], v1 - g), P(cut[k], v1 - g), tone, 'wall', sh * (.86 + .14 * Math.min(1, v0 / 1.2))); if (brick && !slope) this.quad(P(a, v0, -.012), P(b, v0, -.012), P(b, v1, -.012), P(a, v1, -.012), C.grout); } }); return this;
  }
  /** 天花：2 公尺方板加燈帶（朝下）。top(x,z) 可做斜天花 */
  ceil(x0, x1, z0, z1, y, { lamp = 'x', tone = C.ceil, every = 4 } = {}) {
    this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], C.ceil2, 'wall'); const g = .02, d = y - .02;
    for (let x = x0; x < x1 - .01; x += 2) for (let z = z0; z < z1 - .01; z += 2) { const a = Math.min(x + 2, x1), b = Math.min(z + 2, z1); this.quad([x + g, d, z + g], [a - g, d, z + g], [a - g, d, b - g], [x + g, d, b - g], tone, 'wall', .97 + .05 * rnd(x, z)); }
    if (!lamp) return this; const n = Math.max(1, Math.round((lamp === 'x' ? z1 - z0 : x1 - x0) / every)); for (let i = 0; i < n; i++) if (lamp === 'x') { const z = z0 + (z1 - z0) * (i + .5) / n; for (let x = x0 + .5; x + 2.9 < x1; x += 4) this.lampBox(x, x + 3, z - .11, z + .11, d); } else { const x = x0 + (x1 - x0) * (i + .5) / n; for (let z = z0 + .5; z + 2.9 < z1; z += 4) this.lampBox(x - .11, x + .11, z, z + 3, d); } return this;
  }
  lampBox(x0, x1, z0, z1, y) { this.box(x0 - .04, x1 + .04, y - .05, y, z0 - .04, z1 + .04, C.steel); this.quad([x0, y - .055, z0], [x1, y - .055, z0], [x1, y - .055, z1], [x0, y - .055, z1], '#fff3d6', 'lamp'); }
  cyl(x, z, r, y0, y1, color, mat = 'wall', n = 20) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, y) => [x + Math.sin(t) * r, y, z + Math.cos(t) * r]; this.quad(p(a, y0), p(b, y0), p(b, y1), p(a, y1), color, mat); const N = this.m[mat].n; [a, b, b, a].forEach((t, k) => N.splice(N.length - 12 + k * 3, 3, Math.sin(t), 0, Math.cos(t))); } return this; }
  build(mats, sign) { const g = new T.Group(); for (const k in this.m) { const q = this.m[k], b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); b.setAttribute('color', new T.Float32BufferAttribute(q.c, 3)); b.setIndex(q.i); const m = new T.Mesh(b, mats[k]); m.name = 'shell_' + k; g.add(m); } if (sign) g.add(sign.build()); return g; }
}

const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';
/** 招牌：一組共用一張畫布，全部是自創文字和圖案 */
export class Signs {
  constructor(size = 1024) { this.s = size; this.c = Object.assign(document.createElement('canvas'), { width: size, height: size }); this.g = this.c.getContext('2d'); this.x = 2; this.y = 2; this.row = 0; this.p = []; this.u = []; this.n = []; this.i = []; this.cache = new Map(); this.list = []; }
  slot(w, h, key, draw) { if (this.cache.has(key)) return this.cache.get(key); if (this.x + w + 4 > this.s) { this.x = 2; this.y += this.row + 4; this.row = 0; } if (this.y + h > this.s) console.warn('招牌畫布不夠大', key); const { g } = this; g.save(); g.translate(this.x, this.y); g.beginPath(); g.rect(-1, -1, w + 2, h + 2); g.clip(); draw(g, w, h); g.restore(); const r = [this.x / this.s, 1 - (this.y + h) / this.s, (this.x + w) / this.s, 1 - this.y / this.s]; this.x += w + 4; this.row = Math.max(this.row, h); this.cache.set(key, r); return r; }
  /** at：中心，rot：朝向角度（0 朝南、90 朝東、180 朝北、270 朝西），tilt：沿長邊的斜率 */
  put(uv, at, w, h, rot, tilt = 0) { const a = rot * Math.PI / 180, X = [Math.cos(a), 0, -Math.sin(a)], o = this.p.length / 3; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(at[0] + X[0] * sx * w / 2, at[1] + sy * h / 2 + sx * w / 2 * tilt, at[2] + X[2] * sx * w / 2); this.n.push(Math.sin(a), 0, Math.cos(a)); this.u.push(sx < 0 ? uv[0] : uv[2], sy < 0 ? uv[1] : uv[3]); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  text(t, at, w, h, rot, { bg = C.teal, fg = C.white, small = '', bar = '' } = {}) { const K = 150; const uv = this.slot(Math.round(w * K), Math.round(h * K), [t, w, h, bg, small].join(), (g, W, H) => { g.fillStyle = bg; g.fillRect(-2, -2, W + 4, H + 4); if (bar) { g.fillStyle = bar; g.fillRect(-2, H * .88, W + 4, H); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = H * (small ? .5 : .6); g.font = `700 ${f}px ${FONT}`; const m = g.measureText(t).width; if (m > W * .9) { f *= W * .9 / m; g.font = `700 ${f}px ${FONT}`; } g.fillText(t, W / 2, H * (small ? .38 : .52)); if (small) { let q = H * .24; g.font = `500 ${q}px ${FONT}`; const k = g.measureText(small).width; if (k > W * .9) g.font = `500 ${q * W * .9 / k}px ${FONT}`; g.fillText(small, W / 2, H * .76); } }); this.list.push({ t, at, w, h, rot }); this.put(uv, at, w, h, rot); }
  /** 地面箭頭：平貼地板，不會和任何吊牌互相遮住。dir 是箭頭指的方向（0 北、90 西、180 南、270 東） */
  ground(t, x, y, z, dir, w = 2.4, h = 1.2) { const uv = this.slot(300, 150, 'ground' + t, (g, W, H) => { g.fillStyle = C.navy; g.fillRect(-2, -2, W + 4, H + 4); g.strokeStyle = C.white; g.lineWidth = 5; g.strokeRect(6, 6, W - 12, H - 12); g.fillStyle = C.white; g.beginPath(); g.moveTo(W / 2, 16); g.lineTo(W / 2 + 34, 54); g.lineTo(W / 2 + 12, 54); g.lineTo(W / 2 + 12, 76); g.lineTo(W / 2 - 12, 76); g.lineTo(W / 2 - 12, 54); g.lineTo(W / 2 - 34, 54); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 50px ${FONT}`; g.fillText(t, W / 2, H * .74); });
    const a = dir * Math.PI / 180, X = [Math.cos(a), -Math.sin(a)], U = [-Math.sin(a), -Math.cos(a)], o = this.p.length / 3; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(x + X[0] * sx * w / 2 + U[0] * sy * h / 2, y, z + X[1] * sx * w / 2 + U[1] * sy * h / 2); this.n.push(0, 1, 0); this.u.push(sx < 0 ? uv[0] : uv[2], sy < 0 ? uv[1] : uv[3]); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  poster(k, at, w, h, rot, tilt) { const D = [['#2c5d7c', '海風慢車', '週末出發'], ['#c8673a', '熱湯麵節', '暖暖一碗'], ['#3f7a5c', '綠手指市集', '帶盆花回家'], ['#7b5a8c', '夜光音樂會', '在月台唱歌'], ['#c79a35', '讀書週', '等車讀一頁'], ['#35606b', '靠右站穩', '緊握扶手']][k % 6];
    const uv = this.slot(170, 250, 'poster' + k % 6, (g, W, H) => { g.fillStyle = D[0]; g.fillRect(-2, -2, W + 4, H + 4); g.fillStyle = 'rgba(243,239,226,.92)'; g.beginPath(); g.arc(W / 2, H * .38, W * .3, 0, 7); g.fill(); g.fillStyle = D[0]; g.strokeStyle = D[0]; g.lineWidth = 7; g.lineCap = 'round'; const x = W / 2, y = H * .38, q = k % 6; g.beginPath();
      if (q === 0) { g.ellipse(x - 4, y + 4, 34, 20, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 26, y); g.lineTo(x + 44, y - 20); g.lineTo(x + 40, y + 14); g.fill(); } else if (q === 1) { g.arc(x, y, 32, 0, Math.PI); g.fill(); for (const d of [-14, 0, 14]) { g.beginPath(); g.moveTo(x + d, y - 12); g.quadraticCurveTo(x + d + 8, y - 22, x + d, y - 34); g.stroke(); } } else if (q === 2) { g.moveTo(x, y + 34); g.lineTo(x, y - 6); g.stroke(); g.beginPath(); g.ellipse(x - 16, y - 12, 18, 9, .6, 0, 7); g.ellipse(x + 16, y - 20, 18, 9, -.6, 0, 7); g.fill(); } else if (q === 3) { g.ellipse(x - 12, y + 22, 12, 9, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 2, y + 20); g.lineTo(x - 2, y - 28); g.lineTo(x + 22, y - 18); g.stroke(); } else if (q === 4) { g.rect(x - 36, y - 20, 33, 42); g.rect(x + 3, y - 20, 33, 42); g.fill(); } else { g.moveTo(x - 34, y + 24); g.lineTo(x - 10, y + 24); g.lineTo(x - 10, y); g.lineTo(x + 14, y); g.lineTo(x + 14, y - 24); g.lineTo(x + 36, y - 24); g.stroke(); }
      g.fillStyle = C.white; g.textAlign = 'center'; g.font = `700 29px ${FONT}`; g.fillText(D[1], W / 2, H * .78); g.font = `500 17px ${FONT}`; g.fillText(D[2], W / 2, H * .9); }); this.put(uv, at, w, h, rot, tilt); }
  build() { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); b.setIndex(this.i); const t = new T.CanvasTexture(this.c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(b, new T.MeshStandardMaterial({ map: t, roughness: .6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 })); m.name = 'shell_sign'; return m; }
}

/** 每區的外殼。回傳 { solid, roof }，roof 是總覽時要藏起來的天花 */
export function zoneShell(Z, i, mats, wells) {
  const g = new Geo(), r = new Geo(), s = new Signs(), { x0, x1, z0, z1, h } = Z;
  // 接手扶梯井的那面端牆，中間留門洞
  /** 吊牌：rot 是正面朝向；back 是背面的字 */
  const hang = (t, x, z, w, rot, o, back = t) => { g.box(x - (rot % 180 ? .05 : w / 2), x + (rot % 180 ? .05 : w / 2), 2.35, 2.8, z - (rot % 180 ? w / 2 : .05), z + (rot % 180 ? w / 2 : .05), C.dark); for (const d of [0, 180]) s.text(d ? back : t, [x + Math.sin((rot + d) * Math.PI / 180) * .056, 2.575, z + Math.cos((rot + d) * Math.PI / 180) * .056], w - .06, .4, rot + d, o); for (const q of [-.4, .4]) g.box(x + (rot % 180 ? -.015 : q * w - .015), x + (rot % 180 ? .015 : q * w + .015), 2.8, h, z + (rot % 180 ? q * w - .015 : -.015), z + (rot % 180 ? q * w + .015 : .015), C.steel); };
  for (const w of wells) if (w.low === i || w.high === i) { const e = w.side > 0, hw = HALF[i], down = w.high === i, hole = [[hw - DOOR.half, hw + DOOR.half, DOOR.h]]; if (e) g.wall(w.x, -hw, w.x, hw, 3, { holes: hole }); else g.wall(w.x, hw, w.x, -hw, 3, { holes: hole });
    // 每條主動線只有這一塊方向牌（其他都改成地面箭頭），不會互相遮住，方向也不會矛盾
    const big = h > 3.5, W2 = big ? 4 : 3.1, H2 = big ? .8 : .44, y = big ? 3.0 : 2.75; if (big) g.box(w.x - w.side * .03, w.x, y - H2 / 2 - .04, y + H2 / 2 + .04, -W2 / 2 - .04, W2 / 2 + .04, C.dark);
    s.text(down ? '往 月台' : '往 地面出口', [w.x - w.side * .05, y, 0], W2, H2, e ? 270 : 90, { bg: down ? C.navy : C.teal, bar: C.org }); }
  if (i === 0) {
    const E = 6 - PF, W = 10 - PF, e = E + .15; // 月台邊、側牆
    r.ceil(x0, x1, -E - .2, E + .2, h, { every: 2.7 }); g.floor(x0, x1, -.52, .52, .002); g.wall(x0, E, x0, -E);
    for (const q of [-1, 1]) { r.quad([x0 - 3, h, q > 0 ? E + .2 : -W], [x1 + 3, h, q > 0 ? E + .2 : -W], [x1 + 3, h, q > 0 ? W : -E - .2], [x0 - 3, h, q > 0 ? W : -E - .2], C.dark); r.box(x0, x1, 2.55, h, q * (E + .02), q * (E + .26), C.teal);
      for (let x = x0 + 4; x < x1; x += 12) s.text(q > 0 ? '1 月台　列車停靠中' : '2 月台　今日已收班', [x + 2, 2.77, q * E], 3.2, .3, q > 0 ? 180 : 0, { bg: C.teal });
      // 蓋住月台門模型上固定的「2 分」
      for (const [id, x] of Z.items) if (id.endsWith('pf_psd') && Z.items.find(t => t[0] === id && t[1] === x)) s.text(q > 0 ? '末班車　01:00 開' : '末班車已開出', [x, 2.3, q * (E - .062)], 1.94, .3, q > 0 ? 180 : 0, { bg: C.black, fg: '#f2c14e' });
      for (const [x, d] of [[x0, -1], [x1, 1]]) { const a = q > 0 ? e : -W, b = q > 0 ? W : -e, X = x + d * 3; g.box(x, x + d * .12, 0, h, q * E, q * (E + .3), C.cream2); /* 隧道口 */ if (d > 0) g.quad([X, -1.35, a], [X, -1.35, b], [X, h, b], [X, h, a], '#121416'); else g.quad([X, -1.35, b], [X, -1.35, a], [X, h, a], [X, h, b], '#121416');
        const [p, t] = d > 0 ? [x, X] : [X, x]; g.quad([p, -1.35, a], [t, -1.35, a], [t, h, a], [p, h, a], '#4b4a45').quad([t, -1.35, b], [p, -1.35, b], [p, h, b], [t, h, b], '#4b4a45').quad([p, -1.3, b], [t, -1.3, b], [t, -1.3, a], [p, -1.3, a], '#3c3a36'); } }
    s.text('末班車　往 珊瑚港　01:00 開', [x0 + .02, 2.2, 0], 3.6, .6, 90, { bg: C.black, fg: '#f2c14e' }); for (const q of [-1, 1]) s.poster(q + 2, [x0 + .02, 1.1, q * .9], .8, 1.15, 90, 0);
    // 南側軌道床與側牆（只從車窗看得到）
    const n = W - .05, m = W - .07; g.quad([x0, -1.25, W], [x1, -1.25, W], [x1, -1.25, E], [x0, -1.25, E], '#6d675b'); for (const z of [7.4 - PF, 8.6 - PF]) g.box(x0, x1, -1.25, -1.08, z - .04, z + .04, C.steel); g.quad([x1, -1.35, n], [x0, -1.35, n], [x0, .7, n], [x1, .7, n], '#8d8676').quad([x1, .7, n], [x0, .7, n], [x0, 3, n], [x1, 3, n], C.cream);
    for (let x = x0; x < x1 - .1; x += .5) for (let k = 0; k < 4; k++) { const v = .5 + .5 * Math.sin(x * .7) * Math.sin(x * .23 + 1); g.quad([x + .48, .9 + k * .3, m], [x + .02, .9 + k * .3, m], [x + .02, 1.18 + k * .3, m], [x + .48, 1.18 + k * .3, m], k < 1 ? '#7fb9ac' : k < v * 4 ? '#3f6d8c' : '#efe7d6'); }
  }
  if (i === 1) {
    for (const [a, b] of [[-6, -2], [2, 6]]) g.floor(x0, x1, a, b); r.ceil(x0, x1, z0, z1, h);
    for (const [x, t, bg] of [[6, '男廁', '#3b6ea5'], [10, '女廁', '#c25563']]) s.text(t, [x, 2.72, 5.8], 1.0, .34, 180, { bg });
    g.wall(12, 7.6, 4, 7.6); g.wall(4, 7.6, 4, 6); g.wall(12, 6, 12, 7.6); g.floor(4, 12, 6, 7.6, -.002, '#b9c9c4'); r.ceil(4, 12, 6, 7.6, h, { lamp: '' });
    g.quad([12, .9, -6.5], [16, .9, -6.5], [16, 2.4, -6.5], [12, 2.4, -6.5], '#8d7a60');
    g.box(15.65, 16.75, .42, .92, 4.54, 4.6, C.teal); s.text('鯨尾站　服務台', [16.2, .67, 4.535], 1.06, .46, 180, { bg: C.teal });
    hang('請刷卡進站', 20, 0, 3.0, 270, { bg: C.teal }, '往 地面出口'); for (const x of [6, 13, 27, 34]) s.ground('月台', x, .016, 0, 270);
    for (const q of [-1, 1]) g.box(20 + q * .95 - .03, 20 + q * .95 + .03, .25, .95, SHUT[0] + .04, SHUT[1] - .04, C.org); s.text('暫停使用', [18.99 + .02, .6, (SHUT[0] + SHUT[1]) / 2], 1.6, .5, 270, { bg: C.org }); s.text('暫停使用', [20.985, .6, (SHUT[0] + SHUT[1]) / 2], 1.6, .5, 90, { bg: C.org });
  }
  if (i === 2) {
    for (const [a, b] of [[-2.5, -2], [2, 2.5]]) g.floor(x0, x1, a, b); g.floor(12, 16, -10.5, -2.5, .001); r.ceil(x0, x1, -2.5, 2.5, h, { every: 2.5 }); for (const q of [-1, 1]) r.quad([x0, h - .01, q > 0 ? 2.5 : -3.12], [x1, h - .01, q > 0 ? 2.5 : -3.12], [x1, h - .01, q > 0 ? 3.12 : -2.5], [x0, h - .01, q > 0 ? 3.12 : -2.5], C.ceil); r.ceil(12, 16, -10.5, -2.5, h, { lamp: 'z' });
    const part = (x, q, d) => g.box(x - .06, x + .06, 0, h, q * 2.5, q * d, C.cream2, 'wall');
    const shops = Z.items.filter(t => t[0].startsWith('mod_town_shop_')); for (const [, x, z] of shops) for (const d of [-2, 2]) part(x + d, Math.sign(z), 4.9);
    for (const k in NICHE) { const x = +k, [q, name, tone] = NICHE[k], t = new T.Color(tone), lite = '#' + t.clone().lerp(new T.Color('#efe4cc'), .55).getHexString(); for (const d of [-2, 2]) part(x + d, q, 6.6); const f = q * 6.5;
      if (q < 0) g.quad([x - 2, 0, f], [x + 2, 0, f], [x + 2, h, f], [x - 2, h, f], lite).box(x - 2, x + 2, 0, .9, f, f + .05, tone); else g.quad([x + 2, 0, f], [x - 2, 0, f], [x - 2, h, f], [x + 2, h, f], lite).box(x - 2, x + 2, 0, .9, f, f - .05, tone);
      g.floor(x - 2, x + 2, Math.min(q * 2.5, f), Math.max(q * 2.5, f), .001, lite, .8); r.ceil(x - 2, x + 2, Math.min(q * 2.5, f), Math.max(q * 2.5, f), h, { lamp: 'x' }); g.box(x - 1.94, x + 1.94, 2.35, h, q * 2.5, q * 2.66, tone); s.text(name, [x, 2.68, q * 2.485], 2.8, .5, q > 0 ? 180 : 0, { bg: tone }); }
    // 岔路盡頭：關著的鐵捲門
    for (let y = 0; y < 2.6; y += .16) g.box(12.1, 15.9, y, y + .145, -10.82, -10.76, '#8f8a7c'); s.text('整修中　請走大通道', [14, 1.5, -10.75], 2.4, .4, 0, { bg: C.org });
    for (const x of [8, 20, 31, 41]) s.ground('月台', x, .016, 0, 90);
  }
  if (i === 3) {
    for (const [a, b] of [[-6, -2], [2, 6]]) g.floor(x0, x1, a, b, 0, '#d9d0bd'); r.ceil(x0, x1, z0, z1, h, { every: 5 });
    // 三公尺牆上方補到四公尺
    g.wall(x1, 6, 32, 6, h, { plain: true, from: 3 }); g.wall(x0, 6, x0, -6, h, { plain: true, from: 3 }); g.wall(x1, -6, x1, 6, h, { plain: true, from: 3 });
    // 百貨入口：自創店名
    const P = '#7a4f63', L = '#e7d6c6'; g.box(20, 32, 3.0, h, 6, 6.2, P); g.box(19.95, 20.35, 0, h, 5.9, 6.3, P); g.box(31.65, 32.1, 0, h, 5.9, 6.3, P); s.text('鯨尾百貨', [26, 3.5, 5.98], 5.2, .74, 180, { bg: P, fg: '#f6dfae' });
    g.floor(20, 32, 6, 10, .001, '#e3d9cb', .8); g.quad([32, 0, 10], [20, 0, 10], [20, h, 10], [32, h, 10], L).quad([20, 0, 10], [20, 0, 6], [20, h, 6], [20, h, 10], L).quad([32, 0, 6], [32, 0, 10], [32, h, 10], [32, h, 6], L).box(20, 32, 0, .3, 9.94, 10, P); r.ceil(20, 32, 6, 10, h, { every: 5 });
    s.text('今日已打烊', [26, 2.5, 9.97], 2.6, .42, 180, { bg: P });
    // 候車室
    g.wall(17, 2, 17, -2); g.wall(17, -2, 20, -2); g.wall(20, 2, 17, 2); g.floor(17, 20, -2, 2, .001); r.ceil(17, 20, -2, 2, 3);
    for (const [x, z] of COLS) { g.cyl(x, z, .42, 0, h, C.cream).cyl(x, z, .45, 2.1, 2.36, C.teal).cyl(x, z, .46, 0, .16, C.dark).cyl(x, z, .5, h - .2, h, C.cream2); }
    s.text('轉運站　公車月台', [26, 3.55, -5.75], 3.6, .4, 0, { bg: C.navy }); s.text('轉運站　公車月台', [38, 3.55, -5.75], 3.6, .4, 0, { bg: C.navy });
    s.ground('月台', 26, .016, -3.6, 180); for (const x of [30, 37, 44]) s.ground('月台', x, .016, 0, 270);
    g.quad([40, .9, 6.5], [36, .9, 6.5], [36, 2.4, 6.5], [40, 2.4, 6.5], '#8d7a60');
    s.text('鯨尾站', [32, 3.6, -6.35], 3.6, .62, 180, { bg: C.teal, bar: C.org });
    // 街道（深夜）：暗色街景、亮著的窗戶和路燈
    g.floor(x0 - 4, x1 + 4, -10, -6.1, -.004, '#6f6a62'); g.box(x0 - 24, x1 + 24, -.4, -.03, -56, -10, '#34363c', 'wall');
    const B = ['#4a3b38', '#38424a', '#4b4436', '#333d4e', '#463b48', '#3b4438']; for (let k = 0; k < 9; k++) { const x = x0 - 20 + k * 8, H = 8 + 7 * rnd(k, 3), z = -25 - 3 * rnd(k, 9); g.box(x, x + 7.2, 0, H, z - 6, z, B[k % 6], 'wall'); for (let y = 1.6; y < H - 1.4; y += 2.4) for (let q = .8; q < 6; q += 2) { const on = rnd(k, y, q) > .55; g.quad([x + q, y, z + .02], [x + q + 1.2, y, z + .02], [x + q + 1.2, y + 1.3, z + .02], [x + q, y + 1.3, z + .02], on ? '#e8c37a' : '#1f2632', on ? 'lamp' : 'plastic'); } }
    for (const x of [22, 33, 44]) { g.box(x - .06, x + .06, 0, 5, -10.06, -9.94, '#2a2d31'); g.box(x - .06, x + .06, 4.9, 5, -10, -9, '#2a2d31'); g.quad([x - .16, 4.88, -9.5], [x + .16, 4.88, -9.5], [x + .16, 4.88, -8.9], [x - .16, 4.88, -8.9], '#ffe9b8', 'lamp'); }
  }
  return { solid: g.build(mats, s), roof: r.build(mats), signs: s.list };
}

const STEP = .4;
/** 手扶梯井：兩端轉折小廳、斜井、三道手扶梯（兩道往下、一道往上）、兩端的門 */
export function wellShell(w, i, mats) {
  const g = new Geo(), r = new Geo(), s = new Signs(), rs = new Signs() /* 掛在橫梁上的牌子，和橫梁一起跟著天花收起來 */, S = w.side, X = w.x, H = 3, zl = w.z, zh = w.z - w.len - 6, y0 = w.y, y1 = w.y + w.rise, a = zl - 3, b = a - w.len, lx = Math.min(X + S * SHAFT.in, X + S * (SHAFT.in + SHAFT.w)), rx = lx + SHAFT.w, base = v => () => v, xi = X + S * .16, xo = X + S * SHAFT.lobby, hole = [[3 - DOOR.half, 3 + DOOR.half, DOOR.h]];
  const W = (ax, az, bx, bz, o) => g.wall(ax, az, bx, bz, H, o), E = S > 0;
  for (const [z, y] of [[zl, y0], [zh, y1]]) { // 小廳：內側有門、外側實牆
    const o = { base: base(y) }; if (E) { W(xi, z + 3, xi, z - 3, { ...o, holes: hole }); W(xo, z - 3, xo, z + 3, o); } else { W(xi, z - 3, xi, z + 3, { ...o, holes: hole }); W(xo, z + 3, xo, z - 3, o); }
    g.floor(Math.min(xi, xo), Math.max(xi, xo), z - 3, z + 3, y); r.ceil(Math.min(xi, xo), Math.max(xi, xo), z - 3, z + 3, y + H, { every: 3 });
  }
  const L = Math.min(xi, xo), R = Math.max(xi, xo);
  W(R, zl + 3, L, zl + 3, { base: base(y0) }); W(L, zh - 3, R, zh - 3, { base: base(y1) }); // 兩端
  for (const [p, q] of [[L, lx], [rx, R]]) if (q - p > .05) { W(p, a, q, a, { base: base(y0) }); W(q, b, p, b, { base: base(y1) }); }
  // 斜井兩側牆與天花
  const n = 26, pf = t => y0 + profile(w, t); W(lx, a, lx, b, { base: u => pf(u), slope: true });
  W(rx, b, rx, a, { base: u => pf(w.len - u), slope: true });
  for (let k = 0; k < n; k++) { const t0 = w.len * k / n, t1 = w.len * (k + 1) / n, c0 = pf(t0) + H, c1 = pf(t1) + H; r.quad([lx, c1, a - t1], [rx, c1, a - t1], [rx, c0, a - t0], [lx, c0, a - t0], C.ceil, 'wall', k % 2 ? 1 : .95); if (k % 4 === 1) for (const q of [1.25, 3.75]) r.quad([lx + q - .5, c1 - .02, a - t1], [lx + q + .5, c1 - .02, a - t1], [lx + q + .5, c0 - .02, a - t0], [lx + q - .5, c0 - .02, a - t0], '#fff3d6', 'lamp'); }
  // 手扶梯側板、玻璃、扶手
  const lanes = [1, 2.5, 4].map((d, k) => ({ x: lx + d, dir: k === 2 ? 1 : -1 })); // dir 1 往上（往北）、-1 往下
  const strip = (x0, x1, v0, v1, color, mat, t0 = -.35, t1 = w.len + .35, seg = 30) => { for (let k = 0; k < seg; k++) { const p = t0 + (t1 - t0) * k / seg, q = t0 + (t1 - t0) * (k + 1) / seg, A = pf(p), B = pf(q), za = a - p, zb = a - q; g.quad([x0, A + v1, za], [x1, A + v1, za], [x1, B + v1, zb], [x0, B + v1, zb], color, mat, 1.05); g.quad([x1, A + v0, za], [x1, B + v0, zb], [x1, B + v1, zb], [x1, A + v1, za], color, mat, .92); g.quad([x0, B + v0, zb], [x0, A + v0, za], [x0, A + v1, za], [x0, B + v1, zb], color, mat, .92); if (k === 0) g.quad([x0, A + v0, za], [x1, A + v0, za], [x1, A + v1, za], [x0, A + v1, za], color, mat); if (k === seg - 1) g.quad([x1, B + v0, zb], [x0, B + v0, zb], [x0, B + v1, zb], [x1, B + v1, zb], color, mat); } };
  for (const [p, q] of [[lx, lx + .46], [lx + 1.54, lx + 1.96], [lx + 3.04, lx + 3.46], [lx + 4.54, rx]]) { strip(p, q, -.05, .26, C.steel, 'plastic'); const e = p === lx ? [q - .09] : q === rx ? [p + .09] : [p + .09, q - .09]; for (const x of e) { strip(x - .008, x + .008, .26, .92, '#bcd8d4', 'glass'); strip(x - .045, x + .045, .9, .98, C.black, 'rubber', -.45, w.len + .45); } }
  for (const l of lanes) for (const [t, y] of [[-.1, y0], [w.len + .1, y1]]) { g.box(l.x - .54, l.x + .54, y - .01, y + .006, a - t - .45, a - t + .45, '#a9afb2', 'metal'); g.box(l.x - .54, l.x + .54, y, y + .008, a - t - .03, a - t + .03, C.yel); }
  // 方向牌與海報
  for (const l of lanes) { const up = l.dir > 0; rs.text(up ? '↑' : '×', [l.x, y0 + 2.72, a + .03], .5, .4, 0, { bg: up ? C.teal : '#a8473a' }); rs.text(up ? '×' : '↓', [l.x, y1 + 2.72, b - .03], .5, .4, 180, { bg: up ? '#a8473a' : C.teal }); }
  r.box(lx, rx, y0 + 2.5, y0 + H, a - .02, a + .02, C.dark); r.box(lx, rx, y1 + 2.5, y1 + H, b - .02, b + .02, C.dark);
  for (let k = 0; k < 3; k++) { const t = w.flat + w.run * (.2 + .3 * k), tl = w.rise / w.run; s.poster(i * 2 + k, [lx + .03, pf(t) + 1.65, a - t], .8, 1.15, 90, tl); s.poster(i * 2 + k + 3, [rx - .03, pf(t) + 1.65, a - t], .8, 1.15, 270, -tl); }
  s.poster(i + 1, [E ? xo - .03 : xo + .03, y0 + 1.45, zl], 1.0, 1.45, E ? 270 : 90, 0); s.poster(i + 4, [E ? xo - .03 : xo + .03, y1 + 1.45, zh], 1.0, 1.45, E ? 270 : 90, 0);
  const NM = ['月台', '穿堂層', '地下商店街', '出口大廳']; s.text(NM[w.low], [xi + S * .03, y0 + 2.76, zl], 2.4, .38, E ? 90 : 270, { bg: C.navy }); s.text(NM[w.high], [xi + S * .03, y1 + 2.76, zh], 2.4, .38, E ? 90 : 270, { bg: C.navy });
  // 門框
  for (const [z, y] of [[zl, y0], [zh, y1]]) { const p = Math.min(X - S * .04, xi + S * .04), q = Math.max(X - S * .04, xi + S * .04); for (const d of [-1, 1]) g.box(p, q, y, y + DOOR.h + .08, z + d * DOOR.half, z + d * (DOOR.half + .1), C.steel); g.box(p, q, y + DOOR.h, y + DOOR.h + .08, z - DOOR.half, z + DOOR.half, C.steel); g.quad([p, y - .003, z + DOOR.half], [q, y - .003, z + DOOR.half], [q, y - .003, z - DOOR.half], [p, y - .003, z - DOOR.half], C.steel); }
  const solid = g.build(mats, s), roof = r.build(mats, rs);
  // 會動的階梯
  const st = new Geo(), d = STEP / 2 - .006; st.box(-.52, .52, -.42, 0, -d, d, '#5b6165', 'metal'); st.quad([-.52, .003, d], [.52, .003, d], [.52, .003, d - .035], [-.52, .003, d - .035], C.yel, 'metal').quad([-.52, .003, -d + .035], [.52, .003, -d + .035], [.52, .003, -d], [-.52, .003, -d], C.yel, 'metal'); for (let k = -4; k <= 4; k++) st.quad([k * .11 - .012, .002, d - .04], [k * .11 + .012, .002, d - .04], [k * .11 + .012, .002, -d + .04], [k * .11 - .012, .002, -d + .04], '#3e4447', 'metal');
  const src = st.build(mats).children[0], per = Math.floor(w.len / STEP), steps = new T.InstancedMesh(src.geometry, mats.metal, per * 3); steps.name = 'steps'; steps.frustumCulled = false; const mt = new T.Matrix4();
  const move = time => { let k = 0; for (const l of lanes) { const o = ((time * l.dir) % STEP + STEP) % STEP; for (let j = 0; j < per; j++) { const t = (j * STEP + o) + (w.len - per * STEP) / 2; steps.setMatrixAt(k++, mt.makeTranslation(l.x, pf(t) - .001, a - t)); } } steps.instanceMatrix.needsUpdate = true; };
  // 兩端的霧面自動門：下一區沒載完就不開，也看不到後面
  const doors = [[zl, y0, w.low], [zh, y1, w.high]].map(([z, y, zone]) => { const grp = new T.Group(); const leaf = [-1, 1].map(q => { const e = new Geo(), hw = DOOR.half / 2 - .01; e.box(-.03, .03, .02, DOOR.h - .01, -hw, hw, '#c7d3cc', 'plastic'); e.box(-.036, .036, 1.0, 1.12, -hw, hw, C.teal, 'plastic'); e.box(-.05, .05, .85, 1.35, -q * hw + q * .06, -q * hw + q * .1, C.steel, 'plastic'); const m = e.build(mats); m.position.set(X + S * .08, y, z + q * DOOR.half / 2); grp.add(m); return { m, q, z: z + q * DOOR.half / 2 }; });
    const lab = (t, bg) => { const o = new Signs(256); for (const k of [90, 270]) o.text(t, [X + S * .08 + (k === 90 ? .042 : -.042), y + 1.72, z], 1.5, .3, k, { bg }); const m = o.build(); grp.add(m); return m; }; const wait = lab('前方準備中', C.org); return { grp, leaf, wait, x: X, z, y, zone, k: 0, set(k) { this.k = k; for (const l of leaf) l.m.position.z = l.z + l.q * k * (DOOR.half - .06); } }; });
  const root = new T.Group(); root.add(solid, roof, steps, ...doors.map(q => q.grp)); move(0);
  const col = wellHits(w);
  return { root, roof, steps, move, lanes, doors, col, a, b, lx, rx, zl, zh, y0, y1 };
}
