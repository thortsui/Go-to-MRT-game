// 把路人、玩家、雨傘、腳下的影子和特效畫出來。只讀 session.view()，不改遊戲狀態。
// 同一種人合成一批畫（InstancedMesh），走路動作在顯示卡上算；依距離換三種精細度。
import * as T from 'three';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from '../vendor/three/addons/loaders/DRACOLoader.js';
import { MODELS } from './sim.js';
import { COLORS } from './config.js';
import { areaOf, heightAt } from './space.js';
const BASE = new URL('../assets/', import.meta.url).href, CAP = [40, 90, 260], TAU = 6.2832;
function people(over = {}) { const m = new T.MeshLambertMaterial({ vertexColors: true, ...over }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aL; attribute vec4 aM; // aM：步伐、擺幅、前傾、左右晃`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float sw = aL.x * aM.y * sin(aM.x) - (abs(aL.x) < .9 && aL.x != 0. ? aM.z * 1.6 : 0.), cs = cos(sw), sn = sin(sw); if (aL.x != 0.) objectNormal.yz = mat2(cs, sn, -sn, cs) * objectNormal.yz;`).replace('#include <begin_vertex>', `#include <begin_vertex>
if (aL.x != 0.) { vec2 q = transformed.yz - aL.yz; transformed.yz = mat2(cs, sn, -sn, cs) * q + aL.yz; }
transformed.y += abs(cos(aM.x)) * aM.y * .05; transformed.z += transformed.y * aM.z; transformed.x += transformed.y * aM.w;`); }; return m; }
/** 貼在地上的純色圖案：形狀用算的，邊緣平滑，沒有貼圖就沒有雜點 */
const flat = (body, blend) => new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: blend || T.NormalBlending, vertexShader: 'attribute vec4 aC; varying vec2 u; varying vec4 c; void main(){ u = position.xz * 2.; c = aC; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; varying vec4 c; void main(){ float r = length(u), w = fwidth(r) + .004, a = 0.; ${body} if (a < .003) discard; gl_FragColor = vec4(c.rgb, a * c.a); #include <colorspace_fragment>\n }`.replace('#include', '\n#include') });

export class CrowdView {
  constructor(scene) { this.scene = scene; this.root = new T.Group(); scene.add(this.root); this.sets = {}; this.q = { near: 3.5, mid: 11, shadow: true }; this.fx = []; this.drawn = 0; }
  async init(onP) {
    const info = await fetch(BASE + 'people.json?t=' + Date.now()).then(r => r.json()), gl = new GLTFLoader(), d = new DRACOLoader(); d.setDecoderPath(new URL('../vendor/three/draco/', import.meta.url).href); d.setWorkerLimit(1); gl.setDRACOLoader(d);
    const g = await gl.loadAsync(`${BASE}people.glb?v=${info.v}`, e => onP?.(e.total ? e.loaded / e.total : .5)), geo = {}; g.scene.traverse(o => { if (o.isMesh) geo[o.name] = o.geometry; }); d.dispose(); this.geo = geo; const map = this.map = await new T.TextureLoader().loadAsync(`${BASE}faces.webp?v=${info.v}`); map.flipY = false; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; this.mat = people({ map });
    const make = (k, cap) => { const G = geo[k]; G.setAttribute('aL', G.attributes._limb || G.attributes._LIMB); const m = new T.InstancedMesh(G, this.mat, cap); m.count = 0; m.frustumCulled = false; m.aM = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage); G.setAttribute('aM', m.aM); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.visible = false; this.root.add(m); return m; };
    for (let i = 0; i < MODELS; i++) this.sets['c' + i] = CAP.map((c, l) => make(`c${i}_${l}`, c)); for (let i = 0; i < 8; i++) this.sets['p' + i] = [0, 1, 2].map(l => make(`p${i}_${l}`, 8));
    this.umb = new T.InstancedMesh(geo.u_0, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 8); this.umb.frustumCulled = false; for (let i = 0; i < 8; i++) this.umb.setColorAt(i, new T.Color(COLORS[i])); this.root.add(this.umb);
    const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mk = (mat, n, o) => { const G = plane.clone(), m = new T.InstancedMesh(G, mat, n); m.aC = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); G.setAttribute('aC', m.aC); m.count = 0; m.frustumCulled = false; m.renderOrder = o; this.root.add(m); return m; };
    this.sh = mk(flat('a = 1. - smoothstep(.1, 1., r);'), 620, 1); this.ring = mk(flat('a = smoothstep(.74 - w, .74 + w, r) * (1. - smoothstep(.93 - w, .93 + w, r));'), 8, 2);
    this.wave = mk(flat('a = smoothstep(.45, .93, r) * (1. - smoothstep(.95 - w, .97 + w, r));'), 24, 3); this.arrow = mk(flat('float y = -u.y, d = abs(u.x) * .9 + y; a = smoothstep(-w, w, .62 - d) * smoothstep(-w, w, d - .18) * step(abs(u.x), .8);'), 1, 2);
  }
  start(v, players, me = 0) { this.players = players; this.self(players[me].skin); const m = v.m; this.ph = new Float32Array(m).map(() => Math.random() * TAU); this.amp = new Float32Array(m); this.jump = new Uint8Array(m); this.fx = []; this.tint = new Float32Array(m * 3); this.size = new Float32Array(m); const c = new T.Color(); for (let i = 0; i < m; i++) { if (i < v.n) c.setHSL(Math.random(), .25, .82 + Math.random() * .1); else c.set('#fff'); c.toArray(this.tint, i * 3); this.size[i] = i < v.n ? .94 + Math.random() * .14 : 1; } this.pose = v.P.map(() => ({ lean: 0, roll: 0, um: 0 })); }
  /** 自己單獨一份：被別人或牆擋住的部分用純色輪廓畫出來，人再多也找得到自己 */
  self(skin) { if (this.mine) for (const m of this.mine) { this.root.remove(m); m.geometry.dispose(); m.dispose(); } this.lineMat ??= people({ vertexColors: false, emissive: '#ffc23d', color: '#000', depthFunc: T.GreaterDepth, depthWrite: false }); const G = this.geo[`p${skin}_0`].clone(), aM = new T.InstancedBufferAttribute(new Float32Array(4), 4).setUsage(T.DynamicDrawUsage); G.setAttribute('aM', aM); this.mine = [this.lineMat, this.mat].map((mt, k) => { const m = new T.InstancedMesh(G, mt, 1); m.aM = aM; m.frustumCulled = false; m.renderOrder = 5 + k; m.visible = false; this.root.add(m); return m; }); }
  boom(x, y, z, color, r, t = .45) { this.fx.push({ x, y, z, c: new T.Color(color), r, t: 0, d: t }); }
  /** 畫一幀。me：自己的座位；areas：看得到的區；eye：鏡頭位置 */
  draw(view, dt, me, areas, eye, fwd, dir) {
    const { a, b, k } = view, Q = this.q, n = b.n, now = performance.now() / 1000, S = this.sets, sh = this.sh, SA = sh.instanceMatrix.array, SC = sh.aC.array; let ns = 0; for (const s in S) for (const m of S[s]) m.count = 0; this.drawn = 0; const near2 = Q.near * Q.near, mid2 = Q.mid * Q.mid, P = this.at = [];
    for (let i = 0; i < b.m; i++) {
      let x = b.x[i], z = b.z[i]; const dx = x - a.x[i], dz = z - a.z[i]; if (dx * dx + dz * dz < 2) { x = a.x[i] + dx * k; z = a.z[i] + dz * k; } const ar = areaOf(x, z), pl = i >= n, sp = b.sp[i];
      this.ph[i] = (this.ph[i] + dt * (3 + sp * 2.7) * (sp > .12 ? 1 : .3)) % TAU; this.amp[i] += (Math.min(.75, sp * .34) - this.amp[i]) * Math.min(1, dt * 8); if (!areas.has(ar) && i !== n + me) { if (pl) P[i - n] = null; continue; }
      const y = heightAt(x, z, ar), ex = x - eye.x, ez = z - eye.z, d2 = ex * ex + ez * ez; if (pl) P[i - n] = { x, y, z, d: Math.sqrt(d2) }; else if (ex * fwd.x + ez * fwd.z < -1.2) continue;
      let yaw = b.yaw[i], lean = 0, roll = 0; let q = yaw - a.yaw[i]; q -= Math.round(q / TAU) * TAU; yaw = a.yaw[i] + q * k;
      if (pl) { const p = b.P[i - n], o = this.pose[i - n], e = Math.min(1, dt * 14); o.lean += ((p.dash ? .5 : p.um > .3 ? .12 : 0) - o.lean) * e; o.roll = p.stag ? Math.sin(now * 22) * .22 : o.roll * (1 - e); o.um += (p.um - o.um) * Math.min(1, dt * 16); lean = o.lean; roll = o.roll; } else if (b.fl[i] & 1) roll = Math.sin(now * 20 + i) * .12;
      if (pl && i - n === me && this.mine) { const y1 = Math.cos(yaw), y2 = Math.sin(yaw); for (const m of this.mine) { m.instanceMatrix.array.set([y1, 0, -y2, 0, 0, 1, 0, 0, y2, 0, y1, 0, x, y, z, 1]); m.instanceMatrix.needsUpdate = true; m.visible = true; } this.mine[0].aM.array.set([this.ph[i], this.amp[i], lean, roll]); this.mine[0].aM.needsUpdate = true; this.drawn++; if (Q.shadow && ar < 4) { const s = ns++ * 16; SA.fill(0, s, s + 16); SA[s] = SA[s + 10] = .85; SA[s + 5] = SA[s + 15] = 1; SA[s + 12] = x; SA[s + 13] = y + .015; SA[s + 14] = z; const g = s / 4; SC[g] = SC[g + 1] = SC[g + 2] = .06; SC[g + 3] = .42; } continue; }
      const set = S[pl ? 'p' + this.players[i - n].skin : 'c' + b.model[i]]; let l = pl ? (d2 < 70 ? 0 : d2 < 260 ? 1 : 2) : d2 < near2 + 20 ? (Q.near ? 0 : 1) : d2 < mid2 + 20 ? 1 : 2; while (l < 2 && set[l].count >= set[l].instanceMatrix.count) l++; const m = set[l], c = m.count; if (c >= m.instanceMatrix.count) continue; m.count++; this.drawn++;
      const M = m.instanceMatrix.array, o = c * 16, sz = this.size[i], cs = Math.cos(yaw) * sz, sn = Math.sin(yaw) * sz; M[o] = cs; M[o + 1] = 0; M[o + 2] = -sn; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sz; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn; M[o + 9] = 0; M[o + 10] = cs; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
      const A = m.aM.array, w = c * 4; A[w] = this.ph[i]; A[w + 1] = this.amp[i]; A[w + 2] = lean; A[w + 3] = roll; const C = m.instanceColor.array; C[c * 3] = this.tint[i * 3]; C[c * 3 + 1] = this.tint[i * 3 + 1]; C[c * 3 + 2] = this.tint[i * 3 + 2];
      if (Q.shadow && ar < 4 && d2 < 500 && ns < 620) { const s = ns++ * 16; SA.fill(0, s, s + 16); SA[s] = SA[s + 10] = .85; SA[s + 5] = SA[s + 15] = 1; SA[s + 12] = x; SA[s + 13] = y + .015; SA[s + 14] = z; const g = s / 4; SC[g] = SC[g + 1] = SC[g + 2] = .06; SC[g + 3] = .42; }
    }
    for (const s in S) for (const m of S[s]) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = m.aM.needsUpdate = m.instanceColor.needsUpdate = true; } } sh.count = ns; sh.instanceMatrix.needsUpdate = sh.aC.needsUpdate = true;
    // 玩家腳下的色環、手上的雨傘、指路箭頭
    const M4 = new T.Matrix4(), E = new T.Euler(), QN = new T.Quaternion(), V = new T.Vector3(), one = new T.Vector3(); let nr = 0;
    b.P.forEach((p, j) => { const q = P[j], o = this.pose[j]; if (!q) { this.umb.setMatrixAt(j, M4.makeScale(0, 0, 0)); return; } const yaw = b.yaw[n + j], s = Math.sin(yaw), c = Math.cos(yaw), u = o.um, w = Math.sin(now * 7) * .16 * u;
      this.ring.setMatrixAt(nr, M4.compose(V.set(q.x, q.y + .03, q.z), QN.identity(), one.setScalar(j === me ? 1.25 : .95))); const cc = new T.Color(COLORS[j]); this.ring.aC.setXYZW(nr++, cc.r, cc.g, cc.b, j === me ? 1 : .75);
      const f = .22 + u * .3, r = -.24 + u * .1; E.set(2.75 - u * 1.45, yaw + w, 0, 'YXZ'); QN.setFromEuler(E); one.set(.3 + u * .5, .78, .3 + u * .5); this.umb.setMatrixAt(j, M4.compose(V.set(q.x + s * f + c * r, q.y + .62 + u * .16, q.z + c * f - s * r), QN, one)); });
    this.ring.count = nr; this.ring.instanceMatrix.needsUpdate = this.ring.aC.needsUpdate = this.umb.instanceMatrix.needsUpdate = true; this.umb.setColorAt(0, new T.Color(COLORS[0]));
    const p = P[me], ar = this.arrow; ar.count = p && dir && !b.P[me].done ? 1 : 0; if (ar.count) { const g = 1.25 + Math.sin(now * 5) * .1, X = p.x + dir.x * g, Z = p.z + dir.z * g; this.dirY = Math.atan2(-dir.x, -dir.z); ar.setMatrixAt(0, M4.compose(V.set(X, heightAt(X, Z) + .045, Z), QN.setFromEuler(E.set(0, this.dirY, 0)), one.setScalar(.75))); ar.aC.setXYZW(0, 1, .62, .05, .95); ar.instanceMatrix.needsUpdate = ar.aC.needsUpdate = true; }
    // 擠出去的一圈
    let nw = 0; this.fx = this.fx.filter(f => (f.t += dt) < f.d); for (const f of this.fx.slice(-24)) { const t = f.t / f.d, e = 1 - (1 - t) ** 3; this.wave.setMatrixAt(nw, M4.compose(V.set(f.x, f.y + .06, f.z), QN.identity(), one.setScalar(.5 + f.r * 2 * e))); this.wave.aC.setXYZW(nw++, f.c.r, f.c.g, f.c.b, .85 * (1 - t)); } this.wave.count = nw; this.wave.instanceMatrix.needsUpdate = this.wave.aC.needsUpdate = true;
  }
  clear() { if (this.mine) for (const m of this.mine) m.visible = false; for (const s in this.sets) for (const m of this.sets[s]) { m.count = 0; m.visible = false; } for (const m of [this.sh, this.ring, this.wave, this.arrow]) if (m) m.count = 0; if (this.umb) this.umb.visible = false; }
}
