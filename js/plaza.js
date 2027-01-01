// 地面層（起點）的外觀：騎樓走廊 → 3 號出口立面 → 站內小廳，外面是深夜的街道。照使用者的現場照片做，招牌和廣告都留空或換成自創花紋。
// 只負責畫面；能不能走過去由 space.js 依走道外圍決定。
import * as T from 'three';
import { COLS, FACE, LINTEL } from './layout.js';
export const GOLD = { hi: '#dcb765', mid: '#c39745', lo: '#8f6a2e', lamp: '#ffdf9e', dot: '#ffd27a', leaf: '#33523a', leaf2: '#41633f', soil: '#4a3b2c', stone: '#a99b80' };
const rnd = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const ball = (g, x, y, z, r, color, sq = .8) => { const N = 8, M = 5, p = (i, j) => { const a = i / N * 6.2832, b = -1.5708 + j / M * 3.1416; return [x + Math.cos(b) * Math.sin(a) * r, y + Math.sin(b) * r * sq, z + Math.cos(b) * Math.cos(a) * r]; }; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) g.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), color, 'wall', .8 + .3 * j / M + .08 * rnd(i, j, x)); };
const dot = (g, x, y, z, s = .035, c = GOLD.dot) => g.box(x - s, x + s, y - s, y + s, z - s, z + s, c, 'lamp');
function tree(g, x, z, k) { const H = 2.6 + .5 * rnd(k, 1); g.cyl(x, z, .11, 0, H, '#5b4632', 'wall', 8); for (let i = 0; i < 9; i++) dot(g, x + .12 * Math.sin(i * 2), .5 + i * .24, z + .12 * Math.cos(i * 2)); const B = [[0, .5, 0, 1.15], [.7, .15, .3, .8], [-.65, .2, -.25, .85]]; B.forEach(([a, b, c, r], n) => { ball(g, x + a, H + b, z + c, r, n ? GOLD.leaf2 : GOLD.leaf); for (let i = 0; i < 12; i++) { const u = i * 2.4, v = -.5 + 1.3 * rnd(i, k, n); dot(g, x + a + Math.cos(v) * Math.sin(u) * r * 1.02, H + b + Math.sin(v) * r * .82, z + c + Math.cos(v) * Math.cos(u) * r * 1.02); } }); }
/** 樓群剪影；dir 是朝向廊道的方向（1 朝南、-1 朝北） */
function towers(g, x0, n, z, dir, seed, max) { const B = ['#232c3c', '#2b3446', '#262a3a', '#30394a', '#212a36']; for (let k = 0; k < n; k++) { const x = x0 + k * 9, H = 9 + (max - 9) * rnd(k, seed), W = 7 + 1.6 * rnd(k, seed, 2), f = z - dir * 3 * rnd(k, seed, 5), b = f - dir * 8; g.box(x, x + W, 0, H, f, b, B[k % 5], 'wall'); const F = f + dir * .03; for (let y = 1.2; y < H - 1.6; y += 2.5) for (let q = .6; q < W - 1.2; q += 1.5) { const v = rnd(k + seed, y, q); if (v < .5) continue; const a = x + q, c = a + 1.05, col = v > .9 ? '#9fb4cf' : v > .68 ? '#e3b667' : '#8a6a3c'; if (dir > 0) g.quad([a, y, F], [c, y, F], [c, y + 1.3, F], [a, y + 1.3, F], col, 'lamp'); else g.quad([c, y, F], [a, y, F], [a, y + 1.3, F], [c, y + 1.3, F], col, 'lamp'); } } }
const BLUE = { z0: -5.5, z1: 4.4, y0: 3.08, y1: 3.98 };
/** 3 號出口的寶藍背光招牌：上下緣較亮，淺米色站名，最右邊黃色方塊寫 3。純漸層和字，不用圖片 */
function blueSign() {
  const W = 2048, H = 186, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#2f78e0'); q.addColorStop(.22, '#1450b4'); q.addColorStop(.6, '#0c3f9c'); q.addColorStop(.86, '#1b5fc8'); q.addColorStop(1, '#4b9af2'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const F = '"Noto Serif TC","PMingLiU","Noto Sans TC","Microsoft JhengHei",serif'; g.fillStyle = '#f1e8c8'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `900 104px ${F}`; g.fillText('捷運鯨尾站', 900, H * .52); g.font = `700 44px ${F}`; g.fillText('WHALE TAIL STATION', 1456, H * .60, 420);
  g.fillStyle = '#f2c21c'; g.fillRect(W - 150, 0, 150, H); g.fillStyle = '#23262b'; g.textAlign = 'center'; g.font = '900 132px "Noto Sans TC","Microsoft JhengHei",sans-serif'; g.fillText('3', W - 75, H * .54);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const { z0, z1, y0, y1 } = BLUE, x = FACE + .16, b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute([x, y0, z1, x, y0, z0, x, y1, z0, x, y1, z1], 3)); b.setAttribute('normal', new T.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], 3)); b.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); b.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new T.Mesh(b, new T.MeshBasicMaterial({ map: t, toneMapped: false })); m.name = 'shell_sign'; return m;
}
/** 會擋住鏡頭的東西，各自一組網格，擋到玩家時變透明。每筆 { x, z, g（Geo）, mesh, on(鏡頭 x, z, 玩家 x, z) }；沒有 on 就看有沒有擋在中間。座標都是區域座標 */
export function pillars(h, mk) {
  const L = COLS.map(([x, z, w, d], k) => { const g = mk(); if (k) g.mbox('stationWall', x - w, x + w, 0, h, z - d, z + d); else g.box(x - w, x + w, 0, 2.95, z - d, z + d, '#dcdad6').box(x - w - .01, x + w + .01, 0, .12, z - d - .01, z + d + .01, '#6b6a68'); return { x, z, r: k ? .95 : .9, g }; });
  // 立面上半部：白色大燈箱、燈珠條、寶藍招牌、收起的鐵捲門。只有走廊那一面，進站後鏡頭還在外面時要變透明
  { const g = mk(), { z0, z1, y0, y1 } = BLUE, x = FACE, top = 5.5, f = (n, a, b, c, d, X, o) => g.mq(n, [X, c, b], [X, c, a], [X, d, a], [X, d, b], o); g.box(x - .05, x + .1, 2.95, top, z0, z1, '#2b2c2e'); f('adBlank', z0, z1, y1 + .14, top, x + .13, 'u'); f('beads', z0, z1, y1 + .01, y1 + .13, x + .17, 'u'); g.box(x, x + .2, y0 - .1, y0, z0, z1, '#1b1d20');
    for (let k = 0; k < 5; k++) g.box(x - .02, x + .02, 2.56 + k * .085, 2.585 + k * .085, z0 + .5, z1 - .1, '#17181a'); for (let z = z0 + 1; z < z1; z += 1.1) g.box(x - .02, x + .02, 2.56, 2.95, z - .012, z + .012, '#17181a');
    L.push({ x, z: 0, g, mesh: blueSign(), on: (cx, cz, px) => px < x + .5 && cx > x - .4 }); }
  // 走廊中央懸吊的深褐色小招牌（換成自創花紋）和後面一連串橫式螢幕
  const hung = (z, g) => L.push({ x: 44.25, z, g, on: (cx, cz) => cz > z - 1.2 && cz < z + 3.4 });
  { const g = mk(), z = LINTEL - .9; g.box(43.2, 45.3, 3.72, 4.3, z - .05, z + .05, '#3b2f22').box(43.55, 43.59, 4.3, 4.6, z - .02, z + .02, '#8a7658').box(44.91, 44.95, 4.3, 4.6, z - .02, z + .02, '#8a7658'); for (let k = 0; k < 5; k++) { const x = 43.65 + k * .3, y = 4.01, r = .09 + .03 * (k % 2); g.quad([x - r, y, z + .056], [x, y - r, z + .056], [x + r, y, z + .056], [x, y + r, z + .056], '#f3ead0', 'lamp'); } hung(z, g); }
  for (const z of [12.2, 10.1, 8]) { const g = mk(); g.box(42.35, 46.15, 3.72, 4.5, z - .06, z + .05, '#15151a').mq('screen', [42.4, 3.76, z + .06], [46.1, 3.76, z + .06], [46.1, 4.46, z + .06], [42.4, 4.46, z + .06], 'u'); hung(z, g); }
  return L;
}
/** far：下側遠景（總覽時要藏起來）；g：固定外殼；r：天花；s：招牌 */
export function plaza(Z, g, r, s, C, far) {
  const A = 41, B = 47.5, S0 = 6, S1 = Z.z1, HC = 4.6, HO = 5.1, LT = LINTEL, L = (n, za, zb, y0, y1, o) => g.mq(n, [A, y0, za], [A, y0, zb], [A, y1, zb], [A, y1, za], o), R = (n, za, zb, y0, y1, o) => g.mq(n, [B, y0, zb], [B, y0, za], [B, y1, za], [B, y1, zb], o), up = (G, n, x0, x1, z0, z1, y, o) => G.mq(n, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], o), fl = (n, x0, x1, z0, z1, o) => g.mq(n, [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], o); // L、R 的 za > zb
  // ---- 地板 ----
  fl('arcadeFloor', FACE, B, -5.5, S0, 'z'); fl('arcadeFloor', A, B, S0, S1, 'z'); fl('stoneFloor', 30, FACE, -4, 4);
  // ---- 走廊左側：淺色框店面、石材、整排玻璃大門、石材 ----
  L('storeGlass', S1, 19.6, 0, 3.3); g.box(A, A + .07, 3.3, HO, 19.4, S1, '#d8cfbd').box(A, A + .09, 0, HO, 19.35, 19.6, '#d8cfbd').box(A, A + .09, 0, HO, LT + .05, LT + .3, '#d8cfbd'); L('darkStone', 19.35, LT + .3, 0, HO); L('darkStone', LT + .05, 14.2, 0, 3.4); L('storeGlass', 14.2, 8.2, 0, 3.0); L('darkStone', 14.2, 8.2, 3.0, 3.4); L('darkStone', 8.2, S0, 0, 3.4);
  for (let z = 8.2; z <= 14.21; z += 1.5) g.box(A, A + .06, 0, 3.0, z - .035, z + .035, '#a98f63'); g.box(A, A + .08, 2.42, 2.52, 8.2, 14.2, '#a98f63'); for (let z = 8.95; z < 14; z += 1.5) for (const q of [-.12, .12]) g.box(A + .05, A + .09, .85, 1.5, z + q - .015, z + q + .015, '#d9c79f');
  // ---- 走廊右側：大白板、石材、白色發光長招牌帶（不放字）加金光櫥窗、石材 ----
  g.box(B - .08, B, 0, HO, LT + 1.1, S1, '#cfccc4').box(B - .1, B, 0, HO, LT + .95, LT + 1.1, '#8b877e'); R('darkStone', LT + 1, 14.4, 0, HO); const shop = (z1, z0) => { g.box(B - .07, B, 0, 3.4, z1 - .5, z1, '#ded6c6').box(B - .07, B, 0, 3.4, z0, z0 + .2, '#ded6c6').box(B - .07, B, 0, .38, z0, z1, '#6a5c4a'); g.mq('shopWin', [B - .03, .38, z0 + .2], [B - .03, .38, z1 - .5], [B - .03, 2.42, z1 - .5], [B - .03, 2.42, z0 + .2], 'u'); g.box(B - .14, B, 2.42, 3.24, z0, z1, '#b9b2a2').mq('adBlank', [B - .15, 2.48, z0 + .05], [B - .15, 2.48, z1 - .05], [B - .15, 3.18, z1 - .05], [B - .15, 3.18, z0 + .05], 'u'); g.box(B - .05, B, 3.24, 3.4, z0, z1, '#3b342c'); }; shop(14.4, 10.4); R('darkStone', 10.4, 9.5, 0, 3.4); shop(9.5, 7.1); R('darkStone', 7.1, S0, 0, 3.4);
  // ---- 走廊天花：入口前是灰色金屬板，進去後是奶油色天花、兩側古銅格柵 ----
  up(r, 'metalCeil', A - .3, B + .3, LT, S1 + 3, HO); g.quad([A, HC - .12, LT], [B, HC - .12, LT], [B, HO, LT], [A, HO, LT], '#67645e', 'lamp').box(A, A + .34, 3.3, HC, LT - .3, LT + .02, '#26241f').box(B - .34, B, 3.3, HC, LT - .3, LT + .02, '#26241f'); const gw = .85; up(r, 'arcadeCeil', A + gw, B - gw, S0, LT, HC);
  r.mq('grille', [A, 3.38, LT], [A, 3.38, S0], [A + gw, HC, S0], [A + gw, HC, LT]).mq('grille', [B, 3.38, S0], [B, 3.38, LT], [B - gw, HC, LT], [B - gw, HC, S0]); for (const x of [A + gw, B - gw]) r.quad([x - .05, HC - .012, S0], [x + .05, HC - .012, S0], [x + .05, HC - .012, LT], [x - .05, HC - .012, LT], '#ffe6ac', 'lamp');
  // ---- 出口前的大雨遮：香檳色金屬板；深色花崗石柱 ----
  up(r, 'metalCeil', FACE - .1, B + 3.2, -9, S0, 5.55, '1'); g.box(A, B, HC, 5.55, S0 - .06, S0, '#3a3731'); const GR = (x0, x1, z0, z1, y1) => { const P = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]; for (const [a, b, c, d] of P) g.mq('granite', [a, 0, b], [c, 0, d], [c, y1, d], [a, y1, b]); }; GR(FACE - .1, FACE + .3, 4.4, S0, 5.5); GR(FACE - .1, A, 5.7, S0 + .05, 5.5); GR(B + .1, B + .8, 3.9, 4.6, 5.55); GR(B + .1, B + .8, -6.4, -5.7, 5.55);
  g.box(FACE - .02, FACE + .22, 0, 2.95, 4.15, 4.4, '#d9dbd9').box(FACE - .02, FACE + .24, 0, 5.5, -5.9, -5.5, '#2b2c2e').box(FACE - .02, FACE + .22, 0, 2.95, -5.5, -4, '#dcdad6'); g.quad([FACE + .1, 2.95, 4.4], [FACE - .3, 2.95, 4.4], [FACE - .3, 2.95, -5.5], [FACE + .1, 2.95, -5.5], '#8f9190', 'plastic');
  // ---- 站內小廳：銀白亮面天花、黑底亮點牆、白色亮面板、金黃柱 ----
  const H = Z.h, W = (n, q, y0, y1, o) => g.mq(n, [q[0], y0, q[1]], [q[2], y0, q[3]], [q[2], y1, q[3]], [q[0], y1, q[1]], o); up(r, 'silverCeil', 30, FACE, -4, 4, H);
  g.face('sparkle', [30, 4, 30, -4], H, { holes: [[2.4, 5.6, 2.5]] }); for (const [a, b] of [[30, 33], [36.6, FACE]]) { W('sparkle', [a, -4, b, -4], 0, H); W('sparkle', [b, 4, a, 4], 0, H); } for (const z of [-4, 4]) { const q = z < 0 ? [33, z, 36.6, z] : [36.6, z, 33, z], k = z < 0 ? .02 : -.02; W('sparkle', q, 0, H); W('adBlank', z < 0 ? [34.1, z + k, 36.3, z + k] : [36.3, z + k, 34.1, z + k], .5, 2.7, 'u'); }
  for (const z of [-4, 4]) g.box(30, FACE, 0, .12, z - .02 * Math.sign(z), z - .05 * Math.sign(z), '#5b5d5e');
  // ---- 街道：右邊和前方是馬路，遠處樓群和路樹 ----
  const street = '#2c2f35', walk = '#57534c'; g.floor(28, B + 6, -10, -5.5, -.006, walk, 2).floor(B, B + 6, -5.5, 16, -.006, walk, 2); g.box(4, 76, -.4, -.03, -60, -10, street, 'wall').box(B + 6, 76, -.4, -.035, -10, 22, street, 'wall'); for (let x = 8; x < 74; x += 5) g.box(x, x + 2.4, -.03, -.022, -19.1, -18.95, '#b9b6ab', 'wall'); g.box(20, 76, -.03, .1, -10.2, -10, '#8b877e', 'wall').box(B + 5.8, B + 6, -.03, .1, -10, 22, '#8b877e', 'wall');
  towers(g, 12, 7, -30, 1, 3, 24); for (const [x, z, k] of [[41, -8.6, 1], [49.5, -8.6, 2], [B + 4.4, -2, 3], [B + 4.4, 5, 4]]) tree(g, x, z, k);
  for (let z = -4.6; z < S0; z += 1.5) g.cyl(B + .25, z, .06, 0, .85, '#8d959a', 'plastic', 10).cyl(B + .25, z, .066, .7, .76, '#f0c94a', 'lamp', 10); for (let x = FACE + 1; x < B; x += 1.5) g.cyl(x, -5.75, .06, 0, .85, '#8d959a', 'plastic', 10).cyl(x, -5.75, .066, .7, .76, '#f0c94a', 'lamp', 10);
  for (const [x, z] of [[36, -9.6], [54, -9.4], [B + 5.4, 9]]) g.cyl(x, z, .07, 0, 5.6, '#3c4046', 'plastic', 10).box(x - .5, x + .5, 5.55, 5.68, z - .12, z + .12, '#3c4046').box(x - .4, x + .4, 5.52, 5.55, z - .09, z + .09, '#ffd996', 'lamp');
  far.box(B + 9, B + 17, 0, 19, -8, 12, '#232c3c', 'wall'); for (let y = 2; y < 17; y += 2.5) for (let z = -7; z < 11; z += 1.5) if (rnd(y, z) > .55) far.quad([B + 8.97, y, z], [B + 8.97, y, z + 1], [B + 8.97, y + 1.3, z + 1], [B + 8.97, y + 1.3, z], rnd(y, z, 2) > .5 ? '#e3b667' : '#8a6a3c', 'lamp');
}
