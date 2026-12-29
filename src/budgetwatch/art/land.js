/**
 * The bridge from two examples to the whole budget: we rise from the road, the path of the hospital bill comes into
 * view further up and to the left, and both end as tiny outlines in a wide, dark wireframe land.
 *
 * No points of light: further down the page one light is one real, counted project, and these two are only examples.
 * The land has no coast, no borders and no blocks, so it cannot be read as a map.
 */

import { join, ribbon } from './wire.js';

const TURN = 2 * Math.PI;
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/** At the end one pixel shows what this many did at the start. */
export const FAR = 150;

/** A way that splits and joins, 600 units high, as in both examples: trunk, left, right (its mirror image), end. */
export const FORK = (() => {
  const curve = (stops) => {
    const out = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const [a, b, c, d] = [stops[Math.max(0, i - 1)], stops[i], stops[i + 1], stops[Math.min(stops.length - 1, i + 2)]];
      for (let k = 0; k < 16; k++) {
        const t = k / 16;
        out.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)));
      }
    }
    // Points at equal distances, as the road drawing needs them.
    const even = [out[0]];
    for (const p of [...out, stops.at(-1)]) if (Math.hypot(p[0] - even.at(-1)[0], p[1] - even.at(-1)[1]) >= 5) even.push(p);
    return even;
  };
  // Trunk, branches and end leave the split and the join upright, so that their edges meet cleanly.
  const left = curve([[0, -120], [-10, -100], [-76, -80], [-130, -16], [-112, 64], [-66, 108], [-10, 126], [0, 146]]);
  return [curve([[0, -310], [30, -246], [-12, -194], [0, -156], [0, -138], [0, -120]]), left, left.map(([x, y]) => [-x, y]), curve([[0, 146], [0, 164], [0, 184], [18, 222], [0, 270]])];
})();

/** The same way as a road with two edges, drawn like the road on the page, with clean splits and joins. */
let asRoad = null;
export function forkRoad(width) {
  if (asRoad?.width === width) return asRoad;
  const pieces = join(FORK.map((line) => ribbon(line.map(([x, y]) => ({ x, y })), { width, tilt: 1, reach: 0, dash: [3, 3] })));
  const edges = pieces.flatMap(({ left, right }) => [left, right]), ends = [];
  for (const edge of edges) edge.forEach((p, i) => { if (!p.hidden && (!edge[i - 1] || edge[i - 1].hidden || !edge[i + 1] || edge[i + 1].hidden)) ends.push({ edge, p }); });
  // Where two edges stop just short of each other, close the gap.
  const closing = ends.flatMap((a, i) => ends.slice(i + 1).filter((b) => a.edge !== b.edge && Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) < 7).map((b) => [a.p, b.p]));
  asRoad = { width, edges: [...edges, ...closing], dashes: pieces.flatMap((piece) => piece.dashes.map((d) => d.points)) };
  return asRoad;
}

/** Old paths across the land, unlit: long, with slow bends, in directions of their own. In final screen heights. */
export const PATHS = [
  { angle: 0.35, away: -0.42, bends: [[2.6, 0.15, 0.4], [1.1, 0.03, 2]], road: true }, { angle: 2.55, away: 0.1, bends: [[1.5, 0.13, 3.1], [0.6, 0.03, 1]] },
  { angle: 1.2, away: -0.66, bends: [[2.2, 0.15, 5.2], [0.8, 0.035, 0]] }, { angle: 2.95, away: -0.3, bends: [[2.4, 0.1, 1.9], [1, 0.025, 4]], road: true },
  { angle: 0.8, away: 0.5, bends: [[2, 0.17, 2.4], [0.75, 0.03, 3]] }, { angle: 1.85, away: 0.62, bends: [[2.3, 0.12, 0.9], [0.95, 0.03, 5]], road: true },
  { angle: 0.08, away: 0.36, bends: [[2.4, 0.12, 4.1], [0.8, 0.03, 2.2]] },
];

/**
 * Draws the whole picture. Clears the canvas first.
 *
 * out      0..1  0 = above the road, 1 = highest. Follows the scroll, up and down. 1 is also the still version
 * calm     { x, y, width, height } the words. The land fades behind them, without an edge
 * colors   { path, road, land, night }: the hospital path, the road, all lines of the land, the ground
 */
export function drawLand(ctx, { width, height, dpr = 1, out = 1, calm, colors }) {
  const start = height / 620, scale = start * FAR ** -out, rise = smooth(out), tilt = mix(0.95, 0.5, smooth(out * 1.3)), bow = mix(0, 0.62 / height, rise);
  const centre = { x: width / 2, y: height * mix(0.5, 0.56, rise) };

  /** The height of the land. Hills of the next size take over as we rise, so there is relief at every height. */
  const waves = [];
  for (let k = -1; k < 14; k++) {
    const length = 90 * 2 ** k, seen = length * scale, share = smooth((seen - 120) / 160) * smooth((1100 - seen) / 500);
    if (share > 0.01) waves.push([TURN / length, length * mix(0.03, 0.05, rise) * share, k * 1.7]);
  }
  const hill = (x, y) => { let h = 0; for (const [f, size, shift] of waves) h += size * (Math.sin(x * f + shift + 1.1 * Math.sin(y * f * 0.7)) + Math.sin(y * f * 1.25 + shift * 2 + 0.9 * Math.sin(x * f * 0.8))); return h; };
  /** From the ground to the canvas. Things lower down in the picture are nearer: larger and further apart. Far hills are flat. */
  const place = (x, y) => {
    const v = y * scale, near = 1 / Math.max(0.3, 1 - v * bow);
    return [centre.x + x * scale * near, centre.y + (v * tilt - hill(x, y) * scale * Math.min(1, near * near * 1.3)) * near, near];
  };

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = ctx.lineJoin = 'round';

  /* The land */
  const top = (-height * mix(1, 4.6, rise)) / scale, foot = (height * 0.95) / scale, side = (width * 1.05) / scale;
  const nearness = (y) => mix(1, clamp(1.15 + ((y * scale) / height) * 0.52) ** 1.4 * 1.15 + 0.05, rise);
  ctx.strokeStyle = colors.land;
  for (let k = 0; k < 14; k++) {
    const step = 40 * 2 ** k, seen = step * scale, share = smooth((seen - 15) / 18) * smooth((88 - seen) / 34);
    if (share < 0.02) continue;
    const fine = Math.max(step / 2, (width > 700 ? 17 : 10) / scale);
    for (let y = Math.ceil(top / step) * step; y <= foot; y += step) {
      // Far away the lines close up. Leave out those that the eye could not part any more.
      const near = 1 / Math.max(0.3, 1 - y * scale * bow);
      if (seen * tilt * near * near < 2.4) continue;
      ctx.globalAlpha = share * 0.4 * nearness(y); ctx.lineWidth = mix(0.6, 1, clamp(nearness(y)));
      ctx.beginPath();
      for (let x = -side; x <= side; x += fine) { const [px, py] = place(x, y); if (x === -side) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
    }
    ctx.globalAlpha = share * 0.16; ctx.lineWidth = 0.6;
    for (let x = Math.ceil(-side / step) * step; x <= side; x += step) {
      ctx.beginPath();
      const from = Math.max(top, (-height * 1.5) / scale);
      for (let y = from; y <= foot; y += fine) { const [px, py] = place(x, y); if (y === from) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
    }
  }

  /* Old paths: they lie on the land, so they are only as high as the land is now. */
  const shown = smooth((out - 0.45) / 0.4);
  if (shown > 0) {
    const unit = Math.max(height, width * 0.62) / (start * FAR ** -1);
    for (const { angle, away, bends, road } of PATHS) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)], points = [];
      for (let t = -2.6; t <= 2.6; t += 0.016) {
        let off = away;
        for (const [length, wide, shift] of bends) off += wide * Math.sin((t / length) * TURN + shift);
        const y = (t * s + off * c) * unit;
        // Behind the reader's back and beyond the far edge there is nothing to draw.
        points.push(1 - y * scale * bow > 0.42 && y > top ? place((t * c - off * s) * unit, y) : null);
      }
      ctx.strokeStyle = colors.land;
      for (const shift of road ? [-1.7, 1.7] : [0]) {
        ctx.setLineDash(road ? [] : [7, 6]); ctx.lineWidth = road ? 0.9 : 1.3;
        // Two strengths: the far part of a path is fainter.
        for (const far of [false, true]) {
          let pen = false;
          ctx.globalAlpha = (far ? 0.2 : 0.5) * shown; ctx.beginPath();
          for (const point of points) {
            if (!point || (point[2] < 0.62) !== far) { pen = false; continue; }
            const y = point[1] + shift * point[2];
            if (pen) ctx.lineTo(point[0], y); else ctx.moveTo(point[0], y);
            pen = true;
          }
          ctx.stroke();
        }
      }
    }
  }

  if (calm) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.translate(calm.x + calm.width / 2, calm.y + calm.height / 2);
    ctx.scale(calm.width * 0.74, calm.height * 0.95);
    const veil = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    veil.addColorStop(0, colors.night); veil.addColorStop(0.6, colors.night); veil.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.78 * smooth((out - 0.2) / 0.3); ctx.fillStyle = veil; ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  /*
   * The two examples. They shrink with the land but stop while their shape can still be read. At the end one stands
   * above the words on the left, the other below them on the right.
   */
  const least = Math.min(width, height) * 0.1 / 560, size = Math.max(scale, least), fork = clamp(size / start);
  const gap = [430 * scale + width * 0.02, 640 * scale * tilt];
  const roadAt = [mix(width * 0.5, width * 0.8, smooth((out - 0.15) / 0.7)), mix(height * 0.5, height * 0.85, smooth((out - 0.15) / 0.7))];
  const pathEnd = [width * (width < 700 ? 0.86 : 0.43), height * 0.13], settled = smooth((out - 0.25) / 0.55);
  const pathAt = [mix(roadAt[0] - gap[0], pathEnd[0], settled), mix(roadAt[1] - gap[1], pathEnd[1], settled)];
  const flat = mix(1, 0.86, rise);
  const stroke = ([x, y], lines, color, wide, dash = []) => {
    ctx.strokeStyle = color; ctx.lineWidth = wide; ctx.setLineDash(dash); ctx.globalAlpha = 1; ctx.beginPath();
    for (const line of lines) {
      let pen = false;
      for (const p of line) {
        if (p.hidden) { pen = false; continue; }
        const at = [x + p.x * size, y + p.y * size * flat];
        if (pen) ctx.lineTo(...at); else ctx.moveTo(...at);
        pen = true;
      }
    }
    ctx.stroke();
  };
  stroke(pathAt, FORK.map((line) => line.map(([x, y]) => ({ x, y }))), colors.path, mix(1.3, 4.6, fork), [Math.max(2.6, 15 * size), Math.max(3.4, 13 * size)]);
  // However small it gets, the two edges stay 4 px apart, or they would melt into one line.
  const road = forkRoad(Math.round(Math.max(36, 4 / size)));
  stroke(roadAt, road.edges, colors.road, mix(1, 1.9, fork));
  if (size > 0.2) stroke(roadAt, road.dashes, colors.road, mix(0.9, 2.6, fork));
  ctx.restore();
}
