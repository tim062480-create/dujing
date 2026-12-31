# 讀經（獨立網站）

讀經與語音背誦。靜態網頁；「問答」另外呼叫 Cloud Run 後端請 AI 挑選，連不上時在瀏覽器裡比對字詞。網址：https://tim062480-create.github.io/dujing/

- `shelf.js` 書架（`#shelf`）和探索（`#today`）：存過書的人打開網站先到書架，還沒存的先到探索；存下來的書和影片、閱覽／聽經／背誦記錄，還有問答的書（`#qbooks`，從問答分頁打開）；`main.js` 書本頁／搜尋／背誦／設定、登入與同步；`read.js` 閱讀畫面（由家庭記帳本移來）；`recite.js` 語音背誦與複習間隔
- `duan.js` 短影音（`#duan`）和最上面的入口：直式一則一則往上滑，最後一則後面從頭再接；愛心、收藏、連播記在使用者設定；愛心總數在 Firestore 的 `duanLikes`（規則在 family-ledger 的 `firestore.rules`）。內容寫在 `duan/list.json`，檔案放 `duan/`；清單是空的就不出現入口。影片和音樂不存進離線檔
- `qa.js` 學佛答問：搜尋、紀錄、照目錄看。資料 `books/qa*.json`（五冊、現場逐字稿、電子書、書架、求助規則）由專案的 `src/學佛問答/export_site.py` 產生
- `feedback.js` 意見信箱、累積 3 小時邀請一次（學佛答問也用這個檔案）；意見寫進 Firebase 的 `feedback`
- `reports/` 來源與驗證報告，由 `node tools/reports.js` 從專案的 `output/` 產生，不手動改；目錄頁內容在 `tools/reports-index.html`
- `books/` 由 `node tools/build.js` 從隔壁的 `family-ledger/books` 合併產生，不手動改
- 測試：`node tests/run.js`（要 Playwright，`family-ledger` 專案放在同一層）
- 改 js／css 後，把 index.html 裡的 `?v=` 加一

和家庭記帳本共用同一個 Firebase、同一份講經檔與讀音表（`main.js` 的 `BASE`、index.html 的 `config.js`）。
資料位置：閱讀進度 `users/{uid}/prefs/ui.read`（`prog` 讀到哪裡、`watch` 影片看到哪裡、`fav` 存到書架的、`hid` 從記錄刪掉的、`rct` 每本書最近一次背誦的時間）、重點 `readmarks`（和記帳本共用）；背誦進度 `recite/{書}`、以前自己加的文字 `mytexts/{id}`（2026-12-25 起不能新增或修改）。

2026-12-22 從 `family-ledger/dujing/` 搬過來。`family-ledger` 專案不能刪，也不能移走 `books/` 和 `config.js`，這個網站還會用到。
