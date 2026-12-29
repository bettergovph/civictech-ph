import type { ComponentProps } from 'react';
import { Bar } from '../../components/Bar';
import { Fact, FactGroup } from '../../components/Fact';
import { Lane } from '../../components/Line';
import { Pair, TextBlock } from '../../components/Section';
import { factValue, type FactId } from '../../facts';

type Amount = ComponentProps<typeof Fact>;

interface Program {
  name: string;
  explanation: string;
  /** In the order of STAGES. */
  amounts: readonly [budget2026: Amount, proposal: Amount, bill: Amount];
  /** The 2026 budget held money that has no equal in 2027, so its bar is shown in two parts. */
  split?: boolean;
}

/** Always in this order. 2026 comes first because it changes how the other two read. */
const STAGES = ['2026 budget', 'President’s 2027 proposal', '2027 bill Congress passed'] as const;

/** The chart's one scale: the longest of the twelve bars. */
const LONGEST: FactId = 'F-557';

const GROUPS: readonly { label: string; programs: readonly Program[] }[] = [
  {
    label: 'Can run on a referral, the letter says',
    programs: [
      {
        name: 'AICS',
        explanation: 'Assistance to Individuals in Crisis Situations: cash and other help from the social welfare department',
        amounts: [{ id: 'F-554' }, { id: 'F-337' }, { id: 'F-134' }],
      },
      {
        name: 'Medical Assistance Program',
        explanation: 'Health department money that helps patients pay hospital bills',
        amounts: [{ id: 'F-555' }, { id: 'F-297' }, { id: 'F-135' }],
      },
    ],
  },
  {
    label: 'Set rules decide',
    programs: [
      {
        name: 'PhilHealth subsidy',
        explanation: 'Budget money for PhilHealth, mostly to pay membership fees for people the government covers',
        amounts: [{ id: 'F-557' }, { id: 'F-289', chart: true }, { id: 'F-284' }],
        split: true,
      },
      {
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
function SplitRow() {
  return (
    <FactGroup includes={['F-568', 'F-569']} className="bw-s2c-row">
      <p className="bw-s2c-figure">
        <span className="bw-s2c-split-stage">{STAGES[0]}</span>
        <span><Fact id="F-557" />, in two parts</span>
      </p>
      <div className="bw-s2c-split">
        <Bar fact="F-569" max={LONGEST} tone="neutral" />
        <Bar fact="F-568" max={LONGEST} tone="outlined" />
      </div>
      <div className="bw-s2c-parts" style={{ '--bw-s2c-first': (factValue('F-569') / factValue(LONGEST)).toFixed(6) }}>
        <p className="bw-s2c-part">
          <strong><Fact id="F-569" /></strong><br />Everything else
        </p>
        <p className="bw-s2c-part bw-s2c-returned">
          <Fact id="F-568" /><br />Court-ordered return
        </p>
      </div>
    </FactGroup>
  );
}

/** The rows are hidden from screen readers, which get the same amounts once, in ProgramTable. */
function ProgramBars({ name, explanation, amounts, split }: Program) {
  return (
    <div className="bw-s2c-program" data-arrive="">
      <Pair lead={<h5 className="bw-s2c-name">{name}</h5>}>
        <p className="bw-s2c-explanation">{explanation}</p>
      </Pair>
      <div className="bw-s2c-rows" aria-hidden="true">
        {STAGES.map((stage, i) => (split && i === 0 ? <SplitRow key={stage} /> : (
          <div className="bw-s2c-row" key={stage}>
            <p className="bw-s2c-figure">
              <span className="bw-s2c-stage">{stage}</span>
              <strong className="bw-s2c-amount"><Fact {...amounts[i]} /></strong>
            </p>
            <Bar fact={amounts[i].id} max={LONGEST} tone={i === 2 ? 'money' : 'neutral'} />
          </div>
        )))}
      </div>
      {split && (
        <p className="bw-s2c-beside">
          The 2026 amount includes <Fact id="F-568" /> returned to PhilHealth under a Supreme Court decision. Without it, both the proposal
          and the 2027 bill are above 2026.
        </p>
      )}
    </div>
  );
}

function ProgramTable() {
  return (
    <div className="sr-only">
      <table>
        <caption>Four aid programs: 2026 budget, President’s 2027 proposal and 2027 bill Congress passed</caption>
        <thead>
          <tr>
            <th scope="col">Program</th>
            {STAGES.map((stage) => <th scope="col" key={stage}>{stage}</th>)}
          </tr>
        </thead>
        <tbody>
          {GROUPS.flatMap(({ programs }) => programs).map(({ name, amounts, split }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {amounts.map((amount, i) => (
                <td key={amount.id}>
                  {split && i === 0 ? (
                    <FactGroup includes={['F-568', 'F-569']}>
                      <Fact {...amount} />, of which <Fact id="F-568" /> is a court-ordered return and <Fact id="F-569" /> is everything else
                    </FactGroup>
                  ) : <Fact {...amount} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Chart V1, four aid programs, with the paragraph that introduces it. Rendered inside S2, before its
 * ask line.
 *
 * It is all or nothing: if one amount stops being verified, remove the whole chart (see Sections.tsx),
 * never one bar. The proposal and the bill are not to be shown without 2026.
 */
export function S2Chart() {
  return (
    <>
      {/* The title stays over the bars at every width, so it is not one half of a pair. */}
      <TextBlock pair={false} className="bw-s2c-before">
        <Pair
          lead={
            <p>
              Each year the President sends Congress a spending plan, the National Expenditure Program or NEP. Congress changes it and passes
              a bill. The chart compares both with the 2026 budget.
            </p>
          }
        />
        <h3 className="bw-finding">
          Crisis aid (AICS) and hospital bill aid (Medical Assistance) are above the President’s proposal. Against 2026, crisis aid is about the
          same; hospital bill aid and cash grants (4Ps) are lower. PhilHealth is lower only because 2026 included a court-ordered return.
        </h3>
      </TextBlock>

      <div className="bw-s2c-chart">
        <Lane />
        {GROUPS.map(({ label, programs }) => (
          <div className="bw-s2c-group" key={label}>
            <h4 className="bw-s2c-label">{label}</h4>
            {programs.map((program) => <ProgramBars key={program.name} {...program} />)}
          </div>
        ))}
      </div>

      <TextBlock className="bw-s2c-after">
        <p>In the bill, the PhilHealth subsidy is slightly above the proposal, and 4Ps is equal to it.</p>
        <p className="bw-note">
          The subsidy is only part of PhilHealth’s money.
        </p>
        <p className="bw-note">
          Source: People’s Budget Coalition, budget assessment, 29 December 2026 (sections 4.4 and 9); BetterGov.ph, 2026
          budget data; the letter, pages 11, 24, 26 and 27. Full reference in the notes.
        </p>
        <ProgramTable />
      </TextBlock>
    </>
  );
}
