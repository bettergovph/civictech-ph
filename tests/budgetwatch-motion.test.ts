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
import { factValue } from '../src/budgetwatch/facts';
import { spacing } from '../src/budgetwatch/motion/lights';
import { presence } from '../src/budgetwatch/motion/presence';
import { buildRoute, planRoute, type Kind } from '../src/budgetwatch/motion/route';
import { isNotchedWheel } from '../src/budgetwatch/motion/wheel';
import { SAMPLE_STATUSES } from '../src/budgetwatch/sampleStatuses';
import { Sections } from '../src/budgetwatch/Sections';
import { REGIONS } from '../src/budgetwatch/sections/S4/Regions';

/** A way as components.css lays it out, with the words between the branches `tall` pixels high. */
function layOut(kind: Exclude<Kind, 'lead-in'>, width: number, tall: number) {
  const wide = width >= 900;
  const middle = width / 2;
  const [start, before, after] = kind === 'road' ? (wide ? [477, 400, 290] : [246, 244, 140]) : wide ? [361, 290, 270] : [209, 132, 140];
  const across = wide ? Math.min(width - 340, 860) : Math.min(width - 68, 448);
  const box = (x: number, y: number, w: number, h: number) => ({ x, y, width: w, height: h });
  const sides = box(middle - across / 2, start + before, across, tall);
  const end = box(middle - 150, sides.y + tall + after, 300, wide ? 399 : 203);
  const first = wide ? box(0, 0, width, start) : kind === 'road' ? box(middle - 49, 0, Math.min(width * 0.6, 225), start) : box(middle - 120, 0, 240, start);
  const room = { kind, width, height: end.y + end.height, wide, from: [middle, start - 4] as const, to: [middle, end.y + 60] as const, start: first, sides, end };
  // The words of the start stand under its object. Those of a hospital bill stand above it.
  const label = kind === 'road' ? box(wide ? middle - 100 : first.x + first.width / 2 - 65, start - 30, wide ? 200 : 130, 28) : box(middle - 80, wide ? 24 : 12, 160, 24);
  // The board and the door are drawn inside their boxes; the titles and steps fill the whole width below them.
  const [air, art] = wide ? [50, tall - 230] : [26, 110];
  const objects = box(sides.x + air, sides.y + 12, across - 2 * air, art - 12);
  const texts = box(sides.x, sides.y + art, across, tall - art);
  return { plan: planRoute(room), words: [label, objects, texts] };
}
const way = (kind: Exclude<Kind, 'lead-in'>, width: number, tall = 440) => buildRoute(layOut(kind, width, tall).plan);
const SHAPES = (['road', 'line'] as const).flatMap((kind) => [320, 375, 768, 1440].flatMap((width) => [440, 900].map((tall) => ({ kind, width, tall }))));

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

test('at every width the way never meets itself, and never runs under its words', () => {
  for (const kind of ['road', 'line'] as const) for (let width = 320; width <= 1920; width += 9) for (const tall of [380, 640]) {
    const { plan, words } = layOut(kind, width, tall);
    const { parts, length, split, join } = buildRoute(plan);
    const [thin, thick] = kind === 'road' ? plan.road : [6, 6];
    const half = (s: number) => (thin + ((thick - thin) * s) / length) / 2;
    const name = `${kind}, ${width} wide, ${tall} tall`;
    // Every fourth point is enough: 24 pixels apart.
    const spots = parts.flatMap((part) => part.spots.filter((_, i) => i % 4 === 0).map((spot) => ({ ...spot, part: part.name })));
    for (const a of spots) {
      if (a.part !== 'trunk') assert.ok(a.x - half(a.s) > -4 && a.x + half(a.s) < width + 4, `${name}: ${a.part} leaves the window at ${Math.round(a.x)}`);
      for (const { x, y, width: w, height: h } of words) {
        const [dx, dy] = [Math.max(x - a.x, 0, a.x - x - w), Math.max(y - a.y, 0, a.y - y - h)];
        assert.ok(Math.hypot(dx, dy / 0.62) > half(a.s), `${name}: ${a.part} runs under words at ${Math.round(a.x)}, ${Math.round(a.y)}`);
      }
      for (const b of spots) {
        const reach = half(a.s) + half(b.s);
        const twins = (a.part === 'left' && b.part === 'right');
        // Neighbours along the way touch, of course, and so do the branches where they part and meet.
        if (b.s - a.s < 3 * reach && !twins) continue;
        if (twins && Math.min(a.s - split!, b.s - split!, join! - a.s, join! - b.s) < Math.max(3 * reach, 100)) continue;
        assert.ok(Math.hypot(b.x - a.x, (b.y - a.y) / 0.62) > reach + 6, `${name}: ${a.part} meets ${b.part} at ${Math.round(a.x)}, ${Math.round(a.y)}`);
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
    assert.doesNotMatch(page, /data-reached|data-play="(?:ready|on)"|data-at=|--bw-done/);
    // The only hidden things work with the script alone: the button on the road, and the text and buttons of the
    // regions' second order.
    assert.deepEqual([...page.matchAll(/<(\w+)[^>]* hidden=""/g)].map((match) => match[1]), ['button', 'p', 'p']);
    // Only the worked example is open. Without a script the page shows all of them: S4.css.
    assert.equal(page.match(/data-closed=""/g)?.length, REGIONS.length - 1);
    const ids = new Set([...page.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]));
    for (const [, names] of page.matchAll(/aria-labelledby="([^"]+)"/g)) for (const id of names.split(' ')) assert.ok(ids.has(id), `nothing is called ${id}`);
  }
});

test('one rule shows and hides the bicam count, what limits it, and the amount', () => {
  const css = fs.readFileSync('src/budgetwatch/sections/S3b/S3b.css', 'utf8').replace(/@media[^{]*\{/g, '');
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

test('the regions stand from most to least poverty, and every opened sum is right', () => {
  const page = renderToStaticMarkup(h(Sections, { status: SAMPLE_STATUSES.before }));
  assert.deepEqual([...page.matchAll(/id="sum-(F-\d+)"/g)].map((match) => match[1]), REGIONS.map(({ each }) => each));
  REGIONS.forEach(({ name, poverty, each, total, people }, i) => {
    if (i) assert.ok(factValue(REGIONS[i - 1].poverty) >= factValue(poverty), name);
    assert.ok(Math.abs(factValue(total) / factValue(people) - factValue(each)) < 1, name);
  });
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
