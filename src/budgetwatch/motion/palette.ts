/** Colours for canvases. They live in tokens.css, like every other colour on the page. */
const NAMES = {
  night: '--bw-night', indigo: '--bw-indigo', violet: '--bw-violet', glow: '--bw-glow', dawn: '--bw-dawn', haze: '--bw-haze',
  icy: '--bw-icy', light: '--bw-ink-strong', mesh: '--bw-mesh', detail: '--bw-detail', dim: '--bw-line-dim', ground: '--bw-line-ground',
  road: '--bw-road', money: '--bw-money', moneyHot: '--bw-money-hot', lamp: '--bw-lamp', concern: '--bw-concern', mark: '--bw-mark', core: '--bw-mark-core', speck: '--bw-speck',
} as const;

export type Palette = Record<keyof typeof NAMES, string>;

export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(Object.entries(NAMES).map(([name, token]) => {
    const value = style.getPropertyValue(token).trim();
    if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`budgetwatch: ${token} must be a colour like #1a2b3c`);
    return [name, value];
  })) as Palette;
}

export function channels(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

export const withAlpha = (hex: string, alpha: number) => hex + Math.round(alpha * 255).toString(16).padStart(2, '0');
