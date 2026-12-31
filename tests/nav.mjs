// 地圖檢查：從出生點走得到車廂、不會漏到地圖外
import fs from 'fs'; import { Nav } from '../js/nav.js'; import { areaOf, heightAt, CARS, GATE } from '../js/space.js'; import { ZONES } from '../js/layout.js';
const meta = JSON.parse(fs.readFileSync(new URL('../assets/meta.json', import.meta.url))), t = performance.now(), N = new Nav(meta.box); console.log('建圖毫秒', Math.round(performance.now() - t));
const bb = {}; for (let c = 0; c < N.free.length; c++) if (N.free[c]) { const x = -12 + (c % 584 + .5) * .125, z = -63 + (Math.floor(c / 584) + .5) * .125, a = areaOf(x, z), b = bb[a] ??= [9e9, -9e9, 9e9, -9e9, 0]; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); b[4]++; }
for (const a in bb) console.log('區', 'ABCD123'[a], bb[a].slice(0, 4).map(v => v.toFixed(1)).join(), '可走', Math.round(bb[a][4] / 64), 'm²');
const s = N.down.L[N.cell(23, ZONES[3].origin[2])], u = N.up.L[N.cell(20, 0)]; console.log('出生點到車廂', s.toFixed(1), '公尺；月台到街上', u.toFixed(1), '車門', CARS.join(), '閘門', GATE.z.map(z => N.down.L[N.cell(20, z)].toFixed(0)).join());
if (!(s > 100 && s < 260) || !(u > 100)) { console.log('失敗'); process.exit(1); } console.log('通過');
