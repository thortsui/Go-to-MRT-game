// 等待室畫面。只負責畫和按鈕，房間的內容由 state 決定：沒有連線時是本機房間，有連線時由 online.js 給。
import { GAME, COLORS } from './config.js';
const $ = q => document.querySelector(q), el = (t, text, c) => { const e = document.createElement(t); if (text !== undefined) e.textContent = text; if (c) e.className = c; return e; };
/** state：{ code, link, qr, host, me, msg, canStart, players:[{ id, name, skin, bot, host, ready }] } */
export class Room {
  constructor({ online, toast, me, begin, go }) {
    Object.assign(this, { online, toast, me, begin, go, state: null });
    const on = !!online, off = () => toast('尚未開放，先玩「單人模式」或「開房間」'), press = (q, f) => $(q).onclick = f;
    for (const q of ['#bmatch', '#bjoin']) { $(q).classList.toggle('off', !on); $(q).setAttribute('aria-disabled', String(!on)); } $('#code').disabled = !on; $('#tmatch').textContent = on ? '和線上的人一起搶' : '尚未開放'; $('#thost').textContent = on ? '邀朋友，也能加電腦' : '現在可以加電腦'; $('#tcode').textContent = on ? '或輸入房號加入' : '或輸入房號加入（尚未開放）'; $('#roff').hidden = on; $('#ron').hidden = !on;
    press('#bhost', () => { this.open(); if (on) online.host(me()); }); press('#bmatch', on ? () => { this.open(); online.match(me()); } : off);
    const join = code => { if (!/^\d{6}$/.test(code)) return toast('請輸入 6 位數房號'); this.open(); online.join(code, me()); }; press('#bjoin', on ? () => join($('#code').value.trim()) : off); press('#bjoin2', () => join(this.code)); press('#bnojoin', () => this.invited(null)); $('#code').oninput = () => $('#code').value = $('#code').value.replace(/\D/g, '').slice(0, 6);
    press('#rleave', () => { if (on) online.leave(); this.state = null; go('home'); }); press('#rcopy', async () => { try { await navigator.clipboard.writeText(this.state.link); toast('已複製連結'); } catch { toast('複製不了，請直接告訴朋友房號'); } });
    const bots = n => { n = Math.max(0, Math.min(GAME.players - this.humans, n)); if (on) online.setBots(n); else this.fake(n); }; press('#rfill', () => bots(GAME.players)); press('#rless', () => bots(this.bots - 1)); press('#rmore', () => bots(this.bots + 1));
    press('#rstart', () => { const s = this.state; if (!s) return; if (on && !s.host) return online.setReady(!this.mine?.ready); if (s.players.length < 2) return toast('先加至少 1 個電腦。想自己玩，請選「單人模式」'); if (on) online.start(); else begin('room', { bots: this.bots }); });
  }
  get bots() { return this.state?.players.filter(p => p.bot).length || 0; } get humans() { return this.state?.players.filter(p => !p.bot).length || 1; } get mine() { return this.state?.players.find(p => p.id === this.state.me); }
  /** 打開等待室；沒有連線就開本機房間 */
  open() { this.go('room'); if (!this.online) this.fake(this.bots || this.last || 0); else this.draw({ code: null, link: null, host: false, me: null, msg: '連線中…', canStart: false, players: [] }); }
  /** 從遊戲回到同一個房間 */
  back() { this.go('room'); if (this.state) this.draw(this.state); else this.open(); }
  fake(n) { this.last = n; const m = this.me(); this.draw({ code: null, link: null, host: true, me: 'me', msg: '', canStart: true, players: [{ id: 'me', name: m.name || '你', skin: m.skin, bot: false, host: true, ready: true }, ...Array.from({ length: n }, (_, k) => ({ id: 'bot' + k, name: `電腦 ${k + 1}`, skin: 0, bot: true, host: false, ready: true }))] }); }
  /** 用邀請連結進來：首頁卡片改成顯示房號；null 就變回一般首頁 */
  invited(code) { this.code = code; $('#invited').hidden = !code; $('#normal').hidden = !!code; if (code) $('#icode').textContent = code; }
  draw(s) {
    this.state = s; const L = s.players; $('#rcode').textContent = s.code || '──────'; $('#rcopy').disabled = !s.link; $('#rqr').replaceChildren(...(s.qr ? [s.qr] : [])); $('#rmsg').textContent = s.msg || ''; $('#rmsg').hidden = !s.msg;
    $('#seats').replaceChildren(...COLORS.slice(0, GAME.players).map((c, k) => { const p = L[k], li = el('li', undefined, p ? p.id === s.me ? 'me' : '' : 'none'), i = el('i'); i.style.background = p ? c : '#d8ccab'; li.append(i, el('span', p ? p.name : '空位'), el('span', !p || p.bot ? '' : p.host ? '房主' : p.ready ? '好了' : '準備中')); return li; }));
    $('#rnum').textContent = `${L.length}／${GAME.players} 人`; $('#rbots').textContent = this.bots; $('#botbox').hidden = !s.host; $('#rless').disabled = !this.bots; $('#rmore').disabled = $('#rfill').disabled = L.length >= GAME.players; $('#rstart b').textContent = s.host ? '開始遊戲' : this.mine?.ready ? '取消準備' : '準備好了'; $('#rstart').disabled = s.host ? s.canStart === false : !this.mine;
  }
}
