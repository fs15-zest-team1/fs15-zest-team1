// Extract plain text only. Never render or evaluate markup from an external job site.
const named: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  bull: '•',
  middot: '·',
};
const hiddenText = new Set(['title', 'style', 'script', 'noscript', 'iframe']);
const block = new Set([
  'br',
  'p',
  'section',
  'article',
  'li',
  'div',
  'tr',
  'td',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'ul',
  'ol',
  'header',
  'footer',
  'dd',
  'dt',
]);

function decode(text: string) {
  return text.replace(
    /&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi,
    (entity: string, name: string) => {
      if (!name.startsWith('#'))
        return Object.hasOwn(named, name) ? named[name] : entity;
      const n =
        name[1].toLowerCase() === 'x'
          ? parseInt(name.slice(2), 16)
          : Number(name.slice(1));
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff)
        ? String.fromCodePoint(n)
        : '�';
    },
  );
}

export function jobPageText(html: string) {
  const output: string[] = [];
  const containers: string[] = [];
  let i = 0;
  // Single forward scan, including malformed blocks and quoted attribute values.
  while (i < html.length) {
    const visible = containers.length === 0;
    const start = html.indexOf('<', i);
    if (start === -1) {
      if (visible) output.push(html.slice(i));
      break;
    }
    if (visible) output.push(html.slice(i, start));
    if (html.startsWith('<!--', start)) {
      const close = html.indexOf('-->', start + 4);
      if (close === -1) break;
      i = close + 3;
      continue;
    }
    const match = /^<([/]?)([a-z][a-z0-9:-]*|!doctype)\b/i.exec(
      html.slice(start, start + 64),
    );
    if (!match) {
      if (visible) output.push('<');
      i = start + 1;
      continue;
    }
    const tag = match[2].toLowerCase();
    let quote = '';
    i = start + match[0].length;
    for (; i < html.length;) {
      const ch = html[i++];
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '>') break;
    }
    const closing = Boolean(match[1]);
    const slash = html[i - 2] === '/';
    // Nested containers must stay hidden until the matching outer close.
    if (tag === 'template' || tag === 'svg') {
      if (closing) {
        if (containers.at(-1) === tag) containers.pop();
      } else if (!(tag === 'svg' && slash)) {
        containers.push(tag);
      }
      continue;
    }
    // Skip raw text even inside containers. A script may quote </template>.
    if (!closing && hiddenText.has(tag)) {
      if (tag === 'iframe' && slash) {
        // An explicit closing tag hides fallback text. Some feeds emit a
        // standalone <iframe/> instead. Never consume the next frame's close.
        const boundary = /<\/iframe\s*>|<iframe(?=[\s/>])/gi;
        boundary.lastIndex = i;
        const next = boundary.exec(html);
        if (next?.[0].startsWith('</')) i = boundary.lastIndex;
        continue;
      }
      const end = new RegExp('</' + tag + '\\s*>', 'ig');
      end.lastIndex = i;
      if (!end.exec(html)) break;
      i = end.lastIndex;
      continue;
    }
    if (visible && block.has(tag)) output.push('\n');
  }
  return decode(output.join(''))
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}
