import { Lane } from '../../components/Line';
import { LetterButton } from '../../components/Links';
import { Pair } from '../../components/Section';
import { StatusLine } from '../../components/StatusLine';
import type { SectionProps } from '../types';

export function S1({ copy, letterSize }: SectionProps) {
  return (
    <section id="letter" aria-labelledby="letter-heading">
      <p className="bw-s1-poster">
        Who decides<span className="bw-s1-mark">?</span>
      </p>
      <div className="bw-s1-news">
        <Lane />
        <Pair lead={<h1 className="bw-s1-headline" id="letter-heading">{copy.headline}</h1>}>
          <p>{copy.intro}</p>
          <StatusLine line={copy.statusLine} />
          <LetterButton letterSize={letterSize} />
        </Pair>
        <Pair
          className="bw-s1-bylines"
          lead={
            <p className="bw-s1-byline">
              CivicTech Journal is a BetterGov.ph project, so one of the letter’s authors also runs this site. The project counts come from
              BetterGov.ph’s own files. Some amounts come from the People’s Budget Coalition, another author.
            </p>
          }
        >
          <p className="bw-s1-byline">
            The letter is dated 29 December 2026. It comes from the Roundtable for Inclusive Development, the People’s Budget Coalition and
            BetterGov.ph, and is addressed to the President and the budget secretary.
          </p>
        </Pair>
      </div>
    </section>
  );
}
