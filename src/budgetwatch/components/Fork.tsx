import { Scene, type SceneTiming } from '../scenes/Scene';
import { Lane } from './Line';

const ART = '/budgetwatch/art';

export interface ForkStop {
  label: string;
  small?: string;
}

interface ForkStops {
  start: ForkStop & { art: 'hand-bill' | 'sheet-road' };
  left: ForkStop;
  right: ForkStop;
  end: ForkStop & { art: 'payment-counter' | 'budget-book' };
}

interface ForkProps extends ForkStops {
  /** What a reader who cannot see the drawing needs to know. */
  description: string;
  /**
   * The fork this one takes over from. It is only ever seen while the scene is pinned, before its
   * first step, and never read aloud or printed.
   */
  from?: ForkStops;
  /** Pins the fork, as high as the window, while the reader scrolls through its steps. */
  scene?: SceneTiming;
  /** A class for the section's own step rules, on the figure. */
  className?: string;
}

/** One piece of the line, stretched to its box while the stroke keeps its weight. */
function Piece({ name, d }: { name: string; d: string }) {
  return (
    <span className={`bw-fork-piece bw-fork-${name}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
        <path d={d} />
      </svg>
    </span>
  );
}

function Label({ name, label, small }: ForkStop & { name: string }) {
  return (
    <p className={`bw-fork-label bw-fork-label-${name}`}>
      <strong>{label}</strong>
      {small && <span>{small}</span>}
    </p>
  );
}

/** The parts that differ between the two forks. `was` marks the earlier fork's, which are decoration. */
function Stops({ start, left, right, end, was = '' }: ForkStops & { was?: string }) {
  return (
    <>
      <img className={`bw-fork-start${was}`} src={`${ART}/${start.art}.svg`} width={96} height={80} alt="" loading="lazy" decoding="async" />
      <img className={`bw-fork-end${was}`} src={`${ART}/${end.art}.svg`} width={320} height={50} alt="" loading="lazy" decoding="async" />
      <Label name={`start${was}`} {...start} />
      <div className={`bw-fork-sides${was}`}>
        <Label name={`left${was}`} {...left} />
        <Label name={`right${was}`} {...right} />
      </div>
      <Label name={`end${was}`} {...end} />
    </>
  );
}

/**
 * One path that splits in two and meets again, finished, in normal flow. The board is always left
 * and the door always right, at the same size and weight. Both forks share this geometry. The split
 * comes from the foot of the paper on phones and from its sides on wide screens.
 *
 * To draw a piece of the line in a step, uncover it: clip-path: inset(-9px -9px 100% -9px) to
 * inset(-9px). Every piece runs downwards, so a cut that moves down follows it.
 */
export function Fork({ description, start, left, right, end, from, scene, className }: ForkProps) {
  const picture = (
    <>
      <div className="bw-fork-stage">
        <Lane className="bw-fork-lane" />
        <i className="bw-fork-in" aria-hidden="true" />
        <Piece name="split-left" d="M100 0C100 60 0 10 0 100" />
        <Piece name="split-right" d="M0 0C0 60 100 10 100 100" />
        <Piece name="out-left" d="M100 0C30 0 0 20 0 100" />
        <Piece name="out-right" d="M0 0C70 0 100 20 100 100" />
        <i className="bw-fork-down bw-fork-down-left" aria-hidden="true" />
        <i className="bw-fork-down bw-fork-down-right" aria-hidden="true" />
        <Piece name="join-left" d="M0 0C0 90 100 40 100 100" />
        <Piece name="join-right" d="M100 0C100 90 0 40 0 100" />
        <img className="bw-fork-board" src={`${ART}/notice-board.svg`} width={72} height={80} alt="" loading="lazy" decoding="async" />
        <img className="bw-fork-door" src={`${ART}/office-door.svg`} width={72} height={80} alt="" loading="lazy" decoding="async" />
        <Stops {...{ start, left, right, end }} />
        {from && <div className="bw-fork-from" aria-hidden="true"><Stops {...from} was=" bw-fork-was" /></div>}
      </div>
      <i className="bw-fork-foot" aria-hidden="true" />
    </>
  );
  return (
    <figure className={className ? `bw-fork ${className}` : 'bw-fork'}>
      <figcaption className="sr-only">{description}</figcaption>
      {scene ? <Scene {...scene} className="bw-fork-pinned">{picture}</Scene> : picture}
    </figure>
  );
}
