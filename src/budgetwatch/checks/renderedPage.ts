import { FACTS } from '../facts.generated';
import { getFact, type FactForm, type FactId } from '../facts';
import { findStrayFigures, UNVERIFIED } from './strayFigures';

interface OpenElement {
  tag: string;
  fact?: { id: string; form: FactForm; text: string };
  group?: { includes: string[]; ids: Set<string> };
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
/** Attributes that people see or hear. */
const READABLE = new Set(['alt', 'title', 'aria-label', 'aria-description', 'aria-valuetext', 'placeholder', 'content']);

function decode(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}

/**
 * Checks finished HTML from React: every figure comes from an approved fact and prints its approved
 * text, no figure appears without the one that must qualify it, and no line is still marked as unverified.
 * Returns the problems found.
 */
export function checkRenderedPage(html: string): string[] {
  const problems = (html.match(UNVERIFIED) ?? []).map((mark) => `still to be verified: ${mark}`);
  const stack: OpenElement[] = [];
  let run = '';

  // Text is checked in runs that end at each block, so "₱" + "5" split by a <b> is still caught.
  const flush = () => {
    const stray = findStrayFigures(run);
    if (stray.length) problems.push(`typed by hand: ${stray.map((s) => `"${s}"`).join(', ')} in "${run.replace(/\s+/g, ' ').trim().slice(0, 120)}"`);
    run = '';
  };
  const INLINE = new Set(['a', 'abbr', 'b', 'data', 'em', 'i', 'small', 'span', 'strong', 'sub', 'sup', 'time']);

  const close = (element: OpenElement) => {
    if (element.fact) {
      const { id, form, text } = element.fact;
      if (!(id in FACTS)) problems.push(`${id}: not an approved figure`);
      else {
        const fact = getFact(id as FactId);
        if (fact[form] !== text) problems.push(`${id}: prints "${text}", approved ${form} form is "${fact[form]}"`);
        const groups = stack.filter((open) => open.group);
        groups.forEach((open) => open.group?.ids.add(id));
        if (fact.shownWith && !groups.some((open) => open.group?.includes.includes(fact.shownWith!))) {
          problems.push(`${id}: shown without ${fact.shownWith}`);
        }
      }
    }
    for (const id of element.group?.includes ?? []) {
      if (!element.group?.ids.has(id)) problems.push(`${id}: missing from the group that must show it`);
    }
  };

  for (const [token] of html.matchAll(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g)) {
    if (token.startsWith('<!')) continue;
    if (!token.startsWith('<')) {
      const text = decode(token);
      const fact = [...stack].reverse().find((open) => open.fact)?.fact;
      if (fact) fact.text += text;
      else if (!stack.some((open) => open.tag === 'script' || open.tag === 'style')) run += text;
      continue;
    }
    const tag = token.match(/^<\/?([a-zA-Z0-9-]+)/)?.[1].toLowerCase() ?? '';
    if (!INLINE.has(tag)) flush();
    if (token.startsWith('</')) {
      const element = stack.pop();
      if (element?.tag !== tag) return [...problems, `HTML is not well formed near </${tag}>`];
      close(element);
      continue;
    }
    const attributes = new Map([...token.matchAll(/\s([\w:-]+)="([^"]*)"/g)].map((m) => [m[1].toLowerCase(), decode(m[2])]));
    for (const [name, value] of attributes) {
      if (!READABLE.has(name)) continue;
      const stray = findStrayFigures(value);
      if (stray.length) problems.push(`typed by hand: ${stray.map((s) => `"${s}"`).join(', ')} in ${name}="${value.slice(0, 120)}"`);
    }
    if (VOID.has(tag) || token.endsWith('/>')) continue;
    const id = attributes.get('data-fact');
    const includes = attributes.get('data-fact-group');
    // A figure ends one number and starts another: "5<data>" must not join up with it.
    if (id) run += ' ';
    stack.push({
      tag,
      fact: id ? { id, form: (attributes.get('data-fact-form') ?? 'text') as FactForm, text: '' } : undefined,
      group: includes === undefined ? undefined : { includes: includes.split(' ').filter(Boolean), ids: new Set() },
    });
  }
  flush();
  if (stack.length) problems.push(`HTML is not well formed: <${stack[stack.length - 1].tag}> is never closed`);
  return problems;
}
