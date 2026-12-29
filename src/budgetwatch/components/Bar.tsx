import { factValue, type FactId } from '../facts';

interface BarProps {
  fact: FactId;
  /** The chart's longest bar. Every bar of one chart must use the same one. */
  max: FactId;
  /**
   * `money` only for the bill Congress passed; the 2026 budget and the proposal are neutral.
   * `outlined` is the part of a neutral bar that is unlike the rest.
   */
  tone?: 'money' | 'neutral' | 'outlined';
}

/**
 * One bar on a scale that starts at zero. Its length is the exact amount divided by the longest
 * one, so it can never be typed or given a minimum. Decorative: print the amount beside it.
 */
export function Bar({ fact, max, tone = 'money' }: BarProps) {
  const share = factValue(fact) / factValue(max);
  if (!(share > 0 && share <= 1)) throw new Error(`budgetwatch: ${fact} does not fit a scale that ends at ${max}`);
  return <i className={`bw-bar bw-bar-${tone}`} data-bar={fact} aria-hidden="true" style={{ '--bw-share': share.toFixed(6) }} />;
}
