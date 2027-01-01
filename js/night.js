// 首頁背景：跨年夜的 101 和煙火。全部用程式畫，只有純色和平滑漸層，沒有貼圖。
// 兩張疊在一起的 canvas：下層（夜空、樓群、塔）只在改變大小時畫一次；上層只畫煙火，開始遊戲或切到背景就停。
/** 塔的外形，從下到上：[下緣高, 上緣高, 下緣半寬, 上緣半寬]，塔高算 1 */
export const TOWER = [[0, .05, .105, .1], [.05, .225, .074, .053], ...Array.from({ length: 8 }, (_, i) => [.225 + i * .0675, .225 + (i + 1) * .0675, .047, .064]), [.765, .795, .046, .043], [.795, .832, .034, .03], [.832, .862, .02, .015], [.862, 1, .006, .0015]];
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const RGB = ['255,207,92', '255,122,104', '122,214,255', '255,150,205', '150,235,160', '255,240,200'], STILL = 1.55;

export class Night {
  constructor(home) {
    this.home = home; this.on = false; this.raf = 0; this.t = STILL; this.frames = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    [this.back, this.front] = ['night', 'sparks'].map(id => { const c = document.createElement('canvas'); c.id = id; c.className = 'night'; c.hidden = true; c.setAttribute('aria-hidden', 'true'); home.before(c); return c; });
    addEventListener('resize', () => this.on && this.layout()); document.addEventListener('visibilitychange', () => this.run()); this.calm.addEventListener('change', () => this.run()); document.fonts?.ready.then(() => this.on && this.layout());
  }
  /** 首頁打開時顯示，其他時候整個停掉 */
  show(on) { if (on === this.on) return; this.on = on; this.back.hidden = this.front.hidden = !on; if (on) this.layout(); this.run(); }
  run() {
    cancelAnimationFrame(this.raf); this.raf = 0; if (!this.on) return; if (this.calm.matches) { this.t = STILL; this.sparks(); return; } if (document.hidden) return; let last = 0;
    const f = now => { this.raf = requestAnimationFrame(f); if (now - last < 30) return; this.t += last ? Math.min(.1, (now - last) / 1000) : 0; last = now; this.frames++; this.sparks(); }; this.raf = requestAnimationFrame(f);
  }
  /** 卡片兩側夠寬就把塔放左邊；直向手機沒有空位，就放在卡片上方 */
  layout() {
    const W = this.W = innerWidth, H = this.H = innerHeight, d = this.d = Math.min(2, devicePixelRatio || 1), s = this.home.scrollTop, q = this.home.querySelector('.card').getBoundingClientRect(), t = this.home.querySelector('header>div').getBoundingClientRect(), top = this.top = q.left < 60; for (const c of [this.back, this.front]) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    if (top) { this.y = q.top + s + 2; this.h = Math.min(this.y - 8, 430); this.x = q.left + Math.max(26, this.h * .11); } else { this.y = H * .97; const a = this.home.querySelector('header').getBoundingClientRect(), side = a.right < q.left + 20; /* 橫向手機：標題在卡片左邊，塔再放到標題左邊 */ this.h = Math.min(H * .93, q.left * 4.5); this.x = side ? Math.max(this.h * .11 + 4, a.left / 2) : q.left / 2; }
    // 空中煙火的位置：避開標題，也不放在卡片後面
    this.home.querySelector('header').style.paddingLeft = top ? this.h * .22 + 6 + 'px' : ''; /* 徽章讓開塔的基座 */ const ty = t.top + s; this.spots = top ? [[.42, .5], [.68, .42], [.9, .62], [.55, .3]].map(([x, y]) => { const r = Math.min(W * .17, ty * .46); return [W * x, Math.max(r * .6, (ty - r * .75) * y * 1.3), r]; }) : [[.85, .15, .8], [W / q.left - .5, .3, 1], [W / q.left - .28, .58, .7], [.14, .3, .6], [W / q.left - .75, .14, .75], [.88, .5, .6]].map(([x, y, k]) => [x * q.left, y * H, Math.min(q.left * .42, H * .2) * k]); this.paint(); this.sparks();
  }
  paint() {
    const { W, H, d, x, y, h, top } = this, g = this.back.getContext('2d'), R = rng(7); g.setTransform(d, 0, 0, d, 0, 0); let a = g.createLinearGradient(0, 0, 0, Math.max(y, 1)); a.addColorStop(0, '#0c1533'); a.addColorStop(.6, '#22306a'); a.addColorStop(1, '#55508f'); g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${(.25 + R() * .5).toFixed(2)})`; g.beginPath(); g.arc(R() * W, R() * y * .6, .6 + R() * .7, 0, 7); g.fill(); }
    a = g.createRadialGradient(x, y - h * .5, 0, x, y - h * .5, h * .55); for (const [p, v] of [[0, .34], [.3, .2], [.6, .07], [1, 0]]) a.addColorStop(p, `rgba(255,196,120,${v})`); g.fillStyle = a; g.fillRect(0, 0, W, H);
    // 較矮的樓群：自創的剪影，兩層深淺
    for (const [c, k, lit] of [['#34396f', .3, 0], ['#1a2350', .19, 1]]) { for (let u = -10 - R() * 20; u < W + 10;) { const w = h * (.045 + R() * .07) + 6, b = h * k * (.45 + R() * .55), m = R(); g.fillStyle = c; g.fillRect(u, y - b, w + .5, b + 1); if (m < .3) g.fillRect(u + w * .25, y - b - h * .025, w * .5, h * .03); if (lit) { const s = Math.max(2, h * .006); g.fillStyle = '#ffd98a'; for (let p = u + s * 1.5; p < u + w - s * 2; p += s * 2.6) for (let q = y - b + s * 2; q < y - s * 2; q += s * 3) if (R() < .3) g.fillRect(p, q, s, s * 1.3); } u += w + R() * 4; } }
    g.fillStyle = '#141b3e'; g.fillRect(0, y, W, H - y);
    // 塔：一節節上寬下窄，左亮右暗，每節上緣一道燈
    TOWER.forEach(([b, t, p, q], i) => { const B = y - b * h, T = y - t * h, m = Math.max(p, q) * h, f = g.createLinearGradient(x - m, 0, x + m, 0); f.addColorStop(0, '#a5ebdc'); f.addColorStop(.45, '#54b3ae'); f.addColorStop(1, '#23697d'); g.fillStyle = f; const poly = () => { g.beginPath(); g.moveTo(x - p * h, B); g.lineTo(x - q * h, T); g.lineTo(x + q * h, T); g.lineTo(x + p * h, B); g.closePath(); }; poly(); g.fill(); if (i > 12) return;
      g.save(); poly(); g.clip(); const n = i === 1 ? 7 : i && i < 10 ? 3 : 1; g.fillStyle = 'rgba(10,45,70,.34)'; for (let k = 1; k <= n; k++) g.fillRect(x - m, B + (T - B) * k / (n + 1), m * 2, Math.max(.6, h * .0024)); if (i && i < 10) g.fillRect(x - h * .003, T, h * .006, B - T); g.fillStyle = '#fff0bd'; g.fillRect(x - m, T, m * 2, Math.max(1, h * .0075)); g.restore(); });
  }
  /** 一道火花：位置由時間直接算出來，不累積殘影，所以不會留下髒點 */
  streak(g, x, y, vx, vy, t, life, s, c) { if (t <= 0 || t >= life) return; const at = u => { const e = (1 - Math.exp(-2.4 * u)) / 2.4; return [x + vx * e, y + vy * e + s * .16 * u * u]; }, [a, b] = at(t), [p, q] = at(Math.max(0, t - .1 - t * .16)), f = 1 - (t / life) ** 2; g.strokeStyle = `rgba(${c},${f.toFixed(3)})`; g.beginPath(); g.moveTo(p, q); g.lineTo(a, b); g.stroke(); }
  glow(g, x, y, r, c, v) { const a = g.createRadialGradient(x, y, 0, x, y, r); for (const [p, k] of [[0, 1], [.25, .62], [.5, .28], [.75, .07], [1, 0]]) a.addColorStop(p, `rgba(${c},${(v * k).toFixed(3)})`); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); }
  sparks() {
    const { W, H, d, x, y, h, t } = this, g = this.front.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round';
    // 塔身兩側：由下往上一節節噴
    g.lineWidth = Math.max(1.1, h * .0042); for (let i = 0; i < 8; i++) for (let w = 0; w < 2; w++) { const o = t - i * .1 - w * 1.2, n = Math.floor(o / 2.4), u = o - n * 2.4; if (n < 0 || u > 1.5) continue; const R = rng(i * 31 + n * 97 + w * 13), Y = y - h * (.225 + i * .0675 + .05), c = RGB[(n + w * 2 + (i >> 2)) % 3 ? 0 : 5]; for (const s of [-1, 1]) { if (u < .5) this.glow(g, x + s * h * .06, Y, h * .05, c, .75 * (1 - u / .5)); for (let k = 0; k < 7; k++) { const a = -.15 + k * .17 + R() * .1, v = h * (.42 + R() * .3); this.streak(g, x + s * h * .06, Y, s * Math.cos(a) * v, -Math.sin(a) * v, u - R() * .1, 1.1 + R() * .35, h, c); } } }
    // 塔頂往上一束
    { const u = t % 2.4, R = rng(Math.floor(t / 2.4) + 5); for (let k = 0; k < 7; k++) { const a = (k - 3) * .2, v = h * (.2 + R() * .12); this.streak(g, x, y - h * .87, Math.sin(a) * v, -Math.cos(a) * v, u - .8, 1.2, h, RGB[0]); } }
    // 空中綻放
    this.spots.forEach(([X, Y, r], i) => { const C = 3.1, o = t + C - i * .83, n = Math.floor(o / C), u = o - n * C, R = rng(i * 77 + n * 131), c = RGB[(i * 2 + n) % RGB.length], c2 = RGB[(i * 2 + n + 3) % RGB.length], cx = X + (R() - .5) * r * .4, cy = Y + (R() - .5) * r * .3; g.lineWidth = Math.max(1.2, r * .026); if (u < .55) this.glow(g, cx, cy, r * .55, c, .8 * (1 - u / .55)); for (const [m, v, q] of [[26, 2.5, c], [14, 1.35, c2]]) for (let k = 0; k < m; k++) { const a = (k + R() * .35) / m * 6.283, w = v * r * (.9 + R() * .14); this.streak(g, cx, cy, Math.cos(a) * w, Math.sin(a) * w, u, 1.75 + R() * .35, r * .7, q); } });
  }
}
