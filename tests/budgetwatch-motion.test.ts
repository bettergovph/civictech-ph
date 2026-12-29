import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { scanDrawing } from '../scripts/check-budgetwatch-source';
import { MODELS } from '../src/budgetwatch/art/models';
import { PATCH_POINTS } from '../src/budgetwatch/art/patch';
import { layPoints, makePatch } from '../src/budgetwatch/art/points';
import { FACTS } from '../src/budgetwatch/facts.generated';
import { spacing } from '../src/budgetwatch/motion/lights';
import { presence } from '../src/budgetwatch/motion/presence';
import { buildRoute, planRoute, type Kind } from '../src/budgetwatch/motion/route';
import { isNotchedWheel } from '../src/budgetwatch/motion/wheel';
import { SAMPLE_STATUSES } from '../src/budgetwatch/sampleStatuses';
import { Sections } from '../src/budgetwatch/Sections';

/** How wide the page makes the words between the branches: components.css. */
const between = (width: number) => (width >= 900 ? Math.min(width - 340, 820) : Math.min(width - 100, 432));

/** A way as the page lays it out, with the words between the branches `tall` pixels high. */
function way(kind: Exclude<Kind, 'lead-in'>, width: number, tall = 300) {
  const middle = width / 2;
  const wide = width >= 900;
  return buildRoute(planRoute({
    kind, width, height: 1900 + tall, wide, from: [middle, 290], to: [middle, 1400 + tall],
    start: { x: middle - 80, y: 90, width: 160, height: 190 },
    sides: { x: middle - between(width) / 2, y: 760, width: between(width), height: tall },
    end: { x: middle - 150, y: 1360 + tall, width: 300, height: 240 },
  }));
}
const SHAPES = (['road', 'line'] as const).flatMap((kind) => [320, 375, 768, 1440].flatMap((width) => [300, 900].map((tall) => ({ kind, width, tall }))));

test('the two branches are exact mirror images, whatever the size of the text', () => {
  for (const { kind, width, tall } of SHAPES) {
    const { parts } = way(kind, width, tall);
    const [left, right] = [parts.find((p) => p.name === 'left')!, parts.find((p) => p.name === 'right')!];
    assert.equal(left.spots.length, right.spots.length);
    left.spots.forEach((spot, i) => {
      assert.ok(Math.abs(spot.y - right.spots[i].y) < 1e-6 && Math.abs(spot.x + right.spots[i].x - width) < 1e-6, `${kind} ${width}, ${i}`);
    });
  }
});

test('the lights only depend on where the reader is, move on without jumps, and reach the end', () => {
  for (const { kind, width, tall } of SHAPES) {
    const route = way(kind, width, tall);
    let before = 0;
    for (let y = 0; y <= 1900 + tall; y += 4) {
      const now = route.reach(y);
      assert.ok(now >= before && now - before < 24, `${kind} ${width}: from ${before} to ${now} at ${y}`);
      assert.equal(route.reach(y), now);
      before = now;
    }
    assert.equal(before, route.length);
  }
});

test('the way stays in the window and off the words between its branches', () => {
  for (const { kind, width, tall } of SHAPES) {
    for (const { name, spots } of way(kind, width, tall).parts) {
      for (const { x, y } of spots) {
        if (name !== 'trunk') assert.ok(x > 0 && x < width, `${kind} ${width} ${name}: ${x}`);
        const inWords = Math.abs(x - width / 2) < between(width) / 2 && y > 790 && y < 730 + tall;
        assert.ok(!inWords, `${kind} ${width} ${name}: ${x}, ${y}`);
      }
    }
  }
});

test('objects come and go at both ends of the window, the same way in both directions', () => {
  assert.deepEqual(presence(0.5), { amount: 1, side: -1 });
  assert.equal(presence(1.0).amount, 0);
  assert.equal(presence(1.05).side, 1);
  assert.equal(presence(-0.1).amount, 0);
  assert.equal(presence(-0.1).side, -1);
  for (let at = 0.75; at < 1; at += 0.05) assert.ok(presence(at).amount >= presence(at + 0.05).amount);
});

test('the notice board and the office door have the same size and the same lines in every group', () => {
  const count = (id: 'board' | 'door') => Object.fromEntries(['edge', 'mesh', 'detail', 'light'].map((group) => [group, MODELS[id].lines.filter((line) => line.group === group).length]));
  assert.deepEqual(count('board'), count('door'));
  assert.equal(MODELS.board.height, MODELS.door.height);
});

test('the HTML is the finished page: nothing in it is hidden, waiting or half open', () => {
  for (const status of Object.values(SAMPLE_STATUSES)) {
    const page = renderToStaticMarkup(h(Sections, { status }));
    assert.doesNotMatch(page, /data-reached|data-play="(?:ready|on)"|data-answer="waiting"|--bw-done/);
    // The one hidden thing is the button that only works with the script.
    assert.deepEqual([...page.matchAll(/<(\w+)[^>]* hidden=""/g)].map((match) => match[1]), ['button']);
    const ids = new Set([...page.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]));
    for (const [, names] of page.matchAll(/aria-labelledby="([^"]+)"/g)) for (const id of names.split(' ')) assert.ok(ids.has(id), `nothing is called ${id}`);
  }
});

test('one rule shows and hides the bicam count, what limits it, and the amount', () => {
  const css = fs.readFileSync('src/budgetwatch/sections/S3/S3.css', 'utf8').replace(/@media[^{]*\{/g, '');
  const hiding = [...css.matchAll(/([^{}]+)\{[^}]*(?:opacity: 0|display: none|visibility)[^}]*\}/g)].map((match) => match[1]);
  assert.deepEqual(hiding.filter((selector) => /count|sentence|amount|marks/.test(selector)), []);
  assert.equal(hiding.filter((selector) => /bw-lights-bicam[^\n]*bw-lights-result/.test(selector)).length, 1);
});

test('drawing code takes its colours from the tokens', () => {
  assert.equal(scanDrawing("g.fillStyle = '#fff';\ng.strokeStyle = `rgb(0 0 0)`; // '#000'\nconst id = '#main';").length, 2);
});

test('only the steps of a notched mouse wheel are softened', () => {
  const wheel = (over: object) => isNotchedWheel({ deltaX: 0, deltaY: 100, deltaMode: 0, wheelDeltaY: -120, ...over });
  assert.ok(wheel({}));
  assert.ok(wheel({ deltaY: 3, deltaMode: 1, wheelDeltaY: undefined }));
  // Trackpads: small steps, sideways movement, or steps that are not whole notches.
  assert.ok(!wheel({ deltaY: 4, wheelDeltaY: -12 }));
  assert.ok(!wheel({ deltaX: 6 }));
  assert.ok(!wheel({ deltaY: 73, wheelDeltaY: -219 }));
});

test('the kept scatter of points is the one that points.js makes', () => {
  assert.deepEqual(makePatch(), PATCH_POINTS);
});

test('there is exactly one light for each project, at the same spacing in both groups', () => {
  const page = renderToStaticMarkup(h(Sections, { status: SAMPLE_STATUSES.before }));
  const groups = [...page.matchAll(/data-count="(\d+)"(?: data-marked="(\d+)")?/g)].map((match) => [Number(match[1]), Number(match[2] ?? 0)]);
  assert.deepEqual(groups, [[FACTS['F-006'].value, FACTS['F-536'].value], [FACTS['F-026'].value, 0]]);
  for (const width of [288, 335, 660, 1120]) {
    const areas = groups.map(([count, marked]) => {
      const field = layPoints(count, { width, pitch: spacing(width), road: { x: 0.2, width: 0.2 }, marks: marked ? { count: marked, x: 0.1, edge: 'bottom' } : undefined });
      assert.equal(field.points.length, count);
      assert.equal(field.points.filter((point) => point.mark).length, marked);
      assert.ok(field.points.every(({ x, y }) => x >= 0 && x <= width && y >= 0 && y <= field.height));
      // No light hides another one.
      const cells = new Map<string, Array<{ x: number; y: number }>>();
      for (const point of field.points) {
        const [cx, cy] = [Math.floor(point.x / field.pitch), Math.floor(point.y / field.pitch)];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const other of cells.get(`${cx + dx} ${cy + dy}`) ?? []) {
          assert.ok(Math.hypot(point.x - other.x, point.y - other.y) > field.pitch * 0.54, `two lights touch at ${width}`);
        }
        cells.set(`${cx} ${cy}`, [...(cells.get(`${cx} ${cy}`) ?? []), point]);
      }
      return field.pitch;
    });
    assert.equal(areas[0], areas[1]);
  }
});
