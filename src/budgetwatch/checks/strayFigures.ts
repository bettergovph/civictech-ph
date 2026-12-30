/**
 * Numbers that may be typed by hand on /budgetwatch: dates, years, "4Ps", "2 tales", "#1", document references, and
 * the size of the letter's PDF, and one approved sentence that names no amount. Everything else must come from facts.generated.ts through <Fact>.
 */
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
const LIST = '\\d+(?:\\.\\d+)?(?:(?:, | and |, and |–)\\d+(?:\\.\\d+)?)*';
const ALLOWED = [
  new RegExp(`\\b\\d{1,2} ${MONTH}(?: 20\\d{2})?\\b`, 'g'),
  /\b2 tales of injustice\b/g,
  /#[12](?=, as the groups tell it)/g,
  /\b4Ps\b/g,
  /\bPSA OpenSTAT table \d{4}[A-Z\d]{7}\b/g,
  new RegExp(`\\b(?:pages?|sections?|Tables?|Annex(?:es)?) ${LIST}\\b`, 'g'),
  new RegExp(`\\b(?:Republic Acts|memoranda) ${LIST}\\b`, 'g'),
  /\bAdministrative Order \d{4}-\d{4}\b/g,
  /\(Region \d\)/g,
  /\btable \d{4}[A-Z\d]{7}\b/g,
  /\b\d+(?:\.\d+)? [KM]B\b/g,
  // One phrase of a photo's caption: a year long before the budgets on this page.
  /\bfirst retrofitted only in 2016\b/g,
  // One phrase of the bridge, word for word as in content.md. It is words, not a figure, and true by the facts.
  /\bthousands of projects that Congress added\b/g,
  // A year on its own, but not "2027 projects" or "₱2,027".
  /(?<![\d.,₱$])\b20(?:2[3-9]|3\d)\b(?!\s*(?:%|percent|projects?|pesos?|per person|items?))(?![.,]?\d)/g,
];

/** The editors' mark on a line that is still being verified, such as "[CHECK 3]" or "[CONFIRM: place]". It may never reach the page. */
export const UNVERIFIED = /\[(?:CHECK|CONFIRM)[^\]]*\]?/g;

/** Digits, peso signs and spelled-out amounts that are left after removing the allowed ones. */
export function findStrayFigures(text: string): string[] {
  let rest = text.replace(/\u00a0/g, ' ');
  for (const pattern of ALLOWED) rest = rest.replace(pattern, ' ');
  return rest.match(/₱[\d.,]*|\bPHP\b|\bP\d[\d.,]*|\d[\d.,]*%?|\b(?:thousands?|millions?|billions?|trillions?|percent)\b/gi) ?? [];
}
