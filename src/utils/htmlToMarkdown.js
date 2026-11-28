/**
 * Converts a DOM element (or a section starting at a heading) into clean, LLM-ready Markdown.
 */

function toAbsoluteUrl(href) {
  if (!href) return '';
  if (typeof window === 'undefined') return href;
  try {
    return new URL(href, window.location.origin).href;
  } catch {
    return href;
  }
}

function serializeMath(mathEl) {
  const text = mathEl.textContent.replace(/\s+/g, ' ').trim();
  const isBlock = mathEl.getAttribute('display') === 'block';
  return isBlock ? `\n\n$$\n${text}\n$$\n\n` : `$${text}$`;
}

function serializeInline(node) {
  if (!node) return '';
  if (node.nodeType === Node.TEXT_NODE) {
    return node.nodeValue.replace(/\u200B/g, '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node;
  if (
    el.hasAttribute('data-llm-ignore') ||
    el.classList.contains('hash-link') ||
    el.getAttribute('aria-hidden') === 'true'
  ) {
    return '';
  }

  const tag = el.tagName.toLowerCase();

  if (tag === 'br') return '\n';
  if (tag === 'math') return serializeMath(el);

  if (tag === 'code' && (!el.parentElement || el.parentElement.tagName.toLowerCase() !== 'pre')) {
    const codeText = Array.from(el.childNodes).map(serializeInline).join('').trim();
    return codeText ? `\`${codeText}\`` : '';
  }

  if (tag === 'strong' || tag === 'b') {
    const inner = Array.from(el.childNodes).map(serializeInline).join('').trim();
    return inner ? `**${inner}**` : '';
  }

  if (tag === 'em' || tag === 'i') {
    const inner = Array.from(el.childNodes).map(serializeInline).join('').trim();
    return inner ? `*${inner}*` : '';
  }

  if (tag === 'a') {
    const href = el.getAttribute('href') || '';
    const inner = Array.from(el.childNodes).map(serializeInline).join('').trim();
    if (!href || href.startsWith('#')) {
      return inner;
    }
    const absUrl = toAbsoluteUrl(href);
    return inner ? `[${inner}](${absUrl})` : absUrl;
  }

  if (tag === 'img') {
    const src = toAbsoluteUrl(el.getAttribute('src') || '');
    const alt = (el.getAttribute('alt') || 'Imagine').trim();
    return src ? `![${alt}](${src})` : '';
  }

  return Array.from(el.childNodes).map(serializeInline).join('');
}

function serializeTable(tableEl) {
  const rows = Array.from(tableEl.querySelectorAll('tr'));
  if (rows.length === 0) return '';

  const matrix = rows.map((row) =>
    Array.from(row.querySelectorAll('th, td')).map((cell) =>
      serializeInline(cell).replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim()
    )
  );

  const colCount = Math.max(...matrix.map((r) => r.length), 0);
  if (colCount === 0) return '';

  const normalized = matrix.map((r) => {
    const copy = [...r];
    while (copy.length < colCount) copy.push('');
    return copy;
  });

  const header = `| ${normalized[0].join(' | ')} |`;
  const separator = `| ${normalized[0].map(() => '---').join(' | ')} |`;
  const body = normalized
    .slice(1)
    .map((r) => `| ${r.join(' | ')} |`)
    .join('\n');

  return `\n\n${header}\n${separator}${body ? `\n${body}` : ''}\n\n`;
}

function serializeList(listEl, depth = 0) {
  const isOrdered = listEl.tagName.toLowerCase() === 'ol';
  const items = Array.from(listEl.children).filter(
    (child) => child.tagName && child.tagName.toLowerCase() === 'li'
  );
  const indent = '  '.repeat(depth);

  const lines = items.map((li, idx) => {
    const bullet = isOrdered ? `${idx + 1}. ` : '- ';
    const inlineParts = [];
    const nestedLists = [];

    Array.from(li.childNodes).forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const childTag = child.tagName.toLowerCase();
        if (childTag === 'ul' || childTag === 'ol') {
          nestedLists.push(serializeList(child, depth + 1));
          return;
        }
      }
      inlineParts.push(serializeInline(child));
    });

    const mainText = inlineParts.join('').replace(/\s+/g, ' ').trim();
    const nestedText = nestedLists.join('');
    return `${indent}${bullet}${mainText}${nestedText ? `\n${nestedText}` : ''}`;
  });

  return (depth === 0 ? '\n\n' : '') + lines.join('\n') + (depth === 0 ? '\n\n' : '');
}

function serializeBlock(node) {
  if (!node) return '';
  if (node.nodeType === Node.TEXT_NODE) {
    return node.nodeValue;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node;
  if (
    el.hasAttribute('data-llm-ignore') ||
    el.classList.contains('hash-link') ||
    el.tagName.toLowerCase() === 'script' ||
    el.tagName.toLowerCase() === 'style' ||
    el.tagName.toLowerCase() === 'nav'
  ) {
    return '';
  }

  const tag = el.tagName.toLowerCase();

  if (/^h[1-6]$/.test(tag)) {
    const level = Number(tag[1]);
    const text = serializeInline(el).replace(/\s+/g, ' ').trim();
    return text ? `\n\n${'#'.repeat(level)} ${text}\n\n` : '';
  }

  if (tag === 'p') {
    const text = serializeInline(el).trim();
    return text ? `\n\n${text}\n\n` : '';
  }

  if (tag === 'ul' || tag === 'ol') {
    return serializeList(el, 0);
  }

  if (tag === 'table') {
    return serializeTable(el);
  }

  if (tag === 'pre') {
    const codeEl = el.querySelector('code');
    const className = (codeEl?.className || el.className || '');
    const langMatch = className.match(/language-([a-z0-9_-]+)/i);
    const lang = langMatch ? langMatch[1] : '';
    const codeLines = codeEl
      ? Array.from(codeEl.querySelectorAll('.token-line'))
      : [];
    const rawCode =
      codeLines.length > 0
        ? codeLines.map((line) => line.textContent).join('\n')
        : (codeEl || el).textContent;
    return `\n\n\`\`\`${lang}\n${rawCode.trim()}\n\`\`\`\n\n`;
  }

  if (tag === 'blockquote' || el.classList.contains('theme-admonition')) {
    const inner = Array.from(el.childNodes)
      .map(serializeBlock)
      .join('')
      .trim()
      .split('\n')
      .map((line) => (line.trim() ? `> ${line}` : '>'))
      .join('\n');
    return inner ? `\n\n${inner}\n\n` : '';
  }

  if (tag === 'figure') {
    const img = el.querySelector('img');
    const figcaption = el.querySelector('figcaption');
    const parts = [];
    if (img) {
      parts.push(serializeInline(img));
    }
    if (figcaption) {
      const cap = serializeInline(figcaption).trim();
      if (cap) parts.push(`*${cap.replace(/^\*+|\*+$/g, '')}*`);
    }
    if (parts.length > 0) {
      return `\n\n${parts.join('\n')}\n\n`;
    }
  }

  if (tag === 'iframe') {
    const src = el.getAttribute('src') || '';
    const title = el.getAttribute('title') || 'Video / Conținut încorporat';
    if (src) {
      return `\n\n[${title}](${src})\n\n`;
    }
    return '';
  }

  if (tag === 'math') {
    return serializeMath(el);
  }

  if (tag === 'hr') {
    return '\n\n---\n\n';
  }

  return Array.from(el.childNodes).map(serializeBlock).join('');
}

export function cleanMarkdownWhitespace(md) {
  return md
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function convertElementToMarkdown(rootEl, options = {}) {
  if (!rootEl) return '';
  const raw = Array.from(rootEl.childNodes).map(serializeBlock).join('');
  const body = cleanMarkdownWhitespace(raw);

  const pageUrl = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';
  const pageTitle =
    options.title ||
    rootEl.querySelector('h1')?.textContent?.replace(/\u200B/g, '').trim() ||
    (typeof document !== 'undefined' ? document.title.replace(/\s*\|\s*geo-spatial\.org.*$/, '') : '');

  const hasTopH1 = /^#\s+/m.test(body);
  const headerLines = [];
  if (pageTitle && !hasTopH1) {
    headerLines.push(`# ${pageTitle}`);
  }
  if (pageUrl) {
    headerLines.push(`> Sursă: ${pageUrl}`);
  }

  return cleanMarkdownWhitespace(
    headerLines.length > 0 ? `${headerLines.join('\n\n')}\n\n${body}` : body
  );
}

/**
 * Extracts a single section starting at `headingEl` (e.g. h2 or h3) up to the next heading
 * of the same or higher level, and returns clean Markdown for LLMs.
 */
export function convertSectionToMarkdown(headingEl) {
  if (!headingEl) return '';
  const tag = headingEl.tagName.toLowerCase();
  const level = /^h([1-6])$/.test(tag) ? Number(tag[1]) : 2;

  const nodes = [headingEl];
  let sibling = headingEl.nextElementSibling;
  while (sibling) {
    const sibTag = sibling.tagName.toLowerCase();
    if (/^h([1-6])$/.test(sibTag)) {
      const sibLevel = Number(sibTag[1]);
      if (sibLevel <= level) {
        break;
      }
    }
    nodes.push(sibling);
    sibling = sibling.nextElementSibling;
  }

  const raw = nodes.map(serializeBlock).join('');
  const sectionMd = cleanMarkdownWhitespace(raw);
  const pageUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${headingEl.id ? `#${headingEl.id}` : ''}`
      : '';

  return pageUrl
    ? `${sectionMd}\n\n---\nSursă: ${pageUrl}`
    : sectionMd;
}
