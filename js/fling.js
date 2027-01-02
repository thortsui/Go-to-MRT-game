// 被彈飛：噴出去、在空中翻、落地彈一下、坐倒或趴平、頭上冒星星、爬起來晃頭。只管畫面：水平位置讀規則算好的，這裡只算高度、旋轉和姿勢。
// 由 js/gait.js 的 fling() 開始、crowd_view.js 每幀呼叫 air()。沒有人飛的時候不花時間。
import * as T from 'three';
import { ZONES, GATES } from './layout.js';
import { areaOf, heightAt, EDGE } from './space.js';
const PI = Math.PI, TAU = PI * 2, D2 = PI / 180, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, near = a => a - Math.round(a / TAU) * TAU, sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** 可調的數字。單位公尺、秒、弧度 */
export const FLING = {
  down: 1.15,        // 沒有指定時，落地到站好要多久
  rise: .65,         // 其中爬起來用多久
  small: 1.4,        // 高度不到這麼多算小幅度：被打中時壓扁、冒星芒，只轉約一圈
  head: 1.85,        // 天花板下面要留多少（含身體伸直的長度），再高就壓低弧線
  prone: 80 * D2, sit: -14 * D2, // 趴平、坐倒時身體的傾斜
};
/** 懸吊的招牌和螢幕：[x 範圍, z 範圍（世界座標）, 底部離地幾公尺]。從下面飛過時弧線壓低，不會穿過去 */
const HUNG = [...[17.2, 13.2, 11.2, 9.2].map(z => [42.3, 46.2, ZONES[3].origin[2] + z - .15, ZONES[3].origin[2] + z + .15, 3.7]), [ZONES[1].origin[0] + GATES.x - .1, ZONES[1].origin[0] + GATES.x + .1, ZONES[1].origin[2] - 1.5, ZONES[1].origin[2] + 1.5, 3.3]];
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), C = .78; // C：轉動中心離腳底多高（模型單位）
export class Fling {
  constructor(g) { this.g = g; this.q = new T.Quaternion(); this.q2 = new T.Quaternion(); this.R = new T.Matrix4(); this.M = new T.Matrix4(); this.N = new T.Matrix4(); this.v = new T.Vector3(); }
  start(m) { this.fly = new Uint8Array(m); this.L = new Map(); }
  /** 第 i 個人（路人或玩家）彈飛。從 (x0,z0) 飛到 (x1,z1)，飛 t 秒、最高離地多 h 公尺，落地後 down 秒站好；seed 決定翻法：除以 4 的餘數 0 空翻、1 側翻、2 大字形平轉、3 螺旋。mode：slip 踩到香蕉皮，腳往前飛、屁股著地；wash 被水沖走，四腳朝天貼地滑 */
  add(i, { x0, z0, x1, z1, t = .8, h = 1.8, down = FLING.down, seed = i, mode = '' }) {
    const old = this.L.get(i); if (!(i >= 0 && i < this.fly.length) || old && old.t < old.T) return; seed = Math.abs(seed | 0);
    const r = k => { const v = Math.sin(seed * 12.9898 + i * 4.137 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, a = areaOf(x0, z0), b = areaOf(x1, z1), big = h >= FLING.small;
    let top = Math.min(a < 4 ? ZONES[a].h : 4.3, b < 4 ? ZONES[b].h : 4.3) - FLING.head - .6; if (a !== b) top = .6; /* 穿過門洞 */ if (Math.max(z0, z1) > EDGE - .3 && b === 0) top = .45; /* 車廂裡 */
    for (const q of HUNG) for (let k = 0; k <= 8; k++) { const x = x0 + (x1 - x0) * k / 8, z = z0 + (z1 - z0) * k / 8; if (x > q[0] - 1 && x < q[1] + 1 && z > q[2] - 1 && z < q[3] + 1 && a === (q[4] === 3.7 ? 3 : 1)) { top = Math.min(top, q[4] - FLING.head - .6); break; } }
    this.L.set(i, { t: 0, T: Math.max(.25, t), h: Math.min(h, top), D: Math.max(.5, down), big: big || !!mode, mode, kind: mode ? 4 : seed % 4, dir: Math.hypot(x1 - x0, z1 - z0) > .01 ? Math.atan2(x1 - x0, z1 - z0) : null, y0: heightAt(x0, z0, a), y1: heightAt(x1, z1, b), yaw0: null, r0: r(1), r1: r(2), r2: r(3), turn: big ? (t > .75 ? 2 : 1) : 1, side: r(4) < .5 ? -1 : 1 }); this.fly[i] = 1;
  }
  tick(dt) { for (const [i, f] of this.L) if ((f.t += dt) > f.T + f.D + .5) { this.L.delete(i); this.fly[i] = 0; } }
  #plan(f, yaw, sit) { const d = f.dir ??= yaw + PI, e = near(yaw - d); f.yaw0 = yaw; f.sit = sit || !!f.mode || (f.kind === 0 ? Math.abs(e) > PI / 2 : f.kind === 1); f.s = Math.abs(e) < PI / 2 ? 1 : -1; f.yawF = f.kind === 0 ? (f.s > 0 ? d : d + PI) : f.kind === 1 ? (e < 0 ? d - PI / 2 : d + PI / 2) : f.kind === 2 || f.mode === 'slip' ? yaw : f.mode ? d + PI : d; f.q = e < 0 ? 1 : -1; f.yawF = yaw + near(f.yawF - yaw); }
  /** 把第 i 個人這一幀的走路姿勢換成飛的姿勢。ms 是同一個人的幾層模型，c 是第幾格；pair 是兩手一起拿東西 */
  air(i, ms, c, x, y, z, yaw, sz, wide, tall, pl) {
    const f = this.L.get(i), m = ms[0], g = this.g, sk = g.sk[m.kind], hy = sk[0][1], foot = sk[1][1], pair = !pl && Math.hypot(sk[3][3] - sk[6][0], sk[5][3] - sk[6][1], sk[6][3] - sk[6][2]) < .26, u = f.t, big = f.big; if (f.yaw0 === null) this.#plan(f, yaw, pl || pair);
    const hold = big ? .025 : .055, p = cl((u - hold) / (f.T - hold)), tg = u - f.T, up = Math.min(FLING.rise, f.D * .6), G = cl((tg - (f.D - up)) / up), w = 1 - sm(.68, 1, G), B = m.gait.array, r = c * 16, air = tg < 0, A = m.aM.array, a = c * 4, e = 1 - (1 - p) ** 1.25;
    const shake = pl ? 0 : Math.sin((tg - f.D + up * .5) * 19) * .42 * sm(.45, .7, G) * (1 - cl((tg - f.D) / .5)); if (w <= 0) { if (!pl) B[r + 14] += shake; return; } // 已經站好：只剩晃頭
    // 旋轉：Ry(a1)·Rz(b1)·Rx(c1)·Ry(d1)
    const land = f.sit ? FLING.sit : FLING.prone, t2 = TAU * f.turn; let a1 = 0, b1 = 0, c1 = land, d1 = 0;
    if (air) { if (f.kind === 0) c1 = e * (f.s * t2 + land); else if (f.mode) { const S = f.mode === 'slip'; c1 = mix((S ? -100 : -84) * D2 * sm(0, S ? .34 : .2, p), land, sm(S ? .72 : .86, 1, p)); if (!S) a1 = f.side * TAU * p; } else if (f.kind === 1) { b1 = -f.q * t2 * e; c1 = land * sm(.6, 1, p); } else { const lay = 84 * D2 * sm(0, .24, p); c1 = mix(lay, land, sm(.7, 1, p)); if (f.kind === 2) a1 = f.side * t2 * e; else d1 = f.side * t2 * e; } }
    else if (G > 0) c1 = f.sit ? (G < .45 ? mix(land, pl ? .3 : .75, sm(0, .45, G)) : mix(pl ? .3 : .75, 0, sm(.45, 1, G))) /* 玩家手上有傘，少彎一點傘才不會戳進地板 */ : (G < .35 ? mix(land, .95, sm(0, .35, G)) : mix(.95, 0, sm(.35, 1, G)));
    const yw = G > 0 ? f.yawF + near(yaw - f.yawF) * sm(.25, .9, G) : mix(f.yaw0, f.yawF, sm(0, .3, p)), q = this.q.setFromAxisAngle(Y, yw + a1), Q = this.q2; if (b1) q.multiply(Q.setFromAxisAngle(Z, b1)); q.multiply(Q.setFromAxisAngle(X, c1)); if (d1) q.multiply(Q.setFromAxisAngle(Y, d1)); const R = this.R.makeRotationFromQuaternion(q).elements;
    // 手腳
    const W = (big ? 19 : 25) + f.r0 * 5, o = f.r1 * TAU, flat = f.kind === 2; let F, H;
    if (air) { const k = sm(0, .16, p), s1 = Math.sin(W * u + o), s2 = Math.sin(W * u * .83 + o * 2), s3 = Math.sin(W * .7 * u + o), wv = flat ? .35 : 1; F = [[mix(.08, .27, k) + .05 * s2 * k, (flat ? .08 : .24) * s3 * k, (.1 + .05 * s1) * k], [-mix(.08, .27, k) + .05 * s1 * k, -(flat ? .08 : .24) * s3 * k, (.1 - .05 * s1) * k]]; F[0][3] = F[1][3] = -.35 * k; if (f.mode) { const q = f.mode === 'slip' ? .07 : .15; F = [[.16 + .06 * s2, .3 * k + q * .5 * s1, (.36 + q * s1) * k, .5 * k], [-.16 - .06 * s1, .3 * k - q * .5 * s1, (.36 - q * s1) * k, .5 * k]]; } H = pair ? [.16 + .1 * s1, .03 + .05 * s2, .16 + .1 * s1, .03 + .05 * s2] : [.42 + .68 * s1 * wv, .15 + .75 * s2 * wv, .42 + .68 * s2 * wv, .15 - .75 * s1 * wv]; }
    else if (f.sit) { const k = Math.sin(tg * 30) * Math.exp(-tg * 7) * .1, zz = (sk[0][2] + sk[0][3]) * .97, l = hy - .24 * zz - foot; F = [[.17, zz, l + k, 1.3], [-.17, zz, l - k, 1.3]]; H = pair ? [.05 + k, .02, .05 + k, .02] : [-.72 + k, -.75, -.72 - k, -.75]; }
    else { const k = Math.sin(tg * 30) * Math.exp(-tg * 7) * .14, n = sm(0, .25, G); F = [[.21, 0, .01 + k * .3, -.5], [-.21, 0, .01 - k * .3, -.5]]; H = [mix(.62 + k, -.1, n), mix(.05, 1.25, n), mix(.5 - k, -.1, n), mix(.05, 1.25, n)]; }
    // 身體中心多高：照弧線飛；低的時候由頭、胸、骨盆、腳撐在地上，不會穿過地板
    const low = (px, py, pz, rad) => rad - (R[1] * px * wide + R[5] * (py - C) + R[9] * pz) * sz; let cy = Math.max(low(0, tall - .27, 0, .24 * sz), low(0, .84, 0, .13 * sz), low(0, hy, 0, .13 * sz)); if (!G) for (const v of F) cy = Math.max(cy, low(v[0], v[2] + .04, v[1], .04 * sz)); cy = Math.max(cy + .12 * Math.sin(G * PI), C * sz * sm(.1, .95, G));
    const arc = p ** .82, bounce = tg > 0 && tg < .2 ? Math.min(.26, .1 + f.h * .07) * 4 * (tg / .2) * (1 - tg / .2) : 0; if (air) cy = Math.max(cy, mix(C * sz, .22, p) + f.h * 4 * arc * (1 - arc)); cy += bounce; const gy = air ? mix(f.y0, f.y1, p) : y;
    // 壓扁拉長：起飛前壓一下再拉長；小幅度是沿著被打的方向壓扁；落地往下壓
    let ky = 1, kd = 1, kg = 1; if (f.mode); else if (big) ky = u < .05 ? 1 - .3 * u / .05 : 1 + .24 * Math.exp(-((u - .11) ** 2) / .003); else if (u < .17) { kd = 1 - .42 * sm(0, .03, u) * (1 - sm(.06, .15, u)); ky = 1 + (1 - kd) * .4; } if (big && !f.mode && u < .05) ky = 1 - .3 * u / .05; if (tg > 0 && tg < .17) kg = 1 - (f.sit ? .24 : .3) * Math.sin(tg / .17 * PI);
    const kx = 1 / Math.sqrt(ky), kw = 1 + (1 - kg) * .35, dx = Math.sin(f.dir), dz = Math.cos(f.dir), M = this.M.elements, sx = sz * wide * kx, sy = sz * ky, s3 = sz * kx, base = air && u < .06 && !f.mode ? cy * (big ? ky : 1) : cy;
    for (let k = 0; k < 3; k++) { const s = k === 1 ? sy : k ? s3 : sx; let vx = R[k * 4] * s, vy = R[k * 4 + 1] * s, vz = R[k * 4 + 2] * s; if (kd !== 1) { const n = (vx * dx + vz * dz) * (kd - 1); vx += dx * n; vz += dz * n; } M[k * 4] = vx * kw; M[k * 4 + 1] = vy * kg; M[k * 4 + 2] = vz * kw; M[k * 4 + 3] = 0; }
    M[12] = x - M[4] * C; M[13] = gy + base * kg - M[5] * C; M[14] = z - M[6] * C; M[15] = 1;
    // 爬起來：腳踩回站好時的位置（從世界座標換回身體座標），最後和走路的姿勢接在一起
    if (G > 0) { const n = sm(.12, .5, G), cs = Math.cos(yaw), sn = Math.sin(yaw); for (let k = 0; k < 2; k++) { const v = F[k], q0 = r + k * 4, lx = B[q0] * sz, lz = B[q0 + 1] * sz, wx = lx * cs + lz * sn, wz = lz * cs - lx * sn, wy = foot * sz - cy, P = [0, 1, 2].map(j => (R[j * 4] * wx + R[j * 4 + 1] * wy + R[j * 4 + 2] * wz) / sz); v[0] = mix(v[0], P[0], n); v[1] = mix(v[1], P[2], n); v[2] = mix(v[2], P[1] + C - foot, n); v[3] = mix(v[3], cl(c1, -1, 1), n); } }
    for (let k = 0; k < 2; k++) for (let j = 0; j < 4; j++) B[r + k * 4 + j] = mix(B[r + k * 4 + j], F[k][j], w); B[r + 8] *= 1 - w; B[r + 9] *= 1 - w; const in2 = sm(0, .1, p) * w; B[r + 10] = m.kind * 4 + (pair ? 3 + in2 * .98 : 2.5 + in2 * .49); { const v = B[r + 11], br = Math.floor(v / 65536), l = mix(Math.floor(v / 256) % 256, 127.5, w), q = mix(v % 256, 127.5, w); B[r + 11] = br * 65536 + Math.round(l) * 256 + Math.round(q); }
    A[a] = H[0]; A[a + 1] = H[1]; A[a + 2] *= 1 - w; A[a + 3] *= 1 - w; if (!pl) { B[r + 12] = H[2]; B[r + 13] = H[3]; B[r + 14] = shake + (air ? Math.sin(W * .6 * u + o) * .3 : 0); B[r + 15] = air ? (big ? .42 : .26) * Math.sin(PI * cl(p * 1.06 - .06)) : 0; /* 帽子飛離頭頂 */ }
    for (const k of ms) { k.instanceMatrix.array.set(M, c * 16); k.instanceMatrix.needsUpdate = true; }
    // 雨傘跟著身體翻
    if (pl) { const s = this.N.makeRotationY(yaw).setPosition(x, y, z).invert(); g.turn[i - g.n] = new T.Matrix4().multiplyMatrices(this.M, s); }
    // 頭上的星星、被打中的星芒
    const mine = pl && i - g.n === g.me; if (tg > .06 && G < .6 && f.mode !== 'wash') { const v = this.v.set(0, tall - .1, 0).applyMatrix4(this.M), k = sm(.06, .2, tg) * (1 - sm(.35, .6, G)); g.pop.push([v.x, v.y + .2, v.z, k, 1, u * 7 + o, mine]); } else if (!big && u < .2) g.pop.push([x - dx * .2, y + .95, z - dz * .2, u / .2, 2, o, true]);
  }
}
