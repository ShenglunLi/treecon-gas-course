import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderProjectionBlock, renderProjectionColumns } from './lib/projection-images.mjs';
import { loadContent, required } from './lib/content.mjs';
import { renderSite } from './lib/templates.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const source = path.join(root, 'content');
const out = path.join(root, 'docs');
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
const course = loadContent(source);
const ui = key => required(course.site, key);
const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function inline(s) {
  const tokens = [];
  const hold = html => `\u0000${tokens.push(html) - 1}\u0000`;
  s = s.replace(/<br\s*\/?\s*>/gi, () => hold('<br>'));
  s = s.replace(/`([^`]+)`/g, (_, code) => hold(`<code>${esc(code)}</code>`));
  s = s.replace(/\[([^\]]+)\]\(([^\s]+)\)/g, (_, label, url) => {
    const safe = /^(https?:\/\/|#|assets\/)/.test(url) ? url : '#';
    return hold(`<a href="${esc(safe)}"${safe.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(label)}</a>`);
  });
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\u0000(\d+)\u0000/g, (_, n) => tokens[n]);
}
function markdown(md, page) {
  const lines = md.replace(/\r/g, '').split('\n');
  let html = '', toc = [], codeBlocks = [], block = 0, check = 0, section = 0, supplemental = false;
  for (let i = 0; i < lines.length;) {
    let line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('# ')) { i++; continue; }
    if (line.trim() === '<!-- slide-break -->') {
      html += '<span data-slide-break hidden></span>';
      i++; continue;
    }
    if (line.startsWith('```')) {
      const [lang, ...options] = line.slice(3).trim().split(/\s+/);
      const keepScrollable = options.includes('scroll');
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]);
      i++;
      codeBlocks.push({ language: lang, text: code.join('\n') });
      const id = `code-${++block}`;
      const lesson = course.lessons.find(lesson => lesson.number === page);
      const label = lang === 'javascript' ? ui('程式碼標籤') : code.join('').length > 120 && lesson?.meta['提示詞標籤'] || ui('可複製文字標籤');
      html += `<div class="code-block"${keepScrollable ? ' data-project-scroll' : ''}><div class="code-toolbar"><span>${esc(label)}</span><button type="button" class="outline copy" data-copy="${id}" aria-label="${esc(ui('複製按鈕文字'))}${esc(label)}">${esc(ui('複製按鈕文字'))}</button></div><pre tabindex="0"><code id="${id}" class="${lang === 'javascript' ? 'language-js' : 'language-text'}">${esc(code.join('\n'))}</code></pre></div>`;
      continue;
    }
    if (line.trim() === '::: projection-only') {
      const projection = renderProjectionBlock(lines, i, { sourceDir: source, outDir: out });
      html += projection.html;
      i = projection.nextIndex;
      continue;
    }
    if (/^::: projection-columns(?:\s|$)/.test(line.trim())) {
      const projection = renderProjectionColumns(lines, i, { sourceDir: source, outDir: out, inline });
      html += projection.html;
      i = projection.nextIndex;
      continue;
    }
    const heading = line.match(/^(#{2,4}) (.+)/);
    if (heading) {
      const badge = heading[2].match(/\s+【([^】]+)】$/);
      const level = heading[1].length, text = badge ? heading[2].slice(0, badge.index) : heading[2], id = `section-${++section}`;
      if (level === 2 && /補充資料/.test(text)) {
        html += `<details class="supplement"><summary>${inline(text)}<span>${esc(ui('補充展開文字'))}</span></summary><div class="supplement-body">`;
        supplemental = true;
      } else {
        if (level === 2) toc.push({ id, text: text.replace(/^[一二三四五六七八九十]+、/, '') });
        html += `<h${level} id="${id}">${inline(text)}${badge ? `<span class="badge">${esc(badge[1])}</span>` : ''}</h${level}>`;
      }
      i++; continue;
    }
    if (/^\|/.test(line) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i+1])) {
      const cells = s => s.trim().replace(/^\||\|$/g, '').split('|').map(s => s.trim());
      html += `<div class="table-wrap" tabindex="0"><table><thead><tr>${cells(line).map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>`;
      for (i += 2; i < lines.length && /^\|/.test(lines[i]); i++) html += `<tr>${cells(lines[i]).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`;
      html += '</tbody></table></div>'; continue;
    }
    if (/^---+$/.test(line.trim())) { html += '<hr>'; i++; continue; }
    if (/^>/.test(line)) { html += `<aside class="notice">${inline(line.replace(/^>\s*/, ''))}</aside>`; i++; continue; }
    if (/^\s*(- |\d+\. )/.test(line)) {
      const ordered = /^\d+\./.test(line), tag = ordered ? 'ol' : 'ul';
      const firstNumber = ordered ? Number(line.match(/^\d+/)[0]) : 1;
      html += `<${tag}${ordered && firstNumber !== 1 ? ` start="${firstNumber}"` : ''}>`;
      while (i < lines.length && (ordered ? /^\d+\. / : /^- /).test(lines[i])) {
        const item = lines[i].replace(/^(?:- |\d+\. )/, '');
        if (/^\[[ x]\] /.test(item)) html += `<li class="check-item"><label><input type="checkbox" data-check="${page}-${++check}" ${item.startsWith('[x]') ? 'checked' : ''}><span>${inline(item.slice(4))}</span></label></li>`;
        else html += `<li>${inline(item)}</li>`;
        i++;
      }
      html += `</${tag}>`; continue;
    }
    const p = [line];
    for (i++; i < lines.length && lines[i].trim() && !/^(#{1,4} |```|\||- |\d+\. |---|>)/.test(lines[i]) && !/^::: projection-(?:only|columns)(?:\s|$)/.test(lines[i].trim()) && lines[i].trim() !== '<!-- slide-break -->'; i++) p.push(lines[i]);
    html += `<p>${inline(p.join(' '))}</p>`;
  }
  if (supplemental) html += '</div></details>';
  return { html, toc, check, codeBlocks };
}
const rendered = renderSite({ course, inline, markdown, escapeHtml: esc });
// Render every page before writing output so malformed teaching metadata cannot
// leave only some HTML pages updated.
for (const [filename, html] of rendered.pages) fs.writeFileSync(path.join(out, filename), html);
for (const [filename, code] of rendered.downloads) fs.writeFileSync(path.join(out, 'assets', filename), code);
console.log('已從 Markdown 產生首頁與 ' + course.lessons.length + ' 節課程：' + out);
