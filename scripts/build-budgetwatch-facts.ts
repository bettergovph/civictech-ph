/**
 * Writes src/budgetwatch/facts.generated.ts: the figures /budgetwatch may print, and nothing else.
 *
 * It reads two editorial files that stay out of the repository: facts.json (every figure, with its
 * source and check status) and content.md, whose "Figures used" table lists the approved figures and
 * their exact text. Run it by hand when either changes, and commit the result:
 *
 *   npm run budgetwatch:facts              write the module
 *   npm run budgetwatch:facts -- --check   fail if the committed module is out of date
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Figures in conflict with another source, approved only beside the figure that qualifies them. */
const APPROVED_CONFLICTS: Record<string, string> = { 'F-006': 'F-536', 'F-007': 'F-536' };

/** Verified figures that mislead on their own: PhilHealth's 2026 total holds money returned to it. */
const NEEDS_QUALIFIER: Record<string, string> = { 'F-557': 'F-568' };

const STAGES: Record<string, string> = { Bicam: 'bill', NEP: 'proposal', GAA: 'gaa', House: 'house' };

/** How the table names a stage, when it is not the word in facts.json. */
const STAGE_NAMES: Record<string, string> = { Bicam: '(bicam)', House: 'House version' };

/** Figures that are not from a budget: how the table names their source, and the unit they must have. */
const STATISTICS: Record<string, { stage: string; unit: string }> = {
  survey: { stage: 'survey', unit: 'percent' },
  census: { stage: 'census', unit: 'count' },
};

/** An amount that a budget does not contain, such as money from the state lottery. */
const OUTSIDE = 'outside the budget';

/** A statement from a news report. It has no amount, unit or year. */
const REPORT = 'none (a news report)';

interface SourceFact {
  id: string;
  value: number | null;
  unit: string | null;
  display: string;
  fiscal_year: number | null;
  budget_stage: string | null;
  status: string;
  note: string;
}

interface Row {
  id: string;
  form: 'text' | 'chart' | 'start';
  text: string;
  stage: string;
  status: string;
}

export interface TrimmedFact {
  value: number | null;
  unit: string | null;
  fiscalYear: number | null;
  stage: string;
  text?: string;
  chart?: string;
  start?: string;
  shownWith?: string;
}

/** Rows of the "Figures used" table in content.md. */
export function readFigureTable(markdown: string): Row[] {
  const section = markdown.split(/^## /m).find((part) => part.startsWith('Figures used'));
  if (!section) throw new Error('content.md has no "Figures used" section');
  return section
    .split('\n')
    .filter((line) => /^\|\s*F-\d+/.test(line))
    .map((line) => {
      const cells = line.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim());
      const [id, token, text, stage, status] = cells;
      const match = token.match(/^`\{\{(F-\d+)(?:\\\|(chart|start))?\}\}`$/);
      if (!match || match[1] !== id) throw new Error(`${id}: token ${token} does not match its row`);
      return { id, form: (match[2] ?? 'text') as Row['form'], text, stage, status };
    });
}

/** Does the text say the same amount as the traced value, at the precision it is printed? */
/** Approved wording without a number, and the range in which it is true. */
const IN_WORDS: Record<string, readonly [number, number]> = { 'only about half': [48, 52] };

export function textMatchesValue(text: string, value: number | null): boolean {
  if (value === null) return !/\d/.test(text);
  if (text in IN_WORDS) return value >= IN_WORDS[text][0] && value <= IN_WORDS[text][1];
  const match = text.match(/([\d,]+)(?:\.(\d+))?(?:\s+(thousand|million|billion|trillion))?/);
  if (!match) return false;
  const decimals = match[2]?.length ?? 0;
  const scale = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 }[match[3] ?? ''] ?? 1;
  const printed = `${match[1].replace(/,/g, '')}${match[2] ? `.${match[2]}` : ''}`;
  return (value / scale).toFixed(decimals) === printed;
}

export function trimFacts(facts: SourceFact[], rows: Row[]): Record<string, TrimmedFact> {
  const byId = new Map(facts.map((fact) => [fact.id, fact]));
  if (byId.size !== facts.length) throw new Error('facts.json has duplicate IDs');
  if (rows.length === 0) throw new Error('content.md lists no figures');

  const out: Record<string, TrimmedFact> = {};
  const problems: string[] = [];
  for (const row of rows) {
    const fact = byId.get(row.id);
    if (!fact) { problems.push(`${row.id}: not in facts.json`); continue; }
    if (out[row.id]) problems.push(`${row.id}: listed twice`);

    const shownWith = APPROVED_CONFLICTS[row.id] ?? NEEDS_QUALIFIER[row.id];
    if (fact.status !== (row.id in APPROVED_CONFLICTS ? 'conflict' : 'verified')) {
      problems.push(`${row.id}: status is "${fact.status}", so it may not be shown`);
    }
    if (row.status !== fact.status) problems.push(`${row.id}: the table says "${row.status}", facts.json says "${fact.status}"`);
    if (shownWith && !rows.some((other) => other.id === shownWith)) problems.push(`${row.id}: needs ${shownWith} on the page`);

    let stage: string | undefined;
    if (fact.budget_stage === null) {
      const [year, kind] = row.stage.split(' ');
      const statistic = STATISTICS[kind];
      if (statistic?.unit === fact.unit && year === String(fact.fiscal_year)) stage = statistic.stage;
      if (row.stage === REPORT && fact.value === null && fact.unit === null && fact.fiscal_year === null) stage = 'report';
      if (row.stage === OUTSIDE && fact.unit === 'PHP' && fact.value !== null) stage = 'outside';
    } else {
      const name = STAGE_NAMES[fact.budget_stage] ?? `(${fact.budget_stage})`;
      if (row.stage.includes(name) && row.stage.startsWith(String(fact.fiscal_year))) stage = STAGES[fact.budget_stage];
    }
    if (!stage) {
      problems.push(`${row.id}: the table says "${row.stage}", facts.json says ${fact.fiscal_year} ${fact.budget_stage ?? fact.unit}`);
      continue;
    }

    if (row.form === 'chart') {
      const approved = fact.note.match(/Rounded form a chart may use: (₱[\d.,]+ (?:million|billion|trillion))/)?.[1];
      if (approved !== row.text) problems.push(`${row.id}: chart form "${row.text}" is not the approved "${approved}"`);
    } else {
      // At the start of a sentence only the first letter may differ.
      const approved = row.form === 'start' ? fact.display[0].toUpperCase() + fact.display.slice(1) : fact.display;
      if (approved !== row.text) problems.push(`${row.id}: the table says "${row.text}", facts.json says "${approved}"`);
    }
    // The date of a report is not an amount.
    if (stage !== 'report' && !textMatchesValue(row.text, fact.value)) problems.push(`${row.id}: "${row.text}" does not match the value ${fact.value}`);

    out[row.id] = {
      value: fact.value,
      unit: fact.unit,
      fiscalYear: fact.fiscal_year,
      stage,
      [row.form]: row.text,
      ...(shownWith ? { shownWith } : {}),
    };
  }
  if (problems.length) throw new Error(`Figures not written:\n  ${problems.join('\n  ')}`);
  return out;
}

export function renderModule(facts: Record<string, TrimmedFact>, sourceHash: string): string {
  const lines = Object.entries(facts).map(([id, fact]) => `  '${id}': ${JSON.stringify(fact)},`);
  return `// Generated by scripts/build-budgetwatch-facts.ts. Do not edit: run \`npm run budgetwatch:facts\`.

/** SHA-256 of the facts.json these figures came from. */
export const FACTS_SOURCE_SHA256 = '${sourceHash}';

export const FACTS = {
${lines.join('\n')}
} as const;
`;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const factsPath = path.join(root, '.budgetwatch', 'facts.json');
  const outPath = path.join(root, 'src', 'budgetwatch', 'facts.generated.ts');
  if (!fs.existsSync(factsPath)) throw new Error('.budgetwatch/facts.json is missing. It is not in the repository; ask the page editors for it.');

  const source = fs.readFileSync(factsPath);
  const rows = readFigureTable(fs.readFileSync(path.join(root, '.budgetwatch', 'content.md'), 'utf8'));
  const facts = trimFacts(JSON.parse(source.toString('utf8')), rows);
  const module = renderModule(facts, createHash('sha256').update(source).digest('hex'));

  if (process.argv.includes('--check')) {
    if (!fs.existsSync(outPath) || fs.readFileSync(outPath, 'utf8') !== module) {
      throw new Error('facts.generated.ts is out of date. Run `npm run budgetwatch:facts`.');
    }
    console.log(`facts.generated.ts is up to date (${rows.length} figures)`);
    return;
  }
  fs.writeFileSync(outPath, module);
  console.log(`Wrote ${rows.length} figures -> src/budgetwatch/facts.generated.ts`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
