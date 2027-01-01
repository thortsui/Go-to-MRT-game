// 騎樓走廊模型組：產生 assets/kit-arcade.glb 和 kit-arcade.json。用法：node tools/build_kit_arcade.mjs
// 借用 3D Model 的壓縮套件；資料夾不在旁邊時用環境變數 MODEL_LIB 指到 …/3D Model/tools/pack.mjs。
// 單位公尺，y 向上，牆面正面朝 +z、原點在底邊中央；天花、懸吊物的原點在天花底面。天花件 x 是走廊寬、z 是走廊長，+z 是入口那一側。
// 材質只寫名字（不放貼圖、顏色），載入時換成 mat(名字, { tint: true })；頂點色是灰階明暗（含預先算好的接觸陰影）。
import { createRequire } from 'module'; import { pathToFileURL, fileURLToPath } from 'url'; import path from 'path'; import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), LIB = process.env.MODEL_LIB || path.resolve(HERE, '../../3D Model/tools/pack.mjs'), req = createRequire(pathToFileURL(LIB));
const { Document, NodeIO } = req('@gltf-transform/core'), { KHRDracoMeshCompression } = req('@gltf-transform/extensions'), { weld } = req('@gltf-transform/functions');

/** 可調尺寸：走廊淨寬、主段天花、入口段天花、牆高（格柵下緣）、格柵往內多少、模組長 */
export const D = { W: 6.5, H: 4.6, HE: 5.1, WALL: 3.4, IN: .85, L: 4, OUT: 5.55 };
const HW = D.W / 2, DROP = D.H - D.WALL, CW = HW - D.IN, GLOW = new Set(['lineLight', 'rectLight', 'whiteSign', 'slatGlow', 'goldWindow', 'screenGrad', 'downlight', 'clearGlass', 'doorGlass']);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

class Kit {
  constructor() { this.m = {}; this.shade = 1; }
  g(n) { return this.m[n] ??= { p: [], n: [], u: [], c: [], i: [] }; }
  v(g, p, n, c = 1) { const a = n.map(Math.abs), u = a[1] > .7 ? [p[0], p[2]] : a[0] > a[2] ? [p[2] * -Math.sign(n[0]), p[1]] : [p[0] * Math.sign(n[2] || 1), p[1]]; g.p.push(...p); g.n.push(...n); g.u.push(u[0], 1 - u[1]); g.c.push(c * this.shade); return g.p.length / 3 - 1; }
  /** 三角形：繞向自動對準法線，不會翻面 */
  t(g, a, b, c) { const P = i => g.p.slice(i * 3, i * 3 + 3), N = i => g.n.slice(i * 3, i * 3 + 3), f = cross(sub(P(b), P(a)), sub(P(c), P(a))); if (Math.hypot(...f) < 1e-9) return; dot(f, N(a)) + dot(f, N(b)) + dot(f, N(c)) >= 0 ? g.i.push(a, b, c) : g.i.push(a, c, b); }
  q(g, a, b, c, d) { this.t(g, a, b, c); this.t(g, a, c, d); }
  quad(mat, P, n, c = [1, 1, 1, 1]) { const g = this.g(mat), I = P.map((p, i) => this.v(g, p, n, c[i])); this.q(g, ...I); }
  /** 平面長方形。ax 是朝向：'z' '-z' 'y' '-y' 'x' '-x'；a、b 是另外兩軸的範圍；cut 是再切幾格；f(a,b) 給明暗 */
  flat(mat, ax, at, a0, a1, b0, b1, { cut = [1, 1], f } = {}) { const s = ax[0] === '-' ? -1 : 1, k = ax.at(-1), g = this.g(mat), N = k === 'x' ? [s, 0, 0] : k === 'y' ? [0, s, 0] : [0, 0, s], P = (a, b) => k === 'x' ? [at, b, a] : k === 'y' ? [a, at, b] : [a, b, at], A = Array.isArray(cut[0]) ? cut[0] : Array.from({ length: cut[0] + 1 }, (_, i) => a0 + (a1 - a0) * i / cut[0]), B = Array.isArray(cut[1]) ? cut[1] : Array.from({ length: cut[1] + 1 }, (_, i) => b0 + (b1 - b0) * i / cut[1]), I = A.map(a => B.map(b => this.v(g, P(a, b), N, f ? f(a, b) : 1))); for (let i = 0; i + 1 < A.length; i++) for (let j = 0; j + 1 < B.length; j++) this.q(g, I[i][j], I[i + 1][j], I[i + 1][j + 1], I[i][j + 1]); }
  /** 圓角方塊：倒角面沿用兩邊的法線，看起來是圓的。skip 列出看不到、要省掉的面；'x!' 是模組端面，留平的一片、不倒角，和隔壁深淺不同時才不會看穿 */
  box(mat, x0, x1, y0, y1, z0, z1, r = .012, skip = '') {
    const g = this.g(mat), lo = [x0, y0, z0], hi = [x1, y1, z1], K = skip.split(' ').filter(Boolean), off = new Set(K.map(v => v.replace('!', ''))), nm = (k, s) => (s < 0 ? '-' : '') + 'xyz'[k], on = (k, s) => !off.has(nm(k, s)); r = Math.min(r, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01); const id = {}; for (const v of K) if (v.endsWith('!')) { const s = v[0] === '-' ? -1 : 1; this.flat(mat, v.slice(0, -1), s < 0 ? x0 : x1, Math.min(z0, -.03), z1 - r * .3, y0, y1, { f: () => .8 }); }
    const vert = (k, s, c) => { const key = k + '' + s + c.join(); return id[key] ??= this.v(g, [0, 1, 2].map(j => j === k ? (s > 0 ? hi : lo)[j] : (c[j] > 0 ? hi[j] : lo[j]) - c[j] * (on(j, c[j]) ? r : 0)), [0, 1, 2].map(j => j === k ? s : 0)); };
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) if (on(k, s)) { const [a, b] = [(k + 1) % 3, (k + 2) % 3], C = (p, q) => { const c = [s, s, s]; c[a] = p; c[b] = q; return c; }; this.q(g, vert(k, s, C(-1, -1)), vert(k, s, C(1, -1)), vert(k, s, C(1, 1)), vert(k, s, C(-1, 1))); }
    for (let e = 0; e < 3; e++) { const [a, b] = [(e + 1) % 3, (e + 2) % 3]; for (const s of [-1, 1]) for (const t of [-1, 1]) if (on(a, s) && on(b, t)) { const C = w => { const c = [0, 0, 0]; c[a] = s; c[b] = t; c[e] = w; return c; }; this.q(g, vert(a, s, C(-1)), vert(a, s, C(1)), vert(b, t, C(1)), vert(b, t, C(-1))); } }
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) if (on(0, a) && on(1, b) && on(2, c)) this.t(g, vert(0, a, [a, b, c]), vert(1, b, [a, b, c]), vert(2, c, [a, b, c]));
  }
  /** 沿 z 拉長的斷面：pts 是 [x, y, nx, ny]，zs 是分段位置，f(z, i) 給明暗 */
  run(mat, pts, zs, f) { const g = this.g(mat), I = zs.map(z => pts.map((p, i) => this.v(g, [p[0], p[1], z], norm([p[2], p[3], 0]), f ? f(z, i) : 1))); for (let a = 0; a + 1 < zs.length; a++) for (let i = 0; i + 1 < pts.length; i++) this.q(g, I[a][i], I[a + 1][i], I[a + 1][i + 1], I[a][i + 1]); }
  /** 多邊形板（凸）：沿 z 有厚度，pts 是 [x, y]；skip 可略過側邊編號 */
  slab(mat, pts, z0, z1, { back = true, skip = [] } = {}) { const g = this.g(mat), A = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), P = A < 0 ? [...pts].reverse() : pts; for (const [z, n] of back ? [[z1, 1], [z0, -1]] : [[z1, 1]]) { const I = P.map(p => this.v(g, [...p, z], [0, 0, n])); for (let i = 1; i + 1 < P.length; i++) this.t(g, I[0], I[i], I[i + 1]); } P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (skip.some(f => f(p, q))) return; this.quad(mat, [[...p, z0], [...q, z0], [...q, z1], [...p, z1]], norm([q[1] - p[1], p[0] - q[0], 0])); }); }
  /** 圓柱或圓環的正面與外緣。ax：'z' 朝前、'-y' 朝下。h 是凸出多少 */
  disc(mat, c, r, h, { ax = 'z', n = 16, r0 = 0, cap = true } = {}) { const g = this.g(mat), P = (a, q, d) => ax === 'z' ? [c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q, c[2] + d] : [c[0] + Math.cos(a) * q, c[1] - d, c[2] + Math.sin(a) * q], R = a => ax === 'z' ? [Math.cos(a), Math.sin(a), 0] : [Math.cos(a), 0, Math.sin(a)], F = ax === 'z' ? [0, 0, 1] : [0, -1, 0], b = Math.min(.008, r * .2, h || 1), T = Array.from({ length: n + 1 }, (_, i) => i / n * Math.PI * 2), A = T.map(a => this.v(g, P(a, r, 0), R(a))), B = T.map(a => this.v(g, P(a, r, h - b), R(a))), C = T.map(a => this.v(g, P(a, r - b, h), F)), E = cap ? (r0 ? T.map(a => this.v(g, P(a, r0, h), F)) : this.v(g, P(0, 0, h), F)) : null, G = r0 ? T.map(a => this.v(g, P(a, r0, h), R(a).map(v => -v))) : 0, H = r0 ? T.map(a => this.v(g, P(a, r0, 0), R(a).map(v => -v))) : 0; for (let i = 0; i < n; i++) { if (h > .002) this.q(g, A[i], A[i + 1], B[i + 1], B[i]); this.q(g, B[i], B[i + 1], C[i + 1], C[i]); if (cap) r0 ? (this.q(g, C[i], C[i + 1], E[i + 1], E[i]), this.q(g, G[i], G[i + 1], H[i + 1], H[i])) : this.t(g, C[i], C[i + 1], E); } }
  /** 直立圓桿 */
  rod(mat, x, z, y0, y1, r, n = 10) { const g = this.g(mat), T = Array.from({ length: n + 1 }, (_, i) => i / n * Math.PI * 2), A = [y0, y1].map(y => T.map(a => this.v(g, [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)]))); for (let i = 0; i < n; i++) this.q(g, A[0][i], A[0][i + 1], A[1][i + 1], A[1][i]); }
  /** 半圓弧帶（自創的扇形紋），朝 +z 或 -z，有厚度 */
  arc(mat, x, y, r0, r1, z, h, s = 1, n = 12) { const g = this.g(mat), T = Array.from({ length: n + 1 }, (_, i) => i / n * Math.PI), P = (a, r, d) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z + d * s], F = [0, 0, s], f0 = T.map(a => this.v(g, P(a, r0, h), F)), f1 = T.map(a => this.v(g, P(a, r1, h), F)); for (let i = 0; i < n; i++) this.q(g, f0[i], f0[i + 1], f1[i + 1], f1[i]); for (const [r, k] of [[r0, -1], [r1, 1]]) { if (!r) continue; const N = a => [Math.cos(a) * k, Math.sin(a) * k, 0], a = T.map(t => this.v(g, P(t, r, h), N(t))), b = T.map(t => this.v(g, P(t, r, 0), N(t))); for (let i = 0; i < n; i++) this.q(g, a[i], a[i + 1], b[i + 1], b[i]); } }
  /** 三道弧加一個圓心，一朵扇形 */
  fan(mat, x, y, R, z, h, s = 1) { for (const [a, b] of [[.78, 1], [.44, .62], [0, .26]]) this.arc(mat, x, y, R * a, R * b, z, h, s, a ? 12 : 8); }
}

/** 一面石材：xs、ys 是分割線；每片有圓邊，縫是真的凹槽。皮的正面在 z = 0.02 */
function tiles(k, mat, xs, ys, { z = .02, gap = .007, r = .006, seam = 'darkBronze' } = {}) { const X0 = xs[0], X1 = xs.at(-1), e = (v, a, b) => v === a || v === b ? 0 : gap / 2; k.shade = .35; k.flat(seam, 'z', z - .014, X0, X1, ys[0], ys.at(-1)); k.shade = 1; for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) k.box(mat, xs[i] + e(xs[i], X0, X1), xs[i + 1] - e(xs[i + 1], X0, X1), ys[j] + gap / 2, ys[j + 1] - gap / 2, z - .014, z, r, '-z' + (xs[i] === X0 ? ' -x!' : '') + (xs[i + 1] === X1 ? ' x!' : '')); }
/** 踢腳：牆腳一條深色收邊 */
const plinth = (k, x0, x1, z = .045) => k.box('darkStone', x0, x1, 0, .13, 0, z, .01, '-z -y -x! x!');
/** 店內淺景：地板、背牆、側牆、天花，深 d */
function room(k, x0, x1, y1, d, { wall = 'whiteGloss', back = wall, floor = 'mallFloor', front = 0, dim = 1 } = {}) { k.shade = dim; k.flat(back, 'z', -d, x0, x1, .1, y1, { cut: [4, 3] }); k.flat(floor, 'y', .1, x0, x1, -d, -.06, { cut: [4, 2] }); k.flat('creamCeil', '-y', y1, x0, x1, -d, front, { cut: [4, 2] }); k.flat(wall, 'x', x0, -d, front, .1, y1, { cut: [2, 3] }); k.flat(wall, '-x', x1, -d, front, .1, y1, { cut: [2, 3] }); k.shade = 1; k.box('darkStone', x0, x1, 0, .1, -.06, 0, .004, '-z -y -x x'); }
/** 店內的白色直立燈板和天花白盒子（照片裡左側店內最亮的東西） */
function lightBay(k, x, w, y0, y1, z) { k.box('whiteGloss', x - w / 2 - .05, x + w / 2 + .05, y0 - .05, y1 + .05, z - .07, z, .012, '-z'); k.box('rectLight', x - w / 2, x + w / 2, y0, y1, z - .005, z + .012, .008, '-z'); }
/** 玻璃固定爪：圓盤加小軸 */
const clip = (k, x, y, z) => { k.disc('doorMetal', [x, y, z - .03], .016, .03, { n: 8, cap: false }); k.disc('doorMetal', [x, y, z], .038, .016, { n: 12 }); };

const PARTS = {
  // ── 主段的牆，寬 4、高 3.4 ──
  ar_wall_stone(k) { tiles(k, 'darkStone', [-2, -1, 0, 1, 2], [.13, 1.15, 2.3, D.WALL]); plinth(k, -2, 2); return { solid: [-2, 2, -.1, .05] }; },
  ar_shop_glass(k) { const H = D.WALL, d = .75, xs = [-2, -2 / 3, 2 / 3, 2], ys = [.13, 1.15, 2.3, H];
    room(k, -2, 2, H - .05, d); for (const x of [-1.34, 0, 1.34]) { lightBay(k, x, .62, .55, 2.2, -d + .09); k.box('rectLight', x - .36, x + .36, 2.62, 2.98, -d + .06, -.3, .012, '-z'); } for (const x of [-.67, .67]) k.box('creamCeil', x - .11, x + .11, .1, H - .05, -d, -.34, .012, '-z -y y');
    k.box('whiteGloss', -2, 2, .1, .42, -d, -.36, .015, '-z -y -x x'); k.box('doorMetal', -2, 2, 0, .13, -.05, .03, .008, '-z -y -x! x!'); k.box('doorMetal', -2, 2, H - .06, H, -.05, .03, .008, '-z y -x! x!');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) k.flat('clearGlass', 'z', .0, xs[i] + .004, xs[i + 1] - .004, ys[j] + .004, ys[j + 1] - (j === 2 ? .06 : .004)); k.shade = .5; for (const x of xs.slice(1, 3)) k.box('doorMetal', x - .005, x + .005, .13, H - .06, -.016, .002, .002, '-z -y y'); for (const y of ys.slice(1, 3)) k.box('doorMetal', -2, 2, y - .005, y + .005, -.016, -.001, .002, '-z -x! x!'); k.shade = 1;
    for (const x of xs.slice(1, 3)) for (const y of ys.slice(1, 3)) clip(k, x, y, .012); return { solid: [-2, 2, -.75, .05] }; },
  ar_shop_door(k) { const H = D.WALL, d = .75, T = 2.45; room(k, -2, 2, H - .05, d); for (const x of [-1.5, -.5, .5, 1.5]) lightBay(k, x, .56, .3, 2.25, -d + .09); k.box('rectLight', -1.7, 1.7, 2.66, 2.96, -d + .06, -.3, .012, '-z');
    k.box('doorMetal', -2, 2, T, T + .24, -.1, .1, .018, '-z -x! x!'); k.box('doorMetal', -2, 2, H - .06, H, -.05, .03, .008, '-z y -x! x!'); k.box('doorMetal', -2, 2, 0, .03, -.09, .06, .006, '-z -y -x! x!'); for (const x of [-1.94, 0, 1.94]) k.box('doorMetal', x - .06, x + .06, .03, T, -.08, .05, .012, '-z -y y');
    for (const c of [-.97, .97]) for (const s of [-1, 1]) { const x0 = s < 0 ? c - .9 : c + .006, x1 = s < 0 ? c - .006 : c + .9, z0 = -.045, z1 = .012; k.box('doorMetal', x0, x0 + .05, .045, T - .012, z0, z1, .008, '-z -y y'); k.box('doorMetal', x1 - .05, x1, .045, T - .012, z0, z1, .008, '-z -y y'); k.box('doorMetal', x0 + .05, x1 - .05, .045, .2, z0, z1, .008, '-z -x x'); k.box('doorMetal', x0 + .05, x1 - .05, T - .1, T - .012, z0, z1, .008, '-z -x x'); k.flat('doorGlass', 'z', -.018, x0 + .05, x1 - .05, .2, T - .1);
      const hx = c + s * .1; k.rod('goldFrame', hx, .07, .62, 1.9, .017); for (const y of [.62, 1.9]) k.box('goldFrame', hx - .02, hx + .02, y - .02, y + .02, .006, .09, .009, '-z'); }
    for (const [a, b] of [[-2, -2 / 3], [-2 / 3, 2 / 3], [2 / 3, 2]]) k.flat('clearGlass', 'z', 0, a + .004, b - .004, T + .24, H - .06); k.shade = .5; for (const x of [-2 / 3, 2 / 3]) k.box('doorMetal', x - .005, x + .005, T + .24, H - .06, -.016, .002, .002, '-z -y y'); k.shade = 1; for (const x of [-2 / 3, 2 / 3]) clip(k, x, T + .34, .012); return { solid: [-2, 2, -.75, .1] }; },
  ar_shop_window(k) { const H = D.WALL, d = .62, w = 1.12, y0 = .42, y1 = 2.36, O = 1.86;
    for (const s of [-1, 1]) { const a = s < 0 ? -O : w + .09, b = s < 0 ? -w - .09 : O; tiles(k, 'creamCeil', [a, b], [.13, 1.27, 2.45], { z: .03 }); k.box('darkStone', s < 0 ? -2 : O, s < 0 ? -O : 2, .13, H, 0, .03, .008, '-z -y ' + (s < 0 ? '-x!' : 'x!')); }
    tiles(k, 'darkStone', [-O, O], [3.2, H], { z: .02 }); plinth(k, -2, 2, .055); k.box('creamCeil', -w - .09, w + .09, .13, y0 - .08, 0, .03, .008, '-z -y -x x');
    for (const s of [-1, 1]) k.box('darkBronze', s < 0 ? -w - .09 : w, s < 0 ? -w : w + .09, y0 - .08, y1 + .09, -.1, .06, .014, '-z'); k.box('darkBronze', -w, w, y0 - .08, y0, -.1, .06, .014, '-z -x x'); k.box('darkBronze', -w, w, y1, y1 + .09, -.1, .06, .014, '-z -x x');
    const R = (a, b) => .74 + .26 * Math.exp(-(a * a * .9 + (b - 1.1) ** 2 * .7)); k.flat('goldWindow', 'z', -d, -w, w, y0, y1, { cut: [6, 6], f: R }); for (const [ax, x] of [['x', -w], ['-x', w]]) k.flat('goldFrame', ax, x, -d, -.1, y0, y1, { cut: [2, 3], f: a => .62 + .3 * (-a - .1) / d }); k.flat('goldFrame', '-y', y1, -w, w, -d, -.1, { f: () => .9 }); k.flat('goldFrame', 'y', y0, -w, w, -d, -.1, { f: (a, b) => b < -.3 ? .95 : .62 });
    [[.98, -.5], [.76, -.4], [.54, -.3]].forEach(([r, z], i) => { k.shade = [.82, .92, 1][i]; k.arc('goldFrame', 0, y0 + .34, r - .075, r, z, .05, 1, 20); for (const s of [-1, 1]) k.box('goldFrame', s < 0 ? -r : r - .075, s < 0 ? -r + .075 : r, y0, y0 + .345, z, z + .05, .006, '-z -y y'); }); k.shade = 1; k.box('goldFrame', -.3, .3, y0, y0 + .2, -.5, -.2, .02, '-y'); k.fan('goldFrame', 0, y0 + .2, .26, -.38, .05);
    k.flat('clearGlass', 'z', -.03, -w, w, y0, y1); band(k, -O, O, 2.45, 3.2); return { solid: [-2, 2, -.62, .06] }; },
  ar_signband(k) { band(k, -2, 2, 0, .75, true); return { solid: null }; },
  // ── 入口前那段的牆，寬 4、高 5.1 ──
  ar_entry_glass(k) { const H = D.HE, T = 3.3, d = .75; room(k, -1.78, 1.78, T - .09, d, { wall: 'darkBronze', floor: 'darkStone', front: -.1, dim: .7 }); for (const x of [-1.7, -.06, 1.58]) k.box('slatGlow', x, x + .12, .2, T - .2, -d, -d + .05, .01, '-z'); for (const x of [-.86, .78]) k.box('darkStone', x - .5, x + .5, .1, .62, -d, -.34, .02, '-z -y');
    for (const s of [-1, 1]) k.box('creamCeil', s < 0 ? -2 : 1.78, s < 0 ? -1.78 : 2, 0, H, -.1, .12, .02, '-z -y y ' + (s < 0 ? '-x' : 'x')); k.box('creamCeil', -1.78, 1.78, T - .1, T + .04, -.1, .1, .016, '-z -x x'); k.box('creamCeil', -1.78, 1.78, H - .12, H, -.1, .1, .016, '-z y -x x'); tiles(k, 'creamCeil', [-1.78, 0, 1.78], [T + .04, H - .12], { z: .04, gap: .01, r: .008 });
    k.box('creamCeil', -.045, .045, .14, T - .1, -.07, .05, .012, '-z -y y'); k.box('doorMetal', -1.78, 1.78, 0, .14, -.07, .05, .01, '-z -y -x x'); for (const s of [-1, 1]) k.flat('clearGlass', 'z', 0, s < 0 ? -1.78 : .045, s < 0 ? -.045 : 1.78, .14, T - .1); return { solid: [-2, 2, -.75, .12] }; },
  ar_entry_panel(k) { const H = D.HE, T = 4.35; tiles(k, 'whiteGloss', [-2, 0, 2], [.16, T], { z: .05, gap: .022, r: .014 }); k.box('darkStone', -2, 2, 0, .16, 0, .03, .008, '-z -y -x! x!'); k.shade = .4; k.box('steelBeam', -2, 2, T, T + .07, -.0, .02, .004, '-z -x x'); k.shade = 1;
    const n = norm([0, -.38, .6]); k.quad('whiteGloss', [[-2, T + .07, .1], [2, T + .07, .1], [2, H, .62], [-2, H, .62]], norm([0, -.52, .68]), [.8, .8, 1, 1]); k.flat('whiteGloss', '-y', T + .07, -2, 2, 0, .1, { f: () => .7 }); return { solid: [-2, 2, -.1, .06] }; },
  // ── 天花：橫跨全寬、長 4 ──
  ar_ceil: k => ceil(k, [-1.6, -.8, 0, .8, 1.6], [[0, -1.3], [1, .9], [2, 1.75], [3, -.35]]),
  ar_ceil_b: k => ceil(k, [-1.6, -.8, 0, .8, 1.6], [[0, 1.45], [1, -.6], [2, .35], [3, -1.7]]),
  ar_ceil_start: k => ceil(k, [-1.6, -.8, 0], [[1, 1.15], [0, -.9]], true),
  ar_ceil_entry(k) { const g = .012, zs = [-2, .7, 2], n = 6; k.shade = .3; k.flat('steelBeam', '-y', .022, -HW, HW, -2, 2); k.shade = 1; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = -HW + D.W * i / n, b = a + D.W / n; k.box('greyPanelCeil', a + (i ? g / 2 : 0), b - (i < n - 1 ? g / 2 : 0), 0, .02, zs[j] + g / 2, zs[j + 1] - g / 2, .007, 'y' + (i ? '' : ' -x') + (i < n - 1 ? '' : ' x')); }
    for (let i = 0; i < 5; i++) light(k, -HW + D.W * (i + .55 + (i > 2 ? .5 : 0)) / n, 1.35, .085); for (const [x, z] of [[-1.95, -.7], [.75, -.4], [2.7, -1]]) head(k, x, z); return {}; },
  // ── 兩段之間的橫梁、端部收邊 ──
  ar_beam(k) { beam(k, D.HE - D.H); return {}; },
  ar_beam_out(k) { beam(k, D.OUT - D.H); return {}; },
  ar_column(k) { const H = D.WALL; tiles(k, 'creamCeil', [-.4, .4], [.13, 1.75, H], { z: .1, gap: .008, r: .012 }); k.box('darkStone', -.415, .415, 0, .13, 0, .115, .01, '-z -y'); return { solid: [-.4, .4, 0, .115] }; },
  ar_edge(k) { k.box('darkBronze', -.05, .05, 0, D.WALL, -.06, .08, .014, '-y y -z'); return { solid: [-.05, .05, -.06, .08] }; },
  ar_edge_tall(k) { k.box('steelBeam', -.06, .06, 0, D.HE, -.06, .13, .016, '-y y -z'); return { solid: [-.06, .06, -.06, .13] }; },
  // ── 懸吊物，原點在天花 ──
  ar_hang_sign(k) { const y0 = -.88, y1 = -.3, w = 1.05; k.box('darkBronze', -w, w, y0, y1, -.09, .09, .016); for (const s of [-1, 1]) for (const x of [-.72, -.36, 0, .36, .72]) k.fan('whiteSign', x, y0 + .2, .165, .09 * s, .014, s); for (const s of [-1, 1]) k.box('whiteSign', -.93, .93, y0 + .135, y0 + .15, s < 0 ? -.1 : .088, s < 0 ? -.088 : .1, .003, s < 0 ? 'z' : '-z'); for (const x of [-.58, .58]) { k.box('doorMetal', x - .025, x + .025, y1, -.02, -.025, .025, .007, '-y y'); k.box('doorMetal', x - .07, x + .07, -.02, 0, -.06, .06, .006, 'y'); } return {}; },
  ar_screen(k) { const w = 1.9, y0 = -.87, y1 = -.12; k.box('steelBeam', -w, w, y0, y1, -.07, .07, .014); for (const s of [1, -1]) { k.flat('screenGrad', s < 0 ? '-z' : 'z', s * .0745, -w + .035, w - .035, y0 + .035, y1 - .035); } for (const x of [-1.3, 1.3]) { k.box('doorMetal', x - .025, x + .025, y1, -.015, -.025, .025, .006, '-y y'); k.box('doorMetal', x - .08, x + .08, -.018, 0, -.06, .06, .006, 'y'); } return {}; },
  // ── 小配件 ──
  ar_blade_sign(k) { k.box('doorMetal', -.06, .06, .03, .25, 0, .03, .008, '-z'); k.box('doorMetal', -.05, .05, 0, .28, .03, .78, .012); for (const s of [-1, 1]) k.box('whiteSign', s < 0 ? -.056 : .046, s < 0 ? -.046 : .056, .025, .255, .055, .755, .004, s < 0 ? 'x' : '-x'); return {}; },
  ar_cctv(k) { k.disc('whiteGloss', [0, 0, 0], .05, .03, { n: 12 }); k.box('whiteGloss', -.018, .018, -.018, .018, .03, .1, .006, '-z'); k.box('whiteGloss', -.045, .045, -.05, .04, .08, .3, .018); k.disc('darkBronze', [0, -.005, .3], .03, .008, { n: 12 }); return {}; },
  ar_motif(k) { for (const [x, r] of [[-.62, .24], [0, .34], [.62, .24]]) k.fan('whiteSign', x, 0, r, 0, .05); k.box('whiteSign', -.95, .95, -.09, -.045, 0, .05, .01, '-z'); return {}; },
};
/** 白色發光長招牌帶：燈箱凸出牆面 0.13，上下有細邊框 */
function band(k, x0, x1, y0, y1, open) { const e = open ? ' -x x' : ''; k.box('doorMetal', x0, x1, y0, y0 + .03, 0, .14, .006, '-z' + e); k.box('doorMetal', x0, x1, y1 - .03, y1, 0, .14, .006, '-z' + e); k.box('whiteSign', x0 + (open ? 0 : .005), x1 - (open ? 0 : .005), y0 + .03, y1 - .03, 0, .13, .012, '-z -y y' + e); }
function light(k, x, z, r) { k.disc('whiteGloss', [x, 0, z], r, .012, { ax: '-y', n: 20, r0: r * .72 }); k.disc('downlight', [x, 0, z], r * .73, .004, { ax: '-y', n: 16 }); }
function head(k, x, z) { k.disc('doorMetal', [x, 0, z], .034, .01, { ax: '-y', n: 10 }); k.disc('doorMetal', [x, -.01, z], .012, .03, { ax: '-y', n: 6 }); }
/** 奶油天花：lines 是橫向燈線的 z，links 是 [第幾個間隔, x] 的短燈線；兩側是斜的古銅格柵 */
function ceil(k, lines, links, start) {
  const L = D.L / 2, lw = .07, dp = .035, edges = [-L, ...lines.flatMap(z => [z - lw / 2, z + lw / 2]), L], near = z => Math.min(...lines.map(v => Math.abs(v - z)), 9), lit = (x, z) => .9 + .1 * Math.exp(-((near(z) / .16) ** 2)), soft = (a, b) => { const o = [a]; for (const v of [a + .1, a + .24, b - .24, b - .1]) if (v > o.at(-1) + .04 && v < b - .04) o.push(v); return [...o, b]; };
  const plate = (x0, x1, z0, z1) => k.flat('creamCeil', '-y', 0, x0, x1, z0, z1, { cut: [[x0, x1], soft(z0, z1)], f: lit }), slot = (x0, x1, z0, z1, ends) => { k.flat('lineLight', '-y', dp, x0, x1, z0, z1); };
  for (let i = 0; i < edges.length; i += 2) { const z0 = edges[i], z1 = edges[i + 1], cut = links.filter(([g]) => g === i / 2 - 1).map(v => v[1]).sort((a, b) => a - b), xs = [-CW, ...cut.flatMap(x => [x - lw / 2, x + lw / 2]), CW]; for (let j = 0; j < xs.length; j += 2) { plate(xs[j], xs[j + 1], z0, z1); for (const [n, x] of [['-x', xs[j]], ['x', xs[j + 1]]]) if (Math.abs(x) < CW) k.flat('lineLight', n, x, z0, z1, 0, dp, { f: () => .86 }); for (const [n, z] of [['-z', z0], ['z', z1]]) if (Math.abs(z) < L) k.flat('lineLight', n, z, xs[j], xs[j + 1], 0, dp, { f: () => .86 }); } for (const x of cut) k.flat('lineLight', '-y', dp, x - lw / 2, x + lw / 2, z0, z1); }
  for (const z of lines) k.flat('lineLight', '-y', dp, -CW, CW, z - lw / 2, z + lw / 2);
  // 格柵：10 根，斜面從牆頂到天花；正面在燈線的位置有一段亮斑（照片裡最明顯的金色反光）
  const N = 10, dx = D.IN, dy = DROP, len = Math.hypot(dx, dy), ux = -dx / len, uy = dy / len, bar = .094, th = .05, P = len / N, zs = [-L]; for (const z of [...lines].sort((a, b) => a - b)) zs.push(z - .17, z - .04, z + .04, z + .17); zs.push(L);
  for (const s of [-1, 1]) { const at = (t, o) => [s * (HW + ux * t - uy * o), -DROP + uy * t - dx / len * o], U = [s * ux, uy], F = [-s * uy, -dx / len]; // U 沿斜面往上、F 朝走道
    for (let i = 0; i < N; i++) { const a = P * (i + .5) - bar / 2, b = a + bar, r = .012, pt = (t, o, n) => [...at(t, o), ...n], m = U.map(v => -v), hot = (z, j) => { const q = Math.min(...lines.map(v => Math.abs(v - z))), v = q < .1 ? 1 : .68 + .012 * ((i * 7) % 5); return j > 1 ? v : v * .7; }; k.run('bronzeSlat', [pt(a, -th, m), pt(a, -r, m), pt(a + r, 0, F), pt(b, 0, F)], zs, hot);
      // 縫裡：靠上面那根的下緣有一道金光，往下變暗
      const c0 = P * (i - .5) + bar / 2, c1 = a; if (i) k.run('slatGlow', [[...at(c0 - .01, -th), ...F], [...at((c0 + c1) / 2, -th), ...F], [...at(c1 + .01, -th), ...F]], [-L, L], (z, j) => [.05, .1, .42][j]); }
    k.shade = .5; k.run('darkBronze', [[...at(-.02, -th), ...F], [...at(P / 2 - bar / 2 + .01, -th), ...F]], [-L, L]); k.run('darkBronze', [[...at(len - P / 2 + bar / 2 - .01, -th), ...F], [...at(len + .03, -th), ...F]], [-L, L]); k.shade = 1;
    // 格柵上緣的發亮飾條；第一段要過了空白天花才開始，端面是方的
    const z1 = start ? .42 : L, a = s * (CW - .15), b = s * (CW + .02); k.box('creamCeil', Math.min(a, b), Math.max(a, b), -.1, 0, -L, z1, .012, 'y -z' + (start ? '' : ' z')); k.flat('lineLight', s < 0 ? 'x' : '-x', a - s * .003, -L, z1 - .015, -.03, -.008, { f: () => .95 });
    // 牆頂的深色收邊
    const e0 = s * (HW - .1), e1 = s * (HW + .02); k.box('darkBronze', Math.min(e0, e1), Math.max(e0, e1), -DROP - .0, -DROP + .035, -L, L, .008, '-z z ' + (s < 0 ? '-x' : 'x')); }
  for (const [x, z] of start ? [[-1.1, 1.2], [.9, .75], [1.9, 1.5]] : [[-1.9, -1.2], [.55, 1.2], [1.5, -.45]]) head(k, x, z); return {};
}
/** 橫梁：梁底比主段天花低 0.04，兩端是深色直立收邊，蓋住格柵的端面 */
function beam(k, up) { const d = .17, y0 = -.04; k.box('steelBeam', -HW, HW, y0, up, -d, d, .018, 'y -x x'); k.shade = .5; for (const s of [-1, 1]) { const p = [[s * HW, y0], [s * (CW - .02), y0], [s * (HW - .06), -DROP - .01], [s * HW, -DROP - .01]]; k.slab('darkBronze', p, -.05, .05, { skip: [(a, b) => a[0] === b[0], (a, b) => a[1] === y0 && b[1] === y0] }); const a = s * (HW - .34), b = s * HW; k.box('steelBeam', Math.min(a, b), Math.max(a, b), -DROP - .03, y0, -d - .03, d + .03, .016, 'y ' + (s < 0 ? '-x' : 'x')); } k.shade = 1; }

/** 接觸陰影：每個頂點往外打線，被自己的零件擋住越多越暗。發光材質和玻璃不算 */
function bake(k, wall) { const T = []; for (const [n, g] of Object.entries(k.m)) { if (/Glass/.test(n)) continue; for (let i = 0; i < g.i.length; i += 3) { const [a, b, c] = [0, 1, 2].map(j => g.p.slice(g.i[i + j] * 3, g.i[i + j] * 3 + 3)), e1 = sub(b, a), e2 = sub(c, a); T.push({ a, e1, e2, lo: [0, 1, 2].map(j => Math.min(a[j], b[j], c[j])), hi: [0, 1, 2].map(j => Math.max(a[j], b[j], c[j])) }); } }
  const R = 32, M = .5, dirs = Array.from({ length: R }, (_, i) => { const z = 1 - (i + .5) / R, r = Math.sqrt(1 - z * z), a = i * 2.399963; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
  for (const [n, g] of Object.entries(k.m)) { if (GLOW.has(n)) continue; for (let v = 0; v < g.c.length; v++) { const N = g.n.slice(v * 3, v * 3 + 3), t = norm(cross(Math.abs(N[1]) > .9 ? [1, 0, 0] : [0, 1, 0], N)), b = cross(N, t), o = [0, 1, 2].map(j => g.p[v * 3 + j] + N[j] * .004), near = T.filter(q => [0, 1, 2].every(j => q.lo[j] < o[j] + M && q.hi[j] > o[j] - M)); let occ = 0, sum = 0; for (const d of dirs) { const w = d[2], D3 = [0, 1, 2].map(j => t[j] * d[0] + b[j] * d[1] + N[j] * d[2]); let h = M; sum += w; if (wall && D3[1] < -1e-3) { const q = o[1] / -D3[1]; if (q < h) h = q; } for (const q of near) { const p = cross(D3, q.e2), det = dot(q.e1, p); if (Math.abs(det) < 1e-9) continue; const s = sub(o, q.a), u = dot(s, p) / det; if (u < 0 || u > 1) continue; const c = cross(s, q.e1), y = dot(D3, c) / det; if (y < 0 || u + y > 1) continue; const l = dot(q.e2, c) / det; if (l > 1e-4 && l < h) h = l; } occ += w * (1 - h / M); } g.c[v] *= 1 - .6 * occ / sum; } } }

const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('kit-arcade'), mats = {}, info = {}; doc.getRoot().getAsset().generator = 'build_kit_arcade';
for (const [name, fn] of Object.entries(PARTS)) { const k = new Kit(), o = fn(k); bake(k, /wall|shop|entry_(glass|panel)|column|edge/.test(name)); const mesh = doc.createMesh(name), lo = [9, 9, 9], hi = [-9, -9, -9]; let tri = 0;
  for (const [m, g] of Object.entries(k.m)) { for (let i = 0; i < g.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], g.p[i]); hi[i % 3] = Math.max(hi[i % 3], g.p[i]); } tri += g.i.length / 3; const A = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), col = new Float32Array(g.c.length * 3); g.c.forEach((c, i) => col.fill(Math.min(1, c), i * 3, i * 3 + 3)); mats[m] ??= doc.createMaterial(m).setRoughnessFactor(.8).setMetallicFactor(0); mesh.addPrimitive(doc.createPrimitive().setMaterial(mats[m]).setIndices(A('SCALAR', new Uint32Array(g.i))).setAttribute('POSITION', A('VEC3', new Float32Array(g.p))).setAttribute('NORMAL', A('VEC3', new Float32Array(g.n))).setAttribute('TEXCOORD_0', A('VEC2', new Float32Array(g.u))).setAttribute('COLOR_0', A('VEC3', col))); }
  scene.addChild(doc.createNode(name).setMesh(mesh)); const r = v => +v.toFixed(3); info[name] = { min: lo.map(r), max: hi.map(r), size: hi.map((v, i) => r(v - lo[i])), tris: tri, mats: Object.keys(k.m), solid: o.solid || null }; }
// 位置用 16 位元，4 公尺的接縫誤差約 0.1 公釐
await doc.transform(weld()); doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({ method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER, encodeSpeed: 0, decodeSpeed: 4, quantizationBits: { POSITION: 16, NORMAL: 9, COLOR: 8, TEX_COORD: 11 } });
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({ 'draco3d.encoder': await req('draco3dgltf').createEncoderModule() }), OUT = process.env.KIT_OUT || path.resolve(HERE, '../assets'), glb = await io.writeBinary(doc); fs.writeFileSync(path.join(OUT, 'kit-arcade.glb'), glb);
fs.writeFileSync(path.join(OUT, 'kit-arcade.json'), JSON.stringify({ unit: 'm', dims: D, kb: Math.round(glb.length / 1024), note: 'solid = [x0, x1, z0, z1]，牆的碰撞長方形；null 是不擋路', parts: info }, null, 1));
console.table(Object.fromEntries(Object.entries(info).map(([n, v]) => [n, { size: v.size.join(' × '), tris: v.tris, mats: v.mats.length }]))); console.log('KB', Math.round(glb.length / 1024));
