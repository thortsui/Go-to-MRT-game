// 單人模式排行榜。三個入口，都用 POST＋JSON：
//   /v1/ticket {player}                          開局領票 → {ticket}
//   /v1/score  {player, ticket, name, ms, log}   送成績　 → {best, better, name, rank}
//   /v1/board  {player}                          看排行榜 → {top:[{name, ms, at, me}], me:{name, ms, at, rank}|null}
// 出錯一律回 {error:'代號'}。遊戲端依代號顯示說明。
import { nameFor } from './names.js';
export const RULE = {
  min: 50000, max: 100000,   // 空站、沒有路人也要約 56 秒；一局只有 100 秒
  slack: 1500,               // 網路延遲，允許實際經過的時間比成績短多少
  life: 30 * 60e3,           // 票證多久過期（含暫停、等載入）
  body: 4096, top: 100, deep: 5000,
  ticket: [12, 300], score: [8, 200], board: [40, 2000], // 每個網路位址：每分鐘、每天最多幾次
};
const MIN = 60e3, DAY = 864e5, HEX = /^[0-9a-f]{32}$/;
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), rand = () => hex(crypto.getRandomValues(new Uint8Array(16)));
class Bad extends Error { constructor(code, status = 400) { super(code); this.status = status; } }
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** 限流。IPv6 只看前 64 位元，同一戶人家算同一個 */
async function limit(env, req, kind, now) {
  const ip = req.headers.get('cf-connecting-ip') || 'local', day = Math.floor(now / DAY), net = ip.includes(':') ? v6(ip) : ip;
  await env.DB.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)').bind(day, rand()).run(); const { salt } = await env.DB.prepare('SELECT salt FROM salts WHERE day = ?').bind(day).first();
  const who = (await sha(`${salt}|${net}`)).slice(0, 24), add = 'INSERT INTO hits (who, slot, n) VALUES (?, ?, 1) ON CONFLICT (who, slot) DO UPDATE SET n = n + 1 RETURNING n', [a, b] = await env.DB.batch([env.DB.prepare(add).bind(`${kind}m${who}`, Math.floor(now / MIN) * MIN), env.DB.prepare(add).bind(`${kind}d${who}`, day * DAY)]);
  if (a.results[0].n > RULE[kind][0] || b.results[0].n > RULE[kind][1]) throw new Bad('slow_down', 429);
}
const v6 = ip => { const [h, t] = ip.split('%')[0].split('::'), a = h ? h.split(':') : [], b = t ? t.split(':') : []; return (t === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b]).slice(0, 4).map(v => parseInt(v, 16).toString(16)).join(':'); };

async function read(req) {
  if (+(req.headers.get('content-length') || 0) > RULE.body) throw new Bad('too_big', 413);
  const r = req.body?.getReader(), L = []; let n = 0; if (r) for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > RULE.body) { await r.cancel(); throw new Bad('too_big', 413); } L.push(value); }
  let v; try { v = JSON.parse(await new Blob(L).text()); } catch { throw new Bad('bad_json'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Bad('bad_json'); if (typeof v.player !== 'string' || !HEX.test(v.player)) throw new Bad('bad_player'); return v;
}
/** 操作紀錄摘要要和成績說得通：步數、每一區的先後、走的距離、按擠的次數 */
export function sane(ms, g) {
  if (!g || typeof g !== 'object') return null; const { steps, zones, dist, push, rod } = g, sec = ms / 1000;
  if (!num(steps, 1, 3100) || !num(dist, 120, 700) || !num(push, 0, sec / .3 + 2) || !num(rod, 0, 101) || !Array.isArray(zones) || zones.length !== 7 || !zones.every(v => num(v, 0, 100))) return null;
  if (Math.abs(steps / 30 - sec) > .2 || zones[0] > .2 || zones[6] > sec) return null; // 一步 1/30 秒
  for (let i = 1; i < 7; i++) if (zones[i] - zones[i - 1] < 1.5) return null; // 大廳→扶梯→商店街→扶梯→穿堂→扶梯→月台
  return JSON.stringify({ steps, zones: zones.map(v => +v.toFixed(1)), dist: Math.round(dist), push, rod: +rod.toFixed(1) });
}
const rankOf = async (env, ms, at) => (await env.DB.prepare('SELECT COUNT(*) AS n FROM (SELECT 1 FROM scores WHERE ms < ?1 OR (ms = ?1 AND at < ?2) LIMIT ?3)').bind(ms, at, RULE.deep).first()).n + 1;

const API = {
  async ticket(env, v, now) { const id = rand(); await env.DB.prepare('INSERT INTO tickets (id, player, at) VALUES (?, ?, ?)').bind(id, await sha(v.player), now).run(); return { ticket: id }; },
  async score(env, v, now) {
    if (typeof v.ticket !== 'string' || !HEX.test(v.ticket)) throw new Bad('bad_ticket'); if (!Number.isInteger(v.ms) || v.ms % 10 || v.ms < RULE.min || v.ms > RULE.max) throw new Bad('bad_time'); const log = sane(v.ms, v.log); if (!log) throw new Bad('bad_log'); if (v.name !== undefined && typeof v.name !== 'string') throw new Bad('bad_name');
    const player = await sha(v.player), t = await env.DB.prepare('UPDATE tickets SET used = 1 WHERE id = ? AND player = ? AND used = 0 RETURNING at').bind(v.ticket, player).first(); // 先作廢再檢查：同一張票同時送兩次，只有一次會過
    if (!t) throw new Bad('bad_ticket', 409); const real = now - t.at; if (real > RULE.life) throw new Bad('old_ticket', 409); if (real + RULE.slack < v.ms) throw new Bad('too_fast');
    const name = nameFor(v.name, player); await env.DB.prepare('INSERT INTO scores (player, name, ms, at, summary) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (player) DO UPDATE SET name = ?2, summary = CASE WHEN ?3 < ms THEN ?5 ELSE summary END, at = CASE WHEN ?3 < ms THEN ?4 ELSE at END, ms = MIN(ms, ?3)').bind(player, name, v.ms, now, log).run();
    const b = await env.DB.prepare('SELECT ms, at FROM scores WHERE player = ?').bind(player).first(); return { best: b.ms, better: b.at === now, name, rank: await rankOf(env, b.ms, b.at) };
  },
  async board(env, v) {
    const player = await sha(v.player), [L, M] = await env.DB.batch([env.DB.prepare('SELECT player, name, ms, at FROM scores ORDER BY ms, at LIMIT ?').bind(RULE.top), env.DB.prepare('SELECT name, ms, at FROM scores WHERE player = ?').bind(player)]), me = M.results[0];
    return { top: L.results.map(r => ({ name: r.name, ms: r.ms, at: r.at, me: r.player === player })), me: me ? { ...me, rank: await rankOf(env, me.ms, me.at) } : null, deep: RULE.deep };
  },
};
export default {
  async fetch(req, env) {
    const o = req.headers.get('origin'), good = !!o && (env.ALLOW || '').split(',').map(s => s.trim()).includes(o), H = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'Origin', ...(good ? { 'access-control-allow-origin': o } : {}) }, out = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: H });
    if (!good) return out({ error: 'not_allowed' }, 403); if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...H, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    const kind = new URL(req.url).pathname.match(/^\/v1\/(ticket|score|board)$/)?.[1]; if (!kind) return out({ error: 'not_found' }, 404); if (req.method !== 'POST') return out({ error: 'use_post' }, 405);
    try { const now = Date.now(), v = await read(req); await limit(env, req, kind, now); return out(await API[kind](env, v, now)); } catch (e) { if (e instanceof Bad) return out({ error: e.message }, e.status); console.error(e.message); return out({ error: 'server' }, 500); }
  },
  async scheduled(_, env) { const now = Date.now(); await env.DB.batch([env.DB.prepare('DELETE FROM tickets WHERE at < ?').bind(now - RULE.life * 2), env.DB.prepare('DELETE FROM hits WHERE slot < ?').bind(now - DAY * 2), env.DB.prepare('DELETE FROM salts WHERE day < ?').bind(Math.floor(now / DAY) - 1)]); },
};
