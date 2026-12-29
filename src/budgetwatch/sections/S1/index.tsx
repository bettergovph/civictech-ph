import { Marked } from '../../components/Emphasis';
import { LetterButton } from '../../components/Links';
import { Model } from '../../components/Model';
import { StatusLine } from '../../components/StatusLine';
import { LeadIn } from '../../components/Way';
import type { SectionProps } from '../types';

export function S1({ copy, letterSize }: SectionProps) {
  return (
    <section id="letter" className="bw-s1" data-field="letter" aria-labelledby="letter-heading">
      <div className="bw-wrap bw-s1-layout">
        <p className="bw-poster" data-deep="">
          <span className="lit-type"><span>Who</span> <span>decides<b data-question="">?</b></span></span>
        </p>
        <div className="bw-s1-text">
          <h1 className="bw-s1-headline" id="letter-heading">
            <Marked text={copy.headline} strong={['veto many projects Congress added', 'keep politicians out of aid']} />
          </h1>
          <p><Marked text={copy.intro} strong={['clear rules']} keys={['does not ask for a veto of medical or cash aid', 'did not ask for a veto of medical or cash aid']} /></p>
          <StatusLine line={copy.statusLine} />
          <LetterButton letterSize={letterSize} />
          <p className="bw-note">
            Letter from the Roundtable for Inclusive Development, the People’s Budget Coalition and BetterGov.ph, 29 December 2026.
            CivicTech Journal is a BetterGov.ph project, so one of the letter’s authors also runs this site.
          </p>
        </div>
        <LeadIn>
          <Model id="board" /><Model id="door" /><Model id="bill" /><Model id="book" />
        </LeadIn>
      </div>
    </section>
  );
}
