// 地面層（起點）的外觀：騎樓走廊 → 3 號出口立面 → 站內小廳，外面是深夜的街道。照使用者的現場照片做，招牌和廣告都留空或換成自創花紋。
// 只負責畫面；能不能走過去由 space.js 依走道外圍決定。
import * as T from 'three';
import { FACE } from './layout.js';
import { front } from './kit.js';
export const GOLD = { hi: '#dcb765', mid: '#c39745', lo: '#8f6a2e', lamp: '#ffdf9e', dot: '#ffd27a', leaf: '#33523a', leaf2: '#41633f', soil: '#4a3b2c', stone: '#a99b80' };
const rnd = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const ball = (g, x, y, z, r, color, sq = .8) => { const N = 8, M = 5, p = (i, j) => { const a = i / N * 6.2832, b = -1.5708 + j / M * 3.1416; return [x + Math.cos(b) * Math.sin(a) * r, y + Math.sin(b) * r * sq, z + Math.cos(b) * Math.cos(a) * r]; }; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) g.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), color, 'wall', .8 + .3 * j / M + .08 * rnd(i, j, x)); };
const dot = (g, x, y, z, s = .035, c = GOLD.dot) => g.box(x - s, x + s, y - s, y + s, z - s, z + s, c, 'lamp');
function tree(g, x, z, k) { const H = 2.6 + .5 * rnd(k, 1); g.cyl(x, z, .11, 0, H, '#5b4632', 'wall', 8); for (let i = 0; i < 9; i++) dot(g, x + .12 * Math.sin(i * 2), .5 + i * .24, z + .12 * Math.cos(i * 2)); const B = [[0, .5, 0, 1.15], [.7, .15, .3, .8], [-.65, .2, -.25, .85]]; B.forEach(([a, b, c, r], n) => { ball(g, x + a, H + b, z + c, r, n ? GOLD.leaf2 : GOLD.leaf); for (let i = 0; i < 12; i++) { const u = i * 2.4, v = -.5 + 1.3 * rnd(i, k, n); dot(g, x + a + Math.cos(v) * Math.sin(u) * r * 1.02, H + b + Math.sin(v) * r * .82, z + c + Math.cos(v) * Math.cos(u) * r * 1.02); } }); }
/** 樓群剪影；dir 是朝向廊道的方向（1 朝南、-1 朝北） */
function towers(g, x0, n, z, dir, seed, max) { const B = ['#232c3c', '#2b3446', '#262a3a', '#30394a', '#212a36']; for (let k = 0; k < n; k++) { const x = x0 + k * 9, H = 9 + (max - 9) * rnd(k, seed), W = 7 + 1.6 * rnd(k, seed, 2), f = z - dir * 3 * rnd(k, seed, 5), b = f - dir * 8; g.box(x, x + W, 0, H, f, b, B[k % 5], 'wall'); const F = f + dir * .03; for (let y = 1.2; y < H - 1.6; y += 2.5) for (let q = .6; q < W - 1.2; q += 1.5) { const v = rnd(k + seed, y, q); if (v < .5) continue; const a = x + q, c = a + 1.05, col = v > .9 ? '#9fb4cf' : v > .68 ? '#e3b667' : '#8a6a3c'; if (dir > 0) g.quad([a, y, F], [c, y, F], [c, y + 1.3, F], [a, y + 1.3, F], col, 'lamp'); else g.quad([c, y, F], [a, y, F], [a, y + 1.3, F], [c, y + 1.3, F], col, 'lamp'); } } }
/** 3 號出口招牌上的字：自創站名和黃色方塊裡的 3（招牌本身是模型） */
function signText() {
  const W = 2048, H = 166, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), u = W / 9.64, X = x => (x + 4.2) * u, F = '"Noto Serif TC","PMingLiU","Noto Sans TC","Microsoft JhengHei",serif';
  g.fillStyle = '#f6edcd'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `900 112px ${F}`; g.fillText('捷運鯨尾站', X(.1), H * .53, 2.75 * u); g.font = `700 40px ${F}`; g.fillText('WHALE TAIL', X(3), H * .42, 1.3 * u); g.fillText('STATION', X(3), H * .74, 1.3 * u);
  g.fillStyle = '#23262b'; g.textAlign = 'center'; g.font = '900 140px "Noto Sans TC","Microsoft JhengHei",sans-serif'; g.fillText('3', X(5.05), H * .55);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const x = FACE + .325, b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute([x, 3.16, 4.2, x, 3.16, -5.44, x, 3.94, -5.44, x, 3.94, 4.2], 3)); b.setAttribute('normal', new T.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], 3)); b.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); b.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new T.Mesh(b, new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.name = 'shell_sign'; return m;
}
/** 擋到鏡頭會變透明的自製網格，每筆 { x, z, r, g（Geo）, mesh, on(鏡頭 x, z, 玩家 x, z) }；模型的部分在 kit.js */
export const pillars = (h, mk) => [{ x: FACE, z: 0, r: .9, g: mk(), mesh: signText(), on: front }];
/** far：下側遠景（總覽時要藏起來）；g：固定外殼；r：天花；s：招牌 */
export function plaza(Z, g, r, s, C, far) {
  const A = 41, B = 47.5, S0 = 6, S1 = Z.z1, fl = (n, x0, x1, z0, z1, o) => g.mq(n, [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], o);
  // ---- 地板 ----
  fl('arcadeFloor', FACE, B, -5.5, S0, 'z'); fl('arcadeFloor', A, B, S0, S1, 'z'); fl('stoneFloor', 30, FACE, -4, 4);
  // ---- 走廊的牆、天花、懸吊招牌都是模型（kit.js 的 PLACE）----
  // ---- 3 號出口立面、雨遮、站內小廳也是模型；這裡只補轉角和街邊的深色石柱 ----
  const GR = (x0, x1, z0, z1, y1) => { const P = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]; for (const [a, b, c, d] of P) g.mq('granite', [a, 0, b], [c, 0, d], [c, y1, d], [a, y1, b]); }; GR(FACE - .1, A, 5.7, S0 + .05, 5.5); GR(B + .1, B + .8, 3.9, 4.6, 5.55); GR(B + .1, B + .8, -6.4, -5.7, 5.55);
  for (const z of [-4, 4]) { const q = z < 0 ? [30, z, FACE, z] : [FACE, z, 30, z]; g.mq('whiteWall', [q[0], 0, q[1]], [q[2], 0, q[3]], [q[2], Z.h, q[3]], [q[0], Z.h, q[1]]); }
  for (const [a, b] of [[S0, 3.98], [-3.98, -5.6]]) g.mq('granite', [FACE - .5, 0, a], [FACE - .5, 0, b], [FACE - .5, 5.5, b], [FACE - .5, 5.5, a]); // 門楣藏起來時，門洞兩旁不會看到後面的手扶梯井
  // ---- 街道：右邊和前方是馬路，遠處樓群和路樹 ----
  const street = '#2c2f35', walk = '#57534c'; g.floor(28, B + 6, -10, -5.5, -.006, walk, 2).floor(B, B + 6, -5.5, 16, -.006, walk, 2); g.box(4, 76, -.4, -.03, -60, -10, street, 'wall').box(B + 6, 76, -.4, -.035, -10, 22, street, 'wall'); for (let x = 8; x < 74; x += 5) g.box(x, x + 2.4, -.03, -.022, -19.1, -18.95, '#b9b6ab', 'wall'); g.box(20, 76, -.03, .1, -10.2, -10, '#8b877e', 'wall').box(B + 5.8, B + 6, -.03, .1, -10, 22, '#8b877e', 'wall');
  towers(g, 12, 7, -30, 1, 3, 24); for (const [x, z, k] of [[41, -8.6, 1], [49.5, -8.6, 2], [B + 4.4, -2, 3], [B + 4.4, 5, 4]]) tree(g, x, z, k);
  for (let z = -4.6; z < S0; z += 1.5) g.cyl(B + .25, z, .06, 0, .85, '#8d959a', 'plastic', 10).cyl(B + .25, z, .066, .7, .76, '#f0c94a', 'lamp', 10); for (let x = FACE + 1; x < B; x += 1.5) g.cyl(x, -5.75, .06, 0, .85, '#8d959a', 'plastic', 10).cyl(x, -5.75, .066, .7, .76, '#f0c94a', 'lamp', 10);
  for (const [x, z] of [[36, -9.6], [54, -9.4], [B + 5.4, 9]]) g.cyl(x, z, .07, 0, 5.6, '#3c4046', 'plastic', 10).box(x - .5, x + .5, 5.55, 5.68, z - .12, z + .12, '#3c4046').box(x - .4, x + .4, 5.52, 5.55, z - .09, z + .09, '#ffd996', 'lamp');
  far.box(B + 9, B + 17, 0, 19, -8, 12, '#232c3c', 'wall'); for (let y = 2; y < 17; y += 2.5) for (let z = -7; z < 11; z += 1.5) if (rnd(y, z) > .55) far.quad([B + 8.97, y, z], [B + 8.97, y, z + 1], [B + 8.97, y + 1.3, z + 1], [B + 8.97, y + 1.3, z], rnd(y, z, 2) > .5 ? '#e3b667' : '#8a6a3c', 'lamp');
}
