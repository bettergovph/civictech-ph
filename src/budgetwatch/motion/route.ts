/**
 * The way from one thing to another, in plain numbers: a line that bends round the words, splits in
 * two equal branches and joins again. No drawing here, so it can be tested without a browser.
 */
export type Point = readonly [x: number, y: number];

export interface Spot {
  x: number;
  y: number;
  /** Direction of travel, one long. */
  tx: number;
  ty: number;
  /** Distance from the start of the way. */
  s: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Kind = 'road' | 'line' | 'lead-in';

export interface Room {
  kind: Kind;
  width: number;
  height: number;
  wide: boolean;
  /** Where the way comes from and where it ends, if something on the page decides that. For a lead-in, the two ends of its straight line. */
  from?: Point;
  to?: Point;
  start?: Box;
  sides?: Box;
  end?: Box;
}

export const STEP = 6;

interface Bend {
  points: Point[];
  /** How round the bends are, in pixels. */
  soft: number;
  /** Bends may not swing out further than this, left and right. */
  within?: readonly [number, number];
}

export interface Plan {
  trunk: Bend;
  left?: Bend;
  right?: Bend;
  tail?: Bend;
  /** Width of the road at its start and end. */
  road: readonly [number, number];
}

/** Decides where the way goes. The two branches are the same points, mirrored. */
export function planRoute({ kind, width: W, wide, from, to, start, sides, end }: Room): Plan {
  if (kind === 'lead-in') {
    if (!from || !to || !start) throw new Error('budgetwatch: the lead-in needs its line and the room for its objects');
    const at = (x: number, y: number): Point => [start.x + start.width * x, start.y + start.height * y];
    const [x, y] = to;
    if (wide) {
      return {
        trunk: { soft: 34, points: [from, to, [x + 130, y + 6], [at(0.43, 0)[0], y + 110], at(0.47, 0.5), at(0.4, 0.66), at(0.16, 0.78), at(0.24, 0.92), at(0.62, 0.985), at(1.1, 0.985)] },
        road: [22, 60],
      };
    }
    // It leaves the window beside the words, and comes back below them.
    return {
      trunk: { soft: 22, points: [from, to, [W + 50, y + 12], [W + 60, y + 90], [W + 60, start.y - 60], at(0.86, 0.02), at(0.72, 0.13), at(0.5, 0.27), at(0.16, 0.45), at(0.25, 0.63), at(0.66, 0.75), at(1.1, 0.81)] },
      road: [18, 36],
    };
  }
  if (!start || !sides || !end || !to) throw new Error('budgetwatch: a way that splits needs its start, sides and end');

  const middle = W / 2;
  // A phone's road keeps to a phone's width, on any window that has one column.
  const page = Math.min(W, wide ? 1120 : 430);
  const left = (W - page) / 2;
  const below = start.y + start.height;
  // How far the loop reaches above and below its words. The page leaves room for it: components.css.
  const split = sides.y - (wide ? 170 : 124);
  const join = sides.y + sides.height + (wide ? 170 : 140);
  const scale = wide ? 1 : 0.6;
  // Round the outside of the words between the branches, but inside the window.
  const out = Math.min(sides.width / 2 + (wide ? 120 : kind === 'road' ? 25 : 18), middle - (wide ? 60 : 16));

  let trunk: Bend;
  if (kind === 'line') {
    const [x, y] = from ?? [middle, below];
    const swing = Math.min((wide ? 0.12 : 0.2) * page, (split - y) * 0.7);
    trunk = { soft: 40 * scale, points: [[x, y], [x, y + 30 * scale], [middle - swing, y + (split - y) * 0.46], [middle, split - 50 * scale], [middle, split]] };
  } else {
    // In from the right, a wide bend to the left round the start, a tight one to the right, and down to
    // the split. Its heights are shares of the room below the start, so no pass can touch another.
    const room = split - below;
    const at = (x: number, y: number): Point => [left + page * x, below + room * y];
    trunk = wide
      ? { soft: 54, points: [[W + 60, 70], [left + page * 0.8, 60], [left + page * 0.16, 110], [left + page * 0.03, start.y + start.height * 0.62], at(0.22, 0.14), at(0.66, 0.12), at(0.88, 0.4), at(0.7, 0.66), at(0.55, 0.72), [middle, split - 60], [middle, split]] }
      : { soft: 24, points: [[W + 30, 40], [left + page * 0.55, 34], [left + page * 0.12, 90], [left + page * 0.09, start.y + start.height * 0.68], at(0.32, 0.1), at(0.74, 0.14), at(0.9, 0.4), at(0.68, 0.64), at(0.53, 0.76), [middle, split - 30], [middle, split]] };
  }

  const foot = sides.y + sides.height;
  const gap = join - foot;
  const branch: Point[] = [
    [0, split], [0, split + 44 * scale], [out * 0.72, split + 112 * scale], [out, sides.y + 34], [out, foot - 20], [out * 0.95, foot + gap * 0.16],
    [out * 0.72, foot + gap * 0.44], [out * 0.42, foot + gap * 0.66], [0, join - 40 * scale], [0, join],
  ];
  const side = (sign: 1 | -1): Bend => ({ soft: 40 * (wide ? 1 : 0.5), within: [middle - out, middle + out], points: branch.map(([x, y]) => [middle + sign * x, y]) });
  return {
    trunk,
    left: side(-1),
    right: side(1),
    tail: { soft: 20 * (wide ? 1 : 0.5), points: [[middle, join], [middle, join + 60 * scale], [middle + 60 * scale, join + (to[1] - join) * 0.55], [to[0], to[1] - 50 * scale], to] },
    road: wide ? [56, 104] : [28, 40],
  };
}

/** Evenly spaced points along a line. */
function space(line: readonly Point[]): Point[] {
  const out: Point[] = [line[0]];
  let left = STEP;
  for (let i = 1; i < line.length; i++) {
    let [x, y] = line[i - 1];
    const [toX, toY] = line[i];
    let length = Math.hypot(toX - x, toY - y);
    while (length >= left) {
      x += ((toX - x) * left) / length;
      y += ((toY - y) * left) / length;
      out.push([x, y]);
      length -= left;
      left = STEP;
    }
    left -= length;
  }
  return out;
}

/** Rounds every bend, like a road built for cars. The ends stay where they are. */
function round(line: Point[], radius: number): Point[] {
  const reach = Math.round(radius / STEP);
  if (reach < 1 || line.length < reach * 2 + 2) return line;
  const last = line.length - 1;
  for (let pass = 0; pass < 3; pass++) {
    const from = line;
    const at = (i: number, axis: 0 | 1) =>
      i < 0 ? 2 * from[0][axis] - from[-i][axis] : i > last ? 2 * from[last][axis] - from[2 * last - i][axis] : from[i][axis];
    const mean = (i: number, axis: 0 | 1) => {
      let sum = 0;
      for (let j = -reach; j <= reach; j++) sum += at(i + j, axis);
      return sum / (2 * reach + 1);
    };
    line = from.map((_, i) => [mean(i, 0), mean(i, 1)]);
  }
  return line;
}

/** A smooth line through points: centripetal Catmull-Rom, which never loops back on itself. */
export function traceBend({ points, soft, within: [least, most] = [-Infinity, Infinity] }: Bend): Point[] {
  const all = [points[0], ...points, points[points.length - 1]];
  const line: Point[] = [];
  const distance = (a: Point, b: Point) => Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
  for (let i = 1; i < all.length - 2; i++) {
    const [p0, p1, p2, p3] = [all[i - 1], all[i], all[i + 1], all[i + 2]];
    const [d1, d2, d3] = [distance(p0, p1), distance(p1, p2), distance(p2, p3)];
    const slope = (axis: 0 | 1, atStart: boolean) => {
      const chord = (p2[axis] - p1[axis]) / d2;
      if (atStart ? i === 1 : i === all.length - 3) return p2[axis] - p1[axis];
      return atStart
        ? d2 * ((p1[axis] - p0[axis]) / d1 - (p2[axis] - p0[axis]) / (d1 + d2) + chord)
        : d2 * (chord - (p3[axis] - p1[axis]) / (d2 + d3) + (p3[axis] - p2[axis]) / d3);
    };
    const [m1x, m1y, m2x, m2y] = [slope(0, true), slope(1, true), slope(0, false), slope(1, false)];
    for (let j = 0; j < 40; j++) {
      const t = j / 40;
      const [a, b, c, e] = [2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, 3 * t ** 2 - 2 * t ** 3, t ** 3 - t ** 2];
      line.push([a * p1[0] + b * m1x + c * p2[0] + e * m2x, a * p1[1] + b * m1y + c * p2[1] + e * m2y]);
    }
  }
  line.push(points[points.length - 1]);
  return space(round(space(line).map(([x, y]) => [Math.max(least, Math.min(most, x)), y]), soft));
}

export interface Part {
  name: 'trunk' | 'left' | 'right' | 'tail';
  spots: Spot[];
  /** Distance along the way where this part starts and ends. */
  from: number;
  to: number;
}

export interface Route {
  parts: Part[];
  length: number;
  /** Where the way splits and where it joins again. */
  split?: number;
  join?: number;
  /** How far along the way a reader is who has come down to `y`. */
  reach(y: number): number;
  /** The place at distance `s` on one part. */
  at(part: Part, s: number): Spot;
}

export function buildRoute(plan: Plan): Route {
  const parts: Part[] = [];
  const add = (name: Part['name'], bend: Bend, from: number) => {
    const points = traceBend(bend);
    const spots = points.map(([x, y], i): Spot => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { x, y, tx: (b[0] - a[0]) / length, ty: (b[1] - a[1]) / length, s: from + i * STEP };
    });
    const to = from + (spots.length - 1) * STEP;
    parts.push({ name, spots, from, to });
    return to;
  };
  let length = add('trunk', plan.trunk, 0);
  let split: number | undefined;
  let join: number | undefined;
  if (plan.left && plan.right && plan.tail) {
    split = length;
    join = add('left', plan.left, split);
    add('right', plan.right, split);
    length = add('tail', plan.tail, join);
  }

  // Level stretches take their share of scrolling, so the lights never jump sideways.
  const line = parts.filter((part) => part.name !== 'right').flatMap((part) => part.spots);
  let sum = 0;
  const passed = line.map((spot, i) => (sum += i ? Math.max(spot.y - line[i - 1].y, 0.38 * STEP) : 0));
  const top = line[0].y;
  const tall = line[line.length - 1].y - top;
  const depth = passed.map((value) => top + (value / sum) * tall);

  return {
    parts,
    length,
    split,
    join,
    reach(y) {
      if (y <= depth[0]) return 0;
      if (y >= depth[depth.length - 1]) return length;
      let low = 0;
      let high = depth.length - 1;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (depth[middle] <= y) low = middle;
        else high = middle;
      }
      return line[low].s + (line[high].s - line[low].s) * ((y - depth[low]) / (depth[high] - depth[low] || 1));
    },
    at({ spots, from }, s) {
      const index = Math.max(0, Math.min(spots.length - 1, (s - from) / STEP));
      const a = spots[Math.floor(index)];
      const b = spots[Math.min(spots.length - 1, Math.floor(index) + 1)];
      const share = index - Math.floor(index);
      return { ...a, x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, s };
    },
  };
}
