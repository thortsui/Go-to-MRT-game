// 遊戲規則：純邏輯，不碰畫面、網路和真實時間。只有房主執行；畫面和訪客只看 pack() 出來的狀態。
// 整站是一張平面地圖（見 space.js），路人和玩家放在同一組陣列：0～n-1 是路人，n 之後是玩家。
import { GAME, MOVE, JAM, SOLO, ROD, SCARE, PUSH, SURGE, GAP, CROWD, STUCK } from './config.js';
import { GRIP, grip, narrow, BODY, ME } from './rod.js';
import { areaOf, laneAt, WG, GATE, CARS, EDGE, INSIDE, BELT } from './space.js';
import { ZONES, SPAWN, START, BACK, SPOTS, SPARE } from './layout.js';
export const DT = 1 / GAME.tick;
/** 各區可以左右散開的走道（世界座標，見 layout.js 的 legs）；往下走的人在這幾段佔滿整個寬度，轉彎、靠近手扶梯口和閘門才收攏 */
const LEGS = ZONES.map(Z => Z.legs.map(([a, b, c, d, ax, s]) => [a, b, c + Z.origin[2], d + Z.origin[2], ax === 'x', s])), legAt = (a, x, z) => LEGS[a].findIndex(g => x > g[0] && x < g[1] && z > g[2] && z < g[3]);
const hyp = (a, b) => Math.sqrt(a * a + b * b), clamp = (v, a, b) => v < a ? a : v > b ? b : v, OZ = ZONES.map(z => z.origin[2]), FILL = SPOTS.map(([x, z, a, d]) => [x, z + OZ[a], a, d]);
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** 路人模型的種類數；畫面那邊照這個數字準備 */
export const MODELS = 12;
const DOWN = 0, UP = 1, IDLE = 2, GX = -12, GZ = -84, GW = 80, GH = 118, CELL = .8;

export class Sim {
  /** nav：new Nav(meta.box)，算一次可以重複用。crowd：路人數倍率 */
  constructor(nav, { seed = 1, players = GAME.players, crowd = 1, creep = players > 1 ? JAM.creep : SOLO.creep } = {}) {
    this.nav = nav; this.creep = creep; this.rnd = rng(seed); const R = this.rnd, zone = CROWD.zone.map(v => Math.round(v * crowd)), well = CROWD.well.map(v => Math.round(v * crowd)), n = this.n = [...zone, ...well].reduce((a, b) => a + b, 0), m = this.m = n + players;
    for (const k of ['x', 'z', 'vx', 'vz', 'kx', 'kz', 'yaw', 'sp', 'hx', 'hz', 'px', 'pz', 'part', 'wait', 'r', 'off', 'ph', 'slow', 'dx', 'dz', 'go', 'st', 'sx', 'sz', 'dn', 'hd', 'fl', 'su', 'hop', 'hopT', 'heat', 'ht', 'hax', 'haz', 'scT']) this[k] = new Float32Array(m);
    this.kind = new Uint8Array(m); this.pick = new Int8Array(m).fill(-1); this.door = new Int8Array(m); this.area = new Int8Array(m); this.home = new Int8Array(m); this.model = new Uint8Array(m); this.lane = new Int8Array(m).fill(-1);
    this.head = new Int32Array(GW * GH); this.next = new Int32Array(m); this.t = 0; this.tick = 0; this.over = false; this.events = []; this.boarded = 0; this.beat = 0; this.hopL = []; this.by = new Int32Array(m); this.target = [...zone, ...well]; this.count = new Int32Array(7);
    const at = a => a < 4 ? nav.spotIn(R, a) : nav.spot(R, WG[a - 4].L, WG[a - 4].R, WG[a - 4].zh - 2.8, WG[a - 4].zl + 2.8);
    let i = 0; this.target.forEach((c, a) => { for (let k = 0; k < c; k++, i++) { let p = null; for (let q = 0; q < 14; q++) { const s = at(a); if (!s || a === 3 && q < 13 && s[0] > START[0] && s[1] > OZ[3] + START[2] && s[1] < OZ[3] + START[3]) continue; /* 起跑的位置留空 */ p = s; let near = false; for (let j = Math.max(0, i - k); j < i; j++) if (hyp(this.x[j] - s[0], this.z[j] - s[1]) < .5) { near = true; break; } if (!near) break; } p ??= (a < 4 && [SPARE[a][0], SPARE[a][1] + OZ[a]]) || [WG[a - 4].lanes[0].x, WG[a - 4].b - 1]; this.#ped(i, p[0], p[1], a); } });
    this.P = Array.from({ length: players }, (_, k) => { const i = n + k; this.x[i] = SPAWN(k)[0]; this.z[i] = OZ[3] + SPAWN(k)[1]; this.r[i] = MOVE.r; this.yaw[i] = Math.PI; this.model[i] = k; this.area[i] = 3;
      return { i, mx: 0, mz: 0, rx: 0, rz: 0, push: false, dash: 0, busy: 0, act: false, jam: false, rb: 0, ux: 0, uz: -1, ra: Math.PI, re: ROD.rest, rodT: 0, beat: 0, how: 0, lean: 0, open: 0, gx: 0, gz: 0, hard: 0, press: 0, stag: 0, safe: 0, done: 0, rank: 0, left: 0, slim: 0, ghost: 0, best: 9e9, idle: 0, mark: [9e9, 0], ahead: 0, dens: 0, stuck: 0, hits: 0, shoves: 0, oz: 0 }; });
    for (const p of this.P) p.left = this.left(p); this.#hash();
  }
  #ped(i, x, z, a) { const R = this.rnd; this.x[i] = x; this.z[i] = z; this.vx[i] = this.vz[i] = this.kx[i] = this.kz[i] = this.px[i] = this.pz[i] = this.part[i] = this.hd[i] = this.fl[i] = this.su[i] = this.slow[i] = this.hop[i] = this.hopT[i] = this.heat[i] = this.scT[i] = 0; this.hx[i] = x; this.hz[i] = z; this.r[i] = CROWD.r; this.area[i] = this.home[i] = a; this.pick[i] = this.lane[i] = -1; this.model[i] = R() * MODELS | 0; this.ph[i] = R() * 6.28; this.off[i] = (R() - .5) * 1.1; this.sp[i] = CROWD.speed[0] + R() * (CROWD.speed[1] - CROWD.speed[0]);
    const q = R(); this.kind[i] = a > 3 ? (this.#laneOf(x) === 1 ? UP : DOWN) : q < CROWD.up && a ? UP : q < CROWD.up + CROWD.idle ? IDLE : DOWN; this.yaw[i] = R() * 6.28; this.door[i] = R() ** 1.35 * CARS.length | 0; this.wait[i] = CROWD.wait[0] + R() * (CROWD.wait[1] - CROWD.wait[0]); this.go[i] = this.st[i] = 0; if (a === 1 && Math.abs(x - GATE.x) < 2.5) this.kind[i] = DOWN; const k = this.kind[i] === IDLE && a < 4 && R() < .5 ? legAt(a, x, z) : -1; if (k >= 0) { const X = LEGS[a][k][4], s = this.nav.span(a, k, X ? x : z), v = R() < .5 ? s[0] + R() * .35 : s[1] - R() * .35; if (X ? this.nav.ok(x, v) : this.nav.ok(v, z)) { if (X) this.z[i] = this.hz[i] = v; else this.x[i] = this.hx[i] = v; } } } // 閘門附近不放逆向和站著的人，免得堵死
  #laneOf(x) { for (const g of WG) for (const l of g.lanes) if (Math.abs(x - l.x) < .56) return l.dir; return -1; }
  /** 到車門還有幾公尺 */
  left(p) { const c = this.nav.cell(this.x[p.i], this.z[p.i]), v = this.nav.down.L[c]; return v >= 0 ? v : p.left; }
  /** 玩家的操作。mx、mz 是走路的世界方向；rx、rz 是雨傘搖桿，以玩家正前方為準：rx 往右揮、rz 往前戳（長度都是 0～1）；push 是這一刻按下擠 */
  input(k, { mx = 0, mz = 0, rx = 0, rz = 0, push = false }) { const p = this.P[k], l = hyp(mx, mz), q = hyp(rx, rz); if (!p || !Number.isFinite(l + q)) return; p.mx = l > 1 ? mx / l : mx; p.mz = l > 1 ? mz / l : mz; p.rx = rx; p.rz = rz; if (push) p.push = true; }

  #hash() { const h = this.head.fill(-1); for (let i = 0; i < this.m; i++) { const c = clamp((this.z[i] - GZ) / CELL | 0, 0, GH - 1) * GW + clamp((this.x[i] - GX) / CELL | 0, 0, GW - 1); this.next[i] = h[c]; h[c] = i; } }
  /** 對附近每個人呼叫 f(j) */
  near(x, z, r, f) { const a = Math.max(0, (x - r - GX) / CELL | 0), b = Math.min(GW - 1, (x + r - GX) / CELL | 0), c = Math.max(0, (z - r - GZ) / CELL | 0), d = Math.min(GH - 1, (z + r - GZ) / CELL | 0); for (let v = c; v <= d; v++) for (let u = a; u <= b; u++) for (let j = this.head[v * GW + u]; j >= 0; j = this.next[j]) f(j); }

  /** 往目標走的方向。一般查流向圖；到閘門、手扶梯、車門前改成對準選好的那一道 */
  steer(i, up = false) {
    const x = this.x[i], z = this.z[i], a = this.area[i], pick = this.pick; let tx, tz;
    const s = up ? -GATE.dir : GATE.dir, e = (x - GATE.x) * s; if (a === 1 && e > (up ? -6 : -4.3) && e < 1.1 && Math.abs(z - OZ[1]) < 5.6) { const g = up ? GATE.out : GATE.z[pick[i] = pick[i] < 0 || pick[i] >= GATE.z.length ? this.#gate(z) : pick[i]]; tz = g; tx = e < -.8 && Math.abs(z - g) > .13 ? GATE.x - s * 1.4 : Math.abs(z - g) > .04 ? x + s * .12 : GATE.x + s * 1.5; // 沒對準就先往旁邊修，才不會頂著機器的角
      if (e < -2.6) tx = GATE.x - s * 1.5; if (e > -.8 && e < 1 && Math.abs(z - g) > .45) { const o = GATE.x + (e > .2 ? s : -s) * 1.8; /* 卡在機器旁的凹角：已經過了就往前出去，還沒過就退出來重走 */ if (up) tx = o; else { let b = 0; GATE.z.forEach((q, k) => { if (Math.abs(q - z) < Math.abs(GATE.z[b] - z)) b = k; }); pick[i] = b; if (Math.abs(GATE.z[b] - z) > .45) tx = o; } tz = z; } }
    else if (a > 3) { const g = WG[a - 4], end = up ? g.b - .7 : g.a + .7, at = up ? g.a + .8 : g.b - .8, in1 = up ? z > g.a : z < g.b, on = z <= g.a && z >= g.b;
      if (in1 || on) { if (this.lane[i] < 0 || pick[i] !== 20 + a) { pick[i] = 20 + a; this.lane[i] = up ? 2 : on ? (Math.abs(x - g.lanes[0].x) < Math.abs(x - g.lanes[1].x) ? 0 : 1) : this.rnd() < .5 ? 0 : 1; } if (!up && on && Math.abs(x - g.lanes[2].x) < .55) return this.#to(i, x, g.b - 1.2); // 被擠上反向的手扶梯：先跟著回到上面
        if (!up && in1 && z > g.b - 1.3 && Math.abs(x - g.lanes[this.lane[i]].x) > .55) this.lane[i] = Math.abs(x - g.lanes[0].x) < Math.abs(x - g.lanes[1].x) ? 0 : 1; // 已經到口了就搭最近的
        const l = g.lanes[this.lane[i]], ox = this.go[i]; tx = l.x + ox; tz = in1 && Math.abs(x - tx) > .2 ? at : end; } }
    else if (a === 0 && !up && x < 47.6) { const d = CARS[this.door[i]]; if (z > INSIDE - .25) return this.#to(i, d + (this.off[i] < 0 ? -1 : 1) * (1.15 + Math.abs(this.off[i]) * 1.4), 4.3); // 上車後往兩旁站，不堵門
      const far = Math.abs(x - d) > (z < EDGE - .45 ? .35 : .5); tx = d; tz = far ? EDGE - .75 : INSIDE + .4; }
    if (tx !== undefined) return this.#to(i, tx, tz); if (a !== 1) pick[i] = -1; const c = this.nav.cell(x, z), f = up ? this.nav.up : this.nav.down; let ux = f.dx[c], uz = f.dz[c];
    if ((ux || uz) && !this.nav.ok(x + ux * .28, z + uz * .28)) { let v = f.L[c]; for (const t of [.6, -.6, 1.2, -1.2, 1.7, -1.7]) { const co = Math.cos(t), si = Math.sin(t), p = f.dx[c] * co - f.dz[c] * si, q = f.dx[c] * si + f.dz[c] * co, l = this.nav.ok(x + p * .28, z + q * .28) ? f.L[this.nav.cell(x + p * .28, z + q * .28)] : -1; if (l >= 0 && l < v) { v = l; ux = p; uz = q; } } } // 前面是牆角就沿著牆走
    // 路人各走各的位置，佔滿整條走道，不要排成一直線；靠近門和閘門才收攏
    const k = i < this.n && a > 0 && a < 4 ? legAt(a, x, z) : -1; if (k >= 0) { const g = LEGS[a][k], X = g[4], s = this.nav.span(a, k, X ? x : z), w = s[0] + (this.off[i] / 1.1 + .5) * (s[1] - s[0]) - (X ? z : x), e = up ? -g[5] : g[5], q = clamp(w * .8, -.8, .8), l = hyp(1, q), A = (X ? e : q) / l, B = (X ? q : e) / l; if (this.nav.ok(x + A * .4, z + B * .4)) { ux = A; uz = B; } }
    this.dx[i] = ux; this.dz[i] = uz;
  }
  #to(i, x, z) { const a = x - this.x[i], b = z - this.z[i], l = hyp(a, b); this.dx[i] = l > .06 ? a / l : 0; this.dz[i] = l > .06 ? b / l : 0; }
  #gate(z) { let b = 0, v = 9e9; GATE.z.forEach((g, k) => { const d = Math.abs(g - z) + this.rnd() * 2.6; if (d < v) { v = d; b = k; } }); return b; }

  step() {
    if (this.over) return; this.t += DT; this.tick++; this.events.length = 0; const { n, m, x, z, vx, vz, kx, kz, px, pz, part, nav, area, kind, hd, fl, wait, dx, dz, sp, slow, sx, sz } = this, T = this.tick, rest = this.lite && T & 1, K = this.lite ? T >> 1 : T, D = this.lite ? DT * 2 : DT, q7 = Math.min(1, D * 7), e6 = Math.exp(-6 * D); // lite：裝置太慢時，路人兩步才算一次、一次走兩步的量；玩家照常
    if (!rest) this.count.fill(0); let car = 0, oldest = -1;
    // ---- 路人：查表走路，不需要很聰明；方向每 4 次才重算一次 ----
    if (!rest) for (let i = 0; i < n; i++) {
      const k = kind[i]; if ((i + K & 3) === 0) { const was = area[i], a = area[i] = areaOf(x[i], z[i]); if (a !== was && a > 3) this.go[i] = k === UP ? .22 : this.rnd() < CROWD.left ? .24 : -.26;
        if (k === IDLE) this.#to(i, this.hx[i], this.hz[i]); else if (a === 0 && k === DOWN && this.wait[i] > 0 && z[i] < EDGE) { const d = CARS[this.door[i]]; if (i % 3 < 2) this.#to(i, d + this.off[i] * 3.6, 1.1 + Math.sin(this.ph[i] * 7) * 1.1); else this.#to(i, d + 2 + this.off[i] * 7, this.off[i] < 0 ? -2.1 : Math.sin(this.ph[i] * 7) * 2.2); } else this.steer(i, k === UP);
        crowd: { if (i + K & 4) { /* 離所有玩家都遠的人少算一半 */ let far = true; for (const p of this.P) if (Math.abs(x[i] - x[p.i]) < 13 && Math.abs(z[i] - z[p.i]) < 13) { far = false; break; } if (far) break crowd; }
        // 一次查完附近的人：前面有人就放慢；身邊太擠就往空的地方挪，被撥開、擠開的空隙很快有人補上。這段最花時間，所以直接展開寫
        const fx = this.dx[i], fz = this.dz[i], X = x[i], Z = z[i], Q = CROWD.space, H = this.head, N = this.next, u0 = clamp((X - Q - GX) / CELL | 0, 0, GW - 1), u1 = clamp((X + Q - GX) / CELL | 0, 0, GW - 1), v0 = clamp((Z - Q - GZ) / CELL | 0, 0, GH - 1), v1 = clamp((Z + Q - GZ) / CELL | 0, 0, GH - 1); let c = 0, ax = 0, az = 0, w = 0;
        for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) for (let j = H[v * GW + u]; j >= 0; j = N[j]) { const p = X - x[j], q = Z - z[j], d = p * p + q * q; if (d >= Q * Q || d < 1e-6) continue; w++; const l = Math.sqrt(d), g = (1 - l / Q) / l; ax += p * g; az += q * g; if (d < .5) { const f = -p * fx - q * fz; if (f > .12 && Math.abs(p * fz - q * fx) < .4) c++; } }
        this.slow[i] = 1 / (1 + .55 * c); this.dn[i] = w; const l = Math.sqrt(ax * ax + az * az), g = l > .08 ? Math.min(1, l * 1.4) / l * CROWD.spread : 0; this.sx[i] = ax * g; this.sz[i] = az * g; } }
      // 路人也有防卡死：想走卻三秒沒動，身體縮小一下；站著的人被擠遠了就站在新的地方
      if ((i + K) % 15 === 0) { if (k === IDLE) { if (hyp(x[i] - this.hx[i], z[i] - this.hz[i]) > .7) { this.hx[i] = x[i]; this.hz[i] = z[i]; if (area[i] === 1 && Math.abs(x[i] - GATE.x) < 2) this.kind[i] = DOWN; } } else { const go = hyp(x[i] - this.hx[i], z[i] - this.hz[i]) > .25 || (!this.dx[i] && !this.dz[i]); this.st[i] = go ? 0 : this.st[i] + 1; this.hx[i] = x[i]; this.hz[i] = z[i]; this.r[i] = this.st[i] > 5 && !(area[i] === 0 && this.wait[i] > 0) ? .14 : CROWD.r; } }
      const a = area[i]; this.count[a]++; if (a === 0 && wait[i] > 0) wait[i] -= D; if (a === 0 && z[i] > INSIDE) { car++; if (oldest < 0 || this.ph[i] < this.ph[oldest]) oldest = i; }
      /* 被撞硬的人站住不動；正在讓開的人不急著走 */ const dz0 = hd[i] > 0; if (dz0) hd[i] -= D; const s = dz0 ? 0 : sp[i] * slow[i] * (part[i] > 0 ? .4 + .6 * fl[i] : 1); if (this.su[i] > 0) this.su[i] -= D; const su = this.su[i] > 0 && !dz0 && a < 4, v = su ? SURGE.speed * (.35 + .65 * slow[i]) : s; let wx = dx[i] * v, wz = dz[i] * v; if (a < 4 && !dz0 && part[i] <= 0) { wx += sx[i]; wz += sz[i]; }
      if (a > 3) { const l = laneAt(x[i], z[i], a); if (l) { const walk = this.go[i] > .1 && k !== UP && i % 3 ? .5 : 0; wx = clamp((l.x + this.go[i] - x[i]) * 3, -1, 1); wz = -l.dir * (BELT + walk); } }
      vx[i] += (wx - vx[i]) * q7; vz[i] += (wz - vz[i]) * q7; let mx = vx[i] * D, mz = vz[i] * D; if (kx[i] || kz[i]) { mx += kx[i] * D; mz += kz[i] * D; kx[i] *= e6; kz[i] *= e6; if (Math.abs(kx[i]) + Math.abs(kz[i]) < .01) kx[i] = kz[i] = 0; }
      // 讓開的人，離開後約一秒慢慢合起來
      if (part[i] > 0) part[i] -= D; else if (px[i] || pz[i]) { const b = Math.min(1, D * 2.6 / JAM.close); fl[i] = Math.max(0, fl[i] - D * 1.5); mx -= px[i] * b; mz -= pz[i] * b; px[i] *= 1 - b; pz[i] *= 1 - b; if (Math.abs(px[i]) + Math.abs(pz[i]) < .02) px[i] = pz[i] = 0; }
      x[i] += mx; z[i] += mz;
    }
    // ---- 玩家 ----
    if (T % 2 === 0) this.#surge(this.P[T / 2 % this.P.length]); for (const p of this.P) this.#player(p);
    this.#hops();
    // ---- 互推兩輪，再推出牆外 ----
    if (!rest) { this.#hash(); const bx = this.bx ??= new Float32Array(m), bz = this.bz ??= new Float32Array(m); bx.set(x); bz.set(z); this.#relax(); for (let i = 0; i < m; i++) { const a = x[i] - bx[i], b = z[i] - bz[i], q = a * a + b * b, M = i < n ? .16 : .09; if (q > M * M) { const k = M / Math.sqrt(q); x[i] = bx[i] + a * k; z[i] = bz[i] + b * k; } }
      for (const p of this.P) { const i = p.i, c = nav.cell(bx[i], bz[i]), u = nav.down.dx[c], v = nav.down.dz[c], f = (x[i] - bx[i]) * u + (z[i] - bz[i]) * v; if (f > 0) { x[i] -= u * f * .85; z[i] -= v * f * .85; } } /* 被後面的人頂到，不會白白往前送 */ for (let q = 0; q < 3; q++) for (const p of this.P) this.#guard(p); } /* 一次最多被擠開幾公分，才不會彈飛 */ const o = { x: 0, z: 0 };
    for (let i = rest ? n : 0; i < m; i++) { if (nav.open(x[i], z[i])) continue; o.x = x[i]; o.z = z[i]; nav.push(o, this.r[i]); if (!nav.ok(o.x, o.z) && !this.#save(i, o)) { o.x = this.lx?.[i] ?? this.hx[i]; o.z = this.lz?.[i] ?? this.hz[i]; } x[i] = o.x; z[i] = o.z; }
    (this.lx ??= new Float32Array(m)).set(x); (this.lz ??= new Float32Array(m)).set(z);
    // 面向
    if (!rest) for (let i = K % 3; i < n; i += 3) if (vx[i] * vx[i] + vz[i] * vz[i] > .06) { let d = Math.atan2(vx[i], vz[i]) - this.yaw[i]; d -= Math.round(d / 6.2832) * 6.2832; this.yaw[i] += d * Math.min(1, D * 16); }
    for (const p of this.P) { const i = p.i; area[i] = areaOf(x[i], z[i]); p.left = this.left(p); const line = EDGE + .5; if (!p.done && area[i] === 0 && z[i] > line) { p.done = this.t - (p.oz < line ? DT * (z[i] - line) / (z[i] - p.oz) : 0); /* 一步之內是哪一刻跨進車廂，計時才準到 0.01 秒 */ p.rank = ++this.boarded; p.left = 0; p.dash = 0; this.events.push({ e: 'board', k: i - n, rank: p.rank }); } p.oz = z[i]; }
    // ---- 人流補充：車廂太滿就讓最早上車的離開，補到最缺人的區 ----
    if (car > CROWD.inCar && oldest >= 0 && (this.lite || T % 3 === 0)) this.#refill(oldest); if (T % 2 === 0) { const i = this.rnd() * n | 0, a = area[i]; if (this.count[a] > this.target[a] * 1.15 && this.P.every(p => hyp(x[i] - x[p.i], z[i] - z[p.i]) > 20)) this.#refill(i); } /* 積太多人又沒人看到的地方，勻到缺人的區 */ if (T % 6 === 0) for (let i = T / 6 % 9 | 0; i < n; i += 9) if (this.kind[i] === UP && area[i] === 3 && z[i] > OZ[3] + BACK - .2) { this.#refill(i); break; }
    if (this.t >= GAME.time || this.P.every(p => p.done)) { this.over = true; this.events.push({ e: 'end' }); }
  }
  /** 連線的訪客用：只先算自己這一位，周圍的人照收到的位置。真正的結果以房主為準 */
  predict(k) {
    const { x, z, r, n, nav } = this, p = this.P[k], i = p.i, X = x[i], Z = z[i]; this.#hash(); this.area[i] = areaOf(X, Z); this.#player(p);
    let a = 0, b = 0; const A = p.ghost > 0 ? .3 : p.press > 0 || p.act ? .4 : .9 + (MOVE.heavy - .9) * p.stuck; this.near(x[i], z[i], .6, j => { if (j === i || j >= n) return; const u = x[i] - x[j], v = z[i] - z[j], d = hyp(u, v) || .01, o = r[i] + r[j] - d; if (o > 0) { a += u / d * o * A / (A + 1); b += v / d * o * A / (A + 1); } });
    const q = Math.min(1, .09 / (hyp(a, b) || 1)), o = { x: x[i] + a * q, z: z[i] + b * q }; nav.push(o, r[i]); if (nav.ok(o.x, o.z)) { x[i] = o.x; z[i] = o.z; } else if (!nav.ok(x[i], z[i])) { x[i] = X; z[i] = Z; } this.#guard(p, true); this.area[i] = areaOf(x[i], z[i]); p.left = this.left(p);
  }
  /** 這一波往哪邊推：只看時間和座位，房主和訪客算出來一樣。回傳 0 表示現在沒有人潮 */
  wave(k) { const u = this.t / SURGE.every + k * .37 + .35, n = Math.floor(u); return (u - n) * SURGE.every < SURGE.on ? (Math.imul(n * 7 + k * 13 + 5, 2654435761) >>> 16 & 1 ? 1 : -1) : 0; }
  /** 後方人潮：背後的人一起加速往前擠；人不夠就把很遠、沒人看得到的人調到後面來 */
  #surge(p) {
    const k = p.i - this.n, { x, z, n, nav } = this, X = x[p.i], Z = z[p.i], L = nav.down.L; if (p.done || this.area[p.i] > 3 || !this.wave(k)) return; let c = 0;
    this.near(X, Z, SURGE.back, j => { if (j >= n || this.kind[j] === UP || this.area[j] > 3 || this.area[j] === 0 && this.kind[j] === IDLE) return; const l = L[nav.cell(x[j], z[j])] - p.left; if (l < .2 || l > SURGE.back + 2) return; c++; if (this.kind[j] === IDLE) this.kind[j] = DOWN; this.wait[j] = Math.min(this.wait[j], 0); this.su[j] = 1.2; });
    if (c >= SURGE.size) return; let u = X, v = Z, q = 0; for (; q < 36; q++) { const c = nav.cell(u, v), a = nav.up.dx[c], b = nav.up.dz[c]; if (!a && !b || !nav.ok(u + a * .5, v + b * .5)) break; u += a * .5; v += b * .5; if (q > 16 && this.#hidden(u, v)) break; }
    for (let w = 0; w < SURGE.add; w++) { const s = nav.spot(this.rnd, u - 1.3, u + 1.3, v - 1.3, v + 1.3); if (!s || !this.#hidden(...s)) continue; let i = -1; for (let t = 0; t < 14 && i < 0; t++) { const j = this.rnd() * n | 0, a = this.area[j]; if (a < 4 && this.su[j] <= 0 && this.count[a] > this.target[a] * .8 && this.P.every(o => hyp(x[j] - x[o.i], z[j] - z[o.i]) > 20)) i = j; } if (i < 0) return; this.#ped(i, s[0], s[1], areaOf(...s)); this.kind[i] = DOWN; this.su[i] = 3; this.lx[i] = s[0]; this.lz[i] = s[1]; }
  }
  /** 這個點每位玩家都看不到：17 公尺外，或 9 公尺外而且有牆擋住；起點後方的入口在鏡頭背後，3 公尺就好 */
  #hidden(u, v) { const door = areaOf(u, v) === 3 && v > OZ[3] + BACK; return this.P.every(p => { const X = this.x[p.i], Z = this.z[p.i], d = hyp(u - X, v - Z); if (d > 17 || door && d > 3) return true; if (d < 9) return false; for (let t = .5; t < d; t += .4) if (!this.nav.ok(X + (u - X) * t / d, Z + (v - Z) * t / d)) return true; return false; }); }
  /** 掉出可走範圍（被擠進牆角）時，找旁邊最近的可走點 */
  #save(i, o) { for (let r = .12; r < .7; r += .12) for (let k = 0; k < 8; k++) { const a = o.x + Math.cos(k * .785) * r, b = o.z + Math.sin(k * .785) * r; if (this.nav.ok(a, b) && areaOf(a, b) === areaOf(o.x, o.z) && (!this.lx || hyp(a - this.lx[i], b - this.lz[i]) < .8)) { o.x = a; o.z = b; return true; } } return false; }
  /** 補人的位置：每一區分散幾處，有轉角擋住的玩家離 14 公尺、沒遮蔽的離 20 公尺以上才補；起點後面 7 公尺 */
  #refill(i) { let b = null, v = -1e9; for (const s of FILL) { let near = 9e9; for (const p of this.P) near = Math.min(near, hyp(this.x[p.i] - s[0], this.z[p.i] - s[1])); if (near < (s[3] || 7)) continue; const d = this.target[s[2]] - this.count[s[2]] + this.rnd() * 8; if (d > v) { v = d; b = s; } } if (!b) return; const s = this.nav.spot(this.rnd, b[0] - .7, b[0] + .7, b[1] - .7, b[1] + .7); if (!s) return; this.#ped(i, s[0], s[1], b[2]); if (this.kind[i] !== DOWN) this.kind[i] = DOWN; this.lx[i] = s[0]; this.lz[i] = s[1]; }

  #player(p) {
    const { x, z, vx, vz, kx, kz, n } = this, i = p.i, dn = v => Math.max(0, v - DT); p.stag = dn(p.stag); p.safe = dn(p.safe); p.hard = dn(p.hard); p.press = dn(p.press); p.busy = dn(p.busy); p.open = dn(p.open); if (p.done) { p.mx = p.mz = p.rx = p.rz = 0; p.push = false; }
    const ml = hyp(p.mx, p.mz); /* lean：想走卻多久沒前進。超過 1 秒就放行 1.5 秒，不讓傘把自己困在窄口 */ if (p.lean > 1) p.lean = p.lean - DT / 1.5 > 1 ? p.lean - DT / 1.5 : 0; else if (ml < .3 || hyp(x[i] - p.gx, z[i] - p.gz) > .35) { p.gx = x[i]; p.gz = z[i]; p.lean = 0; } else if ((p.lean += DT) >= 1) p.lean = 2; if (ml > .1) { p.ux = p.mx / ml; p.uz = p.mz / ml; } const fx = p.ux, fz = p.uz;
    if (p.push && p.dash <= 0 && p.busy <= 0 && p.hard <= 0 && p.stag <= 0) { p.shoves++; p.dash = PUSH.time; p.busy = PUSH.time + PUSH.after; this.events.push({ e: 'push', k: i - n, x: x[i], z: z[i] }); } p.push = false; /* 沒有冷卻，但上一次的動作（衝、撞到停住、收腳）做完才能再衝 */
    const lane = laneAt(x[i], z[i], this.area[i]), rod = p.act = !p.done && p.stag <= 0 && (Math.abs(p.rx) > .2 || p.rz > .3);
    // 前面有幾個人擋著
    let c = 0; this.near(x[i] + fx * .45, z[i] + fz * .45, .5, j => { if (j === i) return; const a = x[j] - x[i], b = z[j] - z[i], f = a * fx + b * fz; if (f > .1 && f < .85 && Math.abs(a * fz - b * fx) < .42) c++; }); p.ahead += (c - p.ahead) * .25; let w = 0; this.near(x[i], z[i], MOVE.around, j => { if (j < n && hyp(x[j] - x[i], z[j] - z[i]) < MOVE.around) w++; }); p.dens += (w - p.dens) * .2;
    const top = lane ? MOVE.escalator : MOVE.speed; let s = top * Math.max(MOVE.slowest, Math.max(0, 1 - c * MOVE.drag) * (1 - Math.max(0, p.dens - 1) * MOVE.each)); /* 只用走的：旁邊人多又有人擋著，就幾乎推不動 */ p.stuck = 0; if (!lane && !rod && p.press <= 0 && p.dash <= 0) { const q = p.stuck = clamp((p.dens - MOVE.wade[0]) / (MOVE.wade[1] - MOVE.wade[0]), 0, 1) * clamp(p.ahead * 1.6, 0, 1); s = Math.min(s, top * (1 + (MOVE.stall - 1) * q)); } if (rod) s = Math.min(top, Math.max(s, top * ROD.speed * (lane ? 1.5 : 1) * Math.max(.5, 1 - c * .2))); if (p.press > 0) s = Math.max(s, Math.min(top, this.creep * (p.open > 0 ? ROD.gain : 1))); if (p.ghost > 0) s = Math.max(s, top * STUCK.speed); if (p.stag > 0) s *= .4; if (p.hard > 0) s = 0; const wx = p.mx * s, wz = p.mz * s;
    if (p.dash > 0) { p.dash -= DT; const v = PUSH.dist / PUSH.time; vx[i] = fx * v; vz[i] = fz * v; this.#bump(p, fx, fz); } else { const q = p.hard > 0 ? 1 : Math.min(1, MOVE.accel * DT); vx[i] += (wx - vx[i]) * q; vz[i] += (wz - vz[i]) * q; }
    /* 後面的人潮頂上來：大多往旁邊推 */ let sx = 0, sz = 0; const sd = !p.done && this.area[i] < 4 ? this.wave(i - n) : 0;
    if (sd) { const c = this.nav.cell(x[i], z[i]), u = this.nav.down.dx[c], v = this.nav.down.dz[c]; let b = 0; this.near(x[i], z[i], .75, j => { if (j < n && this.su[j] > 0) { const a = x[j] - x[i], d = z[j] - z[i]; if (a * a + d * d < .56 && a * u + d * v < .1) b++; } }); const w = Math.min(SURGE.push, b * SURGE.each), f = Math.sqrt(1 - SURGE.side ** 2) * .5; sx = (v * sd * SURGE.side + u * f) * w; sz = (-u * sd * SURGE.side + v * f) * w; }
    const e = Math.exp(-6 * DT), belt = lane ? -lane.dir * BELT : 0, mx = (vx[i] + kx[i] + sx) * DT, mz = (vz[i] + kz[i] + sz + belt) * DT; kx[i] *= e; kz[i] *= e; const k = Math.max(1, Math.ceil(hyp(mx, mz) / .07)), o = { x: x[i], z: z[i] };
    for (let q = 0; q < k; q++) { if (p.dash > 0 && this.#wall(i, o.x, o.z, fx, fz)) { x[i] = o.x; z[i] = o.z; this.#slam(p, fx, fz); break; } o.x += mx / k; o.z += mz / k; this.nav.push(o, this.r[i]); } x[i] = o.x; z[i] = o.z; if (p.dash <= 0 && p.hard <= 0 && hyp(vx[i], vz[i]) > MOVE.speed) { vx[i] *= .35; vz[i] *= .35; }
    if (ml > .1 && p.dash <= 0 && p.hard <= 0) { let d = Math.atan2(fx, fz) - this.yaw[i]; d -= Math.round(d / 6.2832) * 6.2832; this.yaw[i] += clamp(d * Math.min(1, DT * 12), -.3, .3); }
    // 持續往前推：硬化過後，前面的人慢慢往兩側流開
    if (ml > .3 && p.dash <= 0 && !p.done) this.#yield(p, fx, fz, p.ghost > 0 ? 2 : p.press > 0 ? 1 : JAM.walk); this.#rod(p);
    // 防卡死：想走卻一直沒前進，身體縮小、前面的人加快讓開（不會穿過人）
    const slow = 1 - (1 - STUCK.crowd) * p.stuck, L = hyp(x[i] - p.mark[0], z[i] - p.mark[1]); if (L > STUCK.move || ml < .3) { p.mark = [x[i], z[i]]; p.slim = Math.max(0, p.slim - DT * (ml < .3 ? 1 : 2)); } else p.slim += DT * slow; { const c = this.nav.cell(x[i], z[i]), f = this.nav.down; if (p.left < p.best - .5 || p.left > p.best + 4) { p.best = p.left; p.idle = 0; } else if (ml > .3 && fx * f.dx[c] + fz * f.dz[c] > .3) p.idle += DT * slow; if (p.idle > STUCK.far) { p.idle = 0; p.slim = 9; } } if (p.slim > STUCK.after) { p.ghost = STUCK.keep; p.slim = 0; } p.ghost = Math.max(0, p.ghost - DT); this.r[i] = p.ghost > 0 ? STUCK.slim : MOVE.r;
  }
  #move(j, a, b) { this.x[j] += a; this.z[j] += b; if (j >= this.n) return; this.px[j] = clamp(this.px[j] + a, -1, 1); this.pz[j] = clamp(this.pz[j] + b, -1, 1); this.part[j] = .12; }
  /** 這個人現在最快能流多快：剛被撞硬幾乎不動，之後慢慢加速，越擠越慢 */
  #give(j, v) { if (this.hd[j] > 0) return .03; this.fl[j] = Math.min(1, this.fl[j] + DT / JAM.ramp); return v * (.15 + .85 * this.fl[j]) / (1 + this.dn[j] * JAM.dense); }
  /** 衝的時候，正前方是不是已經碰到路人 */
  #wall(i, X, Z, fx, fz) { let hit = false; const R = MOVE.r + CROWD.r + .03; this.near(X, Z, R, j => { if (j >= this.n || hit) return; const a = this.x[j] - X, b = this.z[j] - Z, d = hyp(a, b); if (d < R && a * fx + b * fz > d * .6) hit = true; }); return hit; }
  /** 猛撞：自己停住，前面一圈人瞬間變硬 */
  #slam(p, fx, fz) { const { x, z, vx, vz, hd, fl, n } = this, i = p.i, soft = p.press > 0; /* 人已經在讓了又撞一次：只會慢下來，不會整個重來 */ p.dash = 0; p.hard = soft ? .15 : JAM.hard; p.press = JAM.hard + JAM.press; vx[i] = vz[i] = 0; this.near(x[i] + fx * .5, z[i] + fz * .5, .9, j => { if (j >= n) return; const a = x[j] - x[i], b = z[j] - z[i]; if (a * fx + b * fz > 0 && a * a + b * b < 1.3) { hd[j] = soft ? .12 : JAM.hard; fl[j] = soft ? fl[j] * .6 : 0; vx[j] = vz[j] = 0; } const d = hyp(a, b) || .01; if (d < 1.05) { const front = d < .72 && a * fx + b * fz > d * .5; if (this.#scare(j, front ? SCARE.hit : SCARE.near, a / d, b / d, i - n) && front) { this.kx[j] += a / d * SCARE.back * 6; this.kz[j] += b / d * SCARE.back * 6; } } }); this.events.push({ e: 'block', k: i - n, x: x[i] + fx * .35, z: z[i] + fz * .35 }); }
  /** 前面的人往比較近的那一側讓開，中間露出一條窄縫 */
  #yield(p, fx, fz, k) { const { x, z, n } = this, i = p.i, H = JAM.half; this.near(x[i] + fx * .5, z[i] + fz * .5, .9, j => { if (j >= n) return; const a = x[j] - x[i], b = z[j] - z[i], f = a * fx + b * fz, l = a * fz - b * fx; if (f < .05 || f > JAM.reach || Math.abs(l) > H) return; const q = l < -.03 || l < .03 && j & 1 ? -1 : 1, v = this.#give(j, JAM.flow * k) * DT; const g = k > 1 ? .9 : .2; this.#move(j, fz * q * v + fx * v * g, -fx * q * v + fz * v * g); }); }
  /** 嚇到：v 是程度，(a, b) 是他被推的方向；同一個人有冷卻。畫面收到 scare 事件才播動作，規則不記動作 */
  #scare(j, v, a, b, by) { if (j >= this.n || this.t < this.scT[j]) return false; this.scT[j] = this.t + SCARE.cool; this.events.push({ e: 'scare', i: j, k: by, v, x: a, z: b }); return true; }
  /** 傘碰到他：往 (a, b) 閃開一小步，最多 d 公尺。一下只算一次，按住不放不會再動；接下來幾格由 #hops 慢慢移過去 */
  #tap(j, p, a, b, d = ROD.hop) { const t = this.t; if (this.by[j] === p.beat || t < this.hopT[j]) return; this.by[j] = p.beat; p.open = ROD.open; this.hopT[j] = t + ROD.again; if (!this.hop[j]) this.hopL.push(j); this.hop[j] = j < this.n ? d : d * .5; this.hax[j] = a; this.haz[j] = b; if (j >= this.n) return; const h = Math.max(0, this.heat[j] - (t - this.ht[j]) * SCARE.calm); this.ht[j] = t; this.heat[j] = Math.min(1, h + SCARE.more); this.#scare(j, Math.min(1, SCARE.tap + h), a, b, p.i - this.n); }
  /** 正在閃開的人：平順地移過去，後面有人就慢，離原本的位置太遠就不再動 */
  #hops() { const L = this.hopL, { x, z, px, pz, hop, hax, haz, n } = this; for (let q = L.length - 1; q >= 0; q--) { const j = L[q], a = hax[j], b = haz[j]; let v = ROD.flow * (this.hd[j] > 0 ? .4 : 1) * clamp((ROD.carry - px[j] * a - pz[j] * b) / .1, 0, 1); this.near(x[j] + a * .5, z[j] + b * .5, .28, k => { if (k !== j && hyp(x[k] - x[j] - a * .5, z[k] - z[j] - b * .5) < .28) v *= .55; }); hop[j] -= ROD.flow * DT; /* 時間到就停，被擋住的部分不補 */ const X = x[j] + a * v * DT, Z = z[j] + b * v * DT; if (v > 0 && this.nav.ok(X, Z)) { this.#move(j, a * v * DT, b * v * DT); if (j < n) { this.part[j] = ROD.keep; this.vx[j] = this.vz[j] = 0; this.hx[j] = x[j]; this.hz[j] = z[j]; } } if (hop[j] <= 0) { hop[j] = 0; L[q] = L[L.length - 1]; L.pop(); } } }
  /** 雨傘棍，角度 rb 以玩家正前方為準（負的是右邊）。揮：碰到人就被卡住，只能慢慢帶開一點；戳：戳進縫裡會把兩邊的人撐開，戳在身上就頂住 */
  #rod(p) {
    const { x, z, n, px, pz } = this, i = p.i, yaw = this.yaw[i], to = (v, w, d) => v + clamp(w - v, -d, d), was = p.jam, wrap = a => a - Math.round(a / 6.2831853) * 6.2831853, act = p.act, poke = act && p.rz > .3; p.jam = false; if (act) p.rodT += DT; { const how = !act ? 0 : poke ? 2 : p.rx > 0 ? 1 : -1; if (how && how !== p.how) p.beat = ++this.beat; p.how = how; } /* 每揮、每戳都是新的一下 */
    // 傘記住自己的方向：人轉身時傘慢慢跟上，一樣會被旁邊的人擋住
    let rb = clamp(wrap(p.ra - yaw), -GRIP.right, GRIP.left), goal = act ? -clamp(p.rx, -1, 1) * ROD.arc : 0; const X0 = x[i], Z0 = z[i], sy = Math.sin(yaw), cy = Math.cos(yaw), q = this.gq ??= [0, 0]; if (!this.nav.open(X0, Z0) || !this.nav.open(X0 + sy * .7, Z0 + cy * .7)) goal = this.#clear(X0, Z0, yaw, goal, rb);
    const hand = e => ROD.len * e - GRIP.long; const nar = narrow(X0, Z0); grip(rb, hand(p.re), q, nar); let X = X0 - cy * q[0] + sy * q[1], Z = Z0 + sy * q[0] + cy * q[1], s = Math.sin(yaw + rb), c = Math.cos(yaw + rb); const d = goal - rb, step = clamp(d * 10, -ROD.turn, ROD.turn) * DT, sg = step < 0 ? -1 : 1, L = []; let ext = to(p.re, poke ? 1 : ROD.rest, DT / ROD.out), cut = 1;
    this.near(X + s * .7, Z + c * .7, 1.1, j => { if (j === i || j >= n && this.P[j - n].done) return; if ((x[j] - X) * s + (z[j] - Z) * c > .1) L.push(j); });
    // 揮：f 是沿著傘多遠，l 是離傘多遠（正的在轉動方向那側）
    if (Math.abs(d) > .002) { const full = Math.abs(step), far = ROD.len * p.re; let w = full; for (const j of L) { const a = x[j] - X, b = z[j] - Z, f = a * s + b * c, l = (a * c - b * s) * sg, r1 = this.#girth(j, c * sg, -s * sg) - .01; if (f < .15 || f > far + .25 || l > r1 + w * f) continue;
        if (l < -.05) { if (act && f > .4 && l > -.5 && Math.abs(rb) < .5) this.#tap(j, p, c * sg, -s * sg); continue; } /* 正前方的人被順手帶過去 */ if (act) this.#tap(j, p, c * sg, -s * sg); let v = 0; if (!act) { v = ROD.soft * clamp((ROD.hop - (px[j] * c - pz[j] * s) * sg) / .1, 0, 1); if (v > 0) this.#move(j, c * sg * v * DT, -s * sg * v * DT); } w = Math.min(w, (Math.max(0, l - r1) + v * DT) / f); }
      if (act && w < full * .35) p.jam = true; rb += w * sg; s = Math.sin(yaw + rb); c = Math.cos(yaw + rb); }
    // 戳：傘沿著這條線伸出去，碰到身體就停。縫裡兩邊的人各閃開一小步；戳在身上的人往後縮一點
    for (const j of L) { const a = x[j] - X, b = z[j] - Z, f = a * s + b * c, l = a * c - b * s, h = Math.abs(l); if (f < .18 || h > ROD.hole) continue; const q = l < 0 || !l && j & 1 ? -1 : 1, side = this.#girth(j, c * q, -s * q), body = h < ROD.miss, face = (f - this.#girth(j, s, c) * Math.sqrt(Math.max(0, 1 - h * h / side / side))) / ROD.len; if (h < side) { cut = Math.min(cut, face); if (poke && body && face < 1) p.jam = true; }
      if (poke && face < ext + .08) body ? this.#tap(j, p, s, c, ROD.hop * .5) : this.#tap(j, p, c * q, -s * q, Math.min(ROD.hop, ROD.hole - h)); }
    ext = Math.min(ext, Math.max(ROD.least, cut)); for (let t = .5; t < ROD.len * ext; t += .08) if (this.#solid(X + s * t, Z + c * t)) { ext = Math.max(ROD.least, (t - .08) / ROD.len); break; } p.re = ext; p.rb = rb; p.ra = yaw + rb; if (p.jam && !was) this.events.push({ e: 'poke', k: i - n, x: X + s * ext * ROD.len, z: Z + c * ext * ROD.len });
  }
  /** 傘往 (nx, nz) 推，碰到他的表面時離他的中心多遠：看他面向哪裡，側面、前面（手裡有東西）、後面（背包）厚薄不同 */
  #girth(j, nx, nz) { const B = j < this.n ? BODY[this.model[j]] || BODY[0] : ME, a = this.yaw[j], S = Math.sin(a), C = Math.cos(a), u = (nx * C - nz * S) * B[0], v = nx * S + nz * C, w = v * (v < 0 ? B[1] : B[2]); return GRIP.r + .04 + Math.sqrt(u * u + w * w); }
  /** 這一點放傘會不會碰到牆或柱子 */
  #solid(X, Z) { const r = GRIP.r; for (const [a, b, c, d] of this.nav.near(X, Z)) if (X > a - r && X < b + r && Z > c - r && Z < d + r) return true; return false; }
  /** 附近有牆：挑離想要的方向最近、傘收到最短也放得下的角度 */
  #clear(X0, Z0, yaw, goal, rb) { const sy = Math.sin(yaw), cy = Math.cos(yaw), q = [0, 0], nar = narrow(X0, Z0), fit = a => { grip(a, 0, q, nar); const X = X0 - cy * q[0] + sy * q[1], Z = Z0 + sy * q[0] + cy * q[1], s = Math.sin(yaw + a), c = Math.cos(yaw + a); for (const t of [.2, .36, .52, .66, .76]) if (this.#solid(X + s * t, Z + c * t)) return false; return true; }; if (fit(goal)) return goal; const g = rb > goal ? 1 : -1; for (let k = .1; k < 3; k += .1) for (const e of [g, -g]) { const a = goal + k * e; if (a <= GRIP.left && a >= -GRIP.right && fit(a)) return a; } return goal; }
  /** 傘本身佔位置：附近的人不能站進傘裡。自己走過去的由自己退回來，別人擠過來的由他輕輕讓開 */
  #guard(p, only) {
    if (p.done) return; const { x, z, n } = this, i = p.i, q = this.gq ??= [0, 0], yaw = this.yaw[i], rb = p.rb, s = Math.sin(p.ra), c = Math.cos(p.ra), sy = Math.sin(yaw), cy = Math.cos(yaw); grip(rb, ROD.len * p.re - GRIP.long, q, narrow(x[i], z[i])); const ox = -cy * q[0] + sy * q[1], oz = sy * q[0] + cy * q[1], g = only ? 0 : ROD.give[p.act || p.press > 0 || p.dash > 0 ? 1 : 0], end = ROD.len * ROD.least - GRIP.r * .6; let mx = 0, mz = 0;
    this.near(x[i] + ox + s * .4, z[i] + oz + c * .4, .95, j => { if (j === i || j >= n && this.P[j - n].done) return; const a = x[j] - x[i] - ox, b = z[j] - z[i] - oz, f = clamp(a * s + b * c, .2, end), u = a - s * f, v = b - c * f, d = hyp(u, v), nx = d > .01 ? u / d : s, nz = d > .01 ? v / d : c, e = this.#girth(j, nx, nz) - d; if (e <= 0) return; const k = j < n ? g : g * .5, m = Math.min(ROD.shove, e * k); let left = e; if (!only && m > 0) { const X = x[j] + nx * m, Z = z[j] + nz * m; if (this.nav.ok(X, Z)) { x[j] = X; z[j] = Z; left = e - m; } else if (this.nav.ok(x[j], Z)) { z[j] = Z; left = e - m * nz * nz; } else if (this.nav.ok(X, z[j])) { x[j] = X; left = e - m * nx * nx; } } /* 他退不了的部分，由拿傘的人自己退 */ mx -= nx * left; mz -= nz * left; });
    let wx = 0, wz = 0, W = 0; if (p.lean < 1 && (!this.nav.open(x[i] + ox + s * .4, z[i] + oz + c * .4) || !this.nav.open(x[i], z[i]))) for (const t of [.25, .42, .6, .78]) { const X = x[i] + ox + s * t, Z = z[i] + oz + c * t, r = GRIP.r; for (const [a, b, e, f] of this.nav.near(X, Z)) { if (X <= a - r || X >= b + r || Z <= e - r || Z >= f + r) continue; const q = [X - a + r, b + r - X, Z - e + r, f + r - Z], k = q.indexOf(Math.min(...q)); if (q[k] > W) { W = q[k]; wx = k === 0 ? -W : k === 1 ? W : 0; wz = k === 2 ? -W : k === 3 ? W : 0; } } } /* 傘碰到牆：人先停住，等傘轉開 */
    
    const l = hyp(mx, mz), top = p.lean < 1 ? ROD.yield : 0, k = l > top ? top / l : 1, w1 = W > .14 ? .14 / W : 1; mx = mx * k + wx * w1; mz = mz * k + wz * w1; if (l + W > 0) { const o = { x: x[i] + mx, z: z[i] + mz }; this.nav.push(o, this.r[i]); if (this.nav.ok(o.x, o.z)) { x[i] = o.x; z[i] = o.z; } } }
  /** 衝刺碰到別的玩家：推開約 1.5 公尺 */
  #bump(p, fx, fz) { const { x, z, kx, kz, n } = this, i = p.i; for (const o of this.P) { const j = o.i; if (j === i || o.safe > 0 || o.done || o.dash > 0) continue; let a = x[j] - x[i], b = z[j] - z[i]; const d = hyp(a, b) || .01; if (d > PUSH.hitRange) continue; a /= d; b /= d; if (a * fx + b * fz < -.35) continue; const side = a * fz - b * fx < 0 ? -1 : 1; let ux = a * .4 + fz * side + fx * .35, uz = b * .4 - fx * side + fz * .35; const l = hyp(ux, uz); ux /= l; uz /= l; kx[j] = ux * PUSH.hit * 6; kz[j] = uz * PUSH.hit * 6; o.stag = PUSH.stagger; o.safe = PUSH.safe; o.hits++; this.events.push({ e: 'hit', k: j - n, by: i - n, x: x[j], z: z[j] }); } }
  /** 重疊的人互相推開；誰比較推得動由 w 決定 */
  #relax() {
    const { x, z, r, n, m } = this, H = this.head, N = this.next, W = this.w ??= new Float32Array(m), PAIR = m * 8, A2 = this.pa ??= new Uint16Array(PAIR), B2 = this.pb ??= new Uint16Array(PAIR); let np = 0; for (let i = 0; i < n; i++) W[i] = this.hd[i] > 0 ? .04 : this.su[i] > 0 ? .3 : this.kind[i] === IDLE ? .45 : 1; const G = GAP.w, S = GAP.soft; for (const p of this.P) W[p.i] = p.done ? .5 : p.ghost > 0 ? .3 : p.press > 0 || p.act ? .4 : .9 + (MOVE.heavy - .9) * p.stuck;
    for (let v = 0; v < GH; v++) for (let u = 0; u < GW; u++) { const h = H[v * GW + u]; if (h < 0) continue; const e1 = u < GW - 1 ? H[v * GW + u + 1] : -1, dn = v < GH - 1, e2 = dn && u ? H[(v + 1) * GW + u - 1] : -1, e3 = dn ? H[(v + 1) * GW + u] : -1, e4 = dn && u < GW - 1 ? H[(v + 1) * GW + u + 1] : -1;
      for (let i = h; i >= 0; i = N[i]) for (let e = 0; e < 5; e++) for (let j = e === 0 ? N[i] : e === 1 ? e1 : e === 2 ? e2 : e === 3 ? e3 : e4; j >= 0; j = N[j]) { const a = x[j] - x[i], b = z[j] - z[i], q = a * a + b * b; if (q >= .46) continue; const t = r[i] + r[j], R = i < n && j < n ? t + G : t; if (np < PAIR) { A2[np] = i; B2[np++] = j; } if (q >= R * R) continue; const d = Math.sqrt(q) || .001, A = W[i], B = W[j], k = (d < t ? t - d + (R - t) * S : (R - d) * S) / d * .8 / (A + B); x[i] -= a * k * A; z[i] -= b * k * A; x[j] += a * k * B; z[j] += b * k * B; } } // 路人之間多留一條縫，但只是輕輕推開，擠的時候還是會靠近
    for (let t = 0; t < np; t++) { const i = A2[t], j = B2[t], a = x[j] - x[i], b = z[j] - z[i], R = r[i] + r[j], q = a * a + b * b; if (q >= R * R) continue; const d = Math.sqrt(q) || .001, A = W[i], B = W[j], k = (R - d) / d * .8 / (A + B); x[i] -= a * k * A; z[i] -= b * k * A; x[j] += a * k * B; z[j] += b * k * B; } // 第二輪只看第一輪靠得很近的那些
  }

  /** 給畫面和之後連線用的精簡狀態：位置 1 公分、方向 1/255 圈 */
  pack() { const { n, m, x, z, yaw, vx, vz } = this, np = m - n, b = new ArrayBuffer(12 + m * 8 + np * 10), d = new DataView(b), S = new Int16Array(b, 12, m * 4), B = new Uint8Array(b, 12, m * 8); d.setUint16(0, n); d.setUint8(2, np); d.setUint8(3, this.over ? 1 : 0); d.setFloat32(4, this.t); d.setUint32(8, this.tick); let o = 12 + m * 8;
    for (let i = 0; i < m; i++) { const s = i * 4, q = i * 8; S[s] = Math.round(x[i] * 100); S[s + 1] = Math.round(z[i] * 100); B[q + 4] = Math.round(yaw[i] * 40.7437) & 255; B[q + 5] = Math.min(255, Math.sqrt(vx[i] * vx[i] + vz[i] * vz[i]) * 28 + .5); B[q + 6] = this.model[i]; B[q + 7] = i < n ? (this.su[i] > 0 ? 4 : 0) | (this.hd[i] > 0 ? 1 : 0) | (this.fl[i] > .02 ? 2 : 0) : 0; }
    for (const p of this.P) { d.setUint8(o + 1, Math.round(p.re * 255)); d.setUint8(o + 2, (p.dash > 0 ? 1 : 0) | (p.stag > 0 ? 2 : 0) | (p.done ? 4 : 0) | (p.hard > 0 ? 8 : 0) | (p.press > 0 ? 16 : 0) | (p.jam ? 32 : 0) | (p.act ? 64 : 0)); d.setUint8(o + 3, p.rank); d.setUint16(o + 4, Math.round(p.left * 100)); d.setUint16(o + 6, Math.round(p.done * 100)); d.setUint8(o + 8, Math.round(p.ra * 40.7437) & 255); o += 10; } return b; }
}
/** pack() 的反向：回傳畫面要用的陣列 */
export function unpack(b) { const d = new DataView(b), n = d.getUint16(0), np = d.getUint8(2), m = n + np, v = { n, m, over: d.getUint8(3) === 1, t: d.getFloat32(4), tick: d.getUint32(8), x: new Float32Array(m), z: new Float32Array(m), yaw: new Float32Array(m), sp: new Float32Array(m), model: new Uint8Array(m), fl: new Uint8Array(m), P: [] }, S = new Int16Array(b, 12, m * 4), B = new Uint8Array(b, 12, m * 8); let o = 12 + m * 8;
  for (let i = 0; i < m; i++) { const s = i * 4, q = i * 8; v.x[i] = S[s] / 100; v.z[i] = S[s + 1] / 100; v.yaw[i] = B[q + 4] / 40.7437; v.sp[i] = B[q + 5] / 28; v.model[i] = B[q + 6]; v.fl[i] = B[q + 7]; }
  for (let k = 0; k < np; k++, o += 10) { const f = d.getUint8(o + 2); v.P.push({ i: n + k, re: d.getUint8(o + 1) / 255, ra: d.getUint8(o + 8) / 40.7437, dash: !!(f & 1), hard: !!(f & 8), press: !!(f & 16), jam: !!(f & 32), act: !!(f & 64), stag: !!(f & 2), done: f & 4 ? d.getUint16(o + 6) / 100 : 0, rank: d.getUint8(o + 3), left: d.getUint16(o + 4) / 100 }); } return v; }
