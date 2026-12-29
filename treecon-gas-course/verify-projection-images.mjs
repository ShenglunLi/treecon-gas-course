import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderProjectionBlock, renderProjectionColumns } from './lib/projection-images.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name), destination = path.join(to, entry.name);
    if (entry.isDirectory()) copyTree(source, destination);
    else fs.copyFileSync(source, destination);
  }
}
function removeFixture(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) removeFixture(target);
    else fs.unlinkSync(target);
  }
  fs.rmdirSync(directory);
}
const temporaryBase = path.resolve(os.tmpdir());
const fixture = fs.mkdtempSync(path.join(temporaryBase, 'treecon-projection-images-'));
assert.equal(path.dirname(fixture), temporaryBase);
assert.ok(path.basename(fixture).startsWith('treecon-projection-images-'));
try {
  for (const name of ['build.mjs', 'verify.mjs']) fs.copyFileSync(path.join(root, name), path.join(fixture, name));
  for (const name of ['content', 'lib', 'docs/assets']) copyTree(path.join(root, name), path.join(fixture, name));
  const sourceDir = path.join(fixture, 'content'), outDir = path.join(fixture, 'docs');
  const imageDirectory = path.join(sourceDir, 'images', '圖示');
  fs.mkdirSync(imageDirectory, { recursive: true });
  const image = path.join(imageDirectory, '欄位 對照.png');
  fs.copyFileSync(path.join(root, 'docs/assets/treecon-white.png'), image);
  const reference = 'images/圖示/欄位 對照.png';
  const lines = ['::: projection-only', `![整理前 & 整理後](<${reference}>)`, `![另一張](images/圖示/欄位%20對照.png)`, ':::', '後段文字'];
  const options = { sourceDir, outDir };
  const parsed = renderProjectionBlock(lines, 0, options);
  assert.equal(parsed.nextIndex, 4);
  assert.ok(parsed.html.startsWith('<template data-projection-only>'));
  assert.ok(parsed.html.endsWith('</template>'));
  assert.equal((parsed.html.match(/<figure /g) || []).length, 2);
  assert.ok(parsed.html.includes('整理前 &amp; 整理後'));
  const encodedPath = 'assets/images/' + ['圖示', '欄位 對照.png'].map(encodeURIComponent).join('/');
  assert.ok(parsed.html.includes(`src="${encodedPath}"`));
  assert.deepEqual(fs.readFileSync(image), fs.readFileSync(path.join(outDir, 'assets/images/圖示/欄位 對照.png')));

  assert.throws(() => renderProjectionBlock(['::: projection-only', ':::'], 0, options), /沒有圖片/);
  assert.throws(() => renderProjectionBlock(['::: projection-only', lines[1]], 0, options), /缺少結尾/);
  assert.throws(() => renderProjectionBlock(['::: projection-only', '說明文字', ':::'], 0, options), /圖片語法/);
  for (const bad of ['images/missing.png', '../private.png', 'images/../../private.png', 'https://example.com/image.png', 'images/file.exe']) {
    assert.throws(() => renderProjectionBlock(['::: projection-only', `![示意](${bad})`, ':::'], 0, options));
  }

  const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const columnOptions = { ...options, inline: escape };
  const layouts = ['top', 'left', 'right'];
  for (const layout of layouts) {
    const columns = [`::: projection-columns layout=${layout}`, '同頁的說明文字。', '', '- 第一項', '- 第二項', `![對照圖](<${reference}>)`, ':::', '下一段'];
    const result = renderProjectionColumns(columns, 0, columnOptions);
    assert.equal(result.nextIndex, 7);
    assert.ok(result.html.includes(`data-projection-layout="${layout}"`));
    assert.ok(result.html.includes('<p>同頁的說明文字。</p>'));
    assert.ok(result.html.includes('<ul><li>第一項</li><li>第二項</li></ul>'));
    assert.equal((result.html.match(/<figure /g) || []).length, 1);
    assert.ok(result.html.indexOf('同頁的說明文字。') < result.html.indexOf('<template data-projection-columns>'));
  }
  const minimal = ['::: projection-columns', '說明', lines[1], ':::'];
  assert.ok(renderProjectionColumns(minimal, 0, columnOptions).html.includes('data-projection-layout="left"'));
  assert.throws(() => renderProjectionColumns(['::: projection-columns layout=wide', ...minimal.slice(1)], 0, columnOptions), /版型/);
  assert.throws(() => renderProjectionColumns(['::: projection-columns', lines[1], ':::'], 0, columnOptions), /缺少文字/);
  assert.throws(() => renderProjectionColumns(['::: projection-columns', '說明', ':::'], 0, columnOptions), /一張圖片/);
  assert.throws(() => renderProjectionColumns(['::: projection-columns', '說明', lines[1], lines[2], ':::'], 0, columnOptions), /一張圖片/);
  assert.throws(() => renderProjectionColumns(minimal.slice(0, -1), 0, columnOptions), /缺少結尾/);
  assert.throws(() => renderProjectionColumns(['::: projection-columns', '```javascript', ':::'], 0, columnOptions), /程式碼/);
  assert.throws(() => renderProjectionColumns(['::: projection-columns', '說明', '<!-- slide-break -->', lines[1], ':::'], 0, columnOptions), /不能分頁/);

  const lesson = path.join(sourceDir, '第二節_案例一_Google試算表資料整理.md');
  const columnsInsertion = layouts.map(layout => `::: projection-columns layout=${layout}\n圖文同頁測試 ${layout}。\n\n- **重點**\n![圖文測試](<${reference}>)\n:::`).join('\n\n');
  const insertion = `\n前段測試文字。\n${lines.slice(0, 4).join('\n')}\n後段測試文字。\n\n${columnsInsertion}\n`;
  let markdown = fs.readFileSync(lesson, 'utf8').replace(/\r/g, '');
  markdown = markdown.replace('本節直接使用準備好的腳本', '正文同步驗證：此段已由 Markdown 更新');
  markdown = markdown.replace(/^# .+/m, '# 標題同步驗證：此標題會同步至網頁及投影模式');
  markdown = markdown.replace('\n## ', `${insertion}\n## `);
  // Syntax examples inside fenced code must remain literal, even with a missing image.
  markdown += '\n```text\n::: projection-only\n![只是語法範例](images/not-present.png)\n:::\n```\n';
  fs.writeFileSync(lesson, markdown);
  for (const script of ['build.mjs', 'verify.mjs']) {
    await import(pathToFileURL(path.join(fixture, script)).href);
  }
  const html = fs.readFileSync(path.join(outDir, 'lesson-2.html'), 'utf8');
  assert.ok(html.includes('正文同步驗證：此段已由 Markdown 更新'), 'editing Markdown prose must update the generated article');
  assert.ok(!html.includes('本節直接使用準備好的腳本'), 'the superseded prose must be removed');
  assert.ok(html.includes('<h1>標題同步驗證：此標題會同步至網頁及投影模式</h1>'));
  assert.ok(html.includes('<h2 id="projector-title">標題同步驗證：此標題會同步至網頁及投影模式</h2>'));
  assert.equal((html.match(/<template data-projection-only>/g) || []).length, 1);
  assert.ok(html.indexOf('前段測試文字。') < html.indexOf('<template data-projection-only>'));
  assert.ok(html.indexOf('</template>') < html.indexOf('後段測試文字。'));
  const readingHtml = html.replace(/<template\b[\s\S]*?<\/template>/g, '');
  assert.ok(!/<img[^>]+src="assets\/images\//.test(readingHtml), 'projection images must only exist inside inert templates');
  for (const layout of layouts) {
    assert.ok(html.includes(`data-projection-layout="${layout}"`));
    assert.ok(readingHtml.includes(`圖文同頁測試 ${layout}。`), 'reading mode must retain the explanatory prose');
  }
  assert.ok(readingHtml.includes('<li><strong>重點</strong></li>'), 'column text must use the real inline Markdown renderer');

  const { paginateUnits } = createRequire(import.meta.url)('./docs/assets/projector.js');
  const imageUnit = { kind: 'image', standalone: true, group: 'example', key: 'figure' };
  const pages = paginateUnits([{ group: 'example', text: '前文' }, imageUnit, { group: 'example', text: '後文' }], {
    fits: () => true,
    split: () => { throw new Error('images must never be split'); },
  });
  assert.equal(pages.length, 3);
  assert.deepEqual(pages[1], [imageUnit]);
  const columnUnits = layouts.map(layout => ({ kind: 'columns', standalone: true, group: 'same-section', layout }));
  const columnPages = paginateUnits(columnUnits, { fits: () => true, split: () => { throw new Error('text and image must remain together'); } });
  assert.deepEqual(columnPages, columnUnits.map(unit => [unit]));
  console.log('通過：投影圖片、三種圖文同頁版型、中文檔名、錯誤提示、完整建置、一般網頁保留文字及單頁不拆分檢查。');
} finally {
  // Only remove this test's verified, uniquely created temporary directory.
  if (path.dirname(fixture) === temporaryBase && path.basename(fixture).startsWith('treecon-projection-images-')) {
    removeFixture(fixture);
  }
}
