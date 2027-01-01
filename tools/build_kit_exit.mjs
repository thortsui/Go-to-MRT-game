// 產生 3 號出口、站內小廳、地下店面通道的模型組：assets/kit-exit.glb 和 kit-exit.json
// 用法：node tools/build_kit_exit.mjs　（需要模型庫的 gltf-transform，位置可用 LIB=<3D Model 資料夾> 指定）
// 形狀全部用程式算，沒有照片、沒有商標、沒有字。尺寸都在 S 裡，改完重跑即可。
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { fileURLToPath, pathToFileURL } from 'url';
import { ShapeUtils, Vector2 } from '../vendor/three/three.core.min.js'; import { Part, range, mix, norm } from './kit_geo.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../assets'), LIB = process.env.LIB || ['../../3D Model', 'D:/Documents/ThorWorkSpace/3D Model'].map(p => path.resolve(HERE, p)).find(p => fs.existsSync(p));

export const S = {
  open: [-4, 4], clear: 3, sign: [-4.4, 5.5], shut: 2.55, trim: [3, 3.1], blue: [3.1, 4], led: .12, top: 5.5, face: .3, // 出口立面
  pillar: [1.7, 2.7, .5], granite: [-6, -4.4, .9], canopy: { x: [-6, 5.5], z: [.3, 8.8], y: 5.55, nx: 10, nz: 7 },
  lobby: { w: 8, d: 9, h: 4.4, door: [3.2, 2.5] }, hall: { w: 10, d: 7, h: 4.3 }, lane: { w: 7, mod: 3.9, h: 4.3 }, shop: { w: 4, h: 3.1, shut: 2.36, out: .15 }, door: [2.3, 2.8], lime: [4, .5],
};
/** 近黑的鋼件：形狀裡先寫 darkBronze 方便區分，最後併進 steelBeam 再壓暗（照片裡的鐵捲門和收邊是近黑色，不是褐色） */
const dark = p => { const d = p.m.get('darkBronze'); if (!d) return; p.m.delete('darkBronze'); const g = p.get('steelBeam'), o = g.P.length / 3; for (const k of ['P', 'N', 'U']) for (const v of d[k]) g[k].push(v); for (const v of d.C) g.C.push(Math.max(.16, v * .32)); for (const v of d.I) g.I.push(v + o); };
/** 出口那一組的白板，照片裡偏冷 */
const COOL = new Set(['ex_portal_top', 'ex_portal_side', 'ex_pillar_white', 'ex_emblem', 'ex_megaphone', 'ex_canopy', 'ex_panel_white']), cool = p => { const g = p.m.get('whiteGloss'); if (g) { p.m.delete('whiteGloss'); p.m.set('whiteGlossCool', g); } };
const L = [], add = (name, info, f) => { const p = new Part(name, info); f(p); dark(p); if (COOL.has(name)) cool(p); L.push(p); return p; }, FRONT = (u, v, l) => [l, v, u]; // 剖面 u=z v=y，沿 x 擠出
/** 平面圖形（u=x v=y）貼在 z */
const shape = (p, m, pts, z, col = 1) => { const T = ShapeUtils.triangulateShape(pts.map(q => new Vector2(...q)), []); for (const t of T) p.poly(m, t.map(i => [[pts[i][0], pts[i][1], z], [0, 0, 1], col])); };
/** 同心弧線（自創的水波紋），切在長方形範圍內 */
const arcs = (p, m, cx, cy, r0, dr, n, x0, x1, y0, y1, z, w, col) => { for (let k = 0; k < n; k++) { const r = r0 + k * dr, N = 22; for (let i = 0; i < N; i++) { const q = [i, i + 1].flatMap((j, s) => { const t = j / N * Math.PI, c = Math.cos(t), e = Math.sin(t); return (s ? [1, 0] : [0, 1]).map(o => [cx + c * (r + o * w), cy + e * (r + o * w)]); }); if (q.every(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1)) p.quad(m, ...q.map(([x, y]) => [x, y, z]), [0, 0, 1], col); } } };

/* ───────── 3 號出口（原點都是門洞中心、地面，整組放同一個位置） ───────── */
add('ex_portal_top', { zh: '門楣：深色收邊、寶藍招牌、燈珠、白色大燈箱、黃色方塊、門洞頂板', fade: true }, p => {
  const [x0, x1] = S.sign, f = S.face, [b0, b1] = S.blue, yb = x1 - .9, back = -.9;
  // 門洞頂板：銀色金屬片，前緣深色收邊
  p.grid('silverCeil', range(x0, x1, 6), [back, (back + f) / 2 - .02, f - .1], S.trim[0] + .03, { seam: 'steelBeam', gap: .01, r: .008 });
  p.box('darkBronze', x0, x1, S.trim[0], S.trim[1], f - .12, f + .05, .014, '-x+x'); p.face('darkBronze', x0, x1, S.trim[1], b0 + .004, f + .02);
  // 寶藍招牌：三道細縫，右端黃色方塊（繞到側面）
  const n = 5, xs = range(x0, yb, n); for (let i = 0; i < n; i++) { const a = xs[i] + (i ? .002 : 0), c = xs[i + 1] - .002, V = (x, y) => [[x, y, f], [0, 0, 1], 1, [x - x0, y - b0]]; p.poly('blueSign', [V(a, b0), V(c, b0), V(c, b1), V(a, b1)]); if (i) p.face('steelBeam', a - .004, a, b0, b1, f - .001, { col: .55 }); }
  p.box('yellowPaint', yb, x1 + .012, b0, b1, f - .3, f + .012, .012, '-z');
  // 燈珠：藍白之間的深色凹槽，上面一排圓珠
  const y = b1 + S.led * .45, z = f + .03; p.extrude('darkBronze', [[f, b1], [f + .03, b1 + .012], [f + .012, b1 + .03], [f + .012, b1 + S.led]], x0, x1, FRONT, { open: true, side: 1, smooth: 10 });
  p.quad('lineLight', [x0, y - .034, f + .016], [x1, y - .034, f + .016], [x1, y + .034, f + .016], [x0, y + .034, f + .016], [0, 0, 1], .97);
  const c = Math.round((x1 - x0) / .078); for (let i = 0; i < c; i++) { const x = mix(x0, x1, (i + .5) / c), R = .028, K = 6; for (let k = 0; k < K; k++) { const P = (r, d, t) => { const a = t / K * 2 * Math.PI, n = norm([Math.cos(a) * r, Math.sin(a) * r, d]); return [[x + Math.cos(a) * r * R, y + Math.sin(a) * r * R, z - .016 + d * R], n]; }; p.poly('downlight', [P(1, 0, k), P(1, 0, k + 1), P(.72, .7, k + 1), P(.72, .7, k)]); p.poly('downlight', [P(.72, .7, k), P(.72, .7, k + 1), [[x, y, z - .016 + R], [0, 0, 1]]]); } }
  // 白色大燈箱：往前凸、下緣遮住燈珠上方，正面一張完整的發光布，下半是自創的淡色山稜（只用灰階明暗）
  const w0 = b1 + S.led, w1 = S.top, zf = f + .1, e = .03, hill = (x, k) => w0 + [.30 + .16 * Math.sin(x * .9 + .6) + .07 * Math.sin(x * 2.3), .16 + .10 * Math.sin(x * 1.25 + 2.4) + .05 * Math.sin(x * 3.1 + 1)][k] * (w1 - w0) * (1.15 - .05 * x);
  p.box('whiteGloss', x0, x1, w0, w1, f - .02, zf, .016, '-z+z'); for (const [a, b] of [[w0, w0 + e], [w1 - e, w1]]) p.face('whiteGloss', x0, x1, a, b, zf, { col: .9 }); for (const [a, b] of [[x0, x0 + e], [x1 - e, x1]]) p.face('whiteGloss', a, b, w0 + e, w1 - e, zf, { col: .9 });
  const cols = range(x0 + e, x1 - e, 48); for (let i = 0; i < 48; i++) { const a = cols[i], b = cols[i + 1], lv = x => [w0 + e, hill(x, 1), hill(x, 0), hill(x, 0) + .2, w1 - e].map((v, j, l) => Math.min(w1 - e, Math.max(v, j ? Math.max(...l.slice(0, j)) + .004 : v))), A = lv(a), B = lv(b), C = [[.80, .70], [.84, .77], [.885, .855], [.885, .885]];
    for (let j = 0; j < 4; j++) { const V = (x, y, k) => [[x, y, zf], [0, 0, 1], k, [x - x0 - e, y - w0 - e]]; p.poly('whiteSignCool', [V(a, A[j], C[j][0]), V(b, B[j], C[j][0]), V(b, B[j + 1], C[j][1]), V(a, A[j + 1], C[j][1])]); } }
  // 燈箱和雨遮之間的暗縫、右端深色收邊、左右側面
  p.face('steelBeam', x0, x1, w1, S.canopy.y + .02, f - .04, { col: .25 }); p.box('darkBronze', x1 + .012, x1 + .1, S.trim[0], S.canopy.y, f - .9, f + .06, .016, '-z');
  p.quad('whiteGloss', [x0, S.trim[0] + .04, back], [x1 + .1, S.trim[0] + .04, back], [x1 + .1, S.lobby.h + .1, back], [x0, S.lobby.h + .1, back], [0, 0, -1], .92);
  p.info.text = { 站名: { material: 'blueSign', x: [-4.2, 4.4], y: [3.16, 3.94], z: +(f + .006).toFixed(3), note: '照片裡字靠右：中文約在 x 0.4～3.2，英文小字接在右邊' }, 出口數字: { material: 'yellowPaint', x: [4.66, 5.44], y: [3.16, 3.94], z: +(f + .018).toFixed(3) }, 白色燈箱: { x: [-4.3, 5.4], y: [4.2, 5.44], z: +(zf + .006).toFixed(3) }, 徽章: { node: 'ex_emblem', x: -3.35, y: 4.33, z: +(zf + .002).toFixed(3) } };
});
add('ex_emblem', { zh: '自創鯨尾徽章（貼在白色燈箱左邊，可不放）' }, p => {
  p.box('steelBeam', -.5, .5, 0, 1, 0, .018, .01, '-z', .7); p.quad('blueSign', [-.488, .012, .022], [.488, .012, .022], [.488, .988, .022], [-.488, .988, .022], [0, 0, 1], [.5, .5, .62, .62], [[.4, .45], [.4, .45], [.4, .45], [.4, .45]]); // 底色取招牌最深的藍
  const t = [[.5, .28], [.47, .38], [.455, .46], [.36, .57], [.17, .64], [.07, .83], [.24, .815], [.40, .77], [.5, .665]], q = [...t, ...t.slice(1, -1).reverse().map(([x, y]) => [1 - x, y])]; shape(p, 'whiteGloss', q.map(([x, y]) => [x - .5, y]), .026); p.lathe('yellowPaint', [[.075, .022], [.072, .029], [0, .029]], 20, [.3, .18, 0], 'z'); for (const [y, o] of [[.20, 0], [.13, 1.3]]) for (let i = 0; i < 24; i++) { const X = q => mix(-.42, .16, q / 24), Y = q => y + .016 * Math.sin(q * .9 + o); p.quad('whiteGloss', [X(i), Y(i), .0255], [X(i + 1), Y(i + 1), .0255], [X(i + 1), Y(i + 1) + .018, .0255], [X(i), Y(i) + .018, .0255], [0, 0, 1], .92); }
});
add('ex_portal_side', { zh: '門洞兩側：左邊白色收邊、右邊白色包柱', block: [[-4.4, -4, -.25, .25], [4, 5.5, -.25, .25]] }, p => {
  const h = S.trim[0]; for (const [a, b, s] of [[-4.4, -4, '-z-x'], [4, 5.5, '-z']]) { p.box('whiteGloss', a, b, .09, h + .03, -.9, .25, .022, s + '-y+y'); p.box('steelBeam', a, b, 0, .09, -.9, .235, .006, s + '-y+y', .6); }
  arcs(p, 'whiteGloss', 4.35, .1, .45, .05, 9, 4.03, 5.47, .1, 1.3, .2525, .006, .74); p.box('darkBronze', 5.5, 5.6, 0, h + .01, -.9, .3, .016, '-z-y');
  for (const x of [-4, 4]) p.box('steelBeam', ...(x < 0 ? [x, x + .05] : [x - .05, x]), 0, h + .03, -.2, -.08, .008, x < 0 ? '-x-y+y' : '+x-y+y', .7); // 鐵捲門側軌
});
add('ex_pillar_white', { zh: '門洞中間白色包柱，中心在 x=2.2', block: [[1.7, 2.7, -.25, .25]] }, p => {
  const [a, b, d] = S.pillar, z = d / 2, h = S.trim[0] + .03; p.box('whiteGloss', a, b, .09, h, -z, z, .022, '-y+y'); p.box('steelBeam', a + .012, b - .012, 0, .09, -z + .012, z - .012, .006, '-y+y', .6);
  arcs(p, 'whiteGloss', a + .18, .1, .34, .05, 11, a + .02, b - .02, .1, 1.4, z + .0025, .006, .74);
  for (const s of [-1, 1]) p.box('steelBeam', ...(s < 0 ? [a - .05, a] : [b, b + .05]), 0, h, -.2, -.08, .008, (s < 0 ? '+x' : '-x') + '-y+y', .7);
});
const grille = (p, a, b, y0, y1, z) => { // 收起的橫條鐵捲門：細圓桿、直向連接管、深色底桿
  const n = Math.round((y1 - y0 - .06) / .075), ys = range(y0 + .1, y1 - .02, n); ys.forEach((y, i) => p.tube('steelBeam', [[a, y, z], [b, y, z]], i % 3 ? .0075 : .010, 5, { col: .34 })); const k = Math.max(2, Math.round((b - a) / .56)); for (let i = 0; i < k; i++) { const x = mix(a, b, (i + .5) / k); for (const d of [-.014, .014]) p.tube('steelBeam', [[x + d, y0 + .05, z + .008], [x + d, y1, z + .008]], .007, 4, { col: .4 }); }
  p.box('darkBronze', a, b, y0, y0 + .07, z - .025, z + .03, .012, '-x+x'); p.box('darkBronze', a, b, y1 - .02, y1 + .03, z - .05, z + .05, .008, '-x+x+y');
};
add('ex_shutter_up', { zh: '收起的深色橫條鐵捲門（門洞兩跨，已對好位置）', fade: true }, p => { grille(p, -3.95, 1.65, S.shut, S.clear, -.14); grille(p, 2.75, 3.95, S.shut, S.clear, -.14); });
add('ex_shutter_mod', { zh: '收起的橫條鐵捲門，4 公尺可接續，原點在吊點' }, p => grille(p, -2, 2, -.45, 0, 0));
add('ex_column_granite', { zh: '左側深色花崗石柱 x -6～-4.4', block: [[-6, -4.4, -.5, .4]], fade: true }, p => {
  const [a, b, d] = S.granite, z = .4, ys = [.12, 1.55, 2.98, 4.41, S.canopy.y]; p.box('steelBeam', a + .012, b - .012, 0, .12, z - d, z - .02, .008, '-z-y', .35);
  const q = .012, O = { dir: 'front', gap: .012, r: .01, seam: 'steelBeam', seamCol: .22, ends: 'lr' }; p.grid('granite', [a + q, a + .58, b - q], ys, z, O); p.at(b, 0, z - q, 90, () => p.grid('granite', [0, d - q], ys, 0, O)); p.at(a, 0, z - q, -90, () => p.grid('granite', [q - d, 0], ys, 0, O));
  for (const [x, s] of [[a, -1], [b, 1]]) p.quad('granite', [x, .12, z - q], [x - s * q, .12, z], [x - s * q, S.canopy.y, z], [x, S.canopy.y, z - q], norm([s, 0, 1])); // 轉角小倒角
});
add('ex_wall_granite', { zh: '深色花崗石牆 4×5.5，可接續' }, p => p.grid('granite', range(-2, 2, 3), [0, .12, 1.55, 2.98, 4.41, 5.5], .05, { dir: 'front', gap: .012, r: .01, seam: 'steelBeam', seamCol: .22 }));
add('ex_megaphone', { zh: '大聲公，原點在吊點（建議 x=-1.9 y=3.03 z=0.15、轉 -24 度）' }, p => {
  const y = -.34, seg = 24; p.lathe('whiteGloss', [[.045, -.17, .8], [.05, -.10, .85], [.075, -.02, .9], [.12, .06, .94], [.185, .11, .96], [.2, .118, 1]], seg, [0, y, 0], 'z'); p.lathe('whiteGloss', [[.2, .118, 1], [.198, .126, 1], [.184, .118, .92], [.12, .07, .74], [.07, .02, .55], [.05, -.01, .45]], seg, [0, y, 0], 'z');
  p.lathe('whiteGloss', [[.058, .0, .8], [.056, .07, .86], [.036, .085, .86], [0, .088, .9]], 16, [0, y, 0], 'z'); p.lathe('whiteGloss', [[0, -.27, .6], [.05, -.265, .65], [.058, -.25, .7], [.058, -.18, .7], [.045, -.17, .7]], 16, [0, y, 0], 'z');
  const U = [[-.085, y, -.06], [-.085, y + .2, -.06], [-.06, y + .225, -.06], [.06, y + .225, -.06], [.085, y + .2, -.06], [.085, y, -.06]]; p.tube('steelBeam', U, .011, 6, { col: .6 }); p.box('steelBeam', -.03, .03, y + .22, 0, -.085, -.035, .008, '+y', .6); p.box('steelBeam', -.07, .07, -.02, 0, -.12, 0, .006, '+y', .6);
  p.tube('darkBronze', range(0, 1, 18).map(t => { const a = t * 2 * Math.PI; return [-.02 + .16 * Math.sin(a), -.15 + .13 * Math.cos(a), -.13 + .02 * Math.sin(2 * a)]; }), .007, 5, { closed: false });
});
add('ex_cctv', { zh: '槍型監視器，原點在牆面固定點（建議裝在石柱上 x=-4.95 y=3.3 z=0.41）' }, p => {
  p.box('doorMetal', -.07, .07, -.13, .03, 0, .05, .012, '-z'); p.tube('doorMetal', [[0, -.02, .04], [0, -.02, .12], [0, .02, .16], [0, .1, .17]], .022, 10); p.at(0, .15, .17, 38, () => { p.lathe('doorMetal', [[0, -.15], [.045, -.148], [.056, -.135], [.056, .15], [.048, .158]], 18, [0, 0, 0], 'z'); p.lathe('steelBeam', [[.048, .158, .3], [.045, .145, .2], [0, .145, .2]], 18, [0, 0, 0], 'z', { smooth: 20 }); p.lathe('steelBeam', [[.022, .146, .5], [.02, .156, .7], [0, .158, .45]], 14, [0, 0, 0], 'z');
    p.extrude('doorMetal', [[-.07, .0], [-.064, .05], [-.03, .072], [.03, .072], [.064, .05], [.07, 0], [.064, 0], [.059, .046], [.028, .066], [-.028, .066], [-.059, .046], [-.064, 0]], -.12, .21, (u, v, l) => [u, v, l], { side: -1, caps: '01' }); });
});
const champ = (p, us, vs, y) => { const H = []; for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) H.push({ u: (us[i] + us[i + 1]) / 2, v: (vs[j] + vs[j + 1]) / 2, on: (i + j) % 2 === 0 }); p.grid('champCeil', us, vs, y, { gap: .018, r: .012, seam: 'steelBeam', seamCol: .25, holes: H.filter(h => h.on).map(h => ({ ...h, r: .09, n: 16 })) });
  for (const h of H) if (h.on) p.down(h.u, h.v, .09, { n: 16, y, lip: .016 }); else p.lathe('whiteGloss', [[.032, 0, .8], [.03, -.012, .9], [.012, -.016, .8], [.01, -.03, .8], [0, -.032, .8]], 8, [h.u, y, h.v], 'y', { side: -1 }); };
add('ex_canopy', { zh: '門前大雨遮：香檳色大方格金屬板、圓嵌燈、灑水頭、外緣收邊。放在出口同一原點', roof: true }, p => {
  const { x, z, y, nx, nz } = S.canopy; champ(p, range(...x, nx), range(...z, nz), y); const e = .07, h = .32; p.box('champCeil', x[0] - e, x[1] + e, y - .03, y + h, z[1], z[1] + e, .02, '-z+y', .8); for (const [a, b, s] of [[x[0] - e, x[0], ''], [x[1], x[1] + e, '']]) p.box('champCeil', a, b, y - .03, y + h, z[0], z[1], .02, s + '-z+z+y', .8);
});
add('ex_ceil_champ', { zh: '香檳色大方格天花 4.6×4.6，可雙向接續', roof: true }, p => champ(p, range(-2.3, 2.3, 4), range(-2.3, 2.3, 4), 0));

/* ───────── 站內小廳 8×9、淨高 4.4 ───────── */
add('ex_ceil_silver', { zh: '銀白亮面條天花整片 8×9，原點在底面中央', roof: true }, p => { const { w, d } = S.lobby, us = range(-w / 2, w / 2, 8), vs = range(-d / 2, d / 2, 6), H = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) H.push({ u: i - 3.5, v: -3.75 + j * 1.5, r: .095, n: 12 }); p.grid('silverCeil', us, vs, 0, { gapU: .012, gapV: .006, r: .006, seam: 'steelBeam', seamCol: .7, holes: H }); for (const h of H) p.down(h.u, h.v, h.r, { n: 12, lip: .018 }); });
add('ex_column_gold', { zh: '金黃方柱 0.8 見方、高 4.4', block: [[-.4, .4, -.4, .4]] }, p => { const a = .4, h = S.lobby.h; p.box('steelBeam', -a + .015, a - .015, 0, .1, -a + .015, a - .015, .006, '-y+y', .55); for (let k = 0; k < 4; k++) p.at(0, 0, 0, k * 90, () => { for (const s of [-1, 1]) p.tile('yellowPaint', s < 0 ? -a + .03 : .003, s < 0 ? -.003 : a - .03, .1, h, a, { dir: 'front', r: .004, flush: s < 0 ? 'lbt' : 'rbt' }); p.face('steelBeam', -.003, .003, .1, h, a - .004, { col: .4 });
  const c = a - .03, q = range(0, Math.PI / 2, 3); for (let i = 0; i < 3; i++) { const V = (t, y) => { const n = [Math.sin(t), 0, Math.cos(t)]; return [[c + .03 * n[0], y, c + .03 * n[2]], n]; }; p.poly('yellowPaint', [V(q[i], .1), V(q[i + 1], .1), V(q[i + 1], h), V(q[i], h)]); } }); p.box('steelBeam', -a - .02, a + .02, h - .05, h, -a - .02, a + .02, .01, '+y', .85); });
const spark = (p, x0, x1, y0, y1, n, z = .05) => { const e = .035; p.box('steelBeam', x0, x1, y0, y1, 0, z - .012, .006, '-z', .45); const xs = range(x0 + e, x1 - e, n); for (let i = 0; i < n; i++) p.tile('sparkPanel', xs[i] + (i ? .003 : 0), xs[i + 1] - (i < n - 1 ? .003 : 0), y0 + e, y1 - e, z, { dir: 'front', r: .006 }); };
/** 直立的水晶燈柱：一串菱形亮片 */
const crystal = (p, x, y0, y1, z, w = .11) => { const n = Math.round((y1 - y0) / .17); p.box('doorMetal', x - w - .03, x + w + .03, y0, y1, z, z + .012, .005, '-z', .6); for (let i = 0; i < n; i++) { const y = mix(y0 + .05, y1 - .05, (i + .5) / n), h = .078, s = i % 2 ? 1 : .8; for (const d of [-.5, .5]) { const c = [x + d * w, y, z + .05], P = [[x + d * w, y + h, z + .012], [x + d * w + w * .46 * s, y, z + .012], [x + d * w, y - h, z + .012], [x + d * w - w * .46 * s, y, z + .012]]; for (let k = 0; k < 4; k++) { const a = P[k], b = P[(k + 1) % 4], m = norm([(a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1], .05]); p.poly('lineLight', [[c, m, 1], [a, m, [1, .86, .7, .9][k]], [b, m, [1, .86, .7, .9][k]]]); } } } };
add('ex_lobby_back', { zh: '小廳後牆 8×4.4：中間門洞 3.2×2.5，兩旁和上方黑底亮點，水晶燈柱，空白螢幕', block: [[-4, -1.6, 0, .12], [1.6, 4, 0, .12]] }, p => {
  const { w, h, door: [dw, dh] } = S.lobby, a = w / 2, d = dw / 2, t = h - .06; p.box('steelBeam', -a, -d - .1, 0, .1, 0, .06, .006, '-z-y', .5); p.box('steelBeam', d + .1, a, 0, .1, 0, .06, .006, '-z-y', .5);
  spark(p, -a, -d - .1, .1, t, 2); spark(p, d + .1, a, .1, t, 2); spark(p, -d - .1, d + .1, dh + .1, t, 3); p.box('goldFrame', -d - .1, -d, 0, dh + .1, -.1, .1, .014, '-z-y'); p.box('goldFrame', d, d + .1, 0, dh + .1, -.1, .1, .014, '-z-y'); p.box('goldFrame', -d, d, dh, dh + .1, -.1, .1, .014, '-z-x+x');
  p.box('whiteGloss', -a, a, t, h, 0, .09, .012, '-z+y-x+x'); p.face('lineLight', -a, a, t - .018, t, .052); for (const s of [-1, 1]) crystal(p, s * 2.05, .35, t - .1, .05); 
  p.at(3.05, 1.15, .05, 0, () => { p.box('whiteGloss', -.62, .62, 0, 1.5, 0, .05, .016); p.face('screenGrad', -.55, .55, .07, 1.43, .054, { unit: true }); });
});
add('ex_panel_spark', { zh: '黑底亮點面板 2.4×4.3，可並排' }, p => { spark(p, -1.2, 1.2, .1, 4.3, 2); p.box('steelBeam', -1.2, 1.2, 0, .1, 0, .06, .006, '-z-y-x+x', .5); });
add('ex_spark_strip', { zh: '水晶燈柱 0.3×3.6，貼牆' }, p => crystal(p, 0, 0, 3.6, 0));
add('ex_panel_white', { zh: '白色亮面板 3×3.6，中間空白燈箱、四周細光' }, p => { p.box('steelBeam', -1.5, 1.5, 0, .1, 0, .07, .006, '-z-y', .55); const xs = [-1.5, -.75, .75, 1.5]; for (let i = 0; i < 3; i++) p.box('whiteGloss', xs[i] + .003, xs[i + 1] - .003, .1, 3.6, 0, .08, .014, '-z-y'); p.box('doorMetal', -.66, .66, .75, 3.1, .08, .115, .014); p.face('adBlank', -.61, .61, .8, 3.05, .119, { unit: true }); p.face('lineLight', -1.5, 1.5, 3.604, 3.625, .05); p.box('whiteGloss', -1.5, 1.5, 3.625, 3.66, 0, .09, .01); });

/* ───────── 地下店面通道、轉角小廳：淨高 4.3 ───────── */
const lamp = (p, x, z, w, h) => { const a = w / 2, b = h / 2, t = .022, y = -.022; p.at(x, 0, z, 0, () => { const R = (d, q) => [[-a - d, q, -b - d], [a + d, q, -b - d], [a + d, q, b + d], [-a - d, q, b + d]], out = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]], band = (A, B, s, dn, c) => { for (let k = 0; k < 4; k++) p.quad('whiteGloss', A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k], norm([out[k][0] * s, dn, out[k][2] * s]), c); }, D = R(-.012, -.008); band(R(t, 0), R(t * .7, y), 1, -.4, .84); band(R(t * .7, y), R(0, y), 0, -1, 1); band(R(0, y), D, -1, -.4, .97); p.quad('rectLight', ...D, [0, -1, 0], 1, [[0, 0], [w, 0], [w, h], [0, h]]); }); };
const vent = (p, x, z, w = 1.2, h = .13) => p.at(x, 0, z, 0, () => { p.box('steelBeam', -w / 2, w / 2, -.014, 0, -h / 2, h / 2, .008, '+y', .42); for (const s of [-1, 0, 1]) p.box('darkBronze', -w / 2 + .025, w / 2 - .025, -.02, -.012, s * .034 - .009, s * .034 + .009, .004, '+y', .5); });
const smoke = (p, x, z, r = .062) => p.lathe('whiteGloss', [[r, 0, .8], [r * .97, -.016, .92], [r * .7, -.03, .96], [r * .62, -.03, .5], [r * .55, -.042, .9], [0, -.045, 1]], 14, [x, 0, z], 'y', { side: -1 });
const cam = (p, x, z) => p.at(x, 0, z, 0, () => p.lathe('whiteGloss', [[.06, 0, .8], [.058, -.03, .95], [.046, -.036, .9]], 14, [0, 0, 0], 'y', { side: -1 }).lathe('steelBeam', [[.046, -.036, .25], [.043, -.06, .3], [.028, -.078, .4], [0, -.085, .5]], 14, [0, 0, 0], 'y', { side: -1 }));
const round = (p, x, z, lit) => { const r = .17; p.lathe('yellowPaint', lit ? [[r, 0, .78], [r - .008, -.012, 1], [r - .055, -.012, 1], [r - .06, -.004, .8]] : [[r, 0, .78], [r - .008, -.012, 1], [0, -.012, 1]], 24, [x, 0, z], 'y', { side: -1, smooth: 30 }); if (lit) p.lathe('downlight', [[r - .06, -.004], [0, -.004]], 24, [x, 0, z], 'y', { side: -1 }); for (const a of [0, 1, 2]) { const t = a * 2.094 + .5; p.lathe('steelBeam', [[.008, -.011, .5], [.006, -.016, .6], [0, -.016, .6]], 6, [x + Math.cos(t) * (r - .028), 0, z + Math.sin(t) * (r - .028)], 'y', { side: -1 }); } };
const rail = (p, x, z0, z1) => { p.box('steelBeam', x - .055, x + .055, -.022, .012, z0, z1, .008, '+y-z+z', .42); const n = Math.max(1, Math.round((z1 - z0) / .9)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) p.lathe('steelBeam', [[.009, -.021, .7], [.007, -.027, .8], [0, -.028, .8]], 6, [x + s * .036, 0, mix(z0, z1, (i + .5) / n)], 'y', { side: -1 }); };
const gold = (p, w, d, nx, nz, half) => { const us = range(-w / 2, w / 2, nx), vs = range(-d / 2, d / 2, nz); p.grid('goldGlossCeil', us, vs, 0, { gapU: .02, gapV: .016, r: .006, seam: 'steelBeam', seamCol: .5 }); us.forEach((u, i) => { if (!half && (i === 0 || i === nx)) return; if (half && i === nx) return; rail(p, u + (half && i === 0 ? .055 : 0), -d / 2, d / 2); }); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if ((i * 2 + j) % 3 !== 1) round(p, (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2, (i * 2 + j) % 3 === 0); };
add('ex_ceil_white', { zh: '灰白天花 7×3.9（七片剛好 27.3）：長方燈、黑色出風口、煙霧器、監視器，可前後接續', roof: true }, p => {
  const { w, mod: d } = S.lane, R = [[-2.1, -.975], [0.35, .975], [2.45, -.975]].map(([u, v]) => ({ u, v, w: 1.3, h: .3 })); // 長邊和走道垂直（橫跨走道），前後兩排錯開
  p.grid('whiteCeil', range(-w / 2, w / 2, 4), range(-d / 2, d / 2, 6), 0, { gapU: .005, gapV: .010, r: .006, seam: 'steelBeam', seamCol: .75, holes: [] }); for (const h of R) lamp(p, h.u, h.v, h.w, h.h); vent(p, -1.9, .975); smoke(p, 2.3, .325); smoke(p, -.5, -1.3, .045); cam(p, -2.9, .35);
});
add('ex_ceil_gold', { zh: '轉角小廳亮面金黃天花整片 10×7：深灰壓條、細縫、圓燈和空白圓蓋', roof: true }, p => gold(p, S.hall.w, S.hall.d, 5, 5));
add('ex_ceil_gold_mod', { zh: '亮面金黃天花 4×4.2，可左右前後接續', roof: true }, p => gold(p, 4, 4.2, 2, 3, true));
add('ex_ceil_plank', { zh: '銀白細條天花 7×3.9 加細長燈（影片後段那種），可前後接續', roof: true }, p => { const { w, mod: d } = S.lane; p.grid('silverCeil', range(-w / 2, w / 2, 2), range(-d / 2, d / 2, 18), 0, { gapU: .004, gapV: .007, r: .004, seam: 'steelBeam', seamCol: .8 }); for (const [x, z] of [[-2.2, -.975], [.2, .975], [2.5, -.975]]) lamp(p, x, z, 1.6, .13); smoke(p, 1.4, -.33); });
for (const [n, zh, f] of [['ex_lamp_rect', '長方形燈 1.3×0.3（含框）', p => lamp(p, 0, 0, 1.3, .3)], ['ex_lamp_slim', '細長燈 1.6×0.13', p => lamp(p, 0, 0, 1.6, .13)], ['ex_lamp_round', '圓燈（金黃外圈）', p => round(p, 0, 0, true)], ['ex_lamp_cover', '金黃圓蓋（沒有燈）', p => round(p, 0, 0, false)], ['ex_vent', '黑色條形出風口 1.2×0.13', p => vent(p, 0, 0)], ['ex_smoke', '煙霧器', p => smoke(p, 0, 0)], ['ex_dome_cam', '半球監視器', p => cam(p, 0, 0)], ['ex_ceil_rail', '金黃天花的深灰壓條，沿 z 長 3.5', p => rail(p, 0, -1.75, 1.75)]]) add(n, { zh: zh + '，吊在天花底面，原點在天花面', roof: true }, f);
add('ex_beam', { zh: '灰鋼樑和鐵捲門軌，沿 x 長 7、前後寬 1.34，貼在天花底面往下 0.24。+z 那側是白色天花，-z 是金黃天花。放在交界線往白色那側 0.13 公尺（z +0.13），才不會壓到兩邊的燈', roof: true }, p => {
  const a = S.lane.w / 2, M = (u, v, l) => [l, v, u], X = (m, pts, o = {}) => p.extrude(m, pts, -a, a, M, { open: true, side: -1, ...o }); // 剖面 u=z v=y，由 +z 往 -z 畫
  X('whiteGloss', [[.67, 0, .8], [.67, -.03, .9], [.655, -.042, .95], [.60, -.042, .9]], { smooth: 60 });
  // 鐵捲門軌：前後兩道鋼邊，中間黑色長槽，槽裡一格一格的橫擋
  X('steelBeam', [[.60, -.03, .6], [.60, -.085, .8], [.59, -.095, .9], [.565, -.095, .8], [.56, -.03, .35]]); X('darkBronze', [[.56, -.03, .3], [.46, -.03, .3]]);
  for (let i = 0; i < 11; i++) { const x = mix(-a, a, (i + .5) / 11); p.box('darkBronze', x - .022, x + .022, -.09, -.03, .46, .56, .006, '+y-z+z', 1.1); p.lathe('doorMetal', [[.011, -.089, .8], [.009, -.095, .9], [0, -.096, 1]], 6, [x, 0, .51], 'y', { side: -1 }); }
  X('steelBeam', [[.46, -.03, .35], [.455, -.10, .7], [.445, -.11, .85], [.40, -.115, .95], [.35, -.10, 1], [.315, -.06, .9], [.30, 0, .7]], { smooth: 65 });
  // 兩道鋼之間退進去的金黃板
  X('goldGlossCeil', [[.30, -.034, .78], [.16, -.034, 1], [-.06, -.034, .7]]); for (const x of range(-a, a, 5).slice(1, -1)) p.quad('steelBeam', [x - .004, -.037, .30], [x + .004, -.037, .30], [x + .004, -.037, -.06], [x - .004, -.037, -.06], [0, -1, 0], .5);
  // 深灰大樑：垂得最低，兩端斜切收上去
  const B = [[-.06, 0, .45], [-.075, -.10, .7], [-.085, -.205, .8], [-.11, -.235, .9], [-.27, -.235, .85], [-.30, -.205, .75], [-.315, 0, .5]], c = .42, F = [[1, .1], [1, .15], [.8, .6], [.2, 1], [-.2, 1], [-.8, .6], [-1, .1]]; p.extrude('steelBeam', B, -a + c, a - c, M, { open: true, side: -1, smooth: 40 });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const q = (k, x, t) => [[x, B[k][1] * t, B[k][0]], norm([s * .5 * F[k][1], -F[k][1], F[k][0]]), B[k][2]]; p.poly('steelBeam', [q(i, s * (a - c), 1), q(i + 1, s * (a - c), 1), q(i + 1, s * a, .1), q(i, s * a, .1)]); }
  X('goldGlossCeil', [[-.315, -.034, .75], [-.5, -.034, .95]]); for (const x of range(-a, a, 4).slice(1, -1)) p.box('darkBronze', x - .035, x + .035, -.055, -.03, -.50, -.31, .006, '+y-z+z', 1);
  // 有螺絲的窄壓條
  X('steelBeam', [[-.5, 0, .5], [-.5, -.035, .75], [-.512, -.047, .85], [-.598, -.047, .85], [-.61, -.035, .75], [-.61, 0, .5]], { smooth: 60 }); for (const x of range(-a, a, 14).slice(1, -1)) for (const z of [-.525, -.585]) p.lathe('darkBronze', [[.011, -.046, .8], [.009, -.053, .9], [0, -.054, .9]], 6, [x, 0, z], 'y', { side: -1 });
  X('steelBeam', [[-.655, 0, .6], [-.66, -.014, .8], [-.67, 0, .6]]);
});
const shop = (mat, deco) => p => { // 拉下鐵捲門的店面 4×3.1，凸出不超過 0.15
  const { w, h, shut, out } = S.shop, a = w / 2, j = .09; for (const s of [-1, 1]) { const [x0, x1] = s < 0 ? [-a, -a + j] : [a - j, a]; p.box('doorMetal', x0, x1, 0, shut + .01, 0, .1, .012, '-z-y+y' + (s < 0 ? '-x' : '+x'), (x, y) => y < .5 ? .88 : 1); p.box('steelBeam', ...(s < 0 ? [x1, x1 + .035] : [x0 - .035, x0]), 0, shut, 0, .085, .006, '-z-y+y' + (s < 0 ? '-x' : '+x'), .7); }
  const per = .105, n = Math.floor((shut - .14) / per), y0 = .12, pr = []; for (let i = 0; i < n; i++) { const y = y0 + i * per; pr.push([.03, y, .62], [.05, y + .018, .9], [.058, y + .05, 1], [.05, y + .084, .96], [.032, y + .098, .74]); } pr.push([.03, shut, .6]); p.extrude('shutter', pr, -a + j + .035, a - j - .035, FRONT, { open: true, side: 1, smooth: 62 });
  p.box('doorMetal', -a + j + .035, a - j - .035, .012, .12, .02, .075, .014, '-z-x+x', .9); p.box('darkBronze', -a + j + .035, a - j - .035, 0, .012, .02, .06, 0, '-z-x+x-y', .5); for (const x of [-.7, .7]) p.box('steelBeam', x - .06, x + .06, .05, .08, .074, .088, .006, '-z', .6);
  // 招牌帶：圓角燈箱，左右端留縫
  const b0 = shut, g = .006; p.box('doorMetal', -a, a, b0, b0 + .035, 0, out - .02, .008, '-z-x+x', .9); p.box(mat, -a + g, a - g, b0 + .035, h - .03, 0, out, .024, '-z'); p.box('doorMetal', -a, a, h - .03, h, 0, out - .015, .008, '-z-x+x', .95); for (const s of [-1, 1]) p.box('steelBeam', s < 0 ? -a : a - g, s < 0 ? -a + g : a, b0 + .035, h - .03, 0, out - .05, 0, '-z-y+y', .5); if (deco) for (const [y, t, m] of deco) p.face(m, -a + .05, a - .05, b0 + y, b0 + y + t, out + .0025); };
const TXT = { x: [-1.85, 1.85], y: [2.42, 3.04], z: .156 };
add('ex_shop_shutter_a', { zh: '店面 粉紅招牌帶', text: TXT, block: [[-2, 2, 0, .15]] }, shop('signPink')); add('ex_shop_shutter_b', { zh: '店面 白底細線招牌帶', text: TXT, block: [[-2, 2, 0, .15]] }, shop('whiteSign', [[.12, .035, 'limeLight'], [.58, .02, 'signRed']]));
add('ex_shop_shutter_c', { zh: '店面 暗紅褐招牌帶', text: TXT, block: [[-2, 2, 0, .15]] }, shop('signRed')); add('ex_shop_shutter_d', { zh: '店面 米色招牌帶', text: TXT, block: [[-2, 2, 0, .15]] }, shop('signCream', [[.11, .014, 'darkBronze']]));
add('ex_shop_top', { zh: '店面上方到天花的白色封板，y 3.1～4.3，寬 4，可接續' }, p => { p.grid('whiteGloss', range(-2, 2, 2), [3.1, 4.24], .05, { dir: 'front', gap: .006, r: .006, seam: 'steelBeam', seamCol: .8, ends: 'b' }); p.quad('whiteGloss', [-2, 3.1, 0], [2, 3.1, 0], [2, 3.1, .05], [-2, 3.1, .05], [0, -1, 0], .7); p.box('whiteGloss', -2, 2, 4.24, 4.3, 0, .09, .012, '-z-x+x+y', .93); });
const wall = (p, w, n, h = 4.3) => { p.box('steelBeam', -w / 2, w / 2, 0, .12, 0, .03, .006, '-z-x+x-y', .5); p.grid('yellowPaint', range(-w / 2, w / 2, n), [.12, 1.5, 2.88, h], .04, { dir: 'front', gap: .014, r: .01, seam: 'steelBeam', seamCol: .8, ends: 'bt', col: (u, v) => v < .2 ? .86 : 1 }); };
add('ex_wall_gold', { zh: '金黃烤漆牆 4×4.3，可接續' }, p => wall(p, 4, 3)); add('ex_wall_gold_w2', { zh: '金黃烤漆牆 2×4.3' }, p => wall(p, 2, 2)); add('ex_wall_gold_w1', { zh: '金黃烤漆牆 1×4.3' }, p => wall(p, 1, 1));
add('ex_lime', { zh: '黃綠燈帶 4×0.5，可接續；原點在燈帶底邊（建議離地 2.5）', text: { x: [-1.9, 1.9], y: [.05, .45], z: .146 } }, p => { const [w, h] = S.lime, a = w / 2; p.box('doorMetal', -a, a, 0, .03, 0, .12, .006, '-z-x+x', .85); p.extrude('limeLight', [[.11, .03, .9], [.132, .05, 1], [.14, .09, 1], [.14, h - .09, 1], [.132, h - .05, 1], [.11, h - .03, .92]], -a, a, FRONT, { open: true, side: 1, smooth: 60 }); p.box('doorMetal', -a, a, h - .03, h, 0, .12, .006, '-z-x+x', .95); });
add('ex_lime_end', { zh: '黃綠燈帶端蓋，放在燈帶兩端（x 往外 0.05）' }, p => p.box('doorMetal', 0, .05, 0, S.lime[1], 0, .15, .014, '-z'));
add('ex_door_dark', { zh: '深灰色雙開門含框 2.3×2.8', block: [[-1.15, 1.15, 0, .1]] }, p => {
  const [w, h] = S.door, a = w / 2, t = .09, tr = 2.32; p.box('steelBeam', -a, -a + t, 0, h, 0, .1, .014, '-z-y', .75); p.box('steelBeam', a - t, a, 0, h, 0, .1, .014, '-z-y', .75); p.box('steelBeam', -a + t, a - t, h - t, h, 0, .1, .014, '-z-x+x', .75); p.box('steelBeam', -a + t, a - t, tr, tr + .06, 0, .09, .01, '-z-x+x', .7); p.face('darkBronze', -a + t, a - t, 0, h - t, .004, { col: .4 });
  p.box('steelBeam', -a + t + .01, a - t - .01, tr + .07, h - t - .01, .004, .035, .01, '-z', .5); for (let i = 0; i < 5; i++) { const y = mix(tr + .1, h - t - .05, i / 4.4); p.box('darkBronze', -a + t + .06, a - t - .06, y, y + .022, .034, .046, .005, '-z', .7); }
  for (const s of [-1, 1]) { const [x0, x1] = s < 0 ? [-a + t + .006, -.004] : [.004, a - t - .006], hx = s < 0 ? x1 - .1 : x0 + .1; p.box('steelBeam', x0, x1, .012, tr - .008, .004, .05, .01, '-z', .5); p.box('doorMetal', x0 + .03, x1 - .03, .03, .26, .05, .056, .004, '-z', .8); p.box('doorMetal', hx - .022, hx + .022, .95, 1.2, .05, .06, .006, '-z', .9); p.tube('doorMetal', [[hx, 1.1, .055], [hx, 1.1, .1], [hx - s * -.0 + s * .13, 1.1, .1]], .012, 7); for (const y of [.3, 1.2, 2.05]) p.lathe('doorMetal', [[.012, y - .05], [.012, y + .05], [0, y + .052]], 7, [s < 0 ? x0 : x1, 0, .055], 'y'); p.box('steelBeam', hx + s * .2 - .14, hx + s * .2 + .14, tr - .09, tr - .03, .05, .095, .01, '-z', .8); }
});
add('ex_wall_grey', { zh: '灰色退縮牆 4×4.3（門旁那段），可接續' }, p => { p.box('steelBeam', -2, 2, 0, .12, 0, .03, .006, '-z-x+x-y', .5); p.grid('whiteCeil', range(-2, 2, 2), [.12, 4.3], .035, { dir: 'front', gap: .008, r: .006, seam: 'steelBeam', ends: 'bt', col: .72 }); });
const ad = (w, h) => p => { const a = w / 2, t = .06; p.box('doorMetal', -a, -a + t, 0, h, 0, .1, .016, '-z'); p.box('doorMetal', a - t, a, 0, h, 0, .1, .016, '-z'); p.box('doorMetal', -a + t - .01, a - t + .01, 0, t, 0, .096, .012, '-z-x+x'); p.box('doorMetal', -a + t - .01, a - t + .01, h - t, h, 0, .096, .012, '-z-x+x'); p.face('adBlank', -a + t - .005, a - t + .005, t - .005, h - t + .005, .07, { unit: true }); };
add('ex_adframe', { zh: '空白直式燈箱 1.5×2.1，原點在燈箱底邊（建議離地 0.8）', text: { x: [-.69, .69], y: [.06, 2.04], z: .074 } }, ad(1.5, 2.1)); add('ex_adframe_w', { zh: '空白橫式燈箱 2.4×1.5', text: { x: [-1.14, 1.14], y: [.06, 1.44], z: .074 } }, ad(2.4, 1.5));
add('ex_column_round', { zh: '銀色圓柱 直徑 0.9、高 4.3，中間一圈空白燈箱和藍帶', block: [[-.45, .45, -.45, .45]] }, p => { p.lathe('steelBeam', [[.44, 0, .5], [.44, .12, .55]], 28); p.lathe('doorMetal', [[.45, .12, .9], [.45, 1.1, 1], [.462, 1.112, 1], [.462, 1.15, 1], [.452, 1.16, .9]], 28); p.lathe('stationBand', [[.455, 1.16], [.455, 1.5]], 28); p.lathe('whiteGloss', [[.455, 1.5], [.455, 2.7]], 28); p.lathe('doorMetal', [[.452, 2.7, .9], [.462, 2.71, 1], [.462, 2.75, 1], [.45, 2.762, 1], [.45, 4.3, 1]], 28); });

/* ───────── 收邊件 ───────── */
const H = S.lane.h; add('ex_corner_out', { zh: '外轉角收邊，高 4.3。原點在兩面牆的交角，牆在 -x 側（面向 +z）和 -z 側（面向 +x）' }, p => { const e = .05, l = .11, r = .035, q = range(0, Math.PI / 2, 4), pts = [[-l, e - .012, .85], [-l + .008, e, 1], ...q.map(t => [e - r + r * Math.sin(t), e - r + r * Math.cos(t), 1]), [e, -l + .008, 1], [e - .012, -l, .85]]; p.extrude('doorMetal', pts, 0, H, (u, v, y) => [u, y, v], { open: true, side: -1 }); });
add('ex_corner_in', { zh: '內轉角收邊，高 4.3。原點在兩面牆的交角，牆面向 +z（在 -x 側）和 -x（在 +z 側）' }, p => { const a = .1, e = .04; p.extrude('doorMetal', [[-a, e, .8], [-a + .008, e + .01, .95], [-a + .02, e + .012, .95], ...range(0, 1, 4).map(t => { const g = t * Math.PI / 2; return [-e - .012 - .05 + .05 * Math.sin(g), e + .012 + .05 - .05 * Math.cos(g), .95]; }), [-e - .012, a - .02, .95], [-e - .01, a - .008, .95], [-e, a, .8]], 0, H, (u, v, y) => [u, y, v], { open: true, side: -1 }); });
add('ex_end_cap', { zh: '牆端收邊柱 0.16 寬、高 4.3，x -0.08～0.08，蓋住兩種牆的交界' }, p => p.box('doorMetal', -.08, .08, 0, H, 0, .16, .018, '-z-y+y'));
add('ex_ceil_edge', { zh: '牆和天花交界的收邊條 4 公尺，可接續。原點在牆面和天花的交線' }, p => p.extrude('whiteGloss', [[0, -.1, .75], [.05, -.1, .8], [.06, -.09, .95], [.06, -.07, .9], [.09, -.05, .95], [.11, -.05, 1], [.12, -.04, 1], [.12, 0, .85]], -2, 2, FRONT, { open: true, side: 1, smooth: 40 }));
add('ex_skirt', { zh: '深灰踢腳 4 公尺，可接續' }, p => p.box('steelBeam', -2, 2, 0, .12, 0, .05, .008, '-z-x+x-y', .5));

/* ───────── 寫檔 ───────── */
/** 示範擺法（區域座標 [節點, x, z, 轉角, y]）：檢視頁 kit_exit_view.html 用的就是這份，格局可以照抄 */
const SETS = {
  exit: [['ex_portal_top', 0, 0], ['ex_emblem', -3.35, S.face + .102, 0, 4.34], ['ex_portal_side', 0, 0], ['ex_pillar_white', 0, 0], ['ex_shutter_up', 0, 0], ['ex_column_granite', 0, 0], ['ex_canopy', 0, 0], ['ex_megaphone', -1.9, .15, -24, 3.03], ['ex_cctv', -4.95, .4, 0, 3.5],
    ['ex_ceil_silver', 0, -5.4, 0, 4.4], ['ex_column_gold', -3.6, -5.6], ['ex_column_gold', 3.6, -5.6], ['ex_lobby_back', 0, -9.9], ['ex_panel_white', -4, -3, 90], ['ex_panel_white', 4, -3, 270], ['ex_panel_spark', -4, -7.6, 90], ['ex_panel_spark', 4, -7.6, 270]],
};
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rq = createRequire(pathToFileURL(path.join(LIB, 'tools/pack.mjs'))), im = n => import(pathToFileURL(rq.resolve(n))), { NodeIO, Document } = await im('@gltf-transform/core'), { ALL_EXTENSIONS, KHRDracoMeshCompression } = await im('@gltf-transform/extensions'), draco = rq('draco3dgltf');
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.encoder': await draco.createEncoderModule() }), doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('kit-exit'), M = {}, nodes = {}, r3 = v => +v.toFixed(3);
  doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({ quantizePosition: 14, quantizeNormal: 9, quantizeColor: 8, quantizeTexcoord: 12 });
  for (const p of L) {
    const mesh = doc.createMesh('geo-' + p.name); for (const [m, g] of p.m) { const a = (t, x) => doc.createAccessor().setType(t).setArray(x).setBuffer(buf); mesh.addPrimitive(doc.createPrimitive().setAttribute('POSITION', a('VEC3', Float32Array.from(g.P))).setAttribute('NORMAL', a('VEC3', Float32Array.from(g.N))).setAttribute('TEXCOORD_0', a('VEC2', Float32Array.from(g.U, (v, i) => i % 2 ? 1 - v : v))).setAttribute('COLOR_0', a('VEC3', Uint8Array.from(g.C, v => Math.round(Math.min(1, v) * 255))).setNormalized(true)).setIndices(a('SCALAR', g.P.length / 3 < 65535 ? Uint16Array.from(g.I) : Uint32Array.from(g.I))).setMaterial(M[m] ??= doc.createMaterial(m))); }
    scene.addChild(doc.createNode(p.name).setMesh(mesh)); const [lo, hi] = p.bounds(), bad = [...p.m.values()].some(g => g.P.some(v => !isFinite(v)) || g.N.some(v => !isFinite(v))); if (bad) throw Error(p.name + ' 有壞掉的數字');
    const { zh, block, ...o } = p.info; nodes[p.name] = { zh, size: hi.map((v, i) => r3(v - lo[i])), min: lo.map(r3), max: hi.map(r3), tris: p.tris(), mats: [...p.m.keys()], block: block || false, ...o };
  }
  const f = OUT + '/kit-exit.glb'; await io.write(f, doc); const b = fs.readFileSync(f), total = L.reduce((a, p) => a + p.tris(), 0);
  fs.writeFileSync(OUT + '/kit-exit.json', JSON.stringify({ v: crypto.createHash('md5').update(b).digest('hex').slice(0, 8), kb: Math.round(b.length / 1024), tris: total, note: '單位公尺。block 是擋路的長方形 [x0,x1,z0,z1]（節點自己的座標）；fade 擋鏡頭時可變透明；roof 是天花；text 是可以貼字的平面。貼圖座標照 glTF 慣例存成 1 - v（v 往上），單位是公尺，adBlank 和 screenGrad 是 0～1。', sets: SETS, nodes }, null, 1));
  for (const p of L) console.log(p.name.padEnd(20), String(p.tris()).padStart(5), nodes[p.name].size.join('×')); console.log('節點', L.length, '三角形', total, 'KB', Math.round(b.length / 1024));
}
