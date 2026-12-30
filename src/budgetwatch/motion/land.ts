import { drawLand } from '../art/land';
import { createLandscape, type Landscape } from './landscape';
import type { Loop } from './loop';
import type { Palette } from './palette';

/** No more pixels than this, however large and dense the screen is. The lines are thin and need no more. */
const MOST_PIXELS = 3_000_000;
/** The same where the processor has to draw them. Only windows wider than about 1900 pixels notice. */
const MOST_WITHOUT_CHIP = 2_000_000;

/**
 * The turn from two examples to the whole budget: with the scroll the view rises from the road, and both
 * examples end as tiny outlines in a wide land. Where it is depends on the scroll position only, so
 * scrolling back comes down again. The picture stands behind the words, which scroll past as always.
 */
export function startLand({ now, each, onLayout }: Loop, colours: Palette) {
  const picture = document.querySelector<HTMLElement>('[data-land]');
  const words = [...document.querySelectorAll<HTMLElement>('[data-land-words]')];
  if (!picture || words.length !== 2) return;
  const section = picture.parentElement!;
  const canvas = document.createElement('canvas');
  picture.append(canvas);
  let top = 0;
  let length = 1;
  let width = 0;
  let height = 0;
  let sharp = 1;
  let drawn = '';
  /** Made when the reader comes near. Null where the browser cannot do it: there the finished picture stands. */
  let land: Landscape | null | undefined = now.still ? null : undefined;

  const setUp = () => {
    if (land === undefined) land = createLandscape(canvas, colours);
    if (land) return land.resize(width, height, land.slow ? Math.min(sharp, Math.sqrt(MOST_WITHOUT_CHIP / (width * height))) : sharp);
    const still = canvas.getContext('2d') ? canvas : document.createElement('canvas');
    if (still !== canvas) picture.replaceChildren(still);
    still.width = Math.round(width * sharp);
    still.height = Math.round(height * sharp);
    const box = words[words.length - 1].getBoundingClientRect();
    drawLand(still.getContext('2d')!, {
      width, height, dpr: sharp, out: 1, calm: { x: box.left, y: (height - box.height) / 2, width: box.width, height: box.height },
      colors: { path: colours.icy, road: colours.icy, land: colours.ground, night: colours.night },
    });
  };

  onLayout(() => {
    top = section.getBoundingClientRect().top + window.scrollY;
    if (picture.clientWidth === width && picture.clientHeight === height) return;
    width = picture.clientWidth;
    height = picture.clientHeight;
    length = section.offsetHeight - height;
    sharp = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MOST_PIXELS / (width * height)));
    drawn = '';
    if (land !== undefined) setUp();
  });
  each(() => {
    const at = (top - now.y) / now.height;
    if (at < 3 && land === undefined) setUp();
    if (!land || at > 1 || at < -length / now.height - 1) return false;
    const out = Math.max(0, Math.min(1, (0.55 - at) / (0.55 + length / now.height)));
    const origin = picture.getBoundingClientRect();
    const boxes = words.map((element, i) => {
      const box = element.getBoundingClientRect();
      return { x: box.left - origin.left, y: box.top - origin.top, width: box.width, height: box.height, soft: i && width >= 900 ? 100 : 34 };
    });
    const key = `${out.toFixed(4)} ${boxes.map(({ y }) => y.toFixed(1)).join()}`;
    if (key === drawn) return false;
    drawn = key;
    land.draw(out, boxes, land.slow || now.detail < 1);
    return false;
  });
}
