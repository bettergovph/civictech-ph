import type { ReactNode } from 'react';

/** One part of the sheet between two creases. It stays flat, so the words on it are plain, sharp text. */
export function Panel({ scroll, children }: { scroll?: string; children: ReactNode }) {
  return <div className="letter-panel" data-scroll={scroll}><i className="letter-lamp" aria-hidden="true" />{children}</div>;
}

/** In the order of the letter. The sizes are those of the drawings, so that their room is kept. */
const AUTHORS = [
  { name: 'Roundtable for Inclusive Development', file: 'roundtable', look: 'is-roundtable', width: 233, height: 260 },
  { name: 'People’s Budget Coalition', file: 'peoples-budget', look: 'is-coalition', width: 1681, height: 897 },
  { name: 'BetterGov.ph', file: 'bettergov', look: 'is-bettergov', width: 710, height: 960 },
] as const;

/**
 * Who wrote the letter, printed at its head. `named` is the large one, with the names as text: on the first letter
 * of the page and on the full list. The small row on the letters between them repeats it, so a screen reader skips it.
 */
function Letterhead({ named }: { named: boolean }) {
  return (
    <ul className={named ? 'letterhead is-large' : 'letterhead'} aria-hidden={named ? undefined : true}>
      {AUTHORS.map(({ name, file, look, width, height }) => (
        <li key={file}>
          <img className={look} src={`/budgetwatch/logos/${file}.svg`} alt="" width={width} height={height} loading="lazy" />
          {named && <span>{name}</span>}
        </li>
      ))}
    </ul>
  );
}

/** One of the two parts that turn: a finished picture of paper. */
function Flap({ side, picture, children }: { side: 'top' | 'foot'; picture: 'request' | 'named' | 'foot'; children?: ReactNode }) {
  return (
    <div className={`letter-flap is-${side}${picture === 'named' ? ' is-named' : ''}`}>
      <picture aria-hidden="true">
        <source media="(max-width: 767px)" srcSet={`/budgetwatch/art/letter-${picture}-narrow.webp`} />
        <img src={`/budgetwatch/art/letter-${picture}-wide.webp`} alt="" loading="lazy" />
      </picture>
      {children}
    </div>
  );
}

/**
 * The letter itself, from close up: a dark sheet that unfolds, with lamplight on the part to read. Nothing
 * else on the page may look like this. Only the two outer flaps turn: art/letter.css.
 */
export function Paper({ named = false, children }: { named?: boolean; children: ReactNode }) {
  return (
    <div className="letter" data-scroll="0.9 0.3">
      <div className="letter-sheet">
        <Flap side="top" picture={named ? 'named' : 'request'}><Letterhead named={named} /></Flap>
        {children}
        <Flap side="foot" picture="foot" />
      </div>
    </div>
  );
}

interface LetterProps {
  /** The type of request, in the largest words after the title. */
  words: string;
  children: ReactNode;
  /** What came of it, for the line below the sheet. Null until the budget is signed. */
  happened: string | null;
}

/**
 * The groups speaking: the night goes black and the sheet opens on one request. The label says whose words they are.
 * This page's own report goes below the sheet.
 */
export function Letter({ words, children, happened }: LetterProps) {
  return (
    <div className="bw-letter-ground" data-field="black">
      <Paper>
        <Panel>
          <p className="bw-letter-label">The groups’ position</p>
          <h3 className="bw-letter-words"><span className="lit-type">{words}</span></h3>
          <div className="bw-letter-say">{children}</div>
        </Panel>
      </Paper>
      {happened && <p className="bw-wrap bw-happened"><strong>What happened:</strong> {happened}</p>}
    </div>
  );
}
