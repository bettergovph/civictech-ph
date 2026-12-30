import { FACTS } from './facts.generated';

export type FactId = keyof typeof FACTS;

/** `text` is the approved wording for sentences, and `start` the same with a capital letter. `chart` is the rounded form approved for charts. */
export type FactForm = 'text' | 'start' | 'chart';

/** IDs that have an approved text in the given form. */
export type FactIdWith<Form extends FactForm> = {
  [Id in FactId]: (typeof FACTS)[Id] extends Record<Form, string> ? Id : never;
}[FactId];

export interface FactRecord {
  value: number | null;
  unit: string | null;
  fiscalYear: number | null;
  stage: 'gaa' | 'proposal' | 'bill' | 'house' | 'survey' | 'census' | 'report' | 'outside';
  text?: string;
  start?: string;
  chart?: string;
  /** This figure may only appear beside this other one. */
  shownWith?: FactId;
}

export function getFact(id: FactId): FactRecord {
  return FACTS[id];
}

export function factText(id: FactId, form: FactForm = 'text'): string {
  const text = getFact(id)[form];
  if (text === undefined) throw new Error(`budgetwatch: ${id} has no approved ${form} form`);
  return text;
}

/** The exact amount, for bar lengths only. Never print it. */
export function factValue(id: FactId): number {
  const { value } = getFact(id);
  if (value === null) throw new Error(`budgetwatch: ${id} has no amount`);
  return value;
}
