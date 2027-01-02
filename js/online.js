// 多人連線：開房間、加入、自由配對、斷線處理。畫面在 room.js，一局的同步在 netplay.js，傳輸在 net.js。
// 裝置之間直接互連（WebRTC），沒有自己的伺服器；房主的裝置負責計算，房主離開這一局就結束。
import { NetError, WHY, natWhy, wait, hex, newCode, okCode, parse, Bucket, peerTransport } from './net.js';
import { GAME, NET, MATCH } from './config.js';
import { HostOnline, GuestSession } from './netplay.js';
import { drawQR } from './qr.js';
const WARN = '提醒：自由配對會和不認識的人直接互連，對方有可能看得到你的網路位址。別人只會看到「玩家1」這種代號。可以的話請按「準備好了」，不想就按「離開」。';
const rnd = (a, b) => a + Math.random() * (b - a), okName = s => typeof s === 'string' ? s.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, 8) : '', seen = { get yes() { try { return localStorage.getItem('mrtPeerOk') === '1'; } catch { return false; } }, set() { try { localStorage.setItem('mrtPeerOk', '1'); } catch { } } };
const put = (l, o) => l.send(JSON.stringify(o)), int = (v, n) => Number.isInteger(v) && v >= 0 && v < n;

let stall = 0, api = null, node = null, gen = 0, H = null, C = null, ses = null, mine = { name: '', skin: 0 }, asked = null, anon = false, since = 0; // asked：等使用者按「準備好了」才做的事；anon：自由配對，不送名字；H：我是房主；C：我是訪客；gen：每次離開就加 1，舊的等待就作廢
const link = code => `${location.origin}${location.pathname}?r=${code}`, skin = v => int(v, api.skins()) ? v : 0;
/** 自由配對沒有房號，把邀請那一塊收起來 */
const paint = s => { const b = document.querySelector('#ron'); b.hidden = anon; b.closest('section').querySelector('h2').textContent = anon ? '自由配對' : '邀朋友'; api.room.draw(s); };
const say = (msg, more) => paint({ code: null, link: null, qr: null, host: false, me: null, msg, canStart: false, players: [], ...more });
const alone = msg => say(msg, { me: 'me', players: [{ id: 'me', name: '你', skin: mine.skin, bot: false, host: false, ready: false }] });
const qr = { code: null, el: null }, code4 = c => { if (!c) return null; if (qr.code !== c) { qr.code = c; qr.el = document.createElement('canvas'); qr.el.setAttribute('role', 'img'); qr.el.setAttribute('aria-label', '加入房間的 QR Code'); drawQR(qr.el, link(c), { size: 264 }); qr.el.style.width = qr.el.style.height = '132px'; } return qr.el; };

/** 全部收掉。tell：先告訴對方再斷線 */
function close(tell = true) { gen++; asked = null; const all = H ? [...H.seats.values()].map(s => s.link).filter(Boolean) : C ? [C.link] : []; for (const l of all) { l.onmessage = l.onclose = null; if (tell) put(l, { k: 'bye' }); } const n = node; node = H = C = ses = null; setTimeout(() => { for (const l of all) l.close(); n?.close(); }, 300); }
/** 出錯或對方離開：在結算畫面就留著讓他看完，其他時候回首頁 */
function quit(text) { const at = ses?.sim.over && !document.querySelector('#result').hidden; close(); if (at) say(text + '。請按「離開」回首頁。'); else { api.home(); api.toast(text); } }
const fail = (g, e) => { if (g !== gen) return; if (!e.code) console.error(e); const c = e.code === 'nat' ? natWhy(e) : e.code; quit(WHY[c] || '連線失敗，請再試一次'); };
const ok = g => { if (g !== gen) throw new NetError('left'); };
async function open(g) { if (!node) { const n = await peerTransport().open(); if (g !== gen) { n.close(); throw new NetError('left'); } node = n; } node.onlink = greet; return node; }

// ---------- 房主 ----------
function newRoom(more) { H = { seats: new Map(), bots: 0, phase: 'lobby', code: null, slot: null, alias: null, match: false, since: Date.now(), goAt: 0, ...more }; H.seats.set(1, { id: 1, name: okName(mine.name) || '房主', skin: skin(mine.skin), ready: false, link: null }); }
const people = () => [...H.seats.values()];
/** 名單：真人在前、電腦在後；順序就是座位編號 */
const list = () => { const n = api.skins(), P = people(); return [...P.map((p, i) => ({ id: p.id, name: H.match ? '玩家' + p.id : p.name, skin: p.skin, bot: false, host: p.id === 1, ready: p.ready })), ...Array.from({ length: H.bots }, (_, k) => ({ id: 100 + k, name: '電腦 ' + (k + 1), skin: (P.length + k) % n, bot: true, host: false, ready: true }))]; };
function note() { if (!H.match) return ''; const n = H.seats.size, s = H.goAt ? `湊齊了，${Math.max(0, Math.ceil((H.goAt - Date.now()) / 1000))} 秒後出發！` : `正在找人（${n}／${MATCH.need}）。${n > 1 ? '大家都按「準備好了」就提前出發。' : ''}`; return s + (!H.goAt && Date.now() - H.since > MATCH.slow ? '等了一陣子還沒湊滿，也可以按「離開」，改玩「單人模式」或「開房間」。' : ''); }
function sync() { const players = list(), msg = note(), m = { k: 'room', code: H.code, match: H.match, msg, players }; for (const p of people()) if (p.link) put(p.link, m); show(m, 1); }
function show(m, me) { paint({ code: m.code, link: m.code && link(m.code), qr: code4(m.code), host: me === 1 && !m.match, me, msg: m.msg, canStart: true, players: m.match ? m.players.map(p => ({ ...p, host: false })) : m.players }); }
/** 新的連線：先等對方報到 */
function greet(l) {
  const g = gen, no = why => { put(l, { k: 'no', why }); setTimeout(() => l.close(), 400); }; let t = setTimeout(() => l.close(), NET.hello); l.onclose = () => clearTimeout(t);
  l.onmessage = d => { clearTimeout(t); l.onmessage = null; const m = parse(d, 512); if (g !== gen || !H || !m || m.k !== 'hi') return l.close(); if (m.v !== NET.proto) return no('version'); if (H.phase !== 'lobby') return no('playing'); if (H.seats.size >= (H.match ? MATCH.need : GAME.players)) return no('full');
    let id = 2; while (H.seats.has(id)) id++; const s = { id, name: okName(m.name) || '玩家' + id, skin: skin(m.skin), ready: false, link: l, at: Date.now(), up: false, rate: new Bucket(NET.rate, NET.burst) }; H.seats.set(id, s); H.bots = Math.min(H.bots, GAME.players - H.seats.size); // 真人加入，電腦讓位
    l.onclose = () => drop(s); l.onmessage = d => heard(s, d); put(l, { k: 'ok', id }); sync(); };
}
function heard(s, d) {
  if (H?.seats.get(s.id) !== s || !s.rate.take()) return; s.at = Date.now(); if (typeof d !== 'string') { if (ses && H.phase === 'play' && s.up) ses.take(s.seat, d); return; } const m = parse(d, 512); if (!m) return;
  if (m.k === 'pi') put(s.link, { k: 'po', t: m.t }); else if (m.k === 'bye') drop(s); else if (m.k === 'up') s.up = true; else if (m.k === 'me' && H.phase === 'lobby') { s.skin = skin(m.skin); if (okName(m.name)) s.name = okName(m.name); sync(); } else if (m.k === 'ready' && H.phase === 'lobby') { s.ready = m.v === true; sync(); }
}
/** 有人離開：等待室就移除；比賽中改由電腦接手 */
function drop(s) { if (!H || H.seats.get(s.id) !== s) return; H.seats.delete(s.id); s.link.onmessage = s.link.onclose = null; s.link.close(); H.peers?.delete(s.seat); if (H.phase === 'play') ses?.leave(s.seat); else sync(); if (H.phase === 'play') (H.gone ||= []).push(s.seat); }
function start() {
  if (!H || H.phase !== 'lobby') return; const P = people(), L = list(); if (L.length < 2) return; H.phase = 'play'; H.goAt = 0; H.gone = []; const seed = Math.random() * 1e9 | 0, roster = L.map(p => ({ name: p.name, skin: p.skin, bot: p.bot })), peers = H.peers = new Map(), h = H; if (H.alias && H.match) { const a = H.alias; H.alias = null; a.release(); } // 開打就讓出槽位，已經連上的人不受影響
  P.forEach((s, k) => { s.seat = k; if (s.link) { s.up = false; for (const q of ['seq', 'push', 'tick', 'bytes', 'packs']) s[q] = 0; s.inAt = 0; peers.set(k, s); put(s.link, { k: 'go', seed, me: k, roster }); } });
  ses = null; api.begin('room', { me: 0, make: nav => { const s = new HostOnline(nav, { seed, roster, peers, onEnd: () => { if (H === h) ended(); } }); if (H === h) { ses = s; for (const k of h.gone) s.leave(k); } return s; } });
}
function ended() { if (H.match) { const g = gen; setTimeout(() => { if (g === gen) { close(false); alone('這局結束了。按「準備好了」再找一局，或按「離開」。'); asked = find; } }, 1500); return; } H.phase = 'lobby'; for (const p of people()) p.ready = false; sync(); }

// ---------- 訪客 ----------
/** 連到一個位址並報到；成功就變成訪客 */
async function enter(addr, g) {
  const l = await node.connect(addr, NET.dial); if (g !== gen) { l.close(); throw new NetError('left'); }
  const m = await new Promise((r, j) => { const t = setTimeout(() => j(new NetError('unreachable')), NET.hello); l.onclose = () => { clearTimeout(t); j(new NetError('unreachable')); }; l.onmessage = d => { const m = parse(d, 512); if (!m) return; clearTimeout(t); m.k === 'ok' && Number.isInteger(m.id) ? r(m) : j(new NetError(m.k === 'no' && Object.hasOwn(WHY, m.why) ? m.why : 'unreachable')); }; put(l, { k: 'hi', v: NET.proto, name: anon ? '' : okName(mine.name), skin: mine.skin }); }).catch(e => { l.onclose = l.onmessage = null; l.close(); throw e; });
  if (g !== gen) { l.close(); throw new NetError('left'); } const c = C = { link: l, id: m.id, at: Date.now(), rtt: 0, match: anon, over: false }; l.onclose = () => { if (C === c) lost(WHY.host); }; l.onmessage = d => { if (C === c) got(d); };
}
function lost(text) { if (C.match && C.over) { close(false); alone('這局結束了。按「準備好了」再找一局，或按「離開」。'); asked = find; } else if (C.match && !C.play) { const g = ++gen; C = null; say('這一間的人離開了，重新找人…'); seek(g).catch(e => fail(g, e)); } else quit(text); }
function got(d) {
  C.at = Date.now(); if (typeof d !== 'string') return ses?.recv(d); const m = parse(d, 8192); if (!m) return;
  if (m.k === 'po') { const v = performance.now() - m.t; if (v >= 0 && v < 5000) { C.rtt = C.rtt ? C.rtt + (v - C.rtt) * .2 : v; if (ses) ses.rtt = C.rtt; } } else if (m.k === 'bye') lost(WHY.host); else if (m.k === 'room' && Array.isArray(m.players) && m.players.length <= GAME.players) { const r = tidy(m.players, true); C.ready = r.find(p => p.id === C.id)?.ready; if (C.over) C.play = false; show({ code: okCode(m.code) ? m.code : null, match: C.match, msg: C.match && typeof m.msg === 'string' ? m.msg.slice(0, 120) : '', players: r }, C.id); }
  else if (m.k === 'go' && Array.isArray(m.roster) && m.roster.length >= 2 && m.roster.length <= GAME.players && int(m.me, m.roster.length) && Number.isInteger(m.seed)) { const c = C, roster = tidy(m.roster), early = C.early = []; C.play = true; C.over = false; ses = null; api.begin('room', { me: m.me, make: nav => { const s = new GuestSession(nav, { seed: m.seed, roster, me: m.me, link: c.link }); if (C === c) { ses = s; s.rtt = c.rtt; for (const e of early) s.event(e); c.early = null; put(c.link, { k: 'up' }); } return s; } }); }
  else if (m.k === 'ev' || m.k === 'sc' || m.k === 'fl' || m.k === 'end') { if (m.k === 'end') { C.over = true; } ses ? ses.event(m) : C.early?.push(m); }
}
/** 收到的名單只留認得的欄位；自由配對時名字只收固定格式，陌生人才塞不進奇怪的文字 */
const tidy = (L, ids) => L.map((p, i) => ({ ...(ids ? { id: Number.isInteger(p?.id) ? p.id : -i, host: p?.host === true, ready: p?.ready === true } : {}), name: C.match ? /^玩家\d$/.test(p?.name) ? p.name : '玩家' : okName(p?.name) || '玩家', skin: skin(p?.skin), bot: p?.bot === true }));

// ---------- 自由配對 ----------
// 沒有伺服器可以列房間，所以用幾個固定的公開位址當槽位：從 0 號開始登記，搶到就當房主等人，被占了就加入那一間。
const slotId = i => `${NET.prefix}m${NET.proto}-${i}`;
async function seek(g) {
  anon = true; await open(g); let bad = 0;
  for (let n = 0; ; n++) { for (let i = 0; i < MATCH.slots; i++) {
    let a = null, late = false; const p = node.claim(slotId(i), hex(16), () => !!H?.match && H.phase === 'lobby'); p.then(a => { if (late) a.close(); }, () => { }); try { a = await Promise.race([p, wait(MATCH.claim).then(() => { throw new NetError('signal'); })]); } catch (e) { late = true; ok(g); if (e.code !== 'taken') { if (++bad > 3) throw new NetError('signal'); await wait(rnd(500, 1500)); ok(g); continue; } } if (g !== gen) { a?.close(); throw new NetError('left'); }
    if (a) { newRoom({ match: true, slot: i, alias: a, since: since }); H.look = Date.now() + rnd(...MATCH.again); sync(); return; }
    try { await enter(slotId(i), g); return; } catch (e) { ok(g); if (e.code === 'version' || e.code === 'left') throw e; } } await wait(Math.min(10000, 1500 * (n + 1)) * rnd(.7, 1.3)); ok(g); }
}
function find() { asked = null; seen.set(); const g = ++gen; since = Date.now(); say('正在找人…'); seek(g).catch(e => fail(g, e)); }

/** 每 0.25 秒：心跳、斷線、配對倒數、切到背景時繼續算 */
let beat = 0, seenAt = 0; const START = 6; // 開局後這幾秒，場景和聲音還在載入，斷線判斷放寬
function tick() {
  const t = Date.now(), gap = seenAt ? t - seenAt - 250 : 0; seenAt = t; if (gap > 700) { /* 自己卡住的時間不算在對方頭上：訊息其實已經到了，只是還沒輪到處理 */ if (C) C.at += gap; if (H) for (const s of H.seats.values()) if (s.at) s.at += gap; stall = Math.max(stall, gap); } const ping = t - beat >= NET.ping; if (ping) beat = t;
  if (H) { for (const s of people()) if (s.link && t - s.at > (H.phase === 'play' && (!s.up || ses && ses.sim.t < START) ? NET.load + NET.quiet : NET.quiet)) drop(s); if (ping) for (const s of people()) if (s.link) put(s.link, { k: 'hb' }); if (H.phase === 'play' && ses && !ses.sim.over && performance.now() - ses.last > 200) ses.pump();
    if (H.match && H.phase === 'lobby') { const P = people(), all = P.length > 1 && P.every(p => p.ready), full = P.length >= MATCH.need; if (full || all) { H.goAt ||= t + MATCH.count; if (t >= H.goAt) return start(); } else H.goAt = 0; if (P.length === 1 && H.slot > 0 && t > H.look) { const g = ++gen, a = H.alias; H = null; a?.close(); seek(g).catch(e => fail(g, e)); return; } /* 一個人在後面的槽位等：回前面看看有沒有人 */ const m = note(); if (m !== H.said) { H.said = m; sync(); } } }
  else if (C) { if (ping) put(C.link, { k: 'pi', t: performance.now() }); if (t - C.at > (C.play && (!ses || ses.sim.t < START) ? NET.load + NET.quiet : NET.quiet)) lost(WHY.lost); }
}

export const online = {
  init(a) { api = a; setInterval(tick, 250); addEventListener('pagehide', () => { if (H || C) close(); }); const c = new URLSearchParams(location.search).get('r'); if (okCode(c)) api.room.invited(c); },
  async host(me) { close(); mine = me; anon = false; say('連線中…'); const g = gen; try { await open(g); let a, c; for (let n = 0; !a; n++) { c = newCode(); try { a = await node.claim(NET.prefix + c, hex(16)); } catch (e) { if (e.code !== 'taken' || n > 4) throw e; } ok(g); } newRoom({ code: c, alias: a }); sync(); } catch (e) { fail(g, e); } },
  async join(code, me) { close(); mine = me; anon = false; say('連線中…'); const g = gen; try { await open(g); try { await enter(NET.prefix + code, g); } catch (e) { ok(g); if (!['nobody', 'nat', 'unreachable'].includes(e.code)) throw e; await wait(800); ok(g); await enter(NET.prefix + code, g); } } catch (e) { fail(g, e); } },
  match(me) { close(); mine = me; anon = true; if (seen.yes) return find(); asked = find; alone(WARN); },
  leave() { close(); if (/[?&]r=/.test(location.search)) { history.replaceState(null, '', location.pathname); api.room.invited(null); } },
  setMe(me) { mine = me; if (H) { const p = H.seats.get(1); p.skin = skin(me.skin); if (okName(me.name)) p.name = okName(me.name); if (H.phase === 'lobby') sync(); } else if (C) put(C.link, { k: 'me', skin: me.skin, name: C.match ? '' : okName(me.name) }); },
  setBots(n) { if (!H || H.match || H.phase !== 'lobby') return; H.bots = Math.max(0, Math.min(GAME.players - H.seats.size, n | 0)); sync(); },
  setReady(v) { if (asked) return asked(); if (H) { H.seats.get(1).ready = !!v; sync(); } else if (C) put(C.link, { k: 'ready', v: !!v }); },
  start() { if (H && !H.match) start(); },
  /** 測試和量流量用；stall：這台裝置卡住最久幾毫秒 */
  get debug() { return { stall, H, C, ses, gen }; },
};
