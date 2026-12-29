import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { runScenes } from '../src/budgetwatch/scenes/steps';

const read = (file: string) => fs.readFileSync(`src/budgetwatch/${file}`, 'utf8');

/** A window with one scene of three steps. `scroll` is how far the page has moved since the stage stuck. */
function fakeWindow({ scroll = -2000, sticky = true, contentHeight = 800, motion = true, blocks = [] as unknown[] } = {}) {
  const state = { scroll, sticky, contentHeight };
  const box = (top: number, height = () => 1) => ({
    getBoundingClientRect: () => ({ top: top - state.scroll, height: height(), bottom: top - state.scroll + height() }),
  });
  const markers = [0, 200, 400].map((top) => box(top));
  const stage = {
    dataset: {} as Record<string, string>,
    get scrollHeight() { return state.contentHeight; },
    clientHeight: 800,
  };
  const element = {
    dataset: {} as Record<string, string>,
    ...box(0, () => (state.sticky ? 1600 : 700)),
    querySelector: () => stage,
    querySelectorAll: () => markers,
  };
  let report = (_: unknown[]) => {};
  const observers: Array<(entries: unknown[]) => void> = [];
  let onResize = () => {};
  let afterScroll = () => {};
  let frames: Array<() => void> = [];
  let onScroll = () => {};
  // A paragraph right after the scene, 500 high.
  const after = {
    getBoundingClientRect: () => {
      const top = (state.sticky ? 1600 : 700) - state.scroll;
      return { top, height: 500, bottom: top + 500 };
    },
  };
  const root = { clientWidth: 375, clientHeight: 800 };
  const win = {
    document: { documentElement: root, querySelectorAll: (selector: string) => (selector === '[data-scene]' ? [element] : selector === '[data-arrive]' ? blocks : [after]), fonts: { ready: Promise.resolve() } },
    IntersectionObserver: class {
      constructor(callback: (entries: unknown[]) => void) { observers.push(callback); report = callback; }
      observe() {}
      unobserve() {}
    },
    matchMedia: () => ({ matches: motion }),
    getComputedStyle: () => ({ position: state.sticky ? 'sticky' : 'static' }),
    requestAnimationFrame: (callback: () => void) => { frames.push(callback); },
    setTimeout: (callback: () => void) => { afterScroll = callback; return 1; },
    clearTimeout: () => {},
    scrollBy: ({ top }: { top: number }) => { state.scroll += top; },
    addEventListener: (type: string, listener: () => void) => {
      if (type === 'resize') onResize = listener;
      if (type === 'scroll') onScroll = listener;
    },
  };
  const targets = markers;
  return {
    win: win as unknown as Window & typeof globalThis,
    stage, element, state, root,
    arrivals: (entries: unknown[]) => observers[0](entries),
    settle() { for (let i = 0; i < 2; i++) { const run = frames; frames = []; run.forEach((callback) => callback()); } },
    /** Scrolls, and reports only the markers that crossed, as a browser does. */
    scrollTo(next: number) {
      const inside = () => targets.map((target) => target.getBoundingClientRect().top <= 0);
      const before = inside();
      state.scroll = next;
      const after = inside();
      onScroll();
      afterScroll();
      report(targets.flatMap((target, i) => (before[i] === after[i] ? [] : [{ target, isIntersecting: after[i] }])));
    },
    resize(width: number, height: number) { root.clientWidth = width; root.clientHeight = height; onResize(); },
  };
}

test('a scene ahead of the reader starts at step 0 and moves one step at a time, both ways', () => {
  const page = fakeWindow();
  runScenes(page.win);
  page.settle();
  assert.deepEqual(page.stage.dataset, { move: 'none', step: '0', reached: '' });
  page.scrollTo(10);
  assert.deepEqual(page.stage.dataset, { move: 'forward', step: '1', reached: '1' });
  page.scrollTo(210);
  assert.deepEqual(page.stage.dataset, { move: 'forward', step: '2', reached: '1 2' });
  page.scrollTo(10);
  assert.deepEqual(page.stage.dataset, { move: 'back', step: '1', reached: '1' });
});

test('a jump past a scene shows it finished, without playing the steps', () => {
  const page = fakeWindow();
  runScenes(page.win);
  page.settle();
  page.scrollTo(5000);
  assert.deepEqual(page.stage.dataset, { move: 'none', step: '3', reached: '1 2 3' });
});

test('a page that loads in the middle of a scene shows the right step at once', () => {
  const page = fakeWindow({ scroll: 250 });
  runScenes(page.win);
  assert.deepEqual(page.stage.dataset, { move: 'none', step: '2', reached: '1 2' });
});

test('a scene that is not pinned or does not fit is shown finished', () => {
  for (const options of [{ sticky: false }, { contentHeight: 900 }]) {
    const page = fakeWindow(options);
    runScenes(page.win);
    assert.equal(page.element.dataset.flow, '');
    assert.deepEqual(page.stage.dataset, {}, 'no step, so nothing is hidden');
  }
  const seen = fakeWindow({ scroll: 250, contentHeight: 900 });
  runScenes(seen.win);
  assert.equal(seen.element.dataset.flow, undefined, 'a scene the reader has reached must not change size');
});

test('a new window size does not move the reader, inside a scene or below it', () => {
  const inside = fakeWindow({ scroll: 250 });
  runScenes(inside.win);
  inside.state.sticky = false;
  inside.resize(800, 375);
  assert.equal(inside.state.scroll, 0, 'the unpinned picture is at the top of the window');
  assert.deepEqual(inside.stage.dataset, {}, 'and finished');
  inside.state.sticky = true;
  inside.resize(375, 800);
  assert.deepEqual(inside.stage.dataset, {}, 'still finished when the phone is turned back');

  const below = fakeWindow();
  runScenes(below.win);
  below.scrollTo(1700); // 100 into the paragraph after the scene
  below.state.sticky = false; // the scene loses 900
  below.resize(800, 375);
  assert.equal(below.state.scroll, 800, 'still 100 into the same paragraph');
  below.resize(800, 375);
  assert.equal(below.state.scroll, 800, 'the same size again changes nothing');
});

test('a scene that starts unpinned is never pinned behind the reader', () => {
  const page = fakeWindow({ scroll: 1700, sticky: false });
  runScenes(page.win);
  assert.equal(page.element.dataset.flow, '');
});

test('a block arrives once, when all of it is in view or it has been jumped past', () => {
  const block = (top: number, height = 300) => ({ dataset: { arrive: '' } as Record<string, string>, getBoundingClientRect: () => ({ top, height }) });
  const [ahead, seen, tooTall] = [block(2000), block(100), block(2000, 900)];
  const page = fakeWindow({ blocks: [ahead, seen, tooTall] });
  runScenes(page.win);
  assert.deepEqual([ahead, seen, tooTall].map((b) => b.dataset.arrive), ['waiting', '', '']);
  page.arrivals([{ target: ahead, intersectionRatio: 0.4 }]);
  assert.equal(ahead.dataset.arrive, 'waiting');
  page.arrivals([{ target: ahead, intersectionRatio: 1 }]);
  assert.equal(ahead.dataset.arrive, 'arrived');

  const still = block(2000);
  runScenes(fakeWindow({ motion: false, blocks: [still] }).win);
  assert.equal(still.dataset.arrive, '', 'reduced motion shows the finished block');
});

test('without IntersectionObserver nothing is touched, so the finished page stays', () => {
  const page = fakeWindow();
  delete (page.win as { IntersectionObserver?: unknown }).IntersectionObserver;
  runScenes(page.win);
  assert.deepEqual(page.stage.dataset, {});
});

test('every stylesheet that hides a later step does so only inside the pinning condition', () => {
  const condition = read('scenes/scenes.css').match(/@media screen and \(scripting: enabled\)[^{]+/)![0].trim();
  for (const file of fs.readdirSync('src/budgetwatch', { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.css'))) {
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [found] of css.matchAll(/@media[^{]*scripting[^{]*/g)) assert.equal(found.trim(), condition, file);
    // Outside @media … scripting blocks, no rule may look at the step.
    let outside = css;
    for (let start = outside.indexOf(condition); start >= 0; start = outside.indexOf(condition)) {
      let depth = 0;
      let end = outside.indexOf('{', start);
      do { if (outside[end] === '{') depth++; if (outside[end] === '}') depth--; end++; } while (depth);
      outside = outside.slice(0, start) + outside.slice(end);
    }
    assert.doesNotMatch(outside, /data-(?:step|reached|move)/, file);
    // The same for blocks that arrive once: only on screen, never on paper. The script checks for reduced motion.
    for (const { index } of css.matchAll(/data-arrive/g)) {
      const media = css.slice(0, index).match(/@media[^{]*(?=\{(?:[^{}]|\{[^{}]*\})*$)/g)?.at(-1) ?? '';
      assert.match(media, /^@media screen\b/, `${file}: data-arrive`);
    }
  }
});

test('no style can hide, delay or shrink one of the three bicam figures alone', () => {
  const css = read('sections/S3/S3.css');
  assert.doesNotMatch(css, /data-fact/);
  for (const [, selector, body] of css.matchAll(/([^{}]*\.bw-s3-(?:count|sentence|amount)[^{}]*)\{([^{}]*)\}/g)) {
    assert.doesNotMatch(body, /opacity|visibility|display:\s*none|transition|animation|transform|clip/, selector.trim());
  }
});
