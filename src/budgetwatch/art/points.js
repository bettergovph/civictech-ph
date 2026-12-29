/**
 * Projects as points of light: one point is one project, never more. A field should feel like a town at night seen
 * from far away: a little loose, every light separate. Pure functions; colours are passed in.
 *
 * Every group on the page must use the same `width` and `pitch`. Then only the height differs, and a field is as
 * much larger as its count is.
 */

const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const share = (v) => v - Math.floor(v);
const GOLDEN = 0.6180339887;
const TURN = 2 * Math.PI;

/** The same loose places every time, so nothing jumps between visits. */
function sequence(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/**
 * Places `count` points in full rows of `width`, with a shorter last row. `points.length` is always `count`.
 *
 * pitch    px from point to point
 * hollow   how many of them are rings. They stand at the start of the first rows and are larger, so that they can be
 *          seen as hollow; the filled points run on around them
 *
 * Returns { points: [{ x, y, tone, late, u, v, ring? }], width, height, pitch, rings }. `rings` is the box round the
 * hollow ones, for the thin line that joins them to their words.
 */
export function layPoints(count, { width, pitch, hollow = 0 }) {
  const random = sequence(count + 11), columns = Math.floor(width / pitch) - 1, points = [];
  const step = pitch * 2.6, room = hollow ? Math.ceil((hollow * step) / pitch) + 1 : 0, deep = hollow ? Math.ceil(step / pitch) : 0;
  const add = (x, y, more) => {
    // u and v: a place in the arriving cloud, about -1..1, scattered evenly, with loose edges and no outline.
    const scatter = () => (random() * 2 - 1) * 0.84 + (random() - 0.5) * (random() - 0.5) * 1.5;
    points.push({ x, y, late: random(), u: scatter(), v: scatter(), ...more });
  };
  for (let i = 0; i < hollow; i++) add((i + 0.5) * step, (deep * pitch) / 2, { tone: 1, ring: true });
  let row = 0;
  for (; points.length < count; row++) {
    const first = row < deep ? room : 0, places = columns - first;
    // Each row starts a different part of a step further on, so no two rows line up and no stripes appear.
    const shift = share(row * GOLDEN) * 0.94;
    for (let i = 0; i < places && points.length < count; i++) {
      add((first + i + 0.38 + shift + (random() - 0.5) * 0.22) * pitch, (row + 0.5 + (random() - 0.5) * 0.24) * pitch, { tone: 0.78 + 0.22 * random() });
    }
  }
  const rings = hollow ? { x: 0, y: 0, width: hollow * step, height: deep * pitch } : null;
  return { points, pitch, rings, width: (columns + 1) * pitch, height: Math.max(row, deep) * pitch };
}

/**
 * Draws a field of points. Clears the canvas first.
 *
 * on        0..1  they come on together, softly, wherever they are. The same backwards
 * settle    0..1  0 = a loose, even cloud in `cloud`, 1 = every point in its row. On the way they stay inside the road
 *                 until they have passed the last gate, and only then spread out, so they never cross the words
 * cloud     { x, y, width, height } on the canvas, centred between the House and the Senate gate
 * pressed   0..1  brightens the rings, together with their words
 * offset    where the field's top left corner stands on the canvas
 * colors    { point, ring }
 *
 * With `on` and `settle` at 1 nothing changes any more: draw once and stop. The slow drift of brightness over a
 * resting field is CSS (points.css), so thousands of points cost nothing.
 */
export function drawPoints(ctx, field, { width, height, dpr = 1, offset = { x: 0, y: 0 }, on = 1, settle = 1, cloud, pressed = 0, colors }) {
  const { points, pitch } = field, moving = settle < 1 && cloud, steps = 10;
  // Thousands of points in a small cloud would melt into one white shape. There they are finer, so it stays loose.
  const fine = cloud ? Math.min(1, Math.sqrt((cloud.width * cloud.height * 1.2) / points.length) / pitch) : 1;
  const radius = pitch * 0.27;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (on <= 0) { ctx.restore(); return; }

  // Points of nearly the same brightness are drawn as one shape, which is what makes thousands possible.
  const groups = Array.from({ length: steps + 1 }, () => []), rings = [];
  for (const point of points) {
    let x = offset.x + point.x, y = offset.y + point.y, size = 1;
    if (moving) {
      const t = clamp(settle * 1.35 - point.late * 0.35), down = smooth(t / 0.5), out = smooth((t - 0.42) / 0.58);
      const roadX = cloud.x + (cloud.width / 2) * (1 + point.u), startY = cloud.y + (cloud.height / 2) * (1 + point.v), foot = offset.y;
      x = roadX + (x - roadX) * out;
      y = startY + (foot - startY) * down + (y - foot) * out;
      size = fine + (1 - fine) * out;
    }
    const alpha = point.tone * smooth(on * 1.35 - point.late * 0.35);
    if (point.ring) rings.push([x, y, alpha]);
    else groups[Math.round(alpha * steps)].push(x, y, size);
  }

  ctx.fillStyle = colors.point;
  groups.forEach((at, i) => {
    if (!i || !at.length) return;
    ctx.globalAlpha = i / steps;
    if (moving) {
      // On the move, small squares look the same as discs and are much faster.
      for (let k = 0; k < at.length; k += 3) { const side = radius * 1.78 * at[k + 2]; ctx.fillRect(at[k] - side / 2, at[k + 1] - side / 2, side, side); }
      return;
    }
    ctx.beginPath();
    for (let k = 0; k < at.length; k += 3) { ctx.moveTo(at[k] + radius, at[k + 1]); ctx.arc(at[k], at[k + 1], radius, 0, TURN); }
    ctx.fill();
  });

  ctx.strokeStyle = colors.ring;
  ctx.lineWidth = Math.max(1.3, pitch * 0.3) * (1 + 0.45 * pressed);
  for (const [x, y, alpha] of rings) { ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(x, y, pitch * 0.86, 0, TURN); ctx.stroke(); }
  ctx.restore();
}
