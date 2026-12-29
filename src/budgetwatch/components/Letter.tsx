import type { ReactNode } from 'react';
import type { StatusCopy } from '../statusCopy';

/** One part of the letter's sheet, between two folds. CSS draws the paper behind the words and unfolds it. */
export function Fold({ children }: { children: ReactNode }) {
  return <div className="bw-fold"><i className="bw-fold-paper" aria-hidden="true" />{children}</div>;
}

interface LetterProps {
  /** The type of request, in the largest words after the title. */
  words: string;
  children: ReactNode;
  ask: StatusCopy['ask'];
  /** Which result to report below the sheet once the budget is signed. */
  result: 'aid' | 'projects' | 'regions';
}

/**
 * The letter speaking: the night goes black and a sheet of paper opens round one request. Nothing else
 * on the page may look like this. This page's own report goes below, outside the sheet.
 */
export function Letter({ words, children, ask, result }: LetterProps) {
  return (
    <div className="bw-letter-ground" data-field="black">
      <div className="bw-wrap">
        <div className="bw-letter" data-scroll="0.78 0.34">
          <Fold><p className="bw-letter-label">{ask.label}</p></Fold>
          <Fold><h3 className="bw-letter-words" data-deep=""><span className="lit-type">{words}</span></h3></Fold>
          <Fold><p className="bw-letter-say">{children}</p></Fold>
        </div>
        {ask.happened && <p className="bw-happened"><strong>What happened:</strong> {ask.happened[result]}</p>}
      </div>
    </div>
  );
}
