import type { Loop } from './loop';

/**
 * Sets how far a block has come, 0 to 1, from where it is in the window, for scenes drawn by CSS:
 *
 *   data-scroll="0.9 0.35"   0 while its top is at 90% of the window's height, 1 from 35% on
 *   --bw-done                the result, on the block
 *   data-reached             the steps in data-steps, such as "0.3 0.7", that it has passed: "1 2"
 *
 * It depends on the position only, so scrolling back plays the scene backwards.
 */
export function startScrollScenes({ now, each, onLayout }: Loop) {
  const blocks = [...document.querySelectorAll<HTMLElement>('[data-scroll]')].map((element) => {
    const [from, to] = element.dataset.scroll!.split(' ').map(Number);
    return { element, from, to, steps: (element.dataset.steps ?? '').split(' ').filter(Boolean).map(Number), top: 0, last: '' };
  });
  onLayout(() => {
    for (const block of blocks) block.top = block.element.getBoundingClientRect().top + window.scrollY;
  });
  each(() => {
    for (const block of blocks) {
      const at = (block.top - now.y) / now.height;
      const done = Math.max(0, Math.min(1, (block.from - at) / (block.from - block.to)));
      const text = done.toFixed(3);
      if (text === block.last) continue;
      block.last = text;
      block.element.style.setProperty('--bw-done', text);
      if (block.steps.length) block.element.dataset.reached = block.steps.flatMap((step, i) => (done >= step ? [i + 1] : [])).join(' ');
    }
    return false;
  });
}
