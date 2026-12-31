# 末班車衝衝衝（鯨尾站）

## 🎮 立即遊玩

### 👉 **[https://thortsui.github.io/Go-to-MRT-game/](https://thortsui.github.io/Go-to-MRT-game/)** 👈

點連結就能玩，手機和電腦都可以，不用安裝。

12:10 從地面大廳出發，撐傘撥開人群、用力擠過去，01:00 前走進末班車車廂就成功。現在可以玩「電腦模式」（你和 7 個電腦對手）；自由配對、開房間、輸入房號**尚未開放**。

![遊戲畫面](截圖/05_遊戲_商店街.png)

## 怎麼玩

| | 手機 | 電腦 |
|---|---|---|
| 走路 | 左下搖桿 | WASD 或方向鍵 |
| 轉視角 | 滑畫面中間 | 拖曳畫面 |
| 雨傘：按住慢慢撥開前面的人 | 右邊上面的按鈕 | 按住 J |
| 擠：往前衝一段，用掉體力 | 右邊下面的按鈕 | K |
| 暫停 | 右上角 | Esc 或 P |

- 一局 100 秒，遊戲 1 分鐘是 2 秒。
- 放開雨傘後，人會擠回來。體力用完要停下不擠才會恢復。
- 擠到別的玩家會把對方推開，自己也會被推開。
- 地上的橘色箭頭指著往車廂的方向。

設計、尺寸、數字和模擬結果都在 [場景規劃.md](場景規劃.md)。

## 在自己的電腦開

點兩下 `開啟預覽.bat`（需要 Python），看完關掉黑色視窗。首頁最下面的「只逛車站」是場景預覽，可以拆開四層看整站。

## 測試

```
node tests/nav.mjs                 # 流向圖沒有漏洞、走得到車廂
node tests/sim.mjs 200             # 四種打法各跑 200 局
node tests/browser.mjs             # 五種畫面大小、觸控防卡、整局流程、效能、特效
node tools/test_view.mjs           # 場景預覽（要先開 開啟預覽.bat）
```

瀏覽器測試借用隔壁 `3D Model/tools` 的 `playwright-core` 和電腦裡的 Chrome。

## 重新打包模型

只有搬動或更換模型時才需要，要有隔壁的 `3D Model` 資料夾；另外要裝 `meshoptimizer`，用環境變數 `MESHOPT` 指定位置。

```
node tools/build_pack.mjs [A]      # 四區場景，或只打包一區
node tools/build_people.mjs        # 路人、玩家、雨傘
node tools/build_icons.mjs         # 圖示
```

## 檔案

- 規則：`js/config.js`（所有可調數字）、`sim.js`（規則）、`bot.js`（電腦對手）、`session.js`（一局的管理）、`nav.js`（流向圖）、`space.js`（碰撞與高度）
- 畫面：`js/main.js`（遊戲主程式）、`crowd_view.js`（人物與特效）、`world.js`、`shell.js`、`layout.js`（場景）、`input.js`、`sound.js`
- `preview.html`、`js/preview.js`：場景預覽
- `assets/` 打包好的模型；`vendor/` 函式庫，授權見 [vendor/授權清單.md](vendor/授權清單.md)

站名、路線、店名、海報都是自創，不是真實車站的平面圖。

## 修改紀錄（由 Claude 協助修改）

- 2027-01-01：做出電腦模式可玩版（路人人流、雨傘、擠、體力條、7 個電腦對手、首頁、暫停、結算、圖示）；場景第二版改窄；原本的場景預覽移到 `preview.html`。已上線，確認 https://thortsui.github.io/Go-to-MRT-game/ 能開、能開始電腦模式並走路。
- 2027-01-01：建立整站場景第一版（四區、三段手扶梯、分區載入、總覽、走動、自動走）與場景規劃。
