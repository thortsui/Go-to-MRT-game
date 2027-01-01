// 路人分部位：打包時把每個點標上部位編號，遊戲裡依每個人的號碼換顏色（js/palette.js）。
// 1 外層上衣、2 內搭和圍巾、3 下身、4 帽子、5 包包、6 頭髮、7 皮膚、8 戴帽子時要收起來的頭髮、0 固定顏色（鞋子、手上的東西、配件）
// 1～6、8 的頂點顏色只存明暗（一半亮度＝原色），顏色由遊戲乘上去。
export const HAIR_CELL = 16, KNIT_CELL = 17; // 臉圖集剩下的格子
const f3 = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, g3 = t => t > .206893 ? t ** 3 : (t - 16 / 116) / 7.787, lum = (r, g, b) => .2126 * r + .7152 * g + .0722 * b, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lab = (r, g, b) => { const x = f3((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f3(lum(r, g, b)), z = f3((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const unlab = (L, a, b) => { const y = (L + 16) / 116, X = .9505 * g3(y + a / 500), Y = g3(y), Z = 1.089 * g3(y - b / 200); return [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z].map(v => cl(v)); };
/** 依相連的零件分組：每個點的零件編號，和每個零件的範圍、材質、代表色（最亮的四分之一，避開陰影） */
function pieces(q) {
  const n = q.P.length / 3, up = new Int32Array(n).map((_, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, key = new Map(), u = (a, b) => { up[f(a)] = f(b); };
  for (let i = 0; i < n; i++) { const k = q.Q[i] + [0, 1, 2].map(a => Math.round(q.P[i * 3 + a] * 2e4)).join(); if (key.has(k)) u(i, key.get(k)); else key.set(k, i); } for (let i = 0; i < q.I.length; i += 3) { u(q.I[i], q.I[i + 1]); u(q.I[i + 1], q.I[i + 2]); }
  const B = new Map(), id = new Int32Array(n); for (let i = 0; i < n; i++) { const r = f(i), b = B.get(r) || B.set(r, { lo: [9, 9, 9], hi: [-9, -9, -9], n: 0, m: q.Q[i], v: [] }).get(r); b.n++; b.v.push(i); for (let a = 0; a < 3; a++) { b.lo[a] = Math.min(b.lo[a], q.P[i * 3 + a]); b.hi[a] = Math.max(b.hi[a], q.P[i * 3 + a]); } id[i] = r; }
  for (const b of B.values()) { const s = b.v.map(i => [lum(q.C[i * 3], q.C[i * 3 + 1], q.C[i * 3 + 2]), i]).sort((x, y) => y[0] - x[0]).slice(0, Math.ceil(b.n / 4)), c = [0, 0, 0]; for (const [, i] of s) for (let a = 0; a < 3; a++) c[a] += q.C[i * 3 + a] / s.length; b.Y = Math.max(.004, lum(...c)); b.lab = lab(...c); b.size = Math.max(...b.hi.map((v, a) => v - b.lo[a])); b.y = (b.lo[1] + b.hi[1]) / 2; b.x = (b.lo[0] + b.hi[0]) / 2; b.arm = b.v.reduce((s, i) => s + (Math.abs(q.W[i * 2] - 1) > 3.5 || false), 0) / b.n; }
  return { id, B };
}
const near = (p, r, d) => Math.hypot(p.lab[1] - r.lab[1], p.lab[2] - r.lab[2]) < d && Math.abs(p.lab[0] - r.lab[0]) < 30;
// 每一款的特例：(零件, 頭的高度) → 部位；沒回傳就照一般規則
const RULE = [
  p => p.x > .17 && p.y < .62 && p.y > .25 ? (p.size > .15 ? 5 : 0) : /* 領帶 */ p.size > .25 && p.hi[0] - p.lo[0] < .09 && p.y > .75 ? 2 : p.m === 'cloth' && p.y > .85 && p.lab[0] > 75 && !p.hand ? 1 : undefined, // 襯衫的領子、袖口跟襯衫同色
  p => p.x > .17 && p.y < .62 && p.m === 'leather' ? 5 : undefined,
  (p, H) => p.y > H && p.size > .35 && p.m === 'cloth' ? 6 : undefined,
  (p, H) => p.y > H + .2 && p.m === 'cloth' ? 9 : p.hi[2] < 0 && p.y > .6 && p.size > .12 ? 5 : p.lo[1] > .25 && p.hi[1] < .72 && p.size > .25 && p.m === 'cloth' ? 3 : undefined,
  p => p.lo[1] > .3 && p.hi[1] < .68 && p.size > .3 ? 3 : undefined,
  p => p.hi[2] < -.03 && p.y > .6 && p.size > .12 ? 5 : undefined,
  (p, H) => p.y > H + .2 && p.m === 'cloth' ? 9 : p.lo[1] > .3 && p.hi[1] < .69 && p.size > .3 ? (p.n > 1500 ? 3 : 9 /* 裙子上貼的細白線精簡後會破成尖角 */) : undefined,
  (p, H) => p.lo[1] > .15 && p.hi[1] < .8 && p.size > .3 && p.m === 'cloth' ? 1 : undefined,
  () => undefined,
  p => Math.abs(p.x) > .17 && p.y < .6 && p.size > .2 && p.lo[1] > .2 && p.m === 'cloth' ? 5 : undefined,
  () => undefined,
  p => p.hi[2] < -.1 && p.y > .6 && p.size > .12 ? 5 : p.lo[2] > .08 && p.y > .55 && p.y < .95 ? 0 : undefined,
];
export function split(q, k, atlas) {
  const { id, B } = pieces(q), H = q.piv.head[1] - q.off[1], all = [...B.values()], G = new Map(), n = q.H.length;
  // 膚色的樣本取自手；模型庫有些耳機、髮箍也算在皮膚材質裡，顏色差太多的不算皮膚
  const ref = []; for (let i = 0; i < n; i++) if (q.K[i] && Math.abs(Math.abs(q.L[i * 3]) - .42) < .01) ref.push(lab(q.C[i * 3], q.C[i * 3 + 1], q.C[i * 3 + 2])); const mid = a => ref.map(v => v[a]).sort((x, y) => x - y)[ref.length * .75 | 0], S = [mid(0), mid(1), mid(2)];
  const isSkin = p => p.size > .36 && Math.hypot(p.lab[1], p.lab[2]) < 6 && p.y > H || Math.hypot(p.lab[1] - S[1], p.lab[2] - S[2]) < 15 && Math.abs(p.lab[0] - S[0]) < 30 && Math.hypot(p.lab[1], p.lab[2]) > .6 * Math.hypot(S[1], S[2]);
  const cloth = all.filter(p => p.m === 'cloth' && p.lo[1] > .4 && p.y > .65 && p.y < H).sort((a, b) => b.n - a.n), main = cloth[0];
  for (const p of all) { let g; if (p.m === 'skin') g = isSkin(p) ? 7 : 0; else if (/^fur/.test(p.m)) g = p.lo[1] > .7 || p.hi[1] > H ? 6 : p.y > .6 && p.size > .05 && near(p, { lab: lab(.05, .03, .02) }, 25) ? 6 : 0;
    else g = RULE[k](p, H) ?? (p.m !== 'cloth' && p.m !== 'leather' ? 0 : p.hi[1] < .24 || p.lo[1] > H + .12 ? 0 : p.lo[1] < .2 && p.hi[1] > .5 ? 3 : p.y < .5 ? 0 : p === main ? 1 : p.m === 'leather' ? (p.size > .13 ? 5 : 0) : near(p, main, 9) ? 1 : p.size > .16 ? 2 : 0);
    G.set(p, g); }
  q.G = new Uint8Array(n); const R = {}; for (const p of all) { const g = G.get(p); if (g && g !== 7) (R[g] ??= []).push(p); } for (const g in R) R[g] = Math.max(...R[g].sort((a, b) => b.n - a.n).slice(0, 1).map(p => p.Y)); // 每個部位的基準亮度＝最大那一塊
  if (process.env.SHOW) for (const p of all.sort((a, b) => b.n - a.n).slice(0, 40)) console.log(k, '部位', G.get(p), p.m, p.n, p.lo.map(v => v.toFixed(2)).join(), p.hi.map(v => v.toFixed(2)).join(), 'Lab', p.lab.map(v => v.toFixed(0)).join());
  const c = crown(q, all.filter(p => p.y > H), G); q.crown = c;
  for (const p of all) { const g0 = G.get(p); for (const i of p.v) { /* 外套款的袖子和裡面的身體是同一塊：身體那一段跟內搭同色，精簡後就算從襯衫穿出一點也看不出來 */ const g = p === main && /^(7|9|10)$/.test(k) && q.W[i * 2] > -.5 && q.W[i * 2] < 3.5 ? 2 : g0; q.G[i] = g; const o = i * 3; if (g === 7) continue;
    if (!g || g === 9) { const [L, a, b] = lab(q.C[o], q.C[o + 1], q.C[o + 2]), ch = Math.hypot(a, b), s = Math.min(1, 20 / (ch + 1e-6)); q.C.set(unlab(Math.min(L, 78), a * s, b * s), o); continue; } // 固定色的小東西只壓掉太鮮豔的
    const v = .5 * cl((lum(q.C[o], q.C[o + 1], q.C[o + 2]) / (g === g0 ? R[g] : p.Y)) ** .72, .26, 1.5); q.C[o] = q.C[o + 1] = q.C[o + 2] = v; if (g === 6) strand(q, i, c, atlas); } }
  const I = []; for (let i = 0; i < q.I.length; i += 3) if (q.G[q.I[i]] !== 9) I.push(q.I[i], q.I[i + 1], q.I[i + 2]); q.I = Uint32Array.from(I); // 模型原本的帽子換成自己做的
  if (k === 11) for (const p of all) if (!G.get(p) && p.size > .35 && p.y > H) for (const i of p.v) { const x = q.P[i * 3] - c.x, z = q.P[i * 3 + 2] - c.z, l = Math.hypot(x, z); q.P[i * 3] += x / l * .014; q.P[i * 3 + 2] += z / l * .014; } // 頭帶往外一點，精簡後才不會陷進頭髮裡斷成幾截
  return peel(scalp(q, c, atlas), c);
}
/** 拿掉怎麼看都看不到的內層（外套裡面的身體、裙子裡的腿根），精簡後才不會從外層穿出來。手臂會擺動，和身體分開判斷；頭皮全部留著 */
function peel(q, c) {
  const S = 320, m = q.I.length / 3, see = new Uint8Array(m), px = new Float32Array(m), arm = i => q.W[i * 2] > 3.5 || q.W[i * 2] < -.5, keepS = new Set(c.s.v), dirs = []; for (const e of [-.5, -.1, .35, .8, 1.35]) for (let k = 0; k < 14; k++) dirs.push([k / 14 * 6.2832 + e, e]);
  for (const set of [0, 1]) for (const [a, e] of dirs) { const X = [Math.cos(a), 0, -Math.sin(a)], Z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]], D = new Float32Array(S * S).fill(-9), T = new Int32Array(S * S).fill(-1), pr = i => { const p = [q.P[i * 3], q.P[i * 3 + 1] - .8, q.P[i * 3 + 2]], d = v => v[0] * p[0] + v[1] * p[1] + v[2] * p[2]; return [(d(X) + 1) * S / 2, (d(Y) + 1) * S / 2, d(Z)]; };
    for (let t = 0; t < m; t++) { const v = [0, 1, 2].map(k => q.I[t * 3 + k]); if (arm(v[0]) !== !!set) continue; const [A, B, C] = v.map(pr), ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(ar) < 1e-9) continue; const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(S - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(S - 1, Math.ceil(Math.max(A[1], B[1], C[1]))); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const w1 = ((x - A[0]) * (C[1] - A[1]) - (y - A[1]) * (C[0] - A[0])) / ar, w2 = ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) / ar; if (w1 < -.01 || w2 < -.01 || w1 + w2 > 1.01) continue; const z = A[2] + w1 * (B[2] - A[2]) + w2 * (C[2] - A[2]), o = y * S + x; if (z > D[o]) { D[o] = z; T[o] = t; } } }
    for (const t of T) if (t >= 0) { see[t] = 1; px[t]++; } }
  const { id } = pieces(q), cnt = new Map(), vis = new Map(); for (let t = 0; t < m; t++) { const k = id[q.I[t * 3]], c = cnt.get(k) || cnt.set(k, [0, 0]).get(k); c[0] += see[t]; c[1]++; vis.set(k, (vis.get(k) || 0) + px[t]); } // 每塊零件看得到多少
  const pk = i => [0, 1, 2].map(a => Math.round(q.P[i * 3 + a] * 2e4)).join(), on = new Set(); for (let t = 0; t < m; t++) if (see[t]) for (let k = 0; k < 3; k++) on.add(pk(q.I[t * 3 + k])); const I = []; for (let t = 0; t < m; t++) { const v = [q.I[t * 3], q.I[t * 3 + 1], q.I[t * 3 + 2]]; if (see[t] || keepS.has(v[0]) || v.some(i => on.has(pk(i)))) I.push(...v); } const I2 = []; for (let t = 0; t < m; t++) { const c = cnt.get(id[q.I[t * 3]]); if (c[0] > c[1] * .06) I2.push(q.I[t * 3], q.I[t * 3 + 1], q.I[t * 3 + 2]); } /* 中、遠距離：整塊零件要留就留完整（切開的邊緣精簡後會破），幾乎看不到的整塊拿掉 */ console.log('看不到的內層', m - I.length / 3, '／', m, '面'); return { ...q, I: Uint32Array.from(I), I2: Uint32Array.from(I2), cid: id, vis, head: id[c.s.v[0]] };
}
const put = (q, i, cell, u, v, { GX, GY }) => { q.U[i * 2] = (cell % GX + cl(u, .02, .98)) / GX; q.U[i * 2 + 1] = (Math.floor(cell / GX) + cl(v, .02, .98)) / GY; };
/** 頭髮的絲紋：繞頭一圈、左右對稱，從頭頂往下流 */
const strand = (q, i, c, atlas) => put(q, i, HAIR_CELL, Math.abs(Math.atan2(q.P[i * 3] - c.x, q.P[i * 3 + 2] - c.z)) / Math.PI, (c.y + .35 - q.P[i * 3 + 1]) / 1, atlas);
/** 頭的中心和大小 */
function crown(q, all, G) { const s = all.filter(p => G.get(p) === 7).sort((a, b) => b.size - a.size)[0]; return { x: s.x, y: s.y, z: (s.lo[2] + s.hi[2]) / 2, rx: (s.hi[0] - s.lo[0]) / 2, ry: (s.hi[1] - s.lo[1]) / 2, rz: (s.hi[2] - s.lo[2]) / 2, s }; }
/** 被頭髮蓋住的頭皮也塗成頭髮的顏色：遠處精簡後頭髮縮進去一點，才不會露出一塊禿頭 */
function scalp(q, c, atlas) {
  const T = []; for (let i = 0; i < q.I.length; i += 3) if (q.G[q.I[i]] === 6 && q.P[q.I[i] * 3 + 1] > c.y - c.ry) T.push([0, 1, 2].map(k => [0, 1, 2].map(a => q.P[q.I[i + k] * 3 + a]))); if (!T.length) return q;
  const O = [c.x, c.y, c.z], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], E = T.map(t => [t[0], sub(t[1], t[0]), sub(t[2], t[0])]), cov = new Map();
  for (const i of c.s.v) { const p = [q.P[i * 3], q.P[i * 3 + 1], q.P[i * 3 + 2]], d = sub(p, O), L = Math.hypot(...d); let hit = false; for (const [a, e, f] of E) { const h = X(d, f), g = dot(e, h); if (Math.abs(g) < 1e-9) continue; const s = sub(O, a), u = dot(s, h) / g; if (u < 0 || u > 1) continue; const r = X(s, e), v = dot(d, r) / g; if (v < 0 || u + v > 1) continue; const t = dot(f, r) / g; if (t > .96 && (t - 1) * L < .13) { hit = true; break; } } cov.set(i, hit); }
  const ext = [], map = new Map(), n = q.G.length, I = q.I.slice(), dup = i => { if (!map.has(i)) { map.set(i, n + ext.length); ext.push(i); } return map.get(i); }; for (let i = 0; i < I.length; i += 3) if ([0, 1, 2].every(k => cov.get(I[i + k]))) for (let k = 0; k < 3; k++) I[i + k] = dup(I[i + k]);
  const r = grow(q, ext, I); ext.forEach((_, j) => { const i = n + j; r.G[i] = 6; r.C.fill(.3, i * 3, i * 3 + 3); strand(r, i, c, atlas); }); return r;
}
/** 複製幾個點接在後面 */
function grow(q, ext, I) { const add = (a, w) => { const o = new a.constructor(a.length + ext.length * w); o.set(a); ext.forEach((v, j) => { for (let k = 0; k < w; k++) o[a.length + j * w + k] = a[v * w + k]; }); return o; }; return { ...q, P: add(q.P, 3), N: add(q.N, 3), C: add(q.C, 3), L: add(q.L, 3), W: add(q.W, 2), U: add(q.U, 2), G: add(q.G, 1), H: [...q.H, ...ext.map(v => q.H[v])], K: [...q.K, ...ext.map(v => q.K[v])], Q: [...q.Q, ...ext.map(v => q.Q[v])], I }; }
/** 3 號漁夫帽、6 號貝雷帽、7 號毛帽、9 號棒球帽：自己做的，沒有任何字樣，三種距離都看得出是什麼帽子。7、9 號遊戲裡只有一半的人戴；戴的時候把會穿出帽子的頭髮收起來 */
export function hatOf(q, k, atlas) {
  const kind = { 3: 'bucket', 6: 'beret', 7: 'beanie', 9: 'cap' }[k]; if (!kind) return null; const c = q.crown, hair = []; for (let i = 0; i < q.G.length; i++) if (q.G[i] === 6 && i < q.H.length && /^fur/.test(q.Q[i])) hair.push(i);
  // 帽子的大小：包住頭髮主體（最大的那一塊）
  const { id, B } = pieces(q), big = [...B.values()].filter(p => /^fur/.test(p.m) && p.size > .3).sort((a, b) => b.hi[1] - a.hi[1])[0], yb = c.y + c.ry * ({ cap: .36, beanie: .3, bucket: .47, beret: .42 })[kind]; let top = 0; for (const i of big.v) top = Math.max(top, q.P[i * 3 + 1]);
  const V = big.v.filter(i => q.P[i * 3 + 1] > yb - .02).map(i => [q.P[i * 3], q.P[i * 3 + 1], q.P[i * 3 + 2]]), lo = [0, 2].map(a => Math.min(...V.map(v => v[a]))), hi = [0, 2].map(a => Math.max(...V.map(v => v[a]))), C = [(lo[0] + hi[0]) / 2, yb - .03, (lo[1] + hi[1]) / 2]; let R = [(hi[0] - lo[0]) / 2, top - C[1], (hi[1] - lo[1]) / 2], e = 1; for (const v of V) e = Math.max(e, Math.hypot((v[0] - C[0]) / R[0], (v[1] - C[1]) / R[1], (v[2] - C[2]) / R[2])); R = R.map(r => r * Math.min(e, 1.1) + .012);
  for (const p of B.values()) if (/^fur/.test(p.m) && p !== big && p.hi[1] > yb + .03 && p.size < .24 && p.v.some(i => Math.hypot((q.P[i * 3] - C[0]) / R[0], (q.P[i * 3 + 1] - C[1]) / R[1], (q.P[i * 3 + 2] - C[2]) / R[2]) > .97)) for (const i of p.v) q.G[i] = 8;
  console.log(k, kind, '中心', C.map(v => v.toFixed(2)).join(), '半徑', R.map(v => v.toFixed(3)).join(), '收起來的髮束', q.G.filter(g => g === 8).length);
  const P = [], N = [], A = [], U = [], I = [[], [], []], vert = (p, n, a, u) => { P.push(...p); const l = Math.hypot(...n) || 1; N.push(...n.map(v => v / l)); A.push(a * .5); U.push(u); return P.length / 3 - 1; };
  const dome = (l, seg, rings, t0, grow, cellOf, shade) => { const g = []; for (let j = 0; j <= rings; j++) { const t = t0 + (Math.PI / 2 - t0) * j / rings, row = []; for (let i = 0; i <= seg; i++) { const a = i / seg * 6.2832, s = Math.cos(t), x = Math.sin(a) * s, z = Math.cos(a) * s, y = Math.sin(t); row.push(vert([C[0] + x * (R[0] + grow), C[1] + y * (R[1] + grow), C[2] + z * (R[2] + grow)], [x / R[0], y / R[1], z / R[2]], shade(a, t), cellOf(a, t))); } g.push(row); } for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = g[j][i], b = g[j][i + 1], d = g[j + 1][i], f = g[j + 1][i + 1]; I[l].push(a, b, f); if (j < rings - 1) I[l].push(a, f, d); } };
  const tube = (l, seg, Y, grow, cellOf, shade) => { const g = Y.map(([y, r, ny]) => Array.from({ length: seg + 1 }, (_, i) => { const a = i / seg * 6.2832, x = Math.sin(a), z = Math.cos(a), s = Math.sqrt(Math.max(.05, 1 - (Math.max(0, y) / R[1]) ** 2)); return vert([C[0] + x * (R[0] * s + r), C[1] + y, C[2] + z * (R[2] * s + r)], [x, ny, z], shade(a, y), cellOf(a, y)); })); for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < seg; i++) { const a = g[j][i], b = g[j][i + 1], d = g[j + 1][i], f = g[j + 1][i + 1]; I[l].push(a, b, f, a, f, d); } };
  const ball = (l, seg, rings, o, r) => { const g = []; for (let j = 0; j <= rings; j++) g.push(Array.from({ length: seg + 1 }, (_, i) => { const a = i / seg * 6.2832, t = -1.5708 + 3.1416 * j / rings, n = [Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t)]; return vert(o.map((v, m) => v + n[m] * r * (m === 1 ? .88 : 1)), n, .92 + .12 * n[1], [KNIT_CELL, i / seg * .5, j / rings * .4]); })); for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = g[j][i], b = g[j][i + 1], d = g[j + 1][i], f = g[j + 1][i + 1]; if (j) I[l].push(a, b, f); if (j < rings - 1) I[l].push(a, f, d); } };
  const knit = (a, t) => [KNIT_CELL, a / 6.2832, t / 2], flat = () => null, SEG = [18, 12, 7], RIN = [5, 3, 2];
  for (let l = 0; l < 3; l++) if (kind === 'beanie') { dome(l, SEG[l], RIN[l], .12, [.004, .01, .022][l], knit, (a, t) => .86 + .14 * Math.sin(t)); const h = .085; tube(l, SEG[l], l < 2 ? [[-.018, .004, -1], [-.014, .024, -.3], [h * .5, .03, .1], [h, .022, .5], [h + .008, .004, 1]] : [[-.018, .012, -.5], [h, .026, .2], [h + .008, .004, 1]], 0, knit, () => 1.12); ball(l, [10, 7, 5][l], [6, 4, 3][l], [C[0], C[1] + R[1] + .032, C[2]], .045); }
  else { /* 一圈一圈疊起來：[高度, 半徑倍數, 往外加, 法向往上, 明暗] */
    const S = SEG[l], t = [.004, .01, .02][l], h = R[1], lay = (prof, tilt, cap) => { const g = prof.map(([y, k, o, ny, sh]) => Array.from({ length: S + 1 }, (_, i) => { const a = i / S * 6.2832, x = Math.sin(a), z = Math.cos(a); return vert(tilt(x * (R[0] * k + o), y, z * (R[2] * k + o)), [x, ny, z], sh, null); })); for (let j = 0; j < g.length - 1; j++) for (let i = 0; i < S; i++) I[l].push(g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j][i], g[j + 1][i + 1], g[j + 1][i]); if (cap) { const o = vert(tilt(0, cap, 0), [0, 1, 0], 1, null); for (let i = 0; i < S; i++) I[l].push(o, g.at(-1)[i], g.at(-1)[i + 1]); } }, far = (_, j) => l < 2 || j !== 1;
    if (kind === 'bucket') { const up = (x, y, z) => [C[0] + x, C[1] + y, C[2] + z]; /* 直筒、平頂，帽緣往下斜 */ lay([[-.01, 1.03, t, 0, .74], [.035, 1.02, t, 0, .86], [h * .98, .81, t, .25, .96], [h * 1.03, .77, t, 1.4, 1.06]].filter(far), up); lay([[h * 1.03, .77, t, 9, .98]], up, h * 1.05); lay([[.03, 1.02, t, 1.2, .98], [-.012, 1.03, .035, 1, .93], [-.05, 1.04, .066, .8, .9]].filter(far), up); lay([[.008, 1.02, 0, -1, .42], [-.055, 1.04, .063, -1, .55]], up); }
    else if (kind === 'beret') { const tilt = (x, y, z) => [C[0] + x + y * .16, C[1] + y - x * .2, C[2] + z - y * .1]; /* 圓扁、往一邊歪，下面一圈帽口，頂上一根小短梗 */ lay([[-.008, 1, t, -.2, 1], [.03, 1, t + .004, 0, .9], [.04, 1.16, 0, -.9, .55], [h * .5, 1.3, 0, 0, .86], [h * .8, 1.16, 0, .8, .95], [h * 1.02, .62, 0, 2.5, 1]].filter(far), tilt, h * 1.1); if (l < 2) ball(l, 5, 3, tilt(0, h * 1.1 + .012, 0), .014); }
    else cap(l); }
  function cap(l) { const six = a => .8 + .2 * Math.min(1, Math.abs(Math.sin(a * 3)) * 5); dome(l, SEG[l], RIN[l], .05, [.006, .01, .018][l], flat, (a, t) => six(a) * (.88 + .12 * Math.sin(t))); if (l < 2) ball(l, 6, 3, [C[0], C[1] + R[1] + .006, C[2]], .014);
    // 帽舌：往前伸、兩邊往下彎
    const W = [12, 8, 4][l], D = [3, 2, 1][l], rows = [1, -1].map(s => Array.from({ length: D + 1 }, (_, j) => Array.from({ length: W + 1 }, (_, i) => { const a = (i / W - .5) * 2.1, f = j / D, x = Math.sin(a), z = Math.cos(a), out = .135 * f * Math.cos(a * .72) ** .6, th = .007 * (1 - f * .6); return vert([C[0] + x * (R[0] + .004) * (1 + f * .05), C[1] + .022 - x * x * .035 - f * .02 - f * x * x * .02 + s * th, C[2] + z * (R[2] + .004) + out], [x * .5, s * 1.6, .25], s > 0 ? .86 : .5, null); })));
    rows.forEach((g, m) => { for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const a = g[j][i], b = g[j][i + 1], d = g[j + 1][i], f = g[j + 1][i + 1]; if (m) I[l].push(a, b, f, a, f, d); else I[l].push(a, f, b, a, d, f); } }); for (let i = 0; i < W; i++) { const a = rows[0][D][i], b = rows[0][D][i + 1], d = rows[1][D][i], f = rows[1][D][i + 1]; I[l].push(a, f, b, a, d, f); } }
  const n = q.G.length, m = P.length / 3, src = c.s.v.find(i => q.P[i * 3 + 1] > yb), r = grow(q, Array(m).fill(src), q.I); r.P.set(P, n * 3); r.N.set(N, n * 3); for (let i = 0; i < m; i++) { r.C.fill(A[i], (n + i) * 3, (n + i) * 3 + 3); r.G[n + i] = 4; if (U[i]) put(r, n + i, ...U[i], atlas); else put(r, n + i, 15 + 3, .04, .96, atlas); }
  // 面的正反：法向要朝外
  return { q: r, I: I.map(L => L.flatMap((_, i) => { if (i % 3) return []; const t = [L[i], L[i + 1], L[i + 2]], p = t.map(v => P.slice(v * 3, v * 3 + 3)), a = p[1].map((v, e) => v - p[0][e]), b = p[2].map((v, e) => v - p[0][e]), x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = x.reduce((s, v, e) => s + v * (N[t[0] * 3 + e] + N[t[1] * 3 + e] + N[t[2] * 3 + e]), 0); return (d < 0 ? [t[0], t[2], t[1]] : t).map(v => v + n); })) };
}
