// 把路人、玩家、雨傘、腳下的影子和特效畫出來。只讀 session.view()，不改遊戲狀態。
// 同一種人合成一批畫（InstancedMesh），走路動作在顯示卡上算；依距離換三種精細度。
import * as T from 'three';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from '../vendor/three/addons/loaders/DRACOLoader.js';
import { MODELS } from './sim.js';
import { COLORS, ROD } from './config.js';
import { GRIP, grip, narrow } from './rod.js';
import { areaOf, heightAt } from './space.js';
import { Gait } from './gait.js';
import { OpenUmb } from './umb_open.js';
import { ItemView } from './item_view.js';
import { dye, wear, build } from './palette.js'; // 路人配色
const BASE = new URL('../assets/', import.meta.url).href, CAP = [40, 90, 260], TAU = 6.2832;
/** 自己被擋住的部分要半透明蓋在人群上面：把深度壓到最前面那一小段。雨傘不做這個，被擋住就是看不到 */
const FRONT = d => `gl_Position.z = gl_Position.z * .01 - gl_Position.w * ${d};`;
let gait; // 走路動作（js/gait.js）
function people(over = {}, post = '') { const m = new T.MeshLambertMaterial({ vertexColors: true, ...over }); m.onBeforeCompile = s => { gait.patch(s); dye(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + post); }; m.customProgramCacheKey = () => 'people' + post; return m; }
/** 收起來的雨傘：往 +Z 伸出去，握把在原點。布面是一摺一摺的細長錐，白色的部分遊戲裡再依玩家上色 */
function folded() {
  const P = [], C = [], I = [], ring = (L, n, col, fold = 0) => { const o = P.length / 3; for (const [z, r, tw = 0] of L) for (let i = 0; i < n; i++) { const a = i / n * TAU + tw, q = r * (1 - fold * (i & 1)); P.push(Math.cos(a) * q, Math.sin(a) * q, z); const c = typeof col === 'function' ? col(z, i) : col; C.push(c, c, c); } for (let k = 0; k < L.length - 1; k++) for (let i = 0; i < n; i++) { const a = o + k * n + i, b = o + k * n + (i + 1) % n; I.push(a, b, b + n, a, b + n, a + n); } for (const [k, s] of [[0, 1], [L.length - 1, 0]]) for (let i = 1; i < n - 1; i++) { const b = o + k * n; I.push(b, s ? b + i + 1 : b + i, s ? b + i : b + i + 1); } };
  ring([[.2, .03], [.215, .052, .1], [.3, .068, .25], [.42, .066, .5], [.438, .057, .52], [.47, .057, .55], [.488, .064, .58], [.7, .05, .9], [.9, .03, 1.2], [.98, .017, 1.3]], 16, (z, i) => z > .43 && z < .48 ? .42 : i & 1 ? .74 : 1, .24); ring([[.97, .009], [1.07, .006]], 6, .12); ring([[-.02, .011], [.21, .011]], 6, .16);
  const n = 7, o = P.length / 3, K = 9; for (let k = 0; k <= K; k++) { const t = k / K, a = t * 3.1, y = k ? -.045 * (1 - Math.cos(a)) : 0, z = -.02 - .045 * Math.sin(a) - (k ? 0 : 0); for (let i = 0; i < n; i++) { const b = i / n * TAU, c = Math.cos(b) * .017, d = Math.sin(b) * .017; P.push(c, y + d * Math.cos(a), z - d * Math.sin(a) * -1); C.push(.13, .13, .13); } } for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const a = o + k * n + i, b = o + k * n + (i + 1) % n; I.push(a, b + n, b, a, a + n, b + n); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
/** 雨傘上幾個檢查點：離握把多遠、那裡多粗（公尺） */
const UMB = [[-.03, .03], [.06, .03], [.15, .07], [.22, .108], [.33, .108], [.44, .104], [.55, .085], [.65, .06], [.74, .035]], UL = GRIP.long / 1.07;
/** 身上這一點要多大空間：[頭頂高, 脖子高, 頭半徑, 身體半寬, 身體半深]，從模型量 */
function shape(G) { const P = G.attributes.position, A = G.attributes._limb || G.attributes._LIMB, o = [0, 1, .2, .2, .15]; for (let i = 0; i < P.count; i++) o[0] = Math.max(o[0], P.getY(i)); o[1] = o[0] - .46; for (let i = 0; i < P.count; i++) { const x = Math.abs(P.getX(i)), y = P.getY(i), z = Math.abs(P.getZ(i)), limb = A && Math.abs(A.getX(i)) > .2; if (y > o[1]) { if (!limb) o[2] = Math.max(o[2], Math.hypot(x, z)); } else { o[3] = Math.max(o[3], x); o[4] = Math.max(o[4], z); } } return o; }
/** 貼在地上的純色圖案：形狀用算的，邊緣平滑，沒有貼圖就沒有雜點 */
const flat = (body, blend) => new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: blend || T.NormalBlending, vertexShader: 'attribute vec4 aC; varying vec2 u; varying vec4 c; void main(){ u = position.xz * 2.; c = aC; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; varying vec4 c; void main(){ float r = length(u), w = fwidth(r) + .004, a = 0.; ${body} if (a < .003) discard; gl_FragColor = vec4(c.rgb, a * c.a); #include <colorspace_fragment>\n }`.replace('#include', '\n#include') });

/** 記號：自己的身體和傘有畫出來的地方寫 1；半透明人影只畫在沒有記號的地方 */
const MARK = { stencilWrite: true, stencilRef: 1, stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp }, HIDE = { stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc };
/** 玩家造型：格紋圍巾、黑色連帽外套、橘色 POLO、淺藍丹寧 */
export const SKINS = 4;
export class CrowdView {
  constructor(scene) { this.scene = scene; this.root = new T.Group(); scene.add(this.root); this.sets = {}; this.q = { near: 3.5, mid: 11, shadow: true }; this.fx = []; this.drawn = 0; }
  async init(onP) {
    const info = await fetch(BASE + 'people.json?t=' + Date.now()).then(r => r.json()), gl = new GLTFLoader(), d = new DRACOLoader(); d.setDecoderPath(new URL('../vendor/three/draco/', import.meta.url).href); d.setWorkerLimit(1); gl.setDRACOLoader(d);
    gait = this.gait = new Gait(info);
    const g = await gl.loadAsync(`${BASE}people.glb?v=${info.v}`, e => onP?.(e.total ? e.loaded / e.total : .5)), geo = {}; g.scene.traverse(o => { if (o.isMesh) geo[o.name] = o.geometry; }); d.dispose(); this.geo = geo; const map = this.map = await new T.TextureLoader().loadAsync(`${BASE}faces.webp?v=${info.v}`); map.flipY = false; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; this.mat = people({ map });
    const make = (k, cap) => { const G = geo[k]; G.setAttribute('aL', G.attributes._limb || G.attributes._LIMB); const m = new T.InstancedMesh(G, this.mat, cap); m.count = 0; m.frustumCulled = false; m.aM = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage); G.setAttribute('aM', m.aM); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.visible = false; this.root.add(m); this.gait.wear(m, k.split('_')[0]); return m; };
    for (let i = 0; i < MODELS; i++) this.sets['c' + i] = CAP.map((c, l) => make(`c${i}_${l}`, c)); for (let i = 0; i < SKINS; i++) this.sets['p' + i] = [0, 1, 2].map(l => make(`p${i}_${l}`, 8));
    this.root.add(gait.marks()); this.opener = new OpenUmb(this.root); this.items = new ItemView(this);
    // 雨傘：純亮色加深色外框，不受燈光影響。就是一把實心的傘，被人或牆擋住就看不到；MARK 記下畫面上看得到自己和傘的地方，半透明人影不蓋上去
    const rod = (o, body = '') => { const m = new T.MeshBasicMaterial({ toneMapped: false, ...MARK, ...o }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + body); }; m.customProgramCacheKey = () => 'rod' + body; return m; }, G = folded(); this.shape = {}; for (let i = 0; i < MODELS; i++) this.shape['c' + i] = shape(geo[`c${i}_0`]); for (let i = 0; i < SKINS; i++) this.shape['p' + i] = shape(geo[`p${i}_0`]); this.self0 = people({ map, ...MARK });
    this.umb = new T.InstancedMesh(G, rod({ vertexColors: true }), 8); this.rim = new T.InstancedMesh(G, rod({ color: '#131c33', side: T.BackSide }, 'transformed.xy += normalize(transformed.xy + 1e-5) * .014; transformed.z += transformed.z > .9 ? .02 : transformed.z < .21 && transformed.z > .1 ? -.012 : 0.;'), 8); this.rim.instanceMatrix = this.umb.instanceMatrix; this.umb.frustumCulled = this.rim.frustumCulled = false; this.umb.renderOrder = this.rim.renderOrder = 5; this.umb.add(this.rim); this.root.add(this.umb); for (let i = 0; i < 8; i++) this.umb.setColorAt(i, new T.Color(COLORS[i]));
    const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mk = (mat, n, o) => { const G = plane.clone(), m = new T.InstancedMesh(G, mat, n); m.aC = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); G.setAttribute('aC', m.aC); m.count = 0; m.frustumCulled = false; m.renderOrder = o; this.root.add(m); return m; };
    this.sh = mk(flat('a = 1. - smoothstep(.1, 1., r);'), 620, 1); this.ring = mk(flat('a = smoothstep(.74 - w, .74 + w, r) * (1. - smoothstep(.93 - w, .93 + w, r));'), 8, 2);
    this.wave = mk(flat('a = smoothstep(.45, .93, r) * (1. - smoothstep(.95 - w, .97 + w, r));'), 24, 3); this.arrow = mk(flat('float y = -u.y, d = abs(u.x) * .9 + y; a = smoothstep(-w, w, .62 - d) * smoothstep(-w, w, d - .18) * step(abs(u.x), .8);'), 1, 2);
  }
  start(v, players, me = 0) { this.gait.start(v.m, v.n); this.players = players; this.self(players[me].skin); const m = v.m; this.ph = new Float32Array(m).map(() => Math.random() * TAU); this.amp = new Float32Array(m); this.back = new Float32Array(m); this.fx = []; this.tint = new Float32Array(m * 3); this.size = new Float32Array(m).fill(1); this.wide = new Float32Array(m).fill(1); this.worn = new Int8Array(m).fill(-1); for (let i = 0; i < v.n; i++) [this.size[i], this.wide[i]] = build(i); this.pose = v.P.map(() => ({ lean: 0, roll: 0, sq: 0, s: GRIP.rest })); this.pos = new Float32Array(m * 6); this.opener.clear(); this.items.clear(); }
  /** 第 k 位玩家開傘，維持幾秒後收回。只有畫面 */
  openUmb(k, sec) { this.opener.start(k, sec); }
  /** 第 i 個人彈飛，參數看 js/fling.js 的 add() */
  fling(i, o) { this.gait.fling(i, o); }
  /** 自己單獨一份：被別人擋住的部分用自己原本的顏色半透明畫出來，人再多也找得到自己 */
  self(skin) { if (this.mine) for (const m of this.mine) { this.root.remove(m); m.geometry.dispose(); m.dispose(); } this.ghost ??= [people({ colorWrite: false, ...HIDE }, FRONT('.97')), people({ map: this.map, transparent: true, opacity: .55, depthWrite: false, ...HIDE }, FRONT('.97'))]; const G = this.geo[`p${skin}_0`].clone(), aM = new T.InstancedBufferAttribute(new Float32Array(4), 4).setUsage(T.DynamicDrawUsage); G.setAttribute('aM', aM); this.mine = [this.self0, ...this.ghost].map((mt, k) => { const m = new T.InstancedMesh(G, mt, 1); m.aM = aM; m.frustumCulled = false; m.renderOrder = 5 + k; m.visible = false; this.root.add(m); return m; }); this.gait.wear(this.mine[0], 'p' + skin); }
  boom(x, y, z, color, r, t = .45) { this.fx.push({ x, y, z, c: new T.Color(color), r, t: 0, d: t }); }
  /** 畫一幀。me：自己的座位；areas：看得到的區；eye：鏡頭位置 */
  draw(view, dt, me, areas, eye, fwd, dir) {
    const { a, b, k } = view, Q = this.q; this.model = b.model; const n = b.n, now = performance.now() / 1000, S = this.sets, sh = this.sh, SA = sh.instanceMatrix.array, SC = sh.aC.array; let ns = 0; for (const s in S) for (const m of S[s]) m.count = 0; this.drawn = 0; const B6 = this.pos.fill(9e9); const near2 = Q.near * Q.near, mid2 = Q.mid * Q.mid, P = this.at = [];
    this.gait.me = me; this.gait.begin(view, dt, now); const open = this.opener; if (open.on) open.tick(dt, gait.brace); const it = this.items; if (it.on) it.tick(dt, view); // 多人模式的道具
    { const i = n + me, x = b.x[i], z = b.z[i]; this.mePos = me >= 0 && i < b.m ? [x, heightAt(x, z, areaOf(x, z)), z] : null; }
    for (let i = 0; i < b.m; i++) {
      let x = b.x[i], z = b.z[i]; const dx = x - a.x[i], dz = z - a.z[i]; if (dx * dx + dz * dz < 2) { x = a.x[i] + dx * k; z = a.z[i] + dz * k; } const ar = areaOf(x, z), pl = i >= n, sp = b.sp[i];
      this.ph[i] = (this.ph[i] + dt * (3 + sp * 2.7) * (sp > .12 ? 1 : .3)) % TAU; this.amp[i] += (Math.min(.75, sp * .34) - this.amp[i]) * Math.min(1, dt * 8); if (!areas.has(ar) && i !== n + me) { if (pl) P[i - n] = null; continue; }
      let y = heightAt(x, z, ar); const y0 = y, ex = x - eye.x, ez = z - eye.z, d2 = ex * ex + ez * ez; if (pl) P[i - n] = { x, y, z, d: Math.sqrt(d2) }; else if (ex * fwd.x + ez * fwd.z < -1.2) continue;
      if (gait.fly[i] && i !== n + me && this.#block(i, x, y, z, eye)) { if (pl) P[i - n] = null; continue; }
      let yaw = b.yaw[i], lean = 0, roll = 0; let q = yaw - a.yaw[i]; q -= Math.round(q / TAU) * TAU; yaw = a.yaw[i] + q * k; if (it.on) { if (pl) y += it.lift(i - n); yaw = it.face(i, x, z, yaw); }
      if (pl) { const p = b.P[i - n], o = this.pose[i - n], e = Math.min(1, dt * 14); /* 擋住時身體前傾、壓低（只傾一點，傘才不會離規則算的位置太遠），之後一路頂著往前推 */ o.lean += ((p.dash ? .14 : p.hard ? .12 : p.press ? .08 : 0) - o.lean) * e; o.sq += ((p.hard ? .12 : p.press ? .05 : 0) - o.sq) * Math.min(1, dt * 20); o.roll = p.stag ? Math.sin(now * 22) * .22 : o.roll * (1 - e); lean = o.lean + .13 * gait.brace[i - n]; roll = o.roll; } else { /* 被撞的人背對撞來的方向往後仰；讓開時還有一點斜，離開後慢慢站直 */ const w = b.fl[i], q = this.back[i] += ((w & 1 ? .3 : w & 2 ? .13 : 0) - this.back[i]) * Math.min(1, dt * (w & 1 ? 18 : 4)); if (q > .01) { let px = 0, pz = 1, m = 9e9; for (let j = n; j < b.m; j++) { const u = x - b.x[j], v = z - b.z[j], d = u * u + v * v; if (d < m) { m = d; px = u; pz = v; } } m = Math.sqrt(m) || 1; px /= m; pz /= m; const sn = Math.sin(yaw), cs = Math.cos(yaw); lean = (px * sn + pz * cs) * q; roll = (px * cs - pz * sn) * q; } }
      if (gait.live[i] && !gait.fly[i]) { const q = gait.react(i, yaw); lean = Math.max(-.34, Math.min(.34, lean + q[0])); roll = Math.max(-.34, Math.min(.34, roll + q[1])); } // 被傘打到、被撞到：嚇一跳
      { const w = i * 6; B6[w] = x; B6[w + 1] = y; B6[w + 2] = z; B6[w + 3] = yaw; B6[w + 4] = lean; B6[w + 5] = roll; }
      if (pl && i - n === me && this.mine) this.gait.put(i, this.mine[0], 0, x, y, z, yaw, 1, ar, lean, roll, 1 - this.pose[me].sq);
      if (pl && i - n === me && this.mine) { const y1 = Math.cos(yaw), y2 = Math.sin(yaw); for (const m of this.mine) { m.instanceMatrix.array.set([y1, 0, -y2, 0, 0, 1 - this.pose[me].sq, 0, 0, y2, 0, y1, 0, x, y, z, 1]); m.instanceMatrix.needsUpdate = true; m.visible = true; } this.mine[0].aM.array.set([this.ph[i], this.amp[i], lean, roll]); this.mine[0].aM.needsUpdate = true; if (gait.fly[i]) gait.air.air(i, this.mine, 0, x, y, z, yaw, 1, 1, gait.tall[this.mine[0].kind], true); else if (it.on) it.pose(i, this.mine[0], 0, me); this.drawn++; if (Q.shadow && ar < 4) { const s = ns++ * 16; SA.fill(0, s, s + 16); SA[s] = SA[s + 10] = .85; SA[s + 5] = SA[s + 15] = 1; SA[s + 12] = x; SA[s + 13] = y0 + .015; SA[s + 14] = z; const g = s / 4; SC[g] = SC[g + 1] = SC[g + 2] = .06; SC[g + 3] = .42; } continue; }
      const set = S[pl ? 'p' + this.players[i - n].skin : 'c' + b.model[i]]; let l = pl ? (d2 < 70 ? 0 : d2 < 260 ? 1 : 2) : d2 < near2 + 20 ? (Q.near ? 0 : 1) : d2 < mid2 + 20 ? 1 : 2; while (l < 2 && set[l].count >= set[l].instanceMatrix.count) l++; const m = set[l], c = m.count; if (c >= m.instanceMatrix.count) continue; m.count++; this.drawn++;
      const M = m.instanceMatrix.array, o = c * 16, sz = this.size[i], cs = Math.cos(yaw) * sz, sn = Math.sin(yaw) * sz; M[o] = cs * this.wide[i]; M[o + 1] = 0; M[o + 2] = -sn * this.wide[i]; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sz; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn; M[o + 9] = 0; M[o + 10] = cs; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
      const A = m.aM.array, w = c * 4; A[w] = this.ph[i]; A[w + 1] = this.amp[i]; A[w + 2] = lean; A[w + 3] = roll; if (!pl && this.worn[i] !== b.model[i]) wear(i, this.worn[i] = b.model[i], this.tint, i * 3); const C = m.instanceColor.array; C[c * 3] = this.tint[i * 3]; C[c * 3 + 1] = this.tint[i * 3 + 1]; C[c * 3 + 2] = this.tint[i * 3 + 2];
      this.gait.put(i, m, c, x, y, z, yaw, sz, ar, lean, roll); if (gait.fly[i]) gait.air.air(i, [m], c, x, y, z, yaw, sz, this.wide[i], gait.tall[m.kind], pl); else if (it.on) it.pose(i, m, c, pl ? i - n : -1);
      if (Q.shadow && ar < 4 && d2 < 500 && ns < 620) { const s = ns++ * 16; SA.fill(0, s, s + 16); SA[s] = SA[s + 10] = .85; SA[s + 5] = SA[s + 15] = 1; SA[s + 12] = x; SA[s + 13] = y0 + .015; SA[s + 14] = z; const g = s / 4; SC[g] = SC[g + 1] = SC[g + 2] = .06; SC[g + 3] = .42; }
    }
    for (const s in S) for (const m of S[s]) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = m.aM.needsUpdate = m.instanceColor.needsUpdate = true; } } sh.count = ns; sh.instanceMatrix.needsUpdate = sh.aC.needsUpdate = true;
    // 玩家腳下的色環、手上的雨傘、指路箭頭
    const M4 = new T.Matrix4(), E = new T.Euler(), QN = new T.Quaternion(), V = new T.Vector3(), one = new T.Vector3(); let nr = 0;
    b.P.forEach((p, j) => { const q = P[j], o = this.pose[j]; if (!q) { this.umb.setMatrixAt(j, M4.makeScale(0, 0, 0)); return; } const yaw = b.yaw[n + j], u = o.um; let ra = a.P[j].ra, d = p.ra - ra; d -= Math.round(d / TAU) * TAU; ra += d * k;
      this.ring.setMatrixAt(nr, M4.compose(V.set(q.x, q.y + .03, q.z), QN.identity(), one.setScalar(j === me ? 1.25 : .95))); const cc = new T.Color(COLORS[j]); this.ring.aC.setXYZW(nr++, cc.r, cc.g, cc.b, j === me ? 1 : .75);
      /* 方向和伸出多少照規則，高度和仰角固定。碰到真正的身體或牆就再往後收一點，空出來才慢慢伸回去 */
      const want = Math.min(GRIP.poke, ROD.len * (a.P[j].re + (p.re - a.P[j].re) * k) - GRIP.long), ok = (s, more) => this.#free(n + j, ra, s, more); if (q.d < 30) { let s = Math.min(want, o.s + dt * (p.act ? 3 : 1.2)); if (!ok(s, s > o.s ? .02 : 0)) { s = Math.min(s, o.s); const keep = s; while (s > GRIP.back && !ok(s, 0)) s -= .02; if (s <= GRIP.back) s = keep; /* 收到底還是碰到：就不硬縮，維持原位 */ } o.s = Math.max(GRIP.back, s, o.s - dt * 4.5); /* 收得再急也不會一格跳回來 */ } else o.s = want;
      this.#grip(n + j, ra, o.s); const g = this.g; E.set(-GRIP.pitch, ra, 0, 'YXZ'); this.umb.setMatrixAt(j, M4.compose(V.set(g[0], g[1], g[2]), QN.setFromEuler(E), one.set(1.55, 1.55, UL))); });
    this.ring.count = nr; this.ring.instanceMatrix.needsUpdate = this.ring.aC.needsUpdate = this.umb.instanceMatrix.needsUpdate = true;
    const p = P[me], ar = this.arrow; ar.count = p && dir && !b.P[me].done ? 1 : 0; if (ar.count) { const g = 1.25 + Math.sin(now * 5) * .1, X = p.x + dir.x * g, Z = p.z + dir.z * g; this.dirY = Math.atan2(-dir.x, -dir.z); ar.setMatrixAt(0, M4.compose(V.set(X, heightAt(X, Z) + .045, Z), QN.setFromEuler(E.set(0, this.dirY, 0)), one.setScalar(.75))); ar.aC.setXYZW(0, 1, .62, .05, .95); ar.instanceMatrix.needsUpdate = ar.aC.needsUpdate = true; }
    if (it.on) it.hide(this.umb); if (open.on) { open.nav = this.nav; open.hold(this.umb); } this.gait.hands(this.umb, eye, me); if (open.on) open.place(this.umb, gait.turn, P); gait.turn.forEach((m, j) => { this.umb.getMatrixAt(j, M4); this.umb.setMatrixAt(j, M4.premultiply(m)); }); // 彈飛的玩家：傘跟著身體翻
    if (it.on) it.draw(eye, me);
    // 擠出去的一圈
    let nw = 0; this.fx = this.fx.filter(f => (f.t += dt) < f.d); for (const f of this.fx.slice(-24)) { const t = f.t / f.d, e = 1 - (1 - t) ** 3; this.wave.setMatrixAt(nw, M4.compose(V.set(f.x, f.y + .06, f.z), QN.identity(), one.setScalar(.5 + f.r * 2 * e))); this.wave.aC.setXYZW(nw++, f.c.r, f.c.g, f.c.b, .85 * (1 - t)); } this.wave.count = nw; this.wave.instanceMatrix.needsUpdate = this.wave.aC.needsUpdate = true;
  }
  /** 飛在空中的人離鏡頭太近，或擋在鏡頭和自己的玩家中間：整個不畫，落地才再出現 */
  #block(i, x, y, z, eye) {
    const f = this.gait.air.L.get(i); if (!f || f.t >= f.T) return false; if (f.hide) return true; const o = this.mePos; if (!o) return false; const p = f.t / f.T, h = y + .8 + f.h * 4 * p * (1 - p), a = o[0] - eye.x, b = o[1] + .9 - eye.y, c = o[2] - eye.z, u = x - eye.x, v = h - eye.y, w = z - eye.z, t = Math.max(0, Math.min(.9, (u * a + v * b + w * c) / (a * a + b * b + c * c))); return f.hide = u * u + v * v + w * w < 6.5 || t < .88 && Math.hypot(u - a * t, v - b * t, w - c * t) < .95;
  }
  /** 路人嚇到：動作由步態自己播完。(x, z) 是他被推的方向 */
  scare(e) { this.gait?.startle?.(e.i, e.v, e.x, e.z); }
  /** 握把的世界座標，放進 this.g；i 是第幾個人，s 是沿著傘往前伸多少 */
  #grip(i, ra, s) { const B = this.pos, w = i * 6, yaw = B[w + 3], sn = Math.sin(yaw), cs = Math.cos(yaw), q = grip(ra - yaw - Math.round((ra - yaw) / TAU) * TAU, s, this.gq ??= [0, 0], narrow(B[w], B[w + 2])), h = GRIP.h, f = h * B[w + 4] + q[1], l = -q[0], g = this.g ??= [0, 0, 0]; g[0] = B[w] + Math.sin(ra) * s + sn * f + cs * l; g[1] = B[w + 1] + h; g[2] = B[w + 2] + Math.cos(ra) * s + cs * f - sn * l; }
  /** 這個姿勢會不會碰到別人或牆；more 是多留幾公尺 */
  #free(i, ra, s, more) {
    this.#grip(i, ra, s); const B = this.pos, g = this.g, n = this.back.length - this.players.length, X = B[i * 6], Z = B[i * 6 + 2], c = Math.cos(GRIP.pitch), sx = Math.sin(ra) * c, sy = Math.sin(GRIP.pitch), sz = Math.cos(ra) * c; if (this.nbI !== i || this.nbT !== this.ph[i]) { this.nbI = i; this.nbT = this.ph[i]; const L = this.nb = []; for (let j = 0, w = 0; j < this.back.length; j++, w += 6) if (Math.abs(B[w] - X) < 2 && Math.abs(B[w + 2] - Z) < 2) L.push(j); }
    for (const [t, r0] of UMB) { const x = g[0] + sx * t, y = g[1] + sy * t, z = g[2] + sz * t, r = r0 + more; if (this.nav) for (const q of this.nav.near(x, z)) if (x > q[0] - r && x < q[1] + r && z > q[2] - r && z < q[3] + r) return false;
      for (const j of this.nb) { const w = j * 6, k = this.size[j], h = (y - B[w + 1]) / k, S = this.shape[j < n ? 'c' + this.model[j] : 'p' + this.players[j - n].skin]; if (h > S[0] + r || h < 0 || j === i && h < S[1]) continue; /* 自己只看頭，手本來就握著傘 */ const a = x - B[w], b = z - B[w + 2], sn = Math.sin(B[w + 3]), cs = Math.cos(B[w + 3]), u = Math.abs((a * cs - b * sn) / k - h * B[w + 5]), v = Math.abs((a * sn + b * cs) / k - h * B[w + 4]); if (h > S[1] ? u * u + v * v < (j === i ? S[2] * .9 + r0 : S[2] + r) ** 2 : u < S[3] + r && v < S[4] + r) return false; } }
    return true;
  }
  clear() { if (this.mine) for (const m of this.mine) m.visible = false; for (const s in this.sets) for (const m of this.sets[s]) { m.count = 0; m.visible = false; } for (const m of [this.sh, this.ring, this.wave, this.arrow, this.gait?.mark]) if (m) m.count = 0; this.opener?.clear(); this.items?.clear(); if (this.umb) this.umb.visible = false; }
}
