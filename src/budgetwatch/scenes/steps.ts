/**
 * Tells pinned scenes which step the reader has scrolled to. This is the page's only script.
 *
 * CSS decides whether a scene is pinned (scenes.css), before the first paint, so this script never
 * changes the page's height above the reader. A scene's HTML is its finished state: with no script,
 * or a late one, the reader sees that. The script sets, on each scene's stage:
 *
 *   data-step      the current step, from "0"
 *   data-reached   every step reached, "1 2 3", so CSS can ask for [data-reached~='2']
 *   data-move      how it got there: "forward" one step, "back" one step, or "none" for a jump
 *
 * and `data-flow` on a scene that turns out not to fit, which CSS then shows finished and unpinned.
 *
 * It also lets a block arrive once: `data-arrive` becomes "waiting" while the block is ahead of the
 * reader, and "arrived" when all of it is in view.
 */
interface Scene {
  element: HTMLElement;
  stage: HTMLElement;
  markers: HTMLElement[];
  passed: Set<Element>;
}

function show({ element, stage, passed }: Scene, animate: boolean) {
  if ('flow' in element.dataset) {
    // No step at all means finished, which is what an unpinned scene has to be.
    delete stage.dataset.step;
    delete stage.dataset.reached;
    delete stage.dataset.move;
    return;
  }
  const before = Number(stage.dataset.step ?? -1);
  const step = passed.size;
  if (step === before) return;
  const move = step - before === 1 ? 'forward' : step - before === -1 ? 'back' : 'none';
  stage.dataset.move = animate && before >= 0 ? move : 'none';
  stage.dataset.step = String(step);
  stage.dataset.reached = Array.from({ length: step }, (_, i) => i + 1).join(' ');
}

function runArrivals(win: Window & typeof globalThis) {
  const root = win.document.documentElement;
  const waiting = new Set<HTMLElement>();
  const arrive = (block: HTMLElement) => {
    if (waiting.delete(block)) block.dataset.arrive = 'arrived';
    observer.unobserve(block);
  };
  // Everything above the window's bottom edge counts, so a block that is jumped past has arrived too.
  const observer = new win.IntersectionObserver((entries) => {
    for (const { intersectionRatio, target } of entries) if (intersectionRatio >= 0.99) arrive(target as HTMLElement);
  }, { rootMargin: '1000000px 0px 0px 0px', threshold: 0.99 });
  const tooTall = (block: HTMLElement) => block.getBoundingClientRect().height > root.clientHeight;

  if (!win.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  for (const block of win.document.querySelectorAll<HTMLElement>('[data-arrive]')) {
    // A block the reader can already see, or could never see whole, stays finished.
    if (block.getBoundingClientRect().top < root.clientHeight || tooTall(block)) continue;
    waiting.add(block);
    block.dataset.arrive = 'waiting';
    observer.observe(block);
  }
  win.addEventListener('resize', () => waiting.forEach((block) => { if (tooTall(block)) arrive(block); }));
}

/**
 * A pinned scene is several windows high, so a new window size can move everything below it by
 * thousands of pixels. This remembers what the reader was looking at each time they stop scrolling,
 * and returns a function that puts it back after the size has changed.
 */
function keepPlace(win: Window & typeof globalThis, scenes: Scene[]): () => void {
  const root = win.document.documentElement;
  const isPinned = (stage: HTMLElement) => win.getComputedStyle(stage).position === 'sticky';
  /** How far the page has to move for the reader to see the same thing again. */
  let offset = () => 0;

  const remember = () => {
    for (const { element, stage } of scenes) {
      const { top, height } = element.getBoundingClientRect();
      const travel = height - stage.clientHeight;
      if (!isPinned(stage) || top > 0 || -top > travel) continue;
      const share = -top / travel;
      offset = () => {
        const now = element.getBoundingClientRect();
        return isPinned(stage) ? now.top + share * (now.height - stage.clientHeight) : now.top;
      };
      return;
    }
    for (const block of win.document.querySelectorAll<HTMLElement>('main :is(h1, h2, h3, h4, h5, p, li, tr, figure)')) {
      const { top, bottom } = block.getBoundingClientRect();
      if (bottom <= 0) continue;
      // Partly above the window: keep the same share of it above, because its height changes too.
      offset = () => {
        const now = block.getBoundingClientRect();
        return top >= 0 ? now.top - Math.min(top, root.clientHeight / 2) : now.top - (top / (bottom - top)) * now.height;
      };
      return;
    }
  };

  let timer = 0;
  win.addEventListener('scroll', () => {
    win.clearTimeout(timer);
    timer = win.setTimeout(remember, 120);
  }, { passive: true });
  remember();
  return () => {
    const distance = Math.round(offset());
    if (distance) win.scrollBy({ top: distance, behavior: 'instant' });
  };
}

export function runScenes(win: Window & typeof globalThis): void {
  if (!('IntersectionObserver' in win)) return;
  runArrivals(win);
  const root = win.document.documentElement;
  const scenes: Scene[] = [...win.document.querySelectorAll<HTMLElement>('[data-scene]')].flatMap((element) => {
    const stage = element.querySelector<HTMLElement>('[data-stage]');
    const markers = [...element.querySelectorAll<HTMLElement>('[data-marker]')];
    return stage ? [{ element, stage, markers, passed: new Set<Element>() }] : [];
  });

  // Until this is over, steps change without movement: the page is being laid out, not scrolled.
  let settling = 0;
  const settle = () => {
    settling++;
    win.requestAnimationFrame(() => win.requestAnimationFrame(() => { settling--; }));
  };

  const decidePinning = () => {
    for (const scene of scenes) {
      const { element, stage } = scene;
      // Only a scene that is still ahead may change size, so nothing moves in front of the reader.
      const ahead = element.getBoundingClientRect().top >= root.clientHeight;
      if (ahead) delete element.dataset.flow;
      const pinned = win.getComputedStyle(stage).position === 'sticky';
      // One that is not pinned stays so, even if a phone's address bar slides away and makes room.
      if (!pinned || (ahead && stage.scrollHeight > stage.clientHeight + 1)) element.dataset.flow = '';
      show(scene, false);
    }
  };

  for (const { markers, passed } of scenes) {
    for (const marker of markers) if (marker.getBoundingClientRect().top <= 0) passed.add(marker);
  }
  settle();
  decidePinning();
  for (const scene of scenes) {
    // The watched area is everything above the window's top edge. A marker stays inside it once
    // passed, so a jump or a fast scroll past several markers reports them all.
    const observer = new win.IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (isIntersecting) scene.passed.add(target);
        else scene.passed.delete(target);
      }
      show(scene, settling === 0);
    }, { rootMargin: '1000000px 0px -100% 0px' });
    scene.markers.forEach((marker) => observer.observe(marker));
  }

  const returnToPlace = keepPlace(win, scenes);
  let width = root.clientWidth;
  let height = root.clientHeight;
  win.addEventListener('resize', () => {
    // clientHeight ignores a phone's address bar, which comes and goes while scrolling.
    if (root.clientWidth === width && root.clientHeight === height) return;
    width = root.clientWidth;
    height = root.clientHeight;
    settle();
    for (const { stage } of scenes) stage.dataset.move = 'none';
    returnToPlace();
    decidePinning();
    returnToPlace();
  });
  // Late fonts can make a stage taller than it was when it was measured.
  void win.document.fonts?.ready.then(decidePinning);
}
