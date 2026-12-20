/** Turns rows pasted from a spreadsheet (header row included) into story board ideas. */

export interface SheetStory {
  title: string;
  angle: string;
  format: string;
  sources: string;
}

/** Clipboard format used by Google Sheets and Excel: tabs between cells, quotes around cells with line breaks. */
export function parseTsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const text = input.replace(/\r\n?/g, '\n');
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === '\t') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.map((cells) => cells.map((c) => c.replace(/\s+/g, ' ').trim())).filter((cells) => cells.some(Boolean));
}

/** Marks a name the spreadsheet already assigned. The board opens these notes so nobody claims a taken story. */
export const SHEET_WRITER = 'Writer in the sheet:';

const TITLE_HEADER = /working title|^title$|^story( angle)?$|^headline$/i;

/** Returns null when no header row with a title column is found, so the caller can ask for it. */
export function parseStorySheet(input: string, limits: { title: number; angle: number; format: number; sources: number }): SheetStory[] | null {
  const rows = parseTsv(input);
  const headerIndex = rows.findIndex((cells) => cells.some((c) => TITLE_HEADER.test(c)));
  if (headerIndex === -1) return null;
  const header = rows[headerIndex];
  const titleCol = header.findIndex((c) => TITLE_HEADER.test(c));
  const column = (pattern: RegExp) => header.findIndex((c, i) => i !== titleCol && pattern.test(c));
  const angleCol = column(/hook|angle|summary|about/i);
  const formatCol = column(/^format/i);
  const peopleCol = column(/people|source/i);
  const takeawayCol = column(/take ?away|takes away/i);
  const ownerCol = column(/owner|writer|assigned/i);

  const stories: SheetStory[] = [];
  for (const cells of rows.slice(headerIndex + 1)) {
    const at = (col: number) => (col === -1 ? '' : cells[col] || '');
    const title = at(titleCol).slice(0, limits.title);
    if (!title) continue;
    const notes = [
      at(peopleCol) && `Talk to: ${at(peopleCol)}`,
      at(takeawayCol) && `Reader takes away: ${at(takeawayCol)}`,
      at(ownerCol) && `${SHEET_WRITER} ${at(ownerCol)}`,
    ].filter(Boolean);
    stories.push({
      title,
      angle: at(angleCol).slice(0, limits.angle),
      format: at(formatCol).slice(0, limits.format),
      sources: notes.join('\n').slice(0, limits.sources),
    });
  }
  return stories;
}
