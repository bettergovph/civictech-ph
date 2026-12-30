import { Key, Marked, Whole } from '../../components/Emphasis';
import { Fact } from '../../components/Fact';
import { Model } from '../../components/Model';
import { Photos } from '../../components/Photo';
import { Section } from '../../components/Section';
import type { SectionProps } from '../types';

/** Everyone the budget passes. The first four come back as gates over the road in S3b. */
const STOPS = ['Proposal', 'House', 'Senate', 'Bicam', 'President'] as const;

/** What is happening now and what the groups call for, then how a budget is made and who is speaking here. */
export function S1b({ copy }: SectionProps) {
  const { heading, amount: [before, after], more, calls } = copy.highlights;
  return (
    <Section
      id="budget"
      field="notes"
      label="Highlights of the groups’ call"
      heading={heading}
      intro={
        <>
          <p>
            <Marked text={before} strong={['pass a cleaner budget']} /> <strong>up to <Fact id="F-027" /></strong> {after}
          </p>
          <p><Marked text={more} strong={['the most']} /></p>
          <p>{calls}</p>
          <ul>
            <li><strong>Removal of projects that lack supporting documents</strong> and proof of planning</li>
            <li>
              <strong>Removal of projects inserted only during</strong> the Bicameral Conference Committee <strong>(bicam)</strong> meetings, as
              these are last-minute insertions
            </li>
            <li>Steps to move from a <Whole>referral-based</Whole> to <strong>a <Whole>rules-based</Whole> system</strong> for disbursement of financial aid</li>
          </ul>
        </>
      }
    >
      <figure className="bw-wrap bw-s1b-stops" data-scroll="0.85 0.3">
        <figcaption className="sr-only">
          The budget passes five stops in order: the President’s proposal, the House, the Senate, the bicam, and back to the President.
        </figcaption>
        <span className="bw-s1b-line" aria-hidden="true"><i /><b /></span>
        <ol>
          {STOPS.map((stop) => (
            <li key={stop}><img src={`/budgetwatch/art/stop-${stop === 'President' ? 'desk' : 'gate'}.svg`} alt="" />{stop}</li>
          ))}
        </ol>
      </figure>

      <div className="bw-wrap bw-s1b-text">
        <Model id="desk" />
        <div className="bw-text">
          <p>
            The national budget is the government’s <strong>spending plan for one year</strong>. The President proposes it. The House and the
            Senate each pass a version, and a committee of both, called the bicam, settles the differences. Then the President can{' '}
            <strong>sign it and reject items in it</strong>.
          </p>
          <p>
            Congress passed the 2027 bill in December 2026. On 29 December, three groups wrote to the President about it: the Roundtable for
            Inclusive Development, the People’s Budget Coalition and BetterGov.ph.
          </p>
          <p>CivicTech Journal is a BetterGov.ph project, so <Key>one of the letter’s authors also runs this site</Key>.</p>
        </div>
      </div>

      <Photos ids={['market']} />
    </Section>
  );
}
