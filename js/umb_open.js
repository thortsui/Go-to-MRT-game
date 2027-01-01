// 開傘：細長的傘「啪」一下撐成盾牌，再收回去；同時放一圈衝擊環和速度線。只管畫面。
// 傘面是一份模型，張開多少在顯示卡上算；特效的形狀用算的，沒有貼圖。沒有人開傘時兩批都不畫。
import * as T from 'three';
import { COLORS } from './config.js';
import { GRIP } from './rod.js';
const cl = v => v < 0 ? 0 : v > 1 ? 1 : v, sm = t => (t = cl(t)) * t * (3 - 2 * t);
/** 可調的數字。單位公尺、秒 */
export const OPEN = { r: .8, pop: .15, shut: .22, sec: .8, over: .13, push: .12, ring: 2.3, fx: .42 };
const APEX = .8, CAP = 1.05, INK = 'vec3(.0065, .012, .033)'; // 傘頂離握把多遠、傘面弧度、外框深藍
/** 傘面：八片，aU 是 [離傘頂幾成, 第幾片, 片內左右 0～1]；傘桿和握把的 aU.x 是 -1，直接用 position */
function canopy() {
  const P = [], U = [], S = 8, K = 6, tri = []; for (let w = 0; w < 8; w++) for (let a = 0; a < S; a++) for (let b = 0; b < K; b++) { const v = (i, j) => [(a + i) / S, w, (b + j) / K]; tri.push(v(0, 0), v(1, 0), v(1, 1), v(0, 0), v(1, 1), v(0, 1)); } for (const t of tri) { P.push(0, 0, 0); U.push(...t); }
  const tube = L => { const n = 7; for (let k = 0; k < L.length - 1; k++) for (let i = 0; i < n; i++) { const p = (e, j) => { const [y, z, r, a = 0] = L[e], b = j / n * 6.2832, c = Math.cos(b) * r, d = Math.sin(b) * r; return [c, y + d * Math.cos(a), z + d * Math.sin(a)]; }; for (const q of [p(k, i), p(k, i + 1), p(k + 1, i + 1), p(k, i), p(k + 1, i + 1), p(k + 1, i)]) { P.push(...q); U.push(-1, 0, 0); } } };
  tube([[0, -.03, .017], [0, APEX + .02, .017], [0, APEX + .09, .008]]); tube(Array.from({ length: 9 }, (_, k) => { const a = k / 8 * 3.1; return [-.06 * (1 - Math.cos(a)), -.03 - .06 * Math.sin(a), .024, a]; }));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new T.Float32BufferAttribute(U, 3)); return g;
}
export class OpenUmb {
  constructor(root) {
    this.t = new Float32Array(8).fill(-1); this.sec = new Float32Array(8); this.o = new Float32Array(8); this.w = new Float32Array(8).fill(1); this.on = 0; this.fx = []; const G = canopy(); this.aO = new T.InstancedBufferAttribute(new Float32Array(8), 1).setUsage(T.DynamicDrawUsage); G.setAttribute('aO', this.aO);
    this.m = new T.InstancedMesh(G, new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: `attribute vec3 aU; attribute float aO; varying vec3 u, c; void main() { u = aU; c = instanceColor; vec3 p = position;
if (aU.x >= 0.) { float s = aU.x, f = 4. * aU.z * (1. - aU.z), R = ${(OPEN.r / Math.sin(CAP)).toFixed(4)}, a = s * ${CAP}, r = R * sin(a), d = R * (1. - cos(a)), t = 1.5 * (1. - aO), C = cos(t), S = sin(t), q = r * C - d * S; q = max(q, .018 + .05 * s * (1.3 - s)) * (1. - f * mix(.35, .09 * s * s, clamp(aO, 0., 1.))); float b = (aU.y + aU.z) * .785398 + .3927; p = vec3(cos(b) * q, sin(b) * q, ${APEX} - d * C - r * S - .05 * f * s * (1. - s) * aO); }
gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(p, 1.); }`, fragmentShader: `varying vec3 u, c; void main() { vec3 k; if (u.x < 0.) k = ${INK} * 1.6; else { float w = fwidth(u.x) + .001, e = min(u.z, 1. - u.z), v = fwidth(u.z) + .001; bool two = mod(floor(u.y + .5), 2.) > .5; k = two ? c * .52 : c; k *= 1. - .1 * (1. - u.x); if (!gl_FrontFacing) k *= .8; /* 裡面暗一階 */ float line = smoothstep(.95 - w, .95 + w, u.x); line = max(line, 1. - smoothstep(.012 / max(u.x, .15) - v, .012 / max(u.x, .15) + v, e)); k = mix(k, ${INK}, line); } gl_FragColor = vec4(k, 1.);
#include <colorspace_fragment>
}` }), 8); const c = new T.Color(); COLORS.forEach((v, i) => this.m.setColorAt(i, c.set(v)));
    const Q = new T.PlaneGeometry(2, 2), n = 16; this.aF = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage); Q.setAttribute('aF', this.aF);
    /* 衝擊環：外緣清楚、往內平滑淡掉；速度線：一道一道往外噴。中間一定是空的，不會蓋住玩家 */
    this.f = new T.InstancedMesh(Q, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute vec2 aF; varying vec2 u, f; varying vec3 c; void main() { u = position.xy; f = aF; c = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u, f; varying vec3 c; void main() { float r = length(u), w = fwidth(r) + .002, t = f.x, e = 1. - pow(1. - t, 3.), R = mix(.34, .8, e), h = mix(.17, .012, e), ring = smoothstep(R - h - w, R - h * .3, r) * (1. - smoothstep(R - w, R + w, r));
float n = 14., a = fract(atan(u.y, u.x) / 6.28318 + .5 + f.y / n) * n, id = floor(a), x = (fract(a) - .5) / n * 6.28318 * r, k = fract(sin(id * 12.99 + f.y * 7.) * 437.5), r0 = mix(.38, .78 + .1 * k, e), r1 = min(.985, r0 + mix(.06, .26, sin(min(t * 1.15, 1.) * 3.14159)) * (.6 + .5 * k)), y = (r - r0) / (r1 - r0), q = .02 * (1. - t) * sin(clamp(y, 0., 1.) * 3.14159), v = fwidth(x) ; if (v > .1) v = .004; float line = smoothstep(-v, v, q - abs(x)) * step(0., y) * step(y, 1.) * step(.002, q);
float o = max(ring * (1. - t) * .9, line * smoothstep(1., .8, t)); if (o < .004) discard; gl_FragColor = vec4(mix(c, vec3(1.), line > .01 ? .12 : smoothstep(R - h * .5, R, r) * .8), o);
#include <colorspace_fragment>
}` }), n); this.f.setColorAt(0, c); for (const m of [this.m, this.f]) { m.frustumCulled = false; m.visible = false; root.add(m); } this.m.renderOrder = 5; this.f.renderOrder = 6; this.M = new T.Matrix4(); this.V = [0, 1, 2, 3].map(() => new T.Vector3()); this.c = c;
  }
  /** 第 k 位玩家開傘，總共 sec 秒（含打開和收回） */
  start(k, sec = OPEN.sec) { if (!(k >= 0 && k < 8)) return; this.t[k] = 0; this.sec[k] = Math.max(OPEN.pop + OPEN.shut + .05, sec); this.fresh = (this.fresh || 0) | 1 << k; this.on = 1; }
  clear() { this.t.fill(-1); this.fx.length = 0; this.on = this.fresh = 0; this.m.visible = this.f.visible = false; }
  /** 推進時間；brace 是每位玩家雙手往前頂、重心壓低幾成 */
  tick(dt, brace) {
    let on = this.fx.length > 0; for (const e of this.fx) e.t += dt / OPEN.fx; this.fx = this.fx.filter(e => e.t < 1);
    for (let k = 0; k < 8; k++) { let t = this.t[k]; if (t < 0) { if (brace[k]) { brace[k] = Math.max(0, brace[k] - dt * 6); on = true; } continue; } on = true; t = this.t[k] += dt; const end = this.sec[k]; if (t >= end) { this.t[k] = -1; this.o[k] = 0; continue; }
      const a = t / OPEN.pop, b = t - OPEN.pop * .8, c = (end - t) / OPEN.shut; this.o[k] = a < .8 ? sm(a / .8) * (1 + OPEN.over) : c < 1 ? sm(c) : 1 + OPEN.over * Math.exp(-b * 13) * Math.cos(b * 34); brace[k] += ((c < 1 ? 0 : 1) - brace[k]) * (1 - Math.exp(-dt * (c < 1 ? 12 : 40))); }
    this.on = on ? 1 : 0; if (!on) this.m.visible = this.f.visible = false;
  }
  /** 手握上去之前：把傘往前推、移到身體正前方 */
  hold(umb) { const A = umb.instanceMatrix.array; for (let k = 0; k < 8; k++) { const o = k * 16; if (this.t[k] < 0) continue; const l = Math.hypot(A[o + 8], A[o + 9], A[o + 10]); if (l < .01) continue; const p = Math.min(1, this.o[k]) * OPEN.push / l, s = Math.min(1, this.o[k]) * .15 / Math.hypot(A[o], A[o + 1], A[o + 2]); for (let j = 0; j < 3; j++) A[o + 12 + j] += A[o + 8 + j] * p + A[o + j] * s; this.#clear(A, o, k); } }
  /** 旁邊或前面是牆：傘往另一邊讓、往後收，還是不夠寬就張小一點，不會插進牆裡 */
  #clear(A, o, k) { this.w[k] = 1; if (!this.nav) return; const X = A[o + 12], Z = A[o + 14], l = Math.hypot(A[o + 8], A[o + 10]) || 1, sx = A[o + 8] / l, sz = A[o + 10] / l, free = (x, z) => { for (const q of this.nav.near(x, z)) if (x > q[0] && x < q[1] && z > q[2] && z < q[3]) return false; return true; }, far = (x, z, a, b, max) => { let d = .1; while (d < max && free(x + a * d, z + b * d)) d += .05; return d - .05; };
    const f = far(X, Z, sx, sz, 1), back = Math.min(.45, Math.max(0, .92 - f)), cx = X + sx * Math.max(0, Math.min(f, .5) - .05), cz = Z + sz * Math.max(0, Math.min(f, .5) - .05), L = far(cx, cz, sz, -sx, 1.3), R = far(cx, cz, -sz, sx, 1.3), r = OPEN.r + .04, side = L < r ? -Math.min(r - L, Math.max(0, R - r), .35) : R < r ? Math.min(r - R, Math.max(0, L - r), .35) : 0; this.w[k] = Math.max(.35, Math.min(1, (Math.min(L - side, R + side)) / r)); const e = Math.min(1, this.o[k]); A[o + 12] += (sz * side - sx * back) * e; A[o + 14] += (-sx * side - sz * back) * e; }
  /** 手握好之後：細長的傘換成張開的傘，特效跟著放 */
  place(umb, turn) {
    const M = this.M, [x, y, z, p] = this.V; let c = 0, n = 0, zero = new T.Matrix4().makeScale(0, 0, 0);
    for (let k = 0; k < 8; k++) { if (this.t[k] < 0) continue; umb.getMatrixAt(k, M); if (Math.abs(M.determinant()) < 1e-6) continue; M.extractBasis(x, y, z); p.setFromMatrixPosition(M); x.normalize(); y.normalize(); z.normalize(); const wd = this.w[k]; M.makeBasis(x.clone().multiplyScalar(wd), y.clone().multiplyScalar(wd), z).setPosition(p); if (turn[k]) M.premultiply(turn[k]); this.m.setMatrixAt(c, M); this.m.setColorAt(c, this.c.set(COLORS[k])); this.aO.array[c++] = this.o[k]; umb.setMatrixAt(k, zero);
      if (this.fresh & 1 << k && this.t[k] > OPEN.pop * .45) { this.fresh &= ~(1 << k); const r = OPEN.ring, a = p.clone().addScaledVector(z, .55), F = new T.Vector3(z.x, 0, z.z).normalize(); this.fx.push({ t: 0, k, s: k * 1.7, m: new T.Matrix4().makeBasis(x.clone().multiplyScalar(r), y.clone().multiplyScalar(r), z).setPosition(a) }, { t: 0, k, s: k * 2.3 + .5, m: new T.Matrix4().makeBasis(x.clone().multiplyScalar(r * 1.15), F.clone().multiplyScalar(r * 1.15), new T.Vector3(0, 1, 0)).setPosition(p.x + F.x * .3, p.y - GRIP.h + .07, p.z + F.z * .3) }); } }
    for (const e of this.fx.slice(-16)) { this.f.setMatrixAt(n, e.m); this.f.setColorAt(n, this.c.set(COLORS[e.k])); this.aF.setXY(n++, e.t, e.s); }
    this.m.count = c; this.f.count = n; this.m.visible = c > 0; this.f.visible = n > 0; for (const a of [this.m.instanceMatrix, this.m.instanceColor, this.aO, this.f.instanceMatrix, this.f.instanceColor, this.aF, umb.instanceMatrix]) a.needsUpdate = true;
  }
}
