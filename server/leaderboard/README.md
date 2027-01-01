# 單人模式排行榜後端

Cloudflare Worker＋D1 資料庫。**還沒部署**，遊戲裡顯示「網路排行榜準備中」。免費方案就能用。

## 開通步驟

你只要做一件事，其他交給 Claude：

1. 在 Claude Code 輸入 `! cd server/leaderboard && npx wrangler login`，瀏覽器跳出 Cloudflare 頁面時按「Allow」。
2. 跟 Claude 說「排行榜可以開通了」。

Claude 接著做（都在 `server/leaderboard` 裡）：

```
npm install
npx wrangler d1 create mrt-leaderboard     # 印出 database_id，貼進 wrangler.toml
npm run table                              # 建表，可重複執行
npm run up                                 # 部署，印出網址
```

最後把網址填進 `js/board.js` 的 `BOARD_URL`，實測後上線。`database_id` 和網址不是金鑰，可以放進倉庫。帳號第一次用 Workers 時，Cloudflare 會要求取一個 `workers.dev` 名稱，這個名稱會出現在網址裡。

遊戲換網址或多一個網址時，改 `wrangler.toml` 的 `ALLOW` 再 `npm run up`。

## 測試

`npm test`：在這台電腦模擬 Cloudflare 環境，不會連到網路。

## 存了什麼

- 公開：名字（沒填或不雅就改成「旅客1234」）、秒數、日期。每台裝置只留最佳一筆。
- 不公開：裝置亂數代號的雜湊、操作紀錄摘要（步數、各區時間、距離、按擠次數、用傘秒數）。
- 網路位址只用來限流，和當天的亂數混合後雜湊才存，原文不存；每天清掉兩天前的紀錄。

刪掉一筆成績：`npx wrangler d1 execute mrt-leaderboard --remote --command "DELETE FROM scores WHERE name = '名字'"`

## 防作弊做到哪裡

- 開局由伺服器發票證，一張只能用一次，綁定裝置，30 分鐘過期。
- 說玩了 90 秒，實際經過的時間就要夠 90 秒；低於 50 秒一律不收（空站走完約要 56 秒）。
- 操作紀錄要和成績說得通。
- 每個網路位址限制次數；只收遊戲網址送來的資料。

**純前端遊戲無法完全防作弊**：遊戲在玩家的裝置上執行，懂程式的人可以真的等 90 秒，再送出編好的紀錄；「只收遊戲網址」也只擋得住一般網頁。要更嚴格，得把每一步操作送到伺服器重算一次。看到可疑成績可以用上面的指令刪掉。

另外，太慢的裝置會改用省力模式，人群比較好過，成績可能略快。
