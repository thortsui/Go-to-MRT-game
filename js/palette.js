// 路人的配色：上衣、內搭、下身、帽子、包包、頭髮分開換色。
// 模型只存明暗和「這個點是哪個部位」，顏色在顯示卡上依每個人的號碼查表，不增加繪製次數。
// 顏色只由「第幾個人」和「哪一款」算出來，所以連線時每台看到的都一樣，也不用多傳資料。
// 顏色避開四套玩家服裝（灰白上衣配格紋圍巾、黑外套、橘色、淺藍丹寧），tests/palette.mjs 會檢查。
import { Color } from 'three';
export const TOP = { 淺藍: '#9caade', 霧藍: '#8497b5', 灰藍: '#566f93', 暗藍: '#34487a', 藏青: '#252f4d', 薄荷: '#a2d4bd', 淡綠: '#b9cf9b', 鼠尾草: '#8aa183', 墨綠: '#2c4a3b', 橄欖: '#686a42', 鵝黃: '#ecd996', 芥末: '#b3964f', 奶油: '#e8d3ab', 燕麥: '#c6b596', 卡其: '#a8916b', 駝色: '#96714b', 可可: '#64483a', 淡粉: '#e8bcc0', 乾燥玫瑰: '#b57f88', 酒紅: '#6d2b39', 磚褐: '#84503f', 淡紫: '#c8b3dd', 薰衣草灰: '#9c86b2', 茄紫: '#4e3a5a', 淺灰: '#aeadac', 中灰: '#7f838a', 炭灰: '#4b5058', 藍綠灰: '#5d8585', 深青: '#285059' };
export const INNER = { 米白: '#dcd3c0', 奶油: '#e0cca4', 淺灰: '#b4b6ba', 深灰: '#55585e', 藏青: '#2e3850', 淡粉: '#dcb8b8', 霧藍: '#93a5bd', 鼠尾草: '#93a68e' };
export const BOTTOM = { 深丹寧: '#2c3b58', 中丹寧: '#4a6285', 黑灰: '#393a42', 炭灰: '#50525a', 中灰: '#767982', 卡其: '#a58d68', 深棕: '#4b392e', 橄欖: '#55573b', 米色: '#c9b894', 藏青: '#242c42', 酒棕: '#58373b' };
export const HAT = { 藏青: '#2b3655', 酒紅: '#75303e', 墨綠: '#33513f', 駝色: '#a07b52', 炭灰: '#4d5058', 奶油: '#dccaa6', 霧藍: '#8598b6', 乾燥玫瑰: '#b27f87', 鼠尾草: '#879d80', 芥末: '#b0934f' };
export const BAG = { 深棕: '#523a2b', 駝色: '#97714b', 黑灰: '#3b3c43', 藏青: '#2d3853', 墨綠: '#385343', 米色: '#c8b797', 酒紅: '#6a2f3b', 灰: '#7f828a' };
export const HAIR = { 黑: '#211d1e', 黑褐: '#33251f', 深褐: '#4a3225', 棕: '#6a4630', 淺棕: '#86603f', 深灰: '#5c5b5e', 花白: '#8d8b8c' };
const LIST = [TOP, INNER, BOTTOM, HAT, BAG, HAIR].map(o => Object.values(o)), AT = LIST.map((_, k) => LIST.slice(0, k).reduce((s, l) => s + l.length, 0)), N = LIST.flat().length;
const names = LIST.map((_, k) => Object.keys([TOP, INNER, BOTTOM, HAT, BAG, HAIR][k])), no = (k, ...n) => n.map(v => names[k].indexOf(v));
const DARK = new Set(no(0, '炭灰', '藏青', '茄紫')), BLACK = new Set(no(2, '黑灰', '炭灰', '藏青')), PALE = new Set(no(0, '淺灰', '奶油', '燕麥')), SAND = no(2, '米色')[0], KHAKI = no(2, '卡其')[0], DENIM = no(2, '深丹寧')[0], BLUE = new Set(no(0, '淺藍', '霧藍')), MID = no(2, '中丹寧')[0];
const OLD = no(5, '深灰', '花白'), SUIT = { 1: 1, 10: 1 }, FULL = new Set([3, 6]), HALF = new Set([7, 9]), YOUNG = new Set([3, 4, 5, 6, 8, 11]); // 西裝款、一定戴帽子的款、一半人戴帽子的款、年輕人（不會有白髮）
/** 整數雜湊，0～1；同一個號碼每台電腦算出來都一樣 */
const hash = (i, s) => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(s + 1, 0x85ebca6b); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
/** 第 i 個人、第 k 款的穿著（各部位的顏色編號）。上衣 29 種、下身 11 種互質，連號的 319 人上下身組合全部不同 */
export function outfit(i, k) {
  const top = (i * 12 + 5) % 29, r = Math.floor(i / 319); let bottom = (i * 4 + r * 3) % 11, inner = hash(i, 1) * 8 | 0, hair = hash(i, 4); const bag = hash(i, 3) * 8 | 0, hat = hash(i, 2) * 10 | 0;
  if (DARK.has(top) && BLACK.has(bottom)) bottom = i & 1 ? KHAKI : MID; // 不出現整套黑（像黑外套那套）
  if (PALE.has(top) && bottom === SAND) bottom = DENIM; // 不出現整套灰白（像圍巾那套）
  if (BLUE.has(top) && bottom === MID) bottom = KHAKI; // 不出現整套淺藍（像丹寧那套）
  if (SUIT[k] && !DARK.has(top) && hash(i, 7) < .45) bottom = 15; // 西裝：上下同色
  if (DARK.has(top) && inner < 3) inner = 5 + inner % 3; // 深色外套不配白色內搭
  hair = k === 10 ? OLD[hash(i, 4) < .6 ? 0 : 1] : YOUNG.has(k) ? [0, 1, 1, 2, 2, 3, 4][hair * 7 | 0] : hair < .3 ? 0 : hair < .56 ? 1 : hair < .76 ? 2 : hair < .88 ? 3 : hair < .94 ? 4 : 5;
  return { top, inner, bottom, hat, bag, hair, on: FULL.has(k) || HALF.has(k) && hash(i, 5) < .5, skin: k === 1 || k === 7 ? hash(i, 6) * .35 : hash(i, 6) ** 1.6 * .8 };
}
/** 壓成三個數字，借用原本每人一份的顏色欄位送進顯示卡 */
export function wear(i, k, out, o) { const c = outfit(i, k); out[o] = c.top + c.inner * 32 + c.bottom * 256 + 1; out[o + 1] = c.hat + c.bag * 16 + c.hair * 128 + (c.on ? 1024 : 0); out[o + 2] = c.skin; }
/** 身高 0.92～1.08、身寬 0.95～1.05 */
export const build = i => [.92 + hash(i, 8) * .16, .95 + hash(i, 9) * .1];
const uP = { value: LIST.flat().map((c, i) => { const o = new Color(c), h = {}; if (i < AT[5]) { o.getHSL(h); o.setHSL(h.h, h.s * (h.l < .4 ? .68 : .8), h.l < .4 ? h.l * .86 + .055 : h.l); } return o; }) };
/** 接到人物材質上；玩家的部位都是 0，不受影響 */
export function dye(s) {
  s.uniforms.uP = uP;
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uP[${N}]; bool gOff = false;`).replace('vec3 transformed = gP;', 'vec3 transformed = gOff ? vec3(0., 1., 0.) : gP; // 沒戴的帽子、被帽子壓住的髮束：收成一個點').replace('#include <color_vertex>', `
#ifdef USE_INSTANCING_COLOR
  vColor = color; int part = int(aL.z + .5);
  if (part > 0) { int a = int(instanceColor.x + .5) - 1, b = int(instanceColor.y + .5); bool on = b >= 1024;
    if (part == 7) vColor *= mix(vec3(1.), vec3(.84, .74, .66), instanceColor.z);
    else vColor *= 2. * uP[part == 1 ? a % 32 : part == 2 ? ${AT[1]} + a / 32 % 8 : part == 3 ? (a / 256 == 15 ? a % 32 : ${AT[2]} + a / 256) : part == 4 ? ${AT[3]} + b % 16 : part == 5 ? ${AT[4]} + b / 16 % 8 : ${AT[5]} + b / 128 % 8];
    gOff = part == 4 && !on || part == 8 && on; }
#else
#include <color_vertex>
#endif`);
}
