import { drawHorizon } from '../art/wire';
import type { Loop } from './loop';
import { withAlpha, type Palette } from './palette';
import { presence } from './presence';

/**
 * The page's last picture: the road to the horizon, and first light. How far the road is decided, where
 * the two lights stop and how much light there is come from the budget's status, through the HTML.
 * More light means that more is known, never that a result is good or bad.
 */
export function startHorizon({ now, each, onLayout }: Loop, colours: Palette) {
  const picture = document.querySelector<HTMLElement>('[data-horizon]');
  if (!picture) return;
  const canvas = document.createElement('canvas');
  picture.append(canvas);
  const context = canvas.getContext('2d')!;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const [edges, lights, dawn] = picture.dataset.horizon!.split(' ').map(Number);
  let top = 0;
  let width = 0;
  let height = 0;
  let drawn = '';
  onLayout(() => {
    top = picture.getBoundingClientRect().top + window.scrollY;
    width = picture.clientWidth;
    height = picture.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    drawn = '';
  });
  each(() => {
    const middle = (top + height / 2 - now.y) / now.height;
    if (middle < -0.7 || middle > 1.7) return false;
    const amount = now.still ? 1 : presence(Math.max(0.5, middle - 0.1)).amount;
    const key = amount.toFixed(3);
    if (key === drawn) return false;
    drawn = key;
    drawHorizon(context, {
      width, height, dpr: ratio, edges: edges * amount, lights: lights * amount, dawn: dawn * amount,
      colors: { edge: colours.icy, mesh: colours.mesh, light: colours.light, travel: colours.money, dawn: colours.dawn, haze: colours.haze },
    });
    // The road does not stop at the picture's edge: it fades out just above the button it leads to.
    const fade = context.createLinearGradient(0, height * 0.7, 0, height);
    fade.addColorStop(0, withAlpha(colours.night, 0));
    fade.addColorStop(0.92, colours.night);
    context.save();
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'destination-out';
    context.fillStyle = fade;
    context.fillRect(0, height * 0.7, width, height * 0.3 + 1);
    context.restore();
    return false;
  });
}
