// 判斷雨傘搖桿是不是「猛甩」：只看這台裝置上撥得多快，不碰規則和網路。慢慢推、按住不放、手指一按下就在邊上，都不算。
import { FLICK } from './config.js';
export class Flick {
  constructor() { this.reset(); }
  reset() { this.h = []; this.at = -9; this.src = ''; }
  /** x：搖桿左右（-1～1，右邊是正的）；t：秒；src：'stick' 搖桿、'key' 鍵盤、'' 沒在用。回傳 1 往右甩、-1 往左甩、0 沒有 */
  feed(x, t, src) {
    if (src === 'stick' && this.src !== 'stick') this.h.length = 0; this.src = src; const H = this.h; H.push([t, x]); while (H.length > 1 && t - H[0][0] > FLICK.swap) H.shift();
    const d = x > 0 ? 1 : -1; if (!src || Math.abs(x) < .65 || t - this.at < .2) return 0;
    for (const [q, v] of H) { const s = v * d, dt = t - q; if (src === 'key' ? s < -.6 : s < -.45 && dt <= FLICK.side || Math.abs(x) > .88 && s < .3 && s > -.45 && dt <= FLICK.mid) { this.at = t; H.length = 0; return d; } } return 0;
  }
}
