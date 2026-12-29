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
