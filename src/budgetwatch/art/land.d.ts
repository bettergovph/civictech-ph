export function drawLand(context: CanvasRenderingContext2D, options: {
  width: number;
  height: number;
  dpr?: number;
  out?: number;
  calm?: { x: number; y: number; width: number; height: number };
  colors: { path: string; road: string; land: string; night: string };
}): void;

/** For motion/landscape.ts, which draws the same picture with the graphics chip. */
export const FAR: number;
export const FORK: Array<Array<[x: number, y: number]>>;
export const PATHS: ReadonlyArray<{ angle: number; away: number; bends: Array<[length: number, wide: number, shift: number]>; road?: boolean }>;
type Line = Array<{ x: number; y: number; hidden?: boolean }>;
export function forkRoad(width: number): { edges: Line[]; dashes: Line[] };
