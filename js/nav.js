// 流向圖：從目標往外算一次最短距離，之後每個人只要查表就知道往哪走。純計算。
import { ZONES, SPAWN, BACK } from './layout.js';
import { zoneHits, wellHits, areaOf, WG, EDGE, INSIDE } from './space.js';
import { WELLS } from './layout.js';
const S = .125, X0 = -12, Z0 = -84, W = 512, H = 752, BODY = .23; // 每格 12.5 公分
export class Nav {
  /** extra：另外要擋住的長方形（多人模式的販賣機） */
  constructor(box, extra = []) {
    this.rects = [...ZONES.flatMap((_, i) => zoneHits(i, box)), ...WELLS.flatMap(wellHits), ...extra]; this.box = box;
    // 每平方公尺記住附近有哪些長方形，查碰撞才快
    const bw = this.bw = Math.ceil(W * S), bh = Math.ceil(H * S); this.bins = Array.from({ length: bw * bh }, () => []); this.rects.forEach(r => { for (let i = Math.max(0, Math.floor(r[0] - X0 - .6)); i <= Math.min(bw - 1, Math.floor(r[1] - X0 + .6)); i++) for (let j = Math.max(0, Math.floor(r[2] - Z0 - .6)); j <= Math.min(bh - 1, Math.floor(r[3] - Z0 + .6)); j++) this.bins[j * bw + i].push(r); });
    this.free = new Uint8Array(W * H); this.soft = new Uint8Array(W * H); const start = this.cell(SPAWN(1)[0], ZONES[3].origin[2] + SPAWN(1)[1]); const block = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + (i + .5) * S, z = Z0 + (j + .5) * S; let d = 9; for (const r of this.near(x, z)) d = Math.min(d, Math.hypot(x - Math.min(r[1], Math.max(r[0], x)), z - Math.min(r[3], Math.max(r[2], z)))); if (d < BODY) block[j * W + i] = 1; else this.soft[j * W + i] = d < .3 ? 14 : d < .45 ? 6 : d < .65 ? 2 : 0; }
    const q = [start]; this.free[start] = 1; while (q.length) { const c = q.pop(), i = c % W; for (const [n, ok] of [[c - 1, i > 0], [c + 1, i < W - 1], [c - W, c >= W], [c + W, c < W * (H - 1)]]) if (ok && !block[n] && !this.free[n]) { this.free[n] = 1; q.push(n); } }
    const lane = dir => { const b = new Uint8Array(W * H); for (const g of WG) for (const l of g.lanes) if (l.dir === dir) for (let j = 0; j < H; j++) { const z = Z0 + (j + .5) * S; if (z > g.b && z < g.a) for (let i = 0; i < W; i++) if (Math.abs(X0 + (i + .5) * S - l.x) < .7) b[j * W + i] = 1; } return b; };
    this.down = this.field((x, z) => areaOf(x, z) === 0 && z > INSIDE, lane(1)); this.up = this.field((x, z) => areaOf(x, z) === 3 && z > ZONES[3].origin[2] + BACK, lane(-1));
  }
  /** 在某一段走道（ZONES[a].legs[k]）的 v 位置，左右可以走的範圍（柱子和小東西不算斷開）；座標都是世界座標 */
  span(a, k, v) { const g = ZONES[a].legs[k], oz = ZONES[a].origin[2], alongX = g[4] === 'x', s = (this.spans ??= {})[a * 9 + k] ??= [], n = Math.floor((v + 100) * 2); if (s[n]) return s[n]; const V = (n + .5) / 2 - 100, c = g[6] + (alongX ? oz : 0), lo = alongX ? g[2] + oz : g[0], hi = alongX ? g[3] + oz : g[1], scan = d => { let b = c, gap = 0; for (let t = c; t > lo && t < hi; t += d) { if (alongX ? this.ok(V, t) : this.ok(t, V)) { b = t; gap = 0; } else if ((gap += S) > 1.3) break; } return b; }; return s[n] = [scan(-S), scan(S)]; }
  cell(x, z) { return Math.floor((z - Z0) / S) * W + Math.floor((x - X0) / S); }
  near(x, z) { return this.bins[Math.floor(z - Z0) * this.bw + Math.floor(x - X0)] || []; }
  /** 附近 0.65 公尺內都沒有牆，不用檢查碰撞 */
  open(x, z) { const c = this.cell(x, z); return this.free[c] === 1 && this.soft[c] === 0; }
  ok(x, z) { return this.free[this.cell(x, z)] === 1; }
  field(goal, shut) { // Dial 桶佇列：直走 10、斜走 14，貼牆另外加分
    const D = new Int32Array(W * H).fill(1e9), P = new Int32Array(W * H).fill(-1), B = [[]], put = (c, d) => { (B[d] ??= []).push(c); };
    for (let c = 0; c < W * H; c++) if (this.free[c]) { const x = X0 + (c % W + .5) * S, z = Z0 + (Math.floor(c / W) + .5) * S; if (goal(x, z)) { D[c] = 0; put(c, 0); } }
    const N = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
    for (let d = 0; d < B.length; d++) { const l = B[d]; if (!l) continue; for (const c of l) { if (D[c] !== d) continue; for (const [a, b, k] of N) { const n = c + a + b * W; if (n < 0 || n >= W * H || !this.free[n] || shut[n]) continue; if (a && b && (!this.free[c + a] || !this.free[c + b * W])) continue; const e = d + k + this.soft[n]; if (e < D[n]) { D[n] = e; P[n] = c; put(n, e); } } } B[d] = null; }
    // 真正的路長（公尺，不含貼牆加分）和往前 0.9 公尺的方向
    const L = new Float32Array(W * H).fill(-1), dx = new Float32Array(W * H), dz = new Float32Array(W * H), chain = []; for (let c = 0; c < W * H; c++) { if (D[c] >= 1e9) continue; let k = c; chain.length = 0; while (L[k] < 0 && P[k] >= 0) { chain.push(k); k = P[k]; } if (L[k] < 0) L[k] = 0; for (let i = chain.length - 1; i >= 0; i--) { const q = chain[i], e = Math.abs(P[q] - q); L[q] = L[P[q]] + (e === 1 || e === W ? S : S * 1.414); } let t = c; for (let i = 0; i < 7 && P[t] >= 0; i++) t = P[t]; const a = t % W - c % W, b = Math.floor(t / W) - Math.floor(c / W), l = Math.hypot(a, b) || 1; dx[c] = a / l; dz[c] = b / l; }
    return { L, dx, dz };
  }
  /** 把圓推出牆外；回傳有沒有碰到 */
  push(p, r) { let hit = false; for (let n = 0; n < 2; n++) for (const [a, b, c, d] of this.near(p.x, p.z)) { const x = Math.min(b, Math.max(a, p.x)), z = Math.min(d, Math.max(c, p.z)), ex = p.x - x, ez = p.z - z, q = ex * ex + ez * ez; if (q >= r * r) continue; hit = true; if (q > 1e-9) { const l = Math.sqrt(q); p.x = x + ex / l * r; p.z = z + ez / l * r; } else { const e = [p.x - a + r, b + r - p.x, p.z - c + r, d + r - p.z], m = Math.min(...e); if (m === e[0]) p.x = a - r; else if (m === e[1]) p.x = b + r; else if (m === e[2]) p.z = c - r; else p.z = d + r; } } return hit; }
  /** 在某一區裡隨機找一個走得到的點；大的長方形機會大 */
  spotIn(rnd, a) { const R = ZONES[a].rects, A = R.map(r => (r[1] - r[0]) * (r[3] - r[2])); let q = rnd() * A.reduce((a, b) => a + b, 0), k = 0; while (k < R.length - 1 && q > A[k]) q -= A[k++]; const o = ZONES[a].origin[2]; return this.spot(rnd, R[k][0] + .3, R[k][1] - .3, R[k][2] + o + .3, R[k][3] + o - .3); }
  /** 隨機找一個走得到的點 */
  spot(rnd, x0, x1, z0, z1) { for (let k = 0; k < 60; k++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (this.ok(x, z)) return [x, z]; } return null; }
}
