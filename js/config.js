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
/** 人群像非牛頓流體：撞得快就瞬間變硬，慢慢推才會流開。使用者決定做法，數字都是建議 */
export const JAM = {
  hard: .3,          // 被猛撞後幾秒幾乎不動
  flow: .55,         // 之後往兩側流開的速度上限，公尺/秒
  dense: .07,        // 身邊每多一人，流得慢多少
  ramp: .5,          // 從不動到全速流開要幾秒
  press: 2.4,        // 撞上後持續往前推，這幾秒內人會加速讓開
  creep: 2.35,       // 人流開時自己往前擠的速度，公尺/秒
  walk: .45,         // 只是走著推的時候，流開速度打幾折（但不會變硬）
  reach: 1.05, half: .5, // 前面多遠、左右多寬的人會讓開
  close: 1,          // 離開後約幾秒合起來
};
/** 單人模式（計時賽）：沒有對手幫忙開路，所以自己往前擠得快一點，成功率才和多人時差不多。建議 */
export const SOLO = { creep: 2.62 };
/** 收起的雨傘當棍子用 */
export const ROD = {
  len: 1.3,          // 從身體中心到傘尖，公尺
  out: .15,          // 伸出、收回要幾秒
  turn: 8,           // 沒碰到人時最快轉多快，弧度/秒
  fast: 3,           // 傘碰到人的速度超過這個（公尺/秒）就會變硬
  hard: .28,         // 變硬幾秒
  flow: 1.5,         // 慢慢撥時，人被推開的速度上限
  speed: .74,        // 用傘時走路剩幾成
};
export const PUSH = {
  max: 100, cost: 25, dist: 3, time: .36, // 建議：體力、一次消耗、空地衝多遠、衝多久
  wait: .8, regen: 4.2, // 建議：停止擠幾秒後開始恢復、每秒恢復多少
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
