import type { Loop } from './loop';

const clamp = (value: number) => Math.max(0, Math.min(1, value));
export const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };

export interface Presence {
  /** 0 is away, 1 is all here. */
  amount: number;
  /** 1 while it comes from or leaves by the bottom of the window, -1 at the top. */
  side: 1 | -1;
}

/**
 * How much of a thing is here, from where its middle is: 0 is the top edge of the window, 1 the
 * bottom. It depends on the position only, so scrolling back plays everything backwards.
 */
export function presence(middle: number): Presence {
  const fromBottom = smooth((0.98 - middle) / 0.28);
  const fromTop = smooth((middle + 0.08) / 0.22);
  return fromBottom < fromTop ? { amount: fromBottom, side: 1 } : { amount: fromTop, side: -1 };
}

/**
 * Things that play when they come into view: bars, key words, answers in a list. `data-play` becomes
 * "ready" while the element is away and "on" when it is here, each time and from both directions.
 * Their words and amounts are never hidden. Without this script nothing is ever "ready".
 */
export function startPlays({ now }: Loop) {
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, intersectionRatio, target, boundingClientRect } of entries) {
      const element = target as HTMLElement;
      const enough = intersectionRatio >= 0.35 || boundingClientRect.height * intersectionRatio > now.height * 0.3;
      if (isIntersecting && enough) element.dataset.play = 'on';
      // Reset only when it is out of sight, so nothing empties in front of the reader.
      else if (!isIntersecting) element.dataset.play = 'ready';
    }
  }, { threshold: [0, 0.35, 0.7] });
  for (const element of document.querySelectorAll<HTMLElement>('[data-play]')) observer.observe(element);
}
