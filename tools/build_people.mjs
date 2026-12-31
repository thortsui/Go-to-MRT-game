// 把模型庫的人物和雨傘打包成 assets/people.glb：每個人合成一個網格、三種精細度，並記住每個點屬於哪隻手腳（走路動作在顯示卡上算）。
// 用法：node tools/build_people.mjs　模型庫只讀不寫。
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import crypto from 'crypto';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../assets'), LIB = path.resolve(HERE, '../../3D Model');
const rq = createRequire(pathToFileURL(path.join(LIB, 'tools/pack.mjs'))), im = n => import(pathToFileURL(rq.resolve(n)));
const { NodeIO, Document } = await im('@gltf-transform/core'), { ALL_EXTENSIONS, KHRDracoMeshCompression } = await im('@gltf-transform/extensions'), draco = rq('draco3dgltf'), sharp = rq('sharp');
const { MeshoptSimplifier: MS } = await import(pathToFileURL(path.join(process.env.MESHOPT || 'D:/DevCache/tmp/mrt/node_modules/meshoptimizer', 'index.js'))); await MS.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule(), 'draco3d.encoder': await draco.createEncoderModule() });
const M = 'people_modern/people_modern_', J = 'people_job/people_job_';
// 路人 12 種（順序就是 sim 的 model 編號）、玩家 8 種
const CROWD = [J + 'office', J + 'lawyer', J + 'programmer', M + 'backpacker', M + 'boba_teen', M + 'headphone_teen', M + 'hijab_office', M + 'longcoat_man', M + 'puffer_girl', M + 'grocery_mom', M + 'silver_boss', M + 'exam_teen'];
const PLAYER = [M + 'cat_backpack', J + 'hiphop', M + 'moto_rain', M + 'guitarcase_teen', M + 'chic_grandma', J + 'photographer', J + 'librarian', M + 'moving_day'];
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('people'), mat = doc.createMaterial('people'); doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({ quantizePosition: 13, quantizeNormal: 8, quantizeColor: 8, quantizeTexcoord: 12, quantizeGeneric: 12 });
const info = {};
// 臉畫在貼圖上：每人一格 256 像素，拼成 5×4 的圖集；臉以外的地方都指到格子左下角的白色
const GX = 5, GY = 4, CELL = 256, faces = []; let slot = 0;
async function read(id) {
  const sl = slot++, sx = sl % GX, sy = Math.floor(sl / GX), UV = [], put = (u, v) => UV.push((sx + Math.min(.995, Math.max(.005, u))) / GX, (sy + Math.min(.995, Math.max(.005, v))) / GY); let face = null;
  const d = await io.read(`${LIB}/glb/${id}.glb`), P = [], N = [], C = [], L = [], I = [], piv = {}; for (const s of d.getRoot().listSkins()) for (const j of s.listJoints()) piv[j.getName()] = j.getWorldTranslation();
  // 手腳：x 是擺動方向和幅度，y、z 是轉軸位置
  const limb = n => { const s = /\.L$/.test(n) ? 1 : -1; if (/^(upperLeg|lowerLeg|foot)/.test(n)) { const p = piv[n.replace(/^(upperLeg|lowerLeg|foot)/, 'upperLeg')]; return [s, p[1], p[2]]; } if (/^(upperArm|lowerArm|hand)/.test(n)) { const p = piv[n.replace(/^(upperArm|lowerArm|hand)/, 'upperArm')]; return [-s * .42, p[1], p[2]]; } return [0, 0, 0]; };
  for (const n of d.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const jn = n.getSkin()?.listJoints().map(j => j.getName()); for (const p of m.listPrimitives()) { const g = k => p.getAttribute(k), o = P.length / 3, e = [], w = []; const skin = p.getMaterial().getName() === 'skin' && p.getMaterial().getBaseColorTexture(), ua = g('TEXCOORD_0'); if (skin) face = skin.getImage();
    const pa = g('POSITION'), na = g('NORMAL'), ca = g('COLOR_0'), ja = g('JOINTS_0'), wa = g('WEIGHTS_0');
    for (let i = 0; i < pa.getCount(); i++) { P.push(...pa.getElement(i, e).slice(0, 3)); N.push(...na.getElement(i, e).slice(0, 3)); if (ca) C.push(...ca.getElement(i, e).slice(0, 3)); else C.push(1, 1, 1); if (skin) { ua.getElement(i, e); put(e[0], e[1]); } else put(.04, .96); let l = [0, 0, 0]; if (ja && jn) { ja.getElement(i, e); wa.getElement(i, w); let b = 0; for (let k = 1; k < 4; k++) if (w[k] > w[b]) b = k; l = limb(jn[e[b]]); } L.push(...l); }
    for (const v of p.getIndices().getArray()) I.push(v + o); } }
  if (face) faces.push({ input: await sharp(Buffer.from(face)).resize(CELL, CELL).png().toBuffer(), left: sx * CELL, top: sy * CELL });
  // 腳底對齊地面、身體置中
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); } const h = piv.hips || [0, 0, 0]; for (let i = 0; i < P.length; i += 3) { P[i] -= h[0]; P[i + 1] -= lo[1]; P[i + 2] -= h[2]; if (L[i]) { L[i + 1] -= lo[1]; L[i + 2] -= h[2]; } }
  return { P: Float32Array.from(P), N: Float32Array.from(N), C: Float32Array.from(C), L: Float32Array.from(L), U: Float32Array.from(UV), I: Uint32Array.from(I), h: hi[1] - lo[1] };
}
function emit(name, q, I) { const map = new Map(), ord = [], J2 = Uint16Array.from(I, v => { let k = map.get(v); if (k === undefined) { k = ord.length; map.set(v, k); ord.push(v); } return k; }), pick = (a, w = 3) => { const o = new Float32Array(ord.length * w); ord.forEach((v, i) => { for (let k = 0; k < w; k++) o[i * w + k] = a[v * w + k]; }); return o; }, A = x => doc.createAccessor().setType('VEC3').setArray(x).setBuffer(buf);
  const pr = doc.createPrimitive().setAttribute('POSITION', A(pick(q.P))).setAttribute('NORMAL', A(pick(q.N))).setAttribute('COLOR_0', A(Uint8Array.from(pick(q.C), v => Math.round(Math.min(1, Math.max(0, v)) * 255))).setNormalized(true)).setAttribute('_LIMB', A(pick(q.L))).setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(pick(q.U, 2)).setBuffer(buf)).setIndices(doc.createAccessor().setType('SCALAR').setArray(J2).setBuffer(buf)).setMaterial(mat); scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pr))); return J2.length / 3; }
function cut(q, n) { const c = q.P.length / 3, at = new Float32Array(c * 9); for (let i = 0; i < c; i++) { for (let k = 0; k < 3; k++) { at[i * 9 + k] = q.N[i * 3 + k]; at[i * 9 + 3 + k] = q.C[i * 3 + k]; } at[i * 9 + 6] = q.L[i * 3]; at[i * 9 + 7] = q.U[i * 2] * GX; at[i * 9 + 8] = q.U[i * 2 + 1] * GY; } return MS.simplifyWithAttributes(q.I, q.P, 3, at, 9, [.08, .08, .08, .9, .9, .9, .5, .5, .5], null, n * 3, 1, ['Permissive', 'Prune'])[0]; }
let tot = 0; for (const [set, l, T] of [['c', CROWD, [1500, 560, 200]], ['p', PLAYER, [4200, 1400, 420]]]) for (let k = 0; k < l.length; k++) { const q = await read(l[k]); const t = T.map((n, v) => emit(`${set}${k}_${v}`, q, cut(q, n))); info[`${set}${k}`] = { id: l[k].split('/')[1], h: +q.h.toFixed(2), tris: t }; tot += t.reduce((a, b) => a + b, 0); }
// 雨傘：布面改成白色，遊戲裡再依玩家上色
{ slot = 0; const q = await read('umbrella_fan/umbrella_fan_golf'); for (let i = 0; i < q.C.length; i += 3) { const y = q.P[i + 1], r = Math.hypot(q.P[i], q.P[i + 2]); if (r > .05 && y > .5) { const v = .72 + .28 * Math.max(q.C[i], q.C[i + 1], q.C[i + 2]); q.C[i] = q.C[i + 1] = q.C[i + 2] = v; } else for (let k = 0; k < 3; k++) q.C[i + k] = .16; } info.u = { id: 'umbrella_fan_golf', h: +q.h.toFixed(2), tris: [emit('u_0', q, cut(q, 900))] }; }
await sharp({ create: { width: GX * CELL, height: GY * CELL, channels: 3, background: '#fff' } }).composite(faces).webp({ quality: 88 }).toFile(OUT + '/faces.webp');
const f = OUT + '/people.glb'; await io.write(f, doc); const b = fs.readFileSync(f); info.v = crypto.createHash('md5').update(b).digest('hex').slice(0, 8); fs.writeFileSync(OUT + '/people.json', JSON.stringify(info)); console.log(JSON.stringify(info), Math.round(b.length / 1024) + 'KB', tot);
