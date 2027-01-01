// 模型組（騎樓走廊 kit-arcade、3 號出口和地下 kit-exit）的載入和擺放。
// 模型檔裡只有形狀，材質依名稱換成 mats.js 的材質；同一區同一種材質併成一個網格，畫面只多幾次繪製。
import * as T from 'three';
import { mat, own } from './mats.js';
const BASE = new URL('../assets/', import.meta.url).href;
/** 模型檔的版本（內容的前 8 碼），換檔時由 tools/kit_version.mjs 改 */
export const KIT_V = {};
/** 哪些材質用模型自己的貼圖座標（其餘用公尺座標自動對齊） */
const UV = new Set();
/**
 * 各區的擺放：PLACE[區] = { 檔名: [[節點, x, z, 轉角, y, 選項], …] }，區域座標。
 * 選項 roof：天花，看全站時收起來。fade：擋到鏡頭會變透明，值是 (鏡頭 x, z, 玩家 x, z) => 要不要透明；同一個 group 名稱的一起變。
 */
export const PLACE = { 2: {}, 3: {} };

const files = {}; // 同時要的只解一次，用完就放掉
const open = (gl, n) => files[n] ??= gl.loadAsync(`${BASE}kit-${n}.glb?v=${KIT_V[n] || ''}`).finally(() => setTimeout(() => delete files[n], 0));
const M = new T.Matrix4(), N = new T.Matrix3(), v = new T.Vector3(), Y = new T.Vector3(0, 1, 0), ONE = new T.Vector3(1, 1, 1), Q = new T.Quaternion();
class Bag {
  constructor() { this.m = new Map(); }
  add(mesh, at) { // 轉好位置後併進同材質的那一包
    M.multiplyMatrices(at, mesh.matrixWorld); N.getNormalMatrix(M); const g = mesh.geometry, P = g.attributes.position, R = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, k = mesh.material.name; let q = this.m.get(k); if (!q) this.m.set(k, q = { p: [], n: [], u: [], c: [], i: [], tint: false }); const o = q.p.length / 3;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); q.p.push(v.x, v.y, v.z); v.fromBufferAttribute(R, i).applyMatrix3(N).normalize(); q.n.push(v.x, v.y, v.z); q.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); q.c.push(C ? C.getX(i) : 1, C ? C.getY(i) : 1, C ? C.getZ(i) : 1); } q.tint ||= !!C;
    if (g.index) for (let i = 0; i < g.index.count; i++) q.i.push(o + g.index.getX(i)); else for (let i = 0; i < P.count; i++) q.i.push(o + i);
  }
  build(single) { const g = new T.Group(); for (const [k, q] of this.m) { const b = new T.BufferGeometry(); for (const [n, a, s] of [['position', q.p, 3], ['normal', q.n, 3], ['uv', q.u, 2], ['color', q.c, 3]]) b.setAttribute(n, new T.Float32BufferAttribute(a, s)); b.setIndex(q.i); const opt = { ...(UV.has(k) && { geoUV: true }), ...(q.tint && { tint: true }) }, m = new T.Mesh(b, mat(k, opt)); if (single) { m.material = own(m.material); m.userData.own = true; m.renderOrder = -1; } m.name = 'kit_' + k; g.add(m); } return g; }
}
/** 載入第 i 區要的模型。回傳 { solid, roof, fade }；沒有要擺的就是 null */
export async function loadKit(gl, i, origin) {
  const need = Object.entries(PLACE[i] || {}); if (!need.length) return null; const src = await Promise.all(need.map(([n]) => open(gl, n))), solid = new Bag(), roof = new Bag(), fades = new Map();
  need.forEach(([file, list], k) => { const node = {}; src[k].scene.updateMatrixWorld(true); src[k].scene.traverse(o => { if (o.name) node[o.name] ??= o; });
    for (const [id, x, z, rot = 0, y = 0, o = {}] of list) { const n = node[id]; if (!n) { console.warn('模型組缺節點', file, id); continue; } const at = new T.Matrix4().compose(new T.Vector3(x, y, z), Q.setFromAxisAngle(Y, rot * Math.PI / 180), ONE); let bag = o.roof ? roof : solid; if (o.fade) { const key = o.group || id + x + ',' + z; if (!fades.has(key)) fades.set(key, { x, z, on: o.fade, bag: new Bag() }); bag = fades.get(key).bag; } n.traverse(c => { if (c.isMesh) bag.add(c, at); }); } });
  const out = { solid: solid.build(), roof: roof.build(), fade: [] }, oz = origin[2]; for (const f of fades.values()) { const g = f.bag.build(true); out.solid.add(g); out.fade.push({ x: f.x, z: f.z + oz, r: .9, k: 1, list: g.children.map(m => m.material), on: (cx, cz, px, pz) => f.on(cx, cz - oz, px, pz - oz) }); }
  return out;
}
