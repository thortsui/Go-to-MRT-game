// 整站的平面空間：碰撞長方形、手扶梯井尺寸、高度。純計算，不碰 three.js 和畫面，遊戲邏輯和場景共用同一份。
// 四區和三段手扶梯在平面圖上互不重疊，所以整站可以當成同一張平面地圖來算人流，高度另外查。
import { ZONES, WELLS, PF, HALF, SHUT, ESC_SPEED } from './layout.js';
export const DOOR = { half: 1.6, h: 2.5 }, SHAFT = { in: 3.6, w: 5, lobby: 9 }, BELT = ESC_SPEED / 1.15;
/** 大廳的圓柱 [x, z] */
export const COLS = [[32, 3.6], [42, 3.6], [32, -3.4], [42, -3.4]];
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
const D2 = Math.PI / 180, NOHIT = /pf_floor|pf_edge|pf_psd|tr_slab|tn_wall|_ca_|ce_sign|gt_flap|departure_board|busbay|ve_bus|wl_glass|entry$/;
/** 一區的碰撞長方形（世界座標 [x0,x1,z0,z1]）；box 是 assets/meta.json 裡各模型的外框 */
export function zoneHits(i, box) {
  const Z = ZONES[i], [ox, , oz] = Z.origin, L = [], add = (x, zz, rot, a, b, c, d) => { const co = Math.round(Math.cos(rot * D2)), si = Math.round(Math.sin(rot * D2)), P = [[a, c], [b, d]].map(([u, w]) => [co * u + si * w + x, -si * u + co * w + zz]); L.push([Math.min(P[0][0], P[1][0]), Math.max(P[0][0], P[1][0]), Math.min(P[0][1], P[1][1]), Math.max(P[0][1], P[1][1])]); };
  for (const [id, x, zz, rot = 0, y = 0] of Z.items) { if (id.startsWith('mod_town_shop_')) { add(x, zz, rot, -2, 2, -2, 1.55); continue; } if (/entry$|wl_glass/.test(id)) { add(x, zz, rot, -2, -.85, -.15, .15); add(x, zz, rot, .85, 2, -.15, .15); continue; } if (id.endsWith('gt_flap')) { for (const [a, b] of [[-2, -1.76], [-1.16, -.96], [-.36, -.16], [.44, .64], [1.76, 2]]) add(x, zz, rot, a + .02, b - .02, -.86, .86); continue; } if (NOHIT.test(id) || y > 1) continue; const b = box[id]; add(x, zz, rot, b[0], b[3], b[2], b[5]); }
  const { x0, x1 } = Z; for (const w of WELLS) if (w.low === i || w.high === i) { const hw = HALF[i], a = Math.min(w.x, w.x + w.side * .3), b = Math.max(w.x, w.x + w.side * .3); L.push([a, b, -hw - .2, -DOOR.half], [a, b, DOOR.half, hw + .2]); }
  if (i === 0) { const d = Z.items.filter(t => t[0].endsWith('pf_psd') && t[5] === 'open').map(t => t[1]).sort((a, b) => a - b); let p = x0 - 1; for (const x of [...d, x1 + 5]) { L.push([p, x - .6, 6.0 - PF, 7.05 - PF]); p = x + .6; } L.push([x0 - 1, x0, -4, 4], [x0 - 1, x1 + 1, PF - 7, PF - 6], [x0 - 1, x1 + 1, 8.95 - PF, 9.6 - PF], [12.7, 15.3, 6 - PF, 9.6 - PF], [30.9, 34, 6 - PF, 9.6 - PF], [x0 - 1, -6.9, 6 - PF, 9.6 - PF]); }
  if (i === 1) L.push([4, 12, 7.4, 8], [3.7, 4, 6, 8], [12, 12.3, 6, 8], [19.1, 20.9, ...SHUT]);
  if (i === 2) L.push([12, 16, -11.1, -10.5], [16.0, 20, 6.3, 6.7], [20, 24, -6.7, -6.3], [32, 36, 6.3, 6.7], ...[16, 20, 32, 36].map(x => [x - .06, x + .06, 2.5, 6.6]), ...[20, 24].map(x => [x - .06, x + .06, -6.6, -2.5]));
  if (i === 3) L.push(...COLS.map(([x, z]) => [x - .4, x + .4, z - .4, z + .4]), [19.7, 32.3, 9.9, 10.3], [19.7, 20.1, 6, 10], [31.9, 32.3, 6, 10], [16.7, 17, -2, 2], [17, 20, -2.3, -2], [17, 20, 2, 2.3], [15, 55, -10.4, -10], [19.6, 20, -10, -6], [48, 48.4, -10, -6]);
  return L.map(([a, b, c, d]) => [a + ox, b + ox, c + oz, d + oz]);
}
/** 所在區域：0～3 是四區（A B C D），4～6 是三段手扶梯井（A-B、B-C、C-D） */
export function areaOf(x, z) {
  for (let k = 0; k < WELLS.length; k++) { const w = WELLS[k], g = WG[k]; if ((x - w.x) * w.side > 0 && z > g.zh - 3.3 && z < g.zl + 3.3) return 4 + k; }
  if (z > ZONES[0].origin[2] - 8) return 0; if (z > ZONES[1].origin[2] - 8) return 1; const c = z - ZONES[2].origin[2]; return c > -6.9 || (c > -10.9 && x > 11.5 && x < 16.5) ? 2 : 3;
}
export function heightAt(x, z, a = areaOf(x, z)) { if (a < 4) return ZONES[a].origin[1]; const g = WG[a - 4]; return g.y0 + profile(WELLS[a - 4], g.a - z); }
/** 在哪一道手扶梯上；不在就回傳 null */
export function laneAt(x, z, a = areaOf(x, z)) { if (a < 4) return null; const g = WG[a - 4]; if (z > g.a + .1 || z < g.b - .1) return null; for (const l of g.lanes) if (Math.abs(x - l.x) < .56) return l; return null; }
/** 閘門通道中心的 z（世界座標）。最後一道較寬，給出站的人走 */
export const GATE = { x: 20, z: [-.54, -1.34, -2.14, .8, 1.86].map(z => z + ZONES[1].origin[2]), out: -3.2 + ZONES[1].origin[2] };
/** 列車開著的車門 x（世界座標），z 在月台南側 */
export const CARS = ZONES[0].items.filter(t => t[0].endsWith('pf_psd') && t[5] === 'open').map(t => t[1]).sort((a, b) => b - a);
export const EDGE = 6 - PF, INSIDE = 7.05 - PF; // 月台門的位置；z 超過 INSIDE 就算進車廂
