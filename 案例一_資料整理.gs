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
