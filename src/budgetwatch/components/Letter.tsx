import type { ReactNode } from 'react';
import type { StatusCopy } from '../statusCopy';

/** One part of the sheet between two creases. It stays flat, so the words on it are plain, sharp text. */
export function Panel({ scroll, children }: { scroll?: string; children: ReactNode }) {
  return <div className="letter-panel" data-scroll={scroll}><i className="letter-lamp" aria-hidden="true" />{children}</div>;
}

/** One of the two parts that turn: a finished picture of blank typed lines on paper. */
function Flap({ side }: { side: 'top' | 'foot' }) {
  return (
    <i className={`letter-flap is-${side}`} aria-hidden="true">
      <picture>
        <source media="(max-width: 767px)" srcSet={`/budgetwatch/art/letter-${side}-narrow.webp`} />
        <img src={`/budgetwatch/art/letter-${side}-wide.webp`} alt="" loading="lazy" />
      </picture>
    </i>
  );
}

/**
 * The letter itself, from close up: a dark sheet that unfolds, with lamplight on the part to read. Nothing
 * else on the page may look like this. Only the two outer flaps turn: art/letter.css.
 */
export function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="letter" data-scroll="0.9 0.3">
      <div className="letter-sheet">
        <Flap side="top" />
        {children}
        <Flap side="foot" />
      </div>
    </div>
  );
}

interface LetterProps {
  /** The type of request, in the largest words after the title. */
  words: string;
  children: ReactNode;
  ask: StatusCopy['ask'];
  /** Which result to report below the sheet once the budget is signed. */
  result: 'aid' | 'projects' | 'regions';
}

/** The letter speaking: the night goes black and the sheet opens on one request. This page's own report goes below it. */
export function Letter({ words, children, ask, result }: LetterProps) {
  return (
    <div className="bw-letter-ground" data-field="black">
      <Paper>
        <Panel>
          <p className="bw-letter-label">{ask.label}</p>
          <h3 className="bw-letter-words"><span className="lit-type">{words}</span></h3>
          <p className="bw-letter-say">{children}</p>
        </Panel>
      </Paper>
      {ask.happened && <p className="bw-wrap bw-happened"><strong>What happened:</strong> {ask.happened[result]}</p>}
    </div>
  );
}
