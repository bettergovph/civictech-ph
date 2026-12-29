import { createContext, useContext, type ReactNode } from 'react';
import { factText, getFact, type FactForm, type FactId, type FactIdWith } from '../facts';

const FactGroupContext = createContext<readonly FactId[]>([]);

type FactProps =
  | { id: FactIdWith<'text'>; chart?: false; start?: false }
  | { id: FactIdWith<'chart'>; chart: true; start?: false }
  | { id: FactIdWith<'start'>; start: true; chart?: false };

/**
 * Prints one approved figure. This is the only way a budget figure reaches the page:
 * `<Fact id="F-554" />` in text, `<Fact id="F-536" start />` at the start of a sentence, `<Fact id="F-289" chart />` for a form approved for charts.
 */
export function Fact({ id, chart, start }: FactProps) {
  const form: FactForm = chart ? 'chart' : start ? 'start' : 'text';
  const group = useContext(FactGroupContext);
  const fact = getFact(id);
  if (fact.shownWith && !group.includes(fact.shownWith)) {
    throw new Error(`budgetwatch: ${id} may only be shown with ${fact.shownWith}. Put both in <FactGroup includes={['${fact.shownWith}']}>.`);
  }
  return (
    <data value={fact.value ?? undefined} data-fact={id} data-fact-form={form === 'text' ? undefined : form}>
      {factText(id, form)}
    </data>
  );
}

interface FactGroupProps {
  includes: readonly FactId[];
  as?: 'div' | 'section' | 'tbody' | 'li';
  className?: string;
  children: ReactNode;
}

/**
 * Keeps a figure and the one that qualifies it together. Wrap the smallest block a reader sees at
 * once. The rendered-page check fails if an included figure is missing from the group.
 */
export function FactGroup({ includes, as: Tag = 'div', className, children }: FactGroupProps) {
  return (
    <FactGroupContext.Provider value={includes}>
      <Tag className={className} data-fact-group={includes.join(' ')}>
        {children}
      </Tag>
    </FactGroupContext.Provider>
  );
}
