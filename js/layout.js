// 整站的配置表：打包程式（tools/build_pack.mjs）和瀏覽器共用同一份。單位公尺。
// 座標：x 向東、z 向南（北是 -z）、y 向上。每區用自己的區域座標，origin 是它在世界裡的位置。
// 狀態 'ghost'：只留碰撞，不打包也不畫，外觀由 js/plaza.js 的花台和柱子代替。
// 每一筆：[模型 id, x, z, 轉幾度, y, 狀態]。牆的轉法：北 0、西 90、南 180、東 270。
// 玩家動線由上往下：D 出口大廳（地面，出生）→ C 商店街 → B 穿堂層 → A 月台 → 上車。

/** 可調：三段手扶梯各下降幾公尺，順序是 A-B、B-C、C-D。改完重新整理網頁即可，不必重新打包 */
export const RISES = [5, 5, 5];
/** 可調：手扶梯速度（公尺/秒，沿斜面） */
export const ESC_SPEED = .75;
const SLOPE = 1.75; // 水平長 ÷ 高，約 29.7 度
export const LOBBY = 6; // 門中心線到手扶梯口 3 公尺，兩端合計 6
const step = r => Math.ceil(r * SLOPE + LOBBY + 1.5), Y = [0], N = [0];
RISES.forEach((r, i) => { Y.push(Y[i] + r); N.push(N[i] - step(r)); });

const T = 'mod_train_', S = 'mod_town_shop_';
const row = (n, x0 = 2) => Array.from({ length: n }, (_, i) => x0 + i * 4);

/** 月台往中間縮幾公尺：原本的模組給 12 公尺寬的月台用，縮 3.5 後月台門之間剩 5 公尺 */
export const PF = 3.5;
/** 每區端牆的半寬（門在正中間） */
export const HALF = [2.5, 2, 2.5, 2];
/** 閘門停用的通道：[z 起, z 迄]。兩組共 8 道，停用 2 道，剩 6 道 */
export const SHUT = [2.16, 3.96];

function platform() {
  const L = [];
  for (const x of row(12)) for (const [s, r] of [[1, 0], [-1, 180]]) L.push([T + 'pf_edge', x, (5 - PF) * s, r], [T + 'pf_psd', x, (5 - PF) * s, r, 0, s > 0 && x < 40 && x !== 22 ? 'open' : ''], ...(s < 0 ? [[T + 'tr_slab', x, (8 - PF) * s, r], [T + 'tn_wall', x, (10 - PF) * s, 180 - r]] : [])); // 南側被列車擋住，軌道和側牆用簡單外殼
  // 停在南側的列車：兩節車廂，車頭朝東。車門中心對準月台門（x = 4k+2）
  const Z = 8 - PF;
  for (const x of [3, 7, 11, 15, 19, 25, 29, 33, 37]) L.push([T + (x % 8 === 3 ? 'ca_bogie' : 'ca_floor'), x, Z, 0], [T + 'ca_roof', x, Z, 0]);
  for (const x of [2, 6, 10, 14, 18, 26, 30, 34, 38]) L.push([T + 'ca_door', x, Z, 0, 0, 'open'], [T + 'ca_win', x, Z, 180]);
  for (const x of [4, 8, 12, 16, 20, 24, 28, 32, 36]) L.push([T + (x === 16 || x === 28 ? 'ca_pri' : 'ca_win'), x, Z, 0], [T + 'ca_win', x, Z, 180]);
  L.push([T + 'ca_end', 21, Z, 0], [T + 'ca_end', 23, Z, 180], [T + 'ca_end', 1, Z, 180], [T + 'ca_cab', 41, Z, 0]);
  L.push(['machine_vend_snack', .62, -1.6, 90], ['st_recycle_bins', .42, 1.1, 90]); // 只放在最西端，不擋動線
  for (const q of L) q[1] -= 8; // 上面以西端牆 x=0 排，整體往西移 8，東端牆對齊穿堂層的 x=40
  return L;
}

function concourse() {
  const L = [], No = ['wl_ad', 'wl_locker', 'wl_map', 'tk_window', 'wl_tile', 'wl_ad', 'wl_tile', 'wl_map', 'wl_door', 'wl_ad'],
    So = ['wl_tile', 'M', 'W', 'wl_ad', 'wl_tile', 'wl_ad', 'wl_tile', 'wl_ad', 'wl_tile', 'wl_door'];
  row(10).forEach((x, i) => { L.push([T + No[i], x, -6, 0], [So[i] === 'M' ? 'mod_school_wc_front_m' : So[i] === 'W' ? 'mod_school_wc_front_w' : T + So[i], x, 6, 180], [T + 'pf_floor', x, 0, 0]); });
  for (const [x, r] of [[0, 90], [40, 270]]) L.push([T + 'wl_ad', x, -4, r], [T + (x ? 'wl_tile' : 'wl_map'), x, 4, r]);
  for (const z of [-2, 2]) L.push([T + 'gt_flap', 20, z, 90, 0, 'gate']); // 閘門：主動線最窄的地方
  for (const z of [-5, 5]) L.push([T + 'gt_rail', 20, z, 90]);
  for (const x of [8.5, 31]) for (const z of [-4.2, 4.2]) L.push([T + 'cp_col', x, z, 0]);
  L.push(...[16.6, 17.8].map(x => ['machine_ticket_kiosk', x, -5.4, 0]), ['office2_reception', 16.2, 5.1, 180],
    ['machine_vend_snack', 25.2, -5.35, 0], ['machine_vend_coffee', 26.3, -5.35, 0], ['st_recycle_bins', 26, 5.5, 180],
    ...[[33.6, 5.5], [39.4, 5.4]].map(([x, z]) => ['flower_pot_fiddleleaf', x, z, 0]));
  return L;
}

/** 自製外殼的小店：x → [南北側, 店名, 主題] */
export const NICHE = { 22: [-1, '字裡書房', '#35526b'], 18: [1, '轉轉樂園', '#b5533c'], 34: [1, '日日花舖', '#4d7d52'] };
function street() {
  const L = [], No = ['wl_ad', S + 'bakery', S + 'drink', 0, S + 'cafe', 0, S + 'grocery', 'us_shop', 'wl_ad', S + 'noodle', S + 'fruit', 'wl_tile'],
    So = ['wl_map', S + 'barber', 'wl_ad', S + 'tailor', 0, S + 'works', 'wl_tile', S + 'hardware', 0, S + 'closed', 'wl_ad', 'wl_door'];
  const put = (id, x, s) => { if (id) L.push(id.startsWith(S) ? [id, x, 4.5 * s, s > 0 ? 180 : 0, -.5] : [T + id, x, 2.5 * s, s > 0 ? 180 : 0]); };
  row(12).forEach((x, i) => { put(No[i], x, -1); put(So[i], x, 1); L.push([T + 'pf_floor', x, 0, 0]); });
  L.push([T + 'wl_ad', 12, -4.5, 90], [T + 'wl_tile', 12, -8.5, 90], [T + 'wl_tile', 16, -4.5, 270], [T + 'wl_ad', 16, -8.5, 270], [T + 'wl_exit', 14, -10.5, 0],
    ['state_street_vending_new', 15.4, -5.3, 270], ['machine_vend_coffee', 15.35, -6.6, 270]);
  L.push(['shop_book_ladder', 21.4, -5.8, 0], ['shop_book_table', 22.7, -4.4, 0], ['shop_gacha_wall', 16.9, 5.9, 180], ['shop_gacha_wall', 18.6, 5.9, 180], ['sp_claw_machine', 19.4, 4.4, 270], ['sp_claw_machine', 16.6, 4.1, 90],
    ['shop_flower_steps', 33.2, 5.4, 180], ['shop_flower_wrap', 35, 5.7, 180]);
  return L;
}

function hall() {
  const L = [], G = 'mod_airport_', E = [26, 38];
  row(7, 22).forEach(x => { const e = E.includes(x); L.push([G + (e ? 'entry' : 'glass_wall'), x, -6, 180, 0, e ? 'open' : ''], [T + 'pf_floor', x, 0, 0]); });
  for (const [id, x] of [['wl_ad', 34], ['tk_window', 38], ['wl_map', 42], ['wl_door', 46]]) L.push([T + id, x, 6, 180]);
  L.push([T + 'wl_ad', 20, -4, 90], [T + 'wl_glass', 20, 0, 90, 0, 'open'], [T + 'wl_tile', 20, 4, 90], [T + 'wl_tile', 48, -4, 270], [T + 'wl_ad', 48, 4, 270]);
  for (const x of [31, 43]) L.push(['office2_bench_wait', x, -5.2, 0]);
  L.push(['office2_bench_wait', 18, 0, 90], ['machine_ticket_kiosk', 35.4, 5.4, 180],
    ['office2_umbrella_bagger', 28.6, -5.4, 0], ['office2_umbrella_bagger', 40.6, -5.4, 0], ['office_city_bin_frog', 35.2, -5.2, 0], ['st_recycle_bins', 22.4, -5.4, 0],
    ['shop_standee', 32.9, 5.4, 180], ['machine_vend_snack', 44.6, 5.35, 180],
    ['shop_window_moon', 21.6, 6.9, 180], ['shop_window_toys', 30.4, 6.9, 180], ['shop_jewel_case', 26, 8.2, 180], ['shop_bag_display', 24.4, 9.3, 180], ['shop_mannequin_dress', 23.4, 8, 180], ['shop_mannequin_suit', 27.8, 8.8, 180], ['shop_rack_round', 29.2, 9, 0],
    ['flower_pot_monstera', 17.7, 1.6, 0], ...[[47.2, -5.2], [47.3, 5.2]].map(([x, z]) => ['flower_pot_fiddleleaf', x, z, 0]));
  for (const x of [22, 30, 38, 46]) L.push(['road_city_busbay', x, -14, 0]);
  L.push(['ve_bus', 34, -14, 90], ['ve_bus', 45, -14, 90]);
  // 廊道左右露天：牆、玻璃門、百貨和候車室的牆都不畫，只保留原本的碰撞位置（動線和寬度不變）
  for (const q of L) if (/glass_wall|airport_entry|wl_glass|^shop_(window|jewel|bag|mann|rack)/.test(q[0]) || (/wl_|tk_/.test(q[0]) && q[1] < 48)) { q[3] ??= 0; q[4] ??= 0; q[5] = 'ghost'; }
  return L;
}

// start：[x, z, 視角]；視角 0 看北、90 看西、-90 看東、180 看南
export const ZONES = [
  { key: 'A', name: '月台層', x0: -8, x1: 40, z0: -6.5, z1: 6.5, h: 3, origin: [0, Y[0], N[0]], items: platform(), start: [38, 0, 90] },
  { key: 'B', name: '穿堂層', x0: 0, x1: 40, z0: -6, z1: 6, h: 3, origin: [0, Y[1], N[1]], items: concourse(), start: [2, 0, -90] },
  { key: 'C', name: '地下商店街', x0: 0, x1: 48, z0: -2.5, z1: 2.5, h: 3, origin: [0, Y[2], N[2]], items: street(), start: [46, 0, 90] },
  { key: 'D', name: '出口大廳', x0: 20, x1: 48, z0: -6, z1: 6, h: 4, origin: [0, Y[3], N[3]], items: hall(), start: [26, -8.6, 180] },
];
// 手扶梯井：接在 low 區端牆外側（side：1 東、-1 西），往北上到 high 區同一側的端牆
export const WELLS = [[40, 1], [0, -1], [48, 1]].map(([x, side], i) => { const run = RISES[i] * SLOPE, len = N[i] - N[i + 1] - LOBBY; return { low: i, high: i + 1, x, side, y: Y[i], z: N[i], rise: RISES[i], run, flat: (len - run) / 2, len }; });
