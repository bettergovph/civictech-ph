import { PATCH_POINTS } from './patch.js';

/**
 * Projects as points of light: one point is one project, never more. A group lies on the ground like the lights of a
 * town at night: an irregular pool, evenly filled, loose at the rim, without rows or straight sides.
 *
 * The count is exact and the spacing is the same in every group, so a pool's area is as true as its number. The rim
 * is equally loose for all of them. Use the same `pitch` for every group on the page.
 */

const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const TURN = 2 * Math.PI;

/** How wide the loose rim is, in steps from point to point. */
const RIM = 6;

/** The same "random" numbers every time, so nothing jumps between visits or sizes. */
function sequence(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

const PATCH = 20;
/**
 * A square of 20 x 20 steps with 400 points that keep their distance but stand in no rows: they start anywhere and
 * push each other apart. Its edges fit together, so it can be laid out like tiles. This takes a phone too long, so
 * the result is kept in patch.js; a test compares the two.
 */
export function makePatch() {
  const random = sequence(20261229), near = (d) => d - PATCH * Math.round(d / PATCH), least = 1.1;
  const points = Array.from({ length: PATCH * PATCH }, () => [random() * PATCH, random() * PATCH]);
  for (let round = 0; round < 44; round++) {
    for (let i = 0; i < points.length; i++) for (let j = 0; j < i; j++) {
      const p = points[i], q = points[j], dx = near(p[0] - q[0]);
      if (dx > least || dx < -least) continue;
      const dy = near(p[1] - q[1]), d = Math.hypot(dx, dy) || 0.01;
      if (d > least) continue;
      const push = ((least - d) / d) * (round < 30 ? 0.3 : 0.12);
      p[0] += dx * push; p[1] += dy * push; q[0] -= dx * push; q[1] -= dy * push;
    }
  }
  return points.flat().map((v) => Math.round(v * 100) + 0);
}

const evenPatch = Array.from({ length: PATCH_POINTS.length / 2 }, (_, i) => [PATCH_POINTS[i * 2] / 100, PATCH_POINTS[i * 2 + 1] / 100]);

/** The outline of a pool: how far it reaches in each direction, about 1. A few slow waves, no side like another. */
function outline(seed) {
  const random = sequence(seed), waves = [[2, 0.05], [3, 0.06], [5, 0.025]].map(([n, size]) => [n, size, random() * TURN]);
  return (angle) => waves.reduce((reach, [n, size, start]) => reach + size * Math.sin(n * angle + start), 1);
}

/** The nearer of two rims, with a soft turn of about `bend` steps where they meet. */
function meet(a, b, bend) {
  const t = clamp(0.5 + (b - a) / (2 * bend));
  return Number.isFinite(b) ? mix(b, a, t) - bend * t * (1 - t) : a;
}

/**
 * Lays out `count` points as one pool. `points.length` is always `count`, and the result is always the same.
 *
 * width   the most room it may take, in px. Any width works
 * pitch   px from point to point, on average
 * road    { x, width } as shares of `width`: where the road ends above the pool. The lights begin right there, at y 0
 * marks   { count, x, edge }: that many ordinary points in another colour, close together at the 'top' or 'bottom'
 *         rim, as near to x (a share of `width`) as the pool reaches
 *
 * Returns { points: [{ x, y, tone, late, u, v, mark? }], width, height, pitch, marks }. `marks` is the box round the
 * marked ones, for the thin line to their words.
 */
export function layPoints(count, options) {
  const work = layPointsInSteps(count, options);
  for (;;) { const { done, value } = work.next(); if (done) return value; }
}

/** The same, in about six steps, so that a phone can do something else in between. */
export function* layPointsInSteps(count, { width, pitch, road = { x: 0.5, width: 0 }, marks: wish }) {
  // Everything here is counted in steps, so the picture is the same at every size.
  const room = width / pitch, reach = outline(count), even = evenPatch;
  const wanted = Math.min(room - 1, Math.sqrt(count * 4));
  const roadAt = road.x * room, mouth = (road.width * room) / 2;
  let across = wanted * 0.46, middle = roadAt, chosen = [];

  for (let attempt = 0; attempt < 6; attempt++) {
    const down = count / (3.3 * across), random = sequence(count + 7), found = [];
    middle = Math.max(across * 1.02 + 0.5, Math.min(room - across * 1.02 - 0.5, middle));
    const [farX, farY] = [across * 1.3 + 2 * RIM, down * 1.4 + 2 * RIM];
    for (let tx = Math.floor(-farX / PATCH); tx * PATCH < farX; tx++) for (let ty = Math.floor(-farY / PATCH); ty * PATCH < farY; ty++) {
      for (const [px, py] of even) {
        const cx = tx * PATCH + px, cy = ty * PATCH + py;
        // Slow bends, so the tiles do not repeat to the eye.
        const x = cx + 0.7 * Math.sin(cy / 5.3 + 1) + 0.4 * Math.sin(cx / 7.1), y = cy + 0.7 * Math.sin(cx / 6.1) + 0.4 * Math.sin(cy / 8.3 + 2);
        const stretch = (Math.abs(x / across) ** 2.3 + Math.abs(y / down) ** 2.3) ** (1 / 2.3) || 0.001;
        const pool = (stretch / reach(Math.atan2(y / down, x / across)) - 1) * (Math.hypot(x, y) / stretch);
        // Below the road the pool reaches up to it, however low its rim is there.
        const inlet = y < 0 ? Math.max(Math.abs(x - (roadAt - middle)) - mouth * 0.8, -down * 1.02 - y) : Infinity;
        // The rim swells and thins a little, the same way in every group. Not more, or a pool looks like an island on a map.
        const shore = 0.9 * Math.sin(x / 3.7 + 1.3 * Math.sin(y / 5.1)) + 0.9 * Math.sin(y / 3.3 + 1.7 * Math.sin(x / 6.2 + 2));
        // Towards the rim more and more places stay empty, and now and then a light stands a little further out.
        const luck = random(), loose = luck > 0.03 ? luck * luck * RIM * 1.25 : (luck - 0.03) * 26 * RIM;
        const own = [random(), random(), random(), random(), random(), random()], rank = meet(pool, inlet, 9) + shore + loose;
        // Far outside: never one of the chosen, and thousands of them would slow a phone down.
        if (rank < 2.5 * RIM) found.push({ x: x + (own[0] - 0.5) * 0.26, y: y + (own[1] - 0.5) * 0.26, rank, tone: 0.8 + 0.2 * own[2], late: own[3], u: own[4], v: own[5] });
      }
    }
    chosen = found.sort((p, q) => p.rank - q.rank).slice(0, count);
    const left = Math.min(...chosen.map((p) => p.x)) + middle, right = Math.max(...chosen.map((p) => p.x)) + middle;
    if (left >= 0.4 && right <= room - 0.4) break;
    yield;
    // Too wide for the room: move it if there is space on the other side, or else make it narrower.
    if (right - left <= room - 0.8) middle += left < 0.4 ? 0.4 - left : room - 0.4 - right;
    else across *= (room - 0.9) / (right - left);
  }

  let top = Infinity, foot = -Infinity;
  for (const { y } of chosen) { top = Math.min(top, y); foot = Math.max(foot, y); }
  const points = chosen.map(({ x, y, tone, late, u, v }) => ({
    x: Math.max(0.4, Math.min(room - 0.4, x + middle)) * pitch, y: (y - top + 0.5) * pitch, tone, late,
    ...inCloud(u * 2 - 1, v * 2 - 1, tone, late),
  }));
  const field = { points, pitch, width, height: (foot - top + 1) * pitch, marks: null };
  if (wish?.count) field.marks = markPoints(field, wish);
  return field;
}

/** A place in the arriving cloud, about -1..1: scattered evenly over a round shape with a loose rim, never a box. */
function inCloud(a, b, tone, late) {
  const [u, v] = [a * Math.sqrt(1 - (b * b) / 2), b * Math.sqrt(1 - (a * a) / 2)];
  const rim = 1 + (late - 0.5) * 0.34 * (u * u + v * v) + 0.07 * Math.sin(3 * Math.atan2(v, u) + 1);
  return { u: u * rim + (tone - 0.9) * 0.4, v: v * rim };
}

/** Marks the points nearest to one that stands at the rim but still among others. Returns the box round them. */
function markPoints({ points, pitch, width, height }, { count, x, edge }) {
  const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) / pitch;
  const cost = (p) => Math.abs(p.x - x * width) * 0.8 + (edge === 'top' ? p.y : height - p.y);
  const start = [...points].sort((p, q) => cost(p) - cost(q)).find((p) => points.reduce((n, q) => n + (apart(p, q) < 2.3 ? 1 : 0), 0) >= 11) ?? points[0];
  const group = [...points].sort((p, q) => apart(p, start) - apart(q, start)).slice(0, count);
  for (const point of group) { point.mark = true; point.tone = 1; }
  // A little room round each of them, so that their halos stay apart and the eye can count them.
  const about = points.filter((p) => apart(p, start) < 7);
  for (let round = 0; round < 30; round++) for (const p of group) for (const q of about) {
    const d = apart(p, q);
    if (p === q || d > 1.02 || !d) continue;
    const push = ((1.02 - d) / d) * 0.25, dx = (p.x - q.x) * push, dy = (p.y - q.y) * push;
    p.x = Math.max(pitch * 0.5, Math.min(width - pitch * 0.5, p.x + dx)); p.y = Math.max(pitch * 0.5, p.y + dy);
    q.x = Math.max(pitch * 0.5, Math.min(width - pitch * 0.5, q.x - dx)); q.y = Math.max(pitch * 0.5, q.y - dy);
  }
  const xs = group.map((p) => p.x), ys = group.map((p) => p.y), rim = pitch * 0.6, [left, top] = [Math.min(...xs) - rim, Math.min(...ys) - rim];
  return { x: left, y: top, width: Math.max(...xs) + rim - left, height: Math.max(...ys) + rim - top };
}

/**
 * Draws a field of points. Clears the canvas first.
 *
 * on        0..1  they come on together, softly, wherever they are. The same backwards
 * settle    0..1  0 = a loose, even cloud in `cloud`, 1 = every point in its place. On the way they stay inside the
 *                 road until they have passed the last gate, and only then spread out, so they never cross the words
 * cloud     { x, y, width, height } on the canvas, centred between the House and the Senate gate
 * pressed   0..1  brightens the marked points, together with their words
 * offset    where the field's top left corner stands on the canvas
 * colors    { point, mark, core }. Marked points are as large as all others. A small halo and a lighter core, equal
 *           for each of them, help readers who do not see the colour. The halos do not touch, so they can be counted
 *
 * With `on` and `settle` at 1 nothing changes any more: draw once and stop. The slow drift of brightness over a
 * resting field is CSS (points.css), so thousands of points cost nothing.
 */
export function drawPoints(ctx, field, { width, height, dpr = 1, offset = { x: 0, y: 0 }, on = 1, settle = 1, cloud, pressed = 0, colors }) {
  const { points, pitch } = field, moving = settle < 1 && cloud, steps = 10, radius = pitch * 0.27;
  // Thousands of points in a small cloud would melt into one white shape. There they are finer, so it stays loose.
  const fine = cloud ? Math.min(1, Math.sqrt((cloud.width * cloud.height * 1.2) / points.length) / pitch) : 1;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (on <= 0) { ctx.restore(); return; }

  // Points of nearly the same brightness are drawn as one shape, which is what makes thousands possible.
  const groups = Array.from({ length: steps + 1 }, () => []), marked = [];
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
    if (point.mark) marked.push([x, y, radius * size, alpha]);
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

  const disc = (x, y, r, color, alpha) => { ctx.globalAlpha = Math.min(1, alpha); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TURN); ctx.fill(); };
  for (const [x, y, r, alpha] of marked) disc(x, y, r * 1.75 * (1 + 0.5 * pressed), colors.mark, alpha * 0.3 * (1 + pressed));
  for (const [x, y, r, alpha] of marked) { disc(x, y, r, colors.mark, alpha); disc(x, y, r * 0.4, colors.core, alpha * 0.9); }
  ctx.restore();
}
