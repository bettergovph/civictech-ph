import type { ComponentProps, CSSProperties } from 'react';
import { Bar } from '../../components/Bar';
import { Fact, FactGroup } from '../../components/Fact';
import { Key } from '../../components/Emphasis';
import { Mark } from '../../components/Mark';
import { Finding } from '../../components/Section';
import { factValue, type FactId } from '../../facts';

type Amount = ComponentProps<typeof Fact>;

interface Program {
  /** For the IDs that tie each bar to its words. */
  id: string;
  name: string;
  explanation: string;
  /** In the order of STAGES. */
  amounts: readonly [budget2026: Amount, proposal: Amount, bill: Amount];
  /** The 2026 budget held money that has no equal in 2027, so its bar is shown in two parts. */
  split?: boolean;
}

/** Always in this order. 2026 comes first because it changes how the other two read. */
const STAGES = ['2026 budget', 'President’s 2027 proposal', '2027 bill Congress passed'] as const;

const TONES = ['thisYear', 'proposal', 'money'] as const;

/** The chart's one scale: the longest of the twelve bars. */
const LONGEST: FactId = 'F-557';

const GROUPS: readonly { label: string; side: 'steady' | 'handed-on'; programs: readonly Program[] }[] = [
  {
    label: 'Decided case by case.',
    side: 'handed-on',
    programs: [
      {
        id: 'aics',
        name: 'AICS',
        explanation: 'Assistance to Individuals in Crisis Situations: cash and other help from the social welfare department',
        amounts: [{ id: 'F-554' }, { id: 'F-337' }, { id: 'F-134' }],
      },
      {
        id: 'medical',
        name: 'Medical Assistance Program',
        explanation: 'Health department money that helps patients pay hospital bills. In 2026 it was named MAIFIP',
        amounts: [{ id: 'F-555' }, { id: 'F-297' }, { id: 'F-135' }],
      },
    ],
  },
  {
    label: 'Who qualifies is set by law.',
    side: 'steady',
    programs: [
      {
        id: 'philhealth',
        name: 'PhilHealth subsidy',
        explanation: 'Budget money for PhilHealth, mostly to pay membership fees for people the government covers',
        amounts: [{ id: 'F-557' }, { id: 'F-289', chart: true }, { id: 'F-284' }],
        split: true,
      },
      {
        id: 'cash',
        name: '4Ps',
        explanation: 'Pantawid Pamilyang Pilipino Program: cash grants to poor families who meet set rules',
        amounts: [{ id: 'F-342' }, { id: 'F-374', chart: true }, { id: 'F-341' }],
      },
    ],
  },
];

if (factValue('F-569') + factValue('F-568') !== factValue('F-557')) {
  throw new Error('budgetwatch: the two parts of the 2026 PhilHealth amount do not add up to it');
}

/**
 * The 2026 PhilHealth amount: one bar in two parts, on the chart's one scale. The first part starts at
 * zero, so it can be compared with the two bars under it. The total may not be shown without the parts.
 */
function SplitRow({ id }: { id: string }) {
  return (
    <FactGroup includes={['F-568', 'F-569']}>
      <p className="bw-s2b-figure">
        <span id={`${id}-0`}>{STAGES[0]}</span> <span><strong><Fact id="F-557" /></strong>, in two parts</span>
      </p>
      <div className="bw-track">
        <Bar fact="F-569" max={LONGEST} tone="thisYear" labelledBy={`${id}-0 ${id}-rest`} />
        <Bar fact="F-568" max={LONGEST} tone="returned" order={1} after="F-569" labelledBy={`${id}-0 ${id}-returned`} />
      </div>
      <div className="bw-s2b-parts" style={{ '--bw-from': (factValue('F-569') / factValue(LONGEST)).toFixed(6) } as CSSProperties}>
        <p id={`${id}-rest`}><strong><Fact id="F-569" /></strong> <span>Everything else</span></p>
        <p id={`${id}-returned`} className="bw-s2b-returned"><strong><Fact id="F-568" /></strong> <span>Court-ordered return</span></p>
      </div>
    </FactGroup>
  );
}

function ProgramBars({ id, name, explanation, amounts, split }: Program) {
  return (
    <div className="bw-s2b-program" data-compare="" data-play="">
      <div className="bw-s2b-head">
        <h5 className="bw-s2b-name lit-type">{name}</h5>
        <p>{explanation}</p>
      </div>
      <div className="bw-s2b-rows">
        {STAGES.map((stage, i) => (split && i === 0 ? <SplitRow key={stage} id={id} /> : (
          <div key={stage}>
            <p className="bw-s2b-figure">
              <span id={`${id}-${i}`}>{stage}</span> <strong id={`${id}-${i}-amount`}><Fact {...amounts[i]} /></strong>
            </p>
            <div className="bw-track">
              <Bar fact={amounts[i].id} max={LONGEST} tone={TONES[i]} order={i} labelledBy={`${id}-${i} ${id}-${i}-amount`} />
            </div>
          </div>
        )))}
        {split && (
          <div className="bw-s2b-beside">
            <p>
              The 2026 amount includes <Fact id="F-568" /> returned to PhilHealth under a Supreme Court decision.{' '}
              <Key>Without it, both the proposal and the 2027 bill are above 2026.</Key>
            </p>
            <p>
              The Senate finance chair says PhilHealth will also get <Fact id="F-291" /> from PCSO and Pagcor, the state lottery and gaming
              agencies. The letter says the law already requires this share, so it should add to the subsidy, not replace it. This money is not
              in the bars.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Chart V1, four aid programs, with its finding. Rendered inside S2b, before the letter. Every amount is text beside its bar, so it needs no second version for screen readers.
 *
 * It is all or nothing: if one amount stops being verified, remove the whole chart (see Sections.tsx),
 * never one bar. The proposal and the bill are not to be shown without 2026.
 */
export function Programs() {
  return (
    <div className="bw-s2b" data-field="aid">
      <div className="bw-wrap">
        <Finding beside="bill">
          Crisis aid (AICS) and hospital bill aid (Medical Assistance) are <strong>above the President’s proposal</strong>. Against 2026,
          crisis aid is <strong>about the same</strong>; hospital bill aid and cash grants (4Ps) are <strong>lower</strong>.
        </Finding>
        {GROUPS.map(({ label, side, programs }) => (
          <div className="bw-s2b-group" key={label}>
            <h4 className="bw-s2b-label"><Mark side={side} /><span>{label}</span></h4>
            {programs.map((program) => <ProgramBars key={program.id} {...program} />)}
          </div>
        ))}
        <div className="bw-notes-below bw-note">
          <p>The subsidy is only part of PhilHealth’s money.</p>
          <p>
            Source: People’s Budget Coalition, budget assessment, 29 December 2026 (sections 4.4 and 9); BetterGov.ph, 2026 budget data;
            Philippine Star, 23 December 2026 (PCSO and Pagcor); the letter, pages 11, 24, 26 and 27. Full reference in the notes.
          </p>
        </div>
      </div>
    </div>
  );
}
