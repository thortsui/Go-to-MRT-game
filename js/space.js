// 整站的平面空間：碰撞長方形、手扶梯井尺寸、高度。純計算，不碰 three.js 和畫面，遊戲邏輯和場景共用同一份。
// 四區和三段手扶梯在平面圖上互不重疊，所以整站可以當成同一張平面地圖來算人流，高度另外查。
import { ZONES, WELLS, PF, SHUT, GATES, BOOTH, VOID, LIFT, STAIR, COLS, COL_R, ESC_SPEED } from './layout.js';
export const DOOR = { half: 1.6, h: 2.5 }, SHAFT = { in: 3.6, w: 5, lobby: 9 }, BELT = ESC_SPEED / 1.15;
export const profile = (w, t) => { const u = Math.min(1, Math.max(0, (t - w.flat) / w.run)), e = .06; return w.rise * (u < e ? u * u / (2 * e * (1 - e)) : u > 1 - e ? 1 - (1 - u) ** 2 / (2 * e * (1 - e)) : (u - e / 2) / (1 - e)); };
/** 手扶梯井的平面尺寸。lanes：dir 1 往上（往北）、-1 往下（往南） */
export function wellGeo(w) {
  const S = w.side, X = w.x, zl = w.z, zh = w.z - w.len - 6, a = zl - 3, b = a - w.len, lx = Math.min(X + S * SHAFT.in, X + S * (SHAFT.in + SHAFT.w)), xi = X + S * .16, xo = X + S * SHAFT.lobby;
  return { zl, zh, a, b, lx, rx: lx + SHAFT.w, xi, xo, L: Math.min(xi, xo), R: Math.max(xi, xo), y0: w.y, y1: w.y + w.rise, lanes: [1, 2.5, 4].map((d, k) => ({ x: lx + d, dir: k === 2 ? 1 : -1 })) };
}
export const WG = WELLS.map(wellGeo);
export function wellHits(w) {
  const { zl, zh, a, b, lx, rx, xi, xo, L, R } = wellGeo(w), S = w.side, X = w.x;
  const col = [[L - .2, R + .2, zl + 3, zl + 3.3], [L - .2, R + .2, zh - 3.3, zh - 3], [Math.min(xo, xo + S * .3), Math.max(xo, xo + S * .3), zh - 3, zl + 3], [L, lx + .46, b, a], [rx - .46, R, b, a], [lx + 1.54, lx + 1.96, b - .4, a + .4], [lx + 3.04, lx + 3.46, b - .4, a + .4]];
  for (const z of [zl, zh]) for (const q of [-1, 1]) { const p = z + q * DOOR.half, e = z + q * 3; col.push([Math.min(X, xi), Math.max(X, xi), Math.min(p, e), Math.max(p, e)]); } return col;
}
const D2 = Math.PI / 180, NOHIT = /pf_|tr_slab|tn_wall|_ca_|busbay|ve_bus|tk_window|wl_map|wc_front|mod_town_shop_/;
/** 幾個長方形合起來的外圍。每段 [ax,az,bx,bz]，由 A 走向 B 時，走道在右手邊 */
export function outline(rects) {
  const X = [...new Set(rects.flatMap(r => [r[0], r[1]]))].sort((a, b) => a - b), Z = [...new Set(rects.flatMap(r => [r[2], r[3]]))].sort((a, b) => a - b), inn = (i, j) => i >= 0 && j >= 0 && i < X.length - 1 && j < Z.length - 1 && rects.some(r => r[0] <= X[i] && r[1] >= X[i + 1] && r[2] <= Z[j] && r[3] >= Z[j + 1]), L = [];
  const run = (n, test, seg) => { let s = -1; for (let k = 0; k <= n; k++) { const on = k < n && test(k); if (on && s < 0) s = k; if (!on && s >= 0) { L.push(seg(s, k)); s = -1; } } };
  for (let j = 0; j < Z.length; j++) { run(X.length - 1, i => inn(i, j) && !inn(i, j - 1), (a, b) => [X[a], Z[j], X[b], Z[j]]); run(X.length - 1, i => !inn(i, j) && inn(i, j - 1), (a, b) => [X[b], Z[j], X[a], Z[j]]); }
  for (let i = 0; i < X.length; i++) { run(Z.length - 1, j => inn(i, j) && !inn(i - 1, j), (a, b) => [X[i], Z[b], X[i], Z[a]]); run(Z.length - 1, j => !inn(i, j) && inn(i - 1, j), (a, b) => [X[i], Z[a], X[i], Z[b]]); }
  return L;
}
/** 一區的門：[x, z, 在哪一側]（區域座標） */
export const doorsOf = i => WELLS.filter(w => w.low === i || w.high === i).map(w => [w.x, w.low === i ? w.zLow : w.zHigh, w.side, w.low === i]);
/** 一區的碰撞長方形（世界座標 [x0,x1,z0,z1]）；box 是 assets/meta.json 裡各模型的外框 */
export function zoneHits(i, box) {
  const Z = ZONES[i], [ox, , oz] = Z.origin, L = [], add = (x, zz, rot, a, b, c, d) => { const co = Math.round(Math.cos(rot * D2)), si = Math.round(Math.sin(rot * D2)), P = [[a, c], [b, d]].map(([u, w]) => [co * u + si * w + x, -si * u + co * w + zz]); L.push([Math.min(P[0][0], P[1][0]), Math.max(P[0][0], P[1][0]), Math.min(P[0][1], P[1][1]), Math.max(P[0][1], P[1][1])]); };
  for (const [id, x, zz, rot = 0, y = 0] of Z.items) { if (id.endsWith('gt_flap')) { for (const [a, b] of [[-2, -1.76], [-1.16, -.96], [-.36, -.16], [.44, .64], [1.76, 2]]) add(x, zz, rot, a + .02, b - .02, -.86, .86); continue; } if (NOHIT.test(id) || y > 1) continue; const b = box[id]; add(x, zz, rot, b[0], b[3], b[2], b[5]); }
  // 外圍的牆（在走道外側 0.3 公尺厚），門的位置留空
  const D = doorsOf(i); for (const [ax, az, bx, bz] of outline(Z.rects)) { if (i === 0 && az === bz) continue; if (az === bz) { const s = bx > ax ? -1 : 1; L.push([Math.min(ax, bx), Math.max(ax, bx), Math.min(az, az + s * .3), Math.max(az, az + s * .3)]); continue; }
    const s = bz < az ? -1 : 1, a = Math.min(ax, ax + s * .3), b = Math.max(ax, ax + s * .3), lo = Math.min(az, bz), hi = Math.max(az, bz), d = D.find(d => d[0] === ax && d[1] > lo && d[1] < hi); if (d) L.push([a, b, lo, d[1] - DOOR.half], [a, b, d[1] + DOOR.half, hi]); else L.push([a, b, lo, hi]); }
  if (i === 0) { const { x0, x1 } = Z, d = Z.items.filter(t => t[0].endsWith('pf_psd') && t[5] === 'open').map(t => t[1]).sort((a, b) => a - b); let p = x0 - 1; for (const x of [...d, x1 + 5]) { L.push([p, x - .6, 6.0 - PF, 7.05 - PF]); p = x + .6; } L.push([x0 - 1, x1 + 1, PF - 7, PF - 6], [x0 - 1, x1 + 1, 8.95 - PF, 9.6 - PF], [24.7, 27.3, 6 - PF, 9.6 - PF], [6, 9.1, 6 - PF, 9.6 - PF], [46.9, x1 + 1, 6 - PF, 9.6 - PF], STAIR); }
  if (i === 1) L.push(VOID, LIFT, BOOTH, [29.1, 30.9, ...SHUT]);
  if (i === 3) L.push(...COLS.map(([x, z]) => [x - COL_R, x + COL_R, z - COL_R, z + COL_R]));
  return L.map(([a, b, c, d]) => [a + ox, b + ox, c + oz, d + oz]);
}
/** 所在區域：0～3 是四區（A B C D），4～6 是三段手扶梯井（A-B、B-C、C-D）。先算好每 0.5 公尺一格，之後查表 */
const AX = -14, AZ = -92, AW = 160, AH = 210, AREA = new Int8Array(AW * AH);
for (let j = 0; j < AH; j++) for (let i = 0; i < AW; i++) { const x = AX + (i + .5) / 2, z = AZ + (j + .5) / 2; let b = WELLS.findIndex((w, k) => (x - w.x) * w.side > 0 && (x - w.x) * w.side < SHAFT.lobby + 1.5 && z > WG[k].zh - 3.3 && z < WG[k].zl + 3.3) + 4; if (b < 4) { let v = 1e9; ZONES.forEach((Z, k) => { for (const r of Z.rects) { const a = x - Math.min(r[1], Math.max(r[0], x)), c = z - Z.origin[2] - Math.min(r[3], Math.max(r[2], z - Z.origin[2])), d = a * a + c * c; if (d < v) { v = d; b = k; } } }); } AREA[j * AW + i] = b; }
export function areaOf(x, z) { const i = (x - AX) * 2 | 0, j = (z - AZ) * 2 | 0; return AREA[(j < 0 ? 0 : j >= AH ? AH - 1 : j) * AW + (i < 0 ? 0 : i >= AW ? AW - 1 : i)]; }
export function heightAt(x, z, a = areaOf(x, z)) { if (a < 4) return ZONES[a].origin[1]; const g = WG[a - 4]; return g.y0 + profile(WELLS[a - 4], g.a - z); }
/** 在哪一道手扶梯上；不在就回傳 null */
export function laneAt(x, z, a = areaOf(x, z)) { if (a < 4) return null; const g = WG[a - 4]; if (z > g.a + .1 || z < g.b - .1) return null; for (const l of g.lanes) if (Math.abs(x - l.x) < .56) return l; return null; }
/** 閘門通道中心的 z（世界座標）。最後一道較寬，給出站的人走 */
export const GATE = { x: GATES.x, dir: GATES.dir, z: [-.54, -1.34, -2.14, .8, 1.86].map(z => z + ZONES[1].origin[2]), out: -3.2 + ZONES[1].origin[2] };
/** 列車開著的車門 x（世界座標），z 在月台南側 */
export const CARS = ZONES[0].items.filter(t => t[0].endsWith('pf_psd') && t[5] === 'open').map(t => t[1]).sort((a, b) => a - b); // 離手扶梯近的排前面
export const EDGE = 6 - PF, INSIDE = 7.05 - PF; // 月台門的位置；z 超過 INSIDE 就算進車廂
