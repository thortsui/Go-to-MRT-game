// 整站的配置表：打包程式（tools/build_pack.mjs）和瀏覽器共用同一份。單位公尺。
// 座標：x 向右、z 向下（畫面上方是 -z）、y 向上。每區用自己的區域座標，origin 是它在世界裡的位置。
// 每區的形狀是幾個互相重疊的長方形（rects）合起來；外圍的牆、碰撞、人流和鏡頭範圍都從這裡算出來。
// 格局照真實俯視圖的形狀和轉彎，長度等比例縮小；依據和推測見 工作日誌/2027-01-01_照實格局.md。
// items 每一筆：[模型 id, x, z, 轉幾度, y, 狀態]；panels 每一筆：[種類, x, z, 轉幾度, 寬, 高]。轉法：正面朝下 0、朝右 90、朝上 180、朝左 270。
// 玩家動線由上往下：D 出口廊道（地面，出生）→ C 地下商店街和連通道 → B 穿堂層 → A 月台 → 上車。

/** 可調：三段手扶梯各下降幾公尺，順序是 A-B、B-C、C-D。改完重新整理網頁即可，不必重新打包 */
export const RISES = [5, 5, 5];
/** 可調：手扶梯速度（公尺/秒，沿斜面） */
export const ESC_SPEED = .75;
const SLOPE = 1.75; // 水平長 ÷ 高，約 29.7 度
/** 手扶梯井和小廳的天花高度：要比鏡頭（離地約 3.9 公尺）高 */
export const CEIL = 4.3;
export const LOBBY = 6; // 門中心線到手扶梯口 3 公尺，兩端合計 6
const step = r => Math.ceil(r * SLOPE + LOBBY + 1.5), Y = [0]; RISES.forEach((r, i) => Y.push(Y[i] + r));
/** 每段手扶梯井：[門的 x, 在門的哪一側（1 右、-1 左）, 下層門在下層區域座標的 z, 上層門在上層區域座標的 z] */
const LINK = [[0, -1, 0, 0], [40, 1, -10.4, 10], [2, -1, 0, 0]], N = [0]; LINK.forEach(([, , lo, hi], i) => N.push(N[i] + lo - step(RISES[i]) - hi));

const T = 'mod_train_', S = 'mod_town_shop_', row = (n, x0 = 2) => Array.from({ length: n }, (_, i) => x0 + i * 4);
/** 月台往中間縮幾公尺：原本的模組給 12 公尺寬的月台用，縮 3.5 後月台門之間剩 5 公尺 */
export const PF = 3.5;
/** 閘門停用的通道：[z 起, z 迄]。兩組共 8 道，停用 2 道，剩 6 道 */
export const SHUT = [2.16, 3.96];
/** 閘門的 x、往下走時的方向（-1 是往左）；詢問亭 [x0,x1,z0,z1] */
export const GATES = { x: 30, dir: -1 }, BOOTH = [29, 31, 4.05, 5.5];
/** 穿堂中央的挑空（看得到下面）和旁邊的電梯；月台中央往上的手扶梯座 */
export const VOID = [9, 24.4, -2.4, 2.4], LIFT = [24.4, 26.2, -.95, .95], STAIR = [19.6, 25.6, -.8, .8];
/** 出口廊道的圓柱 [x, z] */
export const COL_R = .22; // 圓柱半徑：細一點，轉彎時才不會擋住玩家
export const COLS = [[9, -2.7], [9, 2.7], [15.2, 2.9]];

function platform() {
  const L = [], Z = 8 - PF, M = x => 48 - x; // 從左端下來，列車停在下側；車頭在左邊
  for (const x of row(12)) for (const [s, r] of [[1, 0], [-1, 180]]) L.push([T + 'pf_edge', x, (5 - PF) * s, r], [T + 'pf_psd', x, (5 - PF) * s, r, 0, s > 0 && x > 8 && x !== 26 ? 'open' : ''], ...(s < 0 ? [[T + 'tr_slab', x, (8 - PF) * s, r], [T + 'tn_wall', x, (10 - PF) * s, 180 - r]] : [])); // 下側被列車擋住，軌道和側牆用簡單外殼
  // 兩節車廂。車門中心對準月台門（x = 4k+2）
  for (const x of [3, 7, 11, 15, 19, 25, 29, 33, 37]) L.push([T + (x % 8 === 3 ? 'ca_bogie' : 'ca_floor'), M(x), Z, 0], [T + 'ca_roof', M(x), Z, 0]);
  for (const x of [2, 6, 10, 14, 18, 26, 30, 34, 38]) L.push([T + 'ca_door', M(x), Z, 0, 0, 'open'], [T + 'ca_win', M(x), Z, 180]);
  for (const x of [4, 8, 12, 16, 20, 24, 28, 32, 36]) L.push([T + (x === 16 || x === 28 ? 'ca_pri' : 'ca_win'), M(x), Z, 0], [T + 'ca_win', M(x), Z, 180]);
  L.push([T + 'ca_end', M(21), Z, 180], [T + 'ca_end', M(23), Z, 0], [T + 'ca_end', M(1), Z, 0], [T + 'ca_cab', M(41), Z, 180]);
  L.push(['machine_vend_snack', 47.4, -1.6, 270], ['st_recycle_bins', 47.6, 1.1, 270]); // 只放在最遠端，不擋動線
  return L;
}
function concourse() {
  return [...[-2, 2].map(z => [T + 'gt_flap', 30, z, 90, 0, 'gate']), [T + 'gt_rail', 30, -5, 90],
    ['mod_school_wc_front_m', 40, 2.2, 270], ['mod_school_wc_front_w', 40, -2.2, 270], [T + 'tk_window', 37.6, 5.5, 180], ['machine_ticket_kiosk', 33, 5.05, 180], ['machine_ticket_kiosk', 34.2, 5.05, 180],
    [T + 'wl_locker', 34.5, -9.4, 90], [T + 'wl_map', 37.4, -12.9, 0], ['machine_vend_snack', 4, 4.95, 180], ['machine_vend_coffee', 5.1, 4.95, 180], ['st_recycle_bins', 6.9, 5.1, 180], ['flower_pot_fiddleleaf', .7, -4.9, 0], ['flower_pot_fiddleleaf', .7, 4.9, 0]];
}
/** 小店 [店, x, 上下側]：店面後退在走道外 */
const SHOPS = [['bakery', 7, -1], ['cafe', 15, -1], ['drink', 23, -1], ['noodle', 6, 1], ['grocery', 14, 1], ['fruit', 22, 1]];
function street() { return [...SHOPS.map(([id, x, s]) => [S + id, x, 4.5 * s, s > 0 ? 180 : 0, -.5]), ['state_street_vending_new', 27.5, 11.7, 90], ['machine_vend_coffee', 27.55, 10.5, 90], ['st_recycle_bins', 30.6, -2.1, 0]]; }
function hall() { return [...[2, 10, 18, 26].map(x => ['road_city_busbay', x, -14, 0]), ['ve_bus', 8, -14, 90], ['ve_bus', 20, -14, 90], ['office2_umbrella_bagger', 2.5, 3.3, 90], ['office_city_bin_frog', 20.3, -3.3, 0]]; }

// start：[x, z, 視角]；視角 0 看上、90 看左、-90 看右、180 看下
// legs：往下走的人在哪一段往哪個方向走、可以散多寬。[x0,x1,z0,z1, 軸（x 或 z）, 方向, 中線]
export const ZONES = [
  { key: 'A', name: '月台層', h: 4.5, rects: [[0, 48, -2.5, 2.5]], open: true, items: platform(), panels: [], start: [2, 0, -90], legs: [] },
  { key: 'B', name: '穿堂層', h: 4.3, rects: [[0, 40, -5.5, 5.5], [34.5, 40, -12.9, 5.5]], items: concourse(), start: [38, -10.4, 90],
    legs: [[34.5, 40, -8.2, -5, 'z', 1, 37.2], [8.6, 27, -5.5, -2.4, 'x', -1, -4], [8.6, 27, 2.4, 5.5, 'x', -1, 4], [2.6, 8.6, -5.5, 5.5, 'x', -1, 0]],
    panels: [['adFrame', 4, -5.5, 0, 3.2, 2.1], ['door', 8, -5.5, 0, 1.8, 2.3], ['adFrame', 12, -5.5, 0, 3.2, 2.1], ['pattern', 16.4, -5.5, 0, 3.2, 2.1], ['adFrame', 20.8, -5.5, 0, 3.2, 2.1], ['adFrame', 25.2, -5.5, 0, 3.2, 2.1], ['door', 32.4, -5.5, 0, 1.8, 2.3],
      ['adFrame', 10.5, 5.5, 180, 3.2, 2.1], ['pattern', 14.8, 5.5, 180, 3.2, 2.1], ['adFrame', 19, 5.5, 180, 3.2, 2.1], ['door', 22.6, 5.5, 180, 1.8, 2.3], ['adFrame', 26, 5.5, 180, 3.2, 2.1], ['door', 34.5, -6.2, 90, 1.1, 2.3]] },
  { key: 'C', name: '地下商店街', h: 4.3, rects: [[2, 32, -2.5, 2.5], [27, 32, -2.5, 12.5], [27, 40, 7.5, 12.5]], items: street(), start: [4, 0, -90],
    legs: [[4.5, 27, -2.5, 2.5, 'x', 1, 0], [27, 32, 2.5, 7.8, 'z', 1, 29.5], [32.4, 37.6, 7.5, 12.5, 'x', 1, 10]],
    panels: [['goldDeepWall', 11, -2.5, 0, 4, 3, { motif: 2 }], ['adFrame', 19, -2.5, 0, 3.2, 2.1], ['doorGlass', 26.6, -2.5, 0, 2, 2.4], ['pattern', 3.4, -2.5, 0, 2, 2.1], ['doorGlass', 10, 2.5, 180, 2, 2.4], ['goldGlassWall', 18, 2.5, 180, 4, 3], ['pattern', 3, 2.5, 180, 2, 2.1], ['pattern', 25.5, 2.5, 180, 2, 2.1],
      ['adFrame', 32, 0, 270, 3.2, 2.1], ['adFrame', 32, 4.4, 270, 3.2, 2.1], ['adFrame', 27, 5.2, 90, 3.2, 2.1], ['door', 27, 8.4, 90, 1.8, 2.3], ['adFrame', 34.4, 7.5, 0, 3.2, 2.1], ['door', 37.6, 7.5, 0, 1.8, 2.3], ['adFrame', 30, 12.5, 180, 3.2, 2.1], ['goldDeepWall', 34.2, 12.5, 180, 4, 3, { motif: 0 }], ['door', 37.6, 12.5, 180, 1.8, 2.3]] },
  { key: 'D', name: '出口廊道', h: 4.4, rects: [[2, 21, -4, 4], [14, 21, -4, 13.8]], cam: [[2.3, 20.7, -3.7, 3.7], [14.3, 20.7, -3.7, 15.2]], open: true, items: hall(), start: [17.5, 9.4, 0],
    legs: [[14, 21, 3, 11, 'z', -1, 17.5], [4.6, 14.6, -4, 4, 'x', -1, 0]],
    panels: [['goldDeepWall', 4, 4, 180, 4, 4, { motif: 0 }], ['doorGlass', 7.2, 4, 180, 2, 2.6], ['goldDeepWall', 10.4, 4, 180, 4, 4, { motif: 1 }], ['goldDeepWall', 12.4, 6.6, 90, 4, 4, { motif: 0 }], ['goldGlassWall', 12.4, 10.8, 90, 4, 4]] },
].map((z, i) => ({ ...z, x0: Math.min(...z.rects.map(r => r[0])), x1: Math.max(...z.rects.map(r => r[1])), z0: Math.min(...z.rects.map(r => r[2])), z1: Math.max(...z.rects.map(r => r[3])), origin: [0, Y[i], N[i]] }));
// 手扶梯井：接在門的外側，從下層門往上（-z）到上層門
export const WELLS = LINK.map(([x, side, lo, hi], i) => { const run = RISES[i] * SLOPE, len = step(RISES[i]) - LOBBY; return { low: i, high: i + 1, x, side, y: Y[i], z: N[i] + lo, zLow: lo, zHigh: hi, rise: RISES[i], run, flat: (len - run) / 2, len }; });
/** 出生位置（D 的區域座標）：第 k 位玩家 */
export const SPAWN = k => [15.7 + (k % 4) * 1.2, 8.8 + (k >> 2) * 1.2];
