import { MODELS, type ModelId } from '../art/models';
import { draw } from '../art/wire';
import type { Loop } from './loop';
import type { Palette } from './palette';
import { presence, smooth } from './presence';

type View = readonly [rx: number, ry: number];

/** The angle each model is seen from. The board and the door are mirror images, so they are equally bright. */
const REST: Record<ModelId, View> = {
  board: [-0.12, 0.25], door: [-0.12, -0.25], book: [-0.5, -0.3], bill: [-0.14, 0.3], sheet: [-0.3, 0.32], counter: [-0.22, 0.22], desk: [-0.26, 0.3],
};
/** At the end of a way the book lies straight, so the road runs into its open middle. */
const BOOK_ON_ROAD: View = [-0.6, -0.06];

export const viewOf = (id: ModelId, endsWay: boolean) => (endsWay && id === 'book' ? BOOK_ON_ROAD : REST[id]);

const FINISHED = { amount: 1, side: 1 } as const;

interface Item {
  element: HTMLElement;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  id: ModelId;
  /** Set at the end of a way: the object lights up when the lights arrive. */
  way: Element | null;
  /** At either end of a way it keeps still enough for the way to meet it. */
  steady: boolean;
  width: number;
  height: number;
  here: number;
  turn: number;
  spin: number;
  held: boolean;
  arrived: number;
}

/**
 * The wireframe objects. Each builds itself as it comes into the window, floats while it is there,
 * and comes apart as it leaves, at both ends of the window. A drag or a tap turns it.
 */
export function startObjects({ now, each, onLayout, wake }: Loop, colours: Palette) {
  const items: Item[] = [...document.querySelectorAll<HTMLElement>('[data-object]')].map((element) => {
    const canvas = document.createElement('canvas');
    element.append(canvas);
    return {
      element, canvas, context: canvas.getContext('2d')!, id: element.dataset.object as ModelId,
      way: element.closest('[data-stop="end"]') && element.closest('[data-way]'), steady: element.closest('[data-stop="end"], [data-way="line"] [data-stop="start"]') !== null,
      width: 0, height: 0, here: 0, turn: 0, spin: 0, held: false, arrived: 0,
    };
  });
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  onLayout(() => {
    for (const item of items) {
      item.width = item.element.offsetWidth;
      item.height = item.element.offsetHeight;
      const [width, height] = [Math.round(item.width * ratio), Math.round(item.height * ratio)];
      if (item.canvas.width !== width) item.canvas.width = width;
      if (item.canvas.height !== height) item.canvas.height = height;
    }
  });

  /** Moves a value towards its goal, and says whether it is still on its way. */
  const follow = (item: Item, key: 'here' | 'arrived', goal: number, share: number) => {
    item[key] += (goal - item[key]) * share;
    if (Math.abs(goal - item[key]) > 0.004) return true;
    item[key] = goal;
    return false;
  };

  let waited = 0;
  each((seconds) => {
    waited += seconds;
    // Every frame while the reader turns one; 30 a second is enough for floating, coming and going.
    if (waited < 1 / 32 && !items.some((item) => item.held || item.spin)) return true;
    const step = waited;
    waited = 0;
    let more = false;
    for (const item of items) {
      const middle = (item.element.getBoundingClientRect().top + item.height / 2) / now.height;
      const reach = item.height / now.height / 2 + 0.1;
      if (!item.width || middle < -reach || middle > 1 + reach) { item.here = 0; continue; }
      // What fits in the first window is whole before the reader scrolls. It only comes apart at the top.
      const first = middle + (now.y + item.height / 2) / now.height <= 1;
      const { amount, side } = now.still ? FINISHED : presence(first ? Math.min(0.5, middle) : middle);
      if (follow(item, 'here', amount, now.still ? 1 : 1 - Math.exp(-step * 5))) more = true;
      if (follow(item, 'arrived', item.way?.hasAttribute('data-arrived') ? 1 : 0, 1 - Math.exp(-step * 5))) more = true;
      if (item.spin) {
        item.turn += item.spin * step;
        item.spin *= Math.exp(-step * 2.4);
        if (Math.abs(item.spin) < 0.01) item.spin = 0;
      } else if (!item.held && item.turn) {
        item.turn *= Math.exp(-step * 1.6);
        if (Math.abs(item.turn) < 0.002) item.turn = 0;
      }
      if (item.spin || item.turn) more = true;
      paint(item, middle, side);
    }
    return more;
  });

  function paint({ context, id, way, steady, width, height, here, turn, arrived, canvas }: Item, middle: number, side: 1 | -1) {
    const [rx, ry] = viewOf(id, way !== null);
    const wide = width >= 200;
    const across = now.still ? 0 : Math.max(-1, Math.min(1, (middle - 0.5) * 1.5));
    const free = steady ? 0 : 1;
    const twin = id === 'board' || id === 'door';
    const mirror = id === 'door' ? -1 : 1;
    // The board and the door float and sway together. Everything else has its own rhythm.
    const beat = now.time * 0.8 + (twin ? 0 : ry * 9);
    draw(context, MODELS[id], {
      width, height, dpr: ratio, side, presence: here, pose: smooth(here), time: now.time, idle: now.paused ? 0 : steady ? 0.35 : 1,
      rx: rx + (across * 0.05 + now.pointerY * 0.05) * free + Math.cos(beat * 0.8) * 0.03 * free,
      ry: ry + (Math.sin(beat) * 0.13 + across * 0.18) * mirror * free + now.pointerX * 0.1 * free + turn,
      colors: { edge: colours.icy, mesh: colours.mesh, detail: colours.detail, light: colours.light },
      widths: wide ? { edge: 1.6, mesh: 0.7, detail: 1.2, light: 2.1 } : { edge: 1, mesh: 0.45, detail: 0.8, light: 1.5 },
      dots: wide ? 1.7 : 1,
      fade: wide ? 0.66 : 0.75,
      glow: { size: (wide ? 13 : 6) * (1 + arrived), strength: 1.1 + arrived * 0.7 },
      ...(way && id === 'book' && { lit: { spine: arrived } }),
    });
    canvas.style.transform = `translateY(${(Math.sin(beat * 0.9) * Math.min(12, height * 0.04) * free * here).toFixed(2)}px)`;
  }

  for (const item of items) {
    const { element, id } = item;
    let start = 0;
    let last = 0;
    let speed = 0;
    element.addEventListener('pointerdown', (event) => {
      item.held = true;
      start = last = event.clientX;
      speed = 0;
      element.setPointerCapture(event.pointerId);
    });
    element.addEventListener('pointermove', (event) => {
      if (!item.held) return;
      speed = event.clientX - last;
      last = event.clientX;
      item.turn = Math.max(-0.7, Math.min(0.7, item.turn + speed * 0.012));
      wake();
    });
    element.addEventListener('pointerup', () => {
      if (!item.held) return;
      item.held = false;
      const tapped = Math.abs(last - start) < 6;
      item.spin = tapped ? (id === 'door' ? -1.7 : 1.7) : Math.max(-1.7, Math.min(1.7, speed * 0.35));
      wake();
    });
    element.addEventListener('pointercancel', () => { item.held = false; });
  }
}
