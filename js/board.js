// 單人模式的成績：這台裝置的紀錄，和網路排行榜。
// 網路排行榜是可以替換的：只要提供 on、open()、send()、list() 就能接上。後端在 server/leaderboard/。
/** 排行榜網址。部署好之後填在這裡，例如 'https://mrt-leaderboard.<帳號>.workers.dev'；空白就是還沒開放 */
export const BOARD_URL = '';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
/** 裝置代號：亂數，和本人無關，只用來認出「同一台裝置的最佳成績」 */
const player = () => { let v = get('mrtPlayer'); if (!/^[0-9a-f]{32}$/.test(v || '')) { v = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); set('mrtPlayer', v); } return v; };

/** 這台裝置的紀錄：最快的 10 次 */
export const local = {
  list() { try { const L = JSON.parse(get('mrtSolo') || '[]'); return Array.isArray(L) ? L.filter(r => r && Number.isFinite(r.ms) && Number.isFinite(r.at)) : []; } catch { return []; } },
  get best() { return this.list()[0]?.ms ?? null; },
  add(ms) { const L = [...this.list(), { ms, at: Date.now() }].sort((a, b) => a.ms - b.ms).slice(0, 10); set('mrtSolo', JSON.stringify(L)); },
};
const WHY = { slow_down: '操作太頻繁，請等一分鐘再試', old_ticket: '這局放太久了，成績沒有上傳', bad_ticket: '這筆成績已經送過，或這局沒有登記到', offline: '沒有連上網路排行榜' };
export const why = e => WHY[e?.message] || '網路排行榜暫時不能用';
/** 還沒設定網址時用的：什麼都不送 */
class Off { on = false; async open() { return null; } async send() { throw Error('offline'); } async list() { throw Error('offline'); } }
class Web {
  on = true; constructor(url) { this.url = url.replace(/\/+$/, ''); this.player = player(); }
  async call(path, body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 8000); let r, v;
    try { r = await fetch(`${this.url}/v1/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ player: this.player, ...body }), signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); v = await r.json(); } catch { throw Error('offline'); } finally { clearTimeout(t); }
    if (!r.ok) throw Error(v?.error || 'server'); return v;
  }
  /** 開局領票；領不到就回 null，這局照常玩，只是不能上榜 */
  open() { return this.call('ticket', {}).then(v => v.ticket, () => null); }
  /** → {best, better, name, rank} */
  send(ticket, ms, name, log) { return this.call('score', { ticket, ms, name, log }); }
  /** → {top:[{name, ms, at, me}], me:{name, ms, at, rank}|null, deep} */
  list() { return this.call('board', {}); }
}
export const makeBoard = (url = globalThis.mrtBoardUrl ?? BOARD_URL) => url ? new Web(url) : new Off();
