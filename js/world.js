// 分區載入：每區一個檔案，踏上手扶梯才開始載下一區；不相鄰的區會卸掉。
import * as T from 'three';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from '../vendor/three/addons/loaders/DRACOLoader.js';
import { ZONES, WELLS, ESC_SPEED, SHUT } from './layout.js';
import { zoneHits } from './space.js';
import { zoneShell, wellShell, profile, DOOR } from './shell.js';
import { loadKit } from './kit.js';
import { retone } from './tone.js';
const D2 = Math.PI / 180, BASE = new URL('../assets/', import.meta.url).href;
/** 會動的零件：全開時的位移（模型座標）或轉角 */
const MOVE = { mod_train_pf_psd: { doorL: [-.7, 0], doorR: [.7, 0] }, mod_train_ca_door: { doorL: [-.62, 0], doorR: [.62, 0] }, mod_train_wl_glass: { doorL: [-.8, 0], doorR: [.8, 0] }, mod_airport_entry: { 'door.L': [-.78, 0], 'door.R': [.78, 0] }, mod_train_gt_flap: { L: [0, 85], R: [0, -85] } };

const NIGHT = new T.Color('#5a6078'); // 深夜街上的東西調暗
export class World {
  constructor(renderer, scene, camera) { this.r = renderer; this.scene = scene; this.cam = camera; this.zones = ZONES.map((Z, i) => ({ Z, i, state: 'none', p: 0, group: null, col: [], gates: [], log: null })); this.time = 0; this.slow = 0; this.loads = []; this.version = ''; }
  async init() {
    const [m, meta] = await Promise.all(['materials.json', 'meta.json'].map(f => fetch(BASE + f + '?t=' + Date.now()).then(r => r.json()))); this.meta = meta; const tl = new T.TextureLoader(), tx = {}, tex = (h, srgb) => { if (!h) return null; const k = h + srgb; if (tx[k]) return tx[k]; const t = tx[k] = tl.load(BASE + 'tex/' + h); t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 2; return t; };
    this.mats = {}; for (const n in m) { const q = m[n], a = this.mats[n] = new T.MeshStandardMaterial({ vertexColors: true, map: tex(q.map, true), normalMap: tex(q.normal, false), roughness: Math.max(.35, q.rough), metalness: q.metal * .3, side: q.two ? T.DoubleSide : T.FrontSide }); a.name = n; a.normalScale.set(q.ns, q.ns); if (n === 'glass') { a.transparent = true; a.opacity = .3; a.depthWrite = false; } if (n === 'ink') a.emissive.setRGB(...q.em); if (n === 'glow') a.emissive.setRGB(.55, .52, .42); }
    this.mats.wall = this.mats.paint.clone(); this.mats.wall.name = 'wall'; this.mats.wall.normalScale.multiplyScalar(.35);
    this.mats.lamp = new T.MeshBasicMaterial({ vertexColors: true }); this.mats.lamp.name = 'lamp';
    this.gl = new GLTFLoader(); const d = new DRACOLoader(); d.setDecoderPath(new URL('../vendor/three/draco/', import.meta.url).href); d.setWorkerLimit(2); d.preload(); this.gl.setDRACOLoader(d);
    this.wells = WELLS.map((w, i) => { const s = wellShell(w, i, this.mats); s.w = w; s.i = i; s.root.visible = false; this.scene.add(s.root); return s; });
  }
  /** 載入一區；重複呼叫只會載一次 */
  ensure(i) { const z = this.zones[i]; if (!z || z.state === 'ready') return Promise.resolve(); if (z.job) return z.job; z.state = 'loading'; z.p = 0; const tok = z.tok = {}; return z.job = this.#load(z, tok).catch(e => { console.error('載入失敗', z.Z.key, e); if (z.tok === tok) { z.state = 'none'; z.job = null; z.retry = this.time + 2; } }); }
  async #load(z, tok) {
    const t0 = performance.now(), info = this.meta.zones[z.Z.key], kit = loadKit(this.gl, z.i, z.Z.origin); kit.catch(() => { }); const frame = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 50); });
    const res = await fetch(`${BASE}zone-${z.Z.key}.glb?v=${info.v}`); if (!res.ok) throw Error(res.status); const total = +res.headers.get('content-length') || info.kb * 1024, rd = res.body.getReader(), parts = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; z.p = Math.min(.7, got / total * .7); }
    if (this.slow) await new Promise(r => setTimeout(r, this.slow * 1000)); const t1 = performance.now(), buf = await new Blob(parts).arrayBuffer(), g = await this.gl.parseAsync(buf, ''); z.p = .8; if (z.tok !== tok) return this.#dispose(g.scene); const t2 = performance.now();
    const root = new T.Group(); root.position.set(...z.Z.origin); root.visible = false; const sh = zoneShell(z.Z, z.i, this.mats); root.add(sh.solid, sh.roof, sh.far); z.far = sh.far; z.fade = sh.fade; z.signs = sh.signs; const kt = await kit; if (z.tok !== tok) { this.#dispose(root); return this.#dispose(g.scene); } if (kt) { root.add(kt.solid); sh.roof.add(kt.roof); z.fade = [...(z.fade || []), ...kt.fade]; } await frame();
    const mesh = {}; g.scene.traverse(o => { if (o.isMesh) mesh[o.name] = o; }); const by = new Map(); for (const it of z.Z.items) if (it[5] !== 'ghost') (by.get(it[0]) || by.set(it[0], []).get(it[0])).push(it); z.parts = []; z.gates = []; let slice = performance.now(); const M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1), v = new T.Vector3();
    for (const n in mesh) if (n.startsWith('merged__')) { const o = mesh[n]; retone(o.geometry, '', z.i); o.material = this.mats[o.material.name]; o.matrixAutoUpdate = false; root.add(o); }
    const san = s => s.replace(/[.\[\]:\/]/g, '');
    for (const e of info.inst) { const src = mesh[san(e.name)] || mesh[e.name], l = by.get(e.id); if (!src) { console.warn('缺網格', e.name); continue; } retone(src.geometry, e.id, z.i); const im = new T.InstancedMesh(src.geometry, this.mats[e.mat], l.length); im.name = e.name; l.forEach(([, x, zz, rot = 0, y = 0], k) => im.setMatrixAt(k, M.compose(v.set(x, y, zz), q.setFromAxisAngle(up, rot * D2), one)));
      if (e.part) { const mv = MOVE[e.id][e.part] || MOVE[e.id][e.part.slice(-1)], part = { im, l, mv, piv: e.piv, name: e.part }; z.parts.push(part); l.forEach((it, k) => { if (it[5] === 'open') this.#pose(part, k, 1); }); im.frustumCulled = e.id !== 'mod_train_gt_flap'; } if (z.i === 3 && /busbay|ve_bus/.test(e.id)) l.forEach((_, k) => im.setColorAt(k, NIGHT)); im.computeBoundingSphere(); if (/_ca_roof|ce_sign/.test(e.name)) im.userData.roof = true; root.add(im); if (performance.now() - slice > 6) { await frame(); slice = performance.now(); if (z.tok !== tok) return; } }
    z.roof = sh.roof; z.col = zoneHits(z.i, this.meta.box); l_gates(z); if (this.roofless) this.setRoof(z, false);
    this.scene.add(root); root.visible = true; if (this.r.compileAsync) await this.r.compileAsync(root, this.cam, this.scene).catch(() => { }); root.visible = false; if (z.tok !== tok) { this.scene.remove(root); this.#dispose(root); return; }
    z.group = root; z.p = 1; z.state = 'ready'; z.log = { key: z.Z.key, kb: Math.round(got / 1024), 下載: Math.round(t1 - t0), 解碼: Math.round(t2 - t1), 組裝: Math.round(performance.now() - t2), 共: Math.round(performance.now() - t0) }; this.loads.push(z.log); this.onReady?.(z);
  }
  #pose(p, k, a) { const [, x, zz, rot = 0, y = 0] = p.l[k], A = new T.Matrix4().makeRotationY(rot * D2).setPosition(x, y, zz), B = p.mv[1] ? new T.Matrix4().makeTranslation(...p.piv).multiply(new T.Matrix4().makeRotationY(p.mv[1] * D2 * a)).multiply(new T.Matrix4().makeTranslation(-p.piv[0], -p.piv[1], -p.piv[2])) : new T.Matrix4().makeTranslation(p.mv[0] * a, 0, 0); p.im.setMatrixAt(k, A.multiply(B)); p.im.instanceMatrix.needsUpdate = true; }
  #dispose(o) { o.traverse(m => { if (m.isMesh) { m.geometry.dispose(); if (m.name === 'shell_sign') { m.material.map.dispose(); m.material.dispose(); } if (m.userData.own) m.material.dispose(); if (m.isInstancedMesh) m.dispose(); } }); }
  unload(i) { const z = this.zones[i]; if (!z || z.state === 'none') return; z.tok = null; z.job = null; if (z.group) { this.scene.remove(z.group); this.#dispose(z.group); } z.group = null; z.fade = []; z.state = 'none'; z.p = 0; z.col = []; z.parts = []; z.gates = []; }
  /** on：車廂頂；ceil：天花（遊戲中也看得到，只有總覽藏起來） */
  setRoof(z, on, ceil = true) { if (!z.roof) return; z.roof.visible = ceil; const g = z.roof.parent; g?.children.forEach(o => { if (o.userData.roof) o.visible = on; }); }
  /** 每幀：area 是 {t:'zone'|'well', i}；p 是玩家世界座標 */
  update(dt, area, p, overview) {
    this.time += dt; if (overview) { this.wells.forEach(w => { w.root.visible = true; w.move(this.time * ESC_SPEED / 1.15); }); return; }
    for (const w of this.wells) {
      const near = area.t === 'well' ? area.i === w.i : (w.w.low === area.i || w.w.high === area.i); w.root.visible = near; if (!near) { for (const d of w.doors) d.set(0); continue; } w.move(this.time * ESC_SPEED / 1.15);
      for (const d of w.doors) { const z = this.zones[d.zone], here = area.t === 'zone' ? area.i === d.zone : true, close = Math.hypot(p.x - d.x, p.z - d.z) < (this.game ? 9 : 5.5) && Math.abs(p.y - d.y) < 1.5, open = z.state === 'ready' && here && close; d.set(Math.min(1, Math.max(0, d.k + (open ? dt : -dt) * 1.8))); d.wait.visible = z.state !== 'ready'; }
    }
    if (area.t === 'well') { const w = this.wells[area.i]; for (const j of [w.w.low, w.w.high]) if (this.zones[j].state === 'none' && this.time > (this.zones[j].retry || 0) && p.z < w.a + .6 && p.z > w.b - .6) this.ensure(j); }
    else for (const z of this.zones) if (Math.abs(z.i - area.i) > 1 && z.state !== 'none') this.unload(z.i);
    for (const z of this.zones) if (z.group) z.group.visible = area.t === 'zone' ? z.i === area.i : this.wells[area.i].doors.some(d => d.zone === z.i && d.k > .01);
    const z = area.t === 'zone' && this.zones[area.i]; if (z) for (const g of z.gates) { const n = this.game || Math.hypot(p.x - g.x, p.z - g.z) < 1.5, k = Math.min(1, Math.max(0, g.k + (n ? dt : -dt) * 4)); if (k !== g.k) { g.k = k; for (const pt of g.parts) this.#pose(pt, g.n, k); } }
  }
  hits(area, p) { // 目前要檢查的碰撞
    const L = area.t === 'zone' ? this.zones[area.i].col : this.wells[area.i].col, X = []; for (const w of this.wells) for (const d of w.doors) if (d.k < .75 && Math.abs(p.y - d.y) < 2 && Math.abs(p.x - d.x) < 2) X.push([Math.min(d.x, d.x + w.w.side * .16), Math.max(d.x, d.x + w.w.side * .16), d.z - DOOR.half, d.z + DOOR.half]); return X.length ? [...L, ...X] : L;
  }
}
function l_gates(z) { const f = z.parts.filter(p => /gt_flap/.test(p.im.name)); if (!f.length) return; const [ox, , oz] = z.Z.origin; f[0].l.forEach(([, x, zz], n) => { for (const c of ['0', '1', '2', '3']) { const zc = zz - [-1.46, -.66, .14, 1.2][+c]; if (zc > SHUT[0] && zc < SHUT[1]) continue; const parts = f.filter(p => p.name[4] === c); const u = [-1.46, -.66, .14, 1.2][+c]; z.gates.push({ x: x + ox, z: zz + oz - u, k: 0, n, parts }); } }); }
export { profile };
