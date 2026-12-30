import { MODELS } from '../art/models';
import { drawPoints, layPointsInSteps, type PointField } from '../art/points';
import { draw, drawRoad, ribbon } from '../art/wire';
import type { Loop } from './loop';
import type { Palette } from './palette';

/** Pixels from light to light. It is the same for every group, so a pool is as much larger as its count is. */
export const spacing = (width: number) => Math.max(4.1875, width / 160);

/** Sizes of the road and its gates, in pixels. `across` is the width of the loose cloud on the road. */
const ROAD = {
  narrow: { middle: 76, road: 104, gate: [132, 56], across: 92, lines: { edge: 1.2, detail: 0.9 }, dots: 1.1 },
  wide: { middle: 190, road: 252, gate: [320, 132], across: 224, lines: { edge: 1.7, detail: 1.2 }, dots: 1.8 },
} as const;
/** These two widths count in rem, as in S3b.css: with large text a wide window gets the narrower layout. */
const atLeast = (width: string) => window.matchMedia(`(min-width: ${width})`).matches;
const sizes = () => ROAD[atLeast('56.25rem') ? 'wide' : 'narrow'];

/**
 * The road runs down past the four stages of the budget, and every project is one light. The counts are
 * in the HTML (data-count, data-marked) and come from the facts.
 *
 * data-arrive="together": all lights come on in place, in one step.
 * data-arrive="cloud": they begin between the second and the third gate as a loose cloud, travel down
 * the road and settle at the same spacing. How far they are follows the reader, in both directions.
 */
export function startLights({ now, each, onLayout, wake }: Loop, colours: Palette) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const layer = (picture: Element) => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    picture.prepend(canvas);
    return { canvas, context: canvas.getContext('2d')! };
  };

  const groups = [...document.querySelectorAll<HTMLElement>('[data-lights]')].map((element) => {
    const picture = element.querySelector<HTMLElement>('.bw-lights-picture')!;
    // The lights are drawn over the road, and both under the words.
    const lights = layer(picture);
    const road = layer(picture);
    return {
      element, picture, road, lights,
      cloud: element.dataset.arrive === 'cloud',
      count: Number(element.dataset.count),
      marked: Number(element.dataset.marked ?? 0),
      result: element.querySelector<HTMLElement>('.bw-lights-result')!,
      field: null as PointField | null,
      /** The lights being laid out for a new width, a step at a time. */
      work: null as ReturnType<typeof layPointsInSteps> | null,
      width: 0, height: 0, top: 0, words: 0,
      /** The middle of each gate, on the picture. */
      gates: [] as number[],
      on: 0, pressed: 0, press: false, drawn: '', roadDrawn: '',
    };
  });
  type Group = (typeof groups)[number];

  /** On a phone the words stand below the lights, otherwise beside the gates, above them. */
  const below = () => !atLeast('40rem');

  /** Measures everything the drawing needs, and leads the group's thin line from the lights to its words. */
  function place(group: Group) {
    const { picture, road, lights, field, result } = group;
    const pool = picture.querySelector<HTMLElement>('.bw-lights-field')!;
    if (field) pool.style.height = `${Math.ceil(field.height)}px`;
    const box = picture.getBoundingClientRect();
    const gates = [...picture.querySelectorAll('[data-gate]')].map((gate) => { const r = gate.getBoundingClientRect(); return r.top - box.top + r.height / 2; });
    Object.assign(group, { height: box.height, top: pool.getBoundingClientRect().top - box.top, gates, drawn: '', roadDrawn: '' });
    for (const { canvas } of [road, lights]) {
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
    }
    if (!field) return;

    const words = result.getBoundingClientRect();
    const line = below() ? 0.12 * box.width : words.left - 20 - box.left;
    // On a wide screen the line goes down to the level of the lights, then across to them.
    const { marks, points, pitch } = field;
    const near = points.filter(({ x }) => Math.abs(x - line) < pitch * 1.6).map(({ y }) => y);
    const rim = below() ? Math.max(...near) - pitch : Math.min(...near) + pitch;
    const [x, y] = marks ? [marks.x + marks.width / 2, marks.y + marks.height / 2] : [line, rim];
    const across = below() ? x - 5 : line - (marks ? marks.x + marks.width + 3 : line);
    result.style.setProperty('--bw-to-lights', `${Math.round(below() ? field.height - y : box.top + group.top + y - words.bottom)}px`);
    result.style.setProperty('--bw-across', `${Math.round(Math.max(0, across))}px`);
  }

  // Laying out thousands of lights takes a phone a moment. It waits until the reader is a few screens away.
  const later = (run: () => void) => (window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 200 }) : window.setTimeout(run, 30));
  let busy = false;
  function layOut() {
    const group = groups.find(({ work, picture }) => work && picture.getBoundingClientRect().top < now.height * 4);
    busy = group !== undefined;
    if (!group?.work) return;
    later(() => step(group));
  }
  function step(group: Group) {
    if (!group.work) return layOut();
    const { done, value } = group.work.next();
    if (done) finish(group, value);
    layOut();
  }
  function finish(group: Group, field: PointField) {
    group.work = null;
    group.field = field;
    place(group);
    wake();
  }
  /** The reader is here and the lights are not ready: lays out the rest at once, so that no number stands alone. */
  function hurry(group: Group) {
    for (let step = group.work?.next(); step; step = group.work?.next()) if (step.done) return finish(group, step.value);
  }

  onLayout(() => {
    for (const group of groups) {
      const { picture, count, marked, result } = group;
      const { width, height } = picture.getBoundingClientRect();
      const words = result.offsetHeight;
      if (width === group.width && height === group.height && words === group.words) continue;
      group.words = words;
      if (width !== group.width) {
        const { middle, road } = sizes();
        group.width = width;
        group.work = layPointsInSteps(count, {
          width, pitch: spacing(width), road: { x: middle / width, width: road / width },
          ...(marked && { marks: { count: marked, x: below() ? 0.03 : 0.68, edge: below() ? 'bottom' as const : 'top' as const } }),
        });
      }
      place(group);
    }
  });

  function drawGates(group: Group, done: number) {
    const key = done.toFixed(2);
    if (key === group.roadDrawn) return;
    group.roadDrawn = key;
    const { context: g } = group.road;
    const { middle, road: across, gate: [width, height], lines, dots } = sizes();
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, group.width, group.height);
    const line = Array.from({ length: Math.floor(group.top / 6) + 1 }, (_, i) => ({ x: middle, y: i * 6 }));
    const road = ribbon(line, { width: across, tilt: 0.62, taper: [0.8, 1.1], reach: 0, dash: [3, 3] });
    const [widths, alpha] = [{ edge: lines.edge + 0.1, light: lines.edge * 1.7 }, { mesh: 0.2, ground: 0 }];
    drawRoad(g, road, { from: 0, to: done, widths, alpha, colors: { edge: colours.mesh, mesh: colours.dim, light: colours.icy, ground: colours.dim } });
    drawRoad(g, road, { from: done, to: 1, widths, alpha, colors: { edge: colours.dim, mesh: colours.dim, light: colours.dim, ground: colours.dim } });
    // One drawing, used four times, so no gate can look different.
    const gate = document.createElement('canvas');
    gate.width = width * ratio;
    gate.height = height * ratio;
    draw(gate.getContext('2d')!, MODELS.gate, {
      width, height, dpr: ratio, rx: -0.2, ry: 0, dots, scale: (width - 8) / 204, widths: lines,
      colors: { edge: colours.mesh, mesh: colours.mesh, detail: colours.detail, light: colours.light },
    });
    for (const y of group.gates) g.drawImage(gate, middle - width / 2, y - height / 2, width, height);
  }

  each((seconds) => {
    let more = false;
    if (!busy && groups.some(({ work }) => work)) layOut();
    const share = 1 - Math.exp(-seconds * 7);
    for (const group of groups) {
      const { element, picture, field, lights, width, height, top, gates } = group;
      const box = picture.getBoundingClientRect();
      if (box.top > now.height * 1.2 || box.bottom < -now.height * 0.2) continue;
      const done = now.still ? 1 : Number(element.style.getPropertyValue('--bw-done') || 0);
      const begun = now.still || (element.dataset.reached ?? '').includes('1');
      drawGates(group, Math.min(1, done / 0.65));
      if (!field) {
        hurry(group);
        more = true;
        continue;
      }

      for (const [key, goal] of [['on', begun ? 1 : 0], ['pressed', group.press ? 1 : 0]] as const) {
        group[key] = now.still || Math.abs(goal - group[key]) < 0.01 ? goal : group[key] + (goal - group[key]) * share;
        if (group[key] !== goal) more = true;
      }
      const settle = group.cloud ? Math.max(0, Math.min(1, (done - 0.34) / 0.52)) : 1;
      const state = [group.on, settle, group.pressed].map((value) => value.toFixed(3)).join();
      if (state === group.drawn) continue;
      group.drawn = state;
      const { middle, across } = sizes();
      const gap = gates[2] - gates[1];
      drawPoints(lights.context, field, {
        width, height, dpr: ratio, offset: { x: 0, y: top }, on: group.on, settle, pressed: group.pressed,
        cloud: { x: middle - across / 2, y: gates[1] - gap / 2 + 4, width: across, height: gap * 2 - 8 },
        colors: { point: colours.icy, mark: colours.mark, core: colours.core },
      });
    }
    return more;
  });

  // Press "at least 8", or its lights: both light up for a moment.
  for (const group of groups) {
    const words = group.element.querySelector<HTMLElement>('[data-marks]');
    if (!words) continue;
    const show = () => {
      group.press = true;
      words.dataset.marks = 'lit';
      window.setTimeout(() => { group.press = false; words.dataset.marks = ''; }, 1400);
    };
    words.addEventListener('click', show);
    group.picture.addEventListener('click', (event) => {
      const box = group.picture.getBoundingClientRect();
      const marks = group.field?.marks;
      if (!marks) return;
      const [x, y] = [event.clientX - box.left - marks.x, event.clientY - box.top - group.top - marks.y];
      if (x > -16 && x < marks.width + 16 && y > -16 && y < marks.height + 16) show();
    });
  }
}
