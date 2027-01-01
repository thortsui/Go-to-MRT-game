// 模型組（騎樓走廊 kit-arcade、3 號出口和地下 kit-exit）的載入和擺放。
// 模型檔裡只有形狀，材質依名稱換成 mats.js 的材質；同一區同一種材質併成一個網格，畫面只多幾次繪製。
import * as T from 'three';
import { kit, own } from './mats.js';
const BASE = new URL('../assets/', import.meta.url).href;
/** 模型檔的版本（內容的前 8 碼），換檔時由 tools/kit_version.mjs 改 */
export const KIT_V = {"arcade":"96a00351","exit":"8478951a"};
/**
 * 各區的擺放：PLACE[區] = { 檔名: [[節點, x, z, 轉角, y, 選項], …] }，區域座標。
 * 選項 roof：天花，看全站時收起來。fade：擋到鏡頭就淡出到完全不畫，值是 (鏡頭 x, z, 玩家 x, z, 現在藏著沒有) => 要不要藏；同一個 group 名稱的一起變。
 */
const LX = 41, RX = 47.5, MX = 44.25, HC = 4.6, over = (z, far = 3.4) => (cx, cz, px, pz, off) => cz > z - 1.2 - off * .4 && cz < z + far + off * .4; // 走廊左牆、右牆、中線、天花；懸吊物在鏡頭前面不遠就變透明
const ex = (n, x, z, rot = 0, y = 0, o) => [n, 39 + z, -x, 90 + rot, y, o], ug = (n, x, z, rot = 0, y = 0, o) => [n, 36.5 + x, 3.5 + z, rot, y, o], R = { roof: 1 }; // 出口：原點在門洞中心，朝東；地下：原點在通道起點中線
/** 整組門楣要不要藏：鏡頭和玩家分別在門的兩邊，或鏡頭還在門楣的厚度裡。off 是現在藏著沒有（1／0），進出的界線差 0.5 公尺，在門口被推來推去才不會一直閃 */
export const front = (cx, cz, px, pz, off) => px < 39.5 + off * .5 && cx > 37.6 || px > 38.6 - off * .5 && cx < 39.6;
const FRONT = { group: 'front', fade: front }, POST = { fade: true }; // 柱子：擋在鏡頭和玩家中間才藏
const shop = (k, z, s) => [ug('ex_shop_shutter_' + k, s * 3.5, z, s > 0 ? 270 : 90), ug('ex_shop_top', s * 3.5, z, s > 0 ? 270 : 90)], gold = (x, rot, ...L) => L.map(([z, w]) => ug('ex_wall_gold' + (w || ''), x, z, rot));
export const PLACE = { 2: { exit: [
  ug('ex_ceil_gold', -1.5, -3.5, 0, 4.3, R), ug('ex_beam', 0, .13, 0, 4.3, R), ...[0, 1, 2, 3, 4, 5, 6].map(i => ug('ex_ceil_white', 0, 1.95 + i * 3.9, 0, 4.3, R)),
  ...['d', 'b', 'a'].flatMap((k, i) => shop(k, 13.9 - i * 4, 1)), ...['c', 'd', 'c'].flatMap((k, i) => shop(k, 13.9 - i * 4, -1)),
  ...gold(3.5, 270, [17.9], [20.9, '_w2'], [22.4, '_w1'], [2.9, '_w2'], [1.4, '_w1'], [.4, '_w1'], [-5, '_w2'], [-6.5, '_w1']), ...gold(-3.5, 90, [17.9], [21.9], [25.8], [2.9, '_w2'], [1.4, '_w1'], [.4, '_w1']),
  ug('ex_lime', 3.5, 17.9, 270, 2.5), ug('ex_lime', -3.5, 17.9, 90, 2.9), ug('ex_lime', -3.5, 21.9, 90, 2.9), ug('ex_adframe', -3.46, 24.6, 90, .8), ug('ex_adframe', 3.46, 20.9, 270, .8),
  ...[3.5, -3.5].flatMap(x => { const q = x > 0 ? 270 : 90, k = x > 0 ? -.04 : .04; return [ug('ex_end_cap', x, 15.9, q), ug('ex_end_cap', x, 3.9, q), ug('ex_adframe', x + k, 2.9, q, .9)]; }),
  ug('ex_wall_grey', 3.5, -2, 270), ug('ex_door_dark', 3.46, -1.6, 270), ug('ex_wall_gold', 1.5, -7), ug('ex_wall_gold', -2.5, -7), ug('ex_wall_gold_w2', -5.5, -7), ug('ex_adframe_w', 1.4, -6.96, 0, 1.2), ug('ex_corner_in', 3.5, -7),
  ug('ex_wall_gold', 1.5, 27.3, 180), ug('ex_wall_gold_w2', -1.5, 27.3, 180), ug('ex_wall_gold_w1', -3, 27.3, 180), ug('ex_wall_gold_w2', -4.5, 0, 180), ug('ex_wall_gold_w1', -6, 0, 180), ug('ex_corner_out', -3.5, 0, 90),
] }, 3: { exit: [
  ex('ex_portal_top', 0, 0, 0, 0, FRONT), ex('ex_emblem', -3.35, .402, 0, 4.34, FRONT), ex('ex_shutter_up', 0, 0, 0, 0, FRONT), ex('ex_column_granite', 0, 0), ex('ex_megaphone', -1.9, .15, -24, 3.03, FRONT), ex('ex_cctv', -4.95, .4, 0, 3.5, FRONT), ex('ex_portal_side', 0, 0, 0, 0, FRONT), ex('ex_pillar_white', 0, 0, 0, 0, FRONT),
  ex('ex_canopy', 0, 0, 0, 0, R), ex('ex_ceil_silver', 0, -4.5, 0, 4.4, R), ex('ex_column_gold', -3.6, -5.6, 0, 0, POST), ex('ex_column_gold', 3.6, -5.6, 0, 0, POST), ex('ex_lobby_back', 0, -8.98), ex('ex_panel_white', -4, -2.6, 90), ex('ex_panel_white', 4, -2.6, 270), ex('ex_panel_spark', -4, -7.6, 90), ex('ex_panel_spark', 4, -7.6, 270),
], arcade: [
  ...[24, 20].flatMap(z => [['ar_entry_glass', LX, z, 90], ['ar_entry_panel', RX, z, 270], ['ar_ceil_entry', MX, z, 0, 5.1, { roof: 1 }]]),
  ['ar_wall_stone', LX, 16, 90], ['ar_shop_door', LX, 12, 90], ['ar_shop_glass', LX, 8, 90], ['ar_column', LX, 6.4, 90], ['ar_wall_stone', RX, 16, 270], ['ar_shop_window', RX, 12, 270], ['ar_shop_window', RX, 8, 270], ['ar_column', RX, 10, 270],
  ['ar_ceil_start', MX, 16, 0, HC, { roof: 1 }], ['ar_ceil_b', MX, 12, 0, HC, { roof: 1 }], ['ar_ceil', MX, 8, 0, HC, { roof: 1 }], ['ar_beam', MX, 18, 0, HC, { roof: 1 }], ['ar_beam_out', MX, 6, 0, HC, { roof: 1 }], ['ar_edge_tall', RX, 18, 270], ['ar_edge_tall', LX, 18, 90], ['ar_blade_sign', LX, 14.2, 90, 2.75, { fade: over(14.2) }], ['ar_cctv', RX, 15.2, 270, 2.7],
  ['ar_hang_sign', MX, 17.2, 0, HC, { fade: over(17.2) }], ...[13.2, 11.2, 9.2].map(z => ['ar_screen', MX, z, 0, HC, { fade: over(z, 5.5) }]),
] } };

const files = {}; // 同時要的只解一次，用完就放掉
const open = (gl, n) => files[n] ??= gl.loadAsync(`${BASE}kit-${n}.glb?v=${KIT_V[n] || ''}`).then(g => { kit(g.scene); return g; }).finally(() => setTimeout(() => delete files[n], 0));
const M = new T.Matrix4(), N = new T.Matrix3(), v = new T.Vector3(), Y = new T.Vector3(0, 1, 0), ONE = new T.Vector3(1, 1, 1), Q = new T.Quaternion();
class Bag {
  constructor() { this.m = new Map(); }
  add(mesh, at) { // 轉好位置後併進同材質的那一包
    M.multiplyMatrices(at, mesh.matrixWorld); N.getNormalMatrix(M); const g = mesh.geometry, P = g.attributes.position, R = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, S = g.attributes.m01, k = mesh.material; let q = this.m.get(k); if (!q) this.m.set(k, q = { p: [], n: [], u: [], c: [], s: [], i: [] }); const o = q.p.length / 3;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); q.p.push(v.x, v.y, v.z); v.fromBufferAttribute(R, i).applyMatrix3(N).normalize(); q.n.push(v.x, v.y, v.z); q.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); q.c.push(C ? C.getX(i) : 1, C ? C.getY(i) : 1, C ? C.getZ(i) : 1); q.s.push(S.getX(i), S.getY(i)); }
    if (g.index) for (let i = 0; i < g.index.count; i++) q.i.push(o + g.index.getX(i)); else for (let i = 0; i < P.count; i++) q.i.push(o + i);
  }
  build(single) { const g = new T.Group(); for (const [k, q] of this.m) { const b = new T.BufferGeometry(); for (const [n, a, s] of [['position', q.p, 3], ['normal', q.n, 3], ['uv', q.u, 2], ['color', q.c, 3], ['m01', q.s, 2]]) b.setAttribute(n, new T.Float32BufferAttribute(a, s)); b.setIndex(q.i); const m = new T.Mesh(b, k); if (single) { m.material = own(m.material); m.userData.own = true; m.renderOrder = -1; } m.name = 'kit_' + k.name; g.add(m); } return g; }
}
/** 載入第 i 區要的模型。回傳 { solid, roof, fade }；沒有要擺的就是 null */
export async function loadKit(gl, i, origin) {
  const need = Object.entries(PLACE[i] || {}); if (!need.length) return null; const src = await Promise.all(need.map(([n]) => open(gl, n))), solid = new Bag(), roof = new Bag(), fades = new Map();
  need.forEach(([file, list], k) => { const node = {}; src[k].scene.updateMatrixWorld(true); src[k].scene.traverse(o => { if (o.name) node[o.name] ??= o; });
    for (const [id, x, z, rot = 0, y = 0, o] of list) { const n = node[id]; if (!n) { console.warn('模型組缺節點', file, id); continue; } const at = new T.Matrix4().compose(new T.Vector3(x, y, z), Q.setFromAxisAngle(Y, rot * Math.PI / 180), ONE); let bag = o?.roof ? roof : solid; if (o?.fade) { const key = o.group || id + x + ',' + z; if (!fades.has(key)) fades.set(key, { x, z, on: o.fade === true ? null : o.fade, bag: new Bag() }); bag = fades.get(key).bag; } n.traverse(c => { if (c.isMesh) bag.add(c, at); }); } });
  const out = { solid: solid.build(), roof: roof.build(), fade: [] }, oz = origin[2]; for (const f of fades.values()) { const g = f.bag.build(true); out.solid.add(g); out.fade.push({ x: f.x, z: f.z + oz, r: .9, k: 1, obj: g, list: g.children.map(m => m.material), on: f.on && ((cx, cz, px, pz, off) => f.on(cx, cz - oz, px, pz - oz, off)) }); }
  return out;
}
