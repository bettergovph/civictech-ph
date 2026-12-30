/**
 * Turns source-trace.md into HTML at build time. It knows only the Markdown that file uses, and
 * throws on anything else, so a new kind of block stops the build instead of printing wrongly.
 *
 * Two comments in the file control the layout:
 *   <!-- fold on phones: start --> … end   a <details>, named by the heading just above it
 *   <!-- show as stacked cards on phones -->   accepted, but every table stacks on phones
 */
interface Heading {
  level: number;
  id: string;
  html: string;
}

export interface MarkdownPage {
  title: string;
  html: string;
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const plainText = (markdown: string) =>
  markdown.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*<>]/g, '');

/** The heading IDs GitHub makes, which the file's own links use. */
export function slug(heading: string): string {
  return plainText(heading).toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
}

function link(url: string, html: string): string {
  if (!/^(?:https:\/\/|mailto:|#)/.test(url)) throw new Error(`source-trace.md: link not allowed: ${url}`);
  return `<a href="${escapeHtml(url)}">${html}</a>`;
}

export function inline(markdown: string): string {
  let out = '';
  let rest = markdown;
  const rules: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
    [/^`([^`]+)`/, (m) => `<code>${escapeHtml(m[1])}</code>`],
    [/^\*\*([\s\S]+?)\*\*/, (m) => `<strong>${inline(m[1])}</strong>`],
    [/^\[([^\]]+)\]\(([^)\s]+)\)/, (m) => link(m[2], inline(m[1]))],
    [/^<(https:\/\/[^>\s]+)>/, (m) => link(m[1], escapeHtml(m[1]))],
    [/^[^`*[<]+/, (m) => escapeHtml(m[0])],
    // A lone bracket is text. A lone *, ` or < is Markdown this file is not meant to use.
    [/^\[/, () => '['],
  ];
  while (rest) {
    let match: RegExpMatchArray | null = null;
    for (const [pattern, render] of rules) {
      match = rest.match(pattern);
      if (match) { out += render(match); break; }
    }
    if (!match) throw new Error(`source-trace.md: cannot read "${rest.slice(0, 60)}"`);
    rest = rest.slice(match[0].length);
  }
  return out;
}

/** Splits a table row at its bars, leaving bars inside `code` alone. */
function cells(line: string): string[] {
  const parts = line.trim().replace(/^\||\|$/g, '').match(/(?:`[^`]*`|\\\||[^|`])+/g) ?? [];
  return parts.map((part) => part.trim().replace(/\\\|/g, '|'));
}

/** The roles keep it a table for screen readers when CSS stacks it into cards. */
function table(lines: string[]): string {
  const head = cells(lines[0]);
  const align = cells(lines[1]).map((mark) => (/^-+:$/.test(mark) ? ' class="bw-doc-number"' : ''));
  const rows = lines.slice(2).map(cells);
  for (const row of [align, ...rows]) {
    if (row.length !== head.length) throw new Error(`source-trace.md: a table row has ${row.length} cells, not ${head.length}: ${row.join(' | ').slice(0, 80)}`);
  }
  const th = head.map((cell, i) => `<th role="columnheader" scope="col"${align[i]}>${inline(cell)}</th>`).join('');
  const body = rows.map((row) => {
    const td = row.map((cell, i) =>
      `<td role="cell"${align[i]}><span class="bw-doc-label" aria-hidden="true">${inline(head[i])}</span><span class="bw-doc-value">${inline(cell)}</span></td>`);
    return `<tr role="row">${td.join('')}</tr>`;
  });
  return `<table role="table"><thead role="rowgroup"><tr role="row">${th}</tr></thead><tbody role="rowgroup">${body.join('')}</tbody></table>`;
}

export function renderMarkdown(source: string): MarkdownPage {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const ids = new Set<string>();
  const out: string[] = [];
  let title = '';
  let lastHeading: Heading | null = null;
  let foldOpen = false;
  let i = 0;

  const headingHtml = ({ level, id, html }: Heading) => `<h${level} id="${id}">${html}</h${level}>`;
  const flushHeading = () => { if (lastHeading) out.push(headingHtml(lastHeading)); lastHeading = null; };
  const take = (test: RegExp) => {
    const start = i;
    while (i < lines.length && test.test(lines[i])) i++;
    return lines.slice(start, i);
  };

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const comment = line.match(/^<!--\s*(.*?)\s*-->$/)?.[1];
    if (comment === 'fold on phones: start') {
      if (foldOpen || !lastHeading) throw new Error('source-trace.md: a fold must start right under a heading, outside another fold');
      out.push(`<details><summary>${headingHtml(lastHeading)}</summary><div class="bw-doc-fold">`);
      lastHeading = null;
      foldOpen = true;
      i++;
      continue;
    }
    flushHeading();
    if (comment === 'fold on phones: end') {
      if (!foldOpen) throw new Error('source-trace.md: a fold ends that never started');
      out.push('</div></details>');
      foldOpen = false;
      i++;
    } else if (comment === 'show as stacked cards on phones') {
      i++;
    } else if (/^#{1,4} /.test(line)) {
      const [, marks, text] = line.match(/^(#+) (.*)$/)!;
      const id = slug(text);
      if (ids.has(id)) throw new Error(`source-trace.md: two headings share the ID ${id}`);
      ids.add(id);
      if (marks.length === 1) {
        if (title) throw new Error('source-trace.md: more than one title');
        title = plainText(text);
      }
      lastHeading = { level: marks.length, id, html: inline(text) };
      i++;
    } else if (line.startsWith('```')) {
      i++;
      const code = take(/^(?!```)/);
      if (i >= lines.length) throw new Error('source-trace.md: a code block never ends');
      i++;
      // Focusable, so a keyboard can scroll it sideways.
      out.push(`<pre tabindex="0"><code>${escapeHtml(code.join('\n'))}</code></pre>`);
    } else if (line.startsWith('|')) {
      out.push(table(take(/^\|/)));
    } else if (line.startsWith('>')) {
      const text = take(/^>/).map((quoted) => quoted.replace(/^> ?/, '')).join('\n');
      out.push(`<blockquote>${text.split(/\n{2,}/).map((p) => `<p>${inline(p.replace(/\n/g, ' '))}</p>`).join('')}</blockquote>`);
    } else if (/^- /.test(line)) {
      out.push(`<ul>${take(/^- /).map((item) => `<li>${inline(item.slice(2))}</li>`).join('')}</ul>`);
    } else if (/^\d+\. /.test(line)) {
      out.push(`<ol>${take(/^\d+\. /).map((item) => `<li>${inline(item.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`);
    } else if (/^(?:\s|[*+] |\*{3}|[=~]|-{2,}|<(?!https:)|!\[)/.test(line)) {
      throw new Error(`source-trace.md: line ${i + 1} is Markdown this page cannot show: ${line.slice(0, 60)}`);
    } else {
      const text = take(/^(?!\s*$|[|>#]|```|- |\d+\. |<!--)/).join(' ');
      // A paragraph that opens with a bold sentence can be linked to, like a heading.
      const id = slug(text.match(/^\*\*([^*]+\.)\*\*/)?.[1] ?? '');
      const anchor = id && !ids.has(id) ? ` id="${id}"` : '';
      if (anchor) ids.add(id);
      out.push(`<p${anchor}>${inline(text)}</p>`);
    }
  }
  flushHeading();
  if (foldOpen) throw new Error('source-trace.md: a fold never ends');
  if (!title) throw new Error('source-trace.md: no title');

  const html = out.join('\n');
  for (const [, id] of html.matchAll(/href="#([^"]*)"/g)) {
    if (!ids.has(id)) throw new Error(`source-trace.md: a link points to #${id}, which does not exist`);
  }
  return { title, html };
}
