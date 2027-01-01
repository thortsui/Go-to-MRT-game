// 整站的配置表：打包程式（tools/build_pack.mjs）和瀏覽器共用同一份。單位公尺。
// 座標：x 向右、z 向下（畫面上方是 -z）、y 向上。每區用自己的區域座標，origin 是它在世界裡的位置。
// 每區的形狀是幾個互相重疊的長方形（rects）合起來；外圍的牆、碰撞、人流和鏡頭範圍都從這裡算出來。
// 格局照真實俯視圖的形狀和轉彎，長度等比例縮小；依據和推測見 工作日誌/2027-01-01_三號出口.md。
// items 每一筆：[模型 id, x, z, 轉幾度, y, 狀態]；panels 每一筆：[種類, x, z, 轉幾度, 寬, 高]。轉法：正面朝下 0、朝右 90、朝上 180、朝左 270。
// 玩家動線由上往下：D 騎樓走廊和 3 號出口（地面，出生）→ C 地下店面通道 → B 穿堂層 → A 月台 → 上車。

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
const LINK = [[0, -1, 0, 0], [40, 1, 8, 28], [30, -1, 0, 0]], N = [0]; LINK.forEach(([, , lo, hi], i) => N.push(N[i] + lo - step(RISES[i]) - hi));

const T = 'mod_train_', S = 'mod_town_shop_', row = (n, x0 = 2) => Array.from({ length: n }, (_, i) => x0 + i * 4);
/** 月台往中間縮幾公尺：原本的模組給 12 公尺寬的月台用，縮 3.5 後月台門之間剩 5 公尺 */
export const PF = 3.5;
/** 閘門停用的通道：[z 起, z 迄]。兩組共 8 道，停用 2 道，剩 6 道 */
export const SHUT = [2.16, 3.96];
/** 閘門的 x、往下走時的方向（-1 是往左）；詢問亭 [x0,x1,z0,z1] */
export const GATES = { x: 30, dir: -1 }, BOOTH = [29, 31, 4.05, 5.5];
/** 穿堂中央的挑空（看得到下面）和旁邊的電梯；月台中央往上的手扶梯座 */
export const VOID = [9, 24.4, -2.4, 2.4], LIFT = [24.4, 26.2, -.95, .95], STAIR = [19.6, 25.6, -.8, .8];
/** 起點這一層：FACE 是 3 號出口立面的 x，LINTEL 是走廊入口門楣的 z；柱子 [x, z, 半寬, 半深]：門口白色包柱、站內金黃方柱 */
export const FACE = 39, LINTEL = 16.5, COLS = [[39, -2.2, .25, .5], [33.4, -3.6, .4, .4], [33.4, 3.6, .4, .4]];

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
    ['mod_school_wc_front_m', 40, 2.2, 270], ['mod_school_wc_front_w', 40, -2.2, 270], [T + 'tk_window', 37.6, -5.5, 0], ['machine_ticket_kiosk', 33, -5.05, 0], ['machine_ticket_kiosk', 34.2, -5.05, 0],
    [T + 'wl_locker', 34.5, 8.6, 90], [T + 'wl_map', 37.25, 11.5, 180], ['machine_vend_snack', 4, 4.95, 180], ['machine_vend_coffee', 5.1, 4.95, 180], ['st_recycle_bins', 6.9, 5.1, 180], ['flower_pot_fiddleleaf', .7, -4.9, 0], ['flower_pot_fiddleleaf', .7, 4.9, 0]];
}
function street() { return [['state_street_vending_new', 33.55, 20, 90], ['machine_vend_coffee', 33.55, 21.4, 90], ['st_recycle_bins', 36.5, -3.1, 0]]; }
function hall() { return [...[34, 42, 50].map(x => ['road_city_busbay', x, -15, 0]), ['ve_bus', 43, -15, 90], ['office2_umbrella_bagger', 30.5, 2.7, 90]]; }

// start：[x, z, 視角]；視角 0 看上、90 看左、-90 看右、180 看下
// legs：往下走的人在哪一段往哪個方向走、可以散多寬。[x0,x1,z0,z1, 軸（x 或 z）, 方向, 中線]
export const ZONES = [
  { key: 'A', name: '月台層', h: 4.5, rects: [[0, 48, -2.5, 2.5]], open: true, items: platform(), panels: [], start: [2, 0, -90], legs: [] },
  // B 穿堂：3 號出口的通道從長邊的一端接進來，往前走、左轉過閘門，再繞過中央挑空
  { key: 'B', name: '穿堂層', h: 4.3, rects: [[0, 40, -5.5, 5.5], [34.5, 40, -5.5, 11.5]], items: concourse(), start: [38, 8, 90],
    legs: [[34.5, 40, 3.8, 6.2, 'z', -1, 37.2], [8.6, 27, -5.5, -2.4, 'x', -1, -4], [8.6, 27, 2.4, 5.5, 'x', -1, 4], [2.6, 8.6, -5.5, 5.5, 'x', -1, 0]],
    panels: [['adFrame', 4, -5.5, 0, 3.2, 2.1], ['door', 8, -5.5, 0, 1.8, 2.3], ['adFrame', 12, -5.5, 0, 3.2, 2.1], ['pattern', 16.4, -5.5, 0, 3.2, 2.1], ['adFrame', 20.8, -5.5, 0, 3.2, 2.1], ['adFrame', 25.2, -5.5, 0, 3.2, 2.1],
      ['adFrame', 10.5, 5.5, 180, 3.2, 2.1], ['pattern', 14.8, 5.5, 180, 3.2, 2.1], ['adFrame', 19, 5.5, 180, 3.2, 2.1], ['door', 22.6, 5.5, 180, 1.8, 2.3], ['adFrame', 26, 5.5, 180, 3.2, 2.1]] },
  // C 地下店面通道：手扶梯下來的小廳（亮面金黃天花）右轉，往前穿過兩側拉下鐵捲門的店面
  { key: 'C', name: '地下店面通道', h: 4.3, rects: [[30, 40, -3.5, 3.5], [33, 40, -3.5, 30.8]], items: street(), start: [32, 0, -90],
    legs: [[33, 40, 3.5, 24.5, 'z', 1, 36.5]],
    panels: [['adFrame', 40, -.9, 270, 3.2, 2.1], ['pattern', 31.5, 3.5, 180, 2, 2.1], ['doorDark', 33, 5, 90, 1.3, 2.3], ['adFrame', 33, 7.4, 90, 2, 2.3], ['shutter', 33, 11, 90, 4.4, 3.1, { band: '#c9539a' }], ['shutter', 33, 15.8, 90, 4.4, 3.1, { band: '#eceae4', line: '#4f8f78' }], ['adFrame', 33, 24.8, 90, 3.2, 2.1], ['door', 33, 28.4, 90, 1.8, 2.3],
      ['shutter', 40, 5.2, 270, 5, 3.1, { band: '#8c3328' }], ['adFrame', 40, 10, 270, 2.4, 2.1], ['shutter', 40, 14.6, 270, 4.8, 3.1, { band: '#e6dccb', line: '#a83a3a' }], ['door', 40, 19, 270, 1.8, 2.3], ['adFrame', 40, 22.4, 270, 3.2, 2.1], ['pattern', 36.5, 30.8, 180, 3.2, 2.1]] },
  // D 地面：騎樓走廊往前走出來，左手邊就是 3 號出口
  { key: 'D', name: '3 號出口', h: 4.4, rects: [[30, 39, -4, 4], [39, 47.5, -5.5, 6], [41, 47.5, -5.5, 24]], cam: [[30.3, 39.5, -3.7, 3.7], [38.9, 47.6, -5.8, 5.9], [41.3, 47.2, -5.8, 23.7]], open: true, items: hall(), start: [44.2, 18.4, 0],
    legs: [[41, 47.5, 5.5, 21, 'z', -1, 44.25], [32.6, 41.5, -4, 4, 'x', -1, 0]], panels: [] },
].map((z, i) => ({ ...z, x0: Math.min(...z.rects.map(r => r[0])), x1: Math.max(...z.rects.map(r => r[1])), z0: Math.min(...z.rects.map(r => r[2])), z1: Math.max(...z.rects.map(r => r[3])), origin: [0, Y[i], N[i]] }));
// 手扶梯井：接在門的外側，從下層門往上（-z）到上層門
export const WELLS = LINK.map(([x, side, lo, hi], i) => { const run = RISES[i] * SLOPE, len = step(RISES[i]) - LOBBY; return { low: i, high: i + 1, x, side, y: Y[i], z: N[i] + lo, zLow: lo, zHigh: hi, rise: RISES[i], run, flat: (len - run) / 2, len }; });
/** 出生位置（D 的區域座標）：第 k 位玩家 */
export const SPAWN = k => [42.5 + (k % 4) * 1.2, 18.2 + (k >> 2) * 1.2];
/** 起跑要留空的範圍 [x0,x1,z0,z1] 和後方人潮進場的線（z 大於這裡），都是 D 的區域座標 */
export const START = [41, 47.5, 16.8, 20.8], BACK = 21.4;
/** 補人的位置 [x, z, 區, 可選的最短距離]，z 是那一區的區域座標 */
export const SPARE = [[2, 0], [2, 0], [36.5, 1], [36, 2]]; // 各區（A B C D）一定站得到的點
export const SPOTS = [[36.5, 2, 2, 20], [36.5, 8, 2, 14], [36.5, 15, 2, 14], [36.5, 22, 2, 14], [44.2, 22.2, 3], [45, -3, 3, 14], [36, 2, 3, 20], [37.2, 9.5, 1, 14], [37, -3, 1, 14], [18, -4, 1, 20], [18, 4, 1, 20], [46, 0, 0, 20], [34, -1.6, 0, 20]];
