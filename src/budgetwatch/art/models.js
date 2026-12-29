/**
 * The wireframe objects, as plain 3D lines. x goes right, y down, z towards the reader;
 * most objects are about 200 units high and centred on 0,0,0.
 *
 * A model:  { lines, radius, height, anchors, mirror, flight, pace, folds, turns, moves, idle }
 *   folds, turns, moves   what the pose (0..1) does: paper folds, a leaf turns, a slip slides
 *   idle                  its own small movement: idle(wave) returns { turn, move, flap }. wave(speed, shift) is -1..1
 *   flight, pace          how far parts fly in and how early lines appear. Tuned so that the twins arrive with
 *                         equal light and movement
 * A line:   { group, part, points, round?, weak?, march? }
 *   group   'edge' (structure), 'mesh' (fine grid), 'detail' (marks on paper), 'light' (lines that glow)
 *   part    pieces with the same name move together
 *   round   draw a smooth curve through the points
 *   weak    0..1, a line on the far side that should stay in the background
 *   march   [on, off] in shares of its length: drawn as dashes that move forward
 *
 * The board and the door are twins: same outer size, same number of lines in every group. Keep it so.
 */

const GROUPS = ['edge', 'mesh', 'detail', 'light'];
const times = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const rectangle = (x0, y0, x1, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];

/** Collects lines for one model. */
function pen(settings = {}) {
  const lines = [];
  const line = (group, part, points, extra = {}) => { lines.push({ group, part, points, ...extra }); };
  const loop = (group, part, points, extra) => line(group, part, [...points, points[0]], extra);
  const box = (part, x0, y0, z0, x1, y1, z1) => {
    loop('edge', part, rectangle(x0, y0, x1, y1, z1));
    loop('edge', part, rectangle(x0, y0, x1, y1, z0));
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) line('edge', part, [[x, y, z0], [x, y, z1]]);
  };
  const grid = (part, x0, y0, x1, y1, z, columns, rows) => {
    for (let i = 1; i < columns; i++) { const x = x0 + ((x1 - x0) * i) / columns; line('mesh', part, [[x, y0, z], [x, y1, z]]); }
    for (let j = 1; j < rows; j++) { const y = y0 + ((y1 - y0) * j) / rows; line('mesh', part, [[x0, y, z], [x1, y, z]]); }
  };
  const done = () => {
    lines.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
    const radius = Math.max(...lines.flatMap((l) => l.points.map(([x, , z]) => Math.hypot(x, z))));
    return { radius, height: 235, anchors: {}, mirror: 1, flight: 1, pace: 1, ...settings, lines };
  };
  return { line, loop, box, grid, done };
}

const ROUND = { round: true };
/** Paper folds along three creases: from closed to nearly flat. */
const paperFolds = (rest) => ({ at: [-100, -50, 0, 50, 100], from: 0.93, rest });

/** A hospital bill: rows, amounts as blank lines, and an empty box for the total. Its lowest fold lifts in light air. */
function bill() {
  const p = pen({ folds: paperFolds(0.1), anchors: { out: [0, 100, 0] }, idle: (wave) => ({ flap: 0.28 + 0.28 * wave(0.8) }) });
  const { line, loop } = p, w = 68;
  for (let i = 0; i < 4; i++) {
    const top = -100 + 50 * i;
    loop('edge', 'sheet', rectangle(-w, top, w, top + 50, 0));
    for (let c = 1; c < 8; c++) line('mesh', 'sheet', [[-w + 17 * c, top, 0], [-w + 17 * c, top + 50, 0]]);
    for (const t of [17, 34]) line('mesh', 'sheet', [[-w, top + t, 0], [w, top + t, 0]]);
  }
  const row = (x0, x1, y) => line('detail', 'rows', [[x0, y, 1], [x1, y, 1]]);
  row(-56, 14, -86); row(-56, -14, -74); row(-56, -20, 78);
  for (const [y, end] of [[-38, 16], [-24, 4], [-10, 22], [12, -2], [26, 12], [40, 6]]) { row(-56, end, y); row(30, 56, y); }
  loop('light', 'total', rectangle(8, 66, 56, 88, 1));
  return p.done();
}


/** Where the road starts: the same paper with a road drawn on it. */
function sheet() {
  const p = pen({ folds: paperFolds(0.08), anchors: { out: [0, 100, 0] } });
  const { line, loop } = p, w = 78;
  for (let i = 0; i < 4; i++) loop('edge', 'sheet', rectangle(-w, -100 + 50 * i, w, -50 + 50 * i, 0));
  const flat = (points) => points.map(([x, y]) => [x, y, 1]);
  loop('detail', 'picture', rectangle(-66, -88, 66, 62, 1));
  line('detail', 'hills', flat([[-66, -38], [-44, -58], [-20, -66], [4, -51], [18, -38]]), ROUND);
  line('detail', 'hills', flat([[6, -50], [26, -64], [46, -58], [66, -42]]), ROUND);
  for (const o of [0, 15, 30]) line('mesh', 'hills', flat([[-66, -28 + o], [-36, -32 + o], [-8 - o * 0.5, -26 + o]]), ROUND);
  for (const o of [0, 18, 36, 56]) line('mesh', 'hills', flat([[32 - o * 0.25, -28 + o], [48, -32 + o], [66, -27 + o]]), ROUND);
  line('light', 'road', flat([[10, -38], [20, -24], [-6, -8], [-34, 14], [-34, 38], [-18, 62]]), ROUND);
  line('light', 'road', flat([[16, -38], [30, -22], [14, -4], [-4, 18], [2, 40], [30, 62]]), ROUND);
  line('light', 'road', flat([[13, -38], [25, -23], [4, -6], [-19, 16], [-16, 39], [6, 62]]), { ...ROUND, march: [0.11, 0.09] });
  for (const row of [[[-66, 74], [-6, 74]], [[-66, 86], [-30, 86]], [[24, 74], [66, 74]]]) line('detail', 'rows', flat(row));
  return p.done();
}

/** Twin 1: a notice board on two posts, five blank notices. Pose 0 has one notice off the board. */
function board() {
  const p = pen({
    mirror: -1, flight: 1.5, moves: { notice5: [22, 46, 46] }, anchors: { in: [0, -100, 0], out: [0, 100, 0] },
  });
  const { line, loop, box, grid } = p;
  box('frame', -86, -78, -8, 86, 34, 8);
  loop('edge', 'frame', rectangle(-77, -69, 77, 25, 8.5));
  for (const z of [20, -20]) loop('edge', 'roof', [[-98, -80, z], [98, -80, z], [90, -100, 0], [-90, -100, 0]]);
  for (const x of [-98, 98]) line('edge', 'roof', [[x, -80, -20], [x, -80, 20]]);
  for (const x of [-64, 50]) box('posts', x, 34, -7, x + 14, 100, 7);
  grid('soft', -77, -69, 77, 25, 8.5, 10, 8);
  // left, top, right, bottom, distance from the board, tilt in degrees
  const notices = [[-68, -58, -32, -16, 15, -2.5], [-20, -61, 12, -20, 20, 2], [24, -57, 66, -28, 14, -1.5], [-58, -6, -14, 17, 18, 2], [8, -14, 52, 17, 22, -2]];
  notices.forEach(([x0, y0, x1, y1, z, tilt], i) => {
    const part = `notice${i + 1}`, a = (tilt * Math.PI) / 180, cx = (x0 + x1) / 2, middle = (y0 + y1) / 2, h = y1 - y0;
    const at = (x, y, lift = 0) => [cx + (x - cx) * Math.cos(a) - (y - y0) * Math.sin(a), y0 + (x - cx) * Math.sin(a) + (y - y0) * Math.cos(a), z + lift + 8 * ((y - y0) / h) ** 2];
    line('light', part, [[x0, y0], [x1, y0], [x1, middle], [x1, y1], [x0, y1], [x0, middle], [x0, y0]].map(([x, y]) => at(x, y)));
    for (const [share, short] of [[0.38, 6], [0.62, 14], [0.84, 6]]) line('detail', part, [at(x0 + 6, y0 + h * share, 1), at(x1 - short, y0 + h * share, 1)]);
  });
  return p.done();
}

/** Twin 2: an ordinary office door with a fixed side panel. Pose 0 is shut, 1 is ajar. */
function door() {
  const p = pen({
    turns: { leaf: { parts: ['leaf', 'glass', 'handle'], at: [86, 0, 0], axis: 'y', from: 0, rest: 0.52 } },
    flight: 0.35, pace: 1.45, anchors: { in: [0, -100, 0], out: [0, 100, 0] },
  });
  const { line, loop, box, grid } = p;
  line('edge', 'side', [[-86, 34, 0], [-44, 34, 0]]);
  grid('side', -86, 34, -44, 100, 0, 4, 6);
  for (const [x0, x1] of [[-78, -66], [-68, -54]]) line('detail', 'side', [[x0, -6, 1], [x1, -54, 1]]);
  for (let i = 0; i < 4; i++) line('detail', 'side', [[-80, 44 + i * 14, 1], [-50, 44 + i * 14, 1]]);
  loop('light', 'side', rectangle(-80, -82, -50, 26, 0));
  box('leaf', -33, -87, -8, 86, 98, 0);
  loop('edge', 'leaf', rectangle(-16, 32, 70, 84, 0.5));
  grid('leaf', -16, 32, 70, 84, 0.5, 6, 4);
  for (let i = 0; i < 4; i++) line('detail', 'leaf', [[-8, 42 + i * 11, 1], [62, 42 + i * 11, 1]]);
  loop('light', 'glass', rectangle(-16, -74, 70, 0, 0.5));
  for (const [x0, x1] of [[2, 26], [14, 38], [26, 50]]) line('detail', 'glass', [[x0, -14, 1], [x1, -60, 1]]);
  loop('detail', 'handle', rectangle(-27, 4, -20, 30, 1));
  line('detail', 'handle', [[-23.5, 22, 1], [-23.5, 26, 1]]);
  line('light', 'handle', [[-23.5, 7, 1], [-23.5, 17, 1]]);
  line('light', 'handle', [[-23.5, 12, 1], [-23.5, 12, 9]]);
  line('light', 'handle', [[-23.5, 12, 9], [-4, 12, 9], [0, 14, 9]]);
  // The frame comes last, so that the door appears as evenly as the board does.
  for (const z of [-10, 10]) {
    loop('edge', 'frame', rectangle(-98, -100, 98, 100, z));
    line('edge', 'frame', [[-86, 100, z], [-86, -88, z], [86, -88, z], [86, 100, z]]);
  }
  for (const [x, y] of [[-98, -100], [98, -100], [98, 100], [-98, 100], [-86, -88], [86, -88], [-86, 100], [86, 100], [-44, -88]]) line('edge', 'frame', [[x, y, -10], [x, y, 10]]);
  for (const x of [-44, -34]) line('edge', 'frame', [[x, -88, 10], [x, 100, 10]]);
  return p.done();
}

/** The budget bill: a thick open book, four leaves standing. Pose 0 is nearly shut. The road comes in along the spine. */
function book() {
  const leaves = [36, 58, 122, 144], half = (n, from) => ({ parts: [`page${n}`, `rows${n}`, `block${n}`], at: [0, 40, 0], axis: 'z', from, rest: 0 });
  const turns = { half1: half(1, 0.74), half2: half(2, -0.74) };
  leaves.forEach((angle, i) => { turns[`leaf${i + 1}`] = { parts: [`leaf${i + 1}`], at: [0, 18, 0], axis: 'z', from: (-(90 - angle) * 0.66 * Math.PI) / 180, rest: 0 }; });
  const p = pen({ height: 285, turns, idle: (wave) => ({ turn: Object.fromEntries(leaves.map((_, i) => [`leaf${i + 1}`, 0.09 * wave(0.75, i * 0.9)])) }), anchors: { in: [0, 18, -76] } });
  const { line } = p, w = 150, deep = 76, across = [0, 0.06, 0.16, 0.32, 0.52, 0.76, 1];
  // A page, d = 0 at the spine to 1 at the outer edge: it rises out of the fold and flattens.
  const page = (side, d, z) => [side * d * w, -34 * Math.sin(Math.min(1, d * 1.12) * 1.95 + 0.02) ** 0.8 * (1 - d * 0.42) + 18 * (1 - Math.min(1, d * 7)), z];
  for (const side of [-1, 1]) {
    const n = side < 0 ? 1 : 2;
    for (const z of [deep, -deep]) line('edge', `page${n}`, across.map((d) => page(side, d, z)), ROUND);
    line('edge', `page${n}`, [page(side, 1, -deep), page(side, 1, deep)]);
    for (let i = 1; i < 6; i++) line('mesh', `page${n}`, [page(side, i / 6, -deep), page(side, i / 6, deep)]);
    for (const [z, end] of [[-0.62, 0.9], [-0.38, 0.9], [-0.14, 0.9], [0.1, 0.7], [0.34, 0.9], [0.58, 0.7]]) {
      line('detail', `rows${n}`, [0.2, 0.42, 0.66, end].map((d) => { const [x, y] = page(side, d, 0); return [x, y - 1.5, z * deep]; }), ROUND);
    }
    const block = (t, d, z) => { const [x, y] = page(side, d, z); return [x * (1 + 0.02 * t), y + (44 - y) * t, z]; };
    for (let i = 1; i <= 5; i++) {
      const group = i === 5 ? 'edge' : 'mesh';
      line(group, `block${n}`, across.map((d) => block(i / 5, d, deep)), ROUND);
      line(group, `block${n}`, [block(i / 5, 1, -deep), block(i / 5, 1, deep)]);
    }
    for (const z of [deep, -deep]) line('edge', `block${n}`, [page(side, 1, z), block(1, 1, z)]);
    line('edge', `block${n}`, [[0, 49, deep + 5], [side * (w + 9), 49, deep + 5], [side * (w + 9), 49, -deep - 5], [0, 49, -deep - 5]]);
  }
  leaves.forEach((angle, i) => {
    const part = `leaf${i + 1}`, c = Math.cos((angle * Math.PI) / 180), s = Math.sin((angle * Math.PI) / 180), long = i === 1 || i === 2 ? 100 : 122, bend = ((90 - angle) / 68) * 26;
    const at = (t, z) => [c * long * t + s * bend * 2 * t * (1 - t), 18 - s * long * t + Math.abs(bend) * t * t * 0.5, z], along = [0, 0.35, 0.7, 1];
    line('edge', part, along.map((t) => at(t, deep)), ROUND);
    line('edge', part, [at(1, deep), at(1, -deep)]);
    line('edge', part, along.map((t) => at(t, -deep)), { ...ROUND, weak: 0.4 });
    line('mesh', part, [at(0.7, -deep), at(0.7, deep)]);
  });
  line('light', 'spine', [[0, 18, -deep], [0, 18, deep]]);
  return p.done();
}

/** Where help arrives: a payment window with an open hatch. A blank slip comes through it: pose 0 behind the glass, 1 on the tray. */
function counter() {
  const p = pen({ moves: { slip: [0, -5, -62] }, anchors: { in: [0, -100, 6] } });
  const { line, loop, box, grid } = p;
  box('top', -200, 18, -34, 200, 30, 40);
  box('front', -190, 30, -26, 190, 100, 30);
  grid('front', -190, 30, 190, 100, 30, 12, 3);
  box('window', -120, -100, -6, 120, 18, 6);
  for (const x of [-44, 44]) line('edge', 'window', [[x, -92, 0], [x, 18, 0]]);
  line('edge', 'window', [[-120, -92, 0], [120, -92, 0]]);
  for (const x of [-104, -94, 62, 72]) line('detail', 'window', [[x, -24, 1], [x + 26, -72, 1]]);
  for (const x of [-114, 50]) loop('light', 'glass', rectangle(x, -86, x + 64, 10, 1));
  line('light', 'hatch', times(9, (i) => { const a = Math.PI * (1 - i / 8); return [30 * Math.cos(a), 18 - 52 * Math.sin(a), 1]; }), ROUND);
  line('edge', 'tray', [[-36, 17.5, 4], [-36, 17.5, 38], [36, 17.5, 38], [36, 17.5, 4]]);
  loop('light', 'slip', [[-22, 14, 6], [22, 14, 6], [22, 14, 48], [-22, 14, 48]]);
  for (const [z, end] of [[18, 14], [27, 4], [36, 14]]) line('detail', 'slip', [[-14, 14, z], [end, 14, z]]);
  line('edge', 'machine', [[142, 18, 26], [142, -22, 6], [178, -22, 6], [178, 18, 26], [142, 18, 26]]);
  line('edge', 'machine', [[142, -22, 6], [142, 18, 0], [178, 18, 0], [178, -22, 6]]);
  line('detail', 'machine', [[148, -15, 10], [172, -15, 10], [172, -3, 16], [148, -3, 16], [148, -15, 10]]);
  for (const y of [4, 11]) for (const x of [150, 160, 170]) line('detail', 'machine', [[x - 2, y, 20 + (y - 4) * 0.5], [x + 2, y, 20 + (y - 4) * 0.5]]);
  return p.done();
}

/**
 * A gate over the road, like the frame that carries a road sign: two posts and a beam, open and plain. The four
 * stages of the budget all use this one model, so none looks different. The road passes between the posts.
 */
function gate() {
  const p = pen({ height: 78, anchors: { road: [0, 30, 0], beam: [0, -30, 0] } });
  const { line, loop, box } = p;
  for (const side of [-1, 1]) {
    box('posts', side * 94 - 2.5, -20, -4, side * 94 + 2.5, 29, 4);
    loop('edge', 'posts', [[side * 94 - 7, 30, 9], [side * 94 + 7, 30, 9], [side * 94 + 7, 30, -9], [side * 94 - 7, 30, -9]]);
    line('detail', 'posts', [[side * 91.5, -8, 0], [side * 79, -20, 0]]);
  }
  box('beam', -100, -30, -5, 100, -20, 5);
  return p.done();
}

/** An ordinary desk, seen from the front and a little above. Empty: nothing lies on it and nobody sits there. */
function desk() {
  const p = pen({ height: 118, anchors: { road: [0, 50, 0] } });
  const { line, box } = p;
  box('top', -100, -34, -38, 100, -26, 38);
  for (const side of [-1, 1]) box('legs', side * 74 - 18, -26, -30, side * 74 + 18, 50, 30);
  line('edge', 'legs', [[-56, 12, -30], [56, 12, -30]]);
  // Two plain drawers on each side.
  for (const side of [-1, 1]) for (const y of [0, 25]) line('detail', 'legs', [[side * 74 - 18, y, 30], [side * 74 + 18, y, 30]]);
  return p.done();
}

export const MODELS = { bill: bill(), sheet: sheet(), board: board(), door: door(), book: book(), counter: counter(), gate: gate(), desk: desk() };
