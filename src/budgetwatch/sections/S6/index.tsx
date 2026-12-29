import { LetterButton, TextLink } from '../../components/Links';
import { Section, TextBlock } from '../../components/Section';
import { StatusLine } from '../../components/StatusLine';
import type { SectionProps } from '../types';

/**
 * The end of the page's line. Before the signing it stops short, under an empty space. Afterwards it
 * reaches the edge, and the space stays empty until the results are known. The status line below
 * says the same in words, so none of this is read aloud.
 */
function Ending({ status, copy }: Pick<SectionProps, 'status' | 'copy'>) {
  const known = status.state === 'results' || status.state === 'law-without-signature-results';
  return (
    <div className={status.state === 'before' ? 'bw-s6-ending bw-s6-open' : 'bw-s6-ending'} data-arrive="" aria-hidden="true">
      {known && (
        <>
          <p className="bw-s6-result">{copy.statusLine.veto}</p>
          <p className="bw-s6-result">{copy.statusLine.rules}</p>
        </>
      )}
      <i className="bw-s6-line" />
    </div>
  );
}

export function S6({ status, copy, letterSize }: SectionProps) {
  const { heading, paragraphs, vetoMessageUrl } = copy.next;
  return (
    <Section id="next" heading={heading} intro={paragraphs.map((text) => <p key={text}>{text}</p>)}>
      <Ending status={status} copy={copy} />
      <TextBlock lane={false} className="bw-s6-after">
        <StatusLine line={copy.statusLine} />
        <LetterButton letterSize={letterSize} />
        {vetoMessageUrl && (
          <p className="bw-s6-message">
            <TextLink href={vetoMessageUrl}>Read the President’s veto message</TextLink>
          </p>
        )}
      </TextBlock>
    </Section>
  );
}
