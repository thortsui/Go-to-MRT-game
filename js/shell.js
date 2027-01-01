// 用程式做的外殼：地板、磁磚牆、天花、招牌、手扶梯井。顏色照模型庫的車站模組配。
import * as T from 'three';
import { PF, SHUT, CEIL, GATES, BOOTH, VOID, LIFT, STAIR } from './layout.js';
import { DOOR, SHAFT, profile, wellGeo, wellHits, outline, doorsOf } from './space.js';
import { plaza, GOLD, pillars } from './plaza.js';
import { mat, panel, own, PANEL_KINDS } from './mats.js';
export { DOOR, SHAFT, profile };
export const C = { cream: '#e9dfc9', cream2: '#ddd0b5', grout: '#b9ab8f', teal: '#2f7a68', dark: '#40464a', ceil: '#ece6d8', ceil2: '#c9c0ae', floor: '#ddd3bf', floorG: '#a89d86', navy: '#2c4a66', org: '#d9762f', yel: '#e0ae3a', steel: '#8d959a', black: '#1b1e21', white: '#f3efe2' };
/** 每區的色系（依 D→C→B→A 的實景對照，見 工作日誌/2027-01-01_實景配色.md）。wall 是磁磚、band 是飾帶 */
const gold = { cream: '#cf9636', cream2: '#b27f2c', grout: '#9a8a72', teal: '#1f5c9c', navy: '#1d4f8a', floor: '#a3a39d', big: true, floorG: '#7f7d78' };
export const PAL = [gold, gold, { ...gold, cream: '#d6b263', cream2: '#c2a056', grout: '#b08d48', teal: '#2b2d31', navy: '#1c1e22', floor: '#b9b5ac', floorG: '#8b877f' }, { ...gold, cream: '#d2a850', floor: '#b7a684', floorG: '#8d7c5b' }];
const PAL_WELL = [gold, gold, gold];
const use = p => Object.assign(C, p);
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
  /** 用材質庫（js/mats.js）的材質畫一面；opt 是 mat() 的選項，不套頂點顏色 */
  mq(name, a, b, c, d, opt = '') { this.quad(a, b, c, d, '#ffffff', '@' + name + '|' + opt); if (opt === 'u') { const q = this.m['@' + name + '|u'], L = name === 'beads' ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) : 1; q.u.splice(-8, 8, 0, 0, L, 0, L, 1, 0, 1); } return this; } // 'u'：貼圖座標改成整片 0～1
  /** 材質庫的方塊（四面加頂） */
  mbox(name, x0, x1, y0, y1, z0, z1) { return this.mq(name, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]).mq(name, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]).mq(name, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]).mq(name, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]).mq(name, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); }
  /** 整面牆（由 A 走向 B，正面在右手邊）。holes：[起, 迄, 洞頂高]，洞頂到 h 就是整段不畫 */
  face(name, [ax, az, bx, bz], h, { holes = [], y = 0, off = 0 } = {}) { const L = Math.hypot(bx - ax, bz - az), P = (u, v) => [ax + (bx - ax) * u / L - (bz - az) / L * off, v, az + (bz - az) * u / L + (bx - ax) / L * off], put = (a, b, v) => { if (b - a > .01 && h - v > .01) this.mq(name, P(a, v), P(b, v), P(b, h), P(a, h)); }; let u = 0; for (const [a, b, t] of [...holes].sort((p, q) => p[0] - q[0])) { put(u, a, y); put(Math.max(a, u), b, Math.max(y, t)); u = Math.max(u, b); } put(u, L, y); return this; }
  /** 1 公尺方磚地板 */
  floor(x0, x1, z0, z1, y = 0, tone = C.floor, size = 1) {
    this.quad([x0, y - .012, z1], [x1, y - .012, z1], [x1, y - .012, z0], [x0, y - .012, z0], C.floorG); const g = .012, base = new T.Color(tone);
    for (let x = x0; x < x1 - .01; x += size) for (let z = z0; z < z1 - .01; z += size) { const a = Math.min(x + size, x1), b = Math.min(z + size, z1); this.quad([x + g, y, b - g], [a - g, y, b - g], [a - g, y, z + g], [x + g, y, z + g], base, 'wall', .94 + .1 * rnd(x, z)); } return this;
  }
  /** 磁磚牆：從 A 到 B，正面朝「由 A 看向 B 的右手邊」。base(u) 是腳下高度（u 為公尺），holes 是 [u0,u1,v1] 的門洞 */
  wall(ax, az, bx, bz, h = 3, { base = () => 0, holes = [], du = .8, plain = false, from = 0, slope = false } = {}) {
    const L = Math.hypot(bx - ax, bz - az), P = (u, v, o = 0) => [ax + (bx - ax) * u / L - (bz - az) / L * o, base(u) + v, az + (bz - az) * u / L + (bx - ax) / L * o];
    if (slope) for (let t = 0; t < L - .01; t += .2) { const a = t, b = Math.min(L, t + .2); this.quad(P(a, 0, -.015), P(b, 0, -.015), P(b, h + .08, -.015), P(a, h + .08, -.015), C.cream2); }
    const rows = plain ? [[from, h]] : [[from, .15], ...(C.big ? [[.15, 1.14], [1.14, 2.13]] : Array.from({ length: 6 }, (_, i) => [.15 + i * .33, .15 + (i + 1) * .33])), [2.13, 2.37], [2.37, 2.7], [2.7, h]].filter(r => r[1] > from + .01 && r[0] < h);
    if (C.big) du = 1.2; // 大片金屬面板，不錯縫
    rows.forEach(([v0, v1], r) => { v0 = Math.max(v0, from); v1 = Math.min(v1, h); const brick = !plain && v0 >= .14 && v1 < 2.72 && !(v0 > 2.1 && v0 < 2.3), cs = new Set([0, L]); if (brick) for (let u = C.big ? 0 : (r % 2) * du / 2; u < L; u += du) if (u > .02) cs.add(u); else; else for (let u = 1; u < L; u += 1) cs.add(u);
      let cuts = []; for (const o of holes) if (v0 < o[2] - .01) { cs.add(o[0]); cs.add(o[1]); cuts.push(o); } const l = [...cs].sort((a, b) => a - b);
      const tone = plain ? C.cream : v0 < .1 ? C.dark : v0 > 2.1 && v0 < 2.3 ? C.teal : C.cream, g = brick ? .008 : 0;
      for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1]; if (b - a < .015 || cuts.some(o => a > o[0] - .01 && b < o[1] + .01)) continue; const sh = brick ? (C.big ? .97 + .06 * rnd(ax + a, az + r, bx) : .93 + .12 * rnd(ax + a, az + r, bx)) : 1;
        const cut = [a + g]; if (slope) for (let t = Math.ceil((a + .03) * 5) / 5; t < b - .03; t += .2) cut.push(t); cut.push(b - g); for (let k = 0; k + 1 < cut.length; k++) this.quad(P(cut[k], v0 + g), P(cut[k + 1], v0 + g), P(cut[k + 1], v1 - g), P(cut[k], v1 - g), tone, C.big ? 'plastic' : 'wall', sh * (.86 + .14 * Math.min(1, v0 / 1.2))); if (brick && !slope) this.quad(P(a, v0, -.012), P(b, v0, -.012), P(b, v1, -.012), P(a, v1, -.012), C.grout); } }); return this;
  }
  /** 天花：只有朝下的一面，鏡頭高過天花時不會擋住。燈都平貼，不凸出來。
      station 灰色條板加長燈帶、mall 米色天花加暖光凹槽和嵌燈、gold 金光格子（自己會亮） */
  ceil(kind, x0, x1, z0, z1, y, along = 'x') {
    const d = (a, b, c, e, h, col, m) => this.quad([a, h, c], [b, h, c], [b, h, e], [a, h, e], col, m), X = x1 - x0, Z = z1 - z0; if (kind === 'gold') return this.mq('goldCeil', [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
    if (kind === 'white' || kind === 'yellow') return this.mq(kind === 'white' ? 'whiteCeil' : 'glossYellow', [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], kind === 'white' && along === 'z' ? 'z' : '');
    if (kind === 'station') { this.mq('stationCeil', [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]); const W = along === 'x' ? Z : X, L = along === 'x' ? X : Z, n = Math.max(1, Math.round(W / 2.9)); for (let i = 0; i < n; i++) for (let t = .4; t + .8 < L; t += 4) { const c = W * (i + .5) / n, e = Math.min(L - .4, t + 3.4); for (const [w, h, col, m] of [[.16, y - .006, '#55524b', 'wall'], [.1, y - .012, '#f6e9c8', 'lamp']]) along === 'x' ? d(x0 + t - (w - .1), x0 + e + (w - .1), z0 + c - w, z0 + c + w, h, col, m) : d(x0 + c - w, x0 + c + w, z0 + t - (w - .1), z0 + e + (w - .1), h, col, m); } return this; }
    d(x0, x1, z0, z1, y, '#e6d3ae', 'wall'); const nx = Math.max(1, Math.round(X / 4)), nz = Math.max(1, Math.round(Z / 5)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + X * i / nx, b = x0 + X * (i + 1) / nx, c = z0 + Z * j / nz, e = z0 + Z * (j + 1) / nz; d(a + .5, b - .5, c + .9, e - .9, y - .006, '#a87b3a', 'wall'); d(a + .56, b - .56, c + .96, e - .96, y - .012, '#eccb86', 'lamp'); d(a + .86, b - .86, c + 1.26, e - 1.26, y - .018, '#e9dcc0', 'wall'); for (const z of [c + .45, e - .45]) for (const x of [(a + b) / 2 - 1, (a + b) / 2 + 1]) { d(x - .11, x + .11, z - .11, z + .11, y - .006, '#9a8a6c', 'wall'); d(x - .075, x + .075, z - .075, z + .075, y - .012, '#fbf0d2', 'lamp'); } } return this;
  }
  cyl(x, z, r, y0, y1, color, mat = 'wall', n = 20) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, y) => [x + Math.sin(t) * r, y, z + Math.cos(t) * r]; this.quad(p(a, y0), p(b, y0), p(b, y1), p(a, y1), color, mat); const N = this.m[mat].n; [a, b, b, a].forEach((t, k) => N.splice(N.length - 12 + k * 3, 3, Math.sin(t), 0, Math.cos(t))); } return this; }
  build(mats, sign) { const g = new T.Group(); for (const k in this.m) { const q = this.m[k], b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); b.setAttribute('color', new T.Float32BufferAttribute(q.c, 3)); b.setIndex(q.i); const [nm, op] = k.slice(1).split('|'), m = new T.Mesh(b, k[0] === '@' ? mat(nm, op ? op === '1' ? { motif: 1 } : { [op === 'u' ? 'geoUV' : 'lamp']: op === 'u' || op } : {}) : mats[k]); m.name = 'shell_' + k; g.add(m); } if (sign) g.add(sign.build()); return g; }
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
  ground(t, x, y, z, dir, w = 2.4, h = 1.2) { const uv = this.slot(300, 150, 'ground' + t, (g, W, H) => { g.fillStyle = '#0f5fb0'; g.fillRect(-2, -2, W + 4, H + 4); g.strokeStyle = C.white; g.lineWidth = 5; g.strokeRect(6, 6, W - 12, H - 12); g.fillStyle = C.white; g.beginPath(); g.moveTo(W / 2, 16); g.lineTo(W / 2 + 34, 54); g.lineTo(W / 2 + 12, 54); g.lineTo(W / 2 + 12, 76); g.lineTo(W / 2 - 12, 76); g.lineTo(W / 2 - 12, 54); g.lineTo(W / 2 - 34, 54); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 50px ${FONT}`; g.fillText(t, W / 2, H * .74); });
    const a = dir * Math.PI / 180, X = [Math.cos(a), -Math.sin(a)], U = [-Math.sin(a), -Math.cos(a)], o = this.p.length / 3; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(x + X[0] * sx * w / 2 + U[0] * sy * h / 2, y, z + X[1] * sx * w / 2 + U[1] * sy * h / 2); this.n.push(0, 1, 0); this.u.push(sx < 0 ? uv[0] : uv[2], sy < 0 ? uv[1] : uv[3]); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  /** 空白廣告框：只留燈箱和框，不放內容 */
  poster(k, at, w, h, rot, tilt) { const uv = this.slot(170, 250, 'blank', (g, W, H) => { g.fillStyle = '#85898c'; g.fillRect(-2, -2, W + 4, H + 4); const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#f6f3e8'); q.addColorStop(1, '#dedbcf'); g.fillStyle = q; g.fillRect(12, 12, W - 24, H - 24); }); this.put(uv, at, w, h, rot, tilt); }
  build() { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); b.setIndex(this.i); const t = new T.CanvasTexture(this.c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(b, new T.MeshStandardMaterial({ map: t, roughness: .6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 })); m.name = 'shell_sign'; return m; }
}

const D2 = Math.PI / 180, FULL = /goldGlassWall|goldDeepWall/;
/** 把一區的面板烤成一組網格：同一種材質只畫一次。每筆 [種類, x, z, 轉幾度, 寬, 高, 選項]；廣告框和花紋離地 0.45 公尺 */
function bake(list) {
  const by = new Map(), M = new T.Matrix4(), put = (kind, w, h, opt, x, y, z, rot) => { const k = PANEL_KINDS.includes(kind) ? kind : 'goldGlassWall', o = panel(k, w, h, opt), a = rot * D2; M.makeRotationY(a).setPosition(x + Math.sin(a) * .015, y, z + Math.cos(a) * .015); o.updateMatrixWorld(true); o.traverse(m => { if (!m.isMesh) return; const g = m.geometry.applyMatrix4(m.matrixWorld).applyMatrix4(M), q = by.get(m.material) || by.set(m.material, { p: [], n: [], u: [], i: [] }).get(m.material), s = q.p.length / 3, A = g.attributes, N = A.position.count; for (const [l, t, c] of [[q.p, A.position, 3], [q.n, A.normal, 3], [q.u, A.uv, 2]]) for (let i = 0; i < N * c; i++) l.push(t ? t.array[i] : 0); if (g.index) for (const i of g.index.array) q.i.push(i + s); else for (let i = 0; i < N; i++) q.i.push(i + s); g.dispose(); }); };
  for (const [kind, x, z, rot, w, h, opt = {}] of list) { put(kind, w, h, opt, x, /adFrame|pattern/.test(kind) ? .45 : 0, z, rot); if (FULL.test(kind)) put('goldSpill', w - .1, 1.9, {}, x, .013, z, rot); }
  const g = new T.Group(); for (const [m, q] of by) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); b.setIndex(q.i); const o = new T.Mesh(b, m); o.name = 'panel_' + m.name; if (m.transparent) o.renderOrder = m.name === 'goldSpill' ? 1 : 2; g.add(o); } return g;
}
/** 每區的外殼。回傳 { solid, roof }，roof 是總覽時要藏起來的天花 */
export function zoneShell(Z, i, mats) {
  use(PAL[i]);
  const g = new Geo(), r = new Geo(), far = new Geo(), s = new Signs(), { x0, x1, h } = Z, doors = doorsOf(i), out = outline(Z.rects);
  /** 吊牌：rot 是正面朝向；back 是背面的字 */
  const hang = (t, x, z, w, rot, o, back = t) => { g.box(x - (rot % 180 ? .05 : w / 2), x + (rot % 180 ? .05 : w / 2), 3.3, 3.75, z - (rot % 180 ? w / 2 : .05), z + (rot % 180 ? w / 2 : .05), C.dark); for (const d of [0, 180]) s.text(d ? back : t, [x + Math.sin((rot + d) * Math.PI / 180) * .056, 3.525, z + Math.cos((rot + d) * Math.PI / 180) * .056], w - .06, .4, rot + d, o); for (const q of [-.4, .4]) g.box(x + (rot % 180 ? -.015 : q * w - .015), x + (rot % 180 ? .015 : q * w + .015), 3.75, h, z + (rot % 180 ? q * w - .015 : -.015), z + (rot % 180 ? q * w + .015 : .015), C.steel); };
  // 地板：照外形分塊。第二塊是直的走道，倒影跟著轉向
  const X = [...new Set(Z.rects.flatMap(q => [q[0], q[1]]))].sort((a, b) => a - b), K = [...new Set(Z.rects.flatMap(q => [q[2], q[3]]))].sort((a, b) => a - b), FL = 'stoneFloor';
  if (i && i < 3) for (let u = 0; u + 1 < X.length; u++) for (let v = 0; v + 1 < K.length; v++) { const at = Z.rects.findIndex(q => q[0] <= X[u] && q[1] >= X[u + 1] && q[2] <= K[v] && q[3] >= K[v + 1]), lamp = at === 1 ? 'z' : ''; if (at < 0) continue; const a = X[u], b = X[u + 1], c = K[v], d = K[v + 1], L = (p, q, e, f) => q > p && f > e && g.mq(FL, [p, 0, f], [q, 0, f], [q, 0, e], [p, 0, e], lamp), V = VOID;
    if (i === 1 && a < V[0] && b > V[1] && c < V[2] && d > V[3]) { L(a, V[0], c, d); L(V[1], b, c, d); L(V[0], V[1], c, V[2]); L(V[0], V[1], V[3], d); } else L(a, b, c, d); r.ceil(i === 2 && d < 4 ? 'yellow' : 'white', a, b, c, d, h, lamp || 'x'); }
  // 外圍的牆：門、整面的玻璃金牆、小店和整片模組的位置留空
  const mods = Z.items.filter(t => /town_shop|tk_window|wl_|wc_front/.test(t[0])).map(t => [t[1], t[2] * (/town_shop/.test(t[0]) ? 2.5 / 4.5 : 1), t[3] || 0]), fulls = Z.panels.filter(p => FULL.test(p[0]));
  const wallAt = (q, H, nm, band) => { const [ax, az, bx, bz] = q, up = ax === bx, on = (x, z, rot) => (up ? rot % 180 === 90 && Math.abs(x - ax) < .05 : rot % 180 === 0 && Math.abs(z - az) < .05), L = Math.hypot(bx - ax, bz - az), U = (x, z) => up ? (z - az) * Math.sign(bz - az) : (x - ax) * Math.sign(bx - ax), holes = []; const add = (x, z, w, t) => { const u = U(x, z); if (u + w / 2 > 0 && u - w / 2 < L) holes.push([Math.max(0, u - w / 2), Math.min(L, u + w / 2), t]); };
    if (up) for (const d of doors) if (d[0] === ax) add(ax, d[1], DOOR.half * 2, DOOR.h); for (const m of mods) if (on(...m)) add(m[0], m[1], 4, 3); for (const p of fulls) if (on(p[1], p[2], p[3])) add(p[1], p[2], p[4], p[5] >= H ? H : p[5]);
    g.face(nm, q, H, { holes }); if (band) g.face('stationBand', q, 2.9, { holes: holes.filter(o => o[2] >= 2.9), y: 2.66, off: .014 }); const n = [-(bz - az) / L * -.22, (bx - ax) / L * -.22]; g.quad([bx, H, bz], [ax, H, az], [ax + n[0], H, az + n[1]], [bx + n[0], H, bz + n[1]], C.dark, 'plastic'); g.quad([ax, H, az], [bx, H, bz], [bx + n[0], H, bz + n[1]], [ax + n[0], H, az + n[1]], C.dark, 'plastic'); };
  if (!Z.open) for (const q of out) { wallAt(q, h, i === 2 && q[0] === 33 && q[2] === 33 ? 'whiteWall' : 'stationWall', i < 2); } else if (i === 0) for (const q of out) if (q[0] === q[2]) wallAt(q, h, 'stationWall', true);
  // 每條主動線只有這一塊方向牌（其他都改成地面箭頭），不會互相遮住，方向也不會矛盾
  for (const [x, z, side, low] of doors) { const big = h > 3.5, W2 = big ? 4 : 3.1, H2 = big ? .8 : .44, y = big ? 3.05 : 2.76; if (big) g.box(x - side * .03, x, y - H2 / 2 - .04, y + H2 / 2 + .04, z - W2 / 2 - .04, z + W2 / 2 + .04, C.dark); s.text(low ? '往 地面出口' : '往 月台', [x - side * .05, y, z], W2, H2, side > 0 ? 270 : 90, { bg: C.navy, fg: C.white, bar: C.org }); }
  if (i === 0) {
    const E = 6 - PF, W = 10 - PF, e = E + .15; // 月台邊、側牆
    r.ceil('station', x0, x1, -E - .1, E + .1, h); g.mq('stoneDark', [x0, .009, .95], [x1, .009, .95], [x1, .009, -.95], [x0, .009, -.95]);
    for (const q of [-1, 1]) { r.quad([x0 - 3, h, q > 0 ? E + .2 : -W], [x1 + 3, h, q > 0 ? E + .2 : -W], [x1 + 3, h, q > 0 ? W : -E - .2], [x0 - 3, h, q > 0 ? W : -E - .2], C.dark); g.box(x0, x1, 2.6, 3, q * (E + .02), q * (E + .26), C.teal);
      for (let x = x0 + 4; x < x1; x += 12) s.text(q > 0 ? '1 月台　列車停靠中' : '2 月台　今日已收班', [x + 2, 2.77, q * E], 3.2, .3, q > 0 ? 180 : 0, { bg: C.teal });
      // 蓋住月台門模型上固定的「2 分」
      for (const [id, x] of Z.items) if (id.endsWith('pf_psd') && Z.items.find(t => t[0] === id && t[1] === x)) s.text(q > 0 ? '末班車　01:00 開' : '末班車已開出', [x, 2.3, q * (E - .062)], 1.94, .3, q > 0 ? 180 : 0, { bg: C.black, fg: '#f2c14e' });
      for (const [x, d] of [[x0, -1], [x1, 1]]) { const a = q > 0 ? e : -W, b = q > 0 ? W : -e, X = x + d * 3; g.box(x, x + d * .12, 0, h, q * E, q * (E + .3), C.cream2); /* 隧道口 */ if (d > 0) g.quad([X, -1.35, a], [X, -1.35, b], [X, h, b], [X, h, a], '#121416'); else g.quad([X, -1.35, b], [X, -1.35, a], [X, h, a], [X, h, b], '#121416');
        const [p, t] = d > 0 ? [x, X] : [X, x]; g.quad([p, -1.35, a], [t, -1.35, a], [t, h, a], [p, h, a], '#4b4a45').quad([t, -1.35, b], [p, -1.35, b], [p, h, b], [t, h, b], '#4b4a45').quad([p, -1.3, b], [t, -1.3, b], [t, -1.3, a], [p, -1.3, a], '#3c3a36'); } }
    // 月台門上方：空白燈箱和金色大面板，上下各一道藍色飾帶
    for (const q of [-1, 1]) { const a = q * (E + .03), b = q * (E + .2); g.box(x0, x1, 3.0, 3.22, a, b, C.teal).box(x0, x1, 3.22, 4.5, q * (E + .09), b, C.grout); for (let x = x0; x < x1; x += 2) g.box(x + .05, x + 1.95, 3.3, 4.42, a, b, x % 12 < 4 ? GOLD.mid : GOLD.hi, 'plastic'); g.box(x0, x1, 3.2, 3.23, q * (E + .02), q * (E + .035), '#fff3d6', 'lamp'); }
    s.text('末班車　往 珊瑚港　01:00 開', [x1 - .03, 2.2, 0], 3.6, .6, 270, { bg: C.black, fg: '#f2c14e' });
    // 中央往上的手扶梯座：從左端往右升上去
    { const [a, b, c, d] = STAIR, n = 16, H = 3.3, y = k => H * k / n, x = k => a + (b - a) * k / n; for (const z of [c, d]) { const q = z > 0 ? 1 : -1, A = [a, 0, z], B = [b, 0, z], U = [b, H + .9, z], V = [a, .9, z]; if (q > 0) g.mq('escSteel', A, B, U, V); else g.mq('escSteel', B, A, V, U); const zi = z - q * .12; g.quad(...(q > 0 ? [V, U, [b, H + .9, zi], [a, .9, zi]] : [[a, .9, zi], [b, H + .9, zi], U, V]), C.black, 'rubber').quad(...(q > 0 ? [[b, 0, zi], [a, 0, zi], [a, .9, zi], [b, H + .9, zi]] : [[a, 0, zi], [b, 0, zi], [b, H + .9, zi], [a, .9, zi]]), '#70757a', 'plastic'); } for (let k = 0; k < n; k++) g.box(x(k), x(k + 1), y(k), y(k + 1), c + .12, d - .12, k % 2 ? '#4f5458' : '#5d6367', 'plastic'); g.box(a - .02, a + .03, .02, .06, c + .12, d - .12, C.yel); g.quad([b, 0, d], [b, 0, c], [b, H + .9, c], [b, H + .9, d], '#70757a', 'plastic'); }
    // 下側軌道床與側牆（只從車窗看得到）
    const n = W - .05, m = W - .07; g.quad([x0, -1.25, W], [x1, -1.25, W], [x1, -1.25, E], [x0, -1.25, E], '#6d675b'); for (const z of [7.4 - PF, 8.6 - PF]) g.box(x0, x1, -1.25, -1.08, z - .04, z + .04, C.steel); g.quad([x1, -1.35, n], [x0, -1.35, n], [x0, .7, n], [x1, .7, n], '#8d8676').quad([x1, .7, n], [x0, .7, n], [x0, 3, n], [x1, 3, n], C.cream);
  }
  if (i === 1) {
    for (const [x, z, t, bg] of [[40, 4.2, '男廁', '#3b6ea5'], [40, -4.2, '女廁', '#c25563']]) s.text(t, [x - .2, 2.72, z > 0 ? 2.2 : -2.2], 1.0, .34, 270, { bg });
    for (const z of [-4.2, .2]) g.quad([41.6, 0, z + 4], [41.6, 0, z], [41.6, 3, z], [41.6, 3, z + 4], '#d9dcd6').quad([40, .002, z + 4], [41.6, .002, z + 4], [41.6, .002, z], [40, .002, z], '#b9c9c4'); // 廁所門洞後面
    hang('請刷卡進站', GATES.x, 0, 3.0, 90, { bg: C.teal }, '往 地面出口');
    for (const q of [-1, 1]) g.box(GATES.x + q * .95 - .03, GATES.x + q * .95 + .03, .25, .95, SHUT[0] + .04, SHUT[1] - .04, C.org); for (const q of [-1, 1]) s.text('暫停使用', [GATES.x + q * .985, .6, (SHUT[0] + SHUT[1]) / 2], 1.6, .5, q > 0 ? 90 : 270, { bg: C.org });
    for (const [x, z, d] of [[37.2, 4.6, 0], [33.2, 0, 90], [20, -4, 90], [20, 4, 90], [5, 0, 90]]) s.ground('月台', x, .016, z, d);
    // 詢問亭
    { const [a, b, c, d] = BOOTH; g.mbox('escSteel', a, b, 0, 1.0, c, d).box(a - .06, b + .06, 1.0, 1.08, c - .06, d, '#e7e2d4'); g.mq('clearGlass', [b, 1.08, c], [a, 1.08, c], [a, 2.3, c], [b, 2.3, c]).mq('clearGlass', [a, 1.08, c], [a, 1.08, d], [a, 2.3, d], [a, 2.3, c]).mq('clearGlass', [b, 1.08, d], [b, 1.08, c], [b, 2.3, c], [b, 2.3, d]); for (const x of [a, b]) g.box(x - .04, x + .04, 1.08, 2.3, c - .04, c + .04, C.steel); g.box(a - .1, b + .1, 2.3, 2.75, c - .1, d, C.teal); for (const [x, z, w, rt] of [[30, c - .11, 1.9, 180], [b + .11, 4.74, 1.3, 90], [a - .11, 4.74, 1.3, 270]]) s.text('詢問處', [x, 2.52, z], w, .36, rt, { bg: C.teal }); }
    // 電梯：玻璃井
    { const [a, b, c, d] = LIFT; for (const x of [a, b]) for (const z of [c, d]) g.box(x - .05, x + .05, 0, 2.7, z - .05, z + .05, C.steel); g.box(a - .06, b + .06, 2.6, 2.9, c - .06, d + .06, C.steel).box(a + .15, b - .1, 0, 2.3, c + .12, d - .12, '#a9aeb0'); g.mq('clearGlass', [a, 0, d], [b, 0, d], [b, 2.6, d], [a, 2.6, d]).mq('clearGlass', [b, 0, c], [a, 0, c], [a, 2.6, c], [b, 2.6, c]); }
    // 中央挑空：玻璃欄杆，往下看得到月台和兩座手扶梯
    { const [a, b, c, d] = VOID, Y = -5; g.mq('stoneFloor', [a, Y, d], [b, Y, d], [b, Y, c], [a, Y, c]).mq('stoneDark', [a, Y + .01, .9], [b, Y + .01, .9], [b, Y + .01, -.9], [a, Y + .01, -.9]); for (const [q, e] of [['#b8842f', [-1.1, 0]], ['#1c4d9c', [-1.7, -1.1]], ['#a97a2c', [Y, -1.7]]]) g.quad([a, e[0], c], [b, e[0], c], [b, e[1], c], [a, e[1], c], q).quad([b, e[0], d], [a, e[0], d], [a, e[1], d], [b, e[1], d], q).quad([a, e[0], d], [a, e[0], c], [a, e[1], c], [a, e[1], d], q).quad([b, e[0], c], [b, e[0], d], [b, e[1], d], [b, e[1], c], q);
      for (const [p, q] of [[a + .2, 1], [b - .2, -1]]) for (const z of [-1, 0, 1]) { // 兩座手扶梯：一條斜面、兩側護板、黑色扶手
        const e = p + q * 7.4, sl = (za, zb, o, col, m) => q > 0 ? g.quad([p, o, zb], [e, Y + o, zb], [e, Y + o, za], [p, o, za], col, m) : g.quad([e, Y + o, zb], [p, o, zb], [p, o, za], [e, Y + o, za], col, m), side = (z, o0, o1, col, m) => { const A = [p, o0, z], B = [e, Y + o0, z], U = [e, Y + o1, z], V = [p, o1, z]; g.quad(A, B, U, V, col, m).quad(B, A, V, U, col, m); };
        sl(z - .38, z + .38, 0, '#565c60', 'plastic'); for (const t of [-.42, .42]) { side(z + t, -.3, .2, '#9a9fa2', 'plastic'); side(z + t, .2, .82, '#7d8a8c', 'plastic'); sl(z + t - .05, z + t + .05, .86, C.black, 'rubber'); } }
      g.mq('clearGlass', [a, .05, d], [b, .05, d], [b, 1.02, d], [a, 1.02, d]).mq('clearGlass', [b, .05, c], [a, .05, c], [a, 1.02, c], [b, 1.02, c]).mq('clearGlass', [a, .05, c], [a, .05, d], [a, 1.02, d], [a, 1.02, c]); for (const z of [c, d]) { g.box(a, b, 1.0, 1.07, z - .04, z + .04, C.steel).box(a, b, 0, .1, z - .05, z + .05, C.steel); for (let x = a; x <= b + .01; x += (b - a) / 10) g.box(x - .025, x + .025, 0, 1.02, z - .025, z + .025, C.steel); } for (const x of [a, b]) g.box(x - .04, x + .04, 1.0, 1.07, c, d, C.steel).box(x - .05, x + .05, 0, .1, c, d, C.steel); }
  }
  // 穿堂遠端牆上的黃綠燈帶
  if (i === 1) g.box(30.2, 39.8, 3.16, 3.24, -5.5, -5.4, C.steel).box(30.2, 39.8, 3.74, 3.82, -5.5, -5.4, C.steel).mq('limeBand', [30.2, 3.24, -5.41], [39.8, 3.24, -5.41], [39.8, 3.74, -5.41], [30.2, 3.74, -5.41], 'u');
  if (i === 2) { // 金黃天花和灰白天花交界的灰色鋼樑、盡頭的黃綠燈帶
    for (const z of [3.5, 3.95]) g.box(33, 40, h - .2, h, z, z + .16, '#4b4a46').box(33, 40, h - .24, h - .2, z - .05, z + .21, '#5e5c57'); g.box(33, 40, h - .06, h, 3.66, 3.95, '#c7a021');
    g.mq('limeBand', [40, 3.3, 30.78], [33, 3.3, 30.78], [33, 3.75, 30.78], [40, 3.75, 30.78], 'u'); for (const [x, z, d] of [[34, 0, 270], [36.5, 6, 180], [36.5, 17, 180], [37.8, 28, 270]]) s.ground('月台', x, .016, z, d);
  }
  if (i === 3) { plaza(Z, g, r, s, C, far); for (const [x, z, d] of [[44.25, 7.5, 0], [40.4, 0, 90], [34.6, 0, 90]]) s.ground('月台', x, .016, z, d); }
  const solid = g.build(mats, s); solid.add(bake(Z.panels));
  const fade = i === 3 ? pillars(h, () => new Geo()).map(({ x, z, r: rad, g: q, mesh, on }) => { const grp = q.build(mats), oz = Z.origin[2]; if (mesh) grp.add(mesh); const list = grp.children.map(m => { if (m === mesh) m.material.transparent = true; else { m.material = own(m.material); m.userData.own = true; } m.renderOrder = -1; return m.material; }); solid.add(grp); return { x, z: z + oz, r: rad, on: on && ((cx, cz, px, pz) => on(cx, cz - oz, px, pz - oz)), k: 1, list }; }) : [];
  return { solid, fade, roof: r.build(mats), far: far.build(mats), signs: s.list };
}

const STEP = .4;
/** 手扶梯井：兩端轉折小廳、斜井、三道手扶梯（兩道往下、一道往上）、兩端的門 */
export function wellShell(w, i, mats) {
  use(PAL_WELL[i]);
  const g = new Geo(), r = new Geo(), top = new Geo(), s = new Signs(), rs = new Signs() /* 掛在橫梁上的牌子，和橫梁一起跟著天花收起來 */, S = w.side, X = w.x, H = CEIL, zl = w.z, zh = w.z - w.len - 6, y0 = w.y, y1 = w.y + w.rise, a = zl - 3, b = a - w.len, lx = Math.min(X + S * SHAFT.in, X + S * (SHAFT.in + SHAFT.w)), rx = lx + SHAFT.w, base = v => () => v, xi = X + S * .16, xo = X + S * SHAFT.lobby, hole = [[3 - DOOR.half, 3 + DOOR.half, DOOR.h]];
  const W = (ax, az, bx, bz, o) => g.wall(ax, az, bx, bz, H, o), E = S > 0;
  for (const [z, y] of [[zl, y0], [zh, y1]]) { // 小廳：內側有門、外側實牆
    const o = { base: base(y) }; if (E) { W(xi, z + 3, xi, z - 3, { ...o, holes: hole }); W(xo, z - 3, xo, z + 3, o); } else { W(xi, z - 3, xi, z + 3, { ...o, holes: hole }); W(xo, z + 3, xo, z - 3, o); }
    g.floor(Math.min(xi, xo), Math.max(xi, xo), z - 3, z + 3, y); top.ceil('white', Math.min(xi, xo), Math.max(xi, xo), z - 3, z + 3, y + H);
  }
  const L = Math.min(xi, xo), R = Math.max(xi, xo);
  W(R, zl + 3, L, zl + 3, { base: base(y0) }); W(L, zh - 3, R, zh - 3, { base: base(y1) }); // 兩端
  for (const [p, q] of [[L, lx], [rx, R]]) if (q - p > .05) { W(p, a, q, a, { base: base(y0) }); W(q, b, p, b, { base: base(y1) }); }
  // 斜井兩側牆與天花
  const n = 26, pf = t => y0 + profile(w, t); W(lx, a, lx, b, { base: u => pf(u), slope: true });
  W(rx, b, rx, a, { base: u => pf(w.len - u), slope: true });
  for (let k = 0; k < n; k++) { const t0 = w.len * k / n, t1 = w.len * (k + 1) / n, c0 = pf(t0) + H, c1 = pf(t1) + H; top.quad([lx, c1, a - t1], [rx, c1, a - t1], [rx, c0, a - t0], [lx, c0, a - t0], '#b9b7af', 'plastic', k % 2 ? 1 : .94); if (k % 4 === 1) for (const q of [1.25, 3.75]) top.quad([lx + q - .5, c1 - .02, a - t1], [lx + q + .5, c1 - .02, a - t1], [lx + q + .5, c0 - .02, a - t0], [lx + q - .5, c0 - .02, a - t0], '#f6e9c8', 'lamp'); }
  // 手扶梯側板、玻璃、扶手
  const lanes = [1, 2.5, 4].map((d, k) => ({ x: lx + d, dir: k === 2 ? 1 : -1 })); // dir 1 往上（往北）、-1 往下
  const strip = (x0, x1, v0, v1, color, mat, t0 = -.35, t1 = w.len + .35, seg = 30) => { for (let k = 0; k < seg; k++) { const p = t0 + (t1 - t0) * k / seg, q = t0 + (t1 - t0) * (k + 1) / seg, A = pf(p), B = pf(q), za = a - p, zb = a - q; g.quad([x0, A + v1, za], [x1, A + v1, za], [x1, B + v1, zb], [x0, B + v1, zb], color, mat, 1.05); g.quad([x1, A + v0, za], [x1, B + v0, zb], [x1, B + v1, zb], [x1, A + v1, za], color, mat, .92); g.quad([x0, B + v0, zb], [x0, A + v0, za], [x0, A + v1, za], [x0, B + v1, zb], color, mat, .92); if (k === 0) g.quad([x0, A + v0, za], [x1, A + v0, za], [x1, A + v1, za], [x0, A + v1, za], color, mat); if (k === seg - 1) g.quad([x1, B + v0, zb], [x0, B + v0, zb], [x0, B + v1, zb], [x1, B + v1, zb], color, mat); } };
  for (const [p, q] of [[lx, lx + .46], [lx + 1.54, lx + 1.96], [lx + 3.04, lx + 3.46], [lx + 4.54, rx]]) { strip(p, q, -.05, .26, C.steel, 'plastic'); const e = p === lx ? [q - .09] : q === rx ? [p + .09] : [p + .09, q - .09]; for (const x of e) { strip(x - .008, x + .008, .26, .92, '#bcd8d4', 'glass'); strip(x - .045, x + .045, .9, .98, C.black, 'rubber', -.45, w.len + .45); } }
  for (const l of lanes) for (const [t, y] of [[-.1, y0], [w.len + .1, y1]]) { g.box(l.x - .54, l.x + .54, y - .01, y + .006, a - t - .45, a - t + .45, '#a9afb2', 'metal'); g.box(l.x - .54, l.x + .54, y, y + .008, a - t - .03, a - t + .03, C.yel); }
  // 方向牌與海報
  for (const l of lanes) { const up = l.dir > 0; rs.text(up ? '↑' : '×', [l.x, y0 + 2.72, a + .03], .5, .4, 0, { bg: up ? '#2f7a68' : '#a8473a' }); rs.text(up ? '×' : '↓', [l.x, y1 + 2.72, b - .03], .5, .4, 180, { bg: up ? '#a8473a' : '#2f7a68' }); }
  r.box(lx, rx, y0 + 2.5, y0 + 3, a - .02, a + .02, C.dark); r.box(lx, rx, y1 + 2.5, y1 + 3, b - .02, b + .02, C.dark);
  for (let k = 0; k < 3; k++) { const t = w.flat + w.run * (.2 + .3 * k), tl = w.rise / w.run; s.poster(i * 2 + k, [lx + .03, pf(t) + 1.65, a - t], .8, 1.15, 90, tl); s.poster(i * 2 + k + 3, [rx - .03, pf(t) + 1.65, a - t], .8, 1.15, 270, -tl); }
  s.poster(i + 1, [E ? xo - .03 : xo + .03, y0 + 1.45, zl], 1.0, 1.45, E ? 270 : 90, 0); s.poster(i + 4, [E ? xo - .03 : xo + .03, y1 + 1.45, zh], 1.0, 1.45, E ? 270 : 90, 0);
  const NM = ['月台', '穿堂層', '地下店面通道', '3 號出口']; s.text(NM[w.low], [xi + S * .03, y0 + 2.76, zl], 2.4, .38, E ? 90 : 270, { bg: C.navy }); s.text(NM[w.high], [xi + S * .03, y1 + 2.76, zh], 2.4, .38, E ? 90 : 270, { bg: C.navy });
  // 門框
  for (const [z, y] of [[zl, y0], [zh, y1]]) { const p = Math.min(X - S * .04, xi + S * .04), q = Math.max(X - S * .04, xi + S * .04); for (const d of [-1, 1]) g.box(p, q, y, y + DOOR.h + .08, z + d * DOOR.half, z + d * (DOOR.half + .1), C.steel); g.box(p, q, y + DOOR.h, y + DOOR.h + .08, z - DOOR.half, z + DOOR.half, C.steel); g.quad([p, y - .003, z + DOOR.half], [q, y - .003, z + DOOR.half], [q, y - .003, z - DOOR.half], [p, y - .003, z - DOOR.half], C.steel); }
  const solid = g.build(mats, s), roof = r.build(mats, rs), ceil = top.build(mats);
  // 會動的階梯
  const st = new Geo(), d = STEP / 2 - .006; st.box(-.52, .52, -.42, 0, -d, d, '#5b6165', 'metal'); st.quad([-.52, .003, d], [.52, .003, d], [.52, .003, d - .035], [-.52, .003, d - .035], C.yel, 'metal').quad([-.52, .003, -d + .035], [.52, .003, -d + .035], [.52, .003, -d], [-.52, .003, -d], C.yel, 'metal'); for (let k = -4; k <= 4; k++) st.quad([k * .11 - .012, .002, d - .04], [k * .11 + .012, .002, d - .04], [k * .11 + .012, .002, -d + .04], [k * .11 - .012, .002, -d + .04], '#3e4447', 'metal');
  const src = st.build(mats).children[0], per = Math.floor(w.len / STEP), steps = new T.InstancedMesh(src.geometry, mats.metal, per * 3); steps.name = 'steps'; steps.frustumCulled = false; const mt = new T.Matrix4();
  const move = time => { let k = 0; for (const l of lanes) { const o = ((time * l.dir) % STEP + STEP) % STEP; for (let j = 0; j < per; j++) { const t = (j * STEP + o) + (w.len - per * STEP) / 2; steps.setMatrixAt(k++, mt.makeTranslation(l.x, pf(t) - .001, a - t)); } } steps.instanceMatrix.needsUpdate = true; };
  // 兩端的霧面自動門：下一區沒載完就不開，也看不到後面
  const doors = [[zl, y0, w.low], [zh, y1, w.high]].map(([z, y, zone]) => { const grp = new T.Group(); const leaf = [-1, 1].map(q => { const e = new Geo(), hw = DOOR.half / 2 - .01; e.box(-.03, .03, .02, DOOR.h - .01, -hw, hw, '#c7d3cc', 'plastic'); e.box(-.036, .036, 1.0, 1.12, -hw, hw, C.teal, 'plastic'); e.box(-.05, .05, .85, 1.35, -q * hw + q * .06, -q * hw + q * .1, C.steel, 'plastic'); const m = e.build(mats); m.position.set(X + S * .08, y, z + q * DOOR.half / 2); grp.add(m); return { m, q, z: z + q * DOOR.half / 2 }; });
    const lab = (t, bg) => { const o = new Signs(256); for (const k of [90, 270]) o.text(t, [X + S * .08 + (k === 90 ? .042 : -.042), y + 1.72, z], 1.5, .3, k, { bg }); const m = o.build(); grp.add(m); return m; }; const wait = lab('前方準備中', C.org); return { grp, leaf, wait, x: X, z, y, zone, k: 0, set(k) { this.k = k; for (const l of leaf) l.m.position.z = l.z + l.q * k * (DOOR.half - .06); } }; });
  const root = new T.Group(); root.add(solid, roof, ceil, steps, ...doors.map(q => q.grp)); move(0);
  const col = wellHits(w);
  return { root, roof, ceil, steps, move, lanes, doors, col, a, b, lx, rx, zl, zh, y0, y1 };
}
