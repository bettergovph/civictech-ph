import type { CSSProperties, ReactNode } from 'react';
import { Bar } from '../../components/Bar';
import { Key } from '../../components/Emphasis';
import { Fact } from '../../components/Fact';
import { factValue, type FactIdWith } from '../../facts';

type Id = FactIdWith<'text'>;

interface Region {
  name: string;
  /** Share of people in poverty, added money per person, total added money, and people. */
  poverty: Id;
  each: Id;
  total: Id;
  people: Id;
  /** About its poverty rate. Always visible, and part of the row, so it moves with it. */
  remark?: ReactNode;
}

/** From the most poverty to the least; a test keeps this order. Bangsamoro is not here: its amount cannot be compared. */
export const REGIONS: readonly Region[] = [
  {
    name: 'Zamboanga Peninsula', poverty: 'F-527', each: 'F-566', total: 'F-525', people: 'F-526',
    remark: <>Our estimate, with Sulu included. The letter uses <Fact id="F-093" />.</>,
  },
  { name: 'Negros Island Region', poverty: 'F-092', each: 'F-567', total: 'F-528', people: 'F-529' },
  { name: 'Bicol', poverty: 'F-483', each: 'F-482', total: 'F-480', people: 'F-481' },
  { name: 'Eastern Visayas', poverty: 'F-493', each: 'F-492', total: 'F-490', people: 'F-491' },
  { name: 'Northern Mindanao', poverty: 'F-471', each: 'F-470', total: 'F-468', people: 'F-469' },
  { name: 'Soccsksargen', poverty: 'F-520', each: 'F-519', total: 'F-517', people: 'F-518' },
  { name: 'Mimaropa', poverty: 'F-524', each: 'F-523', total: 'F-521', people: 'F-522' },
  { name: 'Caraga', poverty: 'F-497', each: 'F-496', total: 'F-494', people: 'F-495' },
  { name: 'Central Visayas', poverty: 'F-513', each: 'F-512', total: 'F-510', people: 'F-511' },
  { name: 'Davao Region', poverty: 'F-509', each: 'F-508', total: 'F-506', people: 'F-507' },
  { name: 'Western Visayas', poverty: 'F-501', each: 'F-500', total: 'F-498', people: 'F-499' },
  { name: 'Ilocos Region', poverty: 'F-091', each: 'F-565', total: 'F-484', people: 'F-485' },
  { name: 'Cagayan Valley', poverty: 'F-475', each: 'F-474', total: 'F-472', people: 'F-473' },
  { name: 'Central Luzon', poverty: 'F-489', each: 'F-488', total: 'F-486', people: 'F-487' },
  { name: 'Calabarzon', poverty: 'F-505', each: 'F-504', total: 'F-502', people: 'F-503' },
  { name: 'Cordillera (CAR)', poverty: 'F-479', each: 'F-478', total: 'F-476', people: 'F-477' },
  { name: 'Metro Manila (NCR)', poverty: 'F-516', each: 'F-515', total: 'F-077', people: 'F-514' },
];

/** Each column has its own zero line and its own scale. They are never drawn on top of each other. */
const MOST_POVERTY: Id = 'F-527';
const MOST_MONEY: Id = 'F-470';
/** The worked example: open from the start, also without a script and on paper. */
const EXAMPLE: Id = 'F-470';

/** A thin line with an end stop, for a rate. Not a bar, because bars are money. */
function Measure({ fact }: { fact: Id }) {
  return <span className="bw-measure" style={{ '--bw-share': (factValue(fact) / factValue(MOST_POVERTY)).toFixed(6) } as CSSProperties} aria-hidden="true" />;
}

/**
 * Chart V3, the regions. It is a table: poverty falls evenly from row to row, and the money beside it does
 * not. A row opens to show the sum behind its amount, and the list can be sorted: motion/regions.ts.
 */
export function Regions() {
  return (
    <div className="bw-wrap bw-s4-chart" data-regions="">
      <div className="bw-s4-tools">
        <p className="bw-text"><span className="bw-s4-tap">Tap</span><span className="bw-s4-select">Select</span> a region to see how its amount is worked out.</p>
        <p className="bw-s4-sort" hidden>
          <button type="button" data-sort="poverty" aria-pressed="true">Most poverty first</button>
          <button type="button" data-sort="money" aria-pressed="false">Most money first</button>
        </p>
        {/* Says the new text once when the order changes. Empty the rest of the time. */}
        <p className="sr-only" role="status" data-order-spoken="" />
      </div>

      {/* The roles keep it a table for screen readers, because its rows are laid out as grids. */}
      <table role="table" className="bw-s4-table" aria-labelledby="regions-heading" data-play="">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Region</th>
            <th role="columnheader" scope="col">People in poverty, 2023</th>
            <th role="columnheader" scope="col">Added projects per person, in the 2027 bill</th>
          </tr>
        </thead>
        {REGIONS.map(({ name, poverty, each, total, people, remark }, i) => (
          <tbody role="rowgroup" key={each} data-money={factValue(each)} data-region="">
            <tr role="row">
              <th role="rowheader" scope="row">
                <button type="button" aria-expanded={each === EXAMPLE} aria-controls={`sum-${each}`}>{name}</button>
              </th>
              <td role="cell"><Fact id={poverty} /><Measure fact={poverty} /></td>
              <td role="cell">
                <span className="bw-track"><Bar fact={each} max={MOST_MONEY} order={i * 0.1} /></span>
                <Fact id={each} />
              </td>
            </tr>
            {remark && <tr role="row" className="bw-s4-remark"><td role="cell" colSpan={3}>{remark}</td></tr>}
            <tr role="row" className="bw-s4-sum" id={`sum-${each}`} data-closed={each === EXAMPLE ? undefined : ''}>
              <td role="cell" colSpan={3}>
                <Fact id={total} /> in added projects ÷ <Fact id={people} /> people = about <Fact id={each} /> per person
              </td>
            </tr>
          </tbody>
        ))}
      </table>

      <p className="bw-s4-apart bw-text">
        Each amount is <Key>an average for comparison, not money given to people</Key>. The regions’ total on BetterGov.ph’s list is{' '}
        <Fact id="F-061" /> because it includes both groups above and <Fact id="F-050" /> from the Senate (<Fact id="F-051" />) outside the
        veto request.
      </p>
      <p className="bw-text">
        <strong>Bangsamoro (BARMM)</strong> cannot be compared. The list shows <Fact id="F-532" /> per person there, but most of its
        infrastructure money comes as a block grant, a lump sum that is not counted here.
      </p>
      <div className="bw-notes-below bw-note">
        <p>
          Amounts per person are worked out from exact totals, not the rounded ones shown. We do not show a whole budget per region, because we
          found no such breakdown for the bill Congress passed. Poverty rates are survey estimates for 2023 and count people, not families.
          Zamboanga Peninsula’s rate includes Sulu because its added projects and population do; the official rate leaves Sulu out. Some
          projects listed under Northern Mindanao, Zamboanga Peninsula and Soccsksargen are in Bangsamoro provinces.
        </p>
        <p>
          Source: BetterGov.ph, list of 2027 insertions, file built 29 December 2026; Philippine Statistics Authority, 2024 census (OpenSTAT
          table 0191A6DTHP8) and 2023 poverty among people (table 0031F3DF020), read through BetterGov.ph’s copy; the letter, page 8
          (section 2.1).
        </p>
      </div>
    </div>
  );
}
