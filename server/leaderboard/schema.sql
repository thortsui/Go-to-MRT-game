-- 末班車衝衝衝：單人模式排行榜。可以重複執行，不會清掉已有的成績。
-- 每位玩家只留最佳一筆。player 是裝置亂數代號的雜湊，反查不出是誰。
CREATE TABLE IF NOT EXISTS scores (
  player  TEXT PRIMARY KEY,
  name    TEXT NOT NULL,
  ms      INTEGER NOT NULL,          -- 花費時間，毫秒
  at      INTEGER NOT NULL,          -- 什麼時候破的紀錄
  summary TEXT NOT NULL              -- 操作紀錄摘要，查假成績用
);
CREATE INDEX IF NOT EXISTS scores_rank ON scores (ms, at);
-- 開局票證：只能用一次
CREATE TABLE IF NOT EXISTS tickets (
  id     TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  at     INTEGER NOT NULL,
  used   INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS tickets_at ON tickets (at);
-- 限流計數：who 是「網路位址＋當天亂數」的雜湊，不存位址原文；隔天亂數刪掉就對不回去
CREATE TABLE IF NOT EXISTS hits (
  who  TEXT NOT NULL,
  slot INTEGER NOT NULL,
  n    INTEGER NOT NULL,
  PRIMARY KEY (who, slot)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS hits_slot ON hits (slot);
CREATE TABLE IF NOT EXISTS salts (day INTEGER PRIMARY KEY, salt TEXT NOT NULL);
