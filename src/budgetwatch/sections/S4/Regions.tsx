import { Bar } from '../../components/Bar';
import { Fact } from '../../components/Fact';
import { Finding } from '../../components/Section';
import type { FactIdWith } from '../../facts';

/** Highest amount first. Bangsamoro is not here: its amount cannot be compared with these. */
const REGIONS: readonly { name: string; amount: FactIdWith<'text'> }[] = [
  { name: 'Northern Mindanao', amount: 'F-470' },
  { name: 'Cagayan Valley', amount: 'F-474' },
  { name: 'Cordillera (CAR)', amount: 'F-478' },
  { name: 'Bicol', amount: 'F-482' },
  { name: 'Ilocos Region', amount: 'F-565' },
  { name: 'Central Luzon', amount: 'F-488' },
  { name: 'Eastern Visayas', amount: 'F-492' },
  { name: 'Caraga', amount: 'F-496' },
  { name: 'Western Visayas', amount: 'F-500' },
  { name: 'Calabarzon', amount: 'F-504' },
  { name: 'Davao Region', amount: 'F-508' },
  { name: 'Central Visayas', amount: 'F-512' },
  { name: 'Metro Manila (NCR)', amount: 'F-515' },
  { name: 'Soccsksargen', amount: 'F-519' },
  { name: 'Mimaropa', amount: 'F-523' },
  { name: 'Zamboanga Peninsula', amount: 'F-566' },
  { name: 'Negros Island Region', amount: 'F-567' },
];

/**
 * Chart V3, the regions. The chart is the table: each bar lies under its region's name and amount.
 * Press one and a line drops from its end across the other regions.
 */
export function Regions() {
  return (
    <div className="bw-wrap bw-s4-chart">
      <Finding id="regions-chart" beside="sheet">
        Among the regions compared, Northern Mindanao has the highest amount per person and Negros Island Region the lowest
      </Finding>

      {/* The roles keep it a table for screen readers, because its rows are laid out as grids. */}
      <table role="table" className="bw-s4-table" aria-labelledby="regions-chart" data-compare="" data-play="">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Region</th>
            <th role="columnheader" scope="col">Added projects per person, 2027 bill Congress passed</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {REGIONS.map(({ name, amount }, i) => (
            <tr role="row" key={amount}>
              <th role="rowheader" scope="row" id={`region-${i}`}>{name}</th>
              <td role="cell">
                <span id={`region-${i}-amount`}><Fact id={amount} /></span>
                <div className="bw-track"><Bar fact={amount} max="F-470" order={i * 0.13} labelledBy={`region-${i} region-${i}-amount`} /></div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="bw-s4-apart bw-text">
        <strong>Bangsamoro (BARMM)</strong> cannot be compared. The list shows <Fact id="F-532" /> per person there, but most of its
        infrastructure money comes as a block grant, a lump sum that is not counted here.
      </p>
      <div className="bw-notes-below bw-note">
        <p>
          Some projects listed under Northern Mindanao, Zamboanga Peninsula and Soccsksargen are in Bangsamoro provinces. Sulu is counted in
          Zamboanga Peninsula.
        </p>
        <p>
          Source: BetterGov.ph, list of 2027 insertions, file built 29 December 2026; Philippine Statistics Authority, 2024
          census, population by region (PSA OpenSTAT table 0191A6DTHP8), read through BetterGov.ph’s copy; the letter,
          page 8 (section 2.1).
        </p>
      </div>
    </div>
  );
}
