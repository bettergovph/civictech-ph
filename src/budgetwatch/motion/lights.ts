import { MODELS } from '../art/models';
import { drawPoints, layPoints, type PointField } from '../art/points';
import { draw, drawRoad, ribbon } from '../art/wire';
import { isWide, type Loop } from './loop';
import type { Palette } from './palette';

/** Lights to a row. Both groups use the same, so a field is as much larger as its count is. */
export const PER_ROW = { narrow: 80, wide: 160 } as const;

/** Sizes of the road and its gates, in pixels. `across` is the width of the loose cloud on the road. */
const ROAD = {
  narrow: { middle: 88, road: 104, gate: [132, 56], across: 92, lines: { edge: 1.2, detail: 0.9 }, dots: 1.1 },
  wide: { middle: 190, road: 252, gate: [320, 132], across: 224, lines: { edge: 1.7, detail: 1.2 }, dots: 1.8 },
} as const;
const sizes = () => ROAD[isWide() ? 'wide' : 'narrow'];

/**
 * The road runs down past the four stages of the budget, and every project is one light. The counts are
 * in the HTML (data-count, data-hollow) and come from the facts.
 *
 * data-arrive="together": all lights come on in place, in one step.
 * data-arrive="cloud": they begin between the second and the third gate as a loose cloud, travel down
 * the road and settle into the same rows. How far they are follows the reader, in both directions.
 */
export function startLights({ now, each, onLayout }: Loop, colours: Palette) {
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
      hollow: Number(element.dataset.hollow ?? 0),
      field: null as PointField | null,
      width: 0, height: 0, top: 0,
      /** The middle of each gate, on the picture. */
      gates: [] as number[],
      on: 0, pressed: 0, press: false, drawn: '', roadDrawn: '',
    };
  });
  type Group = (typeof groups)[number];

  onLayout(() => {
    for (const group of groups) {
      const { picture, road, lights } = group;
      const box = picture.getBoundingClientRect();
      const top = picture.querySelector('.bw-lights-field')!.getBoundingClientRect().top - box.top;
      const gates = [...picture.querySelectorAll('[data-gate]')].map((gate) => { const r = gate.getBoundingClientRect(); return r.top - box.top + r.height / 2; });
      if (group.width === box.width && group.height === box.height && group.top === top) continue;
      Object.assign(group, { width: box.width, height: box.height, top, gates, drawn: '', roadDrawn: '' });
      group.field = layPoints(group.count, { width: box.width, pitch: box.width / (isWide() ? PER_ROW.wide : PER_ROW.narrow), hollow: group.hollow });
      for (const { canvas } of [road, lights]) {
        canvas.width = Math.round(box.width * ratio);
        canvas.height = Math.round(box.height * ratio);
      }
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

  /** On a wide screen: a thin line from the rings, under and round the field, to the words "at least 8". */
  function joinRings({ element, picture, lights: { context: g }, field, top, width, on }: Group) {
    const words = element.querySelector('[data-rings]')?.getBoundingClientRect();
    if (!words || !field?.rings) return;
    const box = picture.getBoundingClientRect();
    const [from, foot, side] = [field.rings.height / 2, top + field.height + 12, width - 1];
    const y = words.top - box.top + words.height / 2;
    g.save();
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.globalAlpha = on;
    g.strokeStyle = colours.ground;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(from, top + field.rings.height + 3);
    g.lineTo(from, foot);
    g.lineTo(side, foot);
    g.lineTo(side, y);
    g.lineTo(words.right - box.left + 12, y);
    g.stroke();
    g.restore();
  }

  each((seconds) => {
    let more = false;
    const share = 1 - Math.exp(-seconds * 7);
    for (const group of groups) {
      const { element, picture, field, lights, width, height, top, gates } = group;
      const box = picture.getBoundingClientRect();
      if (!field || box.top > now.height * 1.2 || box.bottom < -now.height * 0.2) continue;
      const done = now.still ? 1 : Number(element.style.getPropertyValue('--bw-done') || 0);
      const begun = now.still || (element.dataset.reached ?? '').includes('1');
      drawGates(group, Math.min(1, done / 0.65));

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
        colors: { point: colours.icy, ring: colours.light },
      });
      if (group.hollow && isWide()) joinRings(group);
    }
    return more;
  });

  // Press "at least 8", or the rings: both light up for a moment.
  for (const group of groups) {
    const words = group.element.querySelector<HTMLElement>('[data-rings]');
    if (!words) continue;
    const show = () => {
      group.press = true;
      words.dataset.rings = 'lit';
      window.setTimeout(() => { group.press = false; words.dataset.rings = ''; }, 1400);
    };
    words.addEventListener('click', show);
    group.picture.addEventListener('click', (event) => {
      const box = group.picture.getBoundingClientRect();
      const rings = group.field?.rings;
      if (rings && event.clientX - box.left < rings.width + 12 && Math.abs(event.clientY - box.top - group.top - rings.height / 2) < 24) show();
    });
  }
}
