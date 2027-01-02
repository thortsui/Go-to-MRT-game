// 販賣機和四種道具的模型：全部用程式做，沒有用到外面的模型或貼圖。輸出 assets/items.glb、items.json。
// 用法：MODEL_LIB="模型庫資料夾" node tools/build_items.mjs（只借用模型庫裝好的 gltf-transform 和 draco）
// 單位公尺，y 向上，正面 +z。clay 是頂點色黏土；glow 是自己會亮的部分，遊戲裡用不受光的材質。
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import * as T from '../vendor/three/three.core.min.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../assets'), LIB = path.resolve(process.env.MODEL_LIB || path.join(HERE, '../../3D Model'));
const rq = createRequire(pathToFileURL(path.join(LIB, 'tools/pack.mjs'))), im = n => import(pathToFileURL(rq.resolve(n))), { NodeIO, Document } = await im('@gltf-transform/core'), { KHRDracoMeshCompression } = await im('@gltf-transform/extensions'), draco = rq('draco3dgltf');
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('items'), MAT = { clay: doc.createMaterial('clay').setRoughnessFactor(.8).setMetallicFactor(0), glow: doc.createMaterial('glow').setRoughnessFactor(1).setMetallicFactor(0) };
doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({ quantizePosition: 12, quantizeNormal: 8, quantizeColor: 8, quantizeGeneric: 8 });
const V = (x, y, z) => new T.Vector3(x, y, z), col = new T.Color(), c2 = new T.Color(), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => '#' + col.set(a).lerp(c2.set(b), Math.min(1, Math.max(0, t))).getHexString();
/** 一個零件：很多塊幾何合成一個網格。color 可以是色碼，或 (位置, 法線) => 色碼；tint 是 1 的部分遊戲裡另外處理（機身換色、問號會動） */
class Part {
  constructor(front = false) { this.front = front; /* 背面貼著別的東西看不到，不留 */ this.P = []; this.N = []; this.C = []; this.X = []; this.I = []; }
  add(g, color, at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1], tint = 0) {
    g.applyMatrix4(new T.Matrix4().compose(V(...at), new T.Quaternion().setFromEuler(new T.Euler(...rot, 'YXZ')), V(...sc)));
    const p = g.attributes.position, n = g.attributes.normal, b = this.P.length / 3, v = V(), w = V();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); w.fromBufferAttribute(n, i).normalize(); this.P.push(v.x, v.y, v.z); this.N.push(w.x, w.y, w.z); col.set(typeof color === 'function' ? color(v, w) : color); this.C.push(col.r, col.g, col.b); this.X.push(tint); }
    const I = g.index ? g.index.array : [...Array(p.count).keys()], A = V(), B = V(), C = V();
    for (let i = 0; i < I.length; i += 3) { A.fromBufferAttribute(p, I[i]); B.fromBufferAttribute(p, I[i + 1]); C.fromBufferAttribute(p, I[i + 2]); const u = B.sub(A).cross(C.sub(A)); if (u.lengthSq() > 1e-14 && !(this.front && u.z < -.3 * u.length())) this.I.push(I[i] + b, I[i + 1] + b, I[i + 2] + b); }
    return this;
  }
}
const info = {}, stat = {}; let made;
const start = k => { made = k; info[k] = {}; };
function emit(parent, name, part, pivot = [0, 0, 0], mat = 'clay', extra = false) {
  const n = doc.createNode(name).setTranslation(pivot); (parent || scene).addChild(n); if (!part) return n;
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf), P = Float32Array.from(part.P, (v, i) => v - pivot[i % 3]), C = Uint8Array.from(part.C, v => Math.round(Math.min(1, v) * 255));
  const pr = doc.createPrimitive().setMaterial(MAT[mat]).setIndices(acc('SCALAR', Uint16Array.from(part.I))).setAttribute('POSITION', acc('VEC3', P)).setAttribute('NORMAL', acc('VEC3', Float32Array.from(part.N))).setAttribute('COLOR_0', acc('VEC3', C).setNormalized(true));
  if (extra) pr.setAttribute('_TINT', acc('SCALAR', Float32Array.from(part.X))); n.setMesh(doc.createMesh(name).addPrimitive(pr));
  const B = info[made].box ??= [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; part.P.forEach((v, i) => { B[i % 3] = Math.min(B[i % 3], v); B[3 + i % 3] = Math.max(B[3 + i % 3], v); }); stat[made] = (stat[made] || 0) + part.I.length / 3; return n;
}
// ── 基本形狀 ──
/** 同一個位置、夾角小於 deg 的面合起來算平滑法線 */
function soft(g, deg = 60) {
  const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = p.count, F = [], key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 5e3)).join(), M = new Map(), lim = Math.cos(deg * Math.PI / 180), A = V(), B = V(), C = V();
  for (let i = 0; i < n; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); const f = V().crossVectors(B, C); F.push(f); for (let k = 0; k < 3; k++) { const s = key(i + k); (M.get(s) || M.set(s, []).get(s)).push(f); } }
  const P = [], N = [], I = [], seen = new Map();
  for (let i = 0; i < n; i++) { const u = F[i / 3 | 0].clone().normalize(), s = V(), k = key(i); for (const h of M.get(k)) if (h.clone().normalize().dot(u) > lim) s.add(h); s.normalize(); const id = k + '|' + s.toArray().map(v => Math.round(v * 60)); if (!seen.has(id)) { seen.set(id, P.length / 3); P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(s.x, s.y, s.z); } I.push(seen.get(id)); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setIndex(I); return o;
}
const round = (s, x, y, r) => { s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); s.absarc(x - r, -y + r, r, Math.PI * 1.5, Math.PI * 2); return s; };
/** 圓角長方形往 z 擠出，前緣有圓邊；中心在原點 */
function slab(w, h, d, r = .05, b = .02, seg = 3, bs = 2) { const x = w / 2 - b, y = h / 2 - b; return soft(new T.ExtrudeGeometry(round(new T.Shape(), x, y, Math.min(r, x * .98, y * .98)), { depth: d - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: bs, curveSegments: seg }).translate(0, 0, -d / 2 + b), 50); }
/** 只露出正面的薄片（圓角） */
const plate = (w, h, r, seg = 3) => new T.ShapeGeometry(round(new T.Shape(), w / 2, h / 2, r), seg);
const ball = (r, a = 12, b = 9) => new T.SphereGeometry(r, a, b), spin = (pts, seg = 12) => soft(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg), 45);
/** 沿著幾個點的管子，粗細可變，兩端封起來 */
function tube(pts, rad, seg = 8, side = 6) {
  const c = new T.CatmullRomCurve3(pts.map(p => V(...p))), fr = c.computeFrenetFrames(seg, false), P = [], I = [];
  for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), r = typeof rad === 'function' ? rad(i / seg) : rad; for (let j = 0; j < side; j++) { const a = j / side * 2 * Math.PI, q = o.clone().addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r); P.push(q.x, q.y, q.z); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < side; j++) { const k = (j + 1) % side, a = i * side + j, b = i * side + k, d = a + side, e = b + side; I.push(a, b, d, b, e, d); }
  for (const e of [0, seg]) { const o = c.getPointAt(e / seg), m = P.length / 3; P.push(o.x, o.y, o.z); for (let j = 0; j < side; j++) { const a = e * side + j, b = e * side + (j + 1) % side; I.push(m, ...(e ? [a, b] : [b, a])); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const A = V().fromBufferAttribute(g.attributes.position, side).sub(c.getPointAt(1 / seg)), n = V().fromBufferAttribute(g.attributes.normal, side); if (A.dot(n) < 0) { g.setIndex(I.map((_, i) => I[i - i % 3 + [0, 2, 1][i % 3]])); g.computeVertexNormals(); } return g; // 轉錯方向就翻面
}
/** 粗胖的問號，高約 1，中心在原點 */
function quest(part, color, at, rot, s, sides = 6, seg = 9, tint = 0) {
  const g = tube([[-.27, .2, 0], [-.2, .4, 0], [0, .47, 0], [.22, .38, 0], [.25, .17, 0], [.1, 0, 0], [0, -.1, 0], [0, -.22, 0]], .095, seg, sides), d = ball(.115, 7, 5).translate(0, -.43, 0); for (const q of [g, d]) part.add(q, color, at, rot, [s, s, s * .7], tint);
}
/** 平面的問號（貼在燈牌上），正面 +z，高約 1 */
function flatQuest(part, color, at, rot, s) {
  const c = new T.CatmullRomCurve3([[-.27, .2], [-.2, .4], [0, .47], [.22, .38], [.25, .17], [.1, 0], [0, -.1], [0, -.22]].map(p => V(...p, 0))), N = 8, P = [], I = []; for (let i = 0; i <= N; i++) { const o = c.getPointAt(i / N), t = c.getTangentAt(i / N); P.push(o.x - t.y * .095, o.y + t.x * .095, 0, o.x + t.y * .095, o.y - t.x * .095, 0); if (i < N) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); part.add(g, color, at, rot, [s, s, 1]).add(new T.CircleGeometry(.12, 10).translate(0, -.43, 0), color, at, rot, [s, s, 1]);
}
/** 球面接縫兩側的法線合起來，才不會有一條線 */
function seam(g) { const p = g.attributes.position, n = g.attributes.normal, M = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e4)).join(); (M.get(k) || M.set(k, []).get(k)).push(i); } for (const l of M.values()) { const s = V(); for (const i of l) s.add(V().fromBufferAttribute(n, i)); s.normalize(); for (const i of l) n.setXYZ(i, s.x, s.y, s.z); } return g; }
const O3 = [0, 0, 0], O1 = [1, 1, 1];
// ── 販賣機：機身留灰階，遊戲裡換成幾種顏色；奶油白框、亮白正面、黃底問號 ──
{ start('vend'); const w = 1.06, h = 1.5, zf = .3, CR = '#fff3da', INK = '#3a2a5e', DARK = '#241a38', grey = (a, b, y0, y1) => p => { const v = a + (b - a) * smooth(y0, y1, p.y); return new T.Color(v, v, v); }, root = emit(null, 'vend'), b = new Part(true), g = new Part();
  b.add(slab(w, h, .64, .09, .035), grey(.5, 1, .05, .6), [0, .06 + h / 2, -.04], O3, O1, 1).add(new T.BoxGeometry(w - .08, .1, .6), '#2c2140', [0, .05, -.04]);
  // 燈箱：四條圓邊圍著亮面，裡面三排飲料罐
  const X = .44, y0 = .6, y1 = 1.46, yc = (y0 + y1) / 2; for (const [x, y, ww, hh] of [[0, y1, X * 2 + .1, .075], [0, y0, X * 2 + .1, .075], [-X, yc, .075, y1 - y0], [X, yc, .075, y1 - y0]]) b.add(slab(ww, hh, .1, .035, .02, 1, 1), CR, [x, y, zf]);
  g.add(plate(X * 2, y1 - y0, .02, 1), p => mix('#ffe9b8', '#ffffff', smooth(y0, y1, p.y)), [0, yc, zf - .01]);
  const CAN = ['#ff8a5c', '#49b8a8', '#ffc93e', '#6aa5e8', '#f08fb0', '#7cc45c'];
  for (let r = 0; r < 3; r++) { const y = y0 + .05 + r * .272; g.add(new T.BoxGeometry(X * 2 - .07, .028, .05), '#c9b48c', [0, y, zf + .012]); for (let i = 0; i < 5; i++) { const c = CAN[(i + r * 2) % 6]; g.add(soft(new T.LatheGeometry([[.058, 0], [.058, .15], [.044, .178], [0, .18]].map(q => new T.Vector2(...q)), 4, -Math.PI / 2, Math.PI), 45), (p, n) => n.y > .8 ? '#e8e8e8' : mix(c, '#ffffff', n.x < -.3 ? .3 : 0), [(i - 2) * .158, y + .014, zf + .014]); } }
  // 取物口、按鈕、投幣口
  b.add(slab(.62, .24, .05, .06, .02, 2, 1), CR, [-.13, .32, zf - .01]).add(plate(.52, .15, .04, 2), DARK, [-.13, .32, zf + .018]).add(slab(.5, .05, .03, .01, .008, 1, 1), '#ffffff', [-.13, .375, zf + .02], O3, O1, 1);
  b.add(slab(.16, .24, .05, .04, .02, 1, 1), CR, [.35, .32, zf - .01]).add(plate(.07, .018, .008, 1), DARK, [.35, .255, zf + .018]); for (const [c, y] of [['#ff7a59', .385], ['#49b8a8', .32]]) g.add(ball(.028, 6, 4), c, [.35, y, zf + .015], O3, [1, 1, .6]);
  // 頂上的問號燈牌，兩側也各有一個問號：貼牆放時從走道兩端就看得到
  b.add(slab(.78, .42, .34, .14, .035, 3, 1), '#ffffff', [0, 1.69, -.02], O3, O1, 1); g.add(plate(.66, .31, .1), '#ffd54a', [0, 1.7, .153]); flatQuest(g, INK, [0, 1.7, .157], O3, .27);
  for (const s of [-1, 1]) { g.add(new T.CircleGeometry(.24, 13), '#ffd54a', [s * (w / 2 + .003), 1.02, -.04], [0, s * Math.PI / 2, 0]); flatQuest(g, INK, [s * (w / 2 + .007), 1.02, -.04], [0, s * Math.PI / 2, 0], .36); }
  emit(root, 'body', b, O3, 'clay', true); info.vend.mark = [0, 2.3, 0]; quest(g, '#ffd54a', info.vend.mark, O3, .42, 5, 7, 1); // 浮在上方的問號：人擠在前面時還看得到，遊戲裡會動
  emit(root, 'panel', g, O3, 'glow', true); }
// ── 野豬 ──
{ start('boar'); const BR = '#8a5a3c', DK = '#4a2f24', LT = '#c79468', SN = '#e0a08c', IV = '#fff4dc', root = emit(null, 'boar'), fur = p => mix(mix(BR, LT, smooth(.5, .27, p.y)), DK, smooth(.66, .8, p.y) * .7);
  const body = new Part(), bg = ball(1, 18, 12), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), k = 1 + .1 * z; bp.setXYZ(i, x * .3 * k, .5 + y * .265 * k + (z < 0 ? -.02 * z * z : .02 * z), z * .44 - .07); } bg.computeVertexNormals(); body.add(seam(bg), fur);
  const tuft = (part, y, z, s, lean) => part.add(new T.ConeGeometry(.06 * s, .17 * s, 5, 1).translate(0, .06 * s, 0), p => mix('#3a241d', '#6b4331', smooth(y, y + .14 * s, p.y)), [0, y, z], [lean, 0, 0], [.75, 1, 1.25]);
  for (const [y, z, s] of [[.745, .2, 1.1], [.755, .1, .85], [.715, -.33, .75], [.67, -.42, .65]]) tuft(body, y, z, s, -.65); emit(root, 'body', body);
  // 頭：圓頭、長鼻子、獠牙往上翹
  const head = new Part(), H = [0, .6, .3]; head.add(ball(.235, 15, 11), fur, [0, .6, .4], O3, [1, .96, .9]); head.add(spin([[.15, 0], [.135, .08], [.115, .15], [.118, .19], [.1, .215], [0, .218]], 12), p => p.z > .69 ? SN : mix(LT, BR, smooth(.5, .62, p.y)), [0, .535, .5], [Math.PI / 2, 0, 0], [1, 1, .85]);
  for (const s of [-1, 1]) {
    head.add(ball(.026, 6, 4), '#7a3f38', [s * .042, .54, .717], O3, [.8, 1.25, .45]); head.add(ball(.056, 9, 7), '#fffdf6', [s * .105, .665, .575], [0, s * .35, 0], [.9, 1.1, .6]); head.add(ball(.036, 8, 6), '#20140f', [s * .108, .662, .603], [0, s * .35, 0], [.9, 1.1, .6]); head.add(ball(.012, 5, 4), '#ffffff', [s * .108 + .01, .68, .624]);
    head.add(tube([[s * .06, .755, .58], [s * .115, .745, .575], [s * .165, .765, .545]], .017, 4, 5), DK); head.add(tube([[s * .1, .475, .63], [s * .165, .48, .665], [s * .19, .54, .675], [s * .175, .605, .655]], t => .03 * (1 - t * .85), 6, 6), IV);
    head.add(new T.ConeGeometry(.075, .17, 7, 1), (p, n) => n.z > .35 ? SN : BR, [s * .165, .835, .36], [.1, 0, -s * .55], [1, 1, .5]); head.add(ball(.04, 7, 5), '#e9937f', [s * .165, .585, .555], [0, s * .7, 0], [1, .7, .5]);
  }
  for (const [y, z, s] of [[.805, .47, .8], [.815, .38, 1.05], [.78, .29, 1.15]]) tuft(head, y, z, s, -.5); emit(root, 'head', head, H); info.boar.pivot = { head: H };
  for (const [k, x, z] of [['leg_fl', .155, .17], ['leg_fr', -.155, .17], ['leg_bl', .155, -.29], ['leg_br', -.155, -.29]]) emit(root, k, new Part().add(spin([[0, 0], [.068, 0], [.074, .03], [.07, .075], [.064, .08], [.066, .16], [.095, .27], [.1, .36], [.06, .43], [0, .45]], 9), p => p.y < .078 ? '#2e1d18' : mix(DK, BR, smooth(.08, .3, p.y)), [x, 0, z]), info.boar.pivot[k] = [x, .36, z]);
  emit(root, 'tail', new Part().add(tube([[0, .58, -.46], [0, .65, -.54], [.03, .68, -.575], [0, .63, -.6]], .018, 6, 5), BR).add(ball(.04, 7, 5), DK, [0, .615, -.605], O3, [.8, 1.3, .8]), info.boar.pivot.tail = [0, .6, -.48]); emit(root, 'seat', null, info.boar.seat = [0, .76, -.12]); }
// ── 香蕉皮：中間是蒂頭，四片皮往外攤開，末端翹起來露出奶油色內面 ──
{ start('banana_peel'); const Y = '#ffcf1f', CM = '#fff2c0', p = new Part(), N = 6, W = 3;
  for (let k = 0; k < 4; k++) for (const side of [1, -1]) { const len = k % 2 ? .165 : .185, P = [], I = [];
    for (let i = 0; i <= N; i++) { const t = i / N, y = .085 * (1 - t) ** 1.6 + .018 + .05 * smooth(.62, 1, t), hw = .012 + .046 * Math.sin(Math.PI * Math.min(1, t * .82 + .12)) ** .8 * (t > .99 ? .25 : 1); for (let u = -1; u < 2; u++) P.push(.012 + len * t, y - Math.abs(u) * .014 + side * .0035, u * hw); }
    for (let i = 0; i < N; i++) for (let j = 0; j < W - 1; j++) { const q = i * W + j, e = q + W; I.push(...(side > 0 ? [q, q + 1, e, q + 1, e + 1, e] : [q, e, q + 1, q + 1, e, e + 1])); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); p.add(g, v => { const d = Math.hypot(v.x, v.z) / (len + .012); return side < 0 || d > .72 ? CM : mix(Y, '#e0a010', smooth(.3, 0, d) * .5); }, O3, [0, k * Math.PI / 2 + .4 + (k % 2) * .2, 0]); }
  p.add(spin([[.03, .075], [.022, .105], [.013, .13], [.016, .15], [0, .152]], 7), v => v.y > .13 ? '#6b4a1c' : mix(Y, '#c9b02a', smooth(.09, .13, v.y))); emit(null, 'banana_peel', p); }
// ── 手持的三樣：原點在手握的位置 ──
{ start('banana'); const R = .17, pt = [...Array(7)].map((_, i) => { const a = -.85 + i / 6 * 1.7; return [R * (1 - Math.cos(a)) - .02, R * Math.sin(a) + .05, 0]; }), [ex, ey] = pt[6];
  emit(null, 'banana', new Part().add(tube(pt, t => .034 * Math.sin(Math.PI * (.14 + t * .74)) ** .55, 12, 7), v => v.y < -.065 ? '#5a3d18' : mix('#ffd21f', '#c9b53a', smooth(.13, .17, v.y))).add(tube([[ex, ey, 0], [ex + .011, ey + .018, 0], [ex + .022, ey + .035, 0]], .0115, 2, 6), '#8a6a24')); }
{ start('mic'); emit(null, 'mic', new Part().add(spin([[0, -.1], [.022, -.1], [.026, -.085], [.0262, -.084], [.033, .08], [.04, .095], [0, .096]], 9), v => v.y < -.0845 ? '#ffb648' : '#3a4470').add(spin([[.041, .09], [.052, .098], [.052, .116], [.041, .124]], 10), '#ffb648').add(ball(.058, 10, 7), (v, n) => mix('#c4cbd8', '#f4f7fb', smooth(-.2, .8, n.y)), [0, .155, 0]).add(new T.TorusGeometry(.058, .007, 3, 12), '#8d97ab', [0, .155, 0], [Math.PI / 2, 0, 0]).add(ball(.011, 5, 3), '#ff5f6d', [0, .035, .03])); }
{ start('water'); emit(null, 'water', new Part().add(spin([[0, -.11], [.038, -.11], [.045, -.1], [.045, -.045], [.0449, -.044], [.045, .034], [.045, .035], [.045, .075], [.034, .105], [.018, .122], [.018, .135]], 12), v => v.y > -.0445 && v.y < .0345 ? '#ffffff' : mix('#58b9f2', '#c9ecff', smooth(.05, .13, v.y) * .5)).add(spin([[.024, .13], [.024, .158], [.02, .164], [0, .164]], 9), '#2f6fd0').add(spin([[0, -.026], [.011, -.023], [.017, -.01], [.012, .006], [0, .028]], 8), '#2f8fe0', [0, -.004, .042], O3, [1, 1, .5])); }
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({ 'draco3d.encoder': await draco.createEncoderModule(), 'draco3d.decoder': await draco.createDecoderModule() }), f = path.join(OUT, 'items.glb'); await io.write(f, doc);
info.vend.box = [-.55, 0, -.38, .55, 1.9, .38]; for (const k in info) { info[k].box = info[k].box.map(v => +v.toFixed(3)); info[k].tris = stat[k]; console.log(k, JSON.stringify(info[k])); } fs.writeFileSync(path.join(OUT, 'items.json'), JSON.stringify(info)); console.log(Math.round(fs.statSync(f).size / 1024) + 'KB');
