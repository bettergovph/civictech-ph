interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PointField {
  /** One entry for each project. */
  points: Array<{ x: number; y: number; tone: number; mark?: boolean }>;
  width: number;
  height: number;
  pitch: number;
  /** The box round the marked ones. */
  marks: Box | null;
}

interface LayOptions {
  width: number;
  pitch: number;
  road?: { x: number; width: number };
  marks?: { count: number; x: number; edge: 'top' | 'bottom' };
}

export function layPoints(count: number, options: LayOptions): PointField;
export function layPointsInSteps(count: number, options: LayOptions): Generator<undefined, PointField>;

export function drawPoints(context: CanvasRenderingContext2D, field: PointField, options: {
  width: number;
  height: number;
  dpr?: number;
  offset?: { x: number; y: number };
  on?: number;
  settle?: number;
  cloud?: Box;
  pressed?: number;
  colors: { point: string; mark: string; core: string };
}): void;

/** Makes the numbers in patch.js. Slow: for the test only. */
export function makePatch(): number[];
