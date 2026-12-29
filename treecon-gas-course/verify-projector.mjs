import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadContent } from './lib/content.mjs';
const root = path.dirname(fileURLToPath(import.meta.url));
const { paginateUnits, breakAt, isCodeIntroduction, groupCodeIntroductions } = createRequire(import.meta.url)('./docs/assets/projector.js');

// Test the production paginator with deterministic fit budgets. Actual font
// geometry and projection hardware remain part of the user's browser check.
const course = loadContent(path.join(root, 'content'));
const texts = course.lessons.flatMap(lesson => [...lesson.body.matchAll(/^```[^\n]*\n([\s\S]*?)\n```/gm)].map(m => m[1]));
assert.ok(texts.length > 0);
for (const capacity of [120, 340, 800]) {
  for (const maxItems of [3, 6]) {
  const units = texts.map((text, key) => ({ text, key, group: `section-${Math.floor(key / 3)}`, sourceId: `code-${key}` }));
  const pages = paginateUnits(units, {
    maxItems,
    fits: items => items.reduce((total, item) => total + item.text.length, 0) <= capacity,
    split: unit => {
      if (unit.text.length < 2) return null;
      const cut = breakAt(unit.text, capacity);
      if (cut < 1 || cut >= unit.text.length) return null;
      return [{ ...unit, text: unit.text.slice(0, cut) }, { ...unit, text: unit.text.slice(cut) }];
    },
  });
  const fragments = pages.flat();
  for (const original of units) {
    const parts = fragments.filter(part => part.key === original.key);
    assert.equal(parts.map(part => part.text).join(''), original.text, 'pagination must not lose or repeat text');
    assert.ok(parts.every(part => part.sourceId === original.sourceId), 'each copy button must retain its full source');
  }
  for (const page of pages) {
    assert.ok(page.length <= maxItems);
    assert.equal(new Set(page.map(unit => unit.group)).size, 1, 'each slide must have one heading context');
    assert.ok(page.reduce((sum, unit) => sum + unit.text.length, 0) <= capacity || page[0].overflow);
  }
  }
}
assert.deepEqual(paginateUnits([], { fits: () => true, split: () => null }), []);
assert.equal(breakAt('😀ab', 1), 0, 'do not split a surrogate pair');
const fallback = paginateUnits([{ text: 'x', group: 'a' }], { fits: () => false, split: () => null });
assert.equal(fallback[0][0].overflow, true, 'tiny viewports must retain a readable fallback');
const scripts = texts.map((text, key) => ({ kind: 'code', text, key, group: 'scripts', sourceId: `code-${key}`, scrollable: true }));
const scriptPages = paginateUnits(scripts, {
  fits: () => false,
  split: () => { throw new Error('scrollable scripts must never be split'); },
});
assert.equal(scriptPages.length, scripts.length);
scriptPages.forEach((page, index) => assert.deepEqual(page, [scripts[index]], 'preserve each complete script and copy source on one slide'));
const mixedPages = paginateUnits([
  { group: 'task', text: 'before' }, scripts[0], { group: 'task', text: 'after' },
], { fits: () => true, split: () => null });
assert.equal(mixedPages.length, 3, 'the script must have its own scrolling viewport between its instructions');
const fullPrompt = { kind: 'code', language: 'language-text', group: 'task-2', text: '請依以下規則整理資料。\n'.repeat(120), sourceId: 'full-prompt', scrollable: true };
const promptPages = paginateUnits([fullPrompt], { fits: () => false, split: () => { throw new Error('a scroll-marked prompt must not be paginated'); } });
assert.deepEqual(promptPages, [[fullPrompt]], 'keep the full prompt and its copy source on exactly one slide');
const setupStep = { kind: 'node', group: 'edit-script', key: 1, sourceBlock: 'steps-1-2', text: '回到第二節自己的練習副本。', canIntroduceCode: false };
const findStep = { kind: 'node', group: 'edit-script', key: 2, sourceBlock: 'steps-1-2', text: '開啟資料整理.gs，找到函式內的以下三行：', canIntroduceCode: isCodeIntroduction('找到函式內的以下三行：') };
const sourceCode = { kind: 'code', group: 'edit-script', key: 3, sourceId: 'original-code', scrollable: true, text: 'const ss = SpreadsheetApp.getActiveSpreadsheet();' };
const replaceStep = { kind: 'node', group: 'edit-script', key: 4, sourceBlock: 'step-3', text: '只將這三行替換為以下內容，其他程式保留：', canIntroduceCode: true };
const replacementCode = { kind: 'code', group: 'edit-script', key: 5, sourceId: 'replacement-code', scrollable: true, text: 'const ss = SpreadsheetApp.openById(sourceId);\n'.repeat(100) };
const codeSteps = [setupStep, findStep, sourceCode, replaceStep, replacementCode];
const groupedSteps = groupCodeIntroductions(codeSteps);
assert.equal(groupedSteps.length, 2, 'the two instruction/code pairs must remain two complete teaching units');
assert.deepEqual(groupedSteps[0].introduction, [setupStep, findStep], 'keep the whole preceding list with the first example');
assert.equal(groupedSteps[0].code, sourceCode);
assert.deepEqual(groupedSteps[1].introduction, [replaceStep]);
assert.equal(groupedSteps[1].code, replacementCode);
const teachingPages = paginateUnits(codeSteps, { fits: () => false, split: () => { throw new Error('instruction/code groups must use scrolling instead of splitting'); } });
assert.equal(teachingPages.length, 2);
assert.deepEqual(teachingPages.flatMap(page => [...page[0].introduction, page[0].code]), codeSteps, 'grouping must preserve instruction order and complete code');
assert.equal(teachingPages[0][0].code.sourceId, 'original-code');
assert.equal(teachingPages[1][0].code.sourceId, 'replacement-code');
assert.equal(isCodeIntroduction('以下內容:\n'), true);
assert.equal(isCodeIntroduction('已完成。'), false);
assert.equal(groupCodeIntroductions([findStep, { kind: 'break' }, sourceCode]).length, 3, 'manual page breaks must override automatic pairing');
assert.equal(groupCodeIntroductions([findStep, { ...sourceCode, group: 'next-heading' }]).length, 2, 'pairing must not cross headings');
assert.equal(groupCodeIntroductions([findStep, { ...sourceCode, scrollable: false }]).length, 2, 'explicitly split code must retain its separate behavior');
const manual = { kind: 'break', group: 'same-section' };
const beforeBreak = { text: '網址說明前的內容', group: 'same-section' };
const afterBreak = { text: '網址通常如下', group: 'same-section' };
const manualPages = paginateUnits([manual, beforeBreak, manual, manual, afterBreak, manual], {
  fits: () => true,
  split: () => { throw new Error('short text should not require splitting'); },
});
assert.deepEqual(manualPages, [[beforeBreak], [afterBreak]], 'manual breaks must override available space without introducing empty slides');
assert.deepEqual(paginateUnits([manual, manual], { fits: () => true, split: () => null }), []);
for (const lesson of course.lessons) {
  const n = lesson.number;
  const html = fs.readFileSync(path.join(root, 'docs', `lesson-${n}.html`), 'utf8');
  for (const marker of ['data-menu-open', 'aria-controls="course-menu"', 'class="course-drawer"', 'data-project-open', 'class="projector"', course.site.title, course.site.meta['英文名稱']]) assert.ok(html.includes(marker), marker);
  assert.ok(!html.includes('class="lesson-sidebar"'));
  assert.ok(!html.includes('class="card-arrow"'));
  let fenced = false, breaks = 0;
  for (const line of lesson.body.split('\n')) {
    if (line.startsWith('```')) { fenced = !fenced; continue; }
    if (!fenced && line.trim() === '<!-- slide-break -->') breaks++;
  }
  assert.equal((html.match(/<span data-slide-break hidden><\/span>/g) || []).length, breaks, `lesson-${n}: manual markers must survive the build`);
  const scrollingBlocks = [...lesson.body.matchAll(/^```[^\n]*\bscroll\b[^\n]*$/gm)].length;
  assert.equal((html.match(/<div class="code-block" data-project-scroll>/g) || []).length, scrollingBlocks, `lesson-${n}: scroll-marked prompts must survive the build`);
}
console.log(`通過：${texts.length} 段內容保留、兩組操作說明與程式碼同頁、完整複製來源、手動分頁／標題優先、空白頁及網站介面檢查。`);
