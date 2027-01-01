// 所有可以調的數字。標「使用者決定」的不要自己改；標「建議」的是初值，試玩後再調。
export const GAME = {
  tick: 30,          // 每秒模擬幾次（建議）
  time: 100,         // 使用者決定：一局 100 秒
  clock0: 10, perMin: 2, // 使用者決定：12:10 開始，1 分鐘＝2 秒，01:00 結束
  players: 8,        // 使用者決定：最多 8 人
  count: 3,          // 開始前倒數（建議）
};
export const MOVE = {
  speed: 4,          // 走路，公尺/秒（建議）
  escalator: 1.5,    // 在手扶梯上自己走的速度（建議）
  accel: 14,         // 起步、停下的快慢（建議）
  r: .24,            // 身體半徑
  drag: .3, slowest: .2, around: 1.5, each: .14, // 前面每多一個人慢多少、最慢剩幾成；身邊 around 公尺內每多一個人再慢多少（建議）
};
export const UMB = {
  speed: .465,       // 建議：撐傘時的移動速度；人潮裡不撐傘只剩兩成，撐傘才走得動
  width: 1.2, reach: 1.6, // 建議：撥開的寬度、往前多遠
  force: 1.7,        // 建議：把人往兩旁推的速度，公尺/秒
  close: 1,          // 建議：放開後幾秒合起來
  open: .25,         // 撐開要幾秒
};
export const PUSH = {
  max: 100, cost: 25, dist: 3, time: .36, // 建議：體力、一次消耗、衝多遠、衝多久
  wait: .8, regen: 4.2, // 建議：停止擠幾秒後開始恢復、每秒恢復多少
  range: .85, kick: .6, daze: .5, // 建議：推開多大範圍的路人、推多遠、愣住幾秒
  most: 4, crush: .3, drag: .12, least: .5, weight: .16, // 建議：一次最多推開幾人；對方身邊每多一人就少推開多少；前面每多一人衝得慢多少、最慢剩幾成；衝的時候被人群頂回來的程度（0＝完全不會）
  hit: 1.5,          // 使用者決定：被別的玩家擠到推開約 1.5 公尺
  hitRange: .85, stagger: .45, safe: .7, // 建議：碰到多近算擠到、踉蹌幾秒、之後幾秒不會再被推
};
export const CROWD = {
  // 建議：各區一開始的路人數（A 月台、B 穿堂、C 商店街、D 大廳、三段手扶梯井）。越靠近月台越密
  zone: [420, 520, 310, 260], well: [80, 70, 65],
  up: .06,           // 逆向往上走的比例
  idle: .16,         // 站著不動的比例（其中一半靠牆站，側邊才不會空出一條路）
  space: .85, spread: .55, // 建議：身邊幾公尺內有人就往空的地方挪、挪的速度（公尺/秒）；空隙靠這個補滿
  speed: [.6, 1.15],  // 路人的走路速度範圍
  r: .235, wait: [6, 60], // 半徑；在月台等多久才上車（秒）
  left: .3,         // 手扶梯上不靠右、擋在左邊的比例
  inCar: 22,         // 車廂裡最多留幾個路人
};
export const STUCK = { after: 2.5, move: 1, far: 4, speed: .25, slim: .13, keep: 1.5, clear: 1.3 }; // 防卡死：幾秒內前進不到幾公尺，就讓身體縮小、附近的人讓開，維持 keep 秒；朝車門走 far 秒卻沒靠近也算
/** 畫質三級：只影響畫面，不影響規則和人數 */
export const QUALITY = [
  { name: '低', px: .8, near: 0, mid: 6, shadow: false }, { name: '中', px: 1.15, near: 3.5, mid: 11, shadow: true }, { name: '高', px: 1.75, near: 7, mid: 20, shadow: true },
];
export const COLORS = ['#e9b23c', '#e0604c', '#4f9bd9', '#5fb46a', '#b57ad1', '#ef8fb0', '#48b8b0', '#c98a4b'];
export const NAMES = ['小鯨', '阿海', '浪浪', '珊珊', '豆花', '米糕', '小潮', '阿岸', '波波', '芋圓', '海苔', '貝貝'];
export const clockText = t => { const m = GAME.clock0 + Math.floor(Math.min(GAME.time, Math.max(0, t)) / GAME.perMin); return (m >= 60 ? '01:' : '12:') + String(m % 60).padStart(2, '0'); };
