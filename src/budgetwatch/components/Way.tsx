import type { ReactNode } from 'react';
import type { ModelId } from '../art/models';
import { buildRoute, planRoute, type Kind } from '../motion/route';
import { Model } from './Model';

interface Stop {
  art: ModelId;
  label: string;
}

interface Side extends Stop {
  /** How this side works, in three short steps. The same step of both sides stands on one level. */
  steps: readonly [string, string, string];
}

interface WayProps {
  /** `line` is the plain dashed line a person follows. `road` is a road, because the project is one. */
  kind: Exclude<Kind, 'lead-in'>;
  /** What a reader who cannot see the drawing needs to know. */
  description: string;
  start: Stop;
  left: Side;
  /** The side the letter is concerned about. Its colour and pattern never appear without the tag that says so. */
  right: Side & { tag: string };
  end: Stop;
  /** Names the button that sends a light along the way from where it is pressed. */
  tap?: string;
  sources: string;
}

/**
 * Where the page puts the stops of a way, on a phone and on a wide screen: [top, height] of each, and
 * the figure's height. Only for the still picture; the script measures the real page.
 */
const TYPICAL = {
  line: { narrow: { height: 1270, start: [0, 209], sides: [385, 491], end: [1067, 203] }, wide: { height: 1939, start: [0, 361], sides: [741, 450], end: [1540, 399] } },
  road: { narrow: { height: 1410, start: [0, 246], sides: [546, 470], end: [1206, 203] }, wide: { height: 2165, start: [0, 477], sides: [947, 450], end: [1767, 399] } },
} as const;

/** The finished way for a reader without scripts, stretched over the figure. */
function StillWay({ kind, size }: { kind: keyof typeof TYPICAL; size: 'narrow' | 'wide' }) {
  const wide = size === 'wide';
  const { height, start, sides, end } = TYPICAL[kind][size];
  const [width, words] = wide ? [1440, 860] : [375, 307];
  const box = ([y, tall]: readonly [number, number], across: number) => ({ x: (width - across) / 2, y, width: across, height: tall });
  const { parts } = buildRoute(planRoute({
    kind, width, height, wide, from: [width / 2, start[1] - 4], to: [width / 2, end[0] + (wide ? 90 : 50)],
    start: box(start, 300), sides: box(sides, words), end: box(end, 300),
  }));
  const d = (name: 'right' | 'rest') => parts.filter((part) => (part.name === 'right') === (name === 'right')).map(({ spots }) => spots
    .filter((_, i) => i % 4 === 0 || i === spots.length - 1)
    .map(({ x, y }, i) => `${i ? 'L' : 'M'}${((x / width) * 1000).toFixed()} ${((y / height) * 1000).toFixed(1)}`)
    .join('')).join('');
  const [rest, right] = [d('rest'), d('right')];
  return (
    <svg className={`bw-way-still bw-way-${size}`} viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      {kind === 'road' && <><path className="bw-way-edge" d={rest} /><path className="bw-way-edge is-other" d={right} /></>}
      {kind === 'road' && <path className="bw-way-surface" d={rest + right} />}
      <path className="bw-way-dash" d={rest} /><path className="bw-way-dash is-other" d={right} />
    </svg>
  );
}

function SideOf({ side, tag }: { side: Side; tag?: string }) {
  return (
    <div className={tag ? 'bw-stop bw-side is-other' : 'bw-stop bw-side'}>
      <Model id={side.art} />
      <div>
        <p className="bw-stop-label"><strong>{side.label}</strong></p>
        {tag && <p className="bw-side-tag">{tag}</p>}
      </div>
      <ol className="bw-steps">{side.steps.map((step) => <li key={step}>{step}</li>)}</ol>
    </div>
  );
}

/**
 * One way that splits in two and joins again. Both sides are as long, as bright and as wide as each other,
 * and both reach the end. They differ in how the line is made: one is even and complete, the other is handed
 * on, or put in piece by piece. The line itself is drawn by motion/road.ts, round the words and at any
 * text size.
 */
export function Way({ kind, description, start, left, right, end, tap, sources }: WayProps) {
  return (
    <>
      <div className="bw-way-hold">
        <figure className={`bw-way bw-way-${kind}`} data-way={kind}>
          <figcaption className="sr-only">{description}</figcaption>
          <noscript><StillWay kind={kind} size="narrow" /><StillWay kind={kind} size="wide" /></noscript>
          {tap && <button type="button" className="bw-way-tap" aria-label={tap} hidden />}
          <div className="bw-stop bw-stop-start" data-stop="start">
            <Model id={start.art} /><p className="bw-stop-label"><strong>{start.label}</strong></p>
          </div>
          <div className="bw-stop-sides" data-stop="sides"><SideOf side={left} /><SideOf side={right} tag={right.tag} /></div>
          <div className="bw-stop bw-stop-end" data-stop="end">
            <Model id={end.art} /><p className="bw-stop-label"><strong>{end.label}</strong></p>
          </div>
        </figure>
      </div>
      <p className="bw-wrap bw-note bw-way-sources">Sources: {sources}</p>
    </>
  );
}

/**
 * Large dashes: first the empty line under the headline, one to sign on, then a curve past a few objects
 * and on into the page. It covers the whole top of the page, and the objects keep to their own part of it.
 */
export function LeadIn({ children }: { children: ReactNode }) {
  return <div className="bw-lead-in" data-way="lead-in"><div className="bw-lead-in-room" data-stop="start">{children}</div></div>;
}
