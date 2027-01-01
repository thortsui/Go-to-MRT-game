// 把模型庫的 glb 依 js/layout.js 打包成每區一個檔案。模型庫只讀不寫。
// 用法：node tools/build_pack.mjs [A B C D]　（MESHOPT=<meshoptimizer 資料夾>，見 README）
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import crypto from 'crypto';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../assets'), LIB = process.env.LIB || path.resolve(HERE, '../../3D Model');
const rq = createRequire(pathToFileURL(path.join(LIB, 'tools/pack.mjs'))), im = n => import(pathToFileURL(rq.resolve(n)));
const { NodeIO, Document } = await im('@gltf-transform/core'), { ALL_EXTENSIONS, KHRDracoMeshCompression } = await im('@gltf-transform/extensions'), draco = rq('draco3dgltf');
const { MeshoptSimplifier: MS } = await import(pathToFileURL(path.join(process.env.MESHOPT || 'D:/DevCache/tmp/mrt/node_modules/meshoptimizer', 'index.js'))); await MS.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule(), 'draco3d.encoder': await draco.createEncoderModule() });
const { ZONES } = await import(pathToFileURL(path.join(HERE, '../js/layout.js')));
const T = 'mod_train_', PARTS = { [T + 'gt_flap']: /^flap/, [T + 'pf_psd']: /^door/, [T + 'ca_door']: /^door/, [T + 'wl_glass']: /^door/, mod_airport_entry: /^door/ };
// 重複很多次的模組減得多一點；數字是保留比例，誤差上限另外擋著
const KEEP = { [T + 'tn_wall']: .2, [T + 'ca_win']: .3, [T + 'ca_door']: .35, [T + 'ca_roof']: .25, [T + 'ca_floor']: .25, [T + 'ca_bogie']: .25, [T + 'ca_cab']: .4, [T + 'tr_slab']: .3, [T + 'pf_edge']: .35, [T + 'pf_psd']: .4, [T + 'pf_floor']: .5, [T + 'cp_col']: .4, [T + 'wl_ad']: .4, [T + 'wl_tile']: .4, [T + 'wl_map']: .4 };
/** 依相連的塊分成小（對角線不到 0.4 公尺）和大 */
function split(I, pos) { const id = new Map(), w = new Map(), par = [], find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const at = v => { let k = w.get(v); if (k === undefined) { const s = [0, 1, 2].map(q => Math.round(pos[v * 3 + q] * 2e4)).join(); k = id.get(s); if (k === undefined) { k = par.length; par.push(k); id.set(s, k); } w.set(v, k); } return k; };
  for (let i = 0; i < I.length; i += 3) { const a = find(at(I[i])), b = find(at(I[i + 1])); par[b] = a; par[find(at(I[i + 2]))] = a; }
  const box = new Map(); for (const v of I) { const r = find(at(v)); let b = box.get(r); if (!b) box.set(r, b = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]); for (let q = 0; q < 3; q++) { b[q] = Math.min(b[q], pos[v * 3 + q]); b[q + 3] = Math.max(b[q + 3], pos[v * 3 + q]); } }
  const S = [], B = []; for (let i = 0; i < I.length; i += 3) { const b = box.get(find(at(I[i]))); (Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < .4 ? S : B).push(I[i], I[i + 1], I[i + 2]); } return [S, B]; }
const FINE = { [T + 'pf_edge']: .007, [T + 'ca_roof']: .008, [T + 'tn_wall']: .006, [T + 'tr_slab']: .008, [T + 'ca_win']: .005 }; // 這幾種重複很多次又不近看，小塊誤差放寬
const cats = fs.readdirSync(LIB + '/glb'), mats = new Map(), cache = new Map();
async function model(id) { // 回傳每個零件（已減面、去掉骨架）
  if (cache.has(id)) return cache.get(id);
  const c = cats.find(d => fs.existsSync(`${LIB}/glb/${d}/${id}.glb`)); if (!c) throw Error('模型庫沒有 ' + id);
  const d = await io.read(`${LIB}/glb/${c}/${id}.glb`), out = [], piv = {}; let src = 0;
  for (const s of d.getRoot().listSkins()) for (const j of s.listJoints()) piv[j.getName()] = j.getWorldTranslation();
  for (const n of d.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const J = n.getSkin()?.listJoints().map(j => j.getName()), W = n.getSkin() ? null : n.getWorldMatrix();
    for (const p of m.listPrimitives()) {
      const g = k => p.getAttribute(k), P = g('POSITION'), cnt = P.getCount(), take = (a, w, dv) => { const o = new Float32Array(cnt * w).fill(dv), e = []; if (a) for (let i = 0; i < cnt; i++) { a.getElement(i, e); for (let k = 0; k < w; k++) o[i * w + k] = e[k]; } return o; };
      const mt = p.getMaterial(), name = mt.getName(); if (!mats.has(name)) mats.set(name, mt);
      const pos = take(P, 3, 0), nor = take(g('NORMAL'), 3, 0), uv = take(g('TEXCOORD_0'), 2, 0), col = take(g('COLOR_0'), 3, 1), idx = Uint32Array.from(p.getIndices().getArray()); src += idx.length / 3;
      if (W) for (let i = 0; i < cnt; i++) { const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; for (let k = 0; k < 3; k++) pos[i * 3 + k] = W[k] * x + W[4 + k] * y + W[8 + k] * z + W[12 + k]; }
      const groups = new Map(), js = g('JOINTS_0'), ws = g('WEIGHTS_0'), re = PARTS[id];
      const own = i => { if (!re || !js) return ''; const a = js.getElement(i, []), w = ws.getElement(i, []); let b = 0; for (let k = 1; k < 4; k++) if (w[k] > w[b]) b = k; const nm = J[a[b]]; return re.test(nm) ? nm : ''; };
      for (let i = 0; i < idx.length; i += 3) { const k = own(idx[i]); (groups.get(k) || groups.set(k, []).get(k)).push(idx[i], idx[i + 1], idx[i + 2]); }
      for (const [part, l] of groups) {
        let I = Uint32Array.from(l); const keep = KEEP[id] ?? .45;
        if (I.length > 600) { const at = new Float32Array(cnt * 6); for (let i = 0; i < cnt; i++) for (let k = 0; k < 3; k++) { at[i * 6 + k] = nor[i * 3 + k]; at[i * 6 + 3 + k] = col[i * 3 + k]; }
          // 分開的小塊（字、磁磚、按鈕）和大塊分開減：小塊誤差只給 2.5 公釐，字才不會壞
          const cut = (l, k, err) => l.length ? MS.simplifyWithAttributes(Uint32Array.from(l), pos, 3, at, 6, err < .01 ? [.012, .012, .012, .03, .03, .03] : [.5, .5, .5, 1.4, 1.4, 1.4], null, Math.floor(l.length * k / 3) * 3, err, ['Permissive', 'ErrorAbsolute'])[0] : [], [small, big] = split(I, pos);
          I = Uint32Array.from([...cut(small, keep, FINE[id] ?? .0025), ...cut(big, keep * .8, .05)]); }
        const map = new Map(), order = [], J2 = Uint32Array.from(I, v => { let k = map.get(v); if (k === undefined) { k = order.length; map.set(v, k); order.push(v); } return k; });
        const pick = (a, w) => { const o = new Float32Array(order.length * w); order.forEach((v, i) => { for (let k = 0; k < w; k++) o[i * w + k] = a[v * w + k]; }); return o; };
        out.push({ part, mat: name, P: pick(pos, 3), N: pick(nor, 3), U: pick(uv, 2), C: pick(col, 3), I: J2, piv: piv[part] });
      }
    } }
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const q of out) for (let i = 0; i < q.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], q.P[i]); hi[i % 3] = Math.max(hi[i % 3], q.P[i]); }
  const r = { out, lo, hi, cat: c, src, tris: out.reduce((a, q) => a + q.I.length / 3, 0) }; cache.set(id, r); return r;
}
const metaF = OUT + '/meta.json', meta = fs.existsSync(metaF) ? JSON.parse(fs.readFileSync(metaF)) : { box: {}, zones: {}, src: {} };
const only = process.argv.slice(2), r2 = v => +v.toFixed(3);
for (const Z of ZONES) {
  if (only.length && !only.includes(Z.key)) continue;
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(Z.key), M = {}; doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeTexcoord: 12 });
  const emit = (name, mat, q) => { const a = (t, x) => doc.createAccessor().setType(t).setArray(x).setBuffer(buf), prim = doc.createPrimitive().setAttribute('POSITION', a('VEC3', q.P)).setAttribute('NORMAL', a('VEC3', q.N)).setAttribute('TEXCOORD_0', a('VEC2', q.U)).setAttribute('COLOR_0', a('VEC3', Uint8Array.from(q.C, v => Math.round(Math.min(1, Math.max(0, v)) * 255))).setNormalized(true)).setIndices(a('SCALAR', q.P.length / 3 < 65535 ? Uint16Array.from(q.I) : q.I)).setMaterial(M[mat] ??= doc.createMaterial(mat)); scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim))); };
  const by = new Map(); for (const it of Z.items.filter(t => t[5] !== 'ghost')) (by.get(it[0]) || by.set(it[0], []).get(it[0])).push(it);
  for (const id of new Set(Z.items.filter(t => t[5] === 'ghost').map(t => t[0]))) { const m = await model(id); meta.box[id] = [...m.lo, ...m.hi].map(r2); } // 只有碰撞
  const inst = [], merged = new Map(); let tris = 0;
  for (const [id, l] of by) { const m = await model(id); meta.box[id] = [...m.lo, ...m.hi].map(r2); meta.src[id] = { cat: m.cat, tris: m.src, kept: m.tris }; tris += m.tris * l.length;
    m.out.forEach((q, qi) => {
      if (l.length >= 3 || q.part || /ve_bus|ca_end|ca_cab/.test(id)) { const name = `${id}__${qi}`; emit(name, q.mat, q); inst.push({ name, mat: q.mat, id, part: q.part || undefined, piv: q.piv?.map(r2) }); }
      else for (const [, x, z, rot = 0, y = 0] of l) { const c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180), k = q.mat + '__' + Math.floor(x / 16), b = merged.get(k) || merged.set(k, { mat: q.mat, P: [], N: [], U: [], C: [], I: [] }).get(k), o = b.P.length / 3;
        for (let i = 0; i < q.P.length; i += 3) { const X = q.P[i], Zz = q.P[i + 2], a = q.N[i], e = q.N[i + 2]; b.P.push(c * X + s * Zz + x, q.P[i + 1] + y, -s * X + c * Zz + z); b.N.push(c * a + s * e, q.N[i + 1], -s * a + c * e); }
        for (const v of q.U) b.U.push(v); for (const v of q.C) b.C.push(v); for (const v of q.I) b.I.push(v + o); } }); }
  for (const [k, b] of merged) emit('merged__' + k, b.mat, { P: Float32Array.from(b.P), N: Float32Array.from(b.N), U: Float32Array.from(b.U), C: Float32Array.from(b.C), I: Uint32Array.from(b.I) });
  const f = `${OUT}/zone-${Z.key}.glb`; await io.write(f, doc); const bytes = fs.readFileSync(f), v = crypto.createHash('md5').update(bytes).digest('hex').slice(0, 8);
  meta.zones[Z.key] = { v, kb: Math.round(bytes.length / 1024), tris: Math.round(tris), models: by.size, places: Z.items.length, inst };
  console.log(Z.key, '模型', by.size, '擺放', Z.items.length, '面', Math.round(tris), 'KB', Math.round(bytes.length / 1024), '網格', inst.length + merged.size);
}
// 材質：全站共用一份貼圖
const f = OUT + '/materials.json', old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {}; fs.mkdirSync(OUT + '/tex', { recursive: true });
for (const [n, m] of mats) { const w = t => { if (!t) return; const b = t.getImage(), h = crypto.createHash('md5').update(b).digest('hex').slice(0, 8) + '.webp'; fs.writeFileSync(`${OUT}/tex/${h}`, b); return h; };
  old[n] = { map: w(m.getBaseColorTexture()), normal: w(m.getNormalTexture()), ns: m.getNormalScale(), rough: m.getRoughnessFactor(), metal: m.getMetallicFactor(), em: m.getEmissiveFactor(), color: m.getBaseColorFactor(), blend: m.getAlphaMode() === 'BLEND', two: m.getDoubleSided() }; }
fs.writeFileSync(f, JSON.stringify(old)); fs.writeFileSync(metaF, JSON.stringify(meta)); console.log('完成');
