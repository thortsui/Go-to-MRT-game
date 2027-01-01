// 遊戲主程式：選單、鏡頭、HUD。規則在 sim.js，一局的管理在 session.js。
import * as T from 'three';
import { ZONES } from './layout.js';
import { World } from './world.js';
import { Night } from './night.js';
import { Input } from './input.js';
import { Nav } from './nav.js';
import { HostSession } from './session.js';
import { CrowdView } from './crowd_view.js';
import { GAME, PUSH, QUALITY, COLORS, clockText } from './config.js';
import { areaOf, heightAt, WG } from './space.js';
import { play, wake, rest, setMute, muted } from './sound.js';
const $ = q => document.querySelector(q), body = document.body, store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };
const coarse = matchMedia('(pointer:coarse)').matches; body.classList.toggle('touch', coarse); addEventListener('touchstart', () => body.classList.add('touch'), { once: true, passive: true });
const renderer = new T.WebGLRenderer({ canvas: $('#view'), antialias: devicePixelRatio < 2, powerPreference: 'high-performance' }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .1, 120), hemi = new T.HemisphereLight('#fff6e8', '#d8cdbb', 2.2), sun = new T.DirectionalLight('#fff0d8', 1.5); scene.add(hemi, sun, sun.target); const NIGHT = new T.Color('#131a2c'), DARK = new T.Color('#2b2a28'); scene.background = NIGHT;
const world = new World(renderer, scene, cam), crowd = new CrowdView(scene); world.game = true; world.roofless = true;
const G = { state: 'load', ses: null, yaw: -Math.PI / 2, pitch: 0, idle: 9, eye: new T.Vector3(), look: new T.Vector3(), dist: 5.2, count: 0, wait: false, q: -1, lv: coarse ? 1 : 2, skin: (parseInt(store.get('mrtSkin')) || 0) & 3, fps: 60, slow: 0 };
const still = matchMedia('(prefers-reduced-motion:reduce)'), push = { el: $('#bpush'), key: 'KeyK', onDown: () => { if (G.state === 'play' && !G.count) G.push = true; } };
const input = new Input({ zone: $('#stickzone'), stick: $('#stick'), look: $('#look'), buttons: [push], rod: { el: $('#bumb'), keys: { KeyJ: [-1, 0], KeyL: [1, 0], KeyI: [0, 1] } }, onLook: (dx, dy) => { const k = 3.4 / Math.min(innerWidth, 900); G.yaw -= dx * k; G.pitch = Math.max(-.35, Math.min(.5, G.pitch + dy * k * .6)); G.idle = 0; } });

// ---------- 介面 ----------
const night = new Night($('#home')); const show = s => { for (const k of ['home', 'solo']) $('#' + k).hidden = k !== s; if (s) $('#' + s).scrollTop = 0; night.show(s === 'home'); }, busy = (t, p = 0) => { $('#load').hidden = !t; if (t) { $('#ltext').textContent = t; $('#load u').style.width = p * 100 + '%'; } };
let tt = 0; const toast = t => { $('#toast').textContent = t; clearTimeout(tt); tt = setTimeout(() => $('#toast').textContent = '', 2600); }, say = (t, s = 1.6) => { $('#say').textContent = t; G.sayT = s; };
for (const b of ['#bmatch', '#bhost', '#bjoin']) $(b).onclick = () => toast('連線功能尚未開放，請先玩「電腦模式」');
$('form').onsubmit = e => { e.preventDefault(); $('#name').blur(); }; $('#name').value = store.get('mrtName') || ''; $('#name').onchange = () => store.set('mrtName', $('#name').value.trim());
$('#bsolo').onclick = () => { wake(); show('solo'); faces(); }; $('#sback').onclick = () => show('home'); $('#sstart').onclick = () => begin();
$('#keys').textContent = coarse ? '左手搖桿走路，滑畫面中間轉視角，右手拖雨傘搖桿、按擠。' : 'WASD 走路，拖曳畫面轉視角，J 往左撥、L 往右撥、I 往前戳，K 擠，Esc 暫停。雨傘搖桿也可以用滑鼠拖。';
const setPause = on => { if (on ? G.state !== 'play' : G.state !== 'pause') return; G.state = on ? 'pause' : 'play'; $('#pause').hidden = !on; input.reset(); G.push = false; }; $('#bpause').onclick = () => setPause(true); $('#pgo').onclick = () => setPause(false); $('#pagain').onclick = $('#ragain').onclick = () => begin(); $('#pexit').onclick = $('#rexit').onclick = () => home();
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') setPause(G.state === 'play'); }); addEventListener('visibilitychange', () => { if (document.hidden) { setPause(true); rest(); } else wake(); });
const paintMute = () => { body.classList.toggle('mute', muted()); $('#bmute').setAttribute('aria-label', muted() ? '開聲音' : '靜音'); }; $('#bmute').onclick = () => { setMute(!muted()); wake(); paintMute(); }; paintMute();
$('#bfull').hidden = !document.documentElement.requestFullscreen; $('#bfull').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('這個瀏覽器不支援全螢幕'));
const setQ = q => { G.q = q; if (q >= 0) G.lv = q; const v = QUALITY[G.lv]; crowd.q = v; document.querySelectorAll('#quality button').forEach(b => b.classList.toggle('on', +b.dataset.q === q)); size(); }; document.querySelectorAll('#quality button').forEach(b => b.onclick = () => { store.set('mrtQ', b.dataset.q); setQ(+b.dataset.q); });
const size = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[G.lv].px)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 66 : 54; cam.updateProjectionMatrix(); G.rects = null; }; addEventListener('resize', size);
/** 選造型的小圖：直接用遊戲裡的模型畫 */
let faced = false; function faces() { if (faced) return; faced = true; const box = $('#skins'), S = new T.Scene(), C = new T.PerspectiveCamera(26, .75, .1, 20); C.position.set(.75, 1.35, 3.7); C.lookAt(0, .78, 0); S.add(new T.HemisphereLight('#fff', '#ccc2b0', 2.6), Object.assign(new T.DirectionalLight('#fff', 1.6), {})); const W = 150, H = 200, rt = new T.WebGLRenderTarget(W, H, { samples: 4, colorSpace: T.SRGBColorSpace }), px = new Uint8Array(W * H * 4), mat = new T.MeshLambertMaterial({ vertexColors: true, map: crowd.map });
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(crowd.geo[`p${i}_0`], mat); S.add(m); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(S, C); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); S.remove(m); const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = cv.getContext('2d'), d = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W * 4; x++) { const v = px[(H - 1 - y) * W * 4 + x]; d.data[y * W * 4 + x] = x % 4 === 3 ? v : v; } g.putImageData(d, 0, 0);
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', ['格紋圍巾', '黑色連帽外套', '橘色 POLO', '淺藍丹寧'][i]); b.append(cv); b.onclick = () => { G.skin = i; store.set('mrtSkin', i); pick(); }; box.append(b); } renderer.setRenderTarget(null); rt.dispose(); const pick = () => [...box.children].forEach((b, k) => b.setAttribute('aria-checked', k === G.skin)); pick(); }

// ---------- 一局 ----------
let nav = null, zoneAt = 3;
const need = async i => { while (world.zones[i].state !== 'ready') { await world.ensure(i); if (world.zones[i].state !== 'ready') await new Promise(r => setTimeout(r, 1200)); } };
function home() { G.state = 'home'; G.ses = null; crowd.clear(); $('#labels').replaceChildren(); $('#hud').hidden = $('#bpause').hidden = $('#pause').hidden = $('#result').hidden = true; body.classList.remove('late'); show('home'); world.ensure(3); }
async function begin() {
  wake(); const tok = G.tok = {}; G.state = 'load'; G.ses = null; crowd.clear(); G.lab = []; $('#labels').replaceChildren(); $('#say').textContent = ''; $('#count').textContent = ''; $('#pause').hidden = $('#result').hidden = true; show(null); input.reset(); for (const z of [0, 1]) world.unload(z); const p = () => busy('車站準備中', Math.min(1, (world.zones[3].p + world.zones[2].p) / 2)); p(); const t = setInterval(p, 100); await Promise.all([need(3), need(2)]); clearInterval(t); if (G.tok !== tok) return;
  const s = G.ses = new HostSession(nav, { name: $('#name').value.trim(), skin: G.skin, ...(window.mrtOpt || {}) }); crowd.umb.visible = true; crowd.start(s.b, s.players); $('#labels').replaceChildren(...s.players.map((q, k) => { const b = document.createElement('b'); b.textContent = q.name; b.style.boxShadow = `inset 4px 0 ${COLORS[k]}`; b.style.paddingLeft = '10px'; b.hidden = true; return b; })); G.lab = [...$('#labels').children];
  G.yaw = -Math.PI / 2; G.pitch = 0; G.dist = 5.2; G.snap = true; G.count = GAME.count + .01; G.num = 0; G.push = false; G.wait = false; G.endT = 0; G.tick = 0; $('#hud').hidden = $('#bpause').hidden = false; body.classList.remove('late'); say('01:00 前走進車廂！', 3.2); busy(null); G.state = 'play'; G.rects = null;
}
function finish() {
  const s = G.ses, P = s.sim.P, me = P[0]; G.state = 'over'; input.reset(); $('#bpause').hidden = true; $('#hud').hidden = true; $('#labels').replaceChildren(); G.lab = []; const L = P.map((p, k) => ({ p, k })).sort((a, b) => (a.p.done || 1e6 + a.p.left) - (b.p.done || 1e6 + b.p.left)), at = L.findIndex(q => q.k === 0) + 1;
  $('#rtitle').textContent = me.done ? (me.rank === 1 ? '第一個上車！' : '趕上末班車了！') : '末班車開走了'; $('#rsub').textContent = me.done ? `${clockText(me.done)} 上車，用了 ${me.done.toFixed(1)} 秒，第 ${me.rank} 名。` : `差 ${Math.ceil(me.left)} 公尺，第 ${at} 名。${me.shoves < 4 ? '多按「擠」往前衝，會快很多。' : me.rodT > 4 ? '' : '人多走不動時，用雨傘慢慢往旁邊撥。'}`;
  $('#rows').replaceChildren(...L.map((q, i) => { const li = document.createElement('li'), a = document.createElement('span'), c = document.createElement('i'), n = document.createElement('span'), r = document.createElement('span'); a.textContent = q.p.done ? `${i + 1}` : '沒上'; c.style.background = COLORS[q.k]; n.textContent = s.players[q.k].name; r.textContent = q.p.done ? `${clockText(q.p.done)}　${q.p.done.toFixed(1)} 秒` : `差 ${Math.ceil(q.p.left)} 公尺`; li.append(a, c, n, r); if (q.k === 0) li.className = 'me'; return li; })); $('#result').hidden = false; $('#result').scrollTop = 0; me.done ? 0 : play.miss();
}
/** 鏡頭要留在同一個空間裡：從人往後找，碰到牆就停 */
function room(x, z, a) { if (a > 3) { const g = WG[a - 4]; if (z < g.a && z > g.b) return x > g.lx + .3 && x < g.rx - .3; return x > g.L + .3 && x < g.R - .3 && z > g.zh - 2.7 && z < g.zl + 2.7; } const Z = ZONES[a], dz = z - Z.origin[2], h = [2.3, 5.8, 2.35, 9.6][a]; return x > Z.x0 + .3 && x < Z.x1 - .3 && dz > -h && dz < (a ? h : 4.7) && (a !== 3 || dz < 5.8); }
const F = new T.Vector3(), V = new T.Vector3();
function camera(dt, x, y, z) {
  const a = areaOf(x, z), s = Math.sin(G.yaw), c = Math.cos(G.yaw); let d = 0; while (d < 5.2 && room(x + s * (d + .2), z + c * (d + .2), a)) d += .2; d = Math.max(.7, d); G.dist += (d - G.dist) * (G.snap ? 1 : Math.min(1, dt * (d < G.dist ? 12 : 3.5)));
  const D = G.dist, X = x + s * D, Z = z + c * D, k = D / 5.2, py = G.snap ? y : G.py + (y - G.py) * Math.min(1, dt * 14); G.py = py; const back = a > 3 ? heightAt(X, Math.max(WG[a - 4].b - 5, Math.min(WG[a - 4].a + 5, Z)), a) : py, h = Math.max(py + 3.1 + k * .75, back + 3.3) + G.pitch * 3.2; V.set(X, h, Z); G.ch = G.snap ? h : G.ch + (h - G.ch) * Math.min(1, dt * 8); cam.position.set(X, G.ch, Z); const f = 1.6 - (1 - k) * .7; /* 鏡頭被牆頂近時改成更往下看，自己才不會掉出畫面 */ G.look.set(x - s * f, py + .75, z - c * f); /* 撞到人：鏡頭往前頓一下再回來 */ G.jolt = Math.max(0, (G.jolt || 0) - dt * 4.5); if (G.jolt && !still.matches) { const q = Math.sin(G.jolt * 3.1416) * .13; cam.position.x -= s * q; cam.position.z -= c * q; cam.position.y -= q * .45; } cam.lookAt(G.look); G.snap = false; F.set(-s, 0, -c);
}
const PV = new T.Vector3(); function labels(b) { // 名字：近的先放，會疊到別的字或按鈕就不顯示
  G.rects ??= ['#info', '#tools', '#skills', '#stick'].map(q => $(q).getBoundingClientRect()).filter(r => r.width).map(r => [r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]); const sr = $('#say').textContent && $('#say').getBoundingClientRect(), R = [...G.rects]; if (G.count) R.push([innerWidth / 2 - 50, innerHeight * .2, innerWidth / 2 + 50, innerHeight * .62]); if (sr) R.push([sr.left - 4, sr.top - 4, sr.right + 4, sr.bottom + 4]); const L = crowd.at.map((q, k) => ({ q, k })).filter(o => o.q && o.k && o.q.d < 17 && areaOf(o.q.x, o.q.z) === G.area && !b.P[o.k].done).sort((a, c) => a.q.d - c.q.d), on = new Set();
  for (const { q, k } of L) { PV.set(q.x, q.y + 1.78, q.z).project(cam); if (PV.z > 1) continue; const e = G.lab[k], w = e.w ||= (e.hidden = false, e.offsetWidth), x = (PV.x + 1) / 2 * innerWidth - w / 2, y = (1 - PV.y) / 2 * innerHeight - 20; if (x < 4 || y < 4 || x + w > innerWidth - 4 || y > innerHeight - 24) continue; const r = [x, y, x + w, y + 18]; if (R.some(o => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1])) continue; R.push([r[0] - 3, r[1] - 2, r[2] + 3, r[3] + 2]); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; on.add(k); }
  G.lab.forEach((e, k) => { if (e.hidden === on.has(k)) e.hidden = !on.has(k); });
}
/** dt：畫面動畫用（最多 0.1 秒）；real：真正過了多久，倒數和遊戲時鐘用這個 */
function play1(dt, real) {
  const s = G.ses, me = s.b.P[0], i = me.i; let x = s.b.x[i], z = s.b.z[i], a = areaOf(x, z);
  // 先載好下一區；還沒好就停在門口等，時間也一起停
  if (a < 4) { zoneAt = a; if (a > 0) world.ensure(a - 1); } const low = a > 3 ? world.zones[a - 4] : null; G.wait = !!low && low.state !== 'ready' && z > WG[a - 4].a + .2 || a < 4 && world.zones[a].state !== 'ready'; if (a > 3) { world.ensure(a - 4); }
  if (G.wait) { const l = low || world.zones[a]; say(`前方準備中 ${Math.round(l.p * 100)}%，時間先暫停`, .3); }
  if (G.count > 0) { G.count -= real; const n = Math.ceil(G.count); if (n !== G.num) { G.num = n; $('#count').textContent = n > 0 ? n : ''; n > 0 ? play.count() : play.go(); } if (G.count <= 0) G.count = 0; }
  s.hold = G.wait || G.count > 0; const m = input.read(), u = input.aim(), S = Math.sin(G.yaw), C = Math.cos(G.yaw), wx = m.x * C - m.y * S, wz = -m.x * S - m.y * C; s.setInput(0, { mx: wx, mz: wz, rx: u.x * C - u.y * S, rz: -u.x * S - u.y * C, push: G.push }); if (!s.hold) G.push = false; s.advance(real);
  // 沒有自己轉視角時，鏡頭慢慢跟到前進的方向
  G.idle += dt; const ml = Math.hypot(m.x, m.y); if (ml > .2 && G.idle > .9 && m.y > -.5) G.yaw -= m.x * dt * 1.9;
  for (const e of s.events) { const q = crowd.at?.[e.k], mine = e.k === 0; if (e.e === 'push' && q) { crowd.boom(q.x, q.y, q.z, mine ? '#fff3d0' : COLORS[e.k], 1.25); if (mine) play.push(); } if (e.e === 'block' && mine) { play.thud(); crowd.boom(e.x, q ? q.y : 0, e.z, '#ff7a4d', .5, .3); G.jolt = 1; if (!G.told || G.told < 3) { G.told = (G.told || 0) + 1; say('被擋住了！繼續往前推，人會慢慢讓開', 1.8); } const w = $('#bpush'); w.classList.remove('stop'); void w.offsetWidth; w.classList.add('stop'); clearTimeout(G.stopT); G.stopT = setTimeout(() => w.classList.remove('stop'), 300); } if (e.e === 'poke' && mine && G.now - (G.pokeT || 0) > 140) { G.pokeT = G.now; play.poke(); } if (e.e === 'hit') { if (q) crowd.boom(q.x, q.y, q.z, '#ff9a3c', .9, .35); if (mine) { play.hit(); say(`被${s.players[e.by].name}擠開了！`); } else if (e.by === 0) { play.hit(); say(`擠開了${s.players[e.k].name}！`, 1.2); } } if (e.e === 'tired' && mine) { play.tired(); $('#power').classList.add('no'); setTimeout(() => $('#power').classList.remove('no'), 350); } if (e.e === 'board') { if (mine) { play.board(); say(`上車了！第 ${e.rank} 名`, 4); } else if (!s.sim.P[0].done) say(`${s.players[e.k].name}上車了`, 1.3); } }
  if (s.sim.over) return finish(); if (s.sim.P[0].done && (G.endT += dt) > 2.6) { // 自己上車後，其他人用快轉算完
    while (!s.sim.over) { for (const b of s.bots) if (b) s.sim.input(b.k, b.think(s.sim)); s.sim.step(); if (performance.now() - G.now > 40) return; } return finish(); }
}
function hudText(b) { const me = b.P[0], t = Math.max(0, GAME.time - b.t), late = t <= 20; $('#clock b').textContent = clockText(b.t); $('#clock span').textContent = `剩 ${Math.ceil(t)} 秒`; if (late !== body.classList.contains('late')) body.classList.toggle('late', late); const rank = me.done ? me.rank : 1 + b.P.filter(p => p.i !== me.i && (p.done || p.left < me.left)).length; const far = $('#far').children; far[0].textContent = me.done ? '已上車　' : `離車門 ${Math.ceil(me.left)} 公尺　`; far[1].textContent = `第 ${rank} 名`; const u = $('#power u'); u.style.transform = `scaleX(${me.st / PUSH.max})`; $('#power').classList.toggle('low', me.st < PUSH.cost); if (late && Math.ceil(t) !== G.tick && !me.done && t <= 10) { G.tick = Math.ceil(t); play.tick(); } }
let last = performance.now(), n = 0;
function frame(now) {
  requestAnimationFrame(frame); const real = Math.max(0, now - last) / 1000, dt = Math.min(.1, real); last = now; G.now = performance.now(); if (window.holdFrame) return; if (dt > 0) G.fps += (1 / real - G.fps) * .05; if (G.sayT > 0 && (G.sayT -= dt) <= 0) $('#say').textContent = '';
  if (G.state === 'play') play1(dt, real); if (!G.ses) return; const v = G.ses.view(), { a, b, k } = v, i = b.P[0].i, dx = b.x[i] - a.x[i], dz = b.z[i] - a.z[i], x = a.x[i] + dx * k, z = a.z[i] + dz * k, ar = areaOf(x, z), y = heightAt(x, z, ar);
  G.area = ar; camera(dt, x, y, z); const p = { x, y, z }; world.update(dt, ar < 4 ? { t: 'zone', i: ar } : { t: 'well', i: ar - 4 }, p); for (const w of world.wells) w.roof.visible = false;
  const see = new Set([ar]); if (ar > 3) for (const d of world.wells[ar - 4].doors) { if (d.k > .01) see.add(d.zone); } else world.wells.forEach((w, q) => { if (w.doors.some(d => d.zone === ar && d.k > .01)) see.add(q + 4); });
  const c = nav.cell(x, z), dir = { x: nav.down.dx[c], z: nav.down.dz[c] }; crowd.draw(v, G.state === 'pause' ? 0 : dt, 0, see, cam.position, F, dir.x || dir.z ? dir : null); scene.background = ar === 3 ? NIGHT : DARK; sun.position.set(x + 5, y + 14, z + 8); sun.target.position.set(x, y, z);
  renderer.render(scene, cam); const I = renderer.info.render; G.calls = I.calls; G.tris = I.triangles; if (G.state !== 'play') return; if (n++ % 2 === 0) labels(b); if (n % 6 === 0) hudText(b);
  // 自動畫質：連續 3 秒太慢就降一級
  if (G.q < 0 && !G.count) { G.slow = G.fps < 40 ? G.slow + dt : 0; if (G.slow > 3 && G.lv > 0) { G.lv--; G.slow = 0; G.fps = 60; setQ(-1); } }
}
window.mrtG = { G, night, world, crowd, input, renderer, scene, cam, push, begin, home, finish, setPause, get nav() { return nav; } };
busy('準備中', .1); await Promise.all([world.init(), crowd.init(p => busy('準備中', .1 + p * .8))]); nav = new Nav(world.meta.box); setQ(+(store.get('mrtQ') ?? -1)); busy(null); window.mrtUp = true; home(); requestAnimationFrame(frame); world.ensure(3).then(() => world.ensure(2));
