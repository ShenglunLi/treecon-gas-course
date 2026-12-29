import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadContent, readDocument } from './lib/content.mjs';
import { htmlText, normalize } from './lib/text-checks.mjs';
import { withTestFixture } from './lib/test-fixture.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const writeDocument = (directory, document) => {
  const fields = Object.entries(document.meta).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n');
  fs.writeFileSync(path.join(directory, document.filename), `---\n${fields}\n---\n\n# ${document.title}\n\n${document.body}\n`);
};

await withTestFixture(root, 'treecon-content-sync-', async fixture => {
  const directory = path.join(fixture, 'content');
  const original = loadContent(directory);
  const expected = [];
  for (const lesson of original.lessons) {
    const document = readDocument(directory, lesson.filename);
    const n = lesson.number;
    document.title = `同步測試第 ${n} 節主標題`;
    Object.assign(document.meta, {
      導覽標題: `同步導覽 ${n}`, 摘要: `同步摘要 **第 ${n} 節**`,
      學習目標: `同步目標 ${n}`, 準備項目: `同步準備 ${n}：試算表 & 帳號`,
      課程形式: `同步形式 ${n}`, 卡片標籤: `同步卡片標籤 ${n}`,
    });
    document.body = `同步正文第 ${n} 節。\n<!-- slide-break -->\n` + document.body.replace('```javascript\n', '```javascript\n// Markdown 下載同步測試\n');
    if (n === 3) document.body += '\n```text\n<!-- slide-break -->\n```\n\n3. 編號接續測試：\n\n```javascript\nconst example = true;\n```\n\n4. 下一個操作。\n\n```text scroll\n完整提示詞不分頁測試。\n```\n';
    writeDocument(directory, document);
    expected.push(document);
  }
  const homepage = readDocument(directory, '首頁.md');
  homepage.title = '同步首頁<br>**新主標**';
  homepage.meta['封面副標題'] = '同步首頁副標題';
  homepage.meta['課程目錄標題'] = '同步課程目錄標題';
  homepage.meta['封面說明'] = '第一行新說明\n第二行新說明';
  homepage.body = homepage.body.replace('COLLECT', 'SYNC').replace('樹木巡檢資料', '同步流程第一步');
  writeDocument(directory, homepage);
  const site = readDocument(directory, '網站設定.md');
  site.title = '同步網站名稱';
  site.meta['英文名稱'] = 'SYNC WORKSHOP';
  site.meta['頁尾標語'] = '同步頁尾標語';
  site.meta['課程目錄文字'] = '同步選單名稱';
  site.meta['完整複製文字'] = '同步完整複製按鈕';
  writeDocument(directory, site);
  await import(pathToFileURL(path.join(fixture, 'build.mjs')).href);
  await import(pathToFileURL(path.join(fixture, 'verify.mjs')).href);
  const homeHtml = fs.readFileSync(path.join(fixture, 'docs/index.html'), 'utf8');
  for (const value of ['同步首頁', '新主標', '同步首頁副標題', '同步課程目錄標題', '第一行新說明', '第二行新說明', 'SYNC', '同步流程第一步']) assert.ok(htmlText(homeHtml).includes(value), value);
  for (const document of expected) {
    const number = Number(document.meta['節次']);
    const html = fs.readFileSync(path.join(fixture, `docs/lesson-${number}.html`), 'utf8');
    assert.equal(htmlText(html.match(/<h1>([\s\S]*?)<\/h1>/)[1]), document.title);
    assert.equal(htmlText(html.match(/<h2 id="projector-title">([\s\S]*?)<\/h2>/)[1]), document.title);
    const card = homeHtml.match(new RegExp(`<a class="lesson-card" href="lesson-${number}.html">([\\s\\S]*?)</a>`))[1];
    assert.ok(normalize(htmlText(card)).includes(`同步摘要第${number}節`));
    assert.ok(html.includes('同步網站名稱'));
    assert.ok(html.includes('同步選單名稱'));
    assert.ok(html.includes('同步正文第 ' + number + ' 節。'));
    assert.ok(html.includes(`同步正文第 ${number} 節。</p><span data-slide-break hidden></span>`), 'manual breaks must be recognized without blank lines');
    if (number === 3) assert.ok(html.includes('&lt;!-- slide-break --&gt;'), 'a marker inside fenced code must remain literal');
    if (number === 3) {
      assert.ok(html.includes('<ol start="3"><li>編號接續測試：</li></ol>'), 'numbered instructions must keep their original number before code');
      assert.ok(html.includes('<ol start="4"><li>下一個操作。</li></ol>'), 'numbered instructions must continue after code');
      assert.ok(/<div class="code-block" data-project-scroll>[\s\S]*?<code id="code-\d+" class="language-text">完整提示詞不分頁測試。<\/code>/.test(html), 'scroll syntax must keep the text language and full prompt');
    }
    const runtime = JSON.parse(html.match(/<script id="site-copy" type="application\/json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(runtime['完整複製文字'], '同步完整複製按鈕');
    if (document.meta['下載檔名']) assert.ok(fs.readFileSync(path.join(fixture, 'docs/assets', document.meta['下載檔名']), 'utf8').includes('// Markdown 下載同步測試'));
  }
  const beforeFailure = fs.readFileSync(path.join(fixture, 'docs/lesson-1.html'), 'utf8');
  delete expected[0].meta['學習目標'];
  writeDocument(directory, expected[0]);
  await assert.rejects(import(pathToFileURL(path.join(fixture, 'build.mjs')).href + '?missing-field'), /學習目標/);
  assert.equal(fs.readFileSync(path.join(fixture, 'docs/lesson-1.html'), 'utf8'), beforeFailure, 'invalid metadata must not partially rewrite HTML');
});
console.log('通過：只改 Markdown 即可同步六節標題、摘要、目標、準備、首頁卡片、選單、投影標題、網站文案及下載腳本；缺漏欄位會停止建置。');
