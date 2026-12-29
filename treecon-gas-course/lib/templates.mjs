import { ordinal, required } from './content.mjs';

export function renderSite({ course, inline, markdown, escapeHtml: e }) {
  const { site, home, lessons, workflow, facts } = course;
  const s = key => required(site, key);
  const h = key => required(home, key);
  const lineBreaks = value => value.split('\n').map(inline).join('<br>');
  const label = number => `${s('英文課程標記')} ${String(number).padStart(2, '0')}`;
  const lessonUrl = lesson => `lesson-${lesson.number}.html`;
  const runtimeKeys = ['已複製按鈕文字', '複製成功訊息', '手動複製訊息', '目標準備副標', '選讀副標', '完整程式碼格式', '完整提示詞格式', '程式碼範圍格式', '接續標記', '完整複製文字', '捲動程式碼說明', '捲動提示詞說明', '圖片載入失敗訊息', '表格欄位格式', '步驟前綴格式', '內容捲動提示', '程式碼捲動提示', '提示詞捲動提示', '全螢幕備援文字', '退出全螢幕文字', '全螢幕文字'];
  const runtimeCopy = JSON.stringify(Object.fromEntries(runtimeKeys.map(key => [key, s(key)]))).replaceAll('<', '\\u003c');
  const url = value => {
    if (!/^(https?:\/\/|#|assets\/|lesson-\d+\.html|index\.html)/.test(value)) throw new Error(`不支援的網站連結：${value}`);
    return e(value);
  };
  const header = current => `<a class="skip" href="#main">${e(s('跳至內容文字'))}</a>
    <header class="header"><div class="header-inner">
      <a class="brand" href="index.html" aria-label="${e(s('首頁入口說明'))}"><img src="assets/treecon-white.png" alt="${e(s('LOGO說明'))}" width="190" height="60"><span class="brand-divider"></span><span class="brand-label">${e(site.title)}<small>${e(s('英文名稱'))}</small></span></a>
      ${current ? `<div class="view-tools"><button class="outline menu-toggle" type="button" data-menu-open aria-controls="course-menu" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>${e(s('課程目錄文字'))}</button><button class="outline" type="button" data-project-open>${e(s('投影按鈕文字'))}</button></div>`
        : `<nav class="header-nav" aria-label="${e(s('主要導覽說明'))}"><a href="index.html" aria-current="page">${e(s('課程總覽文字'))}</a><a href="index.html#curriculum">${e(s('課程目錄文字'))}</a></nav>`}
      <div class="materials" aria-label="${e(s('教材區說明'))}"><a class="outline" href="${url(s('示範教材連結'))}" target="_blank" rel="noopener noreferrer">${e(s('示範教材文字'))}</a><a class="outline" href="${url(s('練習教材連結'))}" target="_blank" rel="noopener noreferrer">${e(s('練習教材文字'))}</a></div>
    </div></header>`;
  const footer = `<footer class="footer"><a href="index.html">${e(s('品牌名稱'))} <span>${e(site.title)}</span></a><p>${inline(s('頁尾標語'))}</p><span>${e(s('頁尾英文'))}</span></footer><div class="toast" role="status" aria-live="polite"></div>`;
  const shell = (title, content, current = 0) => `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="description" content="${e(s('網站描述'))}"><title>${e(title)}｜${e(s('品牌名稱'))} ${e(site.title)}</title><link rel="icon" href="assets/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="assets/style.css"><link rel="stylesheet" href="assets/classroom.css"><script id="site-copy" type="application/json">${runtimeCopy}</script><script src="assets/app.js" defer></script>${current ? '<script src="assets/projector.js" defer></script>' : ''}</head><body>${header(current)}${content}${footer}</body></html>`;
  const cards = lessons.map(lesson => `<a class="lesson-card" href="${lessonUrl(lesson)}"><div class="card-meta"><span>${e(label(lesson.number))}</span></div><div class="card-number">${String(lesson.number).padStart(2, '0')}</div><h3>${inline(lesson.nav)}</h3><p>${inline(lesson.summary)}</p><div class="card-bottom"><span>${inline(lesson.tag)}</span></div></a>`).join('');
  const variables = { 課程數: String(lessons.length).padStart(2, '0') };
  const interpolate = text => text.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(variables, key)) throw new Error(`首頁.md：未知的自動數值 {{${key}}}`);
    return variables[key];
  });
  const homepage = `<main id="main">
    <section class="hero"><div class="hero-main"><p class="eyebrow"><span class="signal"></span>${e(h('封面標記'))}</p><h1>${inline(home.title)}</h1><p class="hero-description">${inline(h('封面副標題'))}</p><p class="hero-detail">${lineBreaks(h('封面說明'))}</p><div class="hero-actions"><a class="outline" href="${lessonUrl(lessons[0])}">${e(h('開始按鈕'))}</a><a class="text-link" href="#curriculum">${e(h('探索按鈕'))}</a></div></div>
    <div class="workflow-panel"><div class="panel-top"><span><span class="signal"></span> ${e(h('流程標記'))}</span><span>01 — ${String(workflow.length).padStart(2, '0')}</span></div><div class="flow-line"></div>${workflow.map((row, i) => `<div class="flow-node"><span class="node-icon">${String(i + 1).padStart(2, '0')}</span><div><small>${inline(row[0])}</small><h3>${inline(row[1])}</h3><p>${inline(row[2])}</p></div><span class="node-state">${inline(row[3])}</span></div>`).join('')}<div class="panel-bottom"><span class="signal"></span>${inline(h('流程結語'))}<span>${e(h('流程技術標籤'))}</span></div></div></section>
    <div class="hero-facts">${facts.map(([value, description]) => `<div><strong>${inline(interpolate(value))}</strong><span>${inline(interpolate(description))}</span></div>`).join('')}</div>
    <section class="intro-strip"><span class="eyebrow">${e(h('學習方式標記'))}</span><p>${h('學習方式說明').split('\n').map(inline).join('<br class="mobile-break">')}</p><span>${inline(h('學習方式流程'))}</span></section>
    <section id="curriculum" class="curriculum"><div class="section-heading"><div><p class="eyebrow">${e(h('課程目錄標記'))}</p><h2>${inline(h('課程目錄標題'))}</h2></div><p>${inline(h('課程目錄說明'))}</p></div><div class="lesson-grid">${cards}</div></section>
    <section class="closing"><span class="eyebrow">${e(h('結尾標記'))}</span><h2>${inline(h('結尾標題'))}</h2><p>${inline(h('結尾說明'))}</p><a class="outline" href="${lessonUrl(lessons[0])}">${e(h('結尾按鈕'))}</a></section></main>`;
  const pages = new Map([['index.html', shell(h('分頁標題'), homepage)]]), downloads = new Map();
  lessons.forEach((lesson, index) => {
    const n = lesson.number, parsed = markdown(lesson.body, n);
    if (lesson.download) {
      const block = parsed.codeBlocks[lesson.downloadBlock - 1];
      if (!block || block.language !== 'javascript') throw new Error(`${lesson.filename}：下載程式碼區塊必須指向 javascript 程式碼`);
      if (downloads.has(lesson.download)) throw new Error(`下載檔名重複：${lesson.download}`);
      downloads.set(lesson.download, block.text + '\n');
    }
    const side = `<dialog class="course-drawer" id="course-menu" aria-labelledby="menu-title"><div class="drawer-top"><h2 id="menu-title">${e(s('課程目錄文字'))}</h2><button class="outline" type="button" data-menu-close aria-label="${e(s('收合目錄說明'))}">${e(s('關閉目錄文字'))}</button></div><a class="back-link" href="index.html#curriculum">${e(s('課程總覽文字'))}</a><nav aria-label="${e(s('課程導覽說明'))}">${lessons.map(other => `<a href="${lessonUrl(other)}" ${n === other.number ? 'aria-current="page"' : ''}><span>${String(other.number).padStart(2, '0')}</span>${inline(other.nav)}</a>`).join('')}</nav><div class="sidebar-note"><span class="signal"></span>${inline(s('目錄提醒'))}</div></dialog>`;
    const toc = `<details class="toc"><summary>${e(s('本節目錄文字'))}<span aria-hidden="true">＋</span></summary><nav aria-label="${e(s('本節導覽說明'))}">${parsed.toc.map(t => `<a href="#${t.id}">${e(t.text)}</a>`).join('')}</nav><a class="toc-help" href="${url(s('常見問題連結'))}">${e(s('常見問題文字'))}</a></details>`;
    const download = lesson.download ? `<div class="downloads"><a class="outline" href="assets/${encodeURIComponent(lesson.download)}" download>${e(lesson.downloadLabel)}</a></div>` : '';
    const content = `<main id="main" class="lesson-layout">${side}<div class="lesson-main"><div class="breadcrumb"><a href="index.html">${e(s('課程總覽文字'))}</a><span>/</span><span>${ordinal(n)}</span></div><div class="lesson-title"><p class="eyebrow">${e(label(n))} <span>／ ${e(lesson.format)}</span></p><h1>${inline(lesson.title)}</h1><p>${inline(lesson.summary)}</p></div><div class="lesson-brief"><div><span>${e(s('目標標籤'))}</span><p>${inline(lesson.objective)}</p></div><div><span>${e(s('準備標籤'))}</span><p>${inline(lesson.preparation)}</p></div></div>${lesson.notice ? `<aside class="notice">${inline(lesson.notice)}</aside>` : ''}${download}${toc}<article class="lesson-content">${parsed.html}</article>${parsed.check ? `<div class="check-progress" data-total="${parsed.check}"><span>${e(s('成果標籤'))}</span><strong id="check-count">0 / ${parsed.check}</strong><p>${e(s('成果儲存提醒'))}</p></div>` : ''}<nav class="lesson-pagination" aria-label="${e(s('切換課程說明'))}">${index ? `<a class="outline" href="${lessonUrl(lessons[index - 1])}">${e(s('上一節文字'))}：${inline(lessons[index - 1].nav)}</a>` : `<a class="outline" href="index.html">${e(s('課程總覽文字'))}</a>`}${index < lessons.length - 1 ? `<a class="outline" href="${lessonUrl(lessons[index + 1])}">${e(s('下一節文字'))}：${inline(lessons[index + 1].nav)}</a>` : `<a class="outline" href="index.html#curriculum">${e(s('回總覽文字'))}</a>`}</nav></div></main>`;
    const projection = `<dialog class="projector" aria-labelledby="projector-title" aria-describedby="projector-help"><div class="projection-shell"><div class="projection-top"><img src="assets/treecon-white.png" alt="${e(s('品牌名稱'))}" width="160" height="51"><span>${ordinal(n)}・${inline(lesson.nav)}</span><button class="outline" type="button" data-project-close>${e(s('返回講義文字'))}</button></div><div class="projection-heading"><p class="eyebrow" id="projector-kicker">${e(label(n))}</p><h2 id="projector-title">${inline(lesson.title)}</h2></div><div class="projection-body" tabindex="0" aria-label="${e(s('講解內容說明'))}"></div><div class="projection-bottom"><div class="projection-controls"><label class="projection-jump">${e(s('段落標籤'))}<select aria-label="${e(s('段落選單說明'))}"></select></label><div class="projection-paging"><button class="outline" type="button" data-project-prev aria-label="${e(s('上一張文字'))}">${e(s('上一張文字'))}</button><output class="projection-count" aria-live="polite"></output><button class="outline" type="button" data-project-next aria-label="${e(s('下一張文字'))}">${e(s('下一張文字'))}</button></div><button class="outline" type="button" data-project-fullscreen>${e(s('全螢幕文字'))}</button></div><p id="projector-help">${e(s('投影快捷鍵說明'))}</p></div></div></dialog>`;
    pages.set(lessonUrl(lesson), shell(`${ordinal(n)}：${lesson.nav}`, content + projection, n));
  });
  return { pages, downloads };
}
