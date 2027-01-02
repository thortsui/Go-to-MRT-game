// 電腦對手：沿流向圖走，像真人一樣往前看哪邊有空隙就往哪邊鑽，走不動時用雨傘左右撥，前面有空檔才衝。
import { MOVE, ROD, OPEN } from './config.js';
import { CARS, GATE, laneAt, areaOf } from './space.js';
const ANG = [0, .3, -.3, .6, -.6, .95, -.95, 1.3, -1.3];
/** style：'none' 照直走都不用、'gap' 專找空隙不用技能、'wall' 貼牆找空隙不用技能、'umb' 只用雨傘棍、'push' 只用擠、'both' 都用、'mash' 擠一直連按、'all' 再加上開傘和猛甩；eff 是反應好不好（0～1） */
export class Bot {
  constructor(k, style = 'both', eff = .85, rnd = Math.random) { Object.assign(this, { k, style, eff, rnd, n: k, ax: 1, az: 0, rod: false, ph: rnd() * 6, hold: 0, to: 1, wait: 0, side: rnd() < .5 ? -1 : 1 }); }
  /** 往某方向看出去，幾公尺內沒有人和牆（最多 3 公尺） */
  clear(sim, i, ux, uz) { const x = sim.x[i], z = sim.z[i]; let d = 3; sim.near(x + ux * 1.5, z + uz * 1.5, 1.9, j => { if (j === i) return; const a = sim.x[j] - x, b = sim.z[j] - z, f = a * ux + b * uz; if (f > .05 && f < d && Math.abs(a * uz - b * ux) < .42) d = f; }); for (let s = .3; s < d; s += .3) if (!sim.nav.ok(x + ux * s, z + uz * s)) { d = s - .3; break; } return d; }
  /** 某個方向上，傘放進去離兩邊的人多近（公尺）：越大代表縫越寬，接近 0 是正對著人 */
  slit(sim, i, ux, uz) { const x = sim.x[i], z = sim.z[i]; let d = 1; sim.near(x + ux * .7, z + uz * .7, 1, j => { if (j === i) return; const a = sim.x[j] - x, b = sim.z[j] - z, f = a * ux + b * uz; if (f > .15 && f < 1.35) d = Math.min(d, Math.abs(a * uz - b * ux)); }); return sim.nav.ok(x + ux * .5, z + uz * .5) ? d : 0; }
  /** 用傘：走的方向有縫就往前戳；正對著人就往旁邊揮一下，把他帶開 */
  stick(sim, i) { if (!this.rod) return {}; const s = this.slit(sim, i, this.ax, this.az); if (this.hold > 0) this.hold--; else if (s < ROD.miss * 1.6) { this.hold = 12; this.to = this.rnd() < .5 ? -1 : 1; if (this.style === 'all' && this.rnd() < this.eff * .6) return { rx: this.to, rz: 0, flick: this.to }; } return this.n % 15 > 9 ? {} /* 收回來再打下一下 */ : this.hold > 0 ? { rx: this.to, rz: 0 } : { rx: 0, rz: 1 }; }
  /** 手上的道具現在該不該用：拿太久就直接用掉 */
  #now(sim, p) {
    const { x, z } = sim, i = p.i, c = sim.nav.cell(x[i], z[i]), u = sim.nav.down.dx[c], v = sim.nav.down.dz[c], face = Math.sin(sim.yaw[i]) * u + Math.cos(sim.yaw[i]) * v, old = sim.t - this.got > 12; let back = false, by = false; for (const o of sim.P) { if (o === p || o.done) continue; const a = x[o.i] - x[i], b = z[o.i] - z[i], d = Math.hypot(a, b); if (d < 7 && o.left > p.left) back = true; if (d < 4 && o.left < p.left + 1) by = true; }
    return p.item === 'water' ? face > .7 && (p.front > 1.5 || old) : p.item === 'boar' ? face > .9 && sim.area[i] < 4 && (p.front > 1 || old) : p.item === 'banana' ? back || old : by || old;
  }
  think(sim) {
    const p = sim.P[this.k], i = p.i, R = this.rnd; if (p.done) return { mx: 0, mz: 0 }; let push = false;
    if (this.n++ % 5 === 0) {
      if (this.n < 8) { let b = 0, v = 9e9; CARS.forEach((c, k) => { const d = (c - CARS[0]) + R() * 7; if (d < v) { v = d; b = k; } }); sim.door[i] = b; sim.off[i] = 0; sim.go[i] = .24; }
      sim.steer(i); const fx = sim.dx[i], fz = sim.dz[i], x = sim.x[i], z = sim.z[i], a = areaOf(x, z), lane = laneAt(x, z, a), tight = a > 3 || (a === 1 && Math.abs(x - GATE.x) < 2.8) || (a === 0 && z > 1.2) || this.style === 'none';
      let best = 0, top = -9; for (const t of tight ? [0] : ANG) { const c = Math.cos(t), s = Math.sin(t), ux = fx * c - fz * s, uz = fx * s + fz * c; let w = this.clear(sim, i, ux, uz) * (.35 + .65 * c); if (this.style === 'wall') w += uz * this.side * .5; w += R() * (1 - this.eff) * .8; if (w > top) { top = w; best = t; } }
      if (this.style === 'wall' && top < .6 && R() < .05) this.side *= -1; const c = Math.cos(best), s = Math.sin(best); this.ax = fx * c - fz * s; this.az = fx * s + fz * c;
      const v0 = Math.max(MOVE.slowest, Math.max(0, 1 - p.ahead * MOVE.drag) * (1 - Math.max(0, p.dens - 1) * MOVE.each)), jam = v0 < .5, act = R() < this.eff;
      // 擠：沒有體力，但撞到人會停住，所以前面有空位才衝；塞住時偶爾撞一下，之後繼續往前推
      if (this.wait > 0) this.wait--; if (/push|both|all/.test(this.style) && act && !this.wait && p.press <= 0) { const open = this.clear(sim, i, this.ax, this.az); if (open > 1.3 && p.dens > 1 || jam) { push = true; this.wait = jam ? 4 : 1; } }
      if (/umb|both|all/.test(this.style)) { this.rod = act && p.ahead > .6; if (this.rod && !tight) { let b = 0, v = -9; for (const t of ANG) { const q = Math.cos(t), w = Math.sin(t), ux = fx * q - fz * w, uz = fx * w + fz * q, g = Math.min(.5, this.slit(sim, i, ux, uz)) + q * .35 + R() * (1 - this.eff) * .25; if (g > v) { v = g; b = t; } } const q = Math.cos(b), w = Math.sin(b); this.ax = fx * q - fz * w; this.az = fx * w + fz * q; } } }
    if (!p.item) this.got = sim.t; const use = !!p.item && sim.t - this.got > .8 && R() < .08 && this.#now(sim, p);
    if (this.style === 'mash') push = true; return { mx: this.ax, mz: this.az, ...this.stick(sim, i), push, use, open: this.style === 'all' && p.cd <= 0 && sim.t > 7 + this.k % 4 * 2 && p.front > 2 && p.dens > 7 && R() < .05 * this.eff };
  }
}
