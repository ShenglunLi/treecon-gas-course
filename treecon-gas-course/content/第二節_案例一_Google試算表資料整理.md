---
節次: 2
導覽標題: 試算表資料整理
摘要: 使用預備腳本調整欄位、整理日期，保留樹籍編號的前導零。
課程形式: 預備腳本實作
卡片標籤: 預備腳本・跟做實作
學習目標: 用預備腳本完成資料整理，核對日期、編號、欄位與筆數。
準備項目: 教學試算表副本、資料整理腳本。教材可由頁首按鈕開啟。
下載檔名: 案例一_資料整理.gs
下載按鈕: 下載資料整理.gs
下載程式碼區塊: 1
---

# 讓巡檢資料各就各位

本節直接使用準備好的腳本，完成「建立副本 → 貼上腳本 → 執行 → 核對成果」。

## 一、練習檔案與預期成果

- [開啟案例一練習試算表](https://docs.google.com/spreadsheets/d/1Fq5TgEQ_WCNizweg6svbADHZ4-VPZ2pJC7xWEXZaSMA/)

本節提供的腳本會將「表單回覆 1」的內容整理到「成果整理」：

- 調整欄位順序。
- 將可辨識的日期顯示為 `YYYY/MM/DD`。
- 純數字樹木編號不足 7 碼時，在前方補 `0`，以文字儲存。

**執行時會清除「成果整理」第 2 列以下 A:F 欄的原有內容及公式，再寫入結果，請務必使用自己的練習副本。**

## 二、建立自己的副本

1. 開啟上方的練習試算表，點選「檔案 → 建立副本」。
2. 將檔名改為「案例一資料整理－自己的姓名」，選擇自己「我的雲端硬碟」中的資料夾後建立。
3. 確認目前開啟的是自己的副本，內有「表單回覆 1」及「成果整理」兩張工作表，名稱須完全一致。
4. 確認第 1 列為標題，來源 A:F 欄依序為「時間戳記、行政區、樹木編號、樹種、危害狀況、樹木照片」。
5. 確認目標 A:F 欄標題依序為「日期、樹籍編號、樹種、行政區、危害狀況、照片」。本腳本依欄位位置讀寫，不會自動建立標題。

## 三、貼上完整腳本

1. 從自己的副本點選「擴充功能 → Apps Script」。
2. 在左側「檔案」旁點選「＋ → 指令碼」，命名為「資料整理」。指令碼檔案可使用中文或英文名稱，例如「資料整理」或 `DataSync`；系統會自動加上 `.gs` 副檔名，不需自行輸入。
3. 清除新檔案內的預設空白函式，貼上以下完整程式，只複製程式碼區塊內的內容。
4. 保留第一節的 `helloWorld` 即可，不必刪除。若專案已包含本節同名函式，請更新原有版本，不要重複貼上。
5. 儲存程式。

**檔案名稱與函式名稱不同：**「資料整理.gs」是存放程式碼的檔案；`syncFormResponsesToSummary` 是執行資料整理的函式。更改檔案名稱不會更改函式名稱，執行時仍須選擇 `syncFormResponsesToSummary`。

```javascript
/**
 * 防誤觸入口：只顯示提醒，不讀寫試算表資料。
 * 要執行資料整理，請選擇 syncFormResponsesToSummary。
 */
function doNotRun() {
  console.log('此為防誤觸入口，未修改任何資料。請選擇 syncFormResponsesToSummary 執行資料整理。');
}

/**
 * 將「表單回覆 1」的內容整理至「成果整理」工作表。
 * 執行時會清除「成果整理」第 2 列以下 A:F 欄的既有內容，再寫入整理結果。
 */
function syncFormResponsesToSummary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sourceSheet = ss.getSheetByName('表單回覆 1');
  const targetSheet = ss.getSheetByName('成果整理');

  if (!sourceSheet || !targetSheet) {
    throw new Error('找不到「表單回覆 1」或「成果整理」工作表，請確認工作表名稱是否正確。');
  }

  const lastRow = sourceSheet.getLastRow();

  // 來源只有標題列或空白時，清除目標資料列後結束。
  if (lastRow < 2) {
    clearTargetData_(targetSheet);
    return;
  }

  // 讀取來源 A2:F，順序為：時間戳記、行政區、樹木編號、樹種、危害狀況、樹木照片。
  const sourceValues = sourceSheet.getRange(2, 1, lastRow - 1, 6).getValues();
  const timeZone = ss.getSpreadsheetTimeZone();
  const outputRows = [];

  for (let i = 0; i < sourceValues.length; i++) {
    const row = sourceValues[i];

    // 跳過完全空白的列。
    if (row.every(cell => cell === '' || cell === null)) {
      continue;
    }

    // 將時間戳記整理為日期，將不足 7 碼的純數字編號在前方補 0。
    const dateValue = formatToDateOnly_(row[0], timeZone);
    const treeId = formatTreeId_(row[2]);

    // 輸出順序為：日期、樹籍編號、樹種、行政區、危害狀況、照片。
    outputRows.push([
      dateValue,
      treeId,
      row[3] || '',
      row[1] || '',
      row[4] || '',
      row[5] || ''
    ]);
  }

  // 清除目標既有內容，保留第 1 列標題。
  clearTargetData_(targetSheet);

  if (outputRows.length === 0) {
    return;
  }

  const targetRange = targetSheet.getRange(2, 1, outputRows.length, 6);

  // 寫入前設定日期與純文字格式，避免樹木編號的前導零被移除。
  targetSheet.getRange(2, 1, outputRows.length, 1).setNumberFormat('yyyy/mm/dd');
  targetSheet.getRange(2, 2, outputRows.length, 1).setNumberFormat('@');

  // 一次寫入所有整理結果。
  targetRange.setValues(outputRows);
}

/**
 * 清除目標工作表第 2 列以下 A:F 欄的既有內容，保留格式及第 1 列標題。
 */
function clearTargetData_(sheet) {
  const lastRow = sheet.getLastRow();

  if (lastRow >= 2) {
    sheet.getRange(2, 1, lastRow - 1, 6).clearContent();
  }
}

/**
 * 將時間戳記轉為僅含日期的 Date 物件。
 * 空白值回傳空字串；無法辨識的內容保留原值。
 */
function formatToDateOnly_(rawValue, timeZone) {
  if (!rawValue) return '';

  if (rawValue instanceof Date && !isNaN(rawValue.getTime())) {
    const dateStr = Utilities.formatDate(rawValue, timeZone, 'yyyy/MM/dd');
    const [y, m, d] = dateStr.split('/').map(Number);
    return new Date(y, m - 1, d);
  }

  // 來源為文字時，擷取開頭以斜線或連字號分隔的年月日。
  const match = String(rawValue).trim().match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);

  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  return rawValue;
}

/**
 * 將樹木編號轉為字串；不足 7 碼的純數字編號在前方補 0。
 * 空白值保留空白；非純數字或超過 7 碼的內容不截斷。
 */
function formatTreeId_(rawId) {
  if (rawId === '' || rawId === null || rawId === undefined) {
    return '';
  }

  const str = String(rawId).trim();

  // 純數字補至至少 7 碼，其餘保留移除首尾空白後的內容。
  return /^\d+$/.test(str) ? str.padStart(7, '0') : str;
}
```

## 四、選擇函式並執行

1. 在上方函式選單選擇 `doNotRun`，點選「執行」。執行記錄只會顯示提醒，不會整理資料。
2. 將函式切換為 `syncFormResponsesToSummary`，再次點選「執行」。
3. 若出現授權視窗，選擇自己的練習帳號，閱讀要求的存取權限並核對功能；無法確認或遭政策封鎖時，請講師協助。
4. 完成授權後，若尚未開始執行，再點選一次「執行」。
5. 確認執行未出現錯誤，再回到試算表查看「成果整理」。

此版本執行成功時不會顯示完成對話框，也不會在執行記錄列出處理筆數，需直接核對工作表成果。只需執行主函式，不要單獨執行其他輔助函式。

## 五、核對整理成果

- [ ] 原始資料仍保留在「表單回覆 1」。
- [ ] 「成果整理」第 1 列標題保留，資料從第 2 列開始寫入。
- [ ] 樹種、行政區等內容出現在正確欄位。
- [ ] 日期與來源相符，顯示為年／月／日，不含時間。
- [ ] 不足 7 碼的純數字編號已補 0，例如 `123` 變為 `0000123`；原本 7 碼的編號維持不變。
- [ ] 選取樹籍編號儲存格，確認「格式 → 數字 → 純文字」，並查看編輯列的值仍有前導零。

確認第一次結果後，在來源資料不變的情況下再執行一次，核對輸出是否相同、是否沒有重複附加資料。

---

## 補充資料與延伸閱讀

### 函式的分工

| 函式 | 用途 | 是否自行執行 |
| --- | --- | --- |
| `doNotRun` | 只顯示防誤觸提醒 | 可用於確認操作入口 |
| `syncFormResponsesToSummary` | 讀取、整理及寫入資料 | 本節實際執行的函式 |
| `clearTargetData_` | 清除目標資料區 | 由主函式呼叫 |
| `formatToDateOnly_` | 整理日期 | 由主函式呼叫 |
| `formatTreeId_` | 整理編號 | 由主函式呼叫 |

防誤觸入口只提供提醒，不會阻止其他函式執行；每次點選前仍需確認函式名稱。

### 這一版的處理範圍

- 來源沒有資料時，也會清除目標資料區；標題列保留。
- 完全空白的來源列會跳過，空白編號維持空白。
- 含非數字字元或超過 7 碼的編號會保留原值，不會截斷，也不會另行列出異常清單。
- 無法辨識的日期保留原值，這一版沒有完整的日期有效性檢查。
- 照片欄複製的是儲存格值，不會另行下載或插入照片圖片。
- 本節手動執行，尚未加入自訂選單、按鈕或自動排程。

### 常見問題

| 狀況 | 先檢查 |
| --- | --- |
| 只有提醒，沒有整理資料 | 是否仍選擇 `doNotRun` |
| 找不到工作表 | 兩張工作表名稱是否完全一致，有無空格差異 |
| 日期相差一天 | 到試算表「檔案 → 設定」及 GAS「專案設定」，確認兩邊時區一致；本課程使用台北時區（`Asia/Taipei`）。調整後重新執行並核對日期 |
| 欄位內容錯位 | 來源與目標 A:F 欄順序是否符合本節規格 |
| 出現語法錯誤或同名宣告問題 | 是否複製完整、混入說明文字，或重複貼入程式 |
| 顯示失敗，但目標已清空 | 停止重跑並保留錯誤訊息；原始資料仍在來源表，修正後再整理 |

### 參考資料

- [綁定於試算表的腳本](https://developers.google.com/apps-script/guides/bound)
- [腳本授權說明](https://developers.google.com/apps-script/guides/services/authorization)
