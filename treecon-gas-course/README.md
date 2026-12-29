# TreeCon GAS自動化流程工作坊

GAS Automation Workflow Workshop

以樹木巡檢工作為案例的靜態教學網站。所有網站教學文案由 `content/` 的 Markdown 管理，來源已依目前 HTML 的實際文案遷移，建置後同步到首頁、課程頁、導覽與投影模式。

[文案編輯指南](EDITING.md)

## 日常更新

1. 修改 `content/` 對應 `.md`。
2. 在本資料夾執行：

```sh
node build.mjs
node verify.mjs
```

3. 重新整理網頁。將修改後的 Markdown、圖片及產生的 `docs` 一起提交 GitHub。

不需安裝套件；建議使用 Node.js 24。建置需手動執行，不會監看檔案修改。

## 文案位置

| 要修改的內容 | 檔案 |
| --- | --- |
| 各節主標、導覽標題、摘要、目標、準備與正文 | `content/` 的六份學員講義 |
| 首頁封面、流程、特色及結尾 | [首頁.md](content/首頁.md) |
| 網站名稱、教材入口、Header、頁尾及操作文字 | [網站設定.md](content/網站設定.md) |
| 投影插圖 | `content/images/`，搭配講義中的 `::: projection-only` |
| 下載用 GAS 程式碼 | 第二、四節講義中指定的程式碼區塊 |

各節講義的 `#` 標題已成為網頁及投影主標來源。檔案開頭 `---` 設定區管理摘要、目標等欄位。首頁卡片與選單讀取同一份課程設定，不再另存一份文案；下載 `.gs` 也直接由講義產生。

上層 `2027_GAS教學` 的舊版原始講義與腳本保留作為參考，不會自動同步。請直接修改網站 `content`，不要以舊版講義覆蓋新增的設定區。

## 專案結構

```text
treecon-gas-course/
├── content/
│   ├── 首頁.md
│   ├── 網站設定.md
│   ├── 第一節…md ～ 第六節…md
│   └── images/
├── docs/                       可發布網站，請一併提交
├── lib/                        Markdown 設定、模板與圖片處理
├── build.mjs                   讀取 Markdown 並產生網站
├── verify.mjs                  文字、設定、程式碼與連結檢查
├── verify-content-sync.mjs     Markdown 修改同步測試
├── verify-projector.mjs        投影分頁內容保留測試
├── verify-projection-images.mjs 圖片語法與建置測試
├── serve.mjs                   本機預覽
└── EDITING.md                  詳細編輯指南
```

## 本機預覽與投影

```sh
node serve.mjs
```

預覽網址：<http://127.0.0.1:4173>，也可直接開啟 `docs/index.html`。

課程頁採大字單欄，六節導覽放在漢堡選單。頁首「投影講解」可切換逐張講解，左右鍵換頁、段落選單跳轉、支援全螢幕。完整 JavaScript 與前方以冒號結尾的導入說明／操作清單保持同頁，過長時在程式碼區內上下捲動，複製仍取得完整原文。手動分頁及標題邊界仍優先。

底部操作列浮動覆蓋，進入時顯示 3 秒，之後移至該區域或以鍵盤聚焦才顯示。手機版縮小字級並隱藏投影按鈕。

投影圖片語法與各項操作詳見 [編輯指南](EDITING.md)。圖片為公開靜態素材，「僅投影顯示」是顯示規則，不是檔案權限。

圖文同頁使用 `::: projection-columns layout=left`，可改為 `top`（上文下圖）、`right`（右文左圖）。區塊中放文字與一張圖片；一般網頁保留文字、隱藏圖片，投影時圖文同頁。省略 `layout` 時預設左文右圖。

要手動分頁，在講義的兩段內容之間獨立加入 `<!-- slide-break -->`。它只影響投影模式，不會在一般網頁顯示。完整規則及第三節範例見 [編輯指南](EDITING.md#手動調整投影片分頁)。

## 檢查

日常執行 `node verify.mjs`，會核對 Markdown 正文文字、標題、摘要、目標、準備、首頁文案、可複製內容、下載腳本與站內連結。

開發時另可執行：

```sh
node verify-content-sync.mjs
node verify-projection-images.mjs
node verify-projector.mjs
```

同步與圖片測試使用暫存副本，不修改正式教材。這些檢查不取代實際瀏覽器、投影設備、Google 帳號授權與成果驗證。

## GitHub Pages

目前儲存庫根目錄為上層 `2027_GAS教學`，網站位於 `treecon-gas-course/`。請在 GitHub 儲存庫 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。根目錄的 `.github/workflows/pages.yml` 會在推送 `main` 時建置、檢查並發布 `treecon-gas-course/docs`；也能從 Actions 手動執行。此結構不適用下方的分支 `/docs` 設定，因為根目錄沒有 `docs`。

若日後將網站拆成獨立儲存庫，可採用以下設定：

將整個 `treecon-gas-course` 作為儲存庫根目錄，建議儲存庫同名。

在 GitHub 儲存庫 **Settings → Pages** 選擇 **Deploy from a branch → main → /docs**（若主分支名稱不同，選實際分支）。此設定不會代為執行 Node 建置，須先在本機執行建置再提交 `docs`。

`docs/.nojekyll` 停用 Jekyll；頁面採相對路徑，支援儲存庫子路徑。正式教學素材、樣板、照片與帳號權限由講師於授課前確認。

[GitHub Pages 官方設定說明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
