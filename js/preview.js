// 場景預覽：走動、總覽、自動走一遍。只看場景，沒有玩法。
import * as T from 'three';
import { ZONES, WELLS, ESC_SPEED } from './layout.js';
import { World, profile } from './world.js';
import { Input } from './input.js';
const $ = q => document.querySelector(q), D2 = Math.PI / 180, R = .25, EYE = 1.5, ORDER = [3, 2, 1, 0];
const SPEED = { walk: 4, run: 6 }, ON_ESC = { walk: 1.5, run: 2.2 }; // 公尺/秒；在手扶梯上邊走邊下會慢很多，這兩個數字是我建議的
const cv = $('#view'), renderer = new T.WebGLRenderer({ canvas: cv, antialias: devicePixelRatio < 2, powerPreference: 'high-performance' }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(70, 1, .06, 220); scene.background = new T.Color('#bfe0ea');
const hemi = new T.HemisphereLight('#fff6e8', '#d8cdbb', 2.2), sun = new T.DirectionalLight('#fff0d8', 1.5); sun.position.set(6, 14, 9); scene.add(hemi, sun, sun.target);
const world = new World(renderer, scene, cam), S = { mode: 'walk', area: { t: 'zone', i: 3 }, p: new T.Vector3(), yaw: Math.PI, pitch: -.03, run: false, stand: false, auto: null, lane: null, orb: { yaw: .5, pitch: .75, d: 120, c: new T.Vector3() } };
document.body.classList.toggle('touch', matchMedia('(pointer:coarse)').matches); addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
const SKY = scene.background, NIGHT = new T.Color('#131a2c'), DARK = new T.Color('#2b2a28');

const input = new Input({ zone: $('#stickzone'), stick: $('#stick'), look: $('#look'), onLook: (dx, dy) => { if (S.mode === 'map') { S.orb.yaw -= dx * .006; S.orb.pitch = Math.min(1.5, Math.max(.12, S.orb.pitch + dy * .005)); } else if (!S.auto) { const k = 3.4 / Math.min(innerWidth, 900); S.yaw -= dx * k; S.pitch = Math.min(1.2, Math.max(-1.2, S.pitch - dy * k)); } }, onWheel: d => zoom(Math.exp(d * .001)), onPinch: k => zoom(k) });
const zoom = k => { if (S.mode === 'map') S.orb.d = Math.min(230, Math.max(12, S.orb.d * k)); };

const chips = ORDER.map(i => { const b = document.createElement('button'); b.textContent = `${ZONES[i].key} ${ZONES[i].name}`; b.onclick = () => S.mode === 'map' ? focus(i) : go(i); $('#chips').append(b); return b; }), all = document.createElement('button'); all.textContent = '全站'; all.onclick = () => focus(-1); $('#chips').append(all);
const cover = on => { $('#load').hidden = !on; };
async function go(i) { S.auto = null; input.reset(); cover(true); const Z = ZONES[i], [x, z, a] = Z.start; S.area = { t: 'zone', i }; S.p.set(x + Z.origin[0], Z.origin[1], z + Z.origin[2]); S.yaw = a * D2; S.pitch = -.03; S.lane = null; while (world.zones[i].state !== 'ready') { await world.ensure(i); if (world.zones[i].state !== 'ready') await new Promise(r => setTimeout(r, 1500)); } cover(false); }

// ---------- 總覽：把四層拆開排，藏起天花 ----------
const GAP = i => new T.Vector3(0, i * 3, -i * 9), labels = [];
function label(t) { const c = Object.assign(document.createElement('canvas'), { width: 512, height: 112 }), g = c.getContext('2d'); g.fillStyle = '#22292d'; g.beginPath(); g.roundRect(4, 4, 504, 104, 26); g.fill(); g.fillStyle = '#fff'; g.font = '700 54px "Microsoft JhengHei","Noto Sans TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 58); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: m, depthTest: false, toneMapped: false })); const big = cam.aspect < .8 ? 1.5 : 1; s.scale.set(19 * big, 4.15 * big, 1); s.renderOrder = 9; return s; }
async function setMode(m) {
  if (S.busy) return; S.busy = true; S.auto = null; input.reset(); try {
    if (m === 'map') { S.mapping = true; cover(true); await Promise.all(ZONES.map((_, i) => world.ensure(i))); world.roofless = true; world.zones.forEach((z, i) => { world.setRoof(z, false, false); z.group.visible = true; z.far.visible = false; z.group.position.add(GAP(i)); const s = label(`${z.Z.key} ${z.Z.name}`); s.position.set(z.Z.x0 - 12, z.Z.origin[1] + 5 + i * 3, z.Z.origin[2] - i * 9); scene.add(s); labels.push(s); }); world.wells.forEach((w, i) => { w.roof.visible = w.ceil.visible = false; w.root.position.copy(GAP(i)); w.doors[1].grp.visible = false; }); focus(-1); }
    else if (S.mode === 'map') { world.roofless = false; world.zones.forEach((z, i) => { if (z.group) { z.group.position.sub(GAP(i)); world.setRoof(z, true); z.far.visible = true; } }); world.wells.forEach(w => { w.roof.visible = w.ceil.visible = true; w.root.position.set(0, 0, 0); w.doors[1].grp.visible = true; }); labels.splice(0).forEach(s => { scene.remove(s); s.material.map.dispose(); s.material.dispose(); }); }
    S.mode = m; document.body.classList.toggle('walk', m === 'walk'); all.hidden = m !== 'map'; } finally { S.busy = S.mapping = false; cover(false); }
}
/** 立體標籤只在看全站時顯示；碰到上方按鈕列就藏起來，字才不會疊在一起 */
const V = new T.Vector3(); function tidy() { const h = $('header').getBoundingClientRect(); for (const s of labels) { V.copy(s.position).applyMatrix4(cam.matrixWorldInverse); const k = innerHeight / 2 / Math.tan(cam.fov * D2 / 2) / -V.z, w = s.scale.x * k / 2 + 6, t = s.scale.y * k / 2 + 6; V.copy(s.position).project(cam); const x = (V.x + 1) / 2 * innerWidth, y = (1 - V.y) / 2 * innerHeight; s.visible = S.foc < 0 && !(x - w < h.right && y - t < h.bottom); } }
function focus(i) { S.foc = i; const o = S.orb; if (i < 0) { o.c.set(20, 8, -48); o.d = 118 * Math.max(1, .95 / cam.aspect); o.yaw = .42; o.pitch = .82; } else { const Z = ZONES[i], g = GAP(i); o.c.set((Z.x0 + Z.x1) / 2, Z.origin[1] + g.y, Z.origin[2] + g.z + (Z.z0 + Z.z1) / 2); o.d = (i === 2 ? 44 : 46) * Math.max(1, 1.5 / cam.aspect); o.yaw = 0; o.pitch = .95; } }

// ---------- 走動 ----------
function solve(p) { const H = world.hits(S.area, p); for (let n = 0; n < 3; n++) for (const [a, b, c, d] of H) { const x = Math.min(b, Math.max(a, p.x)), z = Math.min(d, Math.max(c, p.z)), dx = p.x - x, dz = p.z - z, q = dx * dx + dz * dz; if (q >= R * R) continue; if (q > 1e-9) { const l = Math.sqrt(q); p.x = x + dx / l * R; p.z = z + dz / l * R; } else { const e = [p.x - a + R, b + R - p.x, p.z - c + R, d + R - p.z], m = Math.min(...e); if (m === e[0]) p.x = a - R; else if (m === e[1]) p.x = b + R; else if (m === e[2]) p.z = c - R; else p.z = d + R; } } }
/** mx,mz：世界方向，長度 0～1 */
function step(dt, mx, mz) {
  const p = S.p, kind = S.run ? 'run' : 'walk'; S.lane = null; let vx = mx * SPEED[kind], vz = mz * SPEED[kind];
  if (S.area.t === 'well') { const w = world.wells[S.area.i]; if (p.z < w.a + .15 && p.z > w.b - .15) for (const l of w.lanes) if (Math.abs(p.x - l.x) < .56) { S.lane = l; const k = ON_ESC[kind] / SPEED[kind]; vx *= k; vz *= k; vz -= l.dir * ESC_SPEED / 1.15; } }
  const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .12)); for (let i = 0; i < n; i++) { p.x += vx * dt / n; p.z += vz * dt / n; solve(p); }
  if (S.area.t === 'zone') { for (const w of WELLS) if (w.low === S.area.i || w.high === S.area.i) { const dz = w.low === S.area.i ? w.z : w.z - w.len - 6; if ((p.x - w.x) * w.side > .1 && Math.abs(p.z - dz) < 1.7) { S.area = { t: 'well', i: WELLS.indexOf(w) }; break; } } }
  else { const w = world.wells[S.area.i]; if ((p.x - w.w.x) * w.w.side < 0) S.area = { t: 'zone', i: Math.abs(p.z - w.zl) < Math.abs(p.z - w.zh) ? w.w.low : w.w.high }; }
  if (S.area.t === 'zone') p.y = ZONES[S.area.i].origin[1]; else { const w = world.wells[S.area.i]; p.y = w.y0 + profile(w.w, w.a - p.z); }
}
// ---------- 自動走：地面 → 車廂 ----------
function route() {
  const L = [], at = (i, x, z, tag) => { const o = ZONES[i].origin; L.push({ x: x + o[0], z: z + o[2], tag }); }, down = k => { const w = world.wells[k], l = w.lanes[w.w.side > 0 ? 0 : 1]; const s = w.w.side; L.push({ x: w.w.x + s * .9, z: w.zh, tag: `${ZONES[w.w.high].name}` }, { x: l.x, z: w.b - .9 }, { x: l.x, z: w.b + .1, tag: `上層小廳 ${k}` }, { x: l.x, z: w.a + .5, esc: true, tag: `手扶梯 ${ZONES[w.w.high].key}→${ZONES[w.w.low].key}` }, { x: w.w.x + s * 1.2, z: w.zl }, { x: w.w.x - s * .6, z: w.zl, tag: `下層小廳 ${k}` }); };
  at(3, 44.2, 1.5); at(3, 42.5, .6); down(2); at(2, 35, 0); at(2, 36.5, 1.5); at(2, 36.5, 26); at(2, 38, 28); down(1); at(1, 37.2, 7); at(1, 37.2, 2); at(1, 32.4, .8); at(1, 27.8, .8); at(1, 27, 3.9); at(1, 8.5, 3.9); at(1, 4, 0); down(0); at(0, 9.4, 1.2); at(0, 10, 1.6); at(0, 10, 4.5, '月台層'); return L;
}
async function auto() { if (S.mode !== 'walk') await setMode('walk'); await go(3); S.auto = { L: route(), k: 0, t: 0, last: 0, log: [], wait: 0 }; }
function autoStep(dt) {
  const A = S.auto; A.t += dt; let q = A.L[A.k]; const dx = q.x - S.p.x, dz = q.z - S.p.z, l = Math.hypot(dx, dz), hold = q.esc && S.stand && S.lane && S.p.z < world.wells[S.area.i].a - .02; if (l < .3) { if (q.tag) { A.log.push([q.tag, +(A.t - A.last).toFixed(2)]); A.last = A.t; } if (++A.k >= A.L.length) { S.auto = null; S.done = { total: +A.t.toFixed(2), wait: +A.wait.toFixed(2), log: A.log }; return; } q = A.L[A.k]; }
  const f = hold ? 0 : 1, ox = S.p.x, oz = S.p.z; step(dt, dx / (l || 1) * f, dz / (l || 1) * f); if (!hold && Math.hypot(S.p.x - ox, S.p.z - oz) < .2 * dt) A.wait += dt; let a = Math.atan2(-dx, -dz) - S.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); S.yaw += a * Math.min(1, dt * 4); S.pitch += ((S.lane ? -.22 : -.03) - S.pitch) * Math.min(1, dt * 3);
}
// ---------- 介面 ----------
const paint = () => { $('#modes [data-mode=walk]').classList.toggle('on', S.mode === 'walk'); $('#modes [data-mode=map]').classList.toggle('on', S.mode === 'map'); $('#auto').classList.toggle('on', !!S.auto); $('#run').textContent = S.run ? '速度：跑 6 公尺/秒' : '速度：走 4 公尺/秒'; $('#ride').textContent = S.stand ? '自動走搭手扶梯：站著' : '自動走搭手扶梯：邊走邊下'; $('#slow').textContent = world.slow ? `模擬慢網路：多等 ${world.slow} 秒` : '模擬慢網路：關'; $('#stat').textContent = $('#stats').hidden ? '顯示數據' : '收起數據'; chips.forEach((b, k) => b.classList.toggle('on', S.mode === 'map' ? S.foc === ORDER[k] : S.area.t === 'zone' && S.area.i === ORDER[k])); all.classList.toggle('on', S.foc === -1); };
$('#modes [data-mode=walk]').onclick = () => { if (S.mode === 'map') { const i = S.foc >= 0 ? S.foc : 3; setMode('walk').then(() => go(i)); } else S.auto = null; }; $('#modes [data-mode=map]').onclick = () => S.mode !== 'map' && setMode('map'); $('#auto').onclick = () => S.auto ? S.auto = null : auto();
$('#more').onclick = () => { const p = $('#panel'); p.hidden = !p.hidden; $('#more').classList.toggle('on', !p.hidden); document.body.classList.toggle('open', !p.hidden); input.reset(); $('#more').setAttribute('aria-expanded', !p.hidden); }; $('#run').onclick = () => S.run = !S.run; $('#ride').onclick = () => S.stand = !S.stand; $('#slow').onclick = () => world.slow = world.slow ? 0 : 20; $('#stat').onclick = () => $('#stats').hidden = !$('#stats').hidden;
const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 68; cam.updateProjectionMatrix(); if (S.mode === 'map') focus(S.foc); }; addEventListener('resize', resize);
let last = performance.now(), fps = 60, tick = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; fps += (1 / Math.max(dt, .001) - fps) * .05; if (window.holdFrame) return;
  if (S.mode === 'walk' && $('#load').hidden) { if (S.auto) { const n = window.warp || 1; for (let i = 0; i < n && S.auto; i++) { autoStep(1 / 60 * (n > 1 ? 1 : dt * 60)); if (n > 1) world.update(1 / 60, S.area, S.p); } } else { const m = input.read(), s = Math.sin(S.yaw), c = Math.cos(S.yaw), t = (input.keys.has('KeyQ') ? 1 : 0) - (input.keys.has('KeyE') ? 1 : 0); S.yaw += t * dt * 1.8; const r = S.run; if (input.keys.has('ShiftLeft')) S.run = true; step(dt, m.x * c - m.y * s, -m.x * s - m.y * c); S.run = r; } }
  world.update(dt, S.area, S.p, S.mapping || S.mode === 'map');
  if (S.mode === 'map') { const o = S.orb, k = Math.cos(o.pitch) * o.d; cam.position.set(o.c.x + Math.sin(o.yaw) * k, o.c.y + Math.sin(o.pitch) * o.d, o.c.z + Math.cos(o.yaw) * k); cam.lookAt(o.c); cam.far = 420; cam.near = 1; } else { cam.position.set(S.p.x, S.p.y + EYE, S.p.z); cam.rotation.set(S.pitch, S.yaw, 0, 'YXZ'); cam.far = 150; cam.near = .06; } cam.updateProjectionMatrix();
  scene.background = S.mode === 'map' ? SKY : S.area.t === 'zone' && S.area.i === 3 ? NIGHT : DARK; sun.target.position.copy(cam.position); sun.position.copy(cam.position).add(new T.Vector3(5, 14, 8)); (labels.length && (cam.updateMatrixWorld(), tidy()), renderer.render(scene, cam)); const I = renderer.info.render; S.calls = I.calls; S.tris = I.triangles;
  if (tick++ % 12 === 0) { paint(); const ld = world.zones.find(z => z.state === 'loading'); $('#status').textContent = S.mode === 'map' ? '拖曳旋轉，滾輪或兩指縮放' : (S.area.t === 'zone' ? ZONES[S.area.i].name : S.lane ? (S.lane.dir < 0 ? '往下的手扶梯' : '往上的手扶梯') : '手扶梯小廳') + (ld ? `　${ld.Z.name}載入 ${Math.round(ld.p * 100)}%` : ''); $('#tip').textContent = S.mode === 'map' ? '每一層已拆開排列' : S.auto ? `自動走 ${S.auto.t.toFixed(0)} 秒` : S.done ? `上次自動走：${S.done.total} 秒` : document.body.classList.contains('touch') ? '左下搖桿走動，滑畫面看四周' : 'WASD 走動，拖曳看四周，Shift 跑'; if (!$('#stats').hidden) $('#stats').textContent = `每秒 ${fps.toFixed(0)} 張　繪製 ${S.calls} 次　${(S.tris / 1e4).toFixed(1)} 萬面\n已載入：${world.zones.filter(z => z.state === 'ready').map(z => z.Z.key).join(' ')}\n` + world.loads.slice(-4).map(l => `${l.key} ${l.kb}KB 共 ${l.共} 毫秒`).join('\n') + (S.done ? '\n' + S.done.log.map(l => l.join('　') + ' 秒').join('\n') : ''); }
}
window.mrt = { S, world, input, cam, renderer, scene, go, setMode, focus, auto, route, step, ZONES, WELLS };
resize(); await world.init(); $('#load u').style.width = '40%'; const bar = setInterval(() => { $('#load u').style.width = 30 + 70 * Math.max(...world.zones.map(z => z.p)) + '%'; }, 80); await setMode('walk'); await go(3); clearInterval(bar); mrt.ready = true; requestAnimationFrame(frame);
