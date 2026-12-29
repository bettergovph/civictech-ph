import type { ReactNode } from 'react';
import type { StatusCopy } from '../statusCopy';
import { Lane } from './Line';
import { Pair } from './Section';

interface AskBandProps {
  /** The type of request, in the largest words of the section. */
  words: string;
  children: ReactNode;
  ask: StatusCopy['ask'];
  /** Which result to report below the band once the budget is signed. */
  result: 'aid' | 'projects' | 'regions';
}

/** The letter speaking: one request on a full-width band. This page's own report goes below, on white. */
export function AskBand({ words, children, ask, result }: AskBandProps) {
  return (
    <>
      <div className="bw-band">
        <Lane />
        <Pair
          className="bw-band-pair"
          lead={
            <>
              <p className="bw-band-label">{ask.label}</p>
              <h3 className="bw-band-words">{words}</h3>
            </>
          }
        >
          <p className="bw-band-say">{children}</p>
        </Pair>
      </div>
      {ask.happened && (
        <div className="bw-happened">
          <Lane />
          <p><strong>What happened:</strong> {ask.happened[result]}</p>
        </div>
      )}
    </>
  );
}
