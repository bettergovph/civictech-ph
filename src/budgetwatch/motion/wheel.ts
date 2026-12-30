import type { Loop } from './loop';

/** How quickly the page catches up with the wheel, per second. Higher is tighter. */
const CATCH_UP = 9;

/**
 * True for a notched mouse wheel. A trackpad sends many small steps and is already smooth, so it stays
 * as the system made it, and so does every wheel this is not sure about.
 */
export function isNotchedWheel({ deltaX, deltaY, deltaMode, wheelDeltaY }: { deltaX: number; deltaY: number; deltaMode: number; wheelDeltaY?: number }): boolean {
  if (deltaX || !deltaY) return false;
  if (deltaMode !== 0) return true;
  return Math.abs(deltaY) >= 50 && (wheelDeltaY === undefined || Math.abs(wheelDeltaY) % 120 === 0);
}

/** Something under the pointer that can itself scroll that way, such as a long list in a box. */
function scrollsInside(target: EventTarget | null, down: boolean): boolean {
  for (let element = target instanceof Element ? target : null; element && element !== document.body; element = element.parentElement) {
    if (element.scrollHeight <= element.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(element).overflowY)) continue;
    if (down ? element.scrollTop + element.clientHeight < element.scrollHeight - 1 : element.scrollTop > 0) return true;
  }
  return false;
}

/**
 * Softens the steps of a mouse wheel. Only that: touch, trackpads, the keyboard, the scrollbar, links,
 * find in page and zooming work as always, and any of them takes over at once. It never snaps, and it
 * never goes further than the wheel asked for.
 */
export function startWheel({ now, first, wake }: Loop) {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const root = document.documentElement;
  let goal: number | null = null;
  let at = 0;
  const stop = () => { goal = null; };

  window.addEventListener('wheel', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || now.paused) return;
    if (!isNotchedWheel(event) || scrollsInside(event.target, event.deltaY > 0)) return stop();
    event.preventDefault();
    const step = event.deltaMode === 1 ? event.deltaY * 34 : event.deltaMode === 2 ? event.deltaY * now.height : event.deltaY;
    if (goal === null) at = goal = window.scrollY;
    goal = Math.max(0, Math.min(root.scrollHeight - root.clientHeight, goal + step));
    wake();
  }, { passive: false });
  for (const type of ['keydown', 'pointerdown', 'touchstart', 'focusin', 'hashchange', 'resize']) window.addEventListener(type, stop, { passive: true });

  first((seconds) => {
    if (goal === null) return false;
    // Something else moved the page: it wins.
    if (Math.abs(window.scrollY - at) > 2) {
      stop();
      return false;
    }
    at += (goal - at) * (1 - Math.exp(-seconds * CATCH_UP));
    if (Math.abs(goal - at) < 0.5) at = goal;
    window.scrollTo({ top: at, behavior: 'instant' });
    if (at === goal) goal = null;
    return goal !== null;
  });
}
