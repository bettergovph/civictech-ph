import { drawLand } from '../art/land';
import type { Loop } from './loop';
import type { Palette } from './palette';

/**
 * The turn from two examples to the whole budget: with the scroll the view rises from the road, and both
 * examples end as tiny outlines in a wide land. Where it is depends on the scroll position only, so
 * scrolling back comes down again. The picture stands behind the words, which scroll past as always.
 */
export function startLand({ now, each, onLayout }: Loop, colours: Palette) {
  const picture = document.querySelector<HTMLElement>('[data-land]');
  const words = document.querySelector<HTMLElement>('[data-land-words]');
  if (!picture || !words) return;
  const section = picture.parentElement!;
  const canvas = document.createElement('canvas');
  picture.append(canvas);
  const context = canvas.getContext('2d')!;
  // The lines are thin and many. More pixels than this cost time and show nothing.
  const ratio = Math.min(1.5, window.devicePixelRatio || 1);
  let top = 0;
  let length = 1;
  let width = 0;
  let height = 0;
  let drawn = '';
  onLayout(() => {
    top = section.getBoundingClientRect().top + window.scrollY;
    width = picture.clientWidth;
    height = picture.clientHeight;
    length = section.offsetHeight - height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    drawn = '';
  });
  each(() => {
    const at = (top - now.y) / now.height;
    if (at > 1.1 || at < -length / now.height - 1.1) return false;
    const out = now.still ? 1 : Math.max(0, Math.min(1, (0.55 - at) / (0.55 + length / now.height)));
    const [box, origin] = [words.getBoundingClientRect(), picture.getBoundingClientRect()];
    const calm = { x: box.left - origin.left, y: box.top - origin.top, width: box.width, height: box.height };
    const key = `${out.toFixed(4)} ${Math.round(calm.y)}`;
    if (key === drawn) return false;
    drawn = key;
    drawLand(context, { width, height, dpr: ratio, out, calm, colors: { path: colours.icy, road: colours.icy, land: colours.ground, night: colours.night } });
    return false;
  });
}
