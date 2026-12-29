import type { ReactNode } from 'react';
import { Bar } from '../../components/Bar';
import { Fact, FactGroup } from '../../components/Fact';
import { TextBlock } from '../../components/Section';
import { SOURCES } from '../../config';
import type { FactId } from '../../facts';
import { Scene } from '../../scenes/Scene';

const HEADS = ['Proposal', 'House', 'Senate', 'Bicam'];

/** The chart's one scale: both bars are measured against the second row's amount. */
const LONGEST: FactId = 'F-027';

interface RowProps {
  name: 'first' | 'second';
  label: string;
  /** The heads and the words in the columns, for a reader who cannot see them. */
  picture: string;
  /** How many columns, from the left, say that the projects are not in that version. */
  empty: number;
  /** Says that the projects began in the House or the Senate, across both columns. */
  beganInEither?: boolean;
  children: ReactNode;
}

function Row({ name, label, picture, empty, beganInEither, children }: RowProps) {
  return (
    <div className={`bw-s3-row bw-s3-${name}`}>
      <h4 className="bw-s3-label">{label}</h4>
      <div className="bw-s3-picture" role="img" aria-label={picture}>
        <div className="bw-s3-heads">
          {HEADS.map((head) => <span key={head}>{head}</span>)}
        </div>
        <div className="bw-s3-zone">
          <i className="bw-s3-rules" />
          <div className="bw-s3-stand">
            {HEADS.slice(0, empty).map((head) => <span key={head} className="bw-s3-empty">Not in this version</span>)}
            <i className="bw-s3-base" />
            {/* A sign and its words are one element, so neither can be seen without the other. */}
            {beganInEither && <span className="bw-s3-began">Began in one of these two</span>}
            <span className="bw-s3-here"><span className="bw-s3-word">In this version</span></span>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}

/**
 * Chart V2, the four columns. Both rows' frames are there from the start. Scrolling carries a line
 * through the four versions of the budget: past three empty ones, then to the last, where the first
 * row's projects appear. The second row follows. With no motion, both rows are simply there.
 *
 * F-006, F-007 and F-536 sit in one FactGroup and are only ever shown or hidden together, by one
 * rule on that group. Do not give any of them a style of its own that hides, delays or shrinks it.
 */
export function FourColumns() {
  return (
    <>
      <TextBlock className="bw-s3-before">
        <h3 className="bw-finding">
          On BetterGov.ph’s list, one group of projects first appears in the bicam. A larger group began in the House or Senate.
        </h3>
        <p>
          The marks only show where the projects appear. The blue bars show the amounts.
        </p>
      </TextBlock>

      <Scene height={160} at={[2, 20, 42]} className="bw-s3-columns">
        <Row
          name="first"
          label="First seen in the bicam, on BetterGov.ph’s list"
          picture="Proposal: Not in this version. House: Not in this version. Senate: Not in this version. Bicam: In this version."
          empty={3}
        >
          <FactGroup includes={['F-536']} className="bw-s3-result">
            <p className="bw-s3-count"><Fact id="F-006" /></p>
            <p className="bw-s3-sentence">But <Fact id="F-536" /> of these appeared in an earlier version of the budget.</p>
            <div className="bw-s3-amount">
              <p><Fact id="F-007" /></p>
              <Bar fact="F-007" max={LONGEST} />
            </div>
          </FactGroup>
        </Row>

        <Row
          name="second"
          label="Began in the House or the Senate"
          picture="Proposal: Not in this version. House and Senate: Began in one of these two. Bicam: In this version."
          empty={1}
          beganInEither
        >
          <div className="bw-s3-result">
            <p className="bw-s3-count"><Fact id="F-026" /></p>
            <p className="bw-s3-sentence">
              The veto request covers only those with no papers and no review. This is the most it could come to:
            </p>
            <div className="bw-s3-amount">
              <p><Fact id="F-027" /></p>
              <Bar fact="F-027" max={LONGEST} />
            </div>
          </div>
        </Row>
      </Scene>

      <TextBlock className="bw-s3-after">
        <p className="bw-note">
          Amounts are from the 2027 bill Congress passed. The list covers public works, health facilities, irrigation and farm-to-market
          roads, which link farms to the places where crops are sold. The second row leaves out Senate irrigation and farm road projects that
          the letter says were documented and reviewed.
        </p>
        <p className="bw-note">
          Source: BetterGov.ph, list of 2027 insertions, file built 29 December 2026; the letter, page 4 (Table 1), page 6 (section 1.1) and
          page 7 (section 2). The projects found in an earlier version are listed on the{' '}
          <a className="bw-inline-link" href={SOURCES.earlierProjects.url}>sources page</a>, with volume and page numbers.
        </p>
      </TextBlock>
    </>
  );
}
