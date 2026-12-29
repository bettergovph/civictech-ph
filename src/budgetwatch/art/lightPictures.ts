import { factValue } from '../facts';
import { PER_ROW } from '../motion/lights';
import tokens from '../tokens.css?raw';
import { layPoints } from './points';

/** The finished lights of picture V2, for readers without scripts: files for public paths, by name. */
export function drawLightPictures(): Record<string, string> {
  const icy = tokens.match(/--bw-icy: (#[0-9a-f]{6})/)![1];
  const picture = (count: number, hollow: number, perRow: number) => {
    const { points, width, height, pitch } = layPoints(count, { width: perRow * 5, pitch: 5, hollow });
    const lights = points.filter(({ ring }) => !ring).map(({ x, y }) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join('');
    const rings = points.filter(({ ring }) => ring).map(({ x, y }) => `<circle cx="${x}" cy="${y}" r="${pitch * 0.86}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none" stroke="${icy}"><path stroke-linecap="round" stroke-width="${pitch * 0.54}" d="${lights}"/>${rings}</svg>`;
  };
  const groups = { bicam: [factValue('F-006'), factValue('F-536')], chambers: [factValue('F-026'), 0] } as const;
  return Object.fromEntries(Object.entries(groups).flatMap(([id, [count, hollow]]) =>
    Object.entries(PER_ROW).map(([size, perRow]) => [`/budgetwatch/art/lights-${id}-${size}.svg`, picture(count, hollow, perRow)])));
}
