/** Fixed details of /budgetwatch. For the budget's status, see status.ts. */
export const PAGE_PATH = '/budgetwatch';
export const PAGE_NAME = 'Budget Watch';

/** The file's size is read from the file itself, and reaches the sections as `letterSize`. */
export const LETTER_URL = '/budgetwatch/veto-letter-2027-budget.pdf';

export const SOURCES = {
  path: '/budgetwatch/sources',
  /** Where the source page lists the projects found in an earlier version. The build checks it. */
  earlierProjects: { url: '/budgetwatch/sources#the-584-is-bettergovs-count' },
  /** From the opening note of source-trace.md. */
  description:
    'This file shows where the numbers from BetterGov.ph and the People’s Budget Coalition (PBC) come from, and how to check them yourself.',
} as const;

/** Who made the page, at its end. The one link to a person on the page. */
export const MAKER = { name: 'Sean Denzel Robenta', url: 'https://linkedin.com/in/sdyr', photo: '/budgetwatch/maker.webp' } as const;

export const REPORT_ERROR_URL = '/contact';

export const SHARE_IMAGE = {
  url: '/budgetwatch/share-call.jpg',
  alt: 'The words “Call for veto and reforms” in glowing, grainy letters on a night-dark ground. A dashed line of light splits in two around a notice board and an office door, then joins again.',
} as const;
