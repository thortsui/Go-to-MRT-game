// 依各區色系改模型的頂點顏色（不動模型檔）：奶油磁磚 → 該區牆色、深綠飾帶 → 該區飾帶、地磚 → 該區石材。
import * as T from 'three';
import { PAL } from './shell.js';
const c = new T.Color(), H = {}, D2 = Math.PI / 180, lum = q => .2126 * q.r + .7152 * q.g + .0722 * q.b;
const WALL = /wl_|tk_window|tn_wall/, FLOOR = /pf_floor|pf_edge/;
/** 合併網格裡哪些點在牆面上（區域座標） */
const onWall = [() => false, (x, z) => Math.abs(z) > 5.85 || x < .14 || x > 39.86, (x, z) => (Math.abs(z) > 2.35 && Math.abs(z) < 2.61) || (z < -2.5 && (x > 12 && x < 12.14 || x < 16 && x > 15.86 || z < -10.36)), x => x > 47.86];
export function retone(geo, id, i) {
  const a = geo.attributes.color, p = geo.attributes.position; if (!a || geo.userData.toned) return; const wall = WALL.test(id), floor = FLOOR.test(id), band = /pf_psd|cp_col|gt_/.test(id); if (id && !wall && !floor && !band) return; geo.userData.toned = true;
  const P = PAL[i], W = new T.Color(P.cream), B = new T.Color(P.teal), F = new T.Color(P.floor), lw = lum(new T.Color('#e1d6c0')), lf = lum(new T.Color('#c4b8a4'));
  for (let k = 0; k < a.count; k++) {
    if (!id && !onWall[i](p.getX(k), p.getZ(k))) continue; if (wall && id.includes('_wl_') && p.getZ(k) > (id.endsWith('tile') ? .3 : .14)) continue;
    c.setRGB(a.getX(k), a.getY(k), a.getZ(k)); const l = lum(c); c.getHSL(H, T.SRGBColorSpace); let t = null, m = 1;
    if (floor) { if (H.s < .45 && H.l > .42 && H.h < .2) { t = F; m = Math.min(1.12, Math.max(.62, l / lf)); } }
    else if (H.h > .4 && H.h < .58 && H.s > .2 && H.l < .5) { t = B; } else if (band) continue;
    else if (H.h > .04 && H.h < .2 && H.s > .03 && H.s < .6 && H.l > .5) { t = W; m = Math.min(1.06, Math.max(.74, .55 + .45 * l / lw)); }
    if (t) a.setXYZ(k, Math.min(1, t.r * m), Math.min(1, t.g * m), Math.min(1, t.b * m));
  } a.needsUpdate = true;
}
/** 被花台取代的小物件：碰撞長方形（區域座標） */
export function ghostHits(Z, box) { return Z.items.filter(t => t[5] === 'ghost' && t[0].startsWith('shop_')).map(([id, x, z, rot]) => { const b = box[id], co = Math.round(Math.cos(rot * D2)), si = Math.round(Math.sin(rot * D2)), P = [[b[0], b[2]], [b[3], b[5]]].map(([u, w]) => [co * u + si * w + x, -si * u + co * w + z]); return [Math.min(P[0][0], P[1][0]), Math.max(P[0][0], P[1][0]), Math.min(P[0][1], P[1][1]), Math.max(P[0][1], P[1][1])]; }); }
