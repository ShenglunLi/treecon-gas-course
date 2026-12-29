---
節次: 4
導覽標題: Google 文件匯出
摘要: 套用文件樣板，將文字與照片整理成一份分頁報告。
課程形式: 預備腳本實作
卡片標籤: 預備腳本・跟做實作
學習目標: 套用樣板產出報告，核對文字、照片、分頁與檔案位置。
準備項目: 第三節成果、講師提供的文件樣板、自己的輸出資料夾。教材可由頁首按鈕開啟。
課程提醒: 文件樣板請由頁首「示範用教材」取得，並與講師確認使用哪一份；樣板及照片的實際版面仍需執行後核對。
下載檔名: 案例一_匯出Google文件.gs
下載按鈕: 下載匯出腳本.gs
下載程式碼區塊: 2
---

# 把資料變成巡檢報告

本節沿用第三節整理完成的試算表，將每筆樹木資料填入「匯出用樣板」，在指定的雲端硬碟資料夾建立**一份 Google 文件副本**，每筆之間自動插入分頁。

## 一、準備三個 ID

| 項目 | 要填入的 ID | 從哪裡取得 |
| --- | --- | --- |
| 資料來源 | 第三節自己建立的目標試算表 ID | 試算表網址 `/spreadsheets/d/` 後方 |
| 匯出用樣板 | 講師提供的 Google 文件 ID | 文件網址 `/document/d/` 後方 |
| 儲存路徑 | 自己的輸出資料夾 ID | 資料夾網址 `/folders/` 後方 |

先在自己的「我的雲端硬碟」建立「樹木巡檢報告」資料夾，從網址列查看及複製資料夾 ID。儲存路徑以資料夾 ID 指定，不填電腦路徑或資料夾名稱。

樣板連結由講師於課堂提供，本版尚未填入實際樣板 ID。請確認自己能讀取及複製樣板、讀取來源試算表、在輸出資料夾建立檔案；若要插入照片，也需有照片的存取權限。

## 二、確認資料與樣板

來源為第三節目標試算表的「成果整理」，第 1 列 A:F 欄標題如下：

| A | B | C | D | E | F |
| --- | --- | --- | --- | --- | --- |
| 日期 | 樹籍編號 | 樹種 | 行政區 | 危害狀況 | 照片 |

「匯出用樣板」的正文包含以下內容，底線及英文字母須完整保留：

```text
樹籍編號：__id__
樹種：__species__
巡檢日期：__date__
危害狀況：__status__
現況照片：
__photo01__    __photo02__
__photo03__    __photo04__
```

- 樣板請採「頁面」格式，只有一個文件分頁，使用一般段落；標記不要放在頁首頁尾或繪圖中。
- 版面以一筆資料為單位，不需先複製多頁，也不要在樣板結尾手動加分頁。
- 每個標記一次完整輸入，不要在標記中換行或分段設定格式。
- 照片欄請使用 Google 雲端硬碟圖片連結；多張連結以逗號或換行分隔，最多取前四張。

## 三、新增匯出指令碼

1. 回到前兩節放置腳本的試算表副本，點選「擴充功能 → Apps Script」。
2. 新增指令碼檔案，命名為「匯出文件」，保留既有的「資料整理.gs」。
3. 將以下完整腳本貼入新檔案，不要複製程式碼區塊的外框。
4. 在 `exportSummaryToDoc` 開頭填入自己的來源試算表、樣板與輸出資料夾 ID，保留引號，再儲存。

```javascript
/**
 * 防誤觸入口：只顯示提醒，不建立或修改檔案。
 */
function exportDoNotRun() {
  console.log('請填妥三個 ID，再選擇 exportSummaryToDoc 執行。');
}

/**
 * 將「成果整理」匯入樣板副本：所有資料放在同一份文件，每筆之間插入分頁。
 * 只讀來源與樣板，輸出檔案建立於指定資料夾；每次執行會另建一份。
 */
function exportSummaryToDoc() {
  // 只需修改這三個 ID，保留前後引號。
  const spreadsheetId = '請貼上第三節自己建立的目標試算表ID';
  const templateId = '請貼上匯出用樣板的Google文件ID';
  const folderId = '請貼上輸出資料夾ID';

  [spreadsheetId, templateId, folderId].forEach(id => {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      throw new Error('請先填入三個正確的 ID，不要貼入整段網址。');
    }
  });

  const ss = SpreadsheetApp.openById(spreadsheetId);
  const sheet = ss.getSheetByName('成果整理');
  if (!sheet) throw new Error('找不到「成果整理」工作表。');
  if (sheet.getLastRow() < 2) throw new Error('沒有可匯出的資料，尚未建立文件。');

  // 讀取顯示文字，保留日期格式及樹籍編號前導零。
  const range = sheet.getRange(1, 1, sheet.getLastRow(), 6);
  const values = range.getDisplayValues();
  const expected = ['日期', '樹籍編號', '樹種', '行政區', '危害狀況', '照片'];
  if (expected.some((title, i) => values[0][i].trim() !== title)) {
    throw new Error('請確認 A:F 欄標題依序為：' + expected.join('、'));
  }
  const richValues = range.getRichTextValues();
  const records = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i].every(value => value.trim() === '')) continue;
    records.push({row: values[i], sheetRow: i + 1, richPhoto: richValues[i][5]});
  }
  if (!records.length) throw new Error('沒有可匯出的資料，尚未建立文件。');

  const folder = DriveApp.getFolderById(folderId);
  const templateFile = DriveApp.getFileById(templateId);
  if (templateFile.getMimeType() !== MimeType.GOOGLE_DOCS) {
    throw new Error('樣板必須是 Google 文件，不能是 Word 或 PDF。');
  }
  const templateDoc = DocumentApp.openById(templateId);
  if (templateDoc.getTabs().length !== 1 || templateDoc.getTabs()[0].getChildTabs().length) {
    throw new Error('本教材請使用只有一個分頁的 Google 文件樣板。');
  }
  const templateBody = templateDoc.getTabs()[0].asDocumentTab().getBody().copy();
  const markers = ['__id__', '__species__', '__date__', '__status__',
    '__photo01__', '__photo02__', '__photo03__', '__photo04__'];
  markers.forEach(marker => {
    if (!templateBody.findText(marker)) {
      throw new Error('樣板正文找不到標記：' + marker + '，請完整輸入且不要拆行。');
    }
  });

  const name = '重大危害樹木回報_' +
    Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyyMMdd_HHmmss');
  const outputFile = templateFile.makeCopy('[產生中] ' + name, folder);
  console.log('輸出文件：' + outputFile.getUrl());
  const outputDoc = DocumentApp.openById(outputFile.getId());
  const body = outputDoc.getTabs()[0].asDocumentTab().getBody();
  const warnings = [];

  try {
    // 保留副本的頁面設定，重新填入每筆樣板內容。
    body.clear();
    records.forEach((record, index) => {
      const page = templateBody.copy();
      const row = record.row;
      exportReplaceText_(page, '__id__', row[1]);
      exportReplaceText_(page, '__species__', row[2]);
      exportReplaceText_(page, '__date__', row[0]);
      exportReplaceText_(page, '__status__', row[4]);

      const links = exportPhotoLinks_(row[5], record.richPhoto);
      if (links.length > 4) warnings.push('第 ' + record.sheetRow + ' 列超過 4 張照片，只取前 4 張。');
      for (let i = 0; i < 4; i++) {
        const marker = '__photo0' + (i + 1) + '__';
        if (!links[i]) {
          exportReplaceText_(page, marker, i === 0 ? '未提供照片' : '');
          continue;
        }
        try {
          const id = exportDrivePhotoId_(links[i]);
          const blob = DriveApp.getFileById(id).getBlob();
          if (!/^image\//.test(blob.getContentType())) throw new Error('連結不是圖片檔');
          exportInsertPhoto_(page, marker, blob);
        } catch (error) {
          const message = '第 ' + record.sheetRow + ' 列照片 ' + (i + 1) + '：' + error.message;
          warnings.push(message);
          exportReplaceText_(page, marker, '照片無法載入（請確認連結與權限）');
        }
      }

      // 第一筆之前不加分頁；後續每筆從新頁開始。
      if (index > 0) body.appendPageBreak();
      for (let j = 0; j < page.getNumChildren(); j++) {
        const child = page.getChild(j);
        switch (child.getType()) {
          case DocumentApp.ElementType.PARAGRAPH:
            body.appendParagraph(child.asParagraph().copy());
            break;
          case DocumentApp.ElementType.TABLE:
            body.appendTable(child.asTable().copy());
            break;
          case DocumentApp.ElementType.LIST_ITEM:
            body.appendListItem(child.asListItem().copy());
            break;
          default:
            throw new Error('樣板含有本教材未支援的元素，請使用一般段落或表格。');
        }
      }
    });
    outputDoc.saveAndClose();
    outputFile.setName((warnings.length ? '[含待確認照片] ' : '') + name);
    warnings.forEach(message => console.warn(message));
    console.log('已匯出 ' + records.length + ' 筆；待確認事項 ' + warnings.length + ' 項。');
    console.log('文件連結：' + outputFile.getUrl());
  } catch (error) {
    try { outputDoc.saveAndClose(); } catch (saveError) { console.error(saveError.message); }
    outputFile.setName('[未完成] ' + name);
    console.error('匯出未完成，請檢查副本：' + outputFile.getUrl());
    throw error;
  }
}

/**
 * 以字面文字取代標記，避免來源文字中的特殊符號被當作替換語法。
 */
function exportReplaceText_(body, marker, value) {
  const matches = [];
  let found = body.findText(marker);
  while (found) {
    matches.push(found);
    found = body.findText(marker, found);
  }
  matches.reverse().forEach(found => {
    const text = found.getElement().asText();
    const start = found.getStartOffset();
    text.deleteText(start, found.getEndOffsetInclusive());
    if (value) text.insertText(start, String(value));
  });
}

/**
 * 收集照片欄的網址，也支援儲存格文字所附的超連結，並移除重複網址。
 */
function exportPhotoLinks_(display, richText) {
  const links = String(display).match(/https?:\/\/[^\s,，;；]+/g) || [];
  if (richText) {
    const whole = richText.getLinkUrl();
    if (whole) links.push(whole);
    richText.getRuns().forEach(run => {
      if (run.getLinkUrl()) links.push(run.getLinkUrl());
    });
  }
  return [...new Set(links)];
}

/**
 * 本教材僅接受 Google 雲端硬碟圖片連結，不下載任意外部網址。
 */
function exportDrivePhotoId_(url) {
  if (!/^https:\/\/drive\.google\.com\//i.test(url)) {
    throw new Error('請使用 Google 雲端硬碟圖片分享連結');
  }
  const match = url.match(/\/d\/([A-Za-z0-9_-]+)/) || url.match(/[?&]id=([A-Za-z0-9_-]+)/);
  if (!match) throw new Error('無法辨識圖片 ID');
  return match[1];
}

/**
 * 在標記位置插入等比例縮小的圖片，保留同一段落的其他文字與照片標記。
 */
function exportInsertPhoto_(body, marker, blob) {
  let found;
  while ((found = body.findText(marker))) {
    const text = found.getElement().asText();
    const paragraph = text.getParent().asParagraph();
    const childIndex = paragraph.getChildIndex(text);
    const value = text.getText();
    const start = found.getStartOffset();
    const end = found.getEndOffsetInclusive();
    // 先插入及縮放；成功後才移除標記，以便失敗時仍能顯示提示。
    const image = paragraph.insertInlineImage(childIndex + 1, blob);
    try {
      const scale = Math.min(180 / image.getWidth(), 120 / image.getHeight(), 1);
      image.setWidth(Math.max(1, Math.round(image.getWidth() * scale)));
      image.setHeight(Math.max(1, Math.round(image.getHeight() * scale)));
    } catch (error) {
      image.removeFromParent();
      throw error;
    }
    text.setText(value.slice(0, start));
    if (value.slice(end + 1)) paragraph.insertText(childIndex + 2, value.slice(end + 1));
  }
}
```

## 四、執行並開啟成果

1. 選擇 `exportSummaryToDoc`，點選「執行」。`exportDoNotRun` 只顯示提醒，不匯出檔案。
2. 若要求新增文件及雲端硬碟存取權限，閱讀後核對功能；遇到封鎖或無法確認時請講師協助。
3. 等待執行結束，從執行記錄開啟「文件連結」，或到指定資料夾尋找新檔案。
4. 查看是否有照片待確認訊息，再核對文件成果。

每次執行會建立新的文件，不會修改來源試算表或樣板，也不會覆寫上一次匯出的文件。先用少量資料的練習副本測試，避免重複產生大量檔案。

## 五、核對成果

- [ ] 新文件位於自己指定的雲端資料夾。
- [ ] 所有非空白資料列都整理到同一份文件。
- [ ] 從第二筆起，每筆由新頁開始，順序與試算表一致。
- [ ] 樹籍編號保留前導零，日期、樹種及危害狀況正確。
- [ ] 已以實際照片取代照片標記；未提供照片或無法讀取時有明確提示。
- [ ] 樣板及來源試算表維持原樣。

**插入分頁表示下一筆從新頁開始，不保證每筆剛好一頁。**若文字較長或版面太大，單筆仍可能跨頁；請檢查樣板頁面大小、字級、段落間距與圖片排列。

---

## 補充資料與延伸閱讀

### 欄位與標記的對應

| 試算表欄位 | 樣板標記 |
| --- | --- |
| B 欄樹籍編號 | `__id__` |
| C 欄樹種 | `__species__` |
| A 欄日期 | `__date__` |
| E 欄危害狀況 | `__status__` |
| F 欄照片前四個連結 | `__photo01__`～`__photo04__` |

D 欄行政區沒有對應樣板標記，本節不匯出。腳本讀取儲存格的顯示文字，來源的日期與編號需先整理正確。

### 照片與版面

- 圖片等比例縮小至寬 180、高 120 像素以內，不放大原圖。
- 可使用 Drive 的 `/file/d/圖片ID/`、`/open?id=圖片ID` 等分享連結，不支援任意外部網站、嵌在儲存格中的圖片或 `IMAGE()` 公式。
- 照片不足四張時，第一格無照片會顯示「未提供照片」，其餘空位清除；超過四張會在記錄提醒。
- 照片讀取失敗時仍輸出其他內容，檔名前會加上「含待確認照片」，請查看記錄並人工確認。
- 照片若需穩定的二乘二排列，可將四個標記各置於二乘二表格的一格，且整個樣板不要超過一頁；本腳本也支援一般表格。

### 常見問題

| 狀況 | 先檢查 |
| --- | --- |
| ID 設定錯誤 | 三個欄位均須填 ID，不能填完整網址；來源是第三節整理後的試算表 |
| 無法複製樣板或建立檔案 | 樣板是否允許複製、資料夾是否可寫入，以及帳號與管理政策 |
| 找不到標記 | 標記是否在正文中完整輸入，大小寫與底線是否一致 |
| 照片無法載入 | 圖片連結與檔案格式是否支援，目前帳號是否能讀取；部分圖片可能需先轉為 PNG 或 JPEG |
| 多出空白頁或單筆跨頁 | 樣板是否有既有分頁、額外空白段落或過大間距，文字與圖片是否超出版面 |
| 檔名顯示「未完成」或「產生中」 | 可能發生錯誤或執行逾時；保留記錄並檢查副本，不要將其視為完整報告 |

大量資料或高解析照片可能超過執行限制。本課程先以少量資料驗證；長篇報告需另行規劃分批產生與接續處理。

### 官方參考資料

- [樣板建立副本與指定資料夾](https://developers.google.com/apps-script/reference/drive/file)
- [文件正文、段落及分頁操作](https://developers.google.com/apps-script/reference/document/body)
- [段落內插入圖片與文字](https://developers.google.com/apps-script/reference/document/paragraph)
