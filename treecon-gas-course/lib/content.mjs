import fs from 'node:fs';
import path from 'node:path';

export function parseDocument(text, filename = 'Markdown') {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n');
  const meta = {};
  let index = 0;
  if (lines[0] === '---') {
    for (index = 1; index < lines.length && lines[index] !== '---'; index++) {
      if (!lines[index].trim() || lines[index].trimStart().startsWith('#')) continue;
      const field = lines[index].match(/^([^\s:][^:]*):\s*(.*)$/);
      if (!field) throw new Error(`${filename} 第 ${index + 1} 行：設定請使用「欄位: 內容」`);
      const key = field[1].trim();
      if (Object.hasOwn(meta, key)) throw new Error(`${filename}：欄位「${key}」重複`);
      let value = field[2].trim();
      if (value === '|' || value === '>') {
        const folded = value === '>', parts = [];
        while (index + 1 < lines.length && /^\s+/.test(lines[index + 1])) parts.push(lines[++index].replace(/^ {2}/, ''));
        value = parts.join(folded ? ' ' : '\n');
      } else if (value.startsWith('"')) {
        try { value = JSON.parse(value); } catch { throw new Error(`${filename}：「${key}」的雙引號格式有誤`); }
      } else if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1).replaceAll("''", "'");
      if (typeof value !== 'string') throw new Error(`${filename}：「${key}」請填入文字`);
      meta[key] = value;
    }
    if (index >= lines.length) throw new Error(`${filename}：設定區缺少結尾 ---`);
    index++;
  }
  while (index < lines.length && !lines[index].trim()) index++;
  if (!lines[index]?.startsWith('# ')) throw new Error(`${filename}：請在設定區後加入「# 網頁標題」`);
  const title = lines[index].slice(2).trim();
  if (!title) throw new Error(`${filename}：網頁標題不可空白`);
  return { meta, title, body: lines.slice(index + 1).join('\n').trim(), filename };
}

export function readDocument(directory, filename) {
  return parseDocument(fs.readFileSync(path.join(directory, filename), 'utf8'), filename);
}

export function required(document, key) {
  const value = document.meta[key];
  if (!value?.trim()) throw new Error(`${document.filename}：缺少欄位「${key}」`);
  return value;
}

function positiveInteger(document, key) {
  const value = required(document, key);
  if (!/^\d+$/.test(value) || Number(value) < 1) throw new Error(`${document.filename}：「${key}」請填入正整數`);
  return Number(value);
}

export function tableRows(document, section, columns) {
  const lines = document.body.split('\n');
  const start = lines.findIndex(line => line.trim() === `## ${section}`);
  if (start < 0) throw new Error(`${document.filename}：缺少「## ${section}」表格`);
  const rows = [];
  for (let i = start + 1; i < lines.length && !lines[i].startsWith('## '); i++) {
    if (!lines[i].startsWith('|')) continue;
    const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
    if (cells.every(cell => /^:?-+:?$/.test(cell))) continue;
    if (cells.length !== columns) throw new Error(`${document.filename}：「${section}」每列需有 ${columns} 欄`);
    rows.push(cells);
  }
  if (rows.length < 2) throw new Error(`${document.filename}：「${section}」請填入表頭與內容`);
  return rows.slice(1);
}

export function loadContent(directory) {
  const site = readDocument(directory, '網站設定.md');
  const home = readDocument(directory, '首頁.md');
  const lessons = [];
  for (const file of fs.readdirSync(directory).filter(file => /^第.*\.md$/.test(file))) {
    const document = readDocument(directory, file);
    const number = positiveInteger(document, '節次');
    const lesson = { ...document, number, nav: required(document, '導覽標題'), summary: required(document, '摘要'),
      format: required(document, '課程形式'), tag: required(document, '卡片標籤'),
      objective: required(document, '學習目標'), preparation: required(document, '準備項目'),
      notice: document.meta['課程提醒'] || '', download: document.meta['下載檔名'] || '',
      downloadLabel: document.meta['下載按鈕'] || '', downloadBlock: Number(document.meta['下載程式碼區塊'] || 1) };
    if (lesson.download && (!/^[^/\\]+\.gs$/.test(lesson.download) || !Number.isInteger(lesson.downloadBlock) || lesson.downloadBlock < 1 || !lesson.downloadLabel)) {
      throw new Error(`${file}：下載設定需包含 .gs 檔名、下載按鈕與正整數區塊編號`);
    }
    lessons.push(lesson);
  }
  lessons.sort((a, b) => a.number - b.number);
  if (!lessons.length || lessons.some((lesson, i) => lesson.number !== i + 1)) throw new Error('課程節次必須從 1 開始連續且不可重複');
  return { site, home, lessons,
    workflow: tableRows(home, '流程預覽', 4), facts: tableRows(home, '課程特色', 2) };
}

export function ordinal(number) {
  return `第${['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][number] || number}節`;
}
