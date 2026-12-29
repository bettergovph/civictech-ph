export function drawLand(context: CanvasRenderingContext2D, options: {
  width: number;
  height: number;
  dpr?: number;
  out?: number;
  calm?: { x: number; y: number; width: number; height: number };
  colors: { path: string; road: string; land: string; night: string };
}): void;
