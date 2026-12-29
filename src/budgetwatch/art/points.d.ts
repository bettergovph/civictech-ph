export interface PointField {
  /** One entry for each project. */
  points: Array<{ x: number; y: number; ring?: boolean }>;
  width: number;
  height: number;
  pitch: number;
  /** The box round the hollow ones. */
  rings: { x: number; y: number; width: number; height: number } | null;
}

export function layPoints(count: number, options: { width: number; pitch: number; hollow?: number }): PointField;

export function drawPoints(context: CanvasRenderingContext2D, field: PointField, options: {
  width: number;
  height: number;
  dpr?: number;
  offset?: { x: number; y: number };
  on?: number;
  settle?: number;
  cloud?: { x: number; y: number; width: number; height: number };
  pressed?: number;
  colors: { point: string; ring: string };
}): void;
