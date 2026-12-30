import { Byline } from '../../components/Byline';
import { Marked } from '../../components/Emphasis';
import { LetterButton, TextLink } from '../../components/Links';
import { Photos } from '../../components/Photo';
import { Section } from '../../components/Section';
import { StatusLine } from '../../components/StatusLine';
import type { Status } from '../../status';
import type { SectionProps } from '../types';

/**
 * The end of the road, by state: how far it has edges (what is decided), where the two lights stop, and
 * how much first light there is. More light means that more is known. The words around it say
 * the same, so the picture is not read aloud.
 */
const HORIZON: Record<Status['state'], readonly [edges: number, lights: number, light: number]> = {
  before: [0, 0.12, 0.25],
  checking: [0, 0.12, 0.6],
  'law-without-signature': [0, 0.12, 0.6],
  results: [1, 1, 1],
  'law-without-signature-results': [1, 1, 1],
};

export function S6({ status, copy, letterSize }: SectionProps) {
  const { heading, paragraphs, vetoMessageUrl } = copy.next;
  return (
    <Section
      id="next"
      field="next"
      heading={<Marked text={heading} strong={['when the President acts on the bill', 'can come later']} />}
      intro={paragraphs.map((text) => <p key={text}><Marked text={text} keys={['even if nothing is vetoed, the request for rules stays open']} /></p>)}
    >
      <Photos ids={['banner']} />
      <div className="bw-s6-horizon" data-horizon={HORIZON[status.state].join(' ')} aria-hidden="true" />
      <div className="bw-wrap bw-s6-after">
        {copy.statusLine && <StatusLine line={copy.statusLine} />}
        <LetterButton letterSize={letterSize} />
        {vetoMessageUrl && <p><TextLink href={vetoMessageUrl}>Read the President’s veto message</TextLink></p>}
        <Byline />
      </div>
    </Section>
  );
}
