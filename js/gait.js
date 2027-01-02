// 走路動作。兩部分：
// 1. Gait：決定每個人的兩隻腳踩在地上的哪裡。腳踩下去就固定在那個位置，直到輪到它抬起來，所以不會滑；往前、倒退、側走、轉身、被推開都用同一套規則。
// 2. GAIT_GLSL：在顯示卡上依腳的位置算髖、膝、踝、肩、肘怎麼彎，不用逐人骨架。每個點屬於哪一節由 tools/gait_rig.mjs 打包時寫好。
// 只影響畫面：讀位置、方向和狀態，不改遊戲規則。
import * as T from 'three';
import { laneAt, heightAt, BELT } from './space.js';
import { Fling } from './fling.js';
const TAU = Math.PI * 2, KINDS = 16, SK = 7;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, near = a => a - Math.round(a / TAU) * TAU;
/** 全部可調的數字。單位公尺、秒、弧度 */
export const WALK = {
  slow: .3, perSpeed: .5, fast: .25,   // 一個循環（兩步）走多遠＝slow＋perSpeed×速度；超過 1.2 公尺/秒後每快 1 只多 fast
  least: .9,                           // 再慢也至少每秒這麼多個循環，擠在人群裡就變成小碎步
  side: .44, back: .25, tight: .25,    // 側走、倒退、擠的時候步幅少幾成
  stand: .63,                          // 走路時腳踩在地上的時間比例；越快越少
  reach: .3, limit: .37,               // 腳最遠踩到身體前後多遠；超過 limit 就提早換腳
  lift: .035, liftRun: .05,            // 抬腳高度：基本、每快 1 公尺/秒多多少
  heel: .34, toe: .62,                 // 腳跟先著地時腳尖翹幾弧度、推離時腳跟抬幾弧度
  sway: .02, narrow: .82,              // 重心左右移幾公尺、走路時兩腳比站著時靠近幾成
};
export const GAIT_GLSL = `
attribute vec3 aL; attribute vec4 aM, aF, aG, aB, aH; uniform vec4 uS[${KINDS * SK}];
// aM.zw 前傾和左右晃；aF、aG 左右腳的 x、z、離地、腳掌傾斜；aB 骨盆高低、重心左右、擺手＋4×哪一種人、腳的方向和呼吸；aH 右手要握的位置；路人的 aH 改放嚇到的動作：左手抬起、右手抬起、頭轉幾弧度、聳肩
// 擺手大於 2.4 是彈飛或開傘（js/fling.js）：2.5～2.99 兩手各揮各的，3～3.98 兩手一起動，小數是混進去幾成。這時 aM.xy 是左手、aH.xy 是右手（仰角、往前幾弧度；一起動時是往上、往前幾公尺），aH.w 是帽子飛多高；玩家的左手會去扶傘柄
mat3 gArc(vec3 a, vec3 b) { vec3 k = cross(a, b); float c = dot(a, b), d = 1. / (1. + c); return mat3(c + k.x * k.x * d, k.z + k.x * k.y * d, k.x * k.z * d - k.y, k.x * k.y * d - k.z, c + k.y * k.y * d, k.x + k.y * k.z * d, k.y + k.x * k.z * d, k.y * k.z * d - k.x, c + k.z * k.z * d); }
vec3 gX(vec3 p, float c, float s) { return vec3(p.x, p.y * c + p.z * s, p.z * c - p.y * s); }
vec3 gY(vec3 p, float c, float s) { return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
float gTw, gBr, gSh, gHd, gUp, gM, gW; // 骨盆轉向、呼吸、肩膀轉向、頭轉向、聳肩
/** 軀幹：骨盆和肩膀反向轉，頭保持朝前；重心左右移，頭只跟一點 */
void gBody(inout vec3 p, inout vec3 n, float u) { float a = u < 1. ? mix(gTw, gSh, u) : mix(gSh, gHd, min(u - 1., 1.)), c = cos(a), s = sin(a), y = p.y; p = gY(p, c, s); n = gY(n, c, s); p.y += aB.x + gBr * min(u, 1.) + gUp * (u < 1. ? .05 * smoothstep(.5, 1., u) : mix(.05, -.028, min(u - 1., 1.))); p.z += y * aM.z + gBr * (1. - abs(min(u, 2.) - 1.)); p.x += y * aM.w + aB.y * mix(1., .3, min(u * .5, 1.)); }
/** 兩節的彎曲：端點固定，中間關節往 pole 的方向凸出去 */
vec3 gBend(vec3 a, vec3 b, float l1, float l2, vec3 pole) { vec3 d = b - a; float L = max(length(d), .02); d /= L; float k = max(1., L / (l1 + l2)); l1 *= k; l2 *= k; L = max(L, abs(l1 - l2) + .01); float q = (l1 * l1 - l2 * l2 + L * L) / (2. * L); return a + d * q + normalize(pole - d * dot(pole, d)) * sqrt(max(l1 * l1 - q * q, 0.)); }
void gLeg(inout vec3 p, inout vec3 n, float u, float s, vec4 F, float yaw, vec4 A, vec4 B) {
  vec3 dir = vec3(s * B.x, -sqrt(1. - B.x * B.x), 0.), H = vec3(s * A.x, A.y, 0.), K = H + dir * A.z, J = K + dir * A.w, o = vec3(0., -B.y, F.w < 0. ? B.z : -B.w), h = H, n0 = n, p0 = p; gBody(h, n0, 0.); n0 = n; gBody(p0, n0, 0.);
  float c = cos(F.w), e = sin(F.w), cy = cos(yaw), sy = sin(yaw); vec3 base = vec3(F.x, B.y + F.z, F.y), a = base + gY(o - gX(o, c, e), cy, sy);
  vec3 k = gBend(h, a, A.z, A.w, vec3(s * .1 + sy * .6, 0., 1.)); mat3 R1 = gArc(dir, normalize(k - h)), R2 = gArc(dir, normalize(a - k));
  vec3 p1 = h + R1 * (p - H), p2 = k + R2 * (p - K), q = p - J; float toe = F.w < 0. ? smoothstep(B.z - .015, B.z + .035, q.z) * .8 : 0.; vec3 p3 = base + gY(mix(gX(q - o, c, e) + o, q, toe), cy, sy), n1 = R1 * n, n2 = R2 * n, n3 = gY(gX(n, c, e), cy, sy);
  float w = fract(min(u, 2.999)); if (u < 1.) { p = mix(p0, p1, w); n = mix(n0, n1, w); } else if (u < 2.) { p = mix(p1, p2, w); n = mix(n1, n2, w); } else { p = mix(p2, p3, w); n = mix(n2, n3, w); } }
void gArm(inout vec3 p, inout vec3 n, float u, float s, float gain, vec4 S, vec4 E, vec3 P, bool hand, float up, vec2 A) {
  bool k0 = aB.z >= 48.; vec3 p0 = p, n0 = n, h = S.xyz, e = E.xyz, t = n, p1, p2, n1, n2; gBody(p0, n0, 1.); gBody(h, t, 1.);
  if (hand) { vec3 a = E.xyz - S.xyz, b = P - E.xyz; float l1 = length(a), l2 = length(b); vec3 g = aH.xyz, k = gBend(h, g, l1, l2, vec3(-.55, -1., -.35)); mat3 R1 = gArc(a / l1, normalize(k - h)), R2 = gArc(b / l2, normalize(g - k)); p1 = h + R1 * (p - S.xyz); p2 = k + R2 * (p - E.xyz); n1 = R1 * n; n2 = R2 * n; }
  else { float run = clamp(gain - 1., 0., 1.), g = min(gain, 1.) * S.w, a = clamp((aG.y - aF.y) * s * (.85 + run * .5), -.75, .75) * g - aM.z * .5 * S.w, b = S.w * (.1 + run * 1.15 + max(a, 0.) * .7), in1 = -s * (.1 * (1. - min(gain, 1.)) + run * .06) * S.w, c = cos(a), d = sin(a), c2 = cos(a + b), d2 = sin(a + b), cz = cos(in1), sz = sin(in1), tw = gSh, cy = cos(tw), sy = sin(tw);
    mat2 Z = mat2(cz, sz, -sz, cz); vec3 q = p - S.xyz, r = E.xyz - S.xyz, m = p - E.xyz; q.xy = Z * q.xy; r.xy = Z * r.xy; m.xy = Z * m.xy; n1 = n; n1.xy = Z * n1.xy; n2 = gY(gX(n1, c2, d2), cy, sy); n1 = gY(gX(n1, c, d), cy, sy); p1 = h + gY(gX(q, c, d), cy, sy); p2 = h + gY(gX(r, c, d) + gX(m, c2, d2), cy, sy);
    if (up > .004 || gM > .5) { /* 嚇到時抬手：空手縮到胸前；手上拿東西的只往上提，兩手一樣多，東西才不會脫手 */ vec3 v = P - E.xyz, t = E.xyz - S.xyz; float l1 = length(t), l2 = length(v); v.xy = Z * v.xy; t.xy = Z * t.xy; vec3 w0 = h + gY(gX(t, c, d) + gX(v, c2, d2), cy, sy), w1 = S.w > .8 ? h + gY(vec3(-s * .055, -.05, .2), cy, sy) : w0 + (S.w > .4 ? vec3(0., .11, .05) : vec3(-s * .01, .075, .005)), g2 = gM > 1.5 ? (k0 ? aH.xyz + vec3(.05, -.045, -.06) : w0 + vec3(0., A)) : gM > .5 ? h + vec3(s * cos(A.x) * cos(A.y), sin(A.x), cos(A.x) * sin(A.y)) * (l1 + l2) * .93 : mix(w0, w1, up), k = gBend(h, g2, l1, l2, vec3(s * .75, -1., -.35)); mat3 R1 = gArc((E.xyz - S.xyz) / l1, normalize(k - h)), R2 = gArc((P - E.xyz) / l2, normalize(g2 - k)); float q2 = gM > .5 ? gW : smoothstep(0., .22, up); p1 = mix(p1, h + R1 * (p - S.xyz), q2); p2 = mix(p2, k + R2 * (p - E.xyz), q2); n1 = mix(n1, R1 * n, q2); n2 = mix(n2, R2 * n, q2); } }
  if (u < 1.) { p = mix(p0, p1, u); n = mix(n0, n1, u); } else { float w = min(u - 1., 1.); p = mix(p1, p2, w); n = mix(n1, n2, w); } }
void gait(inout vec3 p, inout vec3 n) {
  int k = int(floor(aB.z / 4. + .001)) * ${SK}; float gain = mod(aB.z, 4.), a = aL.x, u = aL.y, w = aB.w, yR = mod(w, 256.), yL = mod(floor(w / 256.), 256.), br = floor(w / 65536.); gTw = clamp((aG.y - aF.y) * .28, -.16, .16); gBr = (br / 255. - .5) * .012; gM = gain > 2.995 ? 2. : gain > 2.4 ? 1. : 0.; gW = gM > 1.5 ? (gain - 3.) / .98 : (gain - 2.5) / .49; if (gM > .5) gain = 0.; bool me = k >= ${12 * SK}; gHd = me ? 0. : aH.z; gUp = me || gM > .5 ? 0. : aH.w; if (gM > .5 && !me && abs(aL.z - 4.) < .5) p.y += aH.w; gSh = -gTw * 1.15 + gHd * .28; yL = (yL / 255. - .5) * 2.; yR = (yR / 255. - .5) * 2.;
  if (a > .5 && a < 3.5) { float b = a - 2.; vec4 A = uS[k], B = uS[k + 1]; if (b > .98) gLeg(p, n, u, 1., aF, yL, A, B); else if (b < -.98) gLeg(p, n, u, -1., aG, yR, A, B); else { vec3 q = p, m = n; gLeg(p, n, u, 1., aF, yL, A, B); gLeg(q, m, u, -1., aG, yR, A, B); p = mix(q, p, b * .5 + .5); n = mix(m, n, b * .5 + .5); } }
  else if (a > 3.5) gArm(p, n, u, 1., gain, uS[k + 2], uS[k + 3], vec3(uS[k + 3].w, uS[k + 5].w, uS[k + 6].w), false, me ? 0. : aH.x, aM.xy);
  else if (a < -.5) gArm(p, n, u, -1., gain, uS[k + 4], uS[k + 5], uS[k + 6].xyz, me && aH.w > .5, me ? 0. : aH.y, aH.xy);
  else gBody(p, n, u); }
`;
// 每個人記住的東西：位置、速度、步伐進度、兩隻腳
const X = 0, Z = 1, VX = 2, VZ = 3, PH = 4, ST = 5, ACT = 6, RUN = 7, BOB = 8, SWAY = 9, TIGHT = 10, FR = 11, FOOT = 12, FN = 8, N = FOOT + FN * 2; // 腳：x、z、方向、起點 x、z、方向、抬起進度（-1 是踩著）、傾斜
// 嚇到的動作，每人一份：時間、程度、方向 x、z，以及目前畫出來的量（一直追著目標，所以中途再嚇一次也不會跳）
const T0 = 0, AMP = 1, DX = 2, DZ = 3, FL = 4, LOOK = 5, HL = 6, HR = 7, TIP = 8, DIP = 9, LEG = 10, SHOW = 11, LX = 12, LZ = 13, RN = 14, MARKS = 10, ALL = 56;
const GW = 96, GH = 128, GX0 = -20, GZ0 = -100; // 每平方公尺有幾個人
export class Gait {
  constructor(info) { this.air = new Fling(this); this.brace = new Float32Array(8); this.turn = []; this.tall = Array.from({ length: KINDS }, (_, k) => info[k < 12 ? 'c' + k : 'p' + (k - 12)].h); this.uS = { value: Array.from({ length: KINDS * SK }, () => new T.Vector4()) }; this.sk = []; this.grid = new Uint8Array(GW * GH); this.E = new Float32Array(46); this.used = new Set(); for (let k = 0; k < KINDS; k++) { const s = info[k < 12 ? 'c' + k : 'p' + (k - 12)].sk; this.sk.push(s); s.forEach((v, j) => this.uS.value[k * SK + j].fromArray(v)); } }
  /** 接到材質上：取代原本的頂點計算 */
  patch(s) { s.uniforms.uS = this.uS; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GAIT_GLSL).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 gP = position; gait(gP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = gP;'); }
  /** 幫一批同種的人準備每人一份的資料；key 是 c0～c11 或 p0～p3 */
  wear(m, key) { const pl = key[0] === 'p', b = new T.InstancedInterleavedBuffer(new Float32Array(m.instanceMatrix.count * 16), 16).setUsage(T.DynamicDrawUsage), G = m.geometry; for (const [n, o] of [['aF', 0], ['aG', 4], ['aB', 8], ['aH', 12]]) G.setAttribute(n, new T.InterleavedBufferAttribute(b, 4, o)); m.gait = b; m.kind = +key.slice(1) + (pl ? 12 : 0); }
  start(m, n) { this.n = n; this.air.start(m); this.fly = this.air.fly; this.brace.fill(0); this.turn.length = 0; this.clock = 0; this.R = new Float32Array(m * RN); this.live = new Uint8Array(m); this.pop = []; if (this.mark) this.mark.count = 0; this.S = new Float32Array(m * N); this.hab = new Float32Array(m * 3); this.slot = Array(m - n).fill(null); this.frame = 1; for (let i = 0; i < m; i++) { this.S[i * N + PH] = Math.random(); this.S[i * N + FR] = -9; this.hab.set([.93 + Math.random() * .14, .75 + Math.random() * .4, Math.random()], i * 3); } }
  begin(view, dt, now) { this.v = view; this.dt = dt; this.now = now; this.pop.length = 0; if (this.air.L.size) this.air.tick(dt); this.turn.length = 0; for (let k = 0; k < 46; k++) this.E[k] = 1 - Math.exp(-dt * k); /* 每秒追上目標的快慢 */ this.frame++; this.slot.fill(null); this.used.clear(); const { b } = view, g = this.grid.fill(0); for (let i = 0; i < b.m; i++) { const u = b.x[i] - GX0 | 0, v = b.z[i] - GZ0 | 0; if (u >= 0 && v >= 0 && u < GW && v < GH) g[v * GW + u]++; } }
  /** 第 i 個人（路人、玩家都可以）彈飛，參數看 js/fling.js 的 add() */
  fling(i, o) { this.air.add(i, o); this.live[i] = 0; }
  /** 第 i 個路人嚇到：a 是程度 0～1（0.55 以上是大動作），(x, z) 是撞過來的方向（世界座標，從來源指向他）。呼叫一次就好，之後自己播完 */
  startle(i, a, x, z) {
    if (!(i >= 0 && i < this.n) || !(a > 0) || this.fly[i]) return; const R = this.R, o = i * RN, l = Math.hypot(x, z) || 1, on = this.live[i], t = on ? R[o + T0] : 9; a = Math.min(1, a) * (.88 + this.hab[i * 3 + 2] * .24);
    if (on && t < .3 && a <= R[o + AMP] + .15) return; // 同一下連續碰到，只算一次
    if (on && t < 1.1 && a < R[o + AMP] + .15) a *= .7; // 剛嚇過，第二次反應小一點
    if (!on) R.fill(0, o, o + RN); R[o + T0] = -((i * 7919) % 97) / 97 * .05; R[o + AMP] = Math.min(1, a); R[o + DX] = x / l; R[o + DZ] = z / l; R[o + LEG] = -1; this.live[i] = 1;
  }
  /** 推進嚇到的動作，回傳身體要多傾斜多少（給 crowd_view 加進前傾和左右晃） */
  react(i, yaw) {
    const o = i * RN, R = this.R, dt = this.dt, t = R[o + T0] += dt, a = R[o + AMP], h = this.hab[i * 3 + 2], big = cl((a - .5) / .15), cs = Math.cos(yaw), sn = Math.sin(yaw), fx = R[o + DX] * cs - R[o + DZ] * sn, fz = R[o + DX] * sn + R[o + DZ] * cs, rate = 1 - Math.exp(-dt * (t > 0 && t < .1 + .16 * big ? 30 : 7 - 2.6 * big)), out = this.tilt ??= [0, 0]; if (t > 3 || this.frame - this.S[i * N + FR] > 2) { /* 播完了，或剛才不在畫面上 */ this.live[i] = 0; out[0] = out[1] = 0; return out; }
    const to = (k, v, up, down) => { const q = R[o + k]; R[o + k] = q + (v - q) * (1 - Math.exp(-dt * (Math.abs(v) > Math.abs(q) ? up : down))); }, end = .34 + .42 * big + h * .12, now = t > 0 && t < .1 + .16 * big, pow = .55 + .45 * a;
    to(FL, now ? pow : 0, 34, 7 - 2.6 * big); // 縮起來：很快，放鬆很慢
    const side = h < .5 ? 0 : 1, hi = t > 0 && t < .14 + .3 * big; to(HL, hi ? (big ? .8 + .2 * a : side ? .12 : .3 + .3 * a) : 0, 26 - side * 5 * big, 5.5 - 1.5 * big); to(HR, hi ? (big ? .8 + .2 * a : side ? .3 + .3 * a : .12) : 0, 21 + side * 5 * big, 5.5 - 1.5 * big);
    const t1 = .05 + .24 * big, back = Math.atan2(-fx, -fz); to(LOOK, t > t1 && t < end + .25 * big ? cl(back, -1.1, 1.1) * (.75 + h * .25) : 0, 13, 5); // 回頭看是誰
    to(TIP, big && t > 0 && t < .12 ? a : 0, 30, 20); to(DIP, big && t > .14 && t < .34 ? a : 0, 16, 7); R[o + SHOW] = big ? cl(t / .07) * cl((.5 - t) / .16) : 0;
    const f = now ? pow * (.11 + .1 * big) : 0, lx = R[o + LX] += (R[o + DX] * f - R[o + LX]) * rate, lz = R[o + LZ] += (R[o + DZ] * f - R[o + LZ]) * rate, sh = big * Math.sin(Math.max(0, t) * 40) * Math.exp(-Math.max(0, t) * 11) * .035; out[0] = lx * sn + lz * cs; out[1] = lx * cs - lz * sn + sh; return out;
  }
  /** 第 i 個人畫在 m 的第 c 格。位置、方向是這一幀畫出來的；size 是身高倍率，tall 是上下壓扁的倍率 */
  put(i, m, c, x, y, z, yaw, size, ar, lean, roll, tall = size) {
    const S = this.S, E = this.E, o = i * N, dt = this.dt, W = WALK, sk = this.sk[m.kind], a4 = sk[0], b4 = sk[1], hx = a4[0], hy = a4[1], l1 = a4[2], l2 = a4[3], ah = b4[1], ball = b4[2], heel = b4[3], cs = Math.cos(yaw), sn = Math.sin(yaw), p = i >= this.n ? this.v.b.P[i - this.n] : null, h0 = this.hab[i * 3], wide = hx + .05 * (l1 + l2), slope = ar > 3;
    let dx = x - S[o + X], dz = z - S[o + Z], lane = slope ? laneAt(x, z, ar) : null; const belt = lane ? -lane.dir * BELT * dt : 0; dz -= belt; if (belt) for (let k = 0; k < 2; k++) { S[o + FOOT + k * FN + 1] += belt; S[o + FOOT + k * FN + 4] += belt; } // 手扶梯載著人走，腳跟著踏板
    const fresh = this.frame - S[o + FR] > 2 || dx * dx + dz * dz > .6; S[o + X] = x; S[o + Z] = z; S[o + FR] = this.frame;
    if (fresh) { const sp = this.v.b.sp[i], s = lane ? 0 : sp; S[o + VX] = sn * s; S[o + VZ] = cs * s; S[o + ACT] = cl(s / .8); S[o + RUN] = cl((s - 1.4) / 2); S[o + ST] = W.stand; S[o + BOB] = -.02; S[o + SWAY] = S[o + TIGHT] = 0; } else if (dt > 0) { const e = E[11]; S[o + VX] += (dx / dt - S[o + VX]) * e; S[o + VZ] += (dz / dt - S[o + VZ]) * e; }
    const vx = S[o + VX], vz = S[o + VZ], sp = Math.sqrt(vx * vx + vz * vz), on = sp > (S[o + ACT] > .2 ? .07 : .13), fw = sp > .01 ? (vx * sn + vz * cs) / sp : 1, lat = Math.sqrt(Math.max(0, 1 - fw * fw)), push = p && (p.hard || p.press) && !p.dash, run = cl((sp - 1.4) / 2);
    const u = x - GX0 | 0, v = z - GZ0 | 0, g = this.grid, q = v * GW + u, qx = x - GX0 - u > .5 ? 1 : -1, qz = z - GZ0 - v > .5 ? GW : -GW, rho = ((g[q] || 0) + (g[q + qx] || 0) + (g[q + qz] || 0) + (g[q + qx + qz] || 0)) / 4;
    S[o + TIGHT] += (cl((rho - 1.3) / 1.6) * (1 - run) - S[o + TIGHT]) * (fresh ? 1 : E[3]); const tight = S[o + TIGHT];
    S[o + ACT] += (cl(sp / .8) * (on ? 1 : 0) - S[o + ACT]) * E[on ? 9 : 6]; S[o + RUN] += (run - S[o + RUN]) * E[9]; const act = S[o + ACT], rn = S[o + RUN];
    // 步頻、踩地比例
    const len = (sp < 1.2 ? W.slow + W.perSpeed * sp : W.slow + W.perSpeed * 1.2 + W.fast * (sp - 1.2)) * (1 - W.side * lat - (fw < 0 ? -fw * W.back : 0)) * (1 - W.tight * tight) * h0 * size; let f = on ? Math.max(W.least, sp / len) : 0; S[o + ST] += (cl(W.stand + .05 * tight - .1 * Math.max(0, sp - 1), .32, .68) - S[o + ST]) * (fresh ? 1 : E[10]); const st = S[o + ST];
    // 站定時腳應該在的位置（相對身體）。往前頂時一前一後；走路時兩腳靠近一點
    const nar = wide * size * (1 - (1 - W.narrow) * act * (1 - lat)) * (1 + .45 * lat * act), br = p ? this.brace[i - this.n] : 0, sg = Math.max(push ? .09 : 0, br * .13), rx = this.live[i] ? i * RN : -1, rt = rx < 0 ? 9 : this.R[rx + T0], jump = rx >= 0 && this.R[rx + AMP] > .55 && rt > .06 && rt < .85; let base = lean * .1, leg = -1, lx0 = 0, lz0 = 0;
    if (jump && !on) { /* 嚇一大跳：下一隻要抬的腳往外踩一小步穩住，之後再收回來 */ const R = this.R; if (R[rx + LEG] < 0) { const t = S[o + PH] % 1; R[rx + LEG] = t < S[o + ST] && t >= (t + .5) % 1 ? 0 : 1; } leg = R[rx + LEG]; const a = R[rx + DX] * cs - R[rx + DZ] * sn, d = .13 * R[rx + AMP]; lx0 = a * (a > 0 === (leg === 0) ? 1 : .25) * d; lz0 = (R[rx + DX] * sn + R[rx + DZ] * cs) * d; base = 0; }
    const nx = k => (k ? -nar : nar) + (k === leg ? lx0 : 0), nz = k => (k ? -sg * 1.3 : sg) + base + (k === leg ? lz0 : 0);
    const F = o + FOOT, off = k => { const w = F + k * FN, a = S[w] - x - cs * nx(k) - sn * nz(k), b = S[w + 1] - z + sn * nx(k) - cs * nz(k); return Math.sqrt(a * a + b * b); };
    if (fresh) for (let k = 0; k < 2; k++) { const w = F + k * FN, t = (S[o + PH] + k * .5) % 1, D = on ? sp / f : 0, d = t < st ? st / 2 - t : 0, e = on ? D * d / (sp || 1) : 0; S[w] = S[w + 3] = x + cs * nx(k) + sn * nz(k) + vx * e; S[w + 1] = S[w + 4] = z - sn * nx(k) + cs * nz(k) + vz * e; S[w + 2] = S[w + 5] = yaw; S[w + 6] = -1; S[w + 7] = 0; }
    const a0 = S[F + 6] >= 0, a1 = S[F + FN + 6] >= 0; let d0 = a0 ? 0 : off(0), d1 = a1 ? 0 : off(1), must = false;
    if (!on) { const t0 = Math.abs(near(S[F + 2] - yaw)), t1 = Math.abs(near(S[F + FN + 2] - yaw)); must = a0 || a1 || d0 > .085 || d1 > .085 || t0 > .5 || t1 > .5; if (must) f = jump ? 2.3 : 1.35; if (push) f = 1.5; }
    if (d0 > W.limit || d1 > W.limit) { if (a0 || a1) f *= 1.8; else { const k = d0 > d1 ? 0 : 1, t = (S[o + PH] + k * .5) % 1; if (t < st) S[o + PH] += st - t; f = Math.max(f, 1.6); } } // 腳落後太多：馬上換這隻腳
    let ph = S[o + PH], dp = f * dt; if (!on && !push && !must || !dt) { /* 停下來：停在兩腳都踩著、下一步正要抬起的地方，再起步才不會頓 */ for (let k = 0; k < 2; k++) { const t = (ph + k * .5) % 1; dp = t < st ? Math.min(.9 * dt, Math.max(0, st - .004 - t)) : 0; if (t > .5 - .02 && t < st) break; } if (a0 || a1) dp = .9 * dt; } ph = S[o + PH] = (ph + dp) % 1;
    const tl = f > 0 ? Math.min(1 / f, 1.2) : 0, st2 = Math.min(tl * st * .5, W.reach * size / (sp || 1)), B = m.gait.array, r = c * 16; let hip = 9, sw = 0, yaws = 0;
    for (let k = 0; k < 2; k++) {
      const w = F + k * FN, t = (ph + k * .5) % 1; let s = S[w + 6];
      if (t >= st && s < 0 && dp > 0) { s = 0; S[w + 3] = S[w]; S[w + 4] = S[w + 1]; S[w + 5] = S[w + 2]; }
      const land = s >= 0 && t < st; if (s >= 0) { s = land ? 1 : Math.max(s, (t - st) / (1 - st)); const e = s * s * (3 - 2 * s), rest = (1 - s) * (1 - st) * tl + (on ? st2 : 0), ax = x + cs * nx(k) + sn * nz(k) + vx * rest, az = z - sn * nx(k) + cs * nz(k) + vz * rest; S[w] = S[w + 3] + (ax - S[w + 3]) * e; S[w + 1] = S[w + 4] + (az - S[w + 4]) * e; S[w + 2] = S[w + 5] + near(yaw - S[w + 5]) * e; if (land) s = -1; } S[w + 6] = s;
      // 腳掌：腳跟先著地 → 放平 → 腳跟抬起、腳尖推離 → 收腳、腳尖翹起
      const P = (W.toe + .25 * rn) * act * (1 - .45 * tight) * (fw > 0 ? .35 + .65 * fw : .35), H = W.heel * act * fw * (1 - .75 * rn) * (1 - .6 * tight) * cl(sp / .9), a = t / st; let pit, up = 0; if (s < 0) { const a2 = cl((a - .58) / .42); pit = (a < .2 ? H * (1 - a / .2) : 0) - P * a2 * a2 * (1.6 - .6 * a2); } else { const e = cl(s / .62), e2 = cl((s - .45) / .5); pit = -P * (1 - e * e * (3 - 2 * e)) - .5 * P * Math.sin(Math.min(1, s * 2.4) * Math.PI) * (.5 + rn) + H * e2 * e2 * (3 - 2 * e2); up = (W.lift + W.liftRun * Math.min(sp, 4) * (1 - .5 * tight)) * (1 - .35 * lat) * 6.75 * s * (1 - s) * (1 - s); if (rn > 0) up *= 1 + .25 * rn; }
      const ft = S[w + 7] += (pit - S[w + 7]) * (fresh ? 1 : E[45]), a3 = (S[w] - x) / size, b3 = (S[w + 1] - z) / size, lx = a3 * cs - b3 * sn, lz = a3 * sn + b3 * cs, ly = up / size + (slope ? cl(heightAt(S[w], S[w + 1], ar) - y, -.2, .2) : 0), e = r + k * 4; B[e] = lx; B[e + 1] = lz; B[e + 2] = ly; B[e + 3] = rx < 0 || s >= 0 ? ft : ft - this.R[rx + TIP] * .55; yaws = yaws * 256 + Math.round((cl(near(S[w + 2] - yaw), -1, 1) / 2 + .5) * 255);
      // 骨盆最高能到哪裡，膝蓋才不會拉直過頭：踩著的腳和快要落地的腳都算
      const h2 = cl((s - .25) / .7), hold = s < 0 ? 1 : h2 * h2 * (3 - 2 * h2), foot = ah + ly + (ft < 0 ? -Math.sin(ft) * ball : Math.sin(ft) * heel), q1 = lx - (k ? -hx : hx) - hy * roll, q2 = lz - hy * lean + (ft < 0 ? (1 - Math.cos(ft)) * ball + Math.sin(-ft) * ah * .9 : 0), R = (l1 + l2) * (1.015 - .06 * rn), top = foot + Math.sqrt(Math.max(.02, R * R - q1 * q1 - q2 * q2)) - hy; hip = Math.min(hip, top + (1 - hold) * (.12 + .13 * rn)); if (s < 0) sw += k ? -1 : 1; }
    const idle = 1 - act, tm = this.now, hb = this.hab[i * 3 + 2], bob = cl(hip > 5 ? 0 : hip, lean < .2 && !br ? -.17 + .1 * rn : -.17, .03) - .006 - (p?.hard ? .05 : p?.press ? .03 : p?.dash ? .03 : 0) - br * .1; S[o + BOB] += (Math.min(bob, .012 + .03 * rn) - S[o + BOB]) * (fresh ? 1 : E[15]); S[o + SWAY] += (sw * W.sway * (act > .05 ? 1 - .6 * rn : 0) * (1 + .5 * tight) + idle * Math.sin(tm * (.38 + hb * .25) + hb * 40) * .018 - S[o + SWAY]) * (fresh ? 1 : E[7]);
    const arm = Math.max(.0, act * this.hab[i * 3 + 1] * (1 - .8 * tight)) * (1 - rn) + rn * 1.95; B[r + 8] = S[o + BOB] + (rx < 0 ? 0 : this.R[rx + TIP] * .046 - this.R[rx + DIP] * .034); B[r + 9] = S[o + SWAY]; B[r + 10] = m.kind * 4 + (br > .01 ? 3 + br * .98 : cl(arm, 0, 2)); B[r + 11] = yaws + Math.round((Math.sin(tm * (1.5 + hb * .7) + hb * 90) * .5 + .5) * 255) * 65536; this.used.add(m);
    if (!p) { const R = this.R; if (rx < 0) B[r + 12] = B[r + 13] = B[r + 14] = B[r + 15] = 0; else { let a = R[rx + HL], b = R[rx + HR]; if (sk[2][3] < .4 && sk[4][3] < .4) a = b = Math.max(a, b); /* 兩手都拿著東西就一起動 */ B[r + 12] = a; B[r + 13] = b; B[r + 14] = R[rx + LOOK]; B[r + 15] = R[rx + FL]; if (R[rx + SHOW] > 0) this.pop.push([x + sn * lean * hy, y + (this.tall[m.kind] + .1) * size, z + cs * lean * hy, R[rx + SHOW]]); } }
    if (p) this.slot[i - this.n] = { B, r, x, y, z, cs, sn, size, tall };
  }
  /** 右手去握雨傘：直接看雨傘畫在哪裡，雨傘怎麼畫都跟得上 */
  hands(umb, eye, me) { this.#marks(eye, me); const M = umb.instanceMatrix.array; this.slot.forEach((s, j) => { if (!s) return; const o = j * 16, r = s.r + 12, a = M[o + 12] - s.x, b = M[o + 13] - s.y, c = M[o + 14] - s.z, on = umb.visible && M[o] * M[o] + M[o + 2] * M[o + 2] > .01; s.B[r] = (a * s.cs - c * s.sn) / s.size; s.B[r + 1] = b / s.tall; s.B[r + 2] = (a * s.sn + c * s.cs) / s.size; s.B[r + 3] = on ? 1 : 0; if (s.free) { s.B[r] = s.free[0]; s.B[r + 1] = s.free[1]; s.B[r + 3] = 0; } /* 沒拿傘：右手跟道具的姿勢 */ }); for (const m of this.used) { m.gait.clearUpdateRanges(); m.gait.addUpdateRange(0, Math.max(1, m.count) * 16); m.gait.needsUpdate = true; } }
  /** 大嚇一跳時頭上冒三道短線。整批一次畫完，最多 MARKS 個；彈飛的星星和星芒也畫在同一批；太遠、或擋在鏡頭和自己中間的不畫 */
  marks() {
    const G = new T.PlaneGeometry(.5, .3), n = ALL; this.aJ = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage); G.setAttribute('aJ', this.aJ); this.aK = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); G.setAttribute('aK', this.aK);
    const m = this.mark = new T.InstancedMesh(G, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aK; attribute vec2 aJ; varying vec2 u, j; varying float k; void main(){ j = aJ; u = position.xy * (aJ.x > 1.5 ? vec2(2.4, 4.) : aJ.x > .5 ? vec2(1.5, 1.2) : vec2(1.)); k = aK.w; vec4 q = viewMatrix * vec4(aK.xyz, 1.); if (aJ.x > 1.5) q.xyz *= 1. - .5 / max(1., -q.z); q.xy += u + (aJ.x > .5 ? vec2(0.) : vec2(0., .13)); gl_Position = projectionMatrix * q; }', fragmentShader: `varying vec2 u, j; varying float k;
float star(vec2 p, float r, float n, float m) { float a = atan(p.x, p.y), s = 3.14159 / n, b = abs(mod(a + s, 2. * s) - s); vec2 q = length(p) * vec2(cos(b), sin(b)), A = vec2(r, 0.), B = r * m * vec2(cos(s), sin(s)), e = B - A; return dot(q - A, normalize(vec2(e.y, -e.x))); }
float cap(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
void main() { float v = fwidth(u.y) + .0005;
  if (j.x > .5) { float d = 9., o, f; vec3 c = vec3(1., .72, .06); // 1 三顆星星繞著頭轉；2 被打中的星芒
    if (j.x < 1.5) { for (int i = 0; i < 3; i++) { float a = j.y + float(i) * 2.0944; d = min(d, star(u - vec2(cos(a) * .25, sin(a) * .07), .085 * (1. - .22 * sin(a)) * k, 5., .5)); } f = .016 * k; }
    else { float g = k < .35 ? smoothstep(0., .35, k) : 1. - smoothstep(.55, 1., k); float a = j.y, C = cos(a), S = sin(a); vec2 q = mat2(C, S, -S, C) * u; d = star(q, .3 * g, 8., .5); f = .022 * g; c = mix(c, vec3(1.), 1. - smoothstep(-v, v, star(q, .18 * g, 8., .5))); }
    o = 1. - smoothstep(-v, v, d - f); if (o < .01 || k < .02) discard; gl_FragColor = vec4(mix(c, vec3(.03, .045, .12), smoothstep(-v, v, d)), o);
#include <colorspace_fragment>
    return; }
  float d = 9., s = .035 + .075 * k; for (int i = -1; i < 2; i++) { float a = float(i) * .72; vec2 v = vec2(sin(a), cos(a)); d = min(d, cap(u - vec2(0., -.13), v * .12, v * (.12 + s))); } float w = fwidth(u.y) + .0005, r = .019 * k, o = 1. - smoothstep(r - w, r + w, d); if (o < .01) discard; gl_FragColor = vec4(mix(vec3(.03, .045, .12), vec3(1., .72, .06), 1. - smoothstep(r * .58 - w, r * .58 + w, d)), o);
#include <colorspace_fragment>
}` }), n); m.count = 0; m.frustumCulled = false; m.renderOrder = 4; return m;
  }
  #marks(eye, me) { const m = this.mark; if (!m) return; let c = 0, c0 = 0; if (eye && this.pop.length) { const S = this.S, o = (this.n + (me || 0)) * N, ax = S[o + X] - eye.x, az = S[o + Z] - eye.z, L = Math.hypot(ax, az) || 1; for (const q of this.pop) { const x = q[0] - eye.x, z = q[2] - eye.z, f = (x * ax + z * az) / L; if (f < 1.2 || x * x + z * z > 144 || !q[6] && f < L + .3 && Math.abs(x * az - z * ax) / L < .55) continue; if (c === ALL) break; if (!q[4] && c0++ >= MARKS) continue; this.aJ.setXY(c, q[4] || 0, q[5] || 0); this.aK.setXYZW(c++, q[0], q[1], q[2], q[3]); } } m.count = c; m.visible = c > 0; if (c) this.aK.needsUpdate = this.aJ.needsUpdate = true; }
}
