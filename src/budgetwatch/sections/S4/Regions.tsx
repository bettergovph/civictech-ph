import { Bar } from '../../components/Bar';
import { Fact } from '../../components/Fact';
import { TextBlock } from '../../components/Section';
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
 * Chart V3, the regions. The chart is the table: each bar is decoration in its amount's cell, drawn
 * under both columns. Nothing here moves, because a ranking is not a change.
 */
export function Regions() {
  return (
    <>
      <TextBlock pair={false} className="bw-s4-before">
        <h3 className="bw-finding" id="regions-chart">
          Among the regions compared, Northern Mindanao has the highest amount per person and Negros Island Region the lowest
        </h3>
      </TextBlock>

      <div className="bw-s4-chart">
        <table className="bw-s4-table" aria-labelledby="regions-chart">
          <thead>
            <tr>
              <th scope="col">Region</th>
              <th scope="col">Added projects per person, 2027 bill Congress passed</th>
            </tr>
          </thead>
          <tbody>
            {REGIONS.map(({ name, amount }) => (
              <tr key={amount}>
                <th scope="row">{name}</th>
                <td>
                  <Fact id={amount} />
                  <div className="bw-s4-bar"><Bar fact={amount} max="F-470" /></div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <TextBlock lane={false} className="bw-s4-after">
        <p>
          <strong>Bangsamoro (BARMM)</strong> cannot be compared. The list shows <Fact id="F-532" /> per person there, but most of its
          infrastructure money comes as a block grant, a lump sum that is not counted here.
        </p>
        <p className="bw-note">
          Some projects listed under Northern Mindanao, Zamboanga Peninsula and Soccsksargen are in Bangsamoro provinces. Sulu is counted in
          Zamboanga Peninsula.
        </p>
        <p className="bw-note">
          Source: BetterGov.ph, list of 2027 insertions, file built 29 December 2026; Philippine Statistics Authority, 2024 Census of
          Population, table “Total Population by Region, Province, and Highly Urbanized City”, read through BetterGov.ph’s copy; the letter,
          page 8 (section 2.1).
        </p>
      </TextBlock>
    </>
  );
}
