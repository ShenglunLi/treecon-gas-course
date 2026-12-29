# 第三節：使用 ID 讀寫不同試算表

延續第二節，這次將資料從教學來源檔讀取，整理到自己新建的另一份試算表。本節只修改既有腳本開頭的檔案設定，資料整理規則維持不變。

## 一、從網址列查看及複製 ID

每一份 Google 試算表都有自己的 ID，可在網址列查看及複製。

以「教學用表單－重大危害樹木回報 (回覆)」為例：

- [開啟教學來源試算表](https://docs.google.com/spreadsheets/d/1Fq5TgEQ_WCNizweg6svbADHZ4-VPZ2pJC7xWEXZaSMA/)
- ID 為：

```text
1Fq5TgEQ_WCNizweg6svbADHZ4-VPZ2pJC7xWEXZaSMA
```

網址通常如下，**只複製 `/d/` 後面、下一個 `/` 前面的內容**：

```text
https://docs.google.com/spreadsheets/d/試算表ID/edit#gid=0
```

不要複製整段網址，也不要把 `gid=0` 當成試算表 ID；`gid` 是檔案內某張工作表的識別值。

## 二、建立自己的目標試算表

1. 在自己的 Google 雲端硬碟建立一份新的 Google 試算表，命名為「案例一跨檔整理－自己的姓名」。
2. 將其中一張工作表命名為「成果整理」。注意：這是下方分頁名稱，不是上方的檔案名稱。
3. 在「成果整理」第 1 列的 A:F 欄，依序輸入以下標題：

| A | B | C | D | E | F |
| --- | --- | --- | --- | --- | --- |
| 日期 | 樹籍編號 | 樹種 | 行政區 | 危害狀況 | 照片 |

4. 從這份新檔案的網址列查看及複製 ID，稍後填入腳本。

**目標 ID 每個人都不同，請使用自己新建檔案的 ID。**本次的新目標檔案不需要建立「表單回覆 1」，也不需要另外貼入腳本。

## 三、修改第二節的腳本

1. 回到第二節自己的練習副本，點選「擴充功能 → Apps Script」。本次繼續從這個專案執行。
2. 開啟「資料整理.gs」，找到 `syncFormResponsesToSummary` 函式內的以下三行：

```javascript
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sourceSheet = ss.getSheetByName('表單回覆 1');
  const targetSheet = ss.getSheetByName('成果整理');
```

3. 只將這三行替換為以下內容，其他程式保留：

```javascript
  // 使用 ID 開啟教學來源試算表。
  const ss = SpreadsheetApp.openById('1Fq5TgEQ_WCNizweg6svbADHZ4-VPZ2pJC7xWEXZaSMA');

  // 將引號內的提示文字替換為自己新建的目標試算表 ID。
  const targetSs = SpreadsheetApp.openById('請貼上自己的目標試算表ID');

  // 分別取得來源檔及目標檔內的工作表。
  const sourceSheet = ss.getSheetByName('表單回覆 1');
  const targetSheet = targetSs.getSheetByName('成果整理');
```

4. 將 `請貼上自己的目標試算表ID` 替換為第二步取得的 ID，保留前後引號。
5. 儲存程式。不要再新增一個同名的 `syncFormResponsesToSummary` 函式。

`openById()` 會依指定 ID 取得試算表；接著 `getSheetByName()` 才取得檔案內的工作表。[官方說明](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app#openById(String))

## 四、執行並核對目標檔案

**執行前先核對目標 ID：本腳本會清除該目標檔案「成果整理」第 2 列以下 A:F 欄的原有內容及公式，再寫入結果。來源 ID 與目標 ID 應不同。**

1. 確認登入的帳號可以讀取教學來源檔，並可編輯自己建立的目標檔。
2. 選擇 `syncFormResponsesToSummary`，點選「執行」。
3. 若再次要求授權，閱讀並核對存取要求；無法確認時請講師協助。
4. 執行完成後，開啟新建的目標試算表，查看「成果整理」。這次不會更新第二節副本內的「成果整理」。

### 完成確認

- [ ] 我已建立自己的目標檔案及「成果整理」工作表。
- [ ] 我已填入自己的目標 ID，來源與目標 ID 不同。
- [ ] 新目標檔案已出現整理結果，第 1 列標題保留。
- [ ] 日期、編號補 0、純文字儲存與欄位順序符合第二節的規則。
- [ ] 教學來源檔內容沒有被更動。

---

## 補充資料（選讀）

### 三份檔案的分工

| 檔案 | 本節用途 |
| --- | --- |
| 教學來源檔 | 提供「表單回覆 1」，腳本從這裡讀取資料 |
| 第二節自己的練習副本 | 保留並執行整理腳本 |
| 自己新建的目標檔 | 接收整理結果，須自行查看及複製 ID |

建立副本會產生新的 ID；更改同一份檔案的名稱則不會改變它的 ID。

### ID 與權限

知道 ID 不代表取得權限。手動執行時使用目前操作帳號的權限，該帳號必須能讀取來源，並可寫入目標工作表。[官方授權說明](https://developers.google.com/apps-script/guides/services/authorization)

### 「讀寫另一份試算表」與「呼叫另一支腳本」

本節透過 ID 取得另一份試算表的資料，不會自動執行那份檔案中的腳本，也不會自動雙向同步。若日後要反向整理，需另行定義讀寫方向與欄位對應；本例來源與目標欄位順序不同，不能只交換 ID 就直接反向執行。

### 常見問題

| 狀況 | 先檢查 |
| --- | --- |
| 無法開啟指定試算表 | ID 是否完整、有無多餘空白或誤貼整段網址，以及目前帳號是否有存取權限 |
| 找不到「成果整理」 | 是否已在新目標檔建立同名分頁，而非只有更改檔案名稱 |
| 程式仍寫入第二節副本 | 是否替換指定三行、儲存，並重新執行正確的函式 |
| 程式完成，但新檔沒有結果 | 核對實際填入的目標 ID、目標分頁及來源是否有資料 |
| 寫入失敗 | 確認帳號可編輯目標，且目標範圍未受保護 |
| 日期相差一天 | 確認來源試算表、目標試算表與 GAS 專案時區一致；本課程使用台北時區（`Asia/Taipei`），調整後重新執行並核對 |
