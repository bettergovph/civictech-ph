/**
 * The second side of each example. Side one is one steady line, or a road that is there from the start.
 * Side two works differently: a line that is handed on, and a road whose pieces are put in later.
 * Pure functions on a 2D canvas; colours come from the page's tokens.
 */
import { drawRoad } from './wire.js';

const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);
/** Uneven on purpose, and the same on every visit. On average as long as the steady line's dashes. */
const DASHES = [22, 9, 27, 13, 18, 8, 25, 15];
const HALO = [[4.5, 0.07], [3, 0.1], [1.9, 0.16]];

const heading = (points, i) => {
  const a = points[Math.max(0, i - 2)], b = points[Math.min(points.length - 1, i + 2)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
};

/**
 * Lays a line that is handed on. `points` are evenly spaced { x, y }; `desks` are the places where it changes
 * hands, as indices. At each desk the line stops and goes on beside itself, `shift` px away; the next desk
 * brings it back, so it ends where side one ends.
 *
 * Returns { points, desks, dashes }. The travelling light follows `points`: they pass over the desks.
 */
export function handOn(points, { desks, shift = 12, desk = 46, gap = 17, scale = 1 }) {
  const step = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y) || 6, wait = Math.max(1, Math.round((desk * scale * 0.5 + 6) / step));
  const lane = (i) => desks.reduce((sum, desk, n) => sum + (n % 2 ? -1 : 1) * smooth(clamp((i - desk + wait) / (2 * wait))), 0) * shift;
  const moved = points.map((p, i) => { const h = heading(points, i), by = lane(i); return { x: p.x - h.y * by, y: p.y + h.x * by }; });
  const dashes = [], stops = [0, ...desks, points.length - 1];
  let n = 0;
  for (let s = 1; s < stops.length; s++) {
    const end = stops[s] - (s < stops.length - 1 ? wait : 0);
    for (let i = stops[s - 1] + (s > 1 ? wait : 0); i < end;) {
      const until = Math.min(end, i + Math.max(1, Math.round((DASHES[n++ % DASHES.length] * scale) / step)));
      // What is left before a desk belongs to this dash, so that each piece runs up to the desk.
      const to = end - until < (gap * scale) / step + 1 ? end : until;
      dashes.push({ at: i, points: moved.slice(i, to + 1) });
      i = to + Math.round((gap * scale) / step);
    }
  }
  return { points: moved, dashes, desks: desks.map((at) => ({ at, ...moved[at], heading: heading(points, at), length: desk * scale, depth: shift + 6 * scale })) };
}

/** Draws the handed-on line between two indices. */
export function drawHandedOn(ctx, line, { from = 0, to = Infinity, color, width = 4, night, glow = true }) {
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  const stroke = (thick) => {
    if (glow) for (const [wider, alpha] of HALO) { ctx.globalAlpha = alpha; ctx.lineWidth = thick * wider; ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.lineWidth = thick; ctx.stroke();
  };
  ctx.beginPath();
  for (const { at, points } of line.dashes) points.forEach((p, k) => { if (at + k < from || at + k > to) return; if (!k || at + k - 1 < from) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  stroke(width);
  // A desk: a long, flat, open top along the line. One piece ends at one end, the next starts at the other.
  for (const { at, x, y, heading: h, length, depth } of line.desks) {
    if (at < from || at > to) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(h.y, h.x));
    ctx.beginPath(); ctx.roundRect(-length / 2, -depth / 2, length, depth, depth * 0.3);
    if (night) { ctx.fillStyle = night; ctx.fill(); }
    stroke(width * 0.5); ctx.restore();
  }
  ctx.restore();
}

/**
 * Cuts a road from ribbon() and join() into pieces. `seams` are indices.
 * Returns [{ from, to, away }]: `away` is where the piece waits, in px beside the road.
 */
export function cutRoad(road, { seams, outward = 1, distance = 1.5 }) {
  const stops = [0, ...seams, road.points.length - 1];
  return stops.slice(1).map((to, n) => {
    const from = stops[n], middle = Math.round((from + to) / 2), c = road.points[middle], l = road.left[middle], r = road.right[middle];
    const edge = (l.x - c.x) * outward > (r.x - c.x) * outward ? l : r;
    return { from, to, first: n === 0, last: n === stops.length - 2, away: { x: (edge.x - c.x) * 2 * distance, y: (edge.y - c.y) * 2 * distance } };
  });
}

/** Draws the pieces. `placed` goes from 0 to the number of pieces: 1.4 means one lies in place and the next is on its way. */
export function drawLaid(ctx, road, pieces, { placed = pieces.length, colors, widths, alpha, glow }) {
  const n = road.points.length, { edge = 1.6 } = widths ?? {};
  pieces.forEach(({ from, to, first, last, away }, k) => {
    const there = smooth(clamp(placed - k));
    if (!there) return;
    const a = from, b = to, strength = clamp(there * 1.6);
    ctx.save();
    ctx.translate(away.x * (1 - there), away.y * (1 - there));
    const shown = { edge: 0.95, mesh: 0.3, light: 1, ground: 0, ...alpha };
    for (const kind of Object.keys(shown)) shown[kind] *= strength;
    // A dash that would run over a seam is left out.
    const own = { ...road, dashes: road.dashes.filter((d) => d.at >= a && d.at + d.points.length - 1 <= b) };
    drawRoad(ctx, own, { from: a / n, to: (b + 1) / n, colors, widths, glow, alpha: { ...shown, ground: 0 } });
    ctx.strokeStyle = colors.edge; ctx.lineWidth = edge; ctx.globalAlpha = shown.edge; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const i of [first ? null : a, last ? null : b]) if (i !== null) {
      // The edges touch. Only a thin double line shows where one piece ends and the next begins.
      const h = heading(road.points, i), by = i === a ? 1.6 : -1.6;
      ctx.moveTo(road.left[i].x + h.x * by, road.left[i].y + h.y * by); ctx.lineTo(road.right[i].x + h.x * by, road.right[i].y + h.y * by);
    }
    ctx.stroke(); ctx.restore();
  });
}
