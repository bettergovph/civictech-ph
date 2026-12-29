import { Key } from '../../components/Emphasis';
import { Model } from '../../components/Model';
import { Section } from '../../components/Section';

/** Everyone the budget passes. The first four come back as gates over the road in S3b. */
const STOPS = ['Proposal', 'House', 'Senate', 'Bicam', 'President'] as const;

/** What everybody needs to know first: what the budget is, who touches it, and who is speaking here. */
export function S1b() {
  return (
    <Section
      id="budget"
      field="notes"
      heading={<>The national budget is the government’s <strong>spending plan for one year</strong>.</>}
      intro={
        <p>
          It pays for schools, hospitals, roads and aid. The President proposes it. The House and the Senate each pass their own version,
          and a committee from both, called the bicam, settles the differences. Then it goes to the President, who can{' '}
          <strong>sign it and reject items in it</strong>.
        </p>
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
            Congress passed the 2027 bill in December 2026. On 29 December, the Roundtable for Inclusive Development, the People’s Budget
            Coalition and BetterGov.ph wrote to the President about it.
          </p>
          <p>CivicTech Journal is a BetterGov.ph project, so <Key>one of the letter’s authors also runs this site</Key>.</p>
        </div>
      </div>
    </Section>
  );
}
