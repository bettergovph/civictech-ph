import { factValue } from '../facts';
import { spacing } from '../motion/lights';
import tokens from '../tokens.css?raw';
import { layPoints } from './points';

/** The finished lights of picture V2, for readers without scripts: files for public paths, by name. */
export function drawLightPictures(): Record<string, string> {
  const colour = (name: string) => tokens.match(new RegExp(`--bw-${name}: (#[0-9a-f]{6})`))![1];
  const picture = (count: number, marked: number, width: number, wide: boolean) => {
    const road = wide ? { x: 0.17, width: 0.225 } : { x: 0.26, width: 0.31 };
    const { points, height, pitch } = layPoints(count, { width, pitch: spacing(width), road, marks: marked ? { count: marked, x: wide ? 0.68 : 0.03, edge: wide ? 'top' : 'bottom' } : undefined });
    const dots = (lights: typeof points) => lights.map(({ x, y }) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${Math.ceil(height)}" fill="none" stroke-linecap="round" stroke-width="${(pitch * 0.54).toFixed(2)}"><path stroke="${colour('icy')}" d="${dots(points.filter(({ mark }) => !mark))}"/><path stroke="${colour('mark')}" d="${dots(points.filter(({ mark }) => mark))}"/></svg>`;
  };
  const groups = { bicam: [factValue('F-006'), factValue('F-536')], chambers: [factValue('F-026'), 0] } as const;
  return Object.fromEntries(Object.entries(groups).flatMap(([id, [count, marked]]) => [
    [`/budgetwatch/art/lights-${id}-narrow.svg`, picture(count, marked, 335, false)],
    [`/budgetwatch/art/lights-${id}-wide.svg`, picture(count, marked, 1120, true)],
  ]));
}
