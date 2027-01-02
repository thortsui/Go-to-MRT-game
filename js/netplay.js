// 連線的一局。房主（HostOnline）照樣自己算，再把結果送給大家；訪客（GuestSession）送出操作、收結果。
// 兩個都和 session.js 的 HostSession 同介面，畫面不用分。這裡不管房間和名單，那是 online.js。
import { Sim, DT, unpack } from './sim.js';
import { Bot } from './bot.js';
import { HostSession } from './session.js';
import { Timeline } from './net.js';
import { GAME, JAM, NET, PUSH, ITEM } from './config.js';
import { areaOf } from './space.js';
import { KIND, packPlayers, readPlayers, packCrowd, readCrowd, packInput, readInput, level } from './snapshot.js';
/** 道具的事，大家都要看到 */
const SHARE = ['item', 'vend', 'use', 'peel', 'gather'], FLY = ['fling', 'slip', 'wash'];
const WAIT = -99, TAU = Math.PI * 2, clock = () => performance.now(), turn = d => d - Math.round(d / TAU) * TAU, num = v => Number.isFinite(v) ? v : 0;

export class HostOnline extends HostSession {
  /** peers：Map（座位 → { link, up 載入好了沒 }）；onEnd：這一局算完時呼叫 */
  constructor(nav, { seed, roster, peers, onEnd }) { super(nav, { seed, roster, creep: JAM.creep, race: true }); Object.assign(this, { live: true, peers, onEnd, pend: [], t0: clock(), last: clock(), startAt: 0, sentAt: 0, tp: 0, tc: 0, turn: 0, rest: 0 }); }
  /** 比賽時間（秒）；負的是倒數 */
  get g() { return this.startAt ? this.sim.tick ? this.sim.t : Math.min(0, (clock() - this.startAt) / 1000) : WAIT; }
  get count() { const g = this.g; return g === WAIT ? GAME.count : Math.max(0, -g); }
  get note() { return this.startAt ? '' : '等其他人載入…'; }
  /** 畫面每一格呼叫；切到背景時改由 online.js 的計時器呼叫 pump() */
  advance() { this.pump(); this.events.length = 0; this.events.push(...this.pend.splice(0)); }
  pump() {
    const now = clock(), S = this.sim, was = S.over; if (!this.startAt && ([...this.peers.values()].every(p => p.up) || now - this.t0 > NET.load)) this.startAt = now + GAME.count * 1000;
    if (this.startAt && now > this.startAt && !S.over) {
      for (const [k, p] of this.peers) if (p.inAt && now - p.inAt > NET.stale) S.input(k, {}); this.hold = false; super.advance((now - Math.max(this.last, this.startAt)) / 1000); if (this.pend.length < 200) this.pend.push(...this.events); this.tell(this.events);
      // 真人都上車了，剩下的電腦快轉算完
      if (!S.over && S.P.every((p, k) => p.done || this.bots[k])) { this.rest ||= now; if (now - this.rest > 2600) { const ev = []; while (!S.over && clock() - now < 25) { for (const b of this.bots) if (b) S.input(b.k, b.think(S)); S.step(); ev.push(...S.events); } this.b = this.a = unpack(S.pack()); this.tell(ev); } } else this.rest = 0;
    }
    this.last = now; if (S.over) { if (!was) { const r = S.P.map(p => [+p.done.toFixed(3), +p.left.toFixed(2), p.rank, p.shoves, +p.rodT.toFixed(1)]); for (const p of this.peers.values()) p.link.send(JSON.stringify({ k: 'end', r })); this.onEnd?.(); } return; }
    const w = Math.round(now - this.t0), T = S.tick; if (T ? T - this.tp >= NET.player : now - this.sentAt > 90) { this.tp = T; this.sentAt = now; for (const [k, p] of this.peers) if (p.up) this.put(p, packPlayers(S, w, this.g, p.seq || 0, p.inAt ? Math.min(254, T - p.tick) : 255)); }
    if (T - this.tc >= NET.crowd || !T && !this.turn) { this.tc = T; this.turn++; for (const [k, p] of this.peers) if (p.up && p.link.buffered() < 48000) for (const b of packCrowd(S, k, w, this.turn)) this.put(p, b); }
  }
  put(p, b) { p.bytes = (p.bytes || 0) + b.byteLength; p.packs = (p.packs || 0) + 1; p.link.send(b, true); }
  /** 大家都要看到的事；撞到、戳到、沒力這些只有本人看得到，訪客自己會算 */
  tell(ev) { const l = ev.filter(e => e.e === 'push' || e.e === 'hit' || e.e === 'board' || e.e === 'open' || SHARE.includes(e.e)).map(e => e.x === undefined ? e : { ...e, x: +e.x.toFixed(2), z: +e.z.toFixed(2) }); if (l.length) { const s = JSON.stringify({ k: 'ev', l }); for (const p of this.peers.values()) if (p.up) p.link.send(s); }
    // 被打飛的人：30 公尺內都送，[誰, 起點 x z, 落點 x z, 幾秒, 多高, 躺幾秒, 亂數, 誰打的, 哪一種] 連著排，w 是房主的時鐘
    const fl = ev.filter(e => FLY.includes(e.e)); if (fl.length) for (const [k, p] of this.peers) { if (!p.up) continue; const S = this.sim, i = S.P[k].i, c = v => Math.round(v * 100), l = []; for (const e of fl) if (e.i === i || Math.hypot(e.x0 - S.x[i], e.z0 - S.z[i]) < 30) l.push(e.i, c(e.x0), c(e.z0), c(e.x1), c(e.z1), c(e.t), c(e.h), c(e.down), e.seed, e.k, FLY.indexOf(e.e)); if (l.length) p.link.send(JSON.stringify({ k: 'fl', w: Math.round(clock() - this.t0), l })); }
    // 路人嚇到：只送給附近的人，[路人, 程度, 方向, 誰打的] 連著排
    const sc = ev.filter(e => e.e === 'scare'), S = this.sim; if (sc.length) for (const [k, p] of this.peers) { if (!p.up) continue; const i = S.P[k].i, o = []; for (const e of sc) if (e.k !== k && o.length < 96 && Math.hypot(S.x[e.i] - S.x[i], S.z[e.i] - S.z[i]) < 14) o.push(e.i, Math.round(e.v * 100), Math.round(Math.atan2(e.x, e.z) * 40.7437), e.k); if (o.length) p.link.send(JSON.stringify({ k: 'sc', l: o })); } }
  take(k, b) { const p = this.peers.get(k), i = p && readInput(b); if (!i) return; if (p.inAt && (i.seq - p.seq & 65535) > 32768) return; const n = p.inAt ? i.push - p.push & 255 : 0; const o = p.inAt ? i.open - (p.open || 0) & 255 : 0, f = p.inAt ? (i.flick >> 1) - ((p.flick || 0) >> 1) & 127 : 0; const u = p.inAt ? i.use - (p.use || 0) & 255 : 0; p.use = i.use; p.open = i.open; p.flick = i.flick; p.push = i.push; p.seq = i.seq; p.inAt = clock(); p.tick = this.sim.tick; this.sim.input(k, { ...i, push: n > 0 && this.sim.tick > 0, open: o > 0 && this.sim.tick > 0, use: u > 0 && this.sim.tick > 0, flick: f > 0 && this.sim.tick > 0 ? i.flick & 1 ? 1 : -1 : 0 }); }
  /** 有人斷線：改由電腦接手，這一局照樣打完 */
  leave(k) { this.peers.delete(k); if (!this.bots[k]) this.bots[k] = new Bot(k, 'both', .7, this.sim.rnd); }
}

export class GuestSession {
  constructor(nav, { seed, roster, me, link }) {
    const S = this.sim = new Sim(nav, { seed, players: roster.length, creep: JAM.creep, race: true }), n = S.n; S.dn.fill(4); S.guest = true; /* 打飛誰由房主決定 */ this.players = roster.map(q => ({ ...q })); this.bots = []; this.a = this.b = unpack(S.pack());
    Object.assign(this, { nav, me, link, live: true, hold: false, events: [], pend: [], acc: 0, seq: 0, push: 0, open: 0, flick: 0, used: 0, skip: 0, rtt: 0, tl: new Timeline({ delay: 120, min: 80 }), in: { mx: 0, mz: 0, rx: 0, rz: 0 }, hx: new Float32Array(512), hz: new Float32Array(512), cx: 0, cz: 0, ex: 0, ez: 0, ack: -1, ar: -1, arAt: 0, crowdAt: 0, bytes: 0, err: 0 });
    for (const k of ['fx', 'fz', 'tx', 'tz', 'at', 'du', 'ty', 'seen']) this[k] = new Float64Array(n); this.w = new Float64Array(n).fill(-1); for (let i = 0; i < n; i++) { this.fx[i] = this.tx[i] = S.x[i]; this.fz[i] = this.tz[i] = S.z[i]; this.ty[i] = S.yaw[i]; this.du[i] = 1; }
    const i = S.P[me].i; this.px = S.x[i]; this.pz = S.z[i];
  }
  /** 現在的比賽時間，已經扣掉網路延遲，所以和房主同時出發 */
  get g() { const l = this.tl.last; return !l || l.g === WAIT ? WAIT : l.g + (clock() - this.tl.off - l.w + this.rtt / 2) / 1000; }
  get count() { const g = this.g; return g === WAIT ? GAME.count : Math.max(0, -g); }
  get note() { return this.g === WAIT ? '等其他人載入…' : ''; }
  setInput(k, i) { if (k !== this.me) return; Object.assign(this.in, i); if (this.count) return; if (i.push) this.want = true; if (i.open) this.wantO = true; if (i.use) this.wantU = true; if (i.flick) this.wantF = i.flick; }
  view() { return { a: this.b, b: this.b, k: 1 }; }
  recv(b) { this.bytes += b.byteLength; const k = new Uint8Array(b)[0]; if (k === KIND.player) this.state(readPlayers(b, this.players.length)); else if (k === KIND.crowd) this.crowd(b); }
  state(s) {
    if (!s) return; const last = this.tl.last; this.tl.push(s, clock()); if (last && s.w < last.w) return; const S = this.sim, q = s.P[this.me], p = S.P[this.me]; s.P.forEach((v, k) => { const o = S.P[k]; o.done = v.done; o.rank = v.rank; o.item = v.item; if (k !== this.me) o.left = v.left; }); if (s.age === 255 || s.age > 90 || clock() < this.skip) return;
    // 房主算的位置，和我當時預測的位置差多少；差太多直接移過去，其他的之後慢慢補
    const h = Math.min(this.seq - 1, this.seq - (this.seq - s.ack & 65535) + s.age - 1); /* 房主可能比我多算一步，那一步我還沒有紀錄 */ if (h < 0 || this.seq - h > 500) return; const ex = q.x - this.hx[h & 511] - this.cx, ez = q.z - this.hz[h & 511] - this.cz; this.err = Math.hypot(ex, ez); this.ex = ex; this.ez = ez; if (this.err > 2.5) { this.shift(ex, ez); this.px = S.x[p.i]; this.pz = S.z[p.i]; this.ex = this.ez = 0; } const d = turn(q.ra - p.ra); if (Math.abs(d) > .2) p.ra += d * .3; /* 傘被卡住的程度以房主為準 */
  }
  shift(a, b) { const S = this.sim, i = S.P[this.me].i; S.x[i] += a; S.z[i] += b; this.cx += a; this.cz += b; }
  crowd(b) {
    const now = clock(), w = new DataView(b).getUint32(1), B = this.b, S = this.sim; this.crowdAt = now;
    readCrowd(b, S.n, (i, x, z, yaw, f) => { if (w <= this.w[i]) return; const gap = this.w[i] < 0 ? .1 : Math.max(.08, Math.min(.6, (w - this.w[i]) / 1000)), dx = x - B.x[i], dz = z - B.z[i], d = Math.hypot(dx, dz), jump = d > 3; this.w[i] = w; this.seen[i] = now; this.fx[i] = jump ? x : B.x[i]; this.fz[i] = jump ? z : B.z[i]; this.tx[i] = x; this.tz[i] = z; this.at[i] = now; this.du[i] = gap * 1150; this.ty[i] = yaw; B.sp[i] = jump ? 0 : Math.min(2, d / gap); B.fl[i] = f; S.hd[i] = f & 1 ? .1 : 0; S.fl[i] = f & 2 ? .5 : 0; S.su[i] = f & 4 ? 1 : 0; S.px[i] = S.pz[i] = 0; });
  }
  /** 房主說的道具事件：檢查過才用 */
  #item(e) {
    const S = this.sim, n = this.players.length, me = this.me, o = { e: e.e, k: e.k | 0, x: num(e.x), z: num(e.z) }; if (e.e !== 'peel' && !(Number.isInteger(e.k) && e.k >= 0 && e.k < n)) return; if (e.e === 'item' || e.e === 'use') { if (!ITEM.kinds.includes(e.item)) return; o.item = e.item; } if (e.e === 'vend') o.v = num(e.v) | 0;
    if (e.e === 'use') { o.yaw = num(e.yaw); o.t = Math.max(0, Math.min(5, num(e.t))); S.P[o.k].item = ''; if (e.item === 'boar' && o.k === me) { S.ride(me, o.yaw); this.ex = this.ez = 0; this.skip = clock() + o.t * 1000 + this.rtt + 250; } } if (e.e === 'item') S.P[o.k].item = o.item; if (e.e === 'peel') { o.id = num(e.id); o.on = e.on ? 1 : 0; }
    if (e.e === 'gather') { if (!Array.isArray(e.who)) return; o.who = e.who.slice(0, ITEM.mic.most).filter(i => Number.isInteger(i) && i >= 0 && i < S.m); o.t = Math.max(0, Math.min(5, num(e.t))); S.grab({ ...o, who: o.who.filter(i => i === S.P[me].i) }); } this.pend.push(o);
  }
  event(m) { if (m.k === 'ev' && Array.isArray(m.l)) for (const e of m.l.slice(0, 40)) { const n = this.players.length; if (e && SHARE.includes(e.e)) { this.#item(e); continue; } if (!e || !(e.k >= 0 && e.k < n) || !['push', 'hit', 'board', 'open'].includes(e.e) || (e.e === 'push' || e.e === 'open') && e.k === this.me || e.e === 'hit' && !(e.by >= 0 && e.by < n)) continue; if (e.e === 'hit' && e.k === this.me) { const p = this.sim.P[this.me]; p.stag = PUSH.stagger; p.dash = 0; } this.pend.push({ e: e.e, k: e.k | 0, by: e.by | 0, rank: num(e.rank), x: num(e.x), z: num(e.z) }); }
    if (m.k === 'fl' && Array.isArray(m.l)) { const S = this.sim, last = this.tl.last, gone = last ? Math.max(0, Math.min(.35, (clock() - this.tl.off - num(m.w) + this.rtt / 2) / 1000)) : 0; for (let q = 0; q + 10 < m.l.length && q < 1100; q += 11) { const v = m.l.slice(q, q + 11).map(num), i = v[0]; if (!Number.isInteger(i) || i < 0 || i >= S.m || !(v[5] > 5 && v[5] < 300)) continue; const e = { e: FLY[v[10]] || 'fling', i, k: v[9] | 0, x0: v[1] / 100, z0: v[2] / 100, x1: v[3] / 100, z1: v[4] / 100, t: v[5] / 100, h: Math.min(5, v[6] / 100), down: Math.min(3, Math.max(.05, v[7] / 100)), seed: v[8] };
      if (i === S.P[this.me].i) { /* 自己被打飛：從自己看到的位置起飛，落地前不校正 */ e.x0 = S.x[i]; e.z0 = S.z[i]; this.ex = this.ez = 0; this.skip = clock() + (e.t - gone) * 1000 + this.rtt + 250; } else if (i < S.n) { this.fx[i] = this.tx[i] = e.x1; this.fz[i] = this.tz[i] = e.z1; } S.flung(e, gone); this.pend.push(e); } }
    if (m.k === 'sc' && Array.isArray(m.l)) for (let q = 0; q + 3 < m.l.length && q < 96; q += 4) { const i = m.l[q], a = num(m.l[q + 2]) / 40.7437; if (Number.isInteger(i) && i >= 0 && i < this.sim.n && this.pend.length < 200) this.pend.push({ e: 'scare', i, k: m.l[q + 3] | 0, v: Math.max(0, Math.min(1, num(m.l[q + 1]) / 100)), x: Math.sin(a), z: Math.cos(a) }); }
    if (m.k === 'end' && Array.isArray(m.r) && m.r.length === this.players.length) { this.sim.P.forEach((p, k) => { const r = m.r[k] || []; p.done = num(r[0]); p.left = num(r[1]); p.rank = num(r[2]); p.shoves = num(r[3]); p.rodT = num(r[4]); }); this.sim.over = true; } }
  advance(dt) {
    this.events.length = 0; this.events.push(...this.pend.splice(0)); const S = this.sim, B = this.b, n = S.n, now = clock(), i0 = S.P[this.me].i, g = this.g; if (S.over) return;
    // 附近的路人：從現在的位置滑到收到的位置
    const e = Math.min(1, dt * 10), a = areaOf(S.x[i0], S.z[i0]); if (a !== this.ar) { this.ar = a; this.arAt = now; } const fresh = now - this.crowdAt < 1000, turn4 = this.turn4 = (this.turn4 | 0) + 1;
    for (let i = 0; i < n; i++) { const u = now - this.at[i]; if (this.at[i]) { const k = Math.min(1, u / this.du[i]); B.x[i] = this.fx[i] + (this.tx[i] - this.fx[i]) * k; B.z[i] = this.fz[i] + (this.tz[i] - this.fz[i]) * k; if (u > this.du[i] + 250) B.sp[i] = 0; B.yaw[i] += turn(this.ty[i] - B.yaw[i]) * e; }
      // 應該看得到卻很久沒消息的人，其實已經走掉了：移到看不到的地方
      if (fresh && (i + turn4) % 8 === 0 && now - Math.max(this.seen[i], this.arAt) > 2200 && level(a, areaOf(B.x[i], B.z[i]), (B.x[i] - S.x[i0]) * 1.05, (B.z[i] - S.z[i0]) * 1.05)) { this.fx[i] = this.tx[i] = B.x[i] = 400; this.fz[i] = this.tz[i] = B.z[i] = 400; B.sp[i] = 0; } }
    S.air(dt); for (const i of S.airL) if (i < n) { B.x[i] = S.fly[i] > 0 ? S.x[i] : S.bx0[i]; B.z[i] = S.fly[i] > 0 ? S.z[i] : S.bz0[i]; B.sp[i] = 0; } /* 在空中的人照事件飛，不等封包 */ S.x.set(B.x.subarray(0, n)); S.z.set(B.z.subarray(0, n));
    // 其他玩家：晚一點點播放，走起來才順
    const v = this.tl.at(now); if (v) v.a.P.forEach((p, k) => { if (k === this.me) return; const i = n + k, q = v.b?.P[k] || p, t = v.b ? v.k : 0, far = Math.hypot(q.x - p.x, q.z - p.z) > 2.5, o = B.P[k]; B.x[i] = S.x[i] = far ? q.x : p.x + (q.x - p.x) * t; B.z[i] = S.z[i] = far ? q.z : p.z + (q.z - p.z) * t; B.yaw[i] = p.yaw + turn(q.yaw - p.yaw) * t; B.sp[i] = q.sp; o.jam = !!q.jam; o.act = !!q.act; o.re = p.re + (q.re - p.re) * t; o.ra = p.ra + turn(q.ra - p.ra) * t; o.dash = !!q.dash; o.stag = !!q.stag; o.hard = !!q.hard; o.press = !!q.press; o.done = q.done; o.rank = q.rank; o.left = q.left; });
    for (const i of S.airL) if (i >= n && i !== i0) { B.x[i] = S.x[i] = S.fly[i] > 0 ? S.x[i] : S.bx0[i]; B.z[i] = S.z[i] = S.fly[i] > 0 ? S.z[i] : S.bz0[i]; B.sp[i] = 0; } if (S.fly[i0] > 0) { this.px = S.x[i0]; this.pz = S.z[i0]; }
    // 自己：馬上照操作走，不等房主回覆
    if (g > 0) { this.acc = Math.min(this.acc + dt, .5); while (this.acc >= DT) { this.acc -= DT; this.step(); } } B.t = S.t = g === WAIT ? 0 : Math.max(0, g);
    const p = S.P[this.me], o = B.P[this.me], k = this.acc / DT; B.x[i0] = this.px + (S.x[i0] - this.px) * k; B.z[i0] = this.pz + (S.z[i0] - this.pz) * k; B.yaw[i0] = S.yaw[i0]; B.sp[i0] = Math.hypot(S.vx[i0], S.vz[i0]); Object.assign(o, { jam: p.jam, act: p.act, re: p.re, ra: p.ra, dash: p.dash > 0, hard: p.hard > 0, press: p.press > 0, stag: p.stag > 0, done: p.done, rank: p.rank, left: p.done ? 0 : p.left });
  }
  step() {
    const S = this.sim, p = S.P[this.me], i = p.i, hit = this.want && !p.done; this.want = false; if (hit) { this.push = this.push + 1 & 255; } const us = this.wantU && !p.done; this.wantU = false; if (us) this.used = this.used + 1 & 255; const up = this.wantO && !p.done, fk = !p.done && this.wantF || 0; this.wantO = false; this.wantF = 0; if (up) this.open = this.open + 1 & 255; if (fk) this.flick = ((this.flick >> 1) + 1 & 127) << 1 | (fk > 0 ? 1 : 0); this.px = S.x[i]; this.pz = S.z[i];
    S.input(this.me, { ...this.in, push: hit, open: up, flick: fk }); S.events.length = 0; S.predict(this.me); for (const e of S.events) if (e.k === this.me && e.e !== 'hit' && e.e !== 'board') this.events.push(e);
    const a = this.ex * .12, b = this.ez * .12; if (Math.abs(a) + Math.abs(b) > 1e-4) { this.shift(a, b); this.ex -= a; this.ez -= b; }
    const s = this.seq; this.hx[s & 511] = S.x[i] - this.cx; this.hz[s & 511] = S.z[i] - this.cz; if (hit || up || fk || us || s % 2 === 0) this.link.send(packInput(s & 65535, this.in, this.push, this.open, this.flick, this.used), true); this.seq++;
  }
}
