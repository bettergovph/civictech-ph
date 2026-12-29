import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { runScenes } from '../src/budgetwatch/scenes/steps';

const read = (file: string) => fs.readFileSync(`src/budgetwatch/${file}`, 'utf8');

/** A window with one scene of three steps. `scroll` is how far the page has moved since the stage stuck. */
function fakeWindow({ scroll = -2000, sticky = true, contentHeight = 800 } = {}) {
  const state = { scroll, sticky, contentHeight, scrolledIntoView: 0 };
  const box = (top: number) => ({ getBoundingClientRect: () => ({ top: top - state.scroll }) });
  const markers = [0, 200, 400].map((top) => box(top));
  const end = box(800);
  const stage = {
    dataset: {} as Record<string, string>,
    get scrollHeight() { return state.contentHeight; },
    clientHeight: 800,
    scrollIntoView: () => { state.scrolledIntoView++; },
  };
  const element = {
    dataset: {} as Record<string, string>,
    ...box(0),
    querySelector: (selector: string) => (selector === '[data-stage]' ? stage : end),
    querySelectorAll: () => markers,
  };
  let report = (_: unknown[]) => {};
  let onResize = () => {};
  let frames: Array<() => void> = [];
  const root = { clientWidth: 375, clientHeight: 800 };
  const win = {
    document: { documentElement: root, querySelectorAll: () => [element], fonts: { ready: Promise.resolve() } },
    IntersectionObserver: class {
      constructor(callback: (entries: unknown[]) => void) { report = callback; }
      observe() {}
    },
    getComputedStyle: () => ({ position: state.sticky ? 'sticky' : 'static' }),
    requestAnimationFrame: (callback: () => void) => { frames.push(callback); },
    addEventListener: (type: string, listener: () => void) => { if (type === 'resize') onResize = listener; },
  };
  const targets = [...markers, end];
  return {
    win: win as unknown as Window & typeof globalThis,
    stage, element, state, root,
    settle() { for (let i = 0; i < 2; i++) { const run = frames; frames = []; run.forEach((callback) => callback()); } },
    /** Scrolls, and reports only the markers that crossed, as a browser does. */
    scrollTo(next: number) {
      const inside = () => targets.map((target) => target.getBoundingClientRect().top <= 0);
      const before = inside();
      state.scroll = next;
      const after = inside();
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
  }
  const seen = fakeWindow({ scroll: 250, contentHeight: 900 });
  runScenes(seen.win);
  assert.equal(seen.element.dataset.flow, undefined, 'a scene the reader has reached must not change size');
});

test('turning the phone inside a scene keeps the picture in view, and only then', () => {
  const page = fakeWindow({ scroll: 250 });
  runScenes(page.win);
  page.state.sticky = false;
  page.resize(800, 375);
  assert.equal(page.state.scrolledIntoView, 1);
  assert.equal(page.stage.dataset.move, 'none');
  page.resize(800, 375);
  assert.equal(page.state.scrolledIntoView, 1, 'the same size again changes nothing');
  page.scrollTo(5000);
  page.resize(700, 375);
  assert.equal(page.state.scrolledIntoView, 1, 'a scene already left does not pull the reader back');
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
  }
});

test('no style can hide, delay or shrink one of the three bicam figures alone', () => {
  const css = read('sections/S3/S3.css');
  assert.doesNotMatch(css, /data-fact/);
  for (const [, selector, body] of css.matchAll(/([^{}]*\.bw-s3-(?:count|sentence|amount)[^{}]*)\{([^{}]*)\}/g)) {
    assert.doesNotMatch(body, /opacity|visibility|display:\s*none|transition|animation|transform|clip/, selector.trim());
  }
});
