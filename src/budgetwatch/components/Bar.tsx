import type { CSSProperties } from 'react';
import { factValue, type FactId } from '../facts';

const LOOKS = {
  money: 'lit-bar',
  thisYear: 'wire-bar is-hatched',
  proposal: 'wire-bar',
  returned: 'wire-bar is-returned',
} as const;

interface BarProps {
  fact: FactId;
  /** The chart's longest bar. Every bar of one chart must use the same one. */
  max: FactId;
  /** `money`, solid amber, only for the bill Congress passed. The others are wireframes: art/bars.css. */
  tone?: keyof typeof LOOKS;
  /** Its place in the order in which the bars of one group grow. */
  order?: number;
  /** For a bar that starts where another one ends. */
  after?: FactId;
  /** Makes it a button that compares it with its neighbours. The IDs of the words that name it. */
  labelledBy?: string;
}

/**
 * One bar on a scale that starts at zero. Its length is the exact amount divided by the longest one,
 * so it can never be typed or given a minimum. Print the amount beside it.
 */
export function Bar({ fact, max, tone = 'money', order = 0, after, labelledBy }: BarProps) {
  const share = factValue(fact) / factValue(max);
  const from = after ? factValue(after) / factValue(max) : 0;
  if (!(share > 0 && share + from <= 1.000001)) throw new Error(`budgetwatch: ${fact} does not fit a scale that ends at ${max}`);
  const props = {
    className: 'bw-bar',
    'data-bar': fact,
    'data-returned': tone === 'returned' ? '' : undefined,
    style: { '--bw-share': share.toFixed(6), '--bw-from': from.toFixed(6), '--bw-order': order } as CSSProperties,
  };
  const bar = <i className={LOOKS[tone]} />;
  return labelledBy
    ? <button type="button" {...props} aria-pressed="false" aria-labelledby={labelledBy}>{bar}</button>
    : <span {...props} aria-hidden="true">{bar}</span>;
}
