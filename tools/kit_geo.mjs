// 模型組共用的幾何工具：圓邊方塊、擠出、車削、天花板片、燈具。單位公尺，y 向上，正面 +z。
// 每個面都給「朝外的法線」，三角形方向自動對齊法線，所以不會翻面。
import { ShapeUtils, Vector2 } from '../vendor/three/three.core.min.js';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, mix = (a, b, t) => a + (b - a) * t;
export class Part {
  constructor(name, info = {}) { this.name = name; this.info = info; this.m = new Map(); this.off = [0, 0, 0]; this.rot = 0; }
  get(m) { return this.m.get(m) || this.m.set(m, { P: [], N: [], U: [], C: [], I: [] }).get(m); }
  /** f 裡面加的東西都移到 (x,y,z)、繞 y 轉 r 度 */
  at(x, y, z, r, f) { const o = this.off, q = this.rot, c = Math.cos(q), s = Math.sin(q); this.off = [o[0] + c * x + s * z, o[1] + y, o[2] - s * x + c * z]; this.rot += r * Math.PI / 180; f(this); this.off = o; this.rot = q; return this; }
  v(m, p, n, c = 1, uv) {
    const g = this.get(m), [x, y, z] = p, a = n.map(Math.abs), u = uv || (a[1] > a[0] && a[1] > a[2] ? [x, z] : a[0] > a[2] ? [z, y] : [x, y]);
    const k = Math.cos(this.rot), s = Math.sin(this.rot), o = this.off; g.P.push(k * x + s * z + o[0], y + o[1], -s * x + k * z + o[2]); g.N.push(k * n[0] + s * n[2], n[1], -s * n[0] + k * n[2]); g.U.push(...u); g.C.push(c, c, c); return g.P.length / 3 - 1;
  }
  /** 凸多邊形：pts 每點 [位置, 法線, 明暗?, uv?] */
  poly(m, pts) {
    const q = norm(pts.reduce((a, p) => a.map((v, i) => v + p[1][i]), [0, 0, 0])), i = pts.map(p => this.v(m, ...p)), g = this.get(m);
    for (let k = 1; k + 1 < pts.length; k++) { const c = cross(sub(pts[k][0], pts[0][0]), sub(pts[k + 1][0], pts[0][0])); if (Math.hypot(...c) < 1e-10) continue; dot(c, q) > 0 ? g.I.push(i[0], i[k], i[k + 1]) : g.I.push(i[0], i[k + 1], i[k]); }
    return this;
  }
  quad(m, a, b, c, d, n, col = 1, uv) { return this.poly(m, [a, b, c, d].map((p, i) => [p, n, Array.isArray(col) ? col[i] : col, uv?.[i]])); }
  /** 朝 +z 的長方形；uv 是從左下角起算的公尺，unit 時改成 0～1 */
  face(m, x0, x1, y0, y1, z, { col = 1, unit = false } = {}) { const w = unit ? 1 : x1 - x0, h = unit ? 1 : y1 - y0; return this.quad(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], col, [[0, 0], [w, 0], [w, h], [0, h]]); }
  /** 圓邊方塊。skip 例如 '-z+x'：那一面不畫，相鄰的面直接延伸到邊界（接縫用） */
  box(m, x0, x1, y0, y1, z0, z1, r = .01, skip = '-z', col = 1) {
    const B = [[x0, x1], [y0, y1], [z0, z1]], has = (k, s) => !skip.includes((s > 0 ? '+' : '-') + 'xyz'[k]), S = [-1, 1]; r = Math.min(r, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01);
    const V = (k, s) => { const p = s.map((v, j) => B[j][v > 0 ? 1 : 0] - (j !== k && has(j, v) ? v * r : 0)); return [p, [0, 1, 2].map(j => j === k ? s[k] : 0), typeof col === 'function' ? col(...p) : col]; };
    for (let k = 0; k < 3; k++) {
      const a = (k + 1) % 3, b = (k + 2) % 3, mk = (sk, sa, sb) => { const s = []; s[k] = sk; s[a] = sa; s[b] = sb; return s; };
      for (const s of S) if (has(k, s)) this.poly(m, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => V(k, mk(s, p, q))));
      if (r > 1e-5) for (const s of S) for (const t of S) if (has(k, s) && has(a, t)) this.poly(m, [V(k, mk(s, t, -1)), V(k, mk(s, t, 1)), V(a, mk(s, t, 1)), V(a, mk(s, t, -1))]);
    }
    if (r > 1e-5) for (const x of S) for (const y of S) for (const z of S) if (has(0, x) && has(1, y) && has(2, z)) this.poly(m, [0, 1, 2].map(k => V(k, [x, y, z])));
    return this;
  }
  /** 剖面 [u,v,明暗?] 沿長度 l0～l1 擠出；map(u,v,l) 轉成座標。法線在行進方向的右手邊，side=-1 換邊 */
  extrude(m, pts, l0, l1, map, { open = false, side = 1, smooth = 50, caps = '' } = {}) {
    const n = pts.length, E = []; for (let i = 0; i < (open ? n - 1 : n); i++) { const a = pts[i], b = pts[(i + 1) % n], d = norm([b[0] - a[0], b[1] - a[1]]); E.push([d[1] * side, -d[0] * side]); }
    const o = map(0, 0, 0), dir = (u, v) => norm(sub(map(u, v, 0), o)), lim = Math.cos(smooth * Math.PI / 180), avg = (a, b) => a && b && a[0] * b[0] + a[1] * b[1] > lim ? [a[0] + b[0], a[1] + b[1]] : null;
    E.forEach((e, i) => { const a = pts[i], b = pts[(i + 1) % n], na = dir(...(avg(E[open ? i - 1 : (i + n - 1) % n], e) || e)), nb = dir(...(avg(e, E[open ? i + 1 : (i + 1) % n]) || e));
      this.poly(m, [[map(a[0], a[1], l0), na, a[2]], [map(a[0], a[1], l1), na, a[2]], [map(b[0], b[1], l1), nb, b[2]], [map(b[0], b[1], l0), nb, b[2]]]); });
    if (caps) { const T = ShapeUtils.triangulateShape(pts.map(p => new Vector2(p[0], p[1])), []), ax = norm(sub(map(0, 0, 1), o)); for (const [c, l, s] of [['0', l0, -1], ['1', l1, 1]]) if (caps.includes(c)) for (const t of T) this.poly(m, t.map(i => [map(pts[i][0], pts[i][1], l), ax.map(v => v * s), pts[i][2]])); }
    return this;
  }
  /** 車削：剖面 [半徑, 高, 明暗?]，往上走時朝外；side=-1 朝內 */
  lathe(m, pts, seg = 16, c = [0, 0, 0], ax = 'y', { side = 1, smooth = 50 } = {}) {
    const E = []; for (let i = 0; i + 1 < pts.length; i++) { const d = norm([pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]); E.push([d[1] * side, -d[0] * side]); }
    const lim = Math.cos(smooth * Math.PI / 180), avg = (a, b) => a && b && a[0] * b[0] + a[1] * b[1] > lim ? norm([a[0] + b[0], a[1] + b[1]]) : null, mp = (r, h, t) => { const a = r * Math.cos(t), b = r * Math.sin(t); return ax === 'y' ? [a, h, b] : ax === 'z' ? [a, b, h] : [h, a, b]; };
    E.forEach((e, i) => { const na = avg(E[i - 1], e) || e, nb = avg(e, E[i + 1]) || e, a = pts[i], b = pts[i + 1], q = (p, n, t) => [mp(p[0], p[1], t).map((v, j) => v + c[j]), mp(n[0], n[1], t), p[2]];
      for (let k = 0; k < seg; k++) { const t0 = k / seg * 2 * Math.PI, t1 = (k + 1) / seg * 2 * Math.PI, l = []; if (a[0] > 1e-6) l.push(q(a, na, t0), q(a, na, t1)); else l.push(q(a, na, (t0 + t1) / 2)); if (b[0] > 1e-6) l.push(q(b, nb, t1), q(b, nb, t0)); else l.push(q(b, nb, (t0 + t1) / 2)); this.poly(m, l); } });
    return this;
  }
  /** 沿折線的圓管（兩端不封） */
  tube(m, path, r, seg = 6, { closed = false, col = 1 } = {}) {
    let ref = null; const n = path.length, R = path.map((p, i) => { const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = norm(sub(b, a)), h = ref || (Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), k0 = dot(h, t), u = norm(h.map((v, j) => v - t[j] * k0)), w = cross(t, u); ref = u; // 沿路帶著同一個方向，轉彎才不會扭
      return Array.from({ length: seg }, (_, k) => { const s = (k + .5) / seg * 2 * Math.PI, d = u.map((v, j) => v * Math.cos(s) + w[j] * Math.sin(s)); return [p.map((v, j) => v + d[j] * r), d, col]; }); });
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < seg; k++) { const A = R[i], B = R[(i + 1) % n], j = (k + 1) % seg; this.poly(m, [A[k], A[j], B[j], B[k]]); } return this;
  }
  /** 有倒角、可開洞的板片。dir 'down' 天花朝下：u=x v=z；'front' 朝 +z：u=x v=y。flush 的那幾側（l r b t）不倒角 */
  tile(m, u0, u1, v0, v1, w, { r = .012, holes = [], flush = '', dir = 'down', col = 1 } = {}) {
    const f = c => flush.includes(c) ? 0 : r, a0 = u0 + f('l'), a1 = u1 - f('r'), b0 = v0 + f('b'), b1 = v1 - f('t'), down = dir === 'down', P = (u, v, d) => down ? [u, w + d, v] : [u, v, w - d], F = down ? [0, -1, 0] : [0, 0, 1], sd = (a, b) => down ? [a, 0, b] : [a, b, 0], k = (u, v) => typeof col === 'function' ? col(u, v) : col, c = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
    if (!holes.length) this.poly(m, c.map(([u, v]) => [P(u, v, 0), F, k(u, v)]));
    else {
      const H = holes.map(h => h.r ? Array.from({ length: h.n || 20 }, (_, i) => { const t = i / (h.n || 20) * 2 * Math.PI; return [h.u + h.r * Math.cos(t), h.v + h.r * Math.sin(t)]; }) : [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([p, q]) => [h.u + p * h.w / 2, h.v + q * h.h / 2]));
      const all = [...c, ...H.flat()], V2 = l => l.map(p => new Vector2(...p)), T = ShapeUtils.triangulateShape(V2(c), H.map(V2)), id = all.map(p => this.v(m, P(...p, 0), F, k(...p))), g = this.get(m);
      for (const t of T) { const q = t.map(i => P(...all[i], 0)); dot(cross(sub(q[1], q[0]), sub(q[2], q[0])), F) > 0 ? g.I.push(id[t[0]], id[t[1]], id[t[2]]) : g.I.push(id[t[0]], id[t[2]], id[t[1]]); }
    }
    const e = (s, A, B, C, D, n) => flush.includes(s) || r < 1e-5 || this.poly(m, [[P(...A, 0), F, k(...A)], [P(...B, 0), F, k(...B)], [P(...C, r), n, k(...C) * .9], [P(...D, r), n, k(...D) * .9]]);
    e('b', c[0], c[1], [u1, v0], [u0, v0], sd(0, -1)); e('t', c[3], c[2], [u1, v1], [u0, v1], sd(0, 1)); e('l', c[0], c[3], [u0, v1], [u0, v0], sd(-1, 0)); e('r', c[1], c[2], [u1, v1], [u1, v0], sd(1, 0)); return this;
  }
  /** 板片排成格子，縫底是另一種材質。us、vs 是分割線（含兩端），端點的縫只畫一半，接起來剛好一條；ends 的那幾側不留縫 */
  grid(m, us, vs, w, { gap = .012, gapU = gap, gapV = gap, r = .012, seam = 'steelBeam', dir = 'down', holes = [], ends = '', col = 1, seamCol = 1 } = {}) {
    const d = (u0, u1, v0, v1) => dir === 'down' ? this.quad(seam, [u0, w + r, v0], [u1, w + r, v0], [u1, w + r, v1], [u0, w + r, v1], [0, -1, 0], seamCol) : this.quad(seam, [u0, v0, w - r], [u1, v0, w - r], [u1, v1, w - r], [u0, v1, w - r], [0, 0, 1], seamCol), n = us.length - 1, q = vs.length - 1, has = c => ends.includes(c);
    const U0 = i => us[i] + (i === 0 && has('l') ? 0 : gapU / 2), U1 = i => us[i + 1] - (i === n - 1 && has('r') ? 0 : gapU / 2), V0 = j => vs[j] + (j === 0 && has('b') ? 0 : gapV / 2), V1 = j => vs[j + 1] - (j === q - 1 && has('t') ? 0 : gapV / 2);
    for (let i = 0; i < n; i++) for (let j = 0; j < q; j++) { const a = U0(i), b = U1(i), c = V0(j), e = V1(j), flush = (i === 0 && has('l') ? 'l' : '') + (i === n - 1 && has('r') ? 'r' : '') + (j === 0 && has('b') ? 'b' : '') + (j === q - 1 && has('t') ? 't' : '');
      this.tile(m, a, b, c, e, w, { r, flush, dir, holes: holes.filter(h => h.u > a && h.u < b && h.v > c && h.v < e), col: typeof col === 'function' ? (u, v) => col(u, v, i, j) : col }); }
    for (let j = 0; j <= q; j++) { const a = j ? V1(j - 1) : vs[0], b = j < q ? V0(j) : vs[q]; if (b - a > 1e-6) d(us[0], us[n], a, b); }
    for (let i = 0; i <= n; i++) { const a = i ? U1(i - 1) : us[0], b = i < n ? U0(i) : us[n]; if (b - a > 1e-6) for (let j = 0; j < q; j++) d(a, b, V0(j), V1(j)); } return this;
  }
  /** 圓嵌燈（天花要先開半徑 R 的洞）：外圈、內斜面、燈面 */
  down(x, z, R = .085, { trim = 'whiteGloss', lens = 'downlight', n = 20, deep = .05, lip = .024, proud = .008, y = 0 } = {}) {
    return this.at(x, y, z, 0, () => this.lathe(trim, [[R + lip, 0, .82], [R + lip * .7, -proud], [R, -proud], [R * .97, 0, .96], [R * .8, deep, .9]], n, [0, 0, 0], 'y', { side: -1, smooth: 60 }).lathe(lens, [[R * .8, deep], [0, deep]], n, [0, 0, 0], 'y', { side: -1 }));
  }
  /** 長方形嵌燈（天花要先開 w×h 的洞） */
  rect(x, z, w, h, { trim = 'whiteGloss', lens = 'rectLight', deep = .035, t = .018, proud = .008, y = 0 } = {}) {
    const i = .022, R = (d, q) => [[-w / 2 - d, q, -h / 2 - d], [w / 2 + d, q, -h / 2 - d], [w / 2 + d, q, h / 2 + d], [-w / 2 - d, q, h / 2 + d]], out = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]], L = R(-i, deep);
    const band = (A, B, s, dn, c) => { for (let k = 0; k < 4; k++) this.quad(trim, A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k], norm([out[k][0] * s, dn, out[k][2] * s]), c); };
    return this.at(x, y, z, 0, () => { band(R(t, 0), R(t * .6, -proud), 1, -1, .85); band(R(t * .6, -proud), R(0, -proud), 0, -1, 1); band(R(0, -proud), R(-i, deep), -1, -.5, .97); this.quad(lens, ...L, [0, -1, 0], 1, [[0, 0], [w - 2 * i, 0], [w - 2 * i, h - 2 * i], [0, h - 2 * i]]); });
  }
  tris() { let n = 0; for (const g of this.m.values()) n += g.I.length / 3; return n; }
  bounds() { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const g of this.m.values()) for (let i = 0; i < g.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], g.P[i]); hi[i % 3] = Math.max(hi[i % 3], g.P[i]); } return [lo, hi]; }
}
export const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
export { mix, norm };
