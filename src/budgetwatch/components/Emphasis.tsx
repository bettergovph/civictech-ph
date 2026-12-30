import type { ReactNode } from 'react';

/** The one phrase of a paragraph that a reader should see first: heavy, and lit from behind. */
export function Key({ children }: { children: ReactNode }) {
  return <mark data-play="">{children}</mark>;
}

/** Words with a hyphen that must stay on one line, because they carry the argument. */
export function Whole({ children }: { children: string }) {
  return <span className="bw-whole">{children}</span>;
}

const WHOLE = /(non-compliant|rules-based|referral-based)/;
function KeepWhole({ text }: { text: string }) {
  return <>{text.split(WHOLE).map((part, i) => (WHOLE.test(part) ? <Whole key={i}>{part}</Whole> : part))}</>;
}

/**
 * Marks phrases in a text that changes with the budget's status. A phrase that the current text does
 * not have is left out, so every state reads well. For fixed text, use <strong> and <Key>.
 */
export function Marked({ text, strong = [], keys = [] }: { text: string; strong?: readonly string[]; keys?: readonly string[] }) {
  const phrases = [...strong, ...keys].filter((phrase) => text.includes(phrase));
  let rest = text;
  const out: ReactNode[] = [];
  while (rest) {
    const next = phrases.map((phrase) => ({ phrase, at: rest.indexOf(phrase) })).filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at)[0];
    if (!next) { out.push(<KeepWhole key={out.length} text={rest} />); break; }
    out.push(<KeepWhole key={out.length} text={rest.slice(0, next.at)} />);
    out.push(keys.includes(next.phrase) ? <Key key={next.phrase}><KeepWhole text={next.phrase} /></Key> : <strong key={next.phrase}><KeepWhole text={next.phrase} /></strong>);
    rest = rest.slice(next.at + next.phrase.length);
  }
  return <>{out}</>;
}
