// 一局的管理：畫面只跟這裡溝通，不直接碰 sim。
// 現在是電腦模式：這台裝置就是房主，自己算、自己看。之後連線時，房主照樣跑 HostSession，把 frame() 的內容送出去；
// 訪客換成收封包的版本，只要同樣提供 setInput()、advance()、view()、events 就能接上，畫面不用改。
import { Sim, DT, unpack } from './sim.js';
import { Bot } from './bot.js';
import { GAME, NAMES } from './config.js';
export class HostSession {
  /** humans：真人的座位編號；其他座位由電腦補 */
  constructor(nav, { seed = Date.now() & 0xfffffff, name = '', crowd = 1, humans = [0], bots = GAME.players - 1, skin = 0 } = {}) {
    this.sim = new Sim(nav, { seed, players: humans.length + bots, crowd }); const R = this.sim.rnd, pool = NAMES.filter(v => v !== name).sort(() => R() - .5), STY = ['both', 'both', 'both', 'push', 'umb', 'both', 'push'];
    this.players = this.sim.P.map((p, k) => humans.includes(k) ? { name: name || '你', skin, bot: false } : { name: pool.pop(), skin: 0, bot: true }); let s = 0; for (const q of this.players) if (q.bot) { if (s === skin) s++; q.skin = s++ % 8; }
    this.bots = this.players.map((q, k) => q.bot ? new Bot(k, STY[k % STY.length], .5 + R() * .45, R) : null); this.acc = 0; this.events = []; this.hold = false; this.ms = 0; this.b = unpack(this.sim.pack()); this.a = this.b;
  }
  setInput(k, i) { this.sim.input(k, i); }
  /** 照真實時間往前算；一次最多補 5 步，切回分頁不會暴衝 */
  advance(dt) { this.events.length = 0; if (this.hold) return; this.acc = Math.min(this.acc + dt, DT * 5); while (this.acc >= DT && !this.sim.over) { this.acc -= DT; const t = performance.now(); if (this.sim.tick % 1 === 0) for (const b of this.bots) if (b) this.sim.input(b.k, b.think(this.sim)); this.sim.step(); this.events.push(...this.sim.events); this.a = this.b; this.b = unpack(this.sim.pack()); this.ms += (performance.now() - t - this.ms) * .05; } }
  /** 畫面用：前後兩次的狀態和中間比例 */
  view() { return { a: this.a, b: this.b, k: this.sim.over ? 1 : Math.min(1, this.acc / DT) }; }
}
