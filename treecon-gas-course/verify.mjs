import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadContent } from './lib/content.mjs';
import { decodeHtml, htmlText, inlineText, normalize, proseLines } from './lib/text-checks.mjs';
const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(dir, 'docs');
const course = loadContent(path.join(dir, 'content'));
const htmlFiles = ['index.html', ...course.lessons.map(lesson => `lesson-${lesson.number}.html`)];
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const hasText = (html, text, message) => assert.ok(normalize(htmlText(html)).includes(normalize(inlineText(text))), message);
let links = 0, blocks = 0, prose = 0, downloads = 0;
for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, `${file}: h1`);
  for (const key of ['示範教材連結', '練習教材連結']) assert.ok(decodeHtml(html).includes(course.site.meta[key]), `${file}: ${key}`);
  hasText(html, course.site.title, `${file}: site title`);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${file}: duplicate ids`);
  for (const [, ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^https?:/.test(ref)) continue;
    const [pathname, hash] = decodeHtml(ref).split('#');
    const target = path.join(root, decodeURIComponent(pathname || file));
    assert.ok(fs.existsSync(target), `${file}: missing ${ref}`);
    if (hash) assert.ok(fs.readFileSync(target, 'utf8').includes(`id="${hash}"`), `${file}: missing #${hash}`);
    links++;
  }
  const runtime = JSON.parse(html.match(/<script id="site-copy" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  for (const [key, value] of Object.entries(runtime)) assert.equal(value, course.site.meta[key], `${file}: runtime copy ${key}`);
  if (file === 'index.html') {
    assert.equal(normalize(htmlText(html.match(/<h1>([\s\S]*?)<\/h1>/)[1])), normalize(inlineText(course.home.title)));
    for (const [key, value] of Object.entries(course.home.meta)) {
      hasText(html, value, `index.html: ${key}`);
    }
    for (const row of course.workflow) for (const cell of row) hasText(html, cell, 'index.html: workflow table');
    const automatic = { 課程數: String(course.lessons.length).padStart(2, '0') };
    for (const row of course.facts) for (const cell of row) hasText(html, cell.replace(/\{\{([^}]+)\}\}/g, (_, key) => automatic[key]), 'index.html: facts table');
    continue;
  }
  const lesson = course.lessons.find(lesson => file === `lesson-${lesson.number}.html`);
  assert.equal(normalize(htmlText(html.match(/<h1>([\s\S]*?)<\/h1>/)[1])), normalize(inlineText(lesson.title)), `${file}: Markdown h1`);
  const brief = html.match(/<div class="lesson-brief">([\s\S]*?)<\/div><\/div>/)[1];
  hasText(brief, lesson.objective, `${file}: objective`);
  hasText(brief, lesson.preparation, `${file}: preparation`);
  hasText(html.match(/<div class="lesson-title">([\s\S]*?)<\/div>/)[1], lesson.summary, `${file}: summary`);
  hasText(html.match(/<div class="lesson-title">([\s\S]*?)<\/div>/)[1], lesson.format, `${file}: format`);
  const card = home.match(new RegExp(`<a class="lesson-card" href="${file}">([\\s\\S]*?)</a>`))[1];
  for (const value of [lesson.nav, lesson.summary, lesson.tag]) hasText(card, value, `${file}: homepage card`);
  hasText(html.match(/<h2 id="projector-title">([\s\S]*?)<\/h2>/)[1], lesson.title, `${file}: projector title`);
  const article = html.match(/<article class="lesson-content">([\s\S]*?)<\/article>/)[1];
  for (const line of proseLines(lesson.body)) {
    assert.ok(normalize(htmlText(article)).includes(normalize(line)), `${file}: missing Markdown prose: ${line}`);
    prose++;
  }
  const originalBlocks = [...lesson.body.matchAll(/^```([^\n]*)\n([\s\S]*?)\n```/gm)];
  const generatedCode = [...article.matchAll(/<code id="code-\d+"[^>]*>([\s\S]*?)<\/code>/g)].map(m => decodeHtml(m[1]));
  assert.deepEqual(generatedCode, originalBlocks.map(m => m[2]), `${file}: copyable blocks`);
  assert.equal(generatedCode.length, (article.match(/data-copy=/g) || []).length);
  blocks += generatedCode.length;
  if (lesson.download) {
    const block = originalBlocks[lesson.downloadBlock - 1];
    assert.equal(block[1], 'javascript');
    assert.equal(fs.readFileSync(path.join(root, 'assets', lesson.download), 'utf8').replace(/\r/g, ''), block[2] + '\n', `${file}: download must match Markdown code`);
    downloads++;
  }
}
console.log(`通過：${htmlFiles.length} 頁、${links} 個站內資源與錨點、${prose} 段 Markdown 文字、標題／摘要／目標／準備、${blocks} 段可複製內容及 ${downloads} 份從 Markdown 產生的下載腳本。`);
