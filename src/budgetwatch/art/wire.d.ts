export type Group = 'edge' | 'mesh' | 'detail' | 'light';

export interface Model {
  lines: Array<{ group: Group; part: string; points: number[][] }>;
  radius: number;
  height: number;
  /** Places on the model where a line on the page can meet it. */
  anchors: Record<string, number[]>;
}

interface View {
  width: number;
  height: number;
  rx?: number;
  ry?: number;
}

interface Living {
  dpr: number;
  colors: Record<Group, string>;
  presence?: number;
  time?: number;
  idle?: number;
  dots?: number;
  glow?: { size: number; strength?: number };
}

export interface DrawOptions extends View, Living {
  side?: 1 | -1;
  pose?: number;
  turn?: Record<string, number>;
  move?: Record<string, number[]>;
  lit?: Record<string, number>;
  widths?: Partial<Record<Group, number>>;
  alphas?: Partial<Record<Group, number>>;
  fade?: number;
  scale?: number;
}

export function draw(context: CanvasRenderingContext2D, model: Model, options: DrawOptions): void;
export function locate(model: Model, point: number[], view: View): [x: number, y: number];

export interface RoadPoint {
  x: number;
  y: number;
  hidden?: boolean;
}

export interface Ribbon {
  points: RoadPoint[];
  left: RoadPoint[];
  right: RoadPoint[];
  half: number[];
  contours: Array<{ points: RoadPoint[] }>;
  ribs: Array<{ points: RoadPoint[] }>;
}

export function ribbon(line: ReadonlyArray<{ x: number; y: number }>, options: {
  width: number;
  tilt?: number;
  taper?: [number, number];
  reach?: number;
  rows?: number;
  dash?: [number, number];
}): Ribbon;
export function join(roads: Ribbon[]): Ribbon[];

type RoadLayer = 'edge' | 'mesh' | 'light' | 'ground';

export function drawRoad(context: CanvasRenderingContext2D, road: Ribbon, options: {
  from?: number;
  to?: number;
  colors: Record<RoadLayer, string>;
  widths?: Partial<Record<RoadLayer, number>>;
  alpha?: Partial<Record<RoadLayer, number>>;
  glow?: { size: number; strength?: number };
}): void;

export function drawHorizon(context: CanvasRenderingContext2D, options: {
  width: number;
  height: number;
  dpr?: number;
  edges?: number;
  lights?: number | null;
  dawn?: number;
  horizon?: number;
  colors: Record<'edge' | 'mesh' | 'light' | 'travel' | 'dawn' | 'haze', string>;
}): void;
