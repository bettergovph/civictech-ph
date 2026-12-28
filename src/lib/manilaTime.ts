/** The newsroom works in Philippine time (UTC+8, no daylight saving), wherever the editor's device is. */
const OFFSET_MS = 8 * 60 * 60 * 1000;

/** Database times are UTC, written as "YYYY-MM-DD HH:MM:SS". */
function parseUtc(value: string): Date | null {
  const date = new Date(/T/.test(value) ? value : `${value.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Shifted so the UTC fields read as Philippine time, e.g. "2027-01-05T07:00". */
function manilaIso(date: Date): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString();
}

/** The Philippine calendar date of a database time. Plain dates pass through. */
export function toManilaDate(value: string): string {
  const date = value.length > 10 ? parseUtc(value) : null;
  return date ? manilaIso(date).slice(0, 10) : value.slice(0, 10);
}

/** Database time or Date to the value of an `<input type="datetime-local">`. */
export function toManilaInput(value: string | Date): string {
  const date = typeof value === 'string' ? parseUtc(value) : value;
  return date ? manilaIso(date).slice(0, 16) : '';
}

/** The value of an `<input type="datetime-local">` to an ISO time with the Philippine offset. */
export function fromManilaInput(value: string): string {
  return value ? `${value.slice(0, 16)}:00+08:00` : '';
}

export function formatManilaTime(value: string, lang: string): string {
  const date = parseUtc(value);
  if (!date) return '';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-PH' : 'fil-PH', {
    timeZone: 'Asia/Manila',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
