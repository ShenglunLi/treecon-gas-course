import fs from 'node:fs';
import path from 'node:path';

const escapeHtml = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function imageMarkup(alt, reference, { sourceDir, outDir }) {
  let relative;
  try { relative = decodeURIComponent(reference); }
  catch { throw new Error(`圖片路徑的網址編碼無效：${reference}`); }
  if (!relative.startsWith('images/') || /[\\?#\u0000]/.test(relative)) {
    throw new Error(`投影圖片請使用 content/images/ 內的相對路徑，例如 images/flow.png：${reference}`);
  }
  const imagesRoot = path.resolve(sourceDir, 'images');
  const imagePath = path.resolve(sourceDir, relative);
  const inside = path.relative(imagesRoot, imagePath);
  if (!inside || inside === '..' || inside.startsWith(`..${path.sep}`) || path.isAbsolute(inside)) {
    throw new Error(`圖片路徑超出 content/images/：${reference}`);
  }
  if (!/\.(?:png|jpe?g|webp|gif|svg|avif)$/i.test(imagePath)) {
    throw new Error(`不支援的圖片格式：${reference}`);
  }
  if (!fs.existsSync(imagePath) || !fs.statSync(imagePath).isFile()) {
    throw new Error(`找不到投影圖片：${imagePath}`);
  }
  const realRelative = path.relative(fs.realpathSync(imagesRoot), fs.realpathSync(imagePath));
  if (realRelative === '..' || realRelative.startsWith(`..${path.sep}`) || path.isAbsolute(realRelative)) {
    throw new Error(`圖片連結超出 content/images/：${reference}`);
  }
  const normalized = `images/${inside.split(path.sep).join('/')}`;
  const destination = path.join(outDir, 'assets', normalized);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(imagePath, destination);
  const src = `assets/${normalized.split('/').map(encodeURIComponent).join('/')}`;
  const caption = alt ? `<figcaption>${escapeHtml(alt)}</figcaption>` : '';
  return `<figure class="projection-figure"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" decoding="async">${caption}</figure>`;
}

export function renderProjectionBlock(lines, start, options) {
  const figures = [];
  let end = start + 1;
  for (; end < lines.length && lines[end].trim() !== ':::'; end++) {
    const line = lines[end].trim();
    if (!line) continue;
    const image = line.match(/^!\[([^\]]*)\]\((?:<([^>]+)>|(.+?))\)$/);
    if (!image) {
      throw new Error(`projection-only 第 ${end + 1} 行請使用獨立的圖片語法：![圖片說明](images/flow.png)`);
    }
    figures.push(imageMarkup(image[1], (image[2] || image[3]).trim(), options));
  }
  if (end === lines.length) throw new Error(`第 ${start + 1} 行的 ::: projection-only 缺少結尾 :::`);
  if (!figures.length) throw new Error(`第 ${start + 1} 行的 projection-only 區塊沒有圖片`);
  // Templates have no layout box and do not load images in ordinary reading mode.
  return { html: `<template data-projection-only>${figures.join('')}</template>`, nextIndex: end + 1 };
}

function columnText(lines, inline) {
  let html = '';
  for (let i = 0; i < lines.length;) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }
    const heading = line.match(/^#{2,4}\s+(.+)$/);
    if (heading) { html += `<h3>${inline(heading[1])}</h3>`; i++; continue; }
    const ordered = /^\d+\.\s+/.test(line);
    if (ordered || /^-\s+/.test(line)) {
      const tag = ordered ? 'ol' : 'ul';
      const start = ordered ? ` start="${Number(line.match(/^\d+/)[0])}"` : '';
      html += `<${tag}${start}>`;
      while (i < lines.length && (ordered ? /^\d+\.\s+/ : /^-\s+/).test(lines[i].trim())) {
        html += `<li>${inline(lines[i++].trim().replace(/^(?:-\s+|\d+\.\s+)/, ''))}</li>`;
      }
      html += `</${tag}>`; continue;
    }
    const paragraph = [line];
    for (i++; i < lines.length && lines[i].trim() && !/^(?:#{2,4}\s+|-\s+|\d+\.\s+)/.test(lines[i].trim()); i++) paragraph.push(lines[i].trim());
    html += `<p>${inline(paragraph.join(' '))}</p>`;
  }
  return html;
}

export function renderProjectionColumns(lines, start, options) {
  const opening = lines[start].trim().match(/^::: projection-columns(?:\s+layout=(top|left|right))?$/);
  if (!opening) throw new Error(`第 ${start + 1} 行的 projection-columns 版型請使用 layout=top、layout=left 或 layout=right`);
  const layout = opening[1] || 'left';
  const text = [], images = [];
  let end = start + 1;
  for (; end < lines.length && lines[end].trim() !== ':::'; end++) {
    const line = lines[end].trim();
    const image = line.match(/^!\[([^\]]*)\]\((?:<([^>]+)>|(.+?))\)$/);
    if (image) { images.push(image); continue; }
    if (line === '<!-- slide-break -->') throw new Error(`projection-columns 第 ${end + 1} 行：圖文同頁區塊內不能分頁，請將 slide-break 放在整個區塊之前或之後`);
    if (/^(?:```|\||:::|#\s)/.test(line)) throw new Error(`projection-columns 第 ${end + 1} 行：請使用段落、清單或 ##～#### 小標，程式碼與表格請放在區塊外`);
    if (line.startsWith('![')) throw new Error(`projection-columns 第 ${end + 1} 行：圖片請使用獨立一行的 ![說明](images/flow.png)`);
    text.push(lines[end]);
  }
  if (end === lines.length) throw new Error(`第 ${start + 1} 行的 ::: projection-columns 缺少結尾 :::`);
  if (images.length !== 1) throw new Error(`第 ${start + 1} 行的 projection-columns 需要且只能有一張圖片`);
  if (!text.some(line => line.trim())) throw new Error(`第 ${start + 1} 行的 projection-columns 缺少文字，只有圖片請使用 projection-only`);
  const image = images[0];
  const figure = imageMarkup(image[1], (image[2] || image[3]).trim(), options);
  const body = columnText(text, options.inline);
  // Reading mode keeps the prose; the inert image is cloned only for projection.
  return { html: `<div class="projection-columns-source" data-projection-layout="${layout}"><div class="projection-column-text">${body}</div><template data-projection-columns>${figure}</template></div>`, nextIndex: end + 1 };
}
