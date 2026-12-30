/**
 * Draws the wireframe objects and the road on a 2D canvas. Pure functions: no state, no timers,
 * no colours of their own (they come from the page's tokens).
 */

const GROUPS = ['edge', 'mesh', 'detail', 'light'];
const WIDTHS = { edge: 1.4, mesh: 0.6, detail: 1.1, light: 1.8 };
const ALPHAS = { edge: 0.9, mesh: 0.38, detail: 0.75, light: 1 };
/** A soft glow is the same line again, wide and faint: [share of the glow size, opacity]. */
const HALO = [[2.6, 0.018], [1.9, 0.026], [1.35, 0.036], [0.9, 0.05], [0.5, 0.075], [0.22, 0.12]];

const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- lines on the canvas ---------- */

/** A rounded line through 3 or more points, as many short straight ones. */
function rounded(points) {
  const out = [points[0]];
  let from = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const bend = points[i], next = points[i + 1];
    const to = i === points.length - 2 ? next : [(bend[0] + next[0]) / 2, (bend[1] + next[1]) / 2];
    for (let k = 1; k <= 4; k++) {
      const t = k / 4, u = 1 - t;
      out.push([0, 1].map((n) => from[n] * u * u + 2 * bend[n] * t * u + to[n] * t * t));
    }
    from = to;
  }
  return out;
}

/** Puts the part of a line between two shares of its length (0..1) in the path. False if nothing is left. */
function piece(ctx, points, start, end) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const a = clamp(start) * at.at(-1), b = clamp(end) * at.at(-1);
  ctx.beginPath();
  if (b - a < 0.3) return false;
  let down = false;
  for (let i = 1; i < points.length; i++) {
    if (at[i] <= a) continue;
    if (at[i - 1] >= b) break;
    const p = points[i - 1], q = points[i], length = at[i] - at[i - 1] || 1;
    const from = Math.max(0, (a - at[i - 1]) / length), to = Math.min(1, (b - at[i - 1]) / length);
    if (!down) { ctx.moveTo(mix(p[0], q[0], from), mix(p[1], q[1], from)); down = true; }
    ctx.lineTo(mix(p[0], q[0], to), mix(p[1], q[1], to));
  }
  return true;
}

function strokeHalo(ctx, alpha, width, glow) {
  for (const [size, opacity] of HALO) {
    ctx.globalAlpha = alpha * (glow.strength ?? 1) * opacity;
    ctx.lineWidth = width + glow.size * size;
    ctx.stroke();
  }
}

/* ---------- from model to screen ---------- */

/** Turns a model point into [x, y, depth] on the canvas. */
function camera({ x = 0, y = 0, scale = 1, rx = 0, ry = 0, distance = 800 }) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  return ([a, b, c]) => {
    const side = a * cy + c * sy, back = c * cy - a * sy;
    const depth = b * sx + back * cx, near = (distance / (distance - depth)) * scale;
    return [x + side * near, y + (b * cx - back * sx) * near, depth];
  };
}

/** The model's own mechanics: folds, turning parts and moved parts, for a pose from 0 to 1. */
function mechanics(model, { pose = 1, turn = {}, move = {}, flap = 0 }) {
  const turning = {}, moving = {}, { folds } = model;
  for (const [name, t] of Object.entries(model.turns ?? {})) {
    const angle = mix(t.from, t.rest, pose) + (turn[name] ?? 0);
    for (const part of t.parts) turning[part] = { ...t, cos: Math.cos(angle), sin: Math.sin(angle) };
  }
  for (const [part, by] of Object.entries(model.moves ?? {})) moving[part] = by.map((v) => v * (1 - pose));
  for (const [part, by] of Object.entries(move)) moving[part] = by.map((v, i) => v + (moving[part]?.[i] ?? 0));

  const bend = folds ? mix(folds.from, folds.rest, pose) * 1.5 : 0, panels = (folds?.at.length ?? 0) - 1;
  const unfold = ([x, y, z]) => {
    // Panels zigzag: every other one leans the other way. The last one can lift towards the reader (flap).
    const panel = folds.at[1] - folds.at[0], i = Math.max(0, Math.min(panels - 1, Math.ceil((y - folds.at[0]) / panel) - 1));
    const lean = i % 2 ? -1 : 1, angle = i === panels - 1 ? bend - flap * pose : bend, along = y - folds.at[i];
    const creaseY = (i - panels / 2) * panel * Math.cos(bend), creaseZ = ((i % 2) - 0.5) * panel * Math.sin(bend);
    return [x, creaseY + along * Math.cos(angle) - lean * z * Math.sin(angle), creaseZ + lean * along * Math.sin(angle) + z * Math.cos(angle)];
  };
  return (point, part) => {
    let [x, y, z] = folds ? unfold(point) : point;
    const t = turning[part];
    if (t) {
      const [ox, oy, oz] = t.at, dx = x - ox, dy = y - oy, dz = z - oz;
      if (t.axis === 'y') { x = ox + dx * t.cos - dz * t.sin; z = oz + dx * t.sin + dz * t.cos; }
      else { x = ox + dx * t.cos - dy * t.sin; y = oy + dx * t.sin + dy * t.cos; }
    }
    const m = moving[part];
    return m ? [x + m[0], y + m[1], z + m[2]] : [x, y, z];
  };
}

/** Where each part comes from when the object assembles: outwards from the middle, towards the reader. */
const scattered = new WeakMap();
function scatter(model) {
  if (scattered.has(model)) return scattered.get(model);
  const sums = new Map();
  for (const { part, points } of model.lines) {
    const s = sums.get(part) ?? [0, 0, 0, 0];
    for (const [x, y, z] of points) { s[0] += x; s[1] += y; s[2] += z; s[3]++; }
    sums.set(part, s);
  }
  const out = {};
  [...sums].forEach(([part, [x, y, z, n]], i) => {
    const angle = i * 2.4;
    out[part] = { by: [(x / n) * 0.55 + Math.cos(angle) * 16, (y / n) * 0.4 + Math.sin(angle) * 10, (z / n) * 1.5 + 34 + (i % 3) * 22], late: i / Math.max(1, sums.size - 1) };
  });
  scattered.set(model, out);
  return out;
}

/**
 * A soft light passes along the glowing lines once every 9 seconds, one line after the other, and then rests.
 * Returns where its head is on line k of n (0..1), or null. Only depends on the time, so the twins share it.
 */
function passing(time, k, n) {
  const pass = (time % 9) / 3.8;
  if (pass > 1) return null;
  const head = pass * 2 - (n > 1 ? (k / (n - 1)) * 0.75 : 0.375);
  return head > 0 && head < 1.25 ? head : null;
}

const fit = (model, { width, height, scale }) => scale ?? Math.min(width / (2.3 * model.radius), height / model.height);

/** Where a model point (for example `model.anchors.out`) stands on the canvas when the object is at rest. */
export function locate(model, point, options) {
  const { width, height, rx, ry } = options;
  return camera({ x: width / 2, y: height / 2, scale: fit(model, options), rx, ry })(mechanics(model, options)(point, model.lines[0].part)).slice(0, 2);
}

/**
 * Draws one object.
 *
 * width, height, dpr   the canvas, in CSS pixels, and its pixel ratio. The object is centred and fits.
 * colors               { edge, mesh, detail, light }
 * rx, ry               turn in radians. Give the board and the door opposite ry
 * presence             0 away, 1 there. In between, the lines draw themselves and the parts fly together
 * side                 +1 it comes from or leaves at the bottom of the window, -1 at the top
 * time, idle           seconds, and how strong the idle life is (0 for paused or reduced motion): the passing light,
 *                      the bill's lowest fold, the book's loose pages, the dashes on the sheet. Float and sway of the
 *                      whole object are not in here: move the canvas and change ry
 * pose                 0..1 folded to open, shut to ajar, loose to settled
 * turn, move           extra turn of a turning part (radians), extra shift of a part [x, y, z]
 * lit                  { part: 0..1 } brightness of single parts
 * widths, alphas       per group; dots = radius of the corner dots; glow = { size, strength }
 * fade                 0..1 how much the far side dims
 */
export function draw(ctx, model, options) {
  const { width, height, dpr = 1, colors, rx = 0, ry = 0, presence = 1, side = 1, time = 0, idle = 0, lit = {}, glow, dots = 0, fade = 0.66 } = options;
  const widths = { ...WIDTHS, ...options.widths }, alphas = { ...ALPHAS, ...options.alphas };
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (presence <= 0) { ctx.restore(); return; }

  const away = 1 - clamp(presence) ** model.pace, scale = fit(model, options);
  const own = model.idle?.((speed, shift = 0) => Math.sin(time * speed - shift) * idle) ?? {};
  const turn = { ...own.turn }, move = { ...own.move, ...options.move };
  for (const [name, angle] of Object.entries(options.turn ?? {})) turn[name] = (turn[name] ?? 0) + angle;
  const project = camera({ x: width / 2, y: height / 2, scale, rx, ry: ry + away * 0.5 * model.mirror });
  const shape = mechanics(model, { pose: options.pose, turn, move, flap: idle ? own.flap : 0 }), parts = away ? scatter(model) : null;
  const flight = {};
  if (parts) for (const [part, { by, late }] of Object.entries(parts)) { const t = smooth(clamp(away * 1.5 - late * 0.5)); flight[part] = [by[0] * model.mirror, by[1] + side * 26, by[2]].map((v) => v * t * model.flight); }
  const place = (point, part) => {
    const [x, y, z] = shape(point, part), f = flight[part];
    return project(f ? [x + f[0], y + f[1], z + f[2]] : [x, y, z]);
  };

  const drawn = model.lines.map((line) => { const points = line.points.map((p) => place(p, line.part)); return { line, points, depth: points.reduce((s, p) => s + p[2], 0) / points.length }; });
  const depths = drawn.map((d) => d.depth), far = Math.min(...depths), range = Math.max(...depths) - far || 1;
  const count = {}, nth = {}, seen = new Set();
  for (const { line } of drawn) count[line.group] = (count[line.group] ?? 0) + 1;

  ctx.lineCap = ctx.lineJoin = 'round';
  for (const { line, points: corners, depth } of drawn) {
    const { group, part, round, weak = 1, march } = line, k = nth[group] = (nth[group] ?? 0) + 1;
    // Structure first, then the grid, the marks and the light; inside a group one line after the other.
    const wait = GROUPS.indexOf(group) * 0.13 + ((k - 1) / count[group]) * 0.25;
    const shown = away ? smooth(clamp((1 - away - wait) / 0.62)) : 1;
    if (!shown) continue;
    const points = round && corners.length > 2 ? rounded(corners) : corners, bright = lit[part] ?? 1;
    // The first bits of a line stay faint, so an object that is far from complete does not look like scraps.
    const alpha = alphas[group] * (1 - fade * (1 - clamp(((depth - far) / range) * 1.15))) * (0.25 + 0.75 * bright) * weak * smooth(clamp(shown * 2.2));
    ctx.strokeStyle = colors[group];
    if (march) {
      const [on, off] = march, start = ((time * idle * 0.045) % (on + off)) - on;
      ctx.lineWidth = widths[group];
      for (let s = start; s < shown; s += on + off) if (piece(ctx, points, s, Math.min(shown, s + on))) { if (glow) strokeHalo(ctx, alpha * bright, widths[group], glow); ctx.globalAlpha = alpha; ctx.lineWidth = widths[group]; ctx.stroke(); }
      continue;
    }
    if (!piece(ctx, points, side < 0 ? 1 - shown : 0, side < 0 ? 1 : shown)) continue;
    if (glow && group === 'light') strokeHalo(ctx, alpha * bright, widths.light, glow);
    ctx.globalAlpha = alpha; ctx.lineWidth = widths[group]; ctx.stroke();

    if (idle && shown === 1 && group === 'light') {
      const head = passing(time, k - 1, count.light);
      if (head !== null && piece(ctx, points, head - 0.25, head)) {
        ctx.strokeStyle = colors.light;
        if (glow) strokeHalo(ctx, idle * bright * 1.6, widths.light, glow);
        ctx.globalAlpha = idle * bright; ctx.lineWidth = widths.light * 1.6; ctx.stroke();
      }
    }
    if (dots && group === 'edge' && !round && shown === 1) {
      ctx.fillStyle = colors.edge; ctx.globalAlpha = alpha;
      for (const [x, y] of corners) {
        const key = `${Math.round(x)},${Math.round(y)}`;
        if (seen.has(key)) continue;
        seen.add(key); ctx.beginPath(); ctx.arc(x, y, dots, 0, 2 * Math.PI); ctx.fill();
      }
    }
  }
  ctx.restore();
}

/* ---------- the road ---------- */

/**
 * Builds a road from its centre line: evenly spaced points { x, y }, in pixels.
 *
 * width     px, across; taper [start, end] scales it along the way, for depth
 * tilt      1 = seen from straight above, lower = flatter
 * reach     how far the wireframe ground goes on each side, in road widths (0 = none); rows = its lines
 * dash      [on, off], in points
 *
 * Returns { points, left, right, dashes, rungs, contours, ribs, half, tilt }. Every item knows `at`, the index of
 * its centre point, so the road can be drawn as far as the reader has come. A point may carry `hidden`.
 */
export function ribbon(line, { width, tilt = 0.55, taper = [1, 1], reach = 2, rows = 4, dash = [5, 4] }) {
  const points = line.map(({ x, y }) => ({ x, y })), last = points.length - 1;
  const step = last ? Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y) : 6;
  const half = points.map((_, i) => (width / 2) * mix(taper[0], taper[1], i / Math.max(1, last)));
  const across = points.map((_, i) => {
    const a = points[Math.max(0, i - 3)], b = points[Math.min(last, i + 3)], dx = b.x - a.x, dy = (b.y - a.y) / tilt, d = Math.hypot(dx, dy) || 1;
    return { x: (-dy / d) * half[i], y: (dx / d) * half[i] * tilt };
  });
  const beside = (i, k) => ({ x: points[i].x + across[i].x * k, y: points[i].y + across[i].y * k });
  const road = { points, half, tilt, left: points.map((_, i) => beside(i, 1)), right: points.map((_, i) => beside(i, -1)), dashes: [], rungs: [], contours: [], ribs: [] };
  for (let i = 0; i < last; i += dash[0] + dash[1]) road.dashes.push({ at: i, points: points.slice(i, i + dash[0] + 1) });
  for (let i = 0; i <= last; i += 2) road.rungs.push({ at: i, points: [{ ...road.left[i] }, { ...road.right[i] }] });

  if (reach > 0) for (const side of [-1, 1]) {
    const bumps = (a, b) => Math.sin(a * 1.7 + b * 2.3 + 1) * 0.5 + Math.sin(a * 0.63 - b * 1.1 + 2.7) * 0.5;
    const lines = Array.from({ length: rows }, (_, r) => {
      const k = side * (1.5 + (r * (reach * 2 - 0.5)) / Math.max(1, rows - 1)), line = [];
      for (let i = 0; i <= last; i += 2) {
        const p = beside(i, k), a = Math.max(0, i - 2), b = Math.min(last, i + 2), p0 = beside(a, k), p1 = beside(b, k);
        // Inside a tight bend the ground would fold over itself: hide it there.
        const ux = points[b].x - points[a].x, uy = (points[b].y - points[a].y) / tilt, onward = (p1.x - p0.x) * ux + ((p1.y - p0.y) / tilt) * uy;
        line.push({ x: p.x, y: p.y - bumps((i * step) / 70, (r + 1) * 0.9 * side) * half[i] * 0.42 * Math.min(1, (r + 1) / 2), hidden: onward < (ux * ux + uy * uy) * 0.3 });
      }
      road.contours.push({ row: r, step: 2, points: line });
      return line;
    });
    for (let i = 0; i <= last; i += 6) {
      const rib = [];
      for (const line of lines) { if (line[i / 2].hidden) break; rib.push(line[i / 2]); }
      if (rib.length > 1) road.ribs.push({ at: i, points: rib });
    }
  }
  return road;
}

/** Call once with all pieces of a forked road: hides what lies inside another piece and closes the edges at forks. */
export function join(roads) {
  for (const road of roads) {
    const distance = (p, r) => { let best = Infinity; for (let i = 0; i < r.points.length; i += 2) best = Math.min(best, Math.hypot(p.x - r.points[i].x, (p.y - r.points[i].y) / r.tilt) / r.half[i]); return best; };
    const others = (p) => Math.min(...roads.map((r) => (r === road ? Infinity : distance(p, r))));
    for (const edge of [road.left, road.right]) { const inside = edge.map((p) => others(p) < 0.97); edge.forEach((p, i) => { p.hidden = inside[i]; }); }
    road.rungs = road.rungs.filter(({ points: [a, b] }) => others({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) >= 0.9);
    road.dashes = road.dashes.filter(({ points }) => others(points[0]) >= 0.8 && others(points.at(-1)) >= 0.8);
    for (const { points } of road.contours) for (const p of points) { const d = others(p); if (d < 1.35 || d < distance(p, road)) p.hidden = true; }
    road.ribs = road.ribs.filter(({ points }) => !points.some((p) => p.hidden));
  }
  // Where an edge stops at another road, carry it on to the edge it meets.
  const ends = [];
  for (const { left, right, half } of roads) for (const edge of [left, right]) edge.forEach((p, i) => {
    if (p.hidden) return;
    const onward = i === 0 || edge[i - 1].hidden ? -1 : i === edge.length - 1 || edge[i + 1].hidden ? 1 : 0;
    if (onward) ends.push({ edge, p, next: edge[i + onward], half: half[i] });
  });
  const pairs = [];
  ends.forEach((a, i) => ends.slice(i + 1).forEach((b) => { const gap = Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y); if (a.edge !== b.edge && gap < Math.max(a.half, b.half) * 1.7) pairs.push({ gap, a, b }); }));
  const met = new Set();
  for (const { gap, a, b } of pairs.sort((p, q) => p.gap - q.gap)) {
    if (met.has(a) || met.has(b)) continue;
    met.add(a); met.add(b);
    const [from, to] = a.next ? [a, b] : [b, a];
    if (gap > 0.5 && from.next) Object.assign(from.next, { x: to.p.x, y: to.p.y, hidden: false });
  }
  return roads;
}

/** Draws the part of a road between two shares of its length. Colours, widths and alphas: { edge, mesh, light, ground }. */
export function drawRoad(ctx, road, { from = 0, to = 1, colors, widths: w, alpha: a, glow }) {
  const widths = { edge: 1.6, mesh: 0.6, light: 2.6, ground: 0.6, ...w }, alpha = { edge: 0.95, mesh: 0.3, light: 1, ground: 0.26, ...a };
  const n = road.points.length, first = Math.max(0, Math.floor(from * n)), end = Math.min(n, Math.ceil(to * n));
  if (end - first < 2) return;
  const add = (points, start = 0, stop = points.length) => {
    let up = true;
    for (let i = start; i < stop; i++) { const p = points[i]; if (p.hidden) { up = true; continue; } if (up) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); up = false; }
  };
  const here = ({ at }) => at >= first && at < end;
  const pen = (kind, strength = 1) => { ctx.strokeStyle = colors[kind]; ctx.lineWidth = widths[kind]; ctx.globalAlpha = alpha[kind] * strength; ctx.beginPath(); };
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (alpha.ground) {
    const rows = road.contours.length / 2;
    for (const { row, step, points } of road.contours) { pen('ground', 1.25 - ((row + 1) / rows) * 0.8); add(points, Math.ceil(first / step), Math.min(points.length, Math.ceil(end / step))); ctx.stroke(); }
    pen('ground', 0.6); road.ribs.filter(here).forEach((r) => add(r.points)); ctx.stroke();
  }
  if (alpha.mesh) { pen('mesh'); road.rungs.filter(here).forEach((r) => add(r.points)); ctx.stroke(); }
  if (alpha.edge) { pen('edge'); add(road.left, first, end); add(road.right, first, end); ctx.stroke(); }
  if (alpha.light) { pen('light'); road.dashes.filter(here).forEach((d) => add(d.points)); if (glow) strokeHalo(ctx, alpha.light, widths.light, glow); ctx.lineWidth = widths.light; ctx.globalAlpha = alpha.light; ctx.stroke(); }
  ctx.restore();
}

/* ---------- the horizon ---------- */

/**
 * A straight road to the horizon, seen from standing height. The page's last picture.
 *
 * edges    0..1  how far from the reader towards the horizon the road has edges (what is decided); beyond, only dashes
 * lights   0..1  where the two travelling lights stand: 0 at the reader's feet, 1 on the horizon
 * dawn     0..1  first light: 0 none, about 0.25 a thin line, 0.6 wider, 1 soft light over the lower third
 * horizon  0..1  height of the horizon in the picture
 * colors   { edge, mesh, light, travel, dawn, haze }   haze is the faint colour above the line
 */
export function drawHorizon(ctx, { width, height, dpr = 1, edges = 0, lights = 0, dawn = 0.25, horizon = 0.46, colors, glow = { size: 12 } }) {
  const top = height * horizon, ground = height - top, middle = width / 2, half = Math.min(width * 0.34, ground * 1.15), near = 1, far = 26;
  // distance 1 is the foot of the picture; things shrink with distance
  const at = (distance, lane) => ({ x: middle + (lane * half) / distance, y: top + ground / distance });
  /** Equal steps for the eye, not for the ruler: a share of the way becomes a distance. */
  const distance = (share) => near * (far / near) ** clamp(share);
  const lightAt = (x, y, rx, ry, color, alpha) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  };
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = ctx.lineJoin = 'round';

  // First light: a faint haze above, then the light itself, low and wide.
  if (dawn > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, width, top); ctx.clip();
    lightAt(middle, top, width * 0.75, height * (0.1 + 0.42 * dawn), colors.haze, 0.35 + 0.4 * dawn);
    lightAt(middle, top, width * (0.3 + 0.36 * dawn), height * (0.02 + 0.3 * dawn * dawn), colors.dawn, 0.25 + 0.5 * dawn);
    ctx.restore();
    lightAt(middle, top, width * (0.28 + 0.3 * dawn), height * (0.012 + 0.16 * dawn * dawn), colors.dawn, 0.12 + 0.3 * dawn);
    ctx.globalAlpha = 0.45 + 0.55 * dawn; ctx.strokeStyle = colors.dawn; ctx.lineWidth = 1 + 1.6 * dawn;
    const line = ctx.createLinearGradient(0, 0, width, 0), reach = 0.5 - 0.2 * (1 - dawn);
    line.addColorStop(0, 'transparent'); line.addColorStop(0.5 - reach, 'transparent'); line.addColorStop(0.5, colors.dawn); line.addColorStop(0.5 + reach, 'transparent'); line.addColorStop(1, 'transparent');
    ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(width, top); ctx.stroke();
  }

  // The ground: lines across it, closer together towards the horizon.
  ctx.strokeStyle = colors.mesh; ctx.lineWidth = 0.7;
  for (let i = 1; i <= 11; i++) { const { y } = at(distance(i / 12), 0); ctx.globalAlpha = 0.26 * (1 - i / 15); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
  for (const lane of [2.4, 4.4, 7.5, 13]) for (const side of [-1, 1]) { const a = at(near, lane * side), b = at(far, lane * side); ctx.globalAlpha = 0.16; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }

  // The dashed line runs all the way; the edges only as far as things are decided.
  const strip = (lane, wide, from, to) => { const a = at(from, lane - wide), b = at(from, lane + wide), c = at(to, lane + wide), d = at(to, lane - wide); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); };
  const paint = (alpha, halo) => { ctx.strokeStyle = ctx.fillStyle = colors.light; if (halo) strokeHalo(ctx, alpha, 0, glow); ctx.globalAlpha = alpha; ctx.fill(); };
  for (let d = 0.8; d < far; d += 0.95) { strip(0, 0.022, Math.max(near, d), Math.max(near, d + 0.5)); paint(1 - 0.5 * (d / far), d < 6); }
  if (edges > 0) for (const side of [-1, 1]) {
    strip(side, 0.016, near, distance(edges));
    ctx.fillStyle = colors.edge; ctx.strokeStyle = colors.edge; strokeHalo(ctx, 0.5, 0, glow); ctx.globalAlpha = 0.95; ctx.fill();
  }

  // The two travellers, side by side.
  if (lights !== null) for (const side of [-1, 1]) {
    const d = distance(0.08 + 0.92 * lights), p = at(d, side * 0.42), size = Math.max(2.2, (half * 0.045) / d);
    lightAt(p.x, p.y, size * 9, size * 6, colors.travel, 0.4);
    ctx.globalAlpha = 1; ctx.fillStyle = colors.travel; ctx.beginPath(); ctx.arc(p.x, p.y, size, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.restore();
}
