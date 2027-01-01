// 出口廊道（起點）的外觀：金色柱列和燈帶，左右露天，外面是深夜的街道、樹燈和樓群。
// 只負責畫面；能不能走過去仍然由 space.js 的碰撞長方形決定，這裡的花台都擺在那些長方形上。
import * as T from 'three';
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

/** far：南側遠景（總覽時會蓋住下一層，要藏起來）；g：固定外殼；r：天花（遊戲中不畫）；s：招牌。hits 是被花台取代的小物件的碰撞長方形（區域座標） */
export function plaza(Z, g, r, s, C, hits, far) {
  const { x0, x1, z0, z1, h } = Z, OPEN = [26, 38];
  // 地板：香檳色石材，兩道金色嵌條
  for (const [a, b] of [[-6, -2], [2, 6]]) g.floor(x0, x1, a, b, 0, C.floor); for (const q of [-2, 2]) g.box(x0, x1, -.01, .006, q - .05, q + .05, GOLD.mid); g.floor(20, 32, 6, 10, .001, C.floor); g.floor(17, 20, -2, 2, .001, C.floor);
  // 北側：花台留兩個缺口（原本的門口），缺口兩旁立柱
  for (let x = x0; x < x1; x += 4) { const o = OPEN.find(q => q === x + 2); if (o) for (const [a, b] of [[x + .05, o - .9], [o + .9, x + 3.95]]) planter(g, a, b, -6.14, -5.86); else planter(g, x + .05, x + 3.95, -6.5, -5.9); }
  // 南側：東半段花台；西半段往外多一塊小廣場，外圈也是花台
  for (let x = 32; x < x1; x += 4) planter(g, x + .05, x + 3.95, 5.9, 6.5);
  for (let x = 20; x < 32; x += 4) planter(g, x + .05, x + 3.95, 9.95, 10.5); planter(g, 19.55, 20.05, 6.1, 9.9); planter(g, 31.95, 32.45, 6.55, 9.9);
  // 西側：人從街上走進來的方向，坐椅旁用花台圍住
  for (const q of [-1, 1]) { planter(g, 19.6, 20.1, Math.min(q * 2.05, q * 5.8), Math.max(q * 2.05, q * 5.8)); planter(g, 17.05, 19.95, Math.min(q * 2.02, q * 2.3), Math.max(q * 2.02, q * 2.3)); post(g, 20, q * 1.9, h); } planter(g, 16.6, 17, -2.2, 2.2);
  for (const [a, b, c, d] of hits) if (b - a < .9 && d - c < .9) { const x = (a + b) / 2, z = (c + d) / 2, q = Math.min(b - a, d - c) / 2; g.cyl(x, z, q, 0, .5, GOLD.stone, 'wall', 12).cyl(x, z, q + .02, .44, .52, GOLD.mid, 'plastic', 12); ball(g, x, .72, z, q * 1.1, GOLD.leaf2); } else planter(g, a, b, c, d, .42);
  // 金色柱列、邊梁、燈串；天花只有預覽看得到
  for (let x = x0; x <= x1; x += 4) { post(g, x, -6.2, h); if (x > 32) post(g, x, 6.2, h); } for (const x of [32, 28, 24, 20]) post(g, x, x === 32 ? 6.2 : 10.2, h); for (const o of OPEN) for (const q of [-1, 1]) post(g, o + q * 1.05, -6, h, .12);
  const beam = (a, b, z) => { g.box(a, b, h - .3, h, z - .16, z + .16, GOLD.hi).box(a, b, h - .33, h - .3, z - .05, z + .05, GOLD.lamp, 'lamp'); for (let x = a; x < b - .1; x += 4) swag(g, x + .2, x + 3.8, h - .4, z); }; beam(x0, x1, -6.2); beam(32, x1, 6.2); beam(20, 32, 10.2);
  for (let x = x0; x < x1; x += 2) r.box(x + .03, x + 1.97, h, h + .06, z0 - .3, z1 + .3, (x / 2) % 2 ? GOLD.hi : GOLD.mid); for (let x = x0 + 1; x < x1; x += 4) r.quad([x - .12, h - .01, z0], [x + .12, h - .01, z0], [x + .12, h - .01, z1], [x - .12, h - .01, z1], GOLD.lamp, 'lamp');
  // 東側車站立面：金色大面板，擋住後面的手扶梯井
  for (let z = z0; z < 22; z += 2) for (const [a, b] of z < z1 ? [[3, 4], [4, 5.4], [5.4, 7]] : [[0, 2.3], [2.3, 4.6], [4.6, 7]]) g.box(x1 + .02, x1 + .3, a + .015, b - .015, z + .015, z + 1.985, (z + a) % 3 > 1.5 ? C.cream : GOLD.hi, 'plastic'); g.box(x1 + .12, x1 + .2, 0, 7, 6.02, 22, GOLD.lo); g.box(x1 + .12, x1 + .2, 3, 7, z0, z1, GOLD.lo);
  // 街道：南北兩側
  const street = '#34373e', walk = '#77726a'; g.floor(x0 - 4, x1 + 4, -10, -6, -.004, walk); g.box(x0 - 26, x1 + 24, -.4, -.03, -60, -10, street, 'wall');
  g.floor(x0 - 4, 20, -6.5, 10.5, -.006, walk).floor(20, x1, 6.5, 14, -.006, walk); far.box(x0 - 26, x1 + .1, -.4, -.03, 6, 52, street, 'wall'); g.box(x0 - 26, x0, -.4, -.035, -10, 6, street, 'wall');
  for (let x = x0 - 20; x < x1 + 10; x += 5) g.box(x, x + 2.4, -.03, -.022, -18.1, -17.95, '#b9b6ab', 'wall');
  [22, 29.5, 34.5, 42.5, 47].forEach((x, k) => tree(g, x, -10.9, k)); [34, 39, 44.5].forEach((x, k) => tree(g, x, 8.6, k + 6)); [22, 27, 31].forEach((x, k) => tree(g, x, 12.4, k + 10)); [[15.5, -5.5], [14.5, 4.5]].forEach(([x, z], k) => tree(g, x, z, k + 14));
  towers(g, x0 - 24, 9, -27, 1, 3, 26); towers(far, x0 - 24, 6, 27, -1, 11, 24);
  for (const [n, z] of [[6, -5], [6, 14]]) far.box(-8, -7.4, 0, 9 + n, z - 8, z + 8, '#262f40', 'wall');
  s.text('轉運站　公車月台', [26, 3.35, -5.98], 2.0, .3, 0, { bg: C.navy }); s.text('轉運站　公車月台', [38, 3.35, -5.98], 2.0, .3, 0, { bg: C.navy }); s.text('鯨尾站', [x1 - .03, 4.75, 0], 4.2, .8, 270, { bg: C.navy, bar: GOLD.mid });
}
