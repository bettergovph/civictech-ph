import { LETTER_URL } from '../config';

/** The page's one action. The same words in S1 and S6. */
export function LetterButton({ letterSize }: { letterSize?: string }) {
  return (
    <p className="bw-action">
      <a className="letter-button" href={LETTER_URL} target="_blank" rel="noopener">
        <span>Read the full letter<span className="sr-only"> (opens in a new tab)</span></span>
      </a>
      <span className="bw-action-note">{letterSize ? `PDF, ${letterSize}` : 'PDF'}</span>
    </p>
  );
}

/** A link on its own line. */
export function TextLink({ href, children }: { href: string; children: string }) {
  return <a className="bw-link" href={href}>{children}</a>;
}
