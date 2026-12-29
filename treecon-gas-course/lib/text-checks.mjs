export const decodeHtml = value => value.replaceAll('&quot;', '"').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&');
export const normalize = value => value.replace(/\s+/g, '');
export const htmlText = html => decodeHtml(html.replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<style\b[\s\S]*?<\/style>/g, '').replace(/<template\b[\s\S]*?<\/template>/g, '').replace(/<[^>]*>/g, ''));
export function inlineText(text) {
  const code = [];
  return text.replace(/`([^`]+)`/g, (_, value) => `\u0000${code.push(value) - 1}\u0000`)
    .replace(/<br\s*\/?\s*>/gi, '').replace(/\[([^\]]+)\]\([^\s]+\)/g, '$1')
    .replaceAll('**', '').replaceAll('【', '').replaceAll('】', '')
    .replace(/\u0000(\d+)\u0000/g, (_, index) => code[index]);
}

export function proseLines(body) {
  const result = [];
  let fenced = false, projection = '';
  for (let line of body.split('\n')) {
    if (line.startsWith('```')) { fenced = !fenced; continue; }
    if (fenced) continue;
    if (line.trim() === '<!-- slide-break -->') continue;
    if (line.trim() === '::: projection-only') { projection = 'only'; continue; }
    if (/^::: projection-columns(?:\s|$)/.test(line.trim())) { projection = 'columns'; continue; }
    if (projection && line.trim() === ':::') { projection = ''; continue; }
    if (projection === 'only' || projection === 'columns' && line.trim().startsWith('![')) continue;
    if (!line.trim() || /^---+$/.test(line.trim())) continue;
    if (line.startsWith('|')) {
      const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
      if (!cells.every(cell => /^:?-+:?$/.test(cell))) result.push(...cells.map(inlineText));
      continue;
    }
    line = line.replace(/^#{1,4}\s+/, '').replace(/^>\s*/, '').replace(/^(?:-\s+(?:\[[ x]\]\s+)?|\d+\.\s+)/, '');
    result.push(inlineText(line));
  }
  return result.filter(Boolean);
}
