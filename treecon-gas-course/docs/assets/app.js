const siteCopy = JSON.parse(document.getElementById('site-copy').textContent);
function siteText(key, values = {}) {
  const text = siteCopy[key];
  if (typeof text !== 'string') throw new Error(`網站設定缺少文字：${key}`);
  return text.replace(/\{([^}]+)\}/g, (_, name) => String(values[name] ?? `{${name}}`));
}
const toast = document.querySelector('.toast');
let toastTimer;
function notify(text) {
  toast.textContent = text;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2800);
}
async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); return; } catch { /* Try the local-file fallback. */ }
  }
  const active = document.activeElement;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.append(area);
  area.select();
  const copied = document.execCommand('copy');
  area.remove();
  active?.focus({ preventScroll: true });
  if (!copied) throw new Error('copy failed');
}
document.addEventListener('click', async event => {
    const button = event.target.closest('[data-copy]');
    if (!button) return;
    const code = document.getElementById(button.dataset.copy);
    try {
      await copyText(code.textContent);
      const originalLabel = button.textContent;
      button.textContent = siteText('已複製按鈕文字');
      button.classList.add('copied');
      notify(siteText('複製成功訊息'));
      setTimeout(() => { button.textContent = originalLabel; button.classList.remove('copied'); }, 2200);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges(); selection.addRange(range);
      notify(siteText('手動複製訊息'));
    }
});

const courseMenu = document.querySelector('#course-menu');
const menuToggle = document.querySelector('[data-menu-open]');
if (courseMenu && menuToggle) {
  menuToggle.addEventListener('click', () => {
    courseMenu.showModal();
    menuToggle.setAttribute('aria-expanded', 'true');
  });
  courseMenu.querySelector('[data-menu-close]').addEventListener('click', () => courseMenu.close());
  courseMenu.addEventListener('click', event => { if (event.target === courseMenu) courseMenu.close(); });
  courseMenu.addEventListener('close', () => {
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.focus({ preventScroll: true });
  });
}
document.querySelector('.toc nav')?.addEventListener('click', event => {
  if (event.target.closest('a')) document.querySelector('.toc').open = false;
});
const checks = [...document.querySelectorAll('[data-check]')];
function updateChecks() {
  const count = document.querySelector('#check-count');
  if (count) count.textContent = `${checks.filter(c => c.checked).length} / ${checks.length}`;
}
checks.forEach(input => {
  const key = `treecon-check-v1-${input.dataset.check}`;
  try { const saved = localStorage.getItem(key); if (saved !== null) input.checked = saved === 'true'; } catch {}
  input.addEventListener('change', () => {
    try { localStorage.setItem(key, String(input.checked)); } catch {}
    updateChecks();
  });
});
updateChecks();
const siteHeader = document.querySelector('.header');
if ('ResizeObserver' in window && siteHeader) {
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--header-height', `${siteHeader.offsetHeight}px`);
  }).observe(siteHeader);
}
// Highlight only JavaScript tokens. The underlying copied text stays unchanged.
document.querySelectorAll('.language-js').forEach(code => {
  const text = code.textContent;
  const token = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\b(?:function|const|let|if|else|for|return|throw|new|try|catch|continue|true|false|null|undefined)\b/g;
  const fragment = document.createDocumentFragment(); let last = 0;
  for (const m of text.matchAll(token)) {
    fragment.append(document.createTextNode(text.slice(last, m.index)));
    const span = document.createElement('span');
    span.className = m[0].startsWith('/') ? 'syntax-comment' : /^['"`]/.test(m[0]) ? 'syntax-string' : 'syntax-keyword';
    span.textContent = m[0]; fragment.append(span); last = m.index + m[0].length;
  }
  fragment.append(document.createTextNode(text.slice(last))); code.replaceChildren(fragment);
});
const links = [...document.querySelectorAll('.toc a[href^="#"]')];
if ('IntersectionObserver' in window && links.length) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      links.forEach(a => a.classList.toggle('active', a.hash === `#${entry.target.id}`));
    }
  }, { rootMargin: '-15% 0px -65% 0px' });
  links.forEach(a => { const heading = document.querySelector(a.hash); if (heading) observer.observe(heading); });
}
