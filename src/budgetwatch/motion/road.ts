import { MODELS, type ModelId } from '../art/models';
import { cutRoad, drawHandedOn, drawLaid, handOn, type HandedOn, type RoadPiece } from '../art/sides';
import { drawRoad, join, locate, ribbon, type Ribbon } from '../art/wire';
import { isWide, type Loop } from './loop';
import { viewOf } from './objects';
import { withAlpha, type Palette } from './palette';
import { buildRoute, planRoute, STEP, type Box, type Kind, type Part, type Point, type Route, type Spot } from './route';

const TILE = 320;
const MARGIN = 110;
/** Where in the window the two lights are, from its top. */
const LEVEL = 0.55;
/** The road begins as dashes. Its edges are whole after this share of the window's width. */
const EDGES_BY = 0.34;

interface Lamp { x: number; y: number; lean: 1 | -1; s: number; height: number }
/** A strip of the picture, only as wide as the way is there. `from` and `to` say what has to be drawn again. */
interface Tile { context: CanvasRenderingContext2D; x: number; y: number; width: number; height: number; from: number; to: number }

function glowSprite(hex: string, stops: ReadonlyArray<[at: number, alpha: number]>): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, alpha] of stops) gradient.addColorStop(at, withAlpha(hex, alpha));
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return canvas;
}

function beamSprite(hex: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 220;
  canvas.height = 120;
  const context = canvas.getContext('2d')!;
  const gradient = context.createLinearGradient(0, 0, 220, 0);
  gradient.addColorStop(0, withAlpha(hex, 0.62));
  gradient.addColorStop(0.35, withAlpha(hex, 0.22));
  gradient.addColorStop(1, withAlpha(hex, 0));
  context.filter = 'blur(5px)';
  context.fillStyle = gradient;
  context.fill(new Path2D('M6 56L214 14V106L6 64Z'));
  return canvas;
}

/** Everything the way has to go round, measured from the figure's own corner. */
function measure(figure: HTMLElement, kind: Kind) {
  const origin = figure.getBoundingClientRect();
  const box = (stop: string): Box | undefined => {
    const rect = figure.querySelector(`[data-stop="${stop}"]`)?.getBoundingClientRect();
    return rect && { x: rect.left - origin.left, y: rect.top - origin.top, width: rect.width, height: rect.height };
  };
  /** Where the way touches the object at one of its ends. */
  const touching = (stop: 'start' | 'end', side: 'in' | 'out'): Point | undefined => {
    const element = figure.querySelector<HTMLElement>(`[data-stop="${stop}"] [data-object]`);
    if (!element) return undefined;
    const id = element.dataset.object as ModelId;
    const [rx, ry] = viewOf(id, stop === 'end');
    const [x, y] = locate(MODELS[id], MODELS[id].anchors[side], { width: element.offsetWidth, height: element.offsetHeight, rx, ry });
    const rect = element.getBoundingClientRect();
    return [rect.left - origin.left + x, rect.top - origin.top + y];
  };
  let from = kind === 'line' ? touching('start', 'out') : undefined;
  let to = touching('end', 'in');
  if (kind === 'lead-in') {
    const line = document.querySelector('[data-sign-here]')!.getBoundingClientRect();
    const y = line.top - origin.top + line.height / 2;
    from = [line.left - origin.left, y];
    to = [line.right - origin.left, y];
  }
  return {
    kind, width: figure.clientWidth, height: figure.clientHeight, wide: isWide(), from, to,
    start: box('start'), sides: box('sides'), end: box('end'),
  };
}

/**
 * Draws the ways: large dashes that lead from the line under the headline into the page, the plain dashed line of a hospital bill, and
 * the road of a project. Two lights travel each one, always side by side. Where they are depends on
 * the scroll position only, so scrolling back sends them back.
 *
 * It draws on tiles that lie in the page, so the picture scrolls with the words even when a phone is
 * busy, and only the tiles near the lights are drawn again.
 */
export function startWays({ now, each, onLayout, wake }: Loop, colours: Palette) {
  const headlight = glowSprite(colours.money, [[0, 0.95], [0.12, 0.5], [0.4, 0.13], [1, 0]]);
  const lampGlow = glowSprite(colours.lamp, [[0, 0.9], [0.12, 0.42], [0.45, 0.12], [1, 0]]);
  const beam = beamSprite(colours.money);
  const unlit = { edge: colours.dim, light: colours.dim, mesh: colours.dim, ground: colours.ground };

  for (const figure of document.querySelectorAll<HTMLElement>('[data-way]')) {
    const kind = figure.dataset.way as Kind;
    const dashed = kind !== 'road';
    const sides = figure.querySelector<HTMLElement>('[data-stop="sides"]');
    const steps = [...(sides?.querySelector('.bw-side.is-other')?.querySelectorAll<HTMLElement>('li') ?? [])];
    const tap = figure.querySelector<HTMLButtonElement>('.bw-way-tap');
    const holder = document.createElement('div');
    holder.className = 'bw-way-tiles';
    holder.setAttribute('aria-hidden', 'true');
    figure.prepend(holder);

    /** The two travelling lights: a glow, and the beam of a headlight. */
    const sprites = [0, 1].map(() => {
      const sprite = document.createElement('i');
      sprite.className = 'bw-way-light';
      for (const [picture, name, w, h] of [[beam, 'beam', 176, 84], [headlight, 'glow', 148, 148]] as const) {
        const copy = document.createElement('canvas');
        [copy.width, copy.height, copy.className] = [w * 1.5, h * 1.5, name];
        copy.getContext('2d')!.drawImage(picture, 0, 0, copy.width, copy.height);
        sprite.append(copy);
      }
      return sprite;
    });

    let route: Route;
    let ribbons: Ribbon[] = [];
    let joints: Array<[x: number, y: number, width: number, height: number]> = [];
    let lamps: Lamp[] = [];
    /** Side two: a line that is handed on twice, or a road whose pieces are put in one by one. */
    let handed: HandedOn | null = null;
    let pieces: RoadPiece[] = [];
    let seams: number[] = [];
    let placed = 0;
    /** The middle of each step, from the figure's top. */
    let levels: number[] = [];
    let tiles: Tile[] = [];
    let top = 0;
    let width = 0;
    /** How long the empty line under the headline is. The two lights wait at its end until the reader sets off. */
    let line = 0;
    /** The loop's middle, and how much scrolling the figure waits for when that is centred. */
    let centre = 0;
    let hold = 0;
    let planned = '';
    let head = -1;
    let pulse: number | null = null;
    let march = 0;
    /** Lays the road itself. That takes a phone a moment, so it waits until the reader comes near. */
    let layAhead: (() => void) | null = null;
    const layNow = () => {
      layAhead?.();
      layAhead = null;
    };

    const layout = () => {
      const room = measure(figure, kind);
      const frame = kind === 'lead-in' ? figure : figure.parentElement!;
      top = frame.getBoundingClientRect().top + window.scrollY;
      const plan = planRoute(room);
      const key = JSON.stringify([plan, room.height, now.height]);
      if (key === planned) return;
      planned = key;
      width = room.width;
      route = buildRoute(plan);
      line = kind === 'lead-in' ? room.to![0] - room.from![0] : 0;
      if (kind !== 'lead-in') {
        const [split, join] = [route.parts[1].spots[0].y, route.parts[3].spots[0].y];
        const fits = join - split < now.height * 0.96;
        centre = (split + join) / 2;
        frame.toggleAttribute('data-loose', !fits);
        frame.style.setProperty('--bw-hold-at', `${Math.round(now.height / 2 - centre)}px`);
        hold = frame.clientHeight - figure.offsetHeight;
      }
      joints = [];
      ribbons = [];
      lamps = [];
      handed = null;
      pieces = [];
      const second = route.parts.find((part) => part.name === 'right');
      if (second && steps.length === 3) {
        const origin = figure.getBoundingClientRect().top;
        levels = steps.map((step) => { const box = step.getBoundingClientRect(); return box.top - origin + box.height / 2; });
        const nearest = (y: number) => second.spots.reduce((best, spot, i) => (Math.abs(spot.y - y) < Math.abs(second.spots[best].y - y) ? i : best), 0);
        /** Where two steps are close together, their marks on the way still need room between them. */
        const apart = (a: number, b: number, least: number) => {
          const more = Math.max(0, Math.ceil((least / STEP - (b - a)) / 2));
          return [a - more, b + more];
        };
        if (kind === 'line') handed = handOn(second.spots, { desks: apart(nearest(levels[0]), nearest(levels[1]), room.wide ? 110 : 80), ...(room.wide ? { shift: 12, gap: 17, scale: 1 } : { shift: 9, gap: 12, scale: 0.75 }) });
        else seams = apart(nearest((levels[0] + levels[1]) / 2), nearest((levels[1] + levels[2]) / 2), room.wide ? 170 : 90);
      }
      const stops = [room.start, room.sides, room.end].filter((box) => box !== undefined);
      layAhead = kind === 'line' ? null : () => layRoad(plan.road, room.wide, stops);
      if (kind === 'lead-in') layNow();

      const ratio = Math.min(2, window.devicePixelRatio || 1, 2800 / width);
      const below = kind === 'lead-in' ? 60 : 0;
      holder.replaceChildren();
      tiles = [];
      for (let y = -MARGIN; y < room.height + below; y += TILE) {
        const height = Math.min(TILE, room.height + below - y);
        // How far the way and its ground reach in this strip.
        const across = [Infinity, -Infinity];
        const reach = kind === 'line' ? 40 : kind === 'lead-in' ? 130 : room.wide ? 230 : 70;
        for (const { spots } of route.parts) for (const spot of spots) if (spot.y > y - 90 && spot.y < y + height + 90) {
          across[0] = Math.min(across[0], spot.x - reach);
          across[1] = Math.max(across[1], spot.x + reach);
        }
        const x = Math.max(0, Math.floor(across[0]));
        const wide = Math.min(width, Math.ceil(across[1])) - x;
        if (!(wide > 0)) continue;
        const layer = () => {
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(wide * ratio);
          canvas.height = Math.round(height * ratio);
          Object.assign(canvas.style, { left: `${x}px`, top: `${y}px`, width: `${wide}px`, height: `${height}px` });
          holder.append(canvas);
          const context = canvas.getContext('2d')!;
          context.setTransform(ratio, 0, 0, ratio, -x * ratio, -y * ratio);
          return context;
        };
        // The large dashes move all the time; the ground beside them is drawn once, below them.
        if (kind === 'lead-in') drawRoad(layer(), ribbons[0], { colors: unlit, widths: { ground: 0.7 }, alpha: { edge: 0, mesh: 0, light: 0, ground: 0.42 } });
        tiles.push({ context: layer(), x, y, width: wide, height, from: y, to: y + height });
      }
      holder.append(...sprites);
      if (tap) tap.hidden = false;
    };

    function layRoad([thin, thick]: readonly [number, number], wide: boolean, boxes: Box[]) {
      const share = (s: number) => (thin + (thick - thin) * (s / route.length)) / thick;
      ribbons = join(route.parts.map(({ spots, from, to }) => ribbon(spots, {
        width: thick, tilt: 0.62, taper: [share(from), share(to)], reach: wide ? 1.9 : 1.1, dash: wide ? [4, 4] : [3, 3],
      })));
      const second = ribbons[route.parts.findIndex((part) => part.name === 'right')];
      if (second && seams.length) pieces = cutRoad(second, { seams });

      // The pieces overlap where they meet, so no seam shows.
      ribbons.forEach(({ half }, i) => {
        const { name, spots } = route.parts[i];
        const seams: Array<[Spot, number]> = name === 'trunk' ? [] : [[spots[0], half[0] - 2]];
        if (name === 'left' || name === 'right') seams.push([spots[spots.length - 1], half[half.length - 1] - 2]);
        for (const [{ x, y }, h] of seams) joints.push([x - h, y - 15, h * 2, 30]);
      });

      // The wireframe ground stays away from words.
      const origin = figure.getBoundingClientRect();
      const words = [...figure.parentElement!.querySelectorAll('.bw-stop-label, .bw-headline, .bw-s1-text')].map((label) => label.getBoundingClientRect());
      const onWords = ({ x, y }: { x: number; y: number }) => words.some((r) =>
        x + origin.left > r.left - 10 && x + origin.left < r.right + 10 && y + origin.top > r.top - 8 && y + origin.top < r.bottom + 8);
      for (const road of ribbons) {
        for (const { points } of road.contours) for (const point of points) if (onWords(point)) point.hidden = true;
        road.ribs = road.ribs.filter(({ points }) => !points.some(onWords));
      }

      // Lamps stand in pairs, the same on both branches. A pair that would stand on words is left out whole.
      const gap = wide ? 185 : 140;
      const height = wide ? 58 : 38;
      const clear = ({ x, y }: Lamp) => !boxes.some((b) => x > b.x - 14 && x < b.x + b.width + 14 && y > b.y - 6 && y - height < b.y + b.height + 6);
      const pairAt = (part: Part, index: number): Lamp[] => {
        const { left, half } = ribbons[route.parts.indexOf(part)];
        const { x, y, s } = part.spots[index];
        const [dx, dy] = [left[index].x - x, left[index].y - y];
        const out = (half[index] + (wide ? 16 : 9)) / half[index];
        return ([1, -1] as const).map((k): Lamp => ({ x: x + dx * out * k, y: y + dy * out * k, lean: dx * k > 0 ? -1 : 1, s, height })).filter(clear);
      };
      const twin = route.parts.find((part) => part.name === 'right');
      for (const part of dashed ? [] : route.parts) {
        if (part === twin) continue;
        for (let s = gap * 0.7; s < part.to - part.from - gap * 0.4; s += gap) {
          if (part.name === 'trunk' && s < width * EDGES_BY) continue;
          const index = Math.round(s / STEP);
          const pair = pairAt(part, index);
          const other = part.name === 'left' && twin ? pairAt(twin, index) : null;
          if (other ? pair.length === other.length : pair.length === 2) lamps.push(...pair, ...(other ?? []));
        }
      }
      lamps = lamps.filter(({ x }) => x > 4 && x < width - 4).sort((a, b) => a.y - b.y);
    }

    /** One pair on the shared way, one light on each branch after the split. */
    const lights = (): Spot[] => ([-1, 1] as const).map((side) => {
      const last = route.parts[route.parts.length - 1];
      const part = route.parts.find((p) => p.name !== (side < 0 ? 'right' : 'left') && head >= p.from && head <= p.to) ?? last;
      const spot = route.at(part, head);
      let apart = part.name === 'left' || part.name === 'right' ? 0 : 0.5;
      if (route.split !== undefined && route.join !== undefined) apart *= Math.max(0, Math.min(1, Math.max(route.split - head, head - route.join) / 70));
      const road = ribbons[route.parts.indexOf(part)];
      const index = Math.min(part.spots.length - 1, Math.max(0, Math.round((head - part.from) / STEP)));
      const centre = part.spots[index];
      // On a dashed line they go to the left and right of it.
      const beside = isWide() ? 30 : 20;
      const [dx, dy] = road ? [road.left[index].x - centre.x, road.left[index].y - centre.y] : [-spot.ty * beside, spot.tx * beside * 0.7];
      const on = part.name === 'right' && handed ? handed.points[index] : spot;
      return { ...spot, x: on.x - dx * apart * side, y: on.y - dy * apart * side };
    });

    const lampOn = ({ s }: Lamp) => Math.max(0, Math.min(1, (head - s + 30) / 60));

    function drawTile(tile: Tile) {
      const { context: g, x } = tile;
      const [top, foot] = [Math.max(tile.y, Math.floor(tile.from)), Math.min(tile.y + tile.height, Math.ceil(tile.to))];
      [tile.from, tile.to] = [Infinity, -Infinity];
      if (foot <= top) return;
      const [from, to] = [top - 90, foot + 90];
      g.save();
      g.beginPath();
      g.rect(x, top, tile.width, foot - top);
      g.clip();
      g.clearRect(x, top, tile.width, foot - top);
      g.lineJoin = 'round';
      if (dashed) drawDashes(g, from, to, march);
      else drawSurface(g, from, to);
      if (pulse !== null) drawPulse(g, pulse, from, to);
      g.restore();
    }

    function drawDashes(g: CanvasRenderingContext2D, from: number, to: number, shift: number) {
      const wide = isWide();
      const [on, off, thick] = kind === 'line' ? (wide ? [17, 19, 4] : [12, 13, 3]) : wide ? [32, 26, 7] : [20, 17, 4.5];
      g.lineCap = 'round';
      g.setLineDash([on, off]);
      for (const { name, spots, from: begins } of route.parts) {
        if (name === 'right' && handed) {
          const near = spots.flatMap(({ y }, i) => (y > from && y < to ? [i] : []));
          if (!near.length) continue;
          const [first, last, here] = [near[0], near[near.length - 1], Math.round((head - begins) / STEP)];
          const look = { width: thick, night: colours.night };
          g.setLineDash([]);
          if (here < last) drawHandedOn(g, handed, { ...look, from: Math.max(first, here), to: last, color: colours.dim, glow: false });
          if (here > first) drawHandedOn(g, handed, { ...look, from: first, to: Math.min(last, here), color: colours.concern, glow: false });
          g.setLineDash([on, off]);
          continue;
        }
        for (const lit of [false, true]) {
          const piece = spots.filter((spot) => spot.y > from && spot.y < to && (lit ? spot.s <= head : spot.s >= head - STEP));
          if (piece.length < 2) continue;
          g.beginPath();
          piece.forEach(({ x, y }, i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.lineDashOffset = piece[0].s - shift;
          g.strokeStyle = lit ? colours.icy : colours.dim;
          if (lit) {
            for (const [wider, alpha] of [[4.5, 0.07], [3, 0.1], [1.9, 0.16]]) {
              g.globalAlpha = alpha;
              g.lineWidth = thick * wider;
              g.stroke();
            }
          }
          g.globalAlpha = 1;
          g.lineWidth = thick;
          g.stroke();
        }
      }
      g.setLineDash([]);
    }

    /** One dash and one gap of the road's centre line, in pixels, and how far the large dashes go. */
    const dashUnit = () => (isWide() ? 8 : 6) * STEP;
    const firstDashes = () => Math.ceil((width * EDGES_BY * 1.2) / dashUnit()) * dashUnit();

    /** The large dashes at the start of the road. One by one they shrink into its centre line. */
    function drawFirstDashes(g: CanvasRenderingContext2D) {
      const [large, small] = isWide() ? [7, 2.4] : [4.5, 1.9];
      const until = firstDashes();
      g.lineCap = 'round';
      for (let s = 0; s < until; s += dashUnit()) {
        const lit = s < head;
        const thick = large + (small - large) * (s / until);
        g.strokeStyle = lit ? colours.icy : colours.dim;
        g.beginPath();
        route.parts[0].spots.filter((spot) => spot.s >= s && spot.s <= s + dashUnit() / 2).forEach(({ x, y }, i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        for (const [wider, alpha] of lit ? [[3, 0.12], [1.9, 0.16], [1, 1]] : [[1, 1]]) {
          g.globalAlpha = alpha;
          g.lineWidth = thick * wider;
          g.stroke();
        }
      }
      g.globalAlpha = 1;
    }

    /** Takes away what is drawn so far, more and more from one point to the other. */
    function fadeOut(g: CanvasRenderingContext2D, [x0, y0, x1, y1]: number[], box: readonly [number, number, number, number]) {
      const fade = g.createLinearGradient(x0, y0, x1, y1);
      fade.addColorStop(0, withAlpha(colours.night, 0));
      fade.addColorStop(0.8, colours.night);
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = fade;
      g.fillRect(...box);
      g.globalCompositeOperation = 'source-over';
    }

    function drawSurface(g: CanvasRenderingContext2D, from: number, to: number) {
      const wide = isWide();
      const spans = route.parts.map(({ spots }) => {
        const shown = spots.flatMap(({ y }, i) => (y > from && y < to ? [i] : []));
        return shown.length ? [Math.max(0, shown[0] - 6) / spots.length, Math.min(spots.length, shown[shown.length - 1] + 7) / spots.length] : null;
      });
      const widths = { edge: wide ? 1.8 : 1.5, light: wide ? 2.4 : 1.9, ground: 0.7, mesh: 0.6 };
      const passed = { edge: colours.icy, light: colours.light, mesh: colours.icy, ground: colours.mesh };
      const pass = (alpha: typeof widths, begin = 0) => route.parts.forEach((part, i) => {
        const shown = spans[i];
        // The second side's road is put in piece by piece, below. Its ground is there from the start.
        if (!shown || (part.name === 'right' && pieces.length && !alpha.ground)) return;
        const span = [i ? shown[0] : Math.max(shown[0], begin / part.to), shown[1]];
        if (span[0] >= span[1]) return;
        const done = Math.max(0, Math.min(1, (head - part.from) / (part.to - part.from)));
        if (done < span[1]) drawRoad(g, ribbons[i], { from: Math.max(span[0], done), to: span[1], colors: unlit, widths, alpha });
        if (done > span[0]) drawRoad(g, ribbons[i], { from: span[0], to: Math.min(span[1], done), colors: passed, widths, alpha });
      });
      pass({ edge: 0, light: 0, mesh: 0, ground: 0.42 });
      const surface = new Path2D();
      ribbons.forEach(({ left, right }, i) => {
        const shown = spans[i];
        if (!shown) return;
        const [first, last] = [Math.floor(shown[0] * left.length), Math.ceil(shown[1] * left.length)];
        [...left.slice(first, last), ...right.slice(first, last).reverse()].forEach(({ x, y }, j) => (j ? surface.lineTo(x, y) : surface.moveTo(x, y)));
        surface.closePath();
      });
      for (const box of joints) if (box[1] < to && box[1] + box[3] > from) surface.rect(...box);
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = colours.night;
      g.fill(surface);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = withAlpha(colours.road, 0.82);
      g.fill(surface);

      for (const lamp of lamps) {
        const on = lampOn(lamp);
        if (!on || lamp.y < from || lamp.y - lamp.height > to) continue;
        const r = lamp.height * 1.9;
        g.globalAlpha = on * 0.85;
        g.drawImage(lampGlow, lamp.x + lamp.lean * 7 - r, lamp.y - lamp.height - r, r * 2, r * 2);
        g.globalAlpha = on * 0.4;
        g.drawImage(lampGlow, lamp.x + lamp.lean * 12 - r, lamp.y - r * 0.42, r * 2, r * 0.84);
      }
      g.globalAlpha = 1;
      pass({ edge: 1, light: 0, mesh: 0.18, ground: 0 });
      pass({ edge: 0, light: 1, mesh: 0, ground: 0 }, firstDashes());
      const second = route.parts.findIndex((part) => part.name === 'right');
      if (pieces.length && spans[second]) {
        const here = (head - route.parts[second].from) / STEP;
        const alpha = { edge: 1, light: 1, mesh: 0.18, ground: 0 };
        pieces.forEach((piece, i) => {
          const colour = here > piece.from ? colours.concern : colours.dim;
          drawLaid(g, ribbons[second], [piece], { placed: Math.max(0, Math.min(1, placed - i)), colors: { edge: colour, light: colour, mesh: colour }, widths, alpha });
        });
      }

      if (kind === 'road') {
        // Where it comes in it is only dashes: its edges and ground draw on from there.
        const begins = width * (1 - EDGES_BY);
        const low = Math.max(...route.parts[0].spots.filter(({ s }) => s < width * 0.5).map(({ y }) => y)) + 90;
        if (from < low) {
          const box = [begins, -MARGIN, width - begins, low + MARGIN] as const;
          fadeOut(g, [begins, 0, width, 0], box);
          drawFirstDashes(g);
        }
        // It ends in the book, not over it.
        const { x, y } = route.parts[route.parts.length - 1].spots.at(-1)!;
        fadeOut(g, [0, y - 46, 0, y + 6], [x - 120, y - 46, 240, 80]);
      }

      g.lineCap = 'round';
      g.lineWidth = 1.4;
      for (const lamp of lamps) {
        const { x, y, lean, height } = lamp;
        if (y < from || y - height > to) continue;
        const on = lampOn(lamp);
        g.strokeStyle = on > 0.5 ? colours.icy : colours.dim;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y - height * 0.86);
        g.quadraticCurveTo(x, y - height, x + lean * height * 0.2, y - height);
        g.lineTo(x + lean * height * 0.3, y - height * 0.98);
        g.moveTo(x - 4, y);
        g.lineTo(x + 4, y);
        g.stroke();
        g.globalAlpha = on;
        g.fillStyle = colours.light;
        g.beginPath();
        g.arc(x + lean * height * 0.25, y - height * 0.95, 2.4, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      }
    }

    function drawPulse(g: CanvasRenderingContext2D, at: number, from: number, to: number) {
      g.lineCap = 'butt';
      g.strokeStyle = colours.light;
      route.parts.forEach(({ spots }, i) => {
        for (let j = 0; j < spots.length - 2; j++) {
          const spot = spots[j];
          const behind = at - spot.s;
          if (behind < 0 || behind > 260 || spot.y < from || spot.y > to) continue;
          const half = ribbons[i]?.half[j] ?? 18;
          g.globalAlpha = (1 - behind / 260) ** 1.6;
          g.lineWidth = half * 0.26 * (1 - behind / 520);
          g.beginPath();
          g.moveTo(spot.x, spot.y);
          g.lineTo(spots[j + 1].x + spots[j + 1].tx * 0.4, spots[j + 1].y + spots[j + 1].ty * 0.4);
          g.stroke();
          if (j % 6) continue;
          g.globalAlpha *= 0.3;
          g.drawImage(lampGlow, spot.x - half * 1.6, spot.y - half * 1.6, half * 3.2, half * 3.2);
        }
      });
      g.globalAlpha = 1;
    }

    /** Moves the two lights. Their pictures are drawn once; only their place changes. */
    function placeLights() {
      const size = isWide() ? 1 : 0.72;
      const here = head <= 0 ? 0 : kind === 'lead-in' ? 1 : Math.max(0, Math.min(1, (route.length - head) / 60));
      // They become headlights where the dashes become a road.
      const beams = dashed ? 0 : Math.max(0, Math.min(1, head / (width * EDGES_BY)));
      lights().forEach(({ x, y, tx, ty }, i) => {
        const sprite = sprites[i];
        sprite.style.opacity = here.toFixed(2);
        if (!here) return;
        sprite.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${Math.atan2(ty, tx).toFixed(3)}rad) scale(${size})`;
        sprite.style.setProperty('--beam', beams.toFixed(2));
      });
    }

    /** Marks the tiles that show the way between two distances. */
    const touch = (from: number, to: number, reach: number) => {
      let low = Infinity;
      let high = -Infinity;
      for (const { spots } of route.parts) for (const { s, y } of spots) if (s >= from && s <= to) { low = Math.min(low, y); high = Math.max(high, y); }
      for (const tile of tiles) {
        tile.from = Math.min(tile.from, low - reach);
        tile.to = Math.max(tile.to, high + reach);
      }
    };

    /** How far the figure has waited, 0 to `hold`. */
    const held = () => Math.max(0, Math.min(hold, now.y - top - (centre - now.height / 2)));
    /**
     * How far down the figure the lights are. While it waits they go on round the loop, and after it
     * they fall back to their place in the window.
     */
    const level = () => {
      const passed = now.y - top;
      const after = Math.max(0, passed - (centre - now.height / 2) - hold);
      return passed - held() + now.height * LEVEL + held() * Math.max(0, 1 - after / (hold * 3 || 1));
    };

    onLayout(layout);
    let waited = 0;
    each((seconds) => {
      const target = now.still ? route.length : line ? Math.min(route.reach(level()), line + now.y * 4) : route.reach(level());
      const before = head;
      if (head < 0) head = line && now.y < now.height ? 0 : target;
      // The first line is drawn at the pace of a pen.
      const pace = line && head < line * 0.98 && now.y < 4 ? 2.4 : 11;
      head = now.still ? target : head + (target - head) * (1 - Math.exp(-seconds * pace));
      if (Math.abs(target - head) < 0.4) head = target;
      if (head !== before) {
        // The lamps light up a little before the lights are there.
        touch(Math.min(before, head) - 40, Math.max(before, head) + 40, lamps.length ? (isWide() ? 170 : 110) : 24);
        placeLights();
      }

      if (pulse !== null) {
        touch(pulse - 300, pulse + 40, 50);
        pulse += seconds * Math.max(900, route.length * 0.55);
        if (pulse > route.length + 260) pulse = null;
      }

      // The step beside the lights is lit on both sides. In the still picture all of them are.
      if (sides && levels.length && !now.still) {
        const { from, to } = route.parts[1];
        const y = head > from && head < to ? route.at(route.parts[1], head).y : null;
        const reach = isWide() ? 60 : 90;
        const step = y === null || y < levels[0] - reach || y > levels[2] + reach ? 0 : levels.reduce((best, level, i) => (Math.abs(level - y) < Math.abs(levels[best] - y) ? i : best), 0) + 1;
        if (step) sides.dataset.at = String(step);
        else delete sides.dataset.at;
      }

      // Each piece slides in just before the lights need it.
      if (pieces.length) {
        const second = route.parts[2];
        const along = (head - second.from) / (second.to - second.from);
        const next = now.still ? pieces.length : pieces.reduce((sum, piece) => sum + Math.max(0, Math.min(1, (along - piece.from / second.spots.length + 0.27) / 0.2)), 0);
        if (Math.abs(next - placed) > 0.001) {
          const moving = pieces[Math.min(pieces.length - 1, Math.floor(Math.min(next, placed)))];
          placed = next;
          touch(second.from + moving.from * STEP, second.from + moving.to * STEP, isWide() ? 150 : 90);
        }
      }
      if (kind !== 'lead-in') figure.toggleAttribute('data-arrived', head >= route.length - 30);

      const near = (tile: Tile, reach: number) => {
        const y = top + held() + tile.y - now.y;
        return y < now.height * (1 + reach) && y + tile.height > -now.height * reach;
      };
      waited += seconds;
      if (waited > 1 / 32 / now.detail ** 2) {
        // The dashes move slowly along the way, both branches at one speed.
        if (dashed && !now.paused && !now.scrolling) {
          march += waited * 16;
          for (const tile of tiles) if (near(tile, 0)) [tile.from, tile.to] = [tile.y, tile.y + tile.height];
        }
        waited = 0;
      }
      if (layAhead && top - now.y < now.height * 3 && top + figure.offsetHeight > now.y - now.height) layNow();
      if (!layAhead) for (const tile of tiles) if (tile.to > tile.from && near(tile, 0.6)) drawTile(tile);
      return head !== target || pulse !== null;
    });

    tap?.addEventListener('click', (event) => {
      if (now.paused) return;
      const corner = figure.getBoundingClientRect();
      const [x, y] = [event.clientX - corner.left, event.clientY - corner.top];
      let nearest = Infinity;
      pulse = 0;
      // From the keyboard there is no place, so the light starts at the beginning.
      if (event.detail) {
        for (const spot of route.parts.flatMap((part) => part.spots)) {
          const distance = (spot.x - x) ** 2 + (spot.y - y) ** 2;
          if (distance < nearest) { nearest = distance; pulse = spot.s; }
        }
      }
      wake();
    });
  }
}
