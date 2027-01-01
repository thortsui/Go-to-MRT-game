// 出口廊道（起點）的外觀：金色柱列和燈帶，左右露天，外面是深夜的街道、樹燈和樓群。
// 只負責畫面；能不能走過去由 space.js 依走道外圍決定，這裡的花台和柱子都擺在走道外側。
import { COLS, COL_R } from './layout.js';
export const GOLD = { hi: '#dcb765', mid: '#c39745', lo: '#8f6a2e', lamp: '#ffdf9e', dot: '#ffd27a', leaf: '#33523a', leaf2: '#41633f', soil: '#4a3b2c', stone: '#a99b80' };
const rnd = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const ball = (g, x, y, z, r, color, sq = .8) => { const N = 8, M = 5, p = (i, j) => { const a = i / N * 6.2832, b = -1.5708 + j / M * 3.1416; return [x + Math.cos(b) * Math.sin(a) * r, y + Math.sin(b) * r * sq, z + Math.cos(b) * Math.cos(a) * r]; }; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) g.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), color, 'wall', .8 + .3 * j / M + .08 * rnd(i, j, x)); };
const dot = (g, x, y, z, s = .035, c = GOLD.dot) => g.box(x - s, x + s, y - s, y + s, z - s, z + s, c, 'lamp');
/** 矮花台：金邊石座、修剪過的綠籬、邊緣一條暖光 */
function planter(g, x0, x1, z0, z1, top = .5) {
  g.box(x0, x1, 0, top, z0, z1, GOLD.stone, 'wall').box(x0 - .03, x1 + .03, top - .07, top, z0 - .03, z1 + .03, GOLD.mid).box(x0 + .06, x1 - .06, .03, .07, z0 - .012, z1 + .012, GOLD.lamp, 'lamp');
  const X = x1 - x0, Zz = z1 - z0, n = Math.max(1, Math.round(X / .55)), m = Math.max(1, Math.round(Zz / .55)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = x0 + X * i / n, c = z0 + Zz * j / m, k = rnd(a, c); g.box(a + .05, a + X / n - .05, top, top + .3 + .1 * k, c + .05, c + Zz / m - .05, k > .5 ? GOLD.leaf : GOLD.leaf2, 'wall'); if (k > .35) dot(g, a + X / n * (.3 + .4 * k), top + .34 + .1 * k, c + Zz / m / 2, .025); }
}
/** 金色方柱，四面各一條暖光 */
function post(g, x, z, h, w = .17) { g.box(x - w, x + w, 0, h, z - w, z + w, GOLD.hi).box(x - w - .05, x + w + .05, 0, .2, z - w - .05, z + w + .05, GOLD.lo).box(x - w - .04, x + w + .04, h - .22, h, z - w - .04, z + w + .04, GOLD.mid); const s = .025, d = w + .006; for (const q of [-1, 1]) g.box(x - s, x + s, .5, h - .45, z + q * d - .006, z + q * d + .006, GOLD.lamp, 'lamp').box(x + q * d - .006, x + q * d + .006, .5, h - .45, z - s, z + s, GOLD.lamp, 'lamp'); }
/** 垂下來的燈串 */
function swag(g, x0, x1, y, z, sag = .35) { const n = Math.round((x1 - x0) / .25); for (let i = 1; i < n; i++) { const t = i / n; dot(g, x0 + (x1 - x0) * t, y - sag * 4 * t * (1 - t), z, .03); } }
function tree(g, x, z, k) { const H = 2.6 + .5 * rnd(k, 1); g.cyl(x, z, .11, 0, H, '#5b4632', 'wall', 8); for (let i = 0; i < 9; i++) dot(g, x + .12 * Math.sin(i * 2), .5 + i * .24, z + .12 * Math.cos(i * 2)); const B = [[0, .5, 0, 1.15], [.7, .15, .3, .8], [-.65, .2, -.25, .85]]; B.forEach(([a, b, c, r], n) => { ball(g, x + a, H + b, z + c, r, n ? GOLD.leaf2 : GOLD.leaf); for (let i = 0; i < 12; i++) { const u = i * 2.4, v = -.5 + 1.3 * rnd(i, k, n); dot(g, x + a + Math.cos(v) * Math.sin(u) * r * 1.02, H + b + Math.sin(v) * r * .82, z + c + Math.cos(v) * Math.cos(u) * r * 1.02); } }); }
/** 樓群剪影；dir 是朝向廊道的方向（1 朝南、-1 朝北） */
function towers(g, x0, n, z, dir, seed, max) { const B = ['#232c3c', '#2b3446', '#262a3a', '#30394a', '#212a36']; for (let k = 0; k < n; k++) { const x = x0 + k * 9, H = 9 + (max - 9) * rnd(k, seed), W = 7 + 1.6 * rnd(k, seed, 2), f = z - dir * 3 * rnd(k, seed, 5), b = f - dir * 8; g.box(x, x + W, 0, H, f, b, B[k % 5], 'wall'); const F = f + dir * .03; for (let y = 1.2; y < H - 1.6; y += 2.5) for (let q = .6; q < W - 1.2; q += 1.5) { const v = rnd(k + seed, y, q); if (v < .5) continue; const a = x + q, c = a + 1.05, col = v > .9 ? '#9fb4cf' : v > .68 ? '#e3b667' : '#8a6a3c'; if (dir > 0) g.quad([a, y, F], [c, y, F], [c, y + 1.3, F], [a, y + 1.3, F], col, 'lamp'); else g.quad([c, y, F], [a, y, F], [a, y + 1.3, F], [c, y + 1.3, F], col, 'lamp'); } } }

/** 會擋住鏡頭的柱子：各自一個網格，擋到玩家時可以變透明。回傳 [x, z, Geo] */
export const pillars = (h, mk) => [...COLS.map(([x, z]) => { const R = COL_R; return [x, z, mk().cyl(x, z, R, 0, h, GOLD.hi, 'plastic').cyl(x, z, R + .03, 0, .16, GOLD.lo, 'plastic').cyl(x, z, R + .05, h - .2, h, GOLD.mid, 'plastic').cyl(x, z, R + .01, 2.34, 2.4, GOLD.lamp, 'lamp')]; }), (() => { const g = mk(); post(g, 13.7, 4.25, h); return [13.7, 4.25, g]; })()];
/** far：下側遠景（總覽時會蓋住下一層，要藏起來）；g：固定外殼；r：天花（遊戲中不畫）；s：招牌；wallAt：畫一面牆 */
export function plaza(Z, g, r, s, C, far, wallAt, out) {
  const { x0, x1, h } = Z;
  // 2 號出口立面：門的那一面，加高擋住後面的手扶梯井；百貨那一側是整面的玻璃金牆
  wallAt([2, 4, 2, -4], 6.6, 'stationWall', false); g.face('stationBand', [2, 4, 2, -4], 5.1, { y: 3.6, off: .014 }); wallAt([12.4, 4, 2, 4], h, 'mallWall', false); wallAt([12.4, 12.9, 12.4, 4], h, 'mallWall', false);
  s.text('鯨尾站', [2.05, 3.94, 0], 3.2, .66, 90, { bg: C.navy, bar: GOLD.mid }); s.text('２', [2.05, 3.94, 2.3], .66, .66, 90, { bg: '#f0bf2f', fg: '#2b2b2b' });
  for (const q of [-4, 4]) g.mbox('goldFrame', 2, 2.35, 0, 6.6, q - .2, q + .2);
  // 百貨大樓的上半部：深色樓板、整排亮著金光的窗
  g.box(2, 12.4, h, h + .4, 3.9, 13, '#3a352c', 'wall').box(2, 12.3, h + .4, 15, 4.1, 13, '#2b2f38', 'wall'); for (let y = 5.3; y < 14; y += 2.5) { for (let x = 2.5; x < 12; x += 1.25) { const v = rnd(x, y); if (v > .3) g.quad([x + 1.05, y, 4.07], [x, y, 4.07], [x, y + 1.7, 4.07], [x + 1.05, y + 1.7, 4.07], v > .7 ? '#e7b75c' : '#a67a38', 'lamp'); } for (let z = 4.5; z < 12.4; z += 1.25) { const v = rnd(z, y, 3); if (v > .3) g.quad([12.33, y, z + 1.05], [12.33, y, z], [12.33, y + 1.7, z], [12.33, y + 1.7, z + 1.05], v > .7 ? '#e7b75c' : '#a67a38', 'lamp'); } }
  // 露天的幾側：花台、金柱、邊梁和燈串
  for (let x = 2.4; x < 20; x += 3.8) planter(g, x, x + 3.6, -4.55, -4.05); for (let z = -4; z < 13; z += 4) planter(g, 21.05, 21.55, z + .05, Math.min(13.8, z + 3.95)); planter(g, 14.05, 20.95, 13.85, 14.35); for (const z of [4.5, 9.2]) planter(g, 13.4, 13.95, z, z + 4.5); planter(g, 12.5, 13.95, 4.05, 4.4);
  for (const x of [6, 10, 14, 18]) post(g, x, -4.3, h); for (const z of [-4.3, 0, 4.5, 9, 13.9]) post(g, 21.3, z, h); for (const z of [9.05, 13.9]) post(g, 13.7, z, h);
  g.box(2, 21.5, h - .3, h, -4.46, -4.14, GOLD.hi).box(2, 21.5, h - .33, h - .3, -4.35, -4.25, GOLD.lamp, 'lamp').box(21.14, 21.46, h - .3, h, -4.3, 14, GOLD.hi).box(21.25, 21.35, h - .33, h - .3, -4.3, 14, GOLD.lamp, 'lamp').box(13.54, 13.86, h - .3, h, 4.2, 14, GOLD.hi).box(13.65, 13.75, h - .33, h - .3, 4.2, 14, GOLD.lamp, 'lamp'); for (let x = 2; x < 20; x += 4) swag(g, x + .2, x + 3.8, h - .4, -4.3);
  // 街道：上側是大馬路和公車，右側是人行廣場
  const street = '#34373e', walk = '#77726a'; g.box(x0 - 26, x1 + 24, -.4, -.03, -60, -10, street, 'wall'); g.floor(x0 - 4, x1 + 4, -10, -4, -.006, walk).floor(x1, x1 + 12, -4, 16, -.006, walk).floor(12.4, 14, 4, 14, -.006, walk); far.box(x0 - 26, x1 + 24, -.4, -.03, 14.4, 52, street, 'wall'); g.box(x1 + 12, x1 + 24, -.4, -.035, -10, 16, street, 'wall');
  for (let x = x0 - 20; x < x1 + 10; x += 5) g.box(x, x + 2.4, -.03, -.022, -18.1, -17.95, '#b9b6ab', 'wall');
  [3, 9, 15.5, 22.5].forEach((x, k) => tree(g, x, -7.6, k)); [-1.5, 4.5, 10.5].forEach((z, k) => tree(g, 24, z, k + 6)); tree(far, 17, 17, 12);
  towers(g, x0 - 24, 9, -27, 1, 3, 26); towers(far, x0 - 24, 7, 30, -1, 11, 24); for (const [n, z] of [[6, -2], [10, 14]]) far.box(40, 48, 0, 9 + n, z - 7, z + 7, '#262f40', 'wall');
}
