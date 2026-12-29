/* Pure pagination is also exported for the content-preservation checks. */
(function (host) {
  function breakAt(text, limit) {
    const max = Math.max(1, Math.min(text.length - 1, limit));
    // Keep a surrogate pair together when a long line is split.
    let cut = max;
    if (/[\uD800-\uDBFF]/.test(text[cut - 1]) && /[\uDC00-\uDFFF]/.test(text[cut])) cut--;
    if (cut < 1) return 0;
    const prefix = text.slice(0, cut);
    const newline = prefix.lastIndexOf('\n');
    if (newline >= cut * .45) return newline + 1;
    // Prefer a complete sentence or clause; do not discard whitespace.
    const matches = [...prefix.matchAll(/[。！？；，、：\s]/g)];
    const last = matches.at(-1)?.index;
    return last !== undefined && last >= cut * .65 ? last + 1 : cut;
  }

  function isCodeIntroduction(text) {
    return /[:：]\s*$/.test(text);
  }

  function groupCodeIntroductions(units) {
    const grouped = [];
    for (const unit of units) {
      const previous = grouped.at(-1);
      if (unit.kind === 'code' && unit.scrollable && previous?.kind === 'node'
        && previous.canIntroduceCode && previous.group === unit.group) {
        let start = grouped.length - 1;
        while (start > 0 && previous.sourceBlock !== undefined
          && grouped[start - 1].kind === 'node' && grouped[start - 1].group === unit.group
          && grouped[start - 1].sourceBlock === previous.sourceBlock) start--;
        const introduction = grouped.splice(start);
        grouped.push({ ...unit, kind: 'code-group', key: introduction[0].key, introduction, code: unit });
      } else grouped.push(unit);
    }
    return grouped;
  }

  function paginateUnits(units, { fits, split, maxItems = 3 }) {
    const queue = groupCodeIntroductions(units), pages = [];
    let page = [];
    const flush = () => { if (page.length) pages.push(page); page = []; };
    for (let i = 0; i < queue.length; i++) {
      const unit = queue[i];
      if (unit.kind === 'break') {
        flush(); continue;
      }
      if (unit.scrollable || unit.standalone) {
        // Whole scripts keep their lead-in instructions on the same slide.
        flush(); pages.push([unit]); continue;
      }
      if (page.length && (page[0].group !== unit.group || page.length >= maxItems)) flush();
      if (fits([...page, unit])) { page.push(unit); continue; }
      if (page.length) { flush(); i--; continue; }
      const pieces = split(unit, candidate => fits([candidate]));
      if (pieces && pieces.length === 2) {
        queue.splice(i, 1, ...pieces); i--; continue;
      }
      // Tiny/zoomed viewports keep a scrollable fallback; never hide content.
      page.push({ ...unit, overflow: true }); flush();
    }
    flush();
    return pages;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { breakAt, paginateUnits, isCodeIntroduction, groupCodeIntroductions };
    return;
  }

  const dialog = document.querySelector('.projector');
  if (!dialog) return;
  const body = dialog.querySelector('.projection-body');
  const title = dialog.querySelector('#projector-title');
  const kicker = dialog.querySelector('#projector-kicker');
  const count = dialog.querySelector('.projection-count');
  const jump = dialog.querySelector('select');
  const prev = dialog.querySelector('[data-project-prev]');
  const next = dialog.querySelector('[data-project-next]');
  const fullscreen = dialog.querySelector('[data-project-fullscreen]');
  const mobileLayout = window.matchMedia('(max-width: 760px)');
  const originalTitle = document.querySelector('.lesson-title h1').textContent;
  const originalKicker = document.querySelector('.lesson-title .eyebrow').firstChild.textContent.trim();
  let pages = [], pageIndex = 0, savedScroll = 0, resizing, closeAnchor = '', sequence = 0;
  let controlsTimer;

  function previewControls() {
    clearTimeout(controlsTimer);
    dialog.classList.add('controls-preview');
    controlsTimer = setTimeout(() => dialog.classList.remove('controls-preview'), 3000);
  }

  function plain(text) {
    const p = document.createElement('p');
    p.className = 'projection-text-fragment'; p.textContent = text; return p;
  }

  function clean(node) {
    const clone = node.cloneNode(true);
    for (const element of [clone, ...clone.querySelectorAll('*')]) {
      element.removeAttribute('id');
      element.removeAttribute('data-check');
      element.removeAttribute('for');
    }
    clone.querySelectorAll('input').forEach(input => {
      const marker = document.createElement('span');
      marker.className = 'project-check'; marker.textContent = input.checked ? '✓' : '□';
      input.replaceWith(marker);
    });
    return clone;
  }

  function collect() {
    let context = { title: originalTitle, group: 'intro', anchor: '', subtitle: siteText('目標準備副標') };
    const units = [];
    let sourceSequence = 0;
    const add = values => units.push({ ...context, key: ++sequence, ...values });
    document.querySelectorAll('.lesson-brief > div').forEach(part => {
      const node = document.createElement('p');
      const label = document.createElement('strong');
      label.textContent = `${part.querySelector('span').textContent}：`;
      node.append(label, document.createTextNode(part.querySelector('p').textContent));
      add({ kind: 'node', node });
    });
    const standaloneNotice = document.querySelector('.lesson-main > .notice');
    if (standaloneNotice) add({ kind: 'node', node: clean(standaloneNotice) });
    const walk = elements => {
      for (const el of elements) {
        const sourceBlock = ++sourceSequence;
        if (el.hasAttribute('data-slide-break')) {
          add({ kind: 'break' }); continue;
        }
        if (/^H[234]$/.test(el.tagName)) {
          const isMajor = el.tagName === 'H2';
          const heading = el.cloneNode(true);
          heading.querySelector('.badge')?.remove();
          const text = heading.textContent.trim();
          context = { title: text, group: el.id, anchor: el.id, subtitle: isMajor ? '' : context.major || '', major: isMajor ? text : context.major };
          continue;
        }
        if (el.matches('hr')) continue;
        if (el.matches('.projection-columns-source')) {
          const layout = document.createElement('div');
          layout.className = 'projection-columns';
          layout.dataset.layout = el.dataset.projectionLayout || 'left';
          const text = clean(el.querySelector('.projection-column-text'));
          text.tabIndex = 0;
          layout.append(text, clean(el.querySelector('template[data-projection-columns]').content.firstElementChild));
          add({ kind: 'columns', standalone: true, node: layout });
        } else if (el.matches('template[data-projection-only]')) {
          for (const figure of el.content.children) {
            add({ kind: 'image', standalone: true, node: clean(figure) });
          }
        } else if (el.matches('.supplement')) {
          context = { title: el.querySelector('summary').firstChild.textContent.trim(), group: 'supplement', anchor: '', subtitle: siteText('選讀副標') };
          walk([...el.querySelector('.supplement-body').children]);
        } else if (el.matches('.code-block')) {
          const code = el.querySelector('pre code');
          add({ kind: 'code', text: code.textContent, sourceId: code.id,
            language: code.className, label: el.querySelector('.code-toolbar > span').textContent, line: 1,
            scrollable: el.hasAttribute('data-project-scroll') || code.classList.contains('language-js') && !el.hasAttribute('data-project-split') });
        } else if (el.matches('ul, ol')) {
          [...el.children].forEach((li, index) => {
            const list = document.createElement(el.tagName);
            const step = el.tagName === 'OL' ? el.start + index : index + 1;
            if (el.tagName === 'OL') list.start = step;
            list.append(clean(li));
            add({ kind: 'node', node: list, sourceBlock, canIntroduceCode: isCodeIntroduction(li.textContent), prefix: el.tagName === 'OL' ? siteText('步驟前綴格式', { 序號: step }) : '' });
          });
        } else if (el.matches('.table-wrap')) {
          const headings = [...el.querySelectorAll('thead th')].map(th => th.textContent);
          [...el.querySelectorAll('tbody tr')].forEach(row => {
            const wrap = document.createElement('div'); wrap.className = 'table-wrap';
            const table = document.createElement('table');
            table.append(clean(el.querySelector('thead')));
            const tbody = document.createElement('tbody'); tbody.append(clean(row));
            table.append(tbody); wrap.append(table);
            add({ kind: 'table', node: wrap, headings,
              cells: [...row.children].map(cell => clean(cell)) });
          });
        } else {
          add({ kind: 'node', node: clean(el), sourceBlock, canIntroduceCode: el.matches('p') && isCodeIntroduction(el.textContent) });
        }
      }
    };
    walk([...document.querySelector('.lesson-content').children]);
    return units;
  }

  function renderUnit(unit) {
    if (unit.kind === 'code-group') {
      const group = document.createElement('section');
      group.className = 'projection-code-group';
      const introduction = document.createElement('div');
      introduction.className = 'projection-code-introduction';
      introduction.tabIndex = 0;
      introduction.append(...unit.introduction.map(renderUnit));
      group.append(introduction, renderUnit(unit.code));
      return group;
    }
    if (unit.kind === 'image' || unit.kind === 'columns') {
      const figure = unit.node.cloneNode(true);
      figure.querySelector('img').addEventListener('error', event => {
        const message = document.createElement('p');
        message.className = 'projection-image-error';
        message.setAttribute('role', 'status');
        message.textContent = siteText('圖片載入失敗訊息');
        event.target.replaceWith(message);
      });
      return figure;
    }
    if (unit.kind !== 'code') return unit.node.cloneNode(true);
    const block = document.createElement('div'); block.className = 'code-block';
    if (unit.scrollable) block.classList.add('projection-code-scroll');
    const toolbar = document.createElement('div'); toolbar.className = 'code-toolbar';
    const label = document.createElement('span');
    const lines = unit.text.split('\n').length - (unit.text.endsWith('\n') ? 1 : 0);
    const prompt = unit.language.split(/\s+/).includes('language-text');
    label.textContent = unit.scrollable
      ? siteText(prompt ? '完整提示詞格式' : '完整程式碼格式', { 標籤: unit.label, 行數: lines })
      : siteText('程式碼範圍格式', { 標籤: unit.label, 起始行: unit.line, 結束行: unit.line + Math.max(0, lines - 1), 接續: unit.continued ? siteText('接續標記') : '' });
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'outline copy';
    button.dataset.copy = unit.sourceId; button.textContent = siteText('完整複製文字');
    toolbar.append(label, button);
    const pre = document.createElement('pre'), code = document.createElement('code');
    if (unit.scrollable) {
      pre.tabIndex = 0;
      pre.setAttribute('role', 'region');
      pre.setAttribute('aria-label', siteText(prompt ? '捲動提示詞說明' : '捲動程式碼說明'));
    }
    code.className = unit.language; code.textContent = unit.text;
    pre.append(code); block.append(toolbar, pre); return block;
  }

  function paint(units) {
    title.textContent = units[0].title;
    kicker.textContent = [originalKicker, units[0].subtitle].filter(Boolean).join(' / ');
    body.classList.toggle('has-scroll-code', units.length === 1 && Boolean(units[0].scrollable));
    body.classList.toggle('has-projection-image', units.length === 1 && units[0].kind === 'image');
    body.classList.toggle('has-projection-columns', units.length === 1 && units[0].kind === 'columns');
    body.replaceChildren(...units.map(renderUnit));
  }

  function fits(units) {
    paint(units);
    // Leave extra room below the last baseline for projection and rounding.
    return body.clientHeight >= 40 && body.scrollHeight <= body.clientHeight + 1
      && body.scrollWidth <= body.clientWidth + 1;
  }

  function split(unit, canFit) {
    if (unit.scrollable || unit.standalone) return null;
    if (unit.kind === 'table') {
      // A tall row becomes labeled fields. Each field can paginate further.
      const records = unit.cells.map((cell, index) => {
        const node = document.createElement('div'); node.className = 'projection-record';
        const label = document.createElement('strong'); label.className = 'record-label';
        label.textContent = unit.headings[index] || siteText('表格欄位格式', { 序號: index + 1 });
        const p = document.createElement('p');
        p.append(...[...cell.childNodes].map(n => n.cloneNode(true)));
        node.append(label, document.createTextNode('\n'), p);
        return { ...unit, kind: 'node', node, prefix: '' };
      });
      if (records.length > 1) {
        // The pure paginator uses binary splits; preserve all remaining cells.
        const rest = document.createElement('div');
        records.slice(1).forEach(record => rest.append(record.node, document.createTextNode('\n\n')));
        return [records[0], { ...unit, kind: 'node', node: rest }];
      }
      return records.length ? split(records[0], canFit) : null;
    }
    const text = unit.kind === 'code' ? unit.text : unit.node.textContent;
    if (text.length < 2) return null;
    const candidate = (part, right = false) => unit.kind === 'code'
      ? { ...unit, text: part, continued: right || unit.continued,
        line: right ? unit.line + (text.slice(0, text.length - part.length).match(/\n/g) || []).length : unit.line }
      : { ...unit, kind: 'node', node: plain(`${unit.prefix || ''}${part}`), prefix: '', continued: right || unit.continued };
    let low = 1, high = text.length - 1, best = 0;
    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      if (canFit(candidate(text.slice(0, middle)))) { best = middle; low = middle + 1; }
      else high = middle - 1;
    }
    if (!best) return null;
    const cut = breakAt(text, best);
    if (cut <= 0 || cut >= text.length) return null;
    return [candidate(text.slice(0, cut)), candidate(text.slice(cut), true)];
  }

  function show(index) {
    if (!pages.length) return;
    const retainContentFocus = body.contains(document.activeElement);
    pageIndex = Math.max(0, Math.min(index, pages.length - 1));
    paint(pages[pageIndex]);
    body.scrollTop = 0;
    body.scrollLeft = 0;
    prev.disabled = pageIndex === 0; next.disabled = pageIndex === pages.length - 1;
    count.textContent = `${pageIndex + 1} / ${pages.length}`;
    jump.value = pages[pageIndex][0].group;
    closeAnchor = pages[pageIndex][0].anchor;
    if (pages[pageIndex].some(unit => unit.overflow)) kicker.textContent += ' / ' + siteText('內容捲動提示');
    if (pages[pageIndex][0].scrollable) kicker.textContent += ' / ' + siteText(pages[pageIndex][0].language.split(/\s+/).includes('language-text') ? '提示詞捲動提示' : '程式碼捲動提示');
    const columnText = body.querySelector('.projection-columns .projection-column-text');
    if (columnText && columnText.scrollHeight > columnText.clientHeight) kicker.textContent += ' / ' + siteText('內容捲動提示');
    if (retainContentFocus) body.focus({ preventScroll: true });
  }

  function rebuild() {
    if (!dialog.open) return;
    const position = pages[pageIndex]?.[0];
    const scrollSelector = '.projection-code-scroll pre, .projection-columns .projection-column-text';
    const codeScroll = body.querySelector(scrollSelector)?.scrollTop || 0;
    const introScroll = body.querySelector('.projection-code-introduction')?.scrollTop || 0;
    dialog.classList.add('is-paginating');
    // Reuse the same source keys when the viewport or fullscreen state changes.
    sequence = 0;
    const units = collect();
    pages = paginateUnits(units, { fits, split, maxItems: 6 });
    const groups = new Map();
    pages.forEach((page, index) => {
      const unit = page[0];
      if (!groups.has(unit.group)) groups.set(unit.group, { title: unit.title, index });
    });
    jump.replaceChildren(...[...groups].map(([value, group]) => {
      const option = document.createElement('option'); option.value = value;
      option.textContent = group.title; option.dataset.page = group.index; return option;
    }));
    dialog.classList.remove('is-paginating');
    const target = position ? pages.findIndex(page => page.some(unit => unit.key === position.key)) : 0;
    show(target < 0 ? 0 : target);
    if ((position?.scrollable || position?.kind === 'columns') && pages[pageIndex]?.[0].key === position.key) {
      const pre = body.querySelector(scrollSelector);
      if (pre) pre.scrollTop = codeScroll;
      const introduction = body.querySelector('.projection-code-introduction');
      if (introduction) introduction.scrollTop = introScroll;
    }
  }

  function close() {
    if (document.fullscreenElement === dialog) document.exitFullscreen().catch(() => {});
    dialog.close();
  }

  document.querySelector('[data-project-open]').addEventListener('click', () => {
    if (mobileLayout.matches) return;
    savedScroll = window.scrollY; pages = []; pageIndex = 0;
    dialog.showModal(); rebuild();
    const anchor = location.hash.slice(1);
    const at = anchor ? pages.findIndex(page => page[0].anchor === anchor) : -1;
    if (at >= 0) show(at);
    previewControls();
  });
  dialog.querySelector('[data-project-close]').addEventListener('click', close);
  prev.addEventListener('click', () => show(pageIndex - 1));
  next.addEventListener('click', () => show(pageIndex + 1));
  jump.addEventListener('change', () => show(Number(jump.selectedOptions[0].dataset.page)));
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === dialog) await document.exitFullscreen();
      else if (dialog.requestFullscreen) await dialog.requestFullscreen();
      else { fullscreen.textContent = siteText('全螢幕備援文字'); return; }
    } catch { fullscreen.textContent = siteText('全螢幕備援文字'); }
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('close', () => {
    clearTimeout(controlsTimer);
    dialog.classList.remove('controls-preview');
    const target = closeAnchor && document.getElementById(closeAnchor);
    if (target) {
      target.closest('details')?.setAttribute('open', '');
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else window.scrollTo({ top: savedScroll, behavior: 'instant' });
    document.querySelector(mobileLayout.matches ? '[data-menu-open]' : '[data-project-open]').focus({ preventScroll: true });
  });
  mobileLayout.addEventListener('change', event => {
    if (event.matches && dialog.open) close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.target.closest('select, input, textarea') || event.altKey || event.ctrlKey || event.metaKey) return;
    // Page Up/Down and Home/End scroll the focused script, not the slides.
    if (event.target.closest('.projection-code-scroll pre, .projection-code-introduction, .projection-columns .projection-column-text') && !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    if (['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      if (['ArrowRight', 'PageDown'].includes(event.key)) show(pageIndex + 1);
      if (['ArrowLeft', 'PageUp'].includes(event.key)) show(pageIndex - 1);
      if (event.key === 'Home') show(0);
      if (event.key === 'End') show(pages.length - 1);
    }
  });
  const resize = () => {
    clearTimeout(resizing);
    resizing = setTimeout(rebuild, 160);
  };
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement === dialog ? siteText('退出全螢幕文字') : siteText('全螢幕文字');
    resize();
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
