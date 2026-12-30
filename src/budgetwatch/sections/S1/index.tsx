import { Marked } from '../../components/Emphasis';
import { LetterButton } from '../../components/Links';
import { Model } from '../../components/Model';
import { LeadIn } from '../../components/Way';
import type { SectionProps } from '../types';

/** More letters than this do not leave room for the button in a desktop's first window. */
const LONG = 48;

/** The call: who asks whom for what. The line under the headline is one to sign on, and stays empty. */
export function S1({ copy, letterSize }: SectionProps) {
  return (
    <section id="letter" className="bw-s1" data-field="letter" aria-labelledby="letter-heading">
      <div className="bw-wrap bw-s1-layout">
        <h1 className={copy.headline.length > LONG ? 'bw-headline is-long' : 'bw-headline'} id="letter-heading" data-deep=""><span className="lit-type">{copy.headline}</span></h1>
        <div className="bw-s1-line" data-sign-here="" aria-hidden="true" />
        <div className="bw-s1-text">
          <p className="bw-s1-subhead">
            <Marked text={copy.subhead} strong={['use his veto powers to remove non-compliant projects', 'a more equitable financial aid system']} />
          </p>
          <p><Marked text={copy.intro} keys={['does not ask for a veto of medical or cash aid', 'did not ask for a veto of medical or cash aid']} /></p>
          <LetterButton letterSize={letterSize} />
        </div>
        <LeadIn>
          <Model id="board" /><Model id="door" /><Model id="bill" /><Model id="book" />
        </LeadIn>
      </div>
    </section>
  );
}
