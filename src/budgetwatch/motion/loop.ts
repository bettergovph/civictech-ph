/**
 * One animation loop for everything on the page that moves. It stops by itself when nothing needs
 * another frame, and while the tab is hidden.
 */
export interface Moment {
  /** Seconds of motion so far. Stands still while motion is paused. */
  time: number;
  /** How far the page is scrolled, and the size of the window. */
  y: number;
  width: number;
  height: number;
  /** The pointer, eased, from -1 to 1 on both axes. */
  pointerX: number;
  pointerY: number;
  paused: boolean;
  /** For readers who asked for less motion: everything is drawn once, finished. */
  still: boolean;
  /** True while the page scrolls. What only idles can rest then. */
  scrolling: boolean;
  /** From 1 down to 0.5. Falls when this computer cannot keep up, and then canvases draw less often or coarser. */
  detail: number;
}

/** A frame longer than this was late, and so many late frames out of a hundred are too many. */
const LATE = 0.024;
const TOO_MANY = 0.22;

export const isWide = () => window.innerWidth >= 900;

export interface Loop {
  now: Moment;
  /** Runs `task` on every frame. It returns true while it needs another one. */
  each(task: (seconds: number) => boolean): void;
  /** Like `each`, but before everything else on the frame: for what moves the page itself. */
  first(task: (seconds: number) => boolean): void;
  /** Runs `measure` now and whenever the page's layout may have changed. */
  onLayout(measure: () => void): void;
  /** Asks for a frame. */
  wake(): void;
  setPaused(paused: boolean): void;
}

export function startLoop(still = false): Loop {
  const root = document.documentElement;
  const now: Moment = { time: 0, y: window.scrollY, width: root.clientWidth, height: window.innerHeight, pointerX: 0, pointerY: 0, paused: still, still, scrolling: false, detail: 1 };
  const pointer = { x: 0, y: 0 };
  const tasks: Array<(seconds: number) => boolean> = [];
  const early: Array<(seconds: number) => boolean> = [];
  const measures: Array<() => void> = [];
  let request = 0;
  let last = 0;
  /** The share of late frames lately, and how many frames it covers. */
  let late = 0;
  let watched = 0;
  let quiet = 0;

  const frame = (stamp: number) => {
    const seconds = Math.min(0.1, (stamp - last) / 1000);
    // The first frames after a rest, and long breaks, say nothing about speed.
    if (seconds > 0 && seconds < 0.1) {
      late += ((seconds > LATE ? 1 : 0) - late) / 50;
      watched += 1;
      if (now.detail > 0.5 && watched > 60 && late > TOO_MANY) {
        now.detail -= 0.25;
        late = watched = 0;
      }
    }
    last = stamp;
    if (!now.paused) now.time += seconds;
    let more = !now.paused;
    for (const task of early) if (task(seconds)) more = true;
    quiet = window.scrollY === now.y ? quiet + seconds : 0;
    now.scrolling = quiet < 0.15;
    now.y = window.scrollY;
    const follow = 1 - Math.exp(-seconds * 4);
    now.pointerX += (pointer.x - now.pointerX) * follow;
    now.pointerY += (pointer.y - now.pointerY) * follow;
    for (const task of tasks) if (task(seconds)) more = true;
    request = more && !document.hidden ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => {
    if (request || document.hidden) return;
    last = performance.now();
    request = requestAnimationFrame(frame);
  };
  const layout = () => {
    now.width = root.clientWidth;
    now.height = window.innerHeight;
    now.y = window.scrollY;
    for (const measure of measures) measure();
    wake();
  };

  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('pointermove', (event) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    if (!now.paused) wake();
  }, { passive: true });
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('resize', layout);
  // It reports once right away, when everything has just been measured.
  let first = true;
  new ResizeObserver(() => {
    if (!first) layout();
    first = false;
  }).observe(document.body);
  // Late fonts move words without changing the size of the page.
  void document.fonts?.ready.then(layout);

  return {
    now,
    wake,
    first: (task) => { early.push(task); },
    each: (task) => { tasks.push(task); wake(); },
    onLayout: (measure) => { measures.push(measure); measure(); },
    setPaused: (paused) => { now.paused = paused; wake(); },
  };
}
