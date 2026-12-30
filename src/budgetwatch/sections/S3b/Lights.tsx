import type { ReactNode } from 'react';
import { layPoints } from '../../art/points';
import { Bar } from '../../components/Bar';
import { Key } from '../../components/Emphasis';
import { Fact, FactGroup } from '../../components/Fact';
import { SOURCES } from '../../config';
import { factValue, type FactId } from '../../facts';
import { spacing } from '../../motion/lights';

/** What the first match found, not what is so: a later check found some of these projects in an earlier version (F-536). */
const NONE_FOUND = 'Not found in our first match';
const HERE = 'In this version';

/** The picture's one scale for amounts: both bars are measured against the second group's. */
const LONGEST: FactId = 'F-027';

/** Common phone widths. The narrower the phone, the taller a pool: its lights keep their distance. */
const PHONES = [320, 360, 375, 390, 412, 430] as const;
const TABLET = 768;
const MARGINS = 40;
const WIDEST = 1120;

/** How tall a group's pool is, so that the page keeps the right room for it and nothing moves later. */
function room(count: number): Record<string, string> {
  const pool = (width: number) => layPoints(count, { width, pitch: spacing(width), road: { x: 0.2, width: 0.285 } }).height;
  return {
    ...Object.fromEntries([...PHONES, TABLET].map((phone) => [`--bw-pool-${phone}`, `${Math.ceil(pool(phone - MARGINS))}px`])),
    '--bw-pool-wide': [WIDEST, Math.ceil(pool(WIDEST))].join(' / '),
  };
}

interface GroupProps {
  id: 'bicam' | 'chambers';
  label: string;
  /** How many projects, and how many of them have another colour. */
  count: FactId;
  marked?: FactId;
  /** The four gates, from top to bottom. */
  gates: ReactNode;
  /** Where in the window its scene plays, and the steps in it: motion/scroll.ts. */
  scroll: string;
  steps: string;
  children: ReactNode;
}

function Group({ id, label, count, marked, gates, scroll, steps, children }: GroupProps) {
  const all = factValue(count);
  return (
    <div
      className={`bw-lights bw-lights-${id}`}
      data-lights=""
      data-arrive={id === 'bicam' ? 'together' : 'cloud'}
      data-count={all}
      data-marked={marked && factValue(marked)}
      data-scroll={scroll}
      data-steps={steps}
      style={room(all)}
    >
      <h4 className="bw-lights-label">{label}</h4>
      <div className="bw-lights-picture">
        <div className="bw-gates">{gates}</div>
        <div className="bw-lights-field town-lights" aria-hidden="true">
          <noscript>
            <picture>
              <source media="(min-width: 900px)" srcSet={`/budgetwatch/art/lights-${id}-wide.svg`} />
              <img src={`/budgetwatch/art/lights-${id}-narrow.svg`} alt="" loading="lazy" />
            </picture>
          </noscript>
        </div>
      </div>
      {children}
    </div>
  );
}

function Gate({ stage, children }: { stage: string; children?: ReactNode }) {
  return (
    <p className="bw-gate" data-gate="">
      <noscript><img src="/budgetwatch/art/gate.svg" alt="" loading="lazy" /></noscript>
      <strong>{stage}</strong>{children && <> {children}</>}
    </p>
  );
}

/**
 * Picture V2, lights on the road: one light is one project. The road runs down past the four stages of
 * the budget. For the first group nothing lights up until the last of them. For the second, lights begin
 * between the House and the Senate, travel on, and settle at the same spacing.
 *
 * F-006, F-007 and F-536 sit in one FactGroup and are only ever shown or hidden together, by one
 * rule on that group. Do not give any of them a style of its own that hides, delays or shrinks it.
 */
export function Lights() {
  return (
    <div className="bw-s3b-lights" data-field="columns">
      <div className="bw-wrap">
        <h3 className="bw-finding">
          One group of projects <strong>first appears in the bicam</strong>. A <strong>larger one</strong> began in the House or Senate.
        </h3>
        <p className="bw-s3b-how bw-text">One light is one project. The amber bars show the amounts.</p>

        <Group
          id="bicam"
          label="First seen in the bicam, on BetterGov.ph’s list"
          count="F-006"
          marked="F-536"
          scroll="0.74 0.2"
          steps="0.7"
          gates={
            <>
              <Gate stage="Proposal"><span>{NONE_FOUND}</span></Gate>
              <Gate stage="House"><span>{NONE_FOUND}</span></Gate>
              <Gate stage="Senate"><span>{NONE_FOUND}</span></Gate>
              <Gate stage="Bicam"><span className="bw-gate-here">{HERE}</span></Gate>
            </>
          }
        >
          <FactGroup includes={['F-536']} className="bw-lights-result">
            <p className="bw-lights-count"><Fact id="F-006" /></p>
            <p className="bw-lights-sentence">
              A later check found <span data-marks=""><Key><Fact id="F-536" /></Key></span> of the <Fact id="F-006" /> in an earlier version.
            </p>
            <div className="bw-lights-amount">
              <p><Fact id="F-007" /></p>
              <div className="bw-track"><Bar fact="F-007" max={LONGEST} /></div>
            </div>
          </FactGroup>
        </Group>

        <Group
          id="chambers"
          label="Began in the House or the Senate, on BetterGov.ph’s list"
          count="F-026"
          scroll="0.66 0.02"
          steps="0.22 0.78"
          gates={
            <>
              <Gate stage="Proposal"><span>{NONE_FOUND}</span></Gate>
              {/* One sentence for both names, because the list does not say in which of the two they were. */}
              <div className="bw-gate-pair">
                <Gate stage="House" /><Gate stage="Senate" />
                <p className="bw-gate-both">In one or both of these</p>
              </div>
              <Gate stage="Bicam"><span className="bw-gate-here">{HERE}</span></Gate>
            </>
          }
        >
          <div className="bw-lights-result">
            <p className="bw-lights-count"><Fact id="F-026" /></p>
            <p className="bw-lights-sentence">
              The veto request covers <strong>all House and Senate additions</strong>, <Key>except those with papers and a proper review</Key>. This is
              the most it could come to:
            </p>
            <div className="bw-lights-amount">
              <p><Fact id="F-027" /></p>
              <div className="bw-track"><Bar fact="F-027" max={LONGEST} /></div>
            </div>
          </div>
        </Group>

        <div className="bw-notes-below bw-note">
          <p>
            Amounts are from the 2027 bill Congress passed. The list covers public works, health facilities, irrigation and farm-to-market
            roads, which link farms to the places where crops are sold. The second group leaves out Senate irrigation and farm road projects,
            because the veto request does not cover them.
          </p>
          <p>
            Source: BetterGov.ph, list of 2027 insertions, file built 29 December 2026; the letter, page 4 (Table 1), page 6 (section 1.1) and
            page 7 (section 2). The projects found in an earlier version are listed on the{' '}
            <a className="bw-inline-link" href={SOURCES.earlierProjects.url}>sources page</a>, with volume and page numbers. Endorsements:
            BetterGov.ph, project review data, read on 29 December 2026; the letter, page 9 (section 2.2). The bill also accepts some other papers
            in place of an endorsement (Volume I-B, page 111).
          </p>
        </div>
      </div>
    </div>
  );
}
