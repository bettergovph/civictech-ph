/** Helpers for anchoring review comments to text in an article body. */

export interface TextRange {
  start: number;
  end: number;
}

export interface Paragraph {
  start: number;
  text: string;
}

export interface Highlight extends TextRange {
  id: string;
}

export interface Segment {
  text: string;
  highlightId: string | null;
}

export const PREFIX_LENGTH = 40;

/**
 * Finds where a comment's quote sits in the body. Prefers the occurrence whose
 * preceding text matches the stored prefix, so repeated phrases anchor correctly.
 * Returns null when the writer has since changed that text.
 */
export function locateQuote(body: string, quote: string, prefix = ''): TextRange | null {
  if (!quote) return null;
  let first = -1;
  for (let i = body.indexOf(quote); i !== -1; i = body.indexOf(quote, i + 1)) {
    if (first === -1) first = i;
    if (!prefix || body.slice(Math.max(0, i - prefix.length), i) === prefix) {
      return { start: i, end: i + quote.length };
    }
  }
  return first === -1 ? null : { start: first, end: first + quote.length };
}

/** Splits the body into paragraphs (on blank lines), keeping each one's offset in the body. */
export function splitParagraphs(body: string): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  const separator = /\n{2,}/g;
  let start = 0;
  for (let match = separator.exec(body); match; match = separator.exec(body)) {
    if (match.index > start) paragraphs.push({ start, text: body.slice(start, match.index) });
    start = match.index + match[0].length;
  }
  if (start < body.length) paragraphs.push({ start, text: body.slice(start) });
  return paragraphs;
}

/** Cuts a paragraph into plain and highlighted pieces. Earlier highlights win where they overlap. */
export function segmentParagraph(paragraph: Paragraph, highlights: Highlight[]): Segment[] {
  const pStart = paragraph.start;
  const pEnd = pStart + paragraph.text.length;
  const owner: (string | null)[] = new Array(paragraph.text.length).fill(null);
  for (const h of highlights) {
    const from = Math.max(h.start, pStart);
    const to = Math.min(h.end, pEnd);
    for (let i = from; i < to; i++) {
      if (owner[i - pStart] === null) owner[i - pStart] = h.id;
    }
  }
  const segments: Segment[] = [];
  let runStart = 0;
  for (let i = 1; i <= owner.length; i++) {
    if (i === owner.length || owner[i] !== owner[runStart]) {
      segments.push({ text: paragraph.text.slice(runStart, i), highlightId: owner[runStart] });
      runStart = i;
    }
  }
  return segments;
}

/** Trims whitespace off both ends of a selection so quotes don't start or end mid-gap. */
export function trimRange(body: string, range: TextRange): TextRange | null {
  let { start, end } = range;
  while (start < end && /\s/.test(body[start])) start++;
  while (end > start && /\s/.test(body[end - 1])) end--;
  return end > start ? { start, end } : null;
}

const WORD_CHAR = /[\p{L}\p{N}'’_-]/u;

/** Widens a selection that starts or ends mid-word so it covers whole words. */
export function snapToWords(body: string, range: TextRange): TextRange {
  let { start, end } = range;
  while (start > 0 && start < end && WORD_CHAR.test(body[start - 1]) && WORD_CHAR.test(body[start])) start--;
  while (end < body.length && end > start && WORD_CHAR.test(body[end - 1]) && WORD_CHAR.test(body[end])) end++;
  return { start, end };
}
