// 電腦對手：沿流向圖走，像真人一樣往前看哪邊有空隙就往哪邊鑽，走不動才用雨傘或擠。
import { PUSH, MOVE, UMB } from './config.js';
import { CARS, laneAt, areaOf } from './space.js';
const ANG = [0, .3, -.3, .6, -.6, .95, -.95, 1.3, -1.3];
/** style：'none' 照直走都不用、'gap' 專找空隙不用技能、'wall' 貼牆找空隙不用技能、'umb' 只用雨傘、'push' 只用擠、'both' 都用；eff 是反應好不好（0～1） */
export class Bot {
  constructor(k, style = 'both', eff = .85, rnd = Math.random) { Object.assign(this, { k, style, eff, rnd, n: k, ax: 1, az: 0, umb: false, save: 0, side: rnd() < .5 ? -1 : 1 }); }
  /** 往某方向看出去，幾公尺內沒有人和牆（最多 3 公尺） */
  clear(sim, i, ux, uz) { const x = sim.x[i], z = sim.z[i]; let d = 3; sim.near(x + ux * 1.5, z + uz * 1.5, 1.9, j => { if (j === i) return; const a = sim.x[j] - x, b = sim.z[j] - z, f = a * ux + b * uz; if (f > .05 && f < d && Math.abs(a * uz - b * ux) < .42) d = f; }); for (let s = .3; s < d; s += .3) if (!sim.nav.ok(x + ux * s, z + uz * s)) { d = s - .3; break; } return d; }
  think(sim) {
    const p = sim.P[this.k], i = p.i, R = this.rnd; if (p.done) return { mx: 0, mz: 0 }; let push = false;
    if (this.n++ % 5 === 0) {
      if (this.n < 8) { let b = 0, v = 9e9; CARS.forEach((c, k) => { const d = (30 - c) + R() * 7; if (d < v) { v = d; b = k; } }); sim.door[i] = b; sim.off[i] = 0; sim.go[i] = .24; }
      sim.steer(i); const fx = sim.dx[i], fz = sim.dz[i], x = sim.x[i], z = sim.z[i], a = areaOf(x, z), lane = laneAt(x, z, a), tight = a > 3 || (a === 1 && Math.abs(x - 20) < 2.8) || (a === 0 && z > 1.2) || this.style === 'none';
      let best = 0, top = -9; for (const t of tight ? [0] : ANG) { const c = Math.cos(t), s = Math.sin(t), ux = fx * c - fz * s, uz = fx * s + fz * c; let w = this.clear(sim, i, ux, uz) * (.35 + .65 * c); if (this.style === 'wall') w += uz * this.side * .5; w += R() * (1 - this.eff) * .8; if (w > top) { top = w; best = t; } }
      if (this.style === 'wall' && top < .6 && R() < .05) this.side *= -1; const c = Math.cos(best), s = Math.sin(best); this.ax = fx * c - fz * s; this.az = fx * s + fz * c;
      const v0 = Math.max(MOVE.slowest, (1 - p.ahead * MOVE.drag) * (1 - Math.max(0, p.dens - 1) * MOVE.each)), jam = v0 < .5, act = R() < this.eff;
      if (/push|both/.test(this.style) && act) { if (p.st < PUSH.cost) this.save = 1; if (p.st >= PUSH.cost * 2) this.save = 0; if (jam && !this.save && p.dash <= 0) push = true; }
      if (/umb|both/.test(this.style) && act) this.umb = v0 < UMB.speed * (lane ? 1.5 : 1) * .95 && !push; /* 不撐傘走得比較慢時才撐 */ }
    return { mx: this.ax, mz: this.az, umb: this.umb, push };
  }
}
