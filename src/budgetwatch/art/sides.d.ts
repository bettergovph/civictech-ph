import type { Ribbon } from './wire';

type Points = ReadonlyArray<{ x: number; y: number }>;

/** A line that is handed on at its desks. The travelling light follows `points`. */
export interface HandedOn {
  points: Array<{ x: number; y: number }>;
  dashes: unknown[];
  desks: unknown[];
}
export function handOn(points: Points, options: { desks: number[]; shift?: number; desk?: number; gap?: number; scale?: number }): HandedOn;
export function drawHandedOn(context: CanvasRenderingContext2D, line: HandedOn, options: { from?: number; to?: number; color: string; width?: number; night?: string; glow?: boolean }): void;

export interface RoadPiece {
  from: number;
  to: number;
  away: { x: number; y: number };
}
export function cutRoad(road: Ribbon, options: { seams: number[]; outward?: 1 | -1; distance?: number }): RoadPiece[];
export function drawLaid(context: CanvasRenderingContext2D, road: Ribbon, pieces: RoadPiece[], options: {
  placed?: number;
  colors: { edge: string; mesh: string; light: string; ground?: string };
  widths?: Partial<Record<'edge' | 'mesh' | 'light' | 'ground', number>>;
  alpha?: Partial<Record<'edge' | 'mesh' | 'light' | 'ground', number>>;
}): void;
