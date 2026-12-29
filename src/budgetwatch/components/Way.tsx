import type { ReactNode } from 'react';
import type { ModelId } from '../art/models';
import { buildRoute, planRoute, type Kind } from '../motion/route';
import { Model } from './Model';

interface Stop {
  art: ModelId;
  label: string;
  small?: string;
}

interface WayProps {
  /** `line` is the plain dashed line a person follows. `road` is a road, because the project is one. */
  kind: Exclude<Kind, 'lead-in'>;
  /** What a reader who cannot see the drawing needs to know. */
  description: string;
  start: Stop;
  left: Stop;
  right: Stop;
  end: Stop;
  /** Names the button that sends a light along the way from where it is pressed. */
  tap?: string;
}

/**
 * Where the page puts the stops of a way, on a phone and on a wide screen: [top, height] of each, and
 * the figure's height. Only for the still picture; the script measures the real page.
 */
const TYPICAL = {
  line: { narrow: { height: 1107, start: [0, 209], sides: [397, 301], end: [904, 203] }, wide: { height: 1911, start: [0, 361], sides: [741, 422], end: [1513, 399] } },
  road: { narrow: { height: 1295, start: [0, 258], sides: [584, 300], end: [1092, 203] }, wide: { height: 2114, start: [0, 477], sides: [947, 398], end: [1715, 399] } },
} as const;

/** The finished way for a reader without scripts, stretched over the figure. */
function StillWay({ kind, size }: { kind: keyof typeof TYPICAL; size: 'narrow' | 'wide' }) {
  const wide = size === 'wide';
  const { height, start, sides, end } = TYPICAL[kind][size];
  const [width, words] = wide ? [1440, 820] : [375, kind === 'road' ? 275 : 279];
  const box = ([y, tall]: readonly [number, number], across: number) => ({ x: (width - across) / 2, y, width: across, height: tall });
  const { parts } = buildRoute(planRoute({
    kind, width, height, wide, from: [width / 2, start[1] - 4], to: [width / 2, end[0] + (wide ? 90 : 50)],
    start: box(start, 300), sides: box(sides, words), end: box(end, 300),
  }));
  const d = parts.map(({ spots }) => spots
    .filter((_, i) => i % 4 === 0 || i === spots.length - 1)
    .map(({ x, y }, i) => `${i ? 'L' : 'M'}${((x / width) * 1000).toFixed()} ${((y / height) * 1000).toFixed(1)}`)
    .join('')).join('');
  return (
    <svg className={`bw-way-still bw-way-${size}`} viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      {kind === 'road' && <path className="bw-way-edge" d={d} />}
      {kind === 'road' && <path className="bw-way-surface" d={d} />}
      <path className="bw-way-dash" d={d} />
    </svg>
  );
}

function Label({ label, small }: Stop) {
  return (
    <p className="bw-stop-label">
      <strong>{label}</strong>
      {small && <span> {small}</span>}
    </p>
  );
}

/**
 * One way that splits in two and joins again. Both branches are the same, mirrored: the notice board is
 * always left and the office door always right, at the same size, and both answers light up together.
 * The line itself is drawn by motion/road.ts, round the words and at any text size.
 */
export function Way({ kind, description, start, left, right, end, tap }: WayProps) {
  return (
    <div className="bw-way-hold">
      <figure className={`bw-way bw-way-${kind}`} data-way={kind}>
        <figcaption className="sr-only">{description}</figcaption>
        <noscript><StillWay kind={kind} size="narrow" /><StillWay kind={kind} size="wide" /></noscript>
        {tap && <button type="button" className="bw-way-tap" aria-label={tap} hidden />}
        <div className="bw-stop bw-stop-start" data-stop="start"><Model id={start.art} /><Label {...start} /></div>
        <div className="bw-stop-sides" data-stop="sides">
          <div className="bw-stop" data-answer=""><Model id={left.art} /><Label {...left} /></div>
          <div className="bw-stop" data-answer=""><Model id={right.art} /><Label {...right} /></div>
        </div>
        <div className="bw-stop bw-stop-end" data-stop="end"><Model id={end.art} /><Label {...end} /></div>
      </figure>
    </div>
  );
}

/**
 * Large dashes: first the empty line under the headline, one to sign on, then a curve past a few objects
 * and on into the page. It covers the whole top of the page, and the objects keep to their own part of it.
 */
export function LeadIn({ children }: { children: ReactNode }) {
  return <div className="bw-lead-in" data-way="lead-in"><div className="bw-lead-in-room" data-stop="start">{children}</div></div>;
}
