// 環境音：人群、煙火、月台、手扶梯、路人喊「新年快樂」、車站廣播、最後 5 秒末班車離站，還有倒數滴聲。
// 人群、煙火、列車、手扶梯是實地錄音，喊話和廣播是語音合成，滴聲是程式算的；來源和授權在 vendor/授權清單.md。
// 開局後才載入，載不到就安靜，遊戲照常。每台裝置各自播，不送封包。main.js 每幀呼叫一次 ambience(G)。
import { audio, rest, wake, play } from './sound.js';
import { GAME } from './config.js';
import { WELLS } from './layout.js';
/** 可調：各種聲音的音量 */
export const VOL = { crowd: .62, fireworks: .8, boom: .75, platform: .5, escalator: .55, shout: .8, pa: .85, depart: 1.15, arrive: .5, item: .95 };
/** 可調：路人喊話間隔（秒）、廣播間隔、近處煙火間隔、對向列車間隔、倒數從剩幾秒開始滴 */
export const GAP = { shout: [4, 9], pa: [5, 9], boom: [2, 5], arrive: [26, 40], beep: 20 };
const DIR = new URL('../assets/sound/', import.meta.url), FILES = ['crowd_out', 'fireworks', 'voices', 'pa', 'crowd_in', 'fx', 'platform', 'escalator', 'depart'], LATE = 5;
const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// 每區的設定。區：0 月台 1 穿堂 2 地下通道 3 騎樓和出口，4～6 是手扶梯（由下往上）
//               室外人群 室內人群 煙火   煙火低通 月台  廣播  廣播低通 離站  離站低通 回音
const AREA = [[0, .95, 0, 200, 1, 1, 9000, 1, 16000, .34], [0, 1, 0, 200, .2, 1, 9000, .62, 1500, .34], [.1, .95, .05, 260, .06, .9, 7000, .5, 900, .26], [.75, .3, .5, 1100, 0, .55, 2600, .5, 620, .12],
  [0, .9, 0, 200, .6, .95, 8000, .8, 4000, .32], [0, .9, 0, 200, .12, .95, 8000, .55, 1200, .3], [.25, .75, .16, 420, 0, .75, 4500, .5, 750, .22]], OUT = [1, 0, 1, 14000, 0, .4, 2000, .5, 560, .04];
const buf = {}; let meta = null, loading = false, N = null, st = null, held = false, t0 = 0, next = {}, said = [], busyTo = 0, beep = null, dep = null, level = 0, near = 0, tail = null, race = false, counting = false, ask = null, shut = null, pas = [], retry = 0, shouts = 0, booms = 0;

/** 分批載入：一次只抓、只解一個，中間停一下；開局倒數時只載最先聽到的那一個，其他等走起來再載，不跟場景和連線搶 */
const need = () => [...FILES.slice(0, 2), ...(race ? ['items'] : []), ...FILES.slice(2)], nap = ms => new Promise(r => setTimeout(r, ms));
async function load(ac) {
  if (loading) return; loading = true;
  try { meta ??= await (await fetch(new URL('sound.json', DIR))).json(); let n = 0; for (const f of need()) { if (buf[f]) continue; if (n++) await nap(600); while (n > 1 && counting) await nap(300); if (!N) break; /* 已經離開這一局 */ const r = await fetch(new URL(f + '.mp3', DIR)); if (!r.ok) throw 0; const a = await r.arrayBuffer(); buf[f] = await new Promise((ok, no) => ac.decodeAudioData(a, ok, no)); } } catch { } loading = false;
}
const gain = (ac, v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }, low = (ac, f, to) => { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = .3; b.connect(to); return b; };
const pan = (ac, v, to) => { if (!ac.createStereoPanner) return to; const p = ac.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
/** 一條總線 → 各種聲音各自的音量和低通；喊話另外送一份到回音 */
function graph(ac, out) {
  const bus = gain(ac, 0, out), duck = gain(ac, 1, bus), n = ac.sampleRate * 1.3 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let q = 0; for (let i = 0; i < n; i++) { q += (Math.random() * 2 - 1 - q) * .35; d[i] = q * Math.exp(-i / n * 6.5); } } const verb = ac.createConvolver(); verb.buffer = ir; verb.connect(bus);
  const g = { ac, bus, duck, verb, wet: gain(ac, 0, verb), cOut: gain(ac, 0, duck), cIn: gain(ac, 0, duck), plat: gain(ac, 0, duck), esc: gain(ac, 0, duck), on: {} }; g.fwL = low(ac, 14000, duck); g.fw = gain(ac, 0, g.fwL); g.paL = low(ac, 9000, bus); g.pa = gain(ac, 0, g.paL); g.depL = low(ac, 16000, bus); g.dep = gain(ac, 0, g.depL); g.say = gain(ac, 1, bus); g.say.connect(g.wet); return g;
}
/** 循環：檔案頭尾各多接了一段同樣的內容，所以從 0.1 秒循環到 0.1+長度，接點是連續的 */
function loop(name, to, side, at, rate = 1) { const s = N.ac.createBufferSource(), L = meta[name].loop; s.buffer = buf[name]; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + L; s.playbackRate.value = rate; s.connect(pan(N.ac, side, to)); s.start(0, .1 + at * L); return s; }
function one(file, key, to, { vol = 1, side = 0, at = 0, rate = 1, lp = 0 } = {}) { if (!buf[file]) return 0; const [a, d] = meta[file][key], s = N.ac.createBufferSource(); s.buffer = buf[file]; s.playbackRate.value = rate; const v = gain(N.ac, vol, lp ? low(N.ac, lp, pan(N.ac, side, to)) : pan(N.ac, side, to)); s.connect(v); s.start(N.ac.currentTime + at, a, d); s.onended = () => v.disconnect(); if (file === 'pa') pas = [...pas.slice(-3), v]; return d / rate; }
const to = (p, v, k = .5) => p.setTargetAtTime(v, N.ac.currentTime, k);
function loops() { // 每種聲音左右各一份、起點不同、快慢差一點，聽不出重複；載好一種就開一種
  const L = N.on, add = (k, f) => { if (!L[k] && buf[k]) L[k] = f(); };
  add('crowd_out', () => [loop('crowd_out', N.cOut, -.75, .05), loop('crowd_out', N.cOut, .75, .55, .96)]); add('crowd_in', () => [loop('crowd_in', N.cIn, -.75, .2), loop('crowd_in', N.cIn, .75, .7, .97)]); add('fireworks', () => [loop('fireworks', N.fw, 0, Math.random())]); add('platform', () => [loop('platform', N.plat, 0, 0)]); add('escalator', () => [loop('escalator', N.esc, 0, 0)]);
}
function stop(sec) { if (!N) return; const g = N; N = null; dep = null; const t = g.ac.currentTime; g.bus.gain.cancelScheduledValues(t); g.bus.gain.setTargetAtTime(0, t, sec / 4); if (sec > 1) { /* 結算：列車繼續開走再淡出 */ g.depL.disconnect(); g.depL.connect(g.tail); g.tail.gain.setTargetAtTime(0, t + 3.5, 2); } setTimeout(() => { for (const L of Object.values(g.on)) for (const s of L) try { s.stop(); } catch { } g.bus.disconnect(); }, sec * 1000 + 200); setTimeout(() => { g.tail.disconnect(); }, 14000); tail = g; }
/** 立刻收掉上一局還在開走的列車 */
function cut() { if (tail) { tail.tail.gain.cancelScheduledValues(0); tail.tail.gain.setTargetAtTime(0, tail.ac.currentTime, .15); tail = null; } }
function begin(ac, out) { N = graph(ac, out); cut(); N.tail = gain(ac, 1, out); t0 = 0; said = []; busyTo = 0; retry = 20; dep = null; shut = null; near = 0; shouts = booms = 0; next = { shout: 2.5, pa: 4, boom: 1, arrive: R(8, 20), slow: 0 }; to(N.bus.gain, 1, .6); }
const TALK = { 0: ['gap', 'first', 'last', 'hello'], 1: ['first', 'run', 'last', 'hello'], 2: ['run', 'last', 'hello'], 3: ['last', 'hello', 'run'], 4: ['hold'], 5: ['hold'], 6: ['hold'] };
/** 廣播：先響提示音再說話。上一句沒說完不會再開口 */
function announce(k) { const d = one('pa', 'chime', N.pa, { vol: .8 }); if (!d) return false; const e = one('pa', k, N.pa, { at: 1.5 }); said.push(k); busyTo = t0 + 1.5 + e; to(N.duck.gain, .5, .15); return true; }
/** 第一名上車：警示音兩聲 → 廣播「車門即將關閉」。正在播的廣播直接讓開 */
function closing() { const t = N.ac.currentTime; for (const v of pas) v.gain.setTargetAtTime(0, t, .06); pas = []; for (const at of [0, 1.15]) { if (!buf.depart) break; const q = N.ac.createBufferSource(), v = gain(N.ac, .8, N.pa); q.buffer = buf.depart; q.connect(v); q.start(t + at, 0, 1.05); q.onended = () => v.disconnect(); } const e = one('pa', 'chime', N.pa, { vol: .8, at: 2.3 }) && one('pa', 'close', N.pa, { at: 3.8 }); said.push('close'); busyTo = t0 + 3.8 + (e || 0); }
/** 多人競速：沒有計時，不滴倒數，也不播講到末班車時間的廣播。開局前呼叫；單人傳 false */
ambience.race = on => { race = !!on; };
/** 第一名上車時呼叫：sec 秒後關門。期間每秒滴一聲，最後 5 秒變急並播關門離站。重複呼叫只會修正剩餘秒數 */
ambience.depart = (sec = 15) => { ask = sec; };
/** 道具音效：play.vend()、water、boar、slip、peel、mic。可給 { vol, side }：遠近 0～1、左右 -1～1。還沒載好就用短音代替 */
const item = (k, spare) => ({ vol = 1, side = 0 } = {}) => { const A = audio(); if (!A || A.ac.state !== 'running') return; const B = buf.items; if (!B) { if (vol > .4) spare(); return; } if (playing > 4) return; const [a, d] = meta.items[k], s = A.ac.createBufferSource(), v = gain(A.ac, vol * VOL.item, pan(A.ac, side, A.out)); playing++; s.buffer = B; s.connect(v); s.start(0, a, d); s.onended = () => { playing--; v.disconnect(); }; if (N && vol > .4 && d > 1) { loud = t0 + d * .8; } }; let playing = 0, loud = 0;
Object.assign(play, { vend: item('vend', () => play.poke()), water: item('water', () => play.push()), boar: item('boar', () => play.hit()), slip: item('slip', () => play.thud()), peel: item('peel', () => play.poke()), mic: item('mic', () => play.push()) });
const NEW = ['ny0', 'ny1', 'ny2', 'ny3', 'ny4', 'ny5', 'ny6', 'ny7', 'ny8', 'ny9', 'ny10', 'ny11', 'nya0', 'nya1', 'grp0', 'grp1', 'grp2'], ELSE = ['go0', 'go1', 'jam0', 'jam1', 'hny0', 'hny1'];

/** main.js 每幀呼叫一次。G.state：play 進行中、pause 暫停、over 結算、home 和 load 不出聲 */
export function ambience(G) {
  const A = audio(), s = G.ses, play1 = G.state === 'play', live = play1 || G.state === 'pause', freeze = G.state === 'pause' && !s?.live; if (!A) return; const { ac, out } = A;
  if (freeze) { if (ac.state === 'running' && !held) rest(); held = ac.state !== 'running'; return; } if (held) { held = false; wake(); } // 單人暫停：整個聲音凍結，回來從原處接著播；連線時時間照走，聲音也照走
  if (!live || !s) { if (N) stop(G.state === 'over' ? 2.5 : .5); if (G.state !== 'over') cut(); beep = null; ask = null; return; } if (ac.state !== 'running') return;
  if (!N || st !== s) { if (N) stop(.3); st = s; begin(ac, out); loud = 0; counting = true; load(ac); beep = null; } counting = G.count > 0;
  const b = s.b, me = b.P[G.me], now = ac.currentTime, dt = Math.min(.1, now - (N.last ?? now)); N.last = now; t0 += dt; if (ask !== null) { const first = !shut; shut = { end: b.t + ask }; ask = null; if (first) closing(); }
  const left = race ? shut ? shut.end - b.t : Infinity : GAME.time - b.t; // 剩幾秒關門；競速模式在第一名上車前沒有時限
  // 倒數滴聲：剩 20 秒每秒一聲、10 秒每秒兩聲、5 秒每秒四聲。上車或時間到就不再響（每聲都很短，不預排）
  if (!G.count && (race || !me.done) && left > 0 && left <= GAP.beep && play1) { const r = left > 10 || race && left > LATE ? 1 : left > LATE ? .5 : .25, k = Math.ceil(left / r) * r; if (k !== beep) { beep = k; play.beep(left > 10 ? 0 : left > LATE ? 1 : 2); } }
  if (left <= LATE && left > 0 && !dep && buf.depart) { const q = ac.createBufferSource(); q.buffer = buf.depart; q.connect(N.dep); q.start(0, LATE - left); dep = q; }
  if (t0 < next.slow) return; next.slow = t0 + .2; loops(); // 以下每 0.2 秒算一次
  const ar = G.area ?? 3, x = b.x[me.i], z = b.z[me.i], V = ar === 3 && x > 39 ? OUT : AREA[ar]; let n = 0; for (let i = 0; i < b.m; i++) { const dx = b.x[i] - x, dz = b.z[i] - z; if (dx * dx + dz * dz < 9) n++; } near += (clamp((n - 2) / 16) - near) * .25; const k = .62 + near * .6; // 身邊 3 公尺內越多人越大聲
  if (!loading && t0 > retry && !need().every(f => buf[f])) { retry = t0 + 20; load(ac); } const quiet = busyTo > t0 || loud > t0 || left <= LATE; to(N.duck.gain, quiet ? .5 : 1, quiet ? .15 : .5); to(N.cOut.gain, V[0] * VOL.crowd * k); to(N.cIn.gain, V[1] * VOL.crowd * k); to(N.fw.gain, V[2] * VOL.fireworks); to(N.fwL.frequency, V[3]); to(N.plat.gain, V[4] * VOL.platform); to(N.pa.gain, V[5] * VOL.pa, .2); to(N.paL.frequency, V[6]); to(N.dep.gain, V[7] * VOL.depart, .1); to(N.depL.frequency, V[8], .2); to(N.wet.gain, V[9]);
  let e = ar > 3 ? 1 : 0; if (ar < 4) for (const w of WELLS) if (w.low === ar || w.high === ar) { const g = Math.hypot(x - w.x, z - (w.low === ar ? w.z : w.z - w.len - 6)); e = Math.max(e, clamp(1 - g / 9) * .7); } to(N.esc.gain, e * VOL.escalator);
  if (G.count > 0) return;
  if (t0 > next.shout && shouts < 3 && buf.voices) { const far = Math.random(), key = Math.random() < .78 ? pick(NEW) : pick(ELSE); if (key !== N.lastSay) { N.lastSay = key; shouts++; const d = one('voices', key, N.say, { vol: VOL.shout * (1 - far * .6), side: R(-.85, .85), rate: R(.95, 1.06), lp: 9000 - far * 6000 }); setTimeout(() => shouts--, d * 1000); next.shout = t0 + R(...GAP.shout); } }
  if (t0 > busyTo && buf.pa) { const fresh = k => !said.includes(k); if (!race && left < 32 && left > 17 && fresh('hurry')) announce('hurry'); else if (!race && left < 12.6 && left > 11 && fresh('close')) announce('close'); else if (t0 > next.pa && left > 47) { const L = race ? TALK[ar].filter(k => k !== 'last') : TALK[ar], c = L.find(fresh) ?? (ar < 4 ? L.find(k => k !== said.at(-1) && k !== said.at(-2)) : null); if (c && announce(c)) next.pa = busyTo + R(...GAP.pa); } }
  if (V[2] > .1 && t0 > next.boom && booms < 2 && buf.fx) { const side = R(-.8, .8), vol = V[2] * VOL.boom * R(.45, 1), lp = V[3] * R(.35, 1), up = Math.random() < .5; booms++; if (up) one('fx', 'whiz', N.duck, { vol: vol * .6, side, rate: R(.85, 1.2), lp }); const d = one('fx', 'boom' + (Math.random() * 5 | 0), N.duck, { vol, side, at: up ? 1.15 : 0, rate: R(.85, 1.12), lp }); setTimeout(() => booms--, d * 1000 + 1200); next.boom = t0 + R(...GAP.boom); }
  if ((ar < 2 || ar === 4) && t0 > next.arrive && left > 34 && buf.fx) { one('fx', 'arrive', N.duck, { vol: VOL.arrive * V[4] ** .5, side: -.3, lp: ar ? 2200 : 9000 }); next.arrive = t0 + 28 + R(...GAP.arrive); }
}
/** 測試用：看目前載好哪些、正在播什麼 */
export const ambState = () => ({ files: Object.keys(buf), on: N ? Object.keys(N.on) : [], said: [...said], dep: !!dep, t: t0, shouts, booms, node: N });
