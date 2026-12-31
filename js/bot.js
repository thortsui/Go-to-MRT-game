// 電腦對手：沿流向圖走，前面有人就挑比較空的方向，再照自己的習慣用雨傘或擠。
import { PUSH, MOVE, UMB } from './config.js';
import { CARS, laneAt, areaOf } from './space.js';
/** style：'none' 都不用、'umb' 只用雨傘、'push' 只用擠、'both' 都用；eff 是反應好不好（0～1） */
export class Bot {
  constructor(k, style = 'both', eff = .85, rnd = Math.random) { Object.assign(this, { k, style, eff, rnd, n: k, ax: 1, az: 0, umb: false, save: 0 }); }
  think(sim) {
    const p = sim.P[this.k], i = p.i, R = this.rnd; if (p.done) return { mx: 0, mz: 0 }; let push = false;
    if (this.n++ % 5 === 0) {
      if (this.n < 8) { let b = 0, v = 9e9; CARS.forEach((c, k) => { const d = (30 - c) + R() * 7; if (d < v) { v = d; b = k; } }); sim.door[i] = b; sim.off[i] = 0; sim.go[i] = .24; }
      sim.steer(i); let fx = sim.dx[i], fz = sim.dz[i]; const x = sim.x[i], z = sim.z[i], a = areaOf(x, z), lane = laneAt(x, z, a), tight = a > 3 || (a === 1 && Math.abs(x - 20) < 2.8) || (a === 0 && z > 1.2);
      let best = 0, low = 9e9, front = 0; const T = tight ? [0] : [0, .4, -.4, .8, -.8]; for (const t of T) { const c = Math.cos(t), s = Math.sin(t), ux = fx * c - fz * s, uz = fx * s + fz * c; let w = Math.abs(t) * 1.6; sim.near(x + ux * .8, z + uz * .8, .9, j => { if (j === i) return; const a = sim.x[j] - x, b = sim.z[j] - z, f = a * ux + b * uz, l = Math.abs(a * uz - b * ux); if (f > .1 && f < 1.6 && l < .5) w += 1.3 - f * .45; }); if (!sim.nav.ok(x + ux * .6, z + uz * .6)) w += 4; if (t === 0) front = w; if (w + R() * (1 - this.eff) * 3 < low) { low = w; best = t; } }
      const c = Math.cos(best), s = Math.sin(best); this.ax = fx * c - fz * s; this.az = fx * s + fz * c;
      const jam = low > 1.5 || p.ahead > 1.1, act = R() < this.eff;
      if (/push|both/.test(this.style) && act) { if (p.st < PUSH.cost) this.save = 1; if (p.st >= (this.style === 'both' ? 75 : 50)) this.save = 0; if (jam && !this.save && p.dash <= 0) push = true; }
      if (/umb|both/.test(this.style) && act) { const v0 = Math.max(MOVE.slowest, (1 - p.ahead * MOVE.drag) * (1 - Math.max(0, p.dens - 1) * MOVE.each)); this.umb = v0 < UMB.speed * (lane ? 1.5 : 1) * .95 && !push; } /* 不撐傘走得比較慢時才撐 */ }
    return { mx: this.ax, mz: this.az, umb: this.umb, push };
  }
}
