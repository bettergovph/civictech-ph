import { Key, Marked, Whole } from '../../components/Emphasis';
import { Panel, Paper } from '../../components/Letter';
import type { SectionProps } from '../types';

/** What the letter asks, and what it leaves alone, before any argument. The first letter on the page. Its two titles are its headings. */
export function S1c({ copy: { calls } }: SectionProps) {
  return (
    <section id="calls" className="bw-letter-ground" data-field="black" aria-label={calls.name}>
      <Paper named>
        <Panel>
          <div className="bw-s1c-lists">
            <div>
              <h2 className="bw-s1c-title"><span className="lit-type">{calls.asks[0]} <span>{calls.asks[1]}</span></span></h2>
              <ul>
                <li>A veto of projects that <strong>lack supporting documents</strong></li>
                <li>A veto of projects that were <strong>only added during the bicam</strong></li>
                <li>
                  Steps to move from <Whole>referral-based</Whole> to <Whole>rules-based</Whole> disbursement of financial aid: patients should
                  receive aid <strong>because they qualified for it</strong>, not because a politician approved it
                </li>
              </ul>
            </div>
            <div>
              <h2 className="bw-s1c-title">
                <span className="lit-type">{calls.doesNotAsk[0]} <span><b>NOT</b> {calls.doesNotAsk[1]}</span></span>
              </h2>
              <ul>
                <li><Key>Removal of cash aid or medical aid</Key></li>
              </ul>
              <p><Marked text={calls.proposal} /></p>
            </div>
          </div>
        </Panel>
      </Paper>
    </section>
  );
}
