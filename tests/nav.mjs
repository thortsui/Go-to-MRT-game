// 地圖檢查：從出生點走得到車廂、不會漏到地圖外
import fs from 'fs'; import { Nav } from '../js/nav.js'; import { areaOf, heightAt, CARS, GATE } from '../js/space.js'; import { ZONES, SPAWN } from '../js/layout.js';
const meta = JSON.parse(fs.readFileSync(new URL('../assets/meta.json', import.meta.url))), t = performance.now(), N = new Nav(meta.box); console.log('建圖毫秒', Math.round(performance.now() - t));
const bb = {}; for (let c = 0; c < N.free.length; c++) if (N.free[c]) { const x = -12 + (c % 512 + .5) * .125, z = -84 + (Math.floor(c / 512) + .5) * .125, a = areaOf(x, z), b = bb[a] ??= [9e9, -9e9, 9e9, -9e9, 0]; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); b[4]++; }
for (const a in bb) console.log('區', 'ABCD123'[a], bb[a].slice(0, 4).map(v => v.toFixed(1)).join(), '可走', Math.round(bb[a][4] / 64), 'm²');
const s = N.down.L[N.cell(SPAWN(1)[0], ZONES[3].origin[2] + SPAWN(1)[1])], u = N.up.L[N.cell(30, 0)]; console.log('出生點到車廂', s.toFixed(1), '公尺；月台到街上', u.toFixed(1), '車門', CARS.join(), '閘門', GATE.z.map(z => N.down.L[N.cell(GATE.x, z)].toFixed(0)).join());
if (!(s > 100 && s < 260) || !(u > 100)) { console.log('失敗'); process.exit(1); } 
// 各區的路長，和每一段走道左右可以走多寬
const D = ZONES[3].origin[2], L = (x, z) => N.down.L[N.cell(x, z)]; console.log('D', (L(SPAWN(1)[0], D + SPAWN(1)[1]) - L(30.4, D)).toFixed(1), 'C', (L(30.5, ZONES[2].origin[2]) - L(39.5, ZONES[2].origin[2] + 28)).toFixed(1), 'B', (L(39.5, ZONES[1].origin[2] + 8) - L(.5, ZONES[1].origin[2])).toFixed(1), 'A', L(.5, 0).toFixed(1));
ZONES.forEach((Z, a) => Z.legs.forEach((g, k) => { const m = g[4] === 'x' ? (g[0] + g[1]) / 2 : (g[2] + g[3]) / 2 + Z.origin[2], s = N.span(a, k, m); console.log('走道', Z.key, k, '寬', (s[1] - s[0]).toFixed(1)); if (s[1] - s[0] < 2) process.exit(1); })); console.log('通過');
